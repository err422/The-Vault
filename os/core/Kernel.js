/**
 * Kernel.js - Main boot orchestrator for VaultOS.
 * Runs BIOS POST -> LILO -> real BootRunner diagnostics -> Lock Screen / Desktop.
 * If boot breaks, everything breaks, so please don't casually reorder the init steps at 2am.
 */

import store from './Store.js';
import windowManager from './WindowManager.js';
import appRegistry from './AppRegistry.js';
import appPackageManager from './AppPackageManager.js';
import virtualFS from './VirtualFS.js';
import settingsManager from './SettingsManager.js';
import deviceModeManager from './DeviceModeManager.js';
import notificationManager from './NotificationManager.js';
import shortcutManager from './ShortcutManager.js';
import debugTelemetryHub from './DebugTelemetryHub.js';
import cacheManager from './CacheManager.js';
import BootRunner from './BootRunner.js';
import holidayManager, { isHolidayEnabled, getChristmasCountdown } from './HolidayManager.js';
import { VAULTOS_VERSION, VAULTOS_VERSION_LABEL } from './Version.js';
import firebaseSync from '../services/FirebaseSync.js';
import socialService from '../services/SocialService.js';
import activityTracker from '../services/ActivityTracker.js';
import liveOnlineService from '../services/LiveOnlineService.js';
import { loadActiveSchedule } from '../services/BellScheduleService.js';

import Desktop from '../ui/Desktop.js';
import TopMenuBar from '../ui/TopMenuBar.js';
import TaskbarDock from '../ui/TaskbarDock.js';
import StartLauncher from '../ui/StartLauncher.js';
import QuickSettings from '../ui/QuickSettings.js';
import DecoyOverlay from '../ui/DecoyOverlay.js';
import CursorTrails from '../ui/CursorTrails.js';

import { CORE_APP_MANIFESTS } from './appCatalog.js';
import musicEngine from './MusicEngine.js';

let _shellBootComplete = false;
let _setupCheckRunning = false;
let _safeMode = false;
const _setupCheckedUsers = new Set();

function _applySafeModeRuntime() {
  document.documentElement.classList.add('vault-safe-mode');
  document.documentElement.setAttribute('data-reduced-motion', 'true');
  document.body.classList.add('vault-safe-mode');
  const desktopEl = document.getElementById('vault-desktop');
  if (desktopEl) {
    desktopEl.style.background = '#090612';
    desktopEl.style.backgroundImage = 'none';
  }
}

export async function boot() {
  if (boot._booted) {
    console.warn('[Kernel] Already booted — ignoring duplicate boot() call.');
    return;
  }
  boot._booted = true;

  const bootScreen = document.getElementById('retro-boot-screen');

  // --- FULLSCREEN SUPPORT ---
  const requestFullscreen = () => {
    const el = document.documentElement;

    if (document.fullscreenElement || !el.requestFullscreen) {
      return Promise.resolve(false);
    }

    // Call immediately from the user gesture so browsers allow fullscreen.
    return el.requestFullscreen()
      .then(() => {
        console.log('[Kernel] Entered fullscreen mode.');
        return true;
      })
      .catch((err) => {
        console.warn('[Kernel] Fullscreen request was blocked:', err);
        return false;
      });
  };

  // Peek straight at localStorage before SettingsManager even wakes up, otherwise
  // people who turned on "Skip Boot Animation" still get flashbanged by the 1999 BIOS.
  // Append ?boot=1 to the URL if you actually want to watch it again.
  let skipBootPref = false;
  try {
    const forceBoot = new URLSearchParams(window.location.search).get('boot') === '1';
    const rawSaved = localStorage.getItem('vault_os_settings_v1');
    if (!forceBoot && rawSaved) {
      const parsed = JSON.parse(rawSaved);
      skipBootPref = parsed?.skipBootAnimation === true;
    }
  } catch { /* ignore malformed storage */ }

  // --- STAGE 1 & 2: BIOS POST + LILO BOOT LOADER (unless skipped) ---
  // Lazy-load BootScreen only when we actually show it so repeat users skipping boot
  // don't even download the 35KB CRT BIOS chunk.
  let bootScreenUi = null;
  let mode = 'normal';
  let hardware = null;

  if (skipBootPref) {
    hardware = {
      cpuCores: Number(navigator.hardwareConcurrency) || 4,
      online: navigator.onLine !== false
    };
  } else {
    const { default: BootScreen } = await import('../ui/BootScreen.js');
    bootScreenUi = new BootScreen(bootScreen);
    await bootScreenUi.runPost();
    const liloResult = await bootScreenUi.runLilo({
      onUserGesture: () => requestFullscreen()
    });
    mode = liloResult.mode;
    hardware = liloResult.hardware;
  }

  const safeMode = mode === 'safe';
  _safeMode = safeMode;

  // --- STAGE 3: REAL DIAGNOSTIC BOOT & PRELOAD SEQUENCE ---
  // Every single row on the boot screen is a real async check now. No fake 56k modem lies.
  const t0 = performance.now();
  if (!skipBootPref) {
    await bootScreenUi.startSysVinit({ safeMode });
  }

  const bootTasks = [
    {
      id: 'core',
      label: 'System Core & IPC',
      required: true,
      run: () => {
        _installErrorBoundary();
        _initStoreDefaults();
        debugTelemetryHub.init();
        shortcutManager.init();
        store.setState('system.safeMode', safeMode);
        store.setState('system.hardware', hardware);
        return 'Store, IPC & error boundary ready';
      }
    },
    {
      id: 'storage',
      label: 'Local Storage & VaultFS',
      required: true,
      run: async () => {
        const health = cacheManager.inspectHealth();
        await virtualFS.init();
        if (!health.available) {
          return { status: 'warn', detail: 'localStorage blocked; VaultFS mounted' };
        }
        const purgedNote = health.purgedStale > 0 ? `, purged ${health.purgedStale} stale` : '';
        const kb = (health.totalBytes / 1024).toFixed(1);
        return `${health.vaultCacheEntries} cached (${kb}KB${purgedNote}) · VaultFS mounted`;
      }
    },
    {
      id: 'firebase',
      label: 'Firebase Connectivity',
      required: false,
      parallelGroup: 'net',
      timeoutMs: 3000,
      run: async () => {
        if (navigator.onLine === false) {
          return { status: 'warn', detail: 'Offline - using local cache' };
        }
        if (!window.database) {
          return { status: 'warn', detail: 'Firebase SDK unavailable - local mode' };
        }
        const snap = await window.database.ref('.info/connected').once('value');
        const connected = snap.val() === true;
        return connected
          ? 'Realtime DB reachable'
          : { status: 'warn', detail: 'Connecting in background - local cache active' };
      }
    },
    {
      id: 'auth',
      label: 'Authentication State',
      required: false,
      parallelGroup: 'net',
      timeoutMs: 2500,
      run: async () => {
        if (window.AuthCore?.currentUser) {
          const u = window.AuthCore.currentUsername || window.AuthCore.currentUser.email?.split('@')[0] || 'user';
          return `Restored @${u}`;
        }
        if (!window.auth || typeof window.auth.onAuthStateChanged !== 'function') {
          return { status: 'skip', detail: 'Guest session' };
        }
        const user = await new Promise((resolve) => {
          const unsub = window.auth.onAuthStateChanged((u) => {
            try { unsub(); } catch {}
            resolve(u || null);
          });
        });
        if (!user) return 'Guest session';
        const name = window.AuthCore?.currentUsername || user.displayName || user.email?.split('@')[0] || 'user';
        return `Restored @${name}`;
      }
    },
    {
      id: 'config',
      label: 'User Config & Compact Codec',
      required: true,
      run: async () => {
        await settingsManager.init();
        holidayManager.init();
        deviceModeManager.init();
        firebaseSync.init();

        if (window.AuthCore?.currentUser || window.auth?.currentUser) {
          await firebaseSync.waitForCloudPreferences(2500);
        }

        const tel = firebaseSync.getLastSyncTelemetry();
        if (tel.source === 'cache') {
          return `Cache hit (${tel.bytes}B · 0 cloud reads)`;
        }
        if (tel.source === 'offline-cache') {
          return { status: 'warn', detail: `Offline cache (${tel.bytes}B)` };
        }
        if (tel.source === 'cloud') {
          return `Cloud synced (${tel.bytes}B)`;
        }
        return safeMode ? 'Safe Mode defaults loaded' : 'Local settings ready';
      }
    },
    {
      id: 'gfx',
      label: 'Graphics & Wallpaper Prep',
      required: false,
      parallelGroup: 'preload',
      run: () => {
        if (safeMode) {
          _applySafeModeRuntime();
          return 'VGA Safe Mode active';
        }
        _installAutoFullscreenOnClick();
        // Quick WebGL capability check (and immediately drop the context so we don't leak one).
        let webglOk = false;
        try {
          const c = document.createElement('canvas');
          const gl = c.getContext('webgl2') || c.getContext('webgl');
          if (gl) {
            webglOk = true;
            gl.getExtension('WEBGL_lose_context')?.loseContext();
          }
        } catch {}
        const wp = settingsManager.get('wallpaper') || 'default';
        return webglOk ? `WebGL ready · wallpaper: ${wp}` : { status: 'warn', detail: `Software fallback · wallpaper: ${wp}` };
      }
    },
    {
      id: 'preload',
      label: 'Asset & Data Preload',
      required: false,
      parallelGroup: 'preload',
      timeoutMs: 2500,
      run: async () => {
        const warmed = [];
        try {
          loadActiveSchedule();
          warmed.push('bell schedule');
        } catch {}
        // Warm the browser HTTP cache for games.json so Activity Hub doesn't stutter on first open.
        if (navigator.onLine !== false && typeof fetch === 'function') {
          try {
            const res = await fetch('./Data/games.json', { cache: 'force-cache' });
            if (res.ok) warmed.push('games catalog');
          } catch {}
        }
        return warmed.length ? `Preloaded ${warmed.join(' + ')}` : { status: 'skip', detail: 'Skipped (offline)' };
      }
    },
    {
      id: 'shell',
      label: 'Shell & App Modules',
      required: true,
      run: () => {
        notificationManager.init();
        musicEngine.init();
        store.on('music:openStudio', () => {
          if (appRegistry.hasApp('music')) {
            appRegistry.launch('music');
          }
        });
        QuickSettings.init();
        socialService.init();
        activityTracker.init();
        liveOnlineService.init();
        _registerCoreApps();
        _mountShell();
        if (safeMode) {
          _applySafeModeRuntime();
        }
        const count = appRegistry.getAllApps().length;
        return `${count} apps registered · shell mounted`;
      }
    },
    {
      id: 'verify',
      label: 'Final Readiness Check',
      required: true,
      run: () => {
        const hasDesktop = Boolean(document.getElementById('vault-desktop'));
        const hasWindows = Boolean(document.getElementById('vault-windows-layer'));
        if (!hasDesktop || !hasWindows) {
          throw new Error('Shell DOM containers missing');
        }
        const holidayNote = (!safeMode && isHolidayEnabled()) ? ' · WinterFS active' : '';
        return `Desktop & window manager verified${holidayNote}`;
      }
    }
  ];

  const runner = new BootRunner(bootTasks, {
    onUpdate: (snap, changed) => {
      if (skipBootPref || !bootScreenUi) return;
      if (changed) {
        bootScreenUi.updateDiagRow(changed.id, {
          status: changed.status,
          label: changed.label,
          detail: changed.detail,
          durationMs: changed.durationMs
        });
      }
      bootScreenUi.updateProgress(snap.completed, snap.total);
    }
  });

  let bootReport = await runner.run();

  // If a required check failed during visible boot, let the user retry instead of hanging or crashing blind.
  while (!bootReport.ok && !skipBootPref && bootScreenUi) {
    const choice = await bootScreenUi.awaitBootRecovery(bootReport.failedRequired);
    if (choice === 'retry') {
      bootReport = await runner.retryFailed();
    } else {
      break;
    }
  }

  const bootMs = Math.round(performance.now() - t0);
  store.setState('system.bootReport', { ...bootReport, bootMs });

  if (!skipBootPref && bootScreenUi) {
    bootScreenUi.logKernel(
      `INIT: Runlevel ${safeMode ? '1' : '5'} ready - ${bootReport.completed}/${bootReport.total} checks finished in ${bootMs}ms.`
    );
    await bootScreenUi.paceUnit(160);
  }

  // --- STAGE 4: BRIEF TTY1 LOGIN & XFREE86 SCREEN-SYNC FLICKER ---
  const activeUser =
    window.AuthCore?.currentUsername ||
    store.getState('session.displayName') ||
    'guest';
  if (bootScreenUi) {
    await bootScreenUi.showXFree86Handoff(activeUser, { safeMode });
    bootScreenUi.finish();
  } else {
    bootScreen?.remove();
  }
  store.emit('kernel:ready', { bootMs, safeMode });
  _shellBootComplete = true;

  let _postUnlockStarted = false;
  const runPostUnlockDesktopStart = () => {
    if (_postUnlockStarted) return;
    _postUnlockStarted = true;

    const holidayActive = !safeMode && isHolidayEnabled();
    const holidayCd = holidayActive ? getChristmasCountdown() : null;
    notificationManager.notify({
      title: safeMode
        ? 'VaultOS Safe Mode Active'
        : (holidayActive ? `${VAULTOS_VERSION_LABEL} · Winter Edition` : VAULTOS_VERSION_LABEL),
      message: safeMode
        ? 'Running with reduced motion and fallback graphics. Reload to return to normal mode.'
        : (holidayActive
            ? `${holidayCd.subtitle}. Click the snowflake in the top bar for Cozy Hearth & Countdown.`
            : 'System loaded successfully. Press Alt+Space or the Vault icon to launch apps.'),
      type: safeMode ? 'info' : 'success',
      duration: 4000
    });

    if (safeMode) {
      return;
    }

    // Show What's New once per release (skip if active onboarding overlay is up so they never collide)
    const whatsNewKey = `vaultos_whats_new_seen_${VAULTOS_VERSION.replace(/\./g, '_')}`;
    try {
      if (localStorage.getItem(whatsNewKey) !== 'true') {
        const openWhatsNew = (attempt = 0) => {
          if (localStorage.getItem(whatsNewKey) === 'true') return;
          if (
            document.getElementById('vault-first-run-setup') ||
            document.getElementById('vault-mobile-onboarding') ||
            document.getElementById('vault-onboarding-spotlight') ||
            document.getElementById('vault-onboarding-finish')
          ) {
            return;
          }

          try {
            const instanceId = appRegistry.launch('about');
            if (instanceId) {
              // AppRegistry mounts on a microtask after WindowManager creates the host.
              // Wait for the actual changelog UI before saving the dismissal state.
              window.setTimeout(() => {
                const content = document.querySelector(
                  '[data-window-content="' + instanceId + '"]'
                );
                if (content && content.querySelector('#whats-new-entry-list')) {
                  localStorage.setItem(whatsNewKey, 'true');
                  return;
                }

                if (attempt < 8) {
                  window.setTimeout(() => openWhatsNew(attempt + 1), 800);
                } else {
                  console.warn('[Kernel] Whats New window did not mount; will retry next startup.');
                }
              }, 350);
              return;
            }
          } catch (launchError) {
            console.warn('[Kernel] Could not open Whats New:', launchError);
          }

          if (attempt < 8) {
            window.setTimeout(() => openWhatsNew(attempt + 1), 800);
          }
        };

        // Let the desktop and any first-run setup UI settle before opening it.
        window.setTimeout(() => openWhatsNew(), 2400);
      }
    } catch (err) {
      console.warn('[Kernel] Could not check Whats New startup state:', err);
    }

    // Launch Startup Apps or restore previous open windows if configured
    window.setTimeout(() => _launchStartupSession(), 280);

    // Handle both persistent sign-in during startup, guest entry, and users who sign in later.
    window.setTimeout(() => _checkFirstRunSetup(), 450);
  };

  // Boot straight into the Lock Screen: hold desktop startup until the user unlocks/signs in.
  const isCurrentlyLocked = window.AuthUI?.isLocked?.() || document.body.classList.contains('auth-gated');
  if (isCurrentlyLocked) {
    window.addEventListener('vault:unlocked', () => {
      window.setTimeout(runPostUnlockDesktopStart, 180);
    }, { once: true });
  } else {
    runPostUnlockDesktopStart();
  }
}

boot._booted = false;

window.addEventListener('authProfileReady', (event) => {
  if (_shellBootComplete && !_safeMode && event.detail?.user) {
    _checkFirstRunSetup(event.detail.user);
  }
});

window.addEventListener('vault:guest-entered', () => {
  if (_shellBootComplete && !_safeMode) {
    _checkFirstRunSetup(null, { forceGuestCheck: true });
  }
});

let _startupSessionLaunched = false;
function _launchStartupSession() {
  if (_startupSessionLaunched || _safeMode) return;
  _startupSessionLaunched = true;

  const launchedAppIds = new Set();

  // 1. Restore previously open windows if enabled
  if (settingsManager.get('restoreOpenWindows')) {
    const saved = settingsManager.loadWindowSession();
    for (const item of saved) {
      if (!item?.appId || item.appId === 'about') continue;
      if (!appRegistry.getApp?.(item.appId)) continue;
      try {
        appRegistry.launch(item.appId, { bounds: item.bounds || undefined });
        launchedAppIds.add(item.appId);
      } catch (err) {
        console.warn(`[Kernel] Could not restore window "${item.appId}":`, err);
      }
    }
  }

  // 2. Auto-open configured startup apps (avoiding duplicates)
  const startupApps = settingsManager.get('startupApps');
  if (Array.isArray(startupApps)) {
    for (const appId of startupApps) {
      if (!appId || launchedAppIds.has(appId)) continue;
      if (!appRegistry.getApp?.(appId)) continue;
      try {
        appRegistry.launch(appId);
        launchedAppIds.add(appId);
      } catch (err) {
        console.warn(`[Kernel] Could not launch startup app "${appId}":`, err);
      }
    }
  }
}

async function _checkFirstRunSetup(eventUser = null, { forceGuestCheck = false } = {}) {
  if (!_shellBootComplete || _safeMode || _setupCheckRunning) return;

  const authOverlay = document.getElementById('auth-required-overlay');
  if (authOverlay && authOverlay.style.display !== 'none') {
    return;
  }

  const user = eventUser || window.AuthCore?.currentUser || null;
  if (user?.uid && _setupCheckedUsers.has(user.uid)) {
    return;
  }

  _setupCheckRunning = true;
  try {
    if (user?.uid) {
      _setupCheckedUsers.add(user.uid);
    }
    // Lazy-load OnboardingEngine + SpotlightTourEngine so returning users don't pay for it on boot.
    const { default: onboardingEngine } = await import('../ui/OnboardingEngine.js');
    await onboardingEngine.checkAndRun({ user, forceGuestCheck });
  } catch (err) {
    console.warn('[Kernel] Onboarding check could not start:', err);
  } finally {
    _setupCheckRunning = false;
  }
}


/**
 * Enter fullscreen on the first screen click when enabled. Fullscreen APIs
 * require a user gesture, so this must be triggered directly from the click.
 */
function _installAutoFullscreenOnClick() {
  if (window.__vaultAutoFullscreenHandlerInstalled) return;
  window.__vaultAutoFullscreenHandlerInstalled = true;

  document.addEventListener('click', () => {
    if (!settingsManager.get('autoFullscreenOnClick')) return;
    if (document.fullscreenElement || document.webkitFullscreenElement) return;

    const root = document.documentElement;
    const request = root.requestFullscreen || root.webkitRequestFullscreen;
    if (request) {
      try {
        const result = request.call(root);
        if (result && typeof result.catch === 'function') {
          result.catch((err) => console.debug('[WebOS] Auto-fullscreen was not available:', err));
        }
      } catch (err) {
        console.debug('[WebOS] Auto-fullscreen was not available:', err);
      }
    }
  }, true);
}

function _installErrorBoundary() {
  window.onerror = (message, source, lineno, colno, error) => {
    console.error('[Kernel] Uncaught error:', { message, source, lineno, colno, error });
    return false;
  };

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event?.reason;
    const msg = String(reason?.message || reason || '');
    const stack = String(reason?.stack || '');
    // HMR is intentionally disabled; ignore benign dev-client WebSocket close rejections.
    if (msg.includes('WebSocket closed without opened') || stack.includes('@vite/client')) {
      event.preventDefault();
      return;
    }
    console.error('[Kernel] Unhandled rejection:', reason);
  });
}

function _initStoreDefaults() {
  if (!(store.getState('windows') instanceof Map)) {
    store.setState('windows', new Map());
  }
}

function _registerCoreApps() {
  appPackageManager.init(CORE_APP_MANIFESTS);

  console.log(`[Kernel] Initialized AppPackageManager with ${CORE_APP_MANIFESTS.length} lazy core manifests (${appRegistry.getAllApps().length} active apps).`);
}

function _mountShell() {
  let windowsLayer = document.getElementById('vault-windows-layer');
  if (!windowsLayer) {
    windowsLayer = document.createElement('div');
    windowsLayer.id = 'vault-windows-layer';
    document.body.appendChild(windowsLayer);
  }

  let desktopMount = document.getElementById('vault-desktop');
  if (!desktopMount) {
    desktopMount = document.createElement('div');
    desktopMount.id = 'vault-desktop';
    document.body.appendChild(desktopMount);
  }
  Desktop.init(desktopMount);

  TopMenuBar.init();
  TaskbarDock.init();
  StartLauncher.init();
  DecoyOverlay.init();
  CursorTrails.init();

  // Touch shell (phone/tablet UI) is only loaded when actually needed.
  const loadTouchShell = () =>
    import('../ui/TouchShell.js')
      .then((m) => m.default.init())
      .catch((err) => {
        console.warn('[Kernel] TouchShell lazy import failed:', err?.message || err);
      });
  if (deviceModeManager.isTouchShell()) {
    loadTouchShell();
  } else {
    const offMode = store.on('shell:modeChanged', () => {
      if (!deviceModeManager.isTouchShell()) return;
      if (typeof offMode === 'function') offMode();
      loadTouchShell();
    });
  }

  console.log('[Kernel] Shell UI mounted successfully.');
}

export { store, windowManager, appRegistry, virtualFS, settingsManager, notificationManager };