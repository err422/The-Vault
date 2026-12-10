/**
 * @fileoverview Boot Kernel for The Web Vault WebOS.
 *
 * Orchestrates the late-90s dial-up era Linux startup sequence:
 * 1. CRT power-on flash & Award/Vault Modular BIOS v4.51PG POST (RAM counter, Energy Star, DEL CMOS Setup)
 * 2. Classic LILO 21.4 text boot menu (4s auto-boot, Normal, Safe Mode, CMOS Setup)
 * 3. Linux 2.2.19 kernel & SysVinit daemon console wired 1-to-1 to real WebOS initialization
 * 4. Brief TTY1 automatic login & XFree86 CRT screen-sync flicker into the desktop
 *
 * @module os/core/Kernel
 */

import store from './Store.js';
import windowManager from './WindowManager.js';
import appRegistry from './AppRegistry.js';
import appPackageManager from './AppPackageManager.js';
import virtualFS from './VirtualFS.js';
import settingsManager from './SettingsManager.js';
import deviceModeManager from './DeviceModeManager.js';
import notificationManager from './NotificationManager.js';
import firebaseSync from '../services/FirebaseSync.js';
import socialService from '../services/SocialService.js';
import activityTracker from '../services/ActivityTracker.js';

import BootScreen from '../ui/BootScreen.js';
import Desktop from '../ui/Desktop.js';
import TopMenuBar from '../ui/TopMenuBar.js';
import TaskbarDock from '../ui/TaskbarDock.js';
import StartLauncher from '../ui/StartLauncher.js';
import QuickSettings from '../ui/QuickSettings.js';
import OnboardingTour from '../ui/OnboardingTour.js';
import SetupWizard from '../ui/SetupWizard.js';
import TouchShell from '../ui/TouchShell.js';

// Import core applications
import VaultHubApp from '../apps/VaultHubApp.js';
import BrowserApp from '../apps/BrowserApp.js';
import GamesApp from '../apps/GamesApp.js';
import FileExplorerApp from '../apps/FileExplorerApp.js';
import TerminalApp from '../apps/TerminalApp.js';
import SettingsApp from '../apps/SettingsApp.js';
import NotesApp from '../apps/NotesApp.js';
import CalculatorApp from '../apps/CalculatorApp.js';
import VaultMathApp from '../apps/VaultMathApp.js';
import SystemMonitorApp from '../apps/SystemMonitorApp.js';
import AppStoreApp from '../apps/AppStoreApp.js';
import ProfileApp from '../apps/ProfileApp.js';
import AboutApp from '../apps/AboutApp.js';
import VaultPlusAdminApp from '../apps/VaultPlusAdminApp.js';
import MusicApp from '../apps/MusicApp.js';
import UgsHubApp from '../apps/UgsHubApp.js';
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

  // --- CHECK SKIP BOOT ANIMATION PREFERENCE ---
  // Plain-English recap: we peek directly at localStorage BEFORE SettingsManager boots
  // so users who flipped "Skip Boot Animation" on don't sit through the 1999 BIOS again.
  // Passing ?boot=1 in the URL lets you force the retro CRT boot back whenever you miss it.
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
  const bootScreenUi = new BootScreen(bootScreen);
  let mode = 'normal';
  let hardware = null;

  if (skipBootPref) {
    bootScreenUi.skipRequested = true;
    bootScreenUi.postSkipped = true;
    hardware = {
      cpuCores: Number(navigator.hardwareConcurrency) || 4,
      online: navigator.onLine !== false
    };
  } else {
    await bootScreenUi.runPost();
    const liloResult = await bootScreenUi.runLilo({
      onUserGesture: () => requestFullscreen()
    });
    mode = liloResult.mode;
    hardware = liloResult.hardware;
  }

  const safeMode = mode === 'safe';
  _safeMode = safeMode;

  // --- STAGE 3: KERNEL 2.2 & CLASSIC SYSVINIT CONSOLE ---
  const t0 = performance.now();
  if (!skipBootPref) {
    await bootScreenUi.startSysVinit({ safeMode });
  }

  /* ---- Unit 1: Global error boundary ---- */
  _installErrorBoundary();
  bootScreenUi.logSysVinit('OK', 'Starting system logger (syslogd / klogd):');
  await bootScreenUi.paceUnit(60);

  /* ---- Unit 2: Initialize Store defaults ---- */
  _initStoreDefaults();
  store.setState('system.safeMode', safeMode);
  store.setState('system.hardware', hardware);
  bootScreenUi.logSysVinit('OK', 'Initializing kernel IPC & reactive store:');
  await bootScreenUi.paceUnit(60);

  /* ---- Unit 3: Initialize Virtual Filesystem ---- */
  try {
    await virtualFS.init();
    bootScreenUi.logSysVinit('OK', 'Checking root filesystem & mounting /dev/hda1 (VaultFS):');
  } catch (err) {
    bootScreenUi.logSysVinit('FAILED', `VaultFS mount error (/dev/hda1): ${err.message}`);
  }
  await bootScreenUi.paceUnit(65);

  /* ---- Unit 4: Initialize Settings & Shell Form-Factor Engine ---- */
  try {
    await settingsManager.init();
    deviceModeManager.init();
    if (safeMode) {
      _applySafeModeRuntime();
      bootScreenUi.logSysVinit('OK', 'Loading /etc/rc.conf (VGA Safe Mode fallback active):');
    } else {
      _installAutoFullscreenOnClick();
      bootScreenUi.logSysVinit('OK', 'Loading /etc/rc.conf & X11 theme preferences:');
    }
  } catch (err) {
    deviceModeManager.init();
    bootScreenUi.logSysVinit('FAILED', `SettingsManager init error: ${err.message}`);
  }
  await bootScreenUi.paceUnit(60);

  /* ---- Unit 5: Initialize Notifications, Music Engine & QuickSettings ---- */
  notificationManager.init();
  musicEngine.init();
  store.on('music:openStudio', () => {
    if (appRegistry.hasApp('music')) {
      appRegistry.launch('music');
    }
  });
  QuickSettings.init();
  bootScreenUi.logSysVinit('OK', 'Starting inetd, portmap & local notification daemon:');
  await bootScreenUi.paceUnit(60);

  /* ---- Unit 6: Initialize Firebase bridge & Social/Activity services ---- */
  firebaseSync.init();
  socialService.init();
  activityTracker.init();
  bootScreenUi.logSysVinit(
    'OK',
    hardware?.online === false
      ? 'Configuring local loopback lo0 (offline mode):'
      : 'Dialing isp0 via pppd (56,600 bps V.90)... CONNECT 56600:'
  );
  await bootScreenUi.paceUnit(75);

  /* ---- Unit 7: Register all built-in apps ---- */
  _registerCoreApps();
  bootScreenUi.logSysVinit('OK', 'Registering X11 application packages (/usr/local/vault):');
  await bootScreenUi.paceUnit(60);

  /* ---- Unit 8: Mount Shell UI components ---- */
  _mountShell();
  if (safeMode) {
    _applySafeModeRuntime();
  }
  bootScreenUi.logSysVinit(
    'OK',
    safeMode
      ? 'Starting XFree86 3.3.6 VGA16 Fallback Display Server:'
      : 'Starting XFree86 3.3.6 Display Server (SVGA):'
  );

  const bootMs = Math.round(performance.now() - t0);
  bootScreenUi.logKernel(`INIT: Entering runlevel ${safeMode ? '1' : '5'} — boot completed in ${bootMs}ms.`);
  await bootScreenUi.paceUnit(180);

  // --- STAGE 4: BRIEF TTY1 LOGIN & XFREE86 SCREEN-SYNC FLICKER ---
  const activeUser =
    window.AuthCore?.currentUsername ||
    store.getState('session.displayName') ||
    'guest';
  await bootScreenUi.showXFree86Handoff(activeUser, { safeMode });

  // --- REVEAL LOCK SCREEN (OR DESKTOP IF AUTH GATE UNAVAILABLE) ---
  bootScreenUi.finish();
  store.emit('kernel:ready', { bootMs, safeMode });
  _shellBootComplete = true;

  let _postUnlockStarted = false;
  const runPostUnlockDesktopStart = () => {
    if (_postUnlockStarted) return;
    _postUnlockStarted = true;

    notificationManager.notify({
      title: safeMode ? 'VaultOS Safe Mode Active' : 'VaultOS 2.6',
      message: safeMode
        ? 'Running with reduced motion and fallback graphics. Reload to return to normal mode.'
        : 'System loaded successfully. Press Super or the Vault icon to launch apps.',
      type: safeMode ? 'info' : 'success',
      duration: 3600
    });

    if (safeMode) {
      return;
    }

    // Show What's New once per release. Do not mark it seen until its UI
    // has actually mounted; launch() returning an ID only means a window was created.
    const whatsNewKey = 'vaultos_whats_new_seen_2_6';
    try {
      if (localStorage.getItem(whatsNewKey) !== 'true') {
        const openWhatsNew = (attempt = 0) => {
          if (localStorage.getItem(whatsNewKey) === 'true') return;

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

  // Never pop the Setup Wizard or Spotlight Tour behind the fullscreen Sign-In/Lock screen!
  const authOverlay = document.getElementById('auth-required-overlay');
  if (authOverlay && authOverlay.style.display !== 'none') {
    return;
  }

  const user = eventUser || window.AuthCore?.currentUser || null;

  // Guest flow: optional quick Setup Wizard with an obvious Skip button (once per browser)
  if (!user?.uid) {
    const guestSeen = localStorage.getItem('vault_guest_setup_seen_v1') === 'true';
    if (!guestSeen && (forceGuestCheck || window.AuthCore?.currentGuest === true)) {
      _setupCheckRunning = true;
      try {
        localStorage.setItem('vault_guest_setup_seen_v1', 'true');
        window.addEventListener('webos:setup-complete', () => OnboardingTour.init(), { once: true });
        SetupWizard.show(null, { isGuest: true });
      } catch (err) {
        console.warn('[Kernel] Guest setup could not start:', err);
        OnboardingTour.init();
      } finally {
        _setupCheckRunning = false;
      }
      return;
    }
    OnboardingTour.init();
    return;
  }

  if (_setupCheckedUsers.has(user.uid)) {
    return;
  }

  _setupCheckRunning = true;
  try {
    const cloudPrefs = await firebaseSync.waitForCloudPreferences();
    if (cloudPrefs.setupCompleted === true) {
      _setupCheckedUsers.add(user.uid);
      OnboardingTour.init();
      return;
    }
    _setupCheckedUsers.add(user.uid);
    window.addEventListener('webos:setup-complete', () => OnboardingTour.init(), { once: true });
    SetupWizard.show(user, cloudPrefs);
  } catch (err) {
    console.warn('[Kernel] First-run setup could not start:', err);
    OnboardingTour.init();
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
    console.error('[Kernel] Unhandled rejection:', event.reason);
  });
}

function _initStoreDefaults() {
  if (!(store.getState('windows') instanceof Map)) {
    store.setState('windows', new Map());
  }
}

function _registerCoreApps() {
  const apps = [
    VaultHubApp,
    BrowserApp,
    GamesApp,
    UgsHubApp,
    FileExplorerApp,
    TerminalApp,
    SettingsApp,
    NotesApp,
    CalculatorApp,
    VaultMathApp,
    SystemMonitorApp,
    AppStoreApp,
    ProfileApp,
    AboutApp,
    VaultPlusAdminApp,
    MusicApp
  ];

  appPackageManager.init(apps);

  console.log(`[Kernel] Initialized AppPackageManager with ${apps.length} core manifests (${appRegistry.getAllApps().length} active apps).`);
}

function _mountShell() {
  let windowsLayer = document.getElementById('vault-windows-layer');
  if (!windowsLayer) {
    windowsLayer = document.createElement('div');
    windowsLayer.id = 'vault-windows-layer';
    windowsLayer.style.cssText = 'position:fixed; inset:0; pointer-events:none; z-index:100; overflow:hidden;';
    document.body.appendChild(windowsLayer);
  }

  const style = document.createElement('style');
  style.textContent = `
    #vault-windows-layer > * {
      pointer-events: auto;
    }
  `;
  document.head.appendChild(style);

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
  TouchShell.init();

  console.log('[Kernel] Shell UI mounted successfully.');
}

export { store, windowManager, appRegistry, virtualFS, settingsManager, notificationManager };