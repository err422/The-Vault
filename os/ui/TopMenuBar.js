/**
 * ============================================================================
 *  TopMenuBar.js — Obsidian macOS-Style Top Menu Bar for VaultOS
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  Fixed 32px command strip pinned to the roof of VaultOS. Holds the Vault
 *  launcher mark + focused app's menus on the left, and notifications,
 *  Control Center, Now Playing, user pill, and clock on the right.
 *
 *  PLAIN-ENGLISH WORKAROUND RECAP:
 *  New windows fire `window:created` BEFORE `window:focused`, so we listen
 *  to BOTH events (and run once on init). Without that, the first app you
 *  open after boot shows a mysteriously blank menu bar until you click it.
 *
 *  FUTURE-YOU TODO:
 *  - Clicking the clock could pop open a mini calendar / bell countdown.
 * ============================================================================
 */

import Store from '../core/Store.js';
import WindowManager from '../core/WindowManager.js';
import AppRegistry from '../core/AppRegistry.js';
import { showContextMenu } from './ContextMenu.js';
import { mountNowPlayingTrigger } from './NowPlayingPopover.js';
import { createAppIconEl, createUiIconEl } from './IconRegistry.js';

let _bar = null;
let _menuArea = null;
let _clockEl = null;
let _userEl = null;
let _clockInterval = null;
let _unsubs = [];
let _nowPlayingCleanup = null;

// ── Styles ─────────────────────────────────────────────────────────
function _injectStyles() {
  if (document.getElementById('vault-topmenu-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-topmenu-styles';
  s.textContent = `
    .vault-topbar {
      position: fixed;
      top: 0; left: 0; right: 0;
      height: 32px;
      z-index: 950;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 10px;
      background: rgba(10, 10, 16, 0.82);
      backdrop-filter: blur(20px) saturate(140%);
      -webkit-backdrop-filter: blur(20px) saturate(140%);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      box-shadow: 0 1px 0 rgba(0, 0, 0, 0.35);
      font-family: var(--vault-font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
      font-size: 12.5px;
      color: var(--vault-text-primary, #f4f4f7);
      user-select: none;
    }
    .vault-topbar__left {
      display: flex;
      align-items: center;
      gap: 2px;
      height: 100%;
      min-width: 0;
    }
    .vault-topbar__logo {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 24px;
      margin-right: 2px;
      cursor: pointer;
      border-radius: 6px;
      color: #c4b5fd;
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  color 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  transform 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vault-topbar__logo:hover {
      background: rgba(255, 255, 255, 0.08);
      color: #ffffff;
    }
    .vault-topbar__logo:active {
      transform: scale(0.94);
    }
    .vault-topbar__active-app {
      padding: 3px 8px;
      border-radius: 5px;
      font-weight: 600;
      letter-spacing: -0.01em;
      color: #f4f4f7;
      white-space: nowrap;
    }
    .vault-topbar__menu-item {
      padding: 3px 9px;
      border-radius: 5px;
      cursor: default;
      font-weight: 500;
      color: rgba(244, 244, 247, 0.78);
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  color 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vault-topbar__menu-item:hover {
      background: rgba(255, 255, 255, 0.09);
      color: #ffffff;
    }
    .vault-topbar__right {
      display: flex;
      align-items: center;
      gap: 6px;
      height: 100%;
      padding-right: 2px;
    }
    .vault-topbar__divider {
      width: 1px;
      height: 13px;
      background: rgba(255, 255, 255, 0.10);
      margin: 0 3px;
    }
    .vault-topbar__clock {
      font-variant-numeric: tabular-nums;
      color: rgba(244, 244, 247, 0.88);
      font-size: 12px;
      font-weight: 500;
      padding: 3px 6px;
      border-radius: 5px;
      letter-spacing: -0.01em;
    }
    .vault-topbar__user {
      font-size: 12px;
      font-weight: 500;
      color: rgba(244, 244, 247, 0.78);
      max-width: 118px;
      padding: 3px 8px;
      border-radius: 5px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  color 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vault-topbar__user:hover {
      background: rgba(255, 255, 255, 0.08);
      color: #ffffff;
    }
    .vault-topbar__bell {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border-radius: 6px;
      cursor: pointer;
      color: rgba(244, 244, 247, 0.72);
      transition: color 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  background 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vault-topbar__bell:hover {
      color: #ffffff;
      background: rgba(255, 255, 255, 0.09);
    }
  `;
  document.head.appendChild(s);
}

// ── Clock ──────────────────────────────────────────────────────────
function _updateClock() {
  if (!_clockEl) return;
  const now = new Date();
  const opts = { hour: 'numeric', minute: '2-digit', hour12: true };
  const day = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  _clockEl.textContent = `${day}  ${now.toLocaleTimeString('en-US', opts)}`;
}

// ── User label ─────────────────────────────────────────────────────
function _updateUser() {
  if (!_userEl) return;
  const ac = window.AuthCore;
  if (ac && ac.currentUser && ac.currentUsername) {
    _userEl.textContent = '@' + ac.currentUsername;
  } else {
    _userEl.textContent = 'Guest';
  }
}

// ── App menus (from focused window's manifest) ─────────────────────
function _updateMenus(data) {
  if (!_menuArea) return;
  // Clear existing menu items (keep the Vault logo at index 0)
  while (_menuArea.children.length > 1) {
    _menuArea.removeChild(_menuArea.lastChild);
  }

  const win = data?.instanceId ? WindowManager.getWindow(data.instanceId) : data;
  if (!win?.appId) {
    const desktopTag = document.createElement('span');
    desktopTag.className = 'vault-topbar__active-app';
    desktopTag.textContent = 'VaultOS';
    _menuArea.appendChild(desktopTag);
    return;
  }
  const app = AppRegistry.getApp(win.appId);
  if (!app) return;

  const appName = document.createElement('span');
  appName.className = 'vault-topbar__active-app';
  appName.textContent = app.name || win.appId;
  _menuArea.appendChild(appName);

  if (!app.menus) return;
  for (const menu of app.menus) {
    const btn = document.createElement('div');
    btn.className = 'vault-topbar__menu-item';
    btn.textContent = menu.label || '';
    btn.addEventListener('click', () => {
      if (menu.items) {
        const r = btn.getBoundingClientRect();
        showContextMenu(r.left, r.bottom + 4, menu.items);
      }
    });
    _menuArea.appendChild(btn);
  }
}

// ── Public init ─────────────────────────────────────────────────────
export function init() {
  _injectStyles();

  _bar = document.createElement('div');
  _bar.className = 'vault-topbar';

  // Left: logo + active app + menus
  _menuArea = document.createElement('div');
  _menuArea.className = 'vault-topbar__left';

  const logo = document.createElement('div');
  logo.className = 'vault-topbar__logo';
  logo.appendChild(createAppIconEl('vault-logo', { size: 18, variant: 'glyph' }));
  logo.title = 'Vault Launcher (Alt+Space)';
  logo.addEventListener('click', () => {
    Store.emit('launcher:toggle');
  });
  _menuArea.appendChild(logo);

  // Right: status tray
  const right = document.createElement('div');
  right.className = 'vault-topbar__right';

  const bell = document.createElement('span');
  bell.className = 'vault-topbar__bell';
  bell.appendChild(createUiIconEl('bell', { size: 14 }));
  bell.title = 'Notifications';
  bell.setAttribute('aria-label', 'Notifications');
  bell.addEventListener('click', () => {
    Store.emit('notifications:toggle');
  });

  const controlCenter = document.createElement('span');
  controlCenter.className = 'vault-topbar__bell vault-topbar__control-center-trigger';
  controlCenter.appendChild(createUiIconEl('sliders', { size: 14 }));
  controlCenter.title = 'Control Center';
  controlCenter.setAttribute('aria-label', 'Control Center');
  controlCenter.addEventListener('click', () => {
    Store.emit('quicksettings:toggle');
  });

  _userEl = document.createElement('span');
  _userEl.className = 'vault-topbar__user';
  _userEl.style.cursor = 'pointer';
  _userEl.title = 'Open Profile & Friends';
  _userEl.addEventListener('click', () => {
    if (window.AuthCore?.currentUser) {
      AppRegistry.launch('profile', { tab: 'profile' });
    } else if (window.authSystem?.showModal) {
      window.authSystem.showModal();
    } else {
      AppRegistry.launch('profile', { tab: 'profile' });
    }
  });

  const divider = document.createElement('span');
  divider.className = 'vault-topbar__divider';

  _clockEl = document.createElement('span');
  _clockEl.className = 'vault-topbar__clock';

  right.appendChild(bell);
  right.appendChild(controlCenter);
  _nowPlayingCleanup = mountNowPlayingTrigger(right);
  right.appendChild(divider);
  right.appendChild(_userEl);
  right.appendChild(_clockEl);

  _bar.appendChild(_menuArea);
  _bar.appendChild(right);
  document.body.appendChild(_bar);

  // Clock
  _updateClock();
  _clockInterval = setInterval(_updateClock, 30_000);

  // User
  _updateUser();
  window.addEventListener('authProfileReady', _updateUser);

  // Menus from the active app window.
  _unsubs.push(Store.on('window:created', (data) => {
    const win = data?.instanceId ? WindowManager.getWindow(data.instanceId) : WindowManager.getFocusedWindow();
    _updateMenus(win || WindowManager.getFocusedWindow());
  }));
  _unsubs.push(Store.on('window:focused', _updateMenus));
  _unsubs.push(Store.on('window:closed', () => {
    _updateMenus(WindowManager.getFocusedWindow());
  }));
  _updateMenus(WindowManager.getFocusedWindow());
}

export function destroy() {
  clearInterval(_clockInterval);
  if (_nowPlayingCleanup) {
    _nowPlayingCleanup();
    _nowPlayingCleanup = null;
  }
  for (const u of _unsubs) u();
  _unsubs = [];
  window.removeEventListener('authProfileReady', _updateUser);
  if (_bar) _bar.remove();
}

export function getElement() { return _bar; }

const TopMenuBar = { init, destroy, getElement };
export default TopMenuBar;
