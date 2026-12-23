/**
 * lockScreenShell.js - Builds the full-bleed Desktop & Touch Lock Screen shell,
 * top status strip, live clock, user switcher, and power menu.
 * Cleans up every runtime listener on unlock so the lock screen doesn't leak timers behind the desktop.
 */

import { VAULTOS_VERSION_LABEL } from '../../core/Version.js';
import ticker from '../../core/Ticker.js';
import liveOnlineService, { formatOnlineNumber } from '../../services/LiveOnlineService.js';
import {
  REMEMBERED_PROFILE_KEY,
  LOCK_SVGS as SVGS,
  readSettings,
  pickLockQuip,
  escapeHtml,
  toggleAudioMute,
  readRememberedProfile,
  getAvatarMarkup,
  detectTouchLockMode,
  VDESK_CLS
} from './lockScreenHelpers.js';
import { renderStage } from './lockScreenStage.js';
import {
  readLockPrefs,
  saveLockPrefs,
  applyLockVisualPrefs,
  renderLockBellCard,
  renderLockNowPlaying,
  mountLockCustomizePopover,
} from './lockScreenWidgets.js';
import {
  CLOAK_PRESETS,
  readPrebootConfig,
  writePrebootConfig,
  applyTabCloakToDocument,
  launchAboutBlank,
  launchBlobTab,
  downloadLocalHtmlLauncher,
  openGoogleSitesMirror,
  openPrebootGateNow
} from '../../core/cloakEngine.js';

export function clearRuntimeListeners(state) {
  while (state.runtimeCleanups.length) {
    try {
      state.runtimeCleanups.pop()();
    } catch {}
  }
  if (state.clockTimer) {
    state.clockTimer();
    state.clockTimer = null;
  }
  if (state.usernameTimer) {
    clearTimeout(state.usernameTimer);
    state.usernameTimer = null;
  }
}

export function renderSwitcher(state) {
  const nav = document.getElementById('vdesk-user-switcher');
  if (!nav) return;

  const remembered = readRememberedProfile();
  const items = [];

  if (state.isLockedSession) {
    const user = window.AuthCore?.currentUser || null;
    const activeName = window.AuthCore?.currentUsername || user?.displayName || remembered?.displayName || 'Guest';
    const activeAvatar = remembered?.avatar || 'av_cipher';
    const activeFrame = remembered?.avatarFrame || 'none';
    items.push({
      id: 'locked',
      name: activeName,
      sub: user ? 'Locked session' : 'Guest session',
      iconHtml: getAvatarMarkup(activeAvatar, 28, activeFrame, 'circle')
    });
    items.push({
      id: 'switch-out',
      name: user ? 'Sign Out & Switch User' : 'Sign In with Account',
      sub: 'Change active profile',
      iconHtml: SVGS.user
    });
  } else {
    if (remembered && remembered.email) {
      items.push({
        id: 'remembered',
        name: remembered.displayName || remembered.username || 'Saved Account',
        sub: remembered.username ? '@' + remembered.username : remembered.email,
        iconHtml: getAvatarMarkup(remembered.avatar, 28, remembered.avatarFrame || 'none', 'circle'),
        forgettable: true
      });
    }
    items.push({
      id: 'guest',
      name: 'Guest',
      sub: 'Local session',
      iconHtml: getAvatarMarkup('av_orbit', 28, 'none', 'circle')
    });
    items.push({
      id: 'other',
      name: 'Other Account',
      sub: 'Email or Google',
      iconHtml: SVGS.user
    });
    items.push({
      id: 'signup',
      name: 'Create Account',
      sub: 'New Vault profile',
      iconHtml: SVGS.userPlus
    });
  }

  nav.innerHTML = items
    .map(
      (item) => `
      <button type="button" class="${VDESK_CLS.userRow} ${state.activeMode === item.id ? 'active' : ''}" data-switch-mode="${item.id}">
        <span class="${VDESK_CLS.userRowIcon}">${item.iconHtml}</span>
        <span class="${VDESK_CLS.userRowText}">
          <span class="${VDESK_CLS.userRowName}">${escapeHtml(item.name)}</span>
          <span class="${VDESK_CLS.userRowSub}">${escapeHtml(item.sub)}</span>
        </span>
        ${item.forgettable ? `<span class="${VDESK_CLS.forgetBtn}" data-forget-profile="1" title="Forget saved profile" role="button" tabindex="0">&times;</span>` : ''}
      </button>
    `
    )
    .join('');

  nav.querySelectorAll('[data-switch-mode]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      if (e.target.closest('[data-forget-profile]')) {
        e.stopPropagation();
        try {
          localStorage.removeItem(REMEMBERED_PROFILE_KEY);
        } catch {}
        window.VaultSound?.playClick?.();
        if (state.activeMode === 'remembered') state.activeMode = 'other';
        renderSwitcher(state);
        renderStage(state);
        return;
      }

      const target = btn.dataset.switchMode;
      window.VaultSound?.playClick?.();
      if (target === 'switch-out') {
        state.isLockedSession = false;
        state.bootLockPending = false;
        if (window.AuthCore?.currentUser && window.AuthCore?.signOut) {
          await window.AuthCore.signOut();
        } else {
          try {
            localStorage.removeItem('vault_guest_session');
          } catch {}
          if (window.AuthCore) window.AuthCore.currentGuest = false;
          const rem = readRememberedProfile();
          state.activeMode = rem && rem.email ? 'remembered' : 'other';
          renderSwitcher(state);
          renderStage(state);
        }
        return;
      }
      state.activeMode = target;
      renderSwitcher(state);
      renderStage(state);
    });
  });
}

export function createDesktopShell(initialMode, state) {
  clearRuntimeListeners(state);
  document.getElementById('auth-required-overlay')?.remove();

  state.activeQuip = pickLockQuip(state.activeQuip);
  const settings = readSettings();
  let soundOn = settings.soundEnabled !== false;
  const shellMode = detectTouchLockMode();
  const isTouchLock = shellMode === 'phone' || shellMode === 'tablet';

  const overlay = document.createElement('div');
  overlay.id = 'auth-required-overlay';
  overlay.className = VDESK_CLS.overlay;
  if (isTouchLock) {
    overlay.classList.add('vdesk-touch-lock', `vdesk-touch-lock--${shellMode}`);
  }
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'VaultOS Sign In');

  if (isTouchLock) {
    overlay.innerHTML = `
      <div class="vdesk-touch-status">
        <span class="vdesk-touch-brand">VaultOS</span>
        <span class="vdesk-touch-status-right">
          <span class="inline-flex items-center gap-[4px] tabular-nums" id="vdesk-net-badge">
            <span id="vdesk-net-num" class="${navigator.onLine ? 'text-[#34d399] font-bold' : 'hidden'}">${navigator.onLine ? formatOnlineNumber(liveOnlineService.getSnapshot().count || 1) : ''}</span>
            <span id="vdesk-net-text" class="${navigator.onLine ? '' : 'text-[#f87171]'}">${navigator.onLine ? 'online' : 'Offline'}</span>
          </span>
          <button type="button" class="${VDESK_CLS.iconBtn}" id="vdesk-cloak-btn" title="Tab Cloak &amp; Launch" aria-label="Tab Cloak &amp; Launch">
            ${SVGS.shield}
          </button>
          <button type="button" class="${VDESK_CLS.iconBtn}" id="vdesk-customize-btn" title="Customize Lock Screen" aria-label="Customize Lock Screen">
            ${SVGS.sliders}
          </button>
          <button type="button" class="${VDESK_CLS.iconBtn}" id="vdesk-audio-btn" title="Toggle UI Sounds" aria-label="Toggle UI Sounds">
            ${soundOn ? SVGS.volume : SVGS.volumeX}
          </button>
        </span>
      </div>

      <main class="vdesk-touch-main">
        <div class="vdesk-touch-lock-hero">
          <div class="vdesk-touch-lock-glyph" aria-hidden="true">${SVGS.lock}</div>
          <div id="vdesk-greeting" class="text-[12px] font-medium text-white/80 mb-1" style="display:none;"></div>
          <div class="vdesk-touch-lock-date" id="vdesk-date"></div>
          <div class="vdesk-touch-lock-time" id="vdesk-time">00:00</div>
          <div class="${VDESK_CLS.quipTouch}" id="vdesk-quip" role="button" tabindex="0" title="Click for a fresh quote">${escapeHtml(state.activeQuip)}</div>
        </div>

        <div id="vdesk-now-playing" class="flex justify-center"></div>
        <div id="vdesk-bell-card" class="flex justify-center"></div>

        <div class="${VDESK_CLS.stage} vdesk-touch-stage" id="vdesk-stage"></div>

        <footer class="vdesk-touch-bottom">
          <nav class="${VDESK_CLS.userSwitcher} vdesk-touch-switcher" id="vdesk-user-switcher" aria-label="User Switcher"></nav>
          <div class="vdesk-touch-swipe-hint" id="vdesk-touch-swipe-hint">${initialMode === 'locked' ? 'Swipe up or tap Unlock' : 'Select profile or sign in'}</div>
          <div class="vdesk-touch-lock-handle" aria-hidden="true"></div>
        </footer>
      </main>
    `;
  } else {
    overlay.innerHTML = `
      <header class="${VDESK_CLS.topbar}">
        <div class="${VDESK_CLS.topbarBrand}">
          ${SVGS.dial}
          <span>${escapeHtml(VAULTOS_VERSION_LABEL.toUpperCase())}</span>
        </div>
        <div class="${VDESK_CLS.topbarRight}">
          <span class="${VDESK_CLS.capsChip}" id="vdesk-caps-badge">CAPS LOCK</span>
          <span class="${VDESK_CLS.statusChip} gap-[5px] tabular-nums" id="vdesk-net-badge">
            <span id="vdesk-net-num" class="${navigator.onLine ? 'text-[#34d399] font-bold' : 'hidden'}">${navigator.onLine ? formatOnlineNumber(liveOnlineService.getSnapshot().count || 1) : ''}</span>
            <span id="vdesk-net-text" class="${navigator.onLine ? '' : 'text-[#f87171]'}">${navigator.onLine ? 'online' : 'Offline'}</span>
          </span>
          <button type="button" class="${VDESK_CLS.iconBtn}" id="vdesk-cloak-btn" title="Tab Cloak &amp; about:blank" aria-label="Tab Cloak &amp; about:blank">
            ${SVGS.shield}
            <span>Cloak</span>
          </button>
          <button type="button" class="${VDESK_CLS.iconBtn}" id="vdesk-customize-btn" title="Customize Lock Screen" aria-label="Customize Lock Screen">
            ${SVGS.sliders}
            <span>Customize</span>
          </button>
          <button type="button" class="${VDESK_CLS.iconBtn}" id="vdesk-audio-btn" title="Toggle UI Sounds" aria-label="Toggle UI Sounds">
            ${soundOn ? SVGS.volume : SVGS.volumeX}
          </button>
        </div>
      </header>

      <main class="${VDESK_CLS.center}">
        <div class="${VDESK_CLS.clockBlock}">
          <div id="vdesk-greeting" class="text-[12.5px] font-medium text-white/80 mb-1 [text-shadow:0_2px_10px_rgba(0,0,0,0.65)]" style="display:none;"></div>
          <div class="${VDESK_CLS.date}" id="vdesk-date"></div>
          <div class="${VDESK_CLS.time}" id="vdesk-time">00:00</div>
          <div class="${VDESK_CLS.quip}" id="vdesk-quip" role="button" tabindex="0" title="Click for a fresh quote">${escapeHtml(state.activeQuip)}</div>
        </div>
        <div id="vdesk-now-playing" class="flex justify-center"></div>
        <div id="vdesk-bell-card" class="flex justify-center"></div>
        <div class="${VDESK_CLS.stage}" id="vdesk-stage"></div>
      </main>

      <footer class="${VDESK_CLS.bottom}">
        <nav class="${VDESK_CLS.userSwitcher}" id="vdesk-user-switcher" aria-label="User Switcher"></nav>

        <div class="${VDESK_CLS.bottomLegal}">
          By signing in you agree to our
          <a href="terms.html" target="_blank" rel="noopener noreferrer">Terms</a> &amp;
          <a href="terms.html#privacy" target="_blank" rel="noopener noreferrer">Privacy</a>
        </div>

        <div class="${VDESK_CLS.powerWrap}">
          <div class="${VDESK_CLS.powerMenu}" id="vdesk-power-menu" role="menu">
            <button type="button" class="${VDESK_CLS.powerItem}" id="vdesk-pwr-restart" role="menuitem">
              ${SVGS.refresh}
              <span>Restart VaultOS</span>
            </button>
            <button type="button" class="${VDESK_CLS.powerItem}" id="vdesk-pwr-bios" role="menuitem">
              ${SVGS.terminal}
              <span>Reboot to BIOS / Safe Mode</span>
            </button>
            <button type="button" class="${VDESK_CLS.powerItem}" id="vdesk-pwr-fs" role="menuitem">
              ${SVGS.fullscreen}
              <span id="vdesk-pwr-fs-label">${document.fullscreenElement ? 'Exit Fullscreen' : 'Enter Fullscreen'}</span>
            </button>
          </div>
          <button type="button" class="${VDESK_CLS.cornerBtn}" id="vdesk-fs-btn" title="Toggle Fullscreen" aria-label="Toggle Fullscreen">
            ${SVGS.fullscreen}
          </button>
          <button type="button" class="${VDESK_CLS.cornerBtn}" id="vdesk-power-btn" title="Power Options" aria-label="Power Options" aria-expanded="false">
            ${SVGS.power}
          </button>
        </div>
      </footer>
    `;
  }

  document.body.appendChild(overlay);
  bindShellInteractions(overlay, isTouchLock, soundOn, state);

  const remembered = readRememberedProfile();
  if (initialMode === 'locked') state.activeMode = 'locked';
  else if (initialMode === 'signup') state.activeMode = 'signup';
  else if (initialMode === 'guest') state.activeMode = 'guest';
  else state.activeMode = remembered && remembered.email ? 'remembered' : 'other';

  renderSwitcher(state);
  renderStage(state);
}

function bindShellInteractions(overlay, isTouchLock, initialSoundOn, state) {
  let soundOn = initialSoundOn;

  if (isTouchLock) {
    let swipeStartY = 0;
    let swiping = false;
    const onTouchStart = (e) => {
      if (state.activeMode !== 'locked' || e.target.closest('button, input, a')) return;
      swipeStartY = e.clientY;
      swiping = true;
    };
    const onTouchEnd = (e) => {
      if (!swiping) return;
      swiping = false;
      if (state.activeMode === 'locked' && swipeStartY - e.clientY > 64) {
        const bootEl = document.getElementById('retro-boot-screen');
        if (bootEl && !bootEl.classList.contains('vb-fading')) return;
        state.isLockedSession = false;
        state.bootLockPending = false;
        window.VaultSound?.playUnlock?.();
        window.AuthUI.hideModal({ zoom: true });
      }
    };
    overlay.addEventListener('pointerdown', onTouchStart);
    overlay.addEventListener('pointerup', onTouchEnd);
    state.runtimeCleanups.push(() => {
      overlay.removeEventListener('pointerdown', onTouchStart);
      overlay.removeEventListener('pointerup', onTouchEnd);
    });
  }

  let lockPrefs = readLockPrefs();
  applyLockVisualPrefs(overlay, lockPrefs);

  const bellCardHost = overlay.querySelector('#vdesk-bell-card');
  const nowPlayingHost = overlay.querySelector('#vdesk-now-playing');

  const syncLockPrefs = (nextPrefs) => {
    lockPrefs = nextPrefs;
    applyLockVisualPrefs(overlay, lockPrefs);
    renderLockBellCard(bellCardHost, lockPrefs, new Date(), { onPrefsChange: syncLockPrefs });
    renderLockNowPlaying(nowPlayingHost, lockPrefs);
  };

  const updateClock = () => {
    const timeEl = document.getElementById('vdesk-time');
    const dateEl = document.getElementById('vdesk-date');
    if (!timeEl) return;
    const now = new Date();
    const use24 = readSettings().clock24h === true;
    timeEl.textContent = now.toLocaleTimeString([], {
      hour: use24 ? '2-digit' : 'numeric',
      minute: '2-digit',
      hour12: !use24
    });
    if (dateEl) {
      dateEl.textContent = now.toLocaleDateString([], {
        weekday: 'long',
        month: 'long',
        day: 'numeric'
      });
    }
    renderLockBellCard(bellCardHost, lockPrefs, now, { onPrefsChange: syncLockPrefs });
    renderLockNowPlaying(nowPlayingHost, lockPrefs);
  };
  updateClock();
  state.clockTimer = ticker.onSecond(updateClock);

  const onBellOutsideClick = (e) => {
    if (lockPrefs.lockBellDetail !== 'mini') return;
    if (bellCardHost?.contains(e.target)) return;
    if (e.target.closest('#vdesk-customize-popover, #vdesk-customize-btn')) return;
    syncLockPrefs(saveLockPrefs({ lockBellDetail: 'upnext' }));
  };
  overlay.addEventListener('click', onBellOutsideClick);
  state.runtimeCleanups.push(() => overlay.removeEventListener('click', onBellOutsideClick));

  const customizeCleanup = mountLockCustomizePopover(
    overlay,
    overlay.querySelector('#vdesk-customize-btn'),
    syncLockPrefs
  );
  state.runtimeCleanups.push(customizeCleanup);

  const cloakBtn = overlay.querySelector('#vdesk-cloak-btn');
  if (cloakBtn) {
    let cloakPop = null;
    const closeCloakPop = () => {
      cloakPop?.remove();
      cloakPop = null;
    };
    const renderCloakPop = () => {
      if (!cloakPop) return;
      const cfg = readPrebootConfig() || {};
      const activeId = cfg.presetId || readSettings().tabAppearancePreset || 'none';
      const quickPresets = CLOAK_PRESETS.filter((p) => p.id !== 'custom');
      cloakPop.innerHTML = `
        <div class="flex items-center justify-between mb-2">
          <span class="text-[11px] font-bold uppercase tracking-[0.06em] text-white/70">Tab Cloak &amp; Launch</span>
          <button type="button" id="vdesk-cloak-setup" class="border-0 bg-transparent text-[11px] font-medium text-indigo-300 hover:text-indigo-200 cursor-pointer p-0">Setup Gate</button>
        </div>
        <div class="grid grid-cols-3 gap-1.5 mb-2.5">
          ${quickPresets.map((p) => `
            <button type="button" data-lock-cloak="${escapeHtml(p.id)}" class="flex items-center gap-1.5 py-1.5 px-2 rounded-[7px] border border-solid text-left text-[11px] font-medium cursor-pointer font-[inherit] transition ${
              activeId === p.id
                ? 'bg-indigo-500/25 border-indigo-400/70 text-white'
                : 'bg-white/[0.04] border-white/[0.1] text-white/80 hover:bg-white/[0.1]'
            }">
              <img src="${escapeHtml(p.icon)}" alt="" class="w-3.5 h-3.5 rounded-[2px] shrink-0 object-contain" />
              <span class="truncate">${escapeHtml(p.shortName || p.name)}</span>
            </button>
          `).join('')}
        </div>
        <div class="grid grid-cols-2 gap-1.5 pt-2 border-t border-solid border-white/[0.1]">
          <button type="button" id="vdesk-cloak-blank" class="py-1.5 px-2 rounded-[7px] border border-solid border-indigo-400/70 bg-indigo-500/30 text-white text-[11.5px] font-semibold cursor-pointer hover:brightness-110">about:blank</button>
          <button type="button" id="vdesk-cloak-blob" class="py-1.5 px-2 rounded-[7px] border border-solid border-white/[0.14] bg-white/[0.06] text-white/90 text-[11.5px] font-medium cursor-pointer hover:bg-white/[0.12]">Blob Tab</button>
          <button type="button" id="vdesk-cloak-html" class="py-1.5 px-2 rounded-[7px] border border-solid border-white/[0.14] bg-white/[0.06] text-white/90 text-[11.5px] font-medium cursor-pointer hover:bg-white/[0.12]">Local .html</button>
          <button type="button" id="vdesk-cloak-sites" class="py-1.5 px-2 rounded-[7px] border border-solid border-white/[0.14] bg-white/[0.06] text-white/90 text-[11.5px] font-medium cursor-pointer hover:bg-white/[0.12]">Google Sites</button>
        </div>
        <div id="vdesk-cloak-msg" class="mt-2 text-[11px] text-amber-300 empty:hidden"></div>
      `;

      cloakPop.querySelectorAll('[data-lock-cloak]').forEach((b) => {
        b.addEventListener('click', () => {
          const nextId = b.dataset.lockCloak;
          const saved = writePrebootConfig({ completed: true, presetId: nextId });
          applyTabCloakToDocument(saved);
          try {
            const raw = localStorage.getItem('vault_os_settings_v1');
            const parsed = raw ? JSON.parse(raw) : {};
            localStorage.setItem('vault_os_settings_v1', JSON.stringify({ ...parsed, tabAppearancePreset: nextId }));
          } catch {}
          window.VaultSound?.playClick?.();
          renderCloakPop();
        });
      });

      const setPopMsg = (txt) => {
        const m = cloakPop?.querySelector('#vdesk-cloak-msg');
        if (m) m.textContent = txt;
      };

      cloakPop.querySelector('#vdesk-cloak-blank')?.addEventListener('click', () => {
        const res = launchAboutBlank(readPrebootConfig() || {}, { redirectOriginal: true });
        if (!res.ok) setPopMsg('Popup blocked — allow popups or try Blob Tab / Local .html.');
      });
      cloakPop.querySelector('#vdesk-cloak-blob')?.addEventListener('click', () => {
        const res = launchBlobTab(readPrebootConfig() || {}, { redirectOriginal: true });
        if (!res.ok) setPopMsg('Popup blocked — try Local .html or Google Sites.');
      });
      cloakPop.querySelector('#vdesk-cloak-html')?.addEventListener('click', () => {
        const res = downloadLocalHtmlLauncher(readPrebootConfig() || {});
        if (res.ok) setPopMsg(`Saved ${res.filename}.`);
      });
      cloakPop.querySelector('#vdesk-cloak-sites')?.addEventListener('click', () => {
        openGoogleSitesMirror(readPrebootConfig() || {}, { newTab: true });
      });
      cloakPop.querySelector('#vdesk-cloak-setup')?.addEventListener('click', () => {
        openPrebootGateNow();
      });
    };

    const onCloakClick = (e) => {
      e.stopPropagation();
      window.VaultSound?.playClick?.();
      if (cloakPop) {
        closeCloakPop();
        return;
      }
      cloakPop = document.createElement('div');
      cloakPop.id = 'vdesk-cloak-popover';
      cloakPop.className = 'fixed top-[52px] right-[20px] w-[308px] max-w-[calc(100vw-24px)] p-3.5 rounded-[13px] border border-solid border-white/[0.14] bg-[rgba(12,15,24,0.94)] [backdrop-filter:blur(22px)_saturate(1.4)] shadow-[0_20px_54px_rgba(0,0,0,0.72)] text-white z-[12]';
      overlay.appendChild(cloakPop);
      renderCloakPop();
    };
    const onCloakOutside = (e) => {
      if (cloakPop && !cloakPop.contains(e.target) && !cloakBtn.contains(e.target)) {
        closeCloakPop();
      }
    };
    cloakBtn.addEventListener('click', onCloakClick);
    document.addEventListener('click', onCloakOutside);
    state.runtimeCleanups.push(() => {
      closeCloakPop();
      cloakBtn.removeEventListener('click', onCloakClick);
      document.removeEventListener('click', onCloakOutside);
    });
  }

  const quipEl = document.getElementById('vdesk-quip');
  if (quipEl) {
    let quipFadeTimer = null;
    const shuffleLockQuip = () => {
      clearTimeout(quipFadeTimer);
      quipEl.style.opacity = '0';
      quipFadeTimer = setTimeout(() => {
        state.activeQuip = pickLockQuip(state.activeQuip);
        quipEl.textContent = state.activeQuip;
        quipEl.style.opacity = '';
      }, 135);
    };
    const onQuipClick = (e) => {
      e.stopPropagation();
      shuffleLockQuip();
    };
    const onQuipKey = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        shuffleLockQuip();
      }
    };
    quipEl.addEventListener('click', onQuipClick);
    quipEl.addEventListener('keydown', onQuipKey);
    state.runtimeCleanups.push(() => {
      clearTimeout(quipFadeTimer);
      quipEl.removeEventListener('click', onQuipClick);
      quipEl.removeEventListener('keydown', onQuipKey);
    });
  }

  liveOnlineService.init();
  const syncNetAndOnline = (liveSnap = liveOnlineService.getSnapshot()) => {
    const numEl = document.getElementById('vdesk-net-num');
    const text = document.getElementById('vdesk-net-text');
    const badge = document.getElementById('vdesk-net-badge');
    const isOnline = navigator.onLine !== false;
    const liveCount = isOnline
      ? (liveSnap && typeof liveSnap.count === 'number' && liveSnap.count > 0 ? liveSnap.count : 1)
      : null;
    if (numEl) {
      if (isOnline && liveCount !== null) {
        numEl.textContent = formatOnlineNumber(liveCount);
        numEl.className = 'text-[#34d399] font-bold';
      } else {
        numEl.textContent = '';
        numEl.className = 'hidden';
      }
    }
    if (text) {
      text.textContent = isOnline ? 'online' : 'Offline';
      text.className = isOnline ? '' : 'text-[#f87171]';
    }
    if (badge) {
      badge.title = liveCount !== null
        ? `${liveCount.toLocaleString('en-US')} ${liveCount === 1 ? 'person' : 'people'} online right now (anonymous count)`
        : 'Offline';
    }
  };
  const onNetChange = () => syncNetAndOnline();
  const unsubLiveOnline = liveOnlineService.subscribe(syncNetAndOnline);
  window.addEventListener('online', onNetChange);
  window.addEventListener('offline', onNetChange);
  state.runtimeCleanups.push(() => {
    unsubLiveOnline();
    window.removeEventListener('online', onNetChange);
    window.removeEventListener('offline', onNetChange);
  });

  const onCapsCheck = (e) => {
    const badge = document.getElementById('vdesk-caps-badge');
    if (!badge || typeof e.getModifierState !== 'function') return;
    badge.classList.toggle('active', Boolean(e.getModifierState('CapsLock')));
  };
  window.addEventListener('keydown', onCapsCheck);
  window.addEventListener('keyup', onCapsCheck);
  state.runtimeCleanups.push(() => {
    window.removeEventListener('keydown', onCapsCheck);
    window.removeEventListener('keyup', onCapsCheck);
  });

  const audioBtn = document.getElementById('vdesk-audio-btn');
  audioBtn?.addEventListener('click', () => {
    soundOn = toggleAudioMute();
    audioBtn.innerHTML = soundOn ? SVGS.volume : SVGS.volumeX;
  });

  const powerBtn = document.getElementById('vdesk-power-btn');
  const powerMenu = document.getElementById('vdesk-power-menu');
  const toggleFs = () => {
    window.VaultSound?.playClick?.();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
    powerMenu?.classList.remove('open');
  };
  document.getElementById('vdesk-fs-btn')?.addEventListener('click', toggleFs);
  document.getElementById('vdesk-pwr-fs')?.addEventListener('click', toggleFs);
  document.getElementById('vdesk-pwr-restart')?.addEventListener('click', () => window.location.reload());
  document.getElementById('vdesk-pwr-bios')?.addEventListener('click', () => {
    const url = new URL(window.location.href);
    url.searchParams.set('boot', '1');
    window.location.href = url.toString();
  });

  powerBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = powerMenu.classList.toggle('open');
    powerBtn.setAttribute('aria-expanded', String(isOpen));
    const fsLabel = document.getElementById('vdesk-pwr-fs-label');
    if (fsLabel) fsLabel.textContent = document.fullscreenElement ? 'Exit Fullscreen' : 'Enter Fullscreen';
    window.VaultSound?.playClick?.();
  });

  const onDocClick = (e) => {
    if (powerMenu?.classList.contains('open') && !e.target.closest('.vdesk-power-wrap')) {
      powerMenu.classList.remove('open');
      powerBtn?.setAttribute('aria-expanded', 'false');
    }
  };
  document.addEventListener('click', onDocClick);
  state.runtimeCleanups.push(() => document.removeEventListener('click', onDocClick));
}
