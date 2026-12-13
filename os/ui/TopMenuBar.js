/**
 * ============================================================================
 *  TopMenuBar.js — Obsidian Top Menu Bar (Real Clock, Lock Button & Themes)
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  Now actually obeys your clock settings (12h/24h, show/hide date, show/hide
 *  seconds with smart 1s vs 15s ticking), includes a 1-click Lock Screen button
 *  (+ Alt+L / Alt+Shift+L), and dispatches real app menu actions so menus like
 *  "Settings -> Reset to Defaults" aren't just decorative text!
 * ============================================================================
 */

import Store from '../core/Store.js';
import settingsManager from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import WindowManager from '../core/WindowManager.js';
import AppRegistry from '../core/AppRegistry.js';
import workspaceManager from '../core/WorkspaceManager.js';
import { showContextMenu } from './ContextMenu.js';
import { mountNowPlayingTrigger } from './NowPlayingPopover.js';
import { mountMusicTrigger } from './MusicMenuPopover.js';
import { createAppIconEl, createUiIconEl } from './IconRegistry.js';

let _bar = null;
let _menuArea = null;
let _clockEl = null;
let _userEl = null;
let _bellEl = null;
let _clockInterval = null;
let _unsubs = [];
let _nowPlayingCleanup = null;
let _musicMenuCleanup = null;
let _peekHideTimer = 0;
let _pointerOverBar = false;
let _docPointerMoveHandler = null;

function _injectStyles() {
  if (document.getElementById('vault-topmenu-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-topmenu-styles';
  s.textContent = `
    .vault-topbar {
      position: fixed;
      top: 0; left: 0; right: 0;
      height: var(--vault-menubar-height, 32px);
      z-index: 950;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 10px;
      background: var(--vault-topbar-bg, rgba(10, 10, 16, 0.84));
      backdrop-filter: var(--vault-glass-blur, blur(18px) saturate(140%));
      -webkit-backdrop-filter: var(--vault-glass-blur, blur(18px) saturate(140%));
      border-bottom: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
      box-shadow: var(--vault-shadow-menubar, 0 1px 0 rgba(0, 0, 0, 0.25));
      font-family: var(--vault-font-sans, system-ui, sans-serif);
      font-size: 12.5px;
      color: var(--vault-text-primary, #f4f4f7);
      user-select: none;
      transform: translate3d(0, 0, 0);
      opacity: 1;
      will-change: transform, opacity;
      transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1),
                  opacity 160ms cubic-bezier(0.16, 1, 0.3, 1);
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
      color: var(--vault-accent-secondary, #a78bfa);
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  color 150ms, transform 150ms;
    }
    .vault-topbar__logo:hover {
      background: var(--vault-surface-hover, rgba(255, 255, 255, 0.08));
      color: var(--vault-text-primary, #ffffff);
    }
    .vault-topbar__logo:active { transform: scale(0.94); }
    .vault-topbar__active-app {
      padding: 3px 8px;
      border-radius: 5px;
      font-weight: 600;
      letter-spacing: -0.01em;
      color: var(--vault-text-primary, #f4f4f7);
      white-space: nowrap;
    }
    .vault-topbar__menu-item {
      padding: 3px 9px;
      border-radius: 5px;
      cursor: pointer;
      font-weight: 500;
      color: var(--vault-text-secondary, rgba(244, 244, 247, 0.78));
      transition: background 150ms, color 150ms;
    }
    .vault-topbar__menu-item:hover {
      background: var(--vault-surface-hover, rgba(255, 255, 255, 0.09));
      color: var(--vault-text-primary, #ffffff);
    }
    .vault-topbar__right {
      display: flex;
      align-items: center;
      gap: 5px;
      height: 100%;
      padding-right: 2px;
    }
    .vault-topbar__divider {
      width: 1px;
      height: 13px;
      background: var(--vault-border-default, rgba(255, 255, 255, 0.12));
      margin: 0 3px;
    }
    .vault-topbar__clock {
      font-variant-numeric: tabular-nums;
      color: var(--vault-text-primary, rgba(244, 244, 247, 0.9));
      font-size: 12px;
      font-weight: 500;
      padding: 3px 6px;
      border-radius: 5px;
      letter-spacing: -0.01em;
      white-space: nowrap;
    }
    .vault-topbar__user {
      font-size: 12px;
      font-weight: 500;
      color: var(--vault-text-secondary, rgba(244, 244, 247, 0.78));
      max-width: 118px;
      padding: 3px 8px;
      border-radius: 5px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      transition: background 150ms, color 150ms;
    }
    .vault-topbar__user:hover {
      background: var(--vault-surface-hover, rgba(255, 255, 255, 0.08));
      color: var(--vault-text-primary, #ffffff);
    }
    .vault-topbar__bell {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border-radius: 6px;
      cursor: pointer;
      color: var(--vault-text-secondary, rgba(244, 244, 247, 0.74));
      transition: color 150ms, background 150ms;
    }
    .vault-topbar__bell:hover {
      color: var(--vault-text-primary, #ffffff);
      background: var(--vault-surface-hover, rgba(255, 255, 255, 0.09));
    }
    .vault-topbar__bell.dnd-active,
    .vault-topbar__bell.is-active {
      color: var(--vault-accent-primary, #8b5cf6);
      background: var(--vault-surface-hover, rgba(255, 255, 255, 0.09));
    }
    .vault-topbar__study-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 22px;
      padding: 0 8px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 11px;
      font-weight: 600;
      color: var(--vault-text-secondary, rgba(244, 244, 247, 0.78));
      transition: background 150ms, color 150ms, border-color 150ms;
      border: 1px solid transparent;
    }
    .vault-topbar__study-btn:hover {
      color: var(--vault-text-primary, #ffffff);
      background: var(--vault-surface-hover, rgba(255, 255, 255, 0.09));
    }
    .vault-topbar__study-btn.is-active {
      color: #6ee7b7;
      background: rgba(16, 185, 129, 0.16);
      border-color: rgba(16, 185, 129, 0.42);
    }
    .vault-topbar__ws-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 22px;
      max-width: 152px;
      padding: 0 8px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 11px;
      font-weight: 600;
      color: var(--vault-text-secondary, rgba(244, 244, 247, 0.82));
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.08);
      transition: background 150ms, color 150ms, border-color 150ms;
      white-space: nowrap;
      overflow: hidden;
    }
    .vault-topbar__ws-btn:hover {
      color: var(--vault-text-primary, #ffffff);
      background: var(--vault-surface-hover, rgba(255, 255, 255, 0.10));
      border-color: rgba(255, 255, 255, 0.16);
    }
    .vault-topbar__ws-btn.is-space {
      color: #7dd3fc;
      background: rgba(56, 189, 248, 0.12);
      border-color: rgba(56, 189, 248, 0.34);
    }
    .vault-topbar__ws-btn.is-active {
      color: #ffffff;
      border-color: rgba(var(--vault-accent-rgb, 139, 92, 246), 0.72);
      background: rgba(var(--vault-accent-rgb, 139, 92, 246), 0.22);
    }
    .vault-topbar__ws-label {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vault-topbar__ws-count {
      font-size: 10px;
      opacity: 0.72;
      font-variant-numeric: tabular-nums;
      flex-shrink: 0;
    }
  `;
  document.head.appendChild(s);
}

function _updateClock() {
  if (!_clockEl) return;
  const now = new Date();
  const use24h = Boolean(settingsManager.get('clock24h'));
  const showSeconds = Boolean(settingsManager.get('clockShowSeconds'));
  const showDate = settingsManager.get('clockShowDate') !== false;

  const timeOpts = {
    hour: use24h ? '2-digit' : 'numeric',
    minute: '2-digit',
    hour12: !use24h
  };
  if (showSeconds) timeOpts.second = '2-digit';

  const timeStr = now.toLocaleTimeString('en-US', timeOpts);
  if (showDate) {
    const dayStr = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    _clockEl.textContent = `${dayStr}  ${timeStr}`;
  } else {
    _clockEl.textContent = timeStr;
  }
}

function _restartClockTimer() {
  if (_clockInterval) clearInterval(_clockInterval);
  const showSeconds = Boolean(settingsManager.get('clockShowSeconds'));
  _updateClock();
  _clockInterval = setInterval(_updateClock, showSeconds ? 1000 : 15_000);
}

function _updateBellDnd() {
  if (!_bellEl) return;
  const dnd = Boolean(settingsManager.get('dndEnabled'));
  _bellEl.classList.toggle('dnd-active', dnd);
  _bellEl.title = dnd ? 'Notifications (Do Not Disturb On)' : 'Notifications';
}

function _updateUser() {
  if (!_userEl) return;
  const ac = window.AuthCore;
  if (ac && ac.currentUser && ac.currentUsername) {
    _userEl.textContent = '@' + ac.currentUsername;
  } else {
    _userEl.textContent = 'Guest';
  }
}

function _updateMenus(data) {
  if (!_menuArea) return;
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
  appName.textContent = win.incognito
    ? `${app.name || win.appId} (Incognito)`
    : (app.name || win.appId);
  _menuArea.appendChild(appName);

  if (!app.menus) return;
  for (const menu of app.menus) {
    const btn = document.createElement('div');
    btn.className = 'vault-topbar__menu-item';
    btn.textContent = menu.label || '';
    btn.addEventListener('click', () => {
      if (!menu.items) return;
      const r = btn.getBoundingClientRect();
      // Wrap string action names so clicking top-bar app menus actually emits them!
      const mappedItems = menu.items.map((item) => {
        if (item.type === 'separator') return item;
        if (typeof item.action === 'string') {
          const actionName = item.action;
          return {
            ...item,
            action: () => {
              soundEngine.playClick();
              Store.emit('menu:action', { action: actionName, appId: win.appId, instanceId: win.instanceId });
              Store.emit(actionName, { appId: win.appId, instanceId: win.instanceId });
            }
          };
        }
        return item;
      });
      showContextMenu(r.left, r.bottom + 4, mappedItems);
    });
    _menuArea.appendChild(btn);
  }
}

export function init() {
  _injectStyles();

  _bar = document.createElement('div');
  _bar.className = 'vault-topbar';

  _menuArea = document.createElement('div');
  _menuArea.className = 'vault-topbar__left';

  const logo = document.createElement('div');
  logo.className = 'vault-topbar__logo';
  logo.appendChild(createAppIconEl('vault-logo', { size: 18, variant: 'glyph' }));
  logo.title = 'Vault Launcher (Alt+Space)';
  logo.addEventListener('click', () => {
    soundEngine.playClick();
    Store.emit('launcher:toggle');
  });
  _menuArea.appendChild(logo);

  const right = document.createElement('div');
  right.className = 'vault-topbar__right';

  _bellEl = document.createElement('span');
  _bellEl.className = 'vault-topbar__bell';
  _bellEl.appendChild(createUiIconEl('bell', { size: 14 }));
  _bellEl.title = 'Notifications';
  _bellEl.setAttribute('aria-label', 'Notifications');
  _bellEl.addEventListener('click', () => {
    soundEngine.playClick();
    Store.emit('notifications:toggle');
  });

  const controlCenter = document.createElement('span');
  controlCenter.className = 'vault-topbar__bell vault-topbar__control-center-trigger';
  controlCenter.appendChild(createUiIconEl('sliders', { size: 14 }));
  controlCenter.title = 'Control Center';
  controlCenter.setAttribute('aria-label', 'Control Center');
  controlCenter.addEventListener('click', () => {
    soundEngine.playClick();
    Store.emit('quicksettings:toggle');
  });

  const lockBtn = document.createElement('span');
  lockBtn.className = 'vault-topbar__bell vault-topbar__lock-trigger';
  lockBtn.appendChild(createUiIconEl('lock', { size: 13.5 }));
  lockBtn.title = 'Lock Screen (Alt+L)';
  lockBtn.setAttribute('aria-label', 'Lock Screen');
  lockBtn.addEventListener('click', () => {
    soundEngine.playLock();
    Store.emit('vault:lock');
    window.authSystem?.lockScreen?.();
  });

  _userEl = document.createElement('span');
  _userEl.className = 'vault-topbar__user';
  _userEl.style.cursor = 'pointer';
  _userEl.title = 'Open Profile & Friends';
  _userEl.addEventListener('click', () => {
    soundEngine.playClick();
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

  const wsBtn = document.createElement('span');
  wsBtn.className = 'vault-topbar__ws-btn';
  wsBtn.setAttribute('role', 'button');
  wsBtn.setAttribute('tabindex', '0');
  const syncWsBtn = () => {
    const active = workspaceManager.getActiveWorkspace();
    const total = workspaceManager.getAllWorkspaces().length;
    const isSpace = active?.type === 'space';
    wsBtn.classList.toggle('is-space', isSpace);
    const lbl = document.createElement('span');
    lbl.className = 'vault-topbar__ws-label';
    lbl.textContent = isSpace ? `Space: ${active.name}` : (active?.name || 'Desktop 1');
    const nodes = [createUiIconEl(isSpace ? 'maximize-2' : 'layers', { size: 12 }), lbl];
    if (total > 1) {
      const idx = workspaceManager.getAllWorkspaces().findIndex((w) => w.id === active?.id) + 1;
      const cnt = document.createElement('span');
      cnt.className = 'vault-topbar__ws-count';
      cnt.textContent = `${idx}/${total}`;
      nodes.push(cnt);
    }
    wsBtn.replaceChildren(...nodes);
    wsBtn.title = `${lbl.textContent} — Click for Task View (F3), right-click to switch, scroll to cycle`;
    wsBtn.setAttribute('aria-label', `Active workspace: ${lbl.textContent}`);
  };
  wsBtn.addEventListener('click', () => {
    soundEngine.playClick();
    Store.emit('mission-control:toggle');
  });
  wsBtn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      Store.emit('mission-control:toggle');
    }
  });
  wsBtn.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) < 4 && Math.abs(e.deltaX) < 4) return;
    e.preventDefault();
    const delta = (e.deltaY || e.deltaX) > 0 ? 1 : -1;
    workspaceManager.cycleWorkspace(delta);
  }, { passive: false });
  wsBtn.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const all = workspaceManager.getAllWorkspaces();
    const activeId = workspaceManager.getActiveWorkspaceId();
    const items = all.map((ws) => ({
      label: ws.type === 'space' ? `Fullscreen: ${ws.name}` : ws.name,
      icon: ws.id === activeId ? 'check' : (ws.type === 'space' ? 'maximize-2' : 'monitor'),
      action: () => workspaceManager.switchWorkspace(ws.id)
    }));
    if (workspaceManager.canCreateDesktop()) {
      items.push({ type: 'separator' });
      items.push({
        label: 'New Desktop',
        icon: 'plus',
        action: () => {
          const created = workspaceManager.createDesktop();
          if (created) workspaceManager.switchWorkspace(created.id);
        }
      });
    }
    items.push({
      label: 'Open Task View',
      icon: 'layout',
      action: () => Store.emit('mission-control:toggle')
    });
    const r = wsBtn.getBoundingClientRect();
    showContextMenu(r.left, r.bottom + 4, items);
  });
  syncWsBtn();
  _unsubs.push(Store.on('workspace:changed', syncWsBtn));
  _unsubs.push(Store.on('workspace:listChanged', syncWsBtn));
  _unsubs.push(Store.on('mission-control:changed', ({ open }) => {
    wsBtn.classList.toggle('is-active', Boolean(open));
  }));

  const missionBtn = document.createElement('span');
  missionBtn.className = 'vault-topbar__bell vault-topbar__mission-trigger';
  missionBtn.appendChild(createUiIconEl('layout', { size: 14 }));
  missionBtn.title = 'Task View & Virtual Desktops (F3 / Alt+M)';
  missionBtn.setAttribute('aria-label', 'Task View');
  missionBtn.addEventListener('click', () => {
    soundEngine.playClick();
    Store.emit('mission-control:toggle');
  });
  _unsubs.push(Store.on('mission-control:changed', ({ open }) => {
    missionBtn.classList.toggle('is-active', Boolean(open));
  }));

  const studyBtn = document.createElement('span');
  studyBtn.className = 'vault-topbar__study-btn';
  studyBtn.setAttribute('role', 'button');
  studyBtn.setAttribute('tabindex', '0');
  const syncStudyBtn = () => {
    const active = Boolean(settingsManager.get('studyMode'));
    studyBtn.classList.toggle('is-active', active);
    studyBtn.replaceChildren(
      createUiIconEl('graduation-cap', { size: 13 }),
      document.createTextNode(active ? 'Study On' : 'Study')
    );
    studyBtn.title = active
      ? 'Study Mode active — Activity Hub & UGS Hub hidden (click to exit)'
      : 'Enable Study Mode — hide Activity Hub & UGS Hub';
    studyBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
  };
  const toggleStudyMode = () => {
    const next = !Boolean(settingsManager.get('studyMode'));
    settingsManager.set('studyMode', next);
    soundEngine.playToggle(next);
  };
  studyBtn.addEventListener('click', toggleStudyMode);
  studyBtn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleStudyMode(); }
  });
  syncStudyBtn();

  right.appendChild(studyBtn);
  right.appendChild(wsBtn);
  right.appendChild(missionBtn);
  right.appendChild(_bellEl);
  right.appendChild(controlCenter);
  right.appendChild(lockBtn);
  _musicMenuCleanup = mountMusicTrigger(right);
  _nowPlayingCleanup = mountNowPlayingTrigger(right);
  right.appendChild(divider);
  right.appendChild(_userEl);
  right.appendChild(_clockEl);

  _bar.appendChild(_menuArea);
  _bar.appendChild(right);
  document.body.appendChild(_bar);

  _restartClockTimer();
  _updateBellDnd();
  _updateUser();
  window.addEventListener('authProfileReady', _updateUser);

  _unsubs.push(Store.on('settings:changed', ({ key }) => {
    if (key === 'clock24h' || key === 'clockShowSeconds' || key === 'clockShowDate' || key === null) {
      _restartClockTimer();
    }
    if (key === 'dndEnabled' || key === null) {
      _updateBellDnd();
    }
    if (key === 'studyMode' || key === null) {
      syncStudyBtn();
    }
  }));

  // Smooth dock-style top-edge peek when a window is maximized
  const schedulePeekHide = (delayMs = 220) => {
    window.clearTimeout(_peekHideTimer);
    _peekHideTimer = window.setTimeout(() => {
      if (!_bar || _pointerOverBar) return;
      _bar.classList.remove('is-peeking');
    }, delayMs);
  };

  _bar.addEventListener('pointerenter', () => {
    _pointerOverBar = true;
    window.clearTimeout(_peekHideTimer);
  });
  _bar.addEventListener('pointerleave', () => {
    _pointerOverBar = false;
    if (document.body.classList.contains('os-window-maximized')) {
      schedulePeekHide(220);
    }
  });

  _docPointerMoveHandler = (e) => {
    if (!_bar) return;
    if (document.body.classList.contains('auth-gated')) {
      _bar.classList.remove('is-peeking');
      return;
    }
    if (!document.body.classList.contains('os-window-maximized')) {
      if (_bar.classList.contains('is-peeking')) _bar.classList.remove('is-peeking');
      return;
    }
    if (e.clientY <= 3) {
      window.clearTimeout(_peekHideTimer);
      _bar.classList.add('is-peeking');
    } else if (_bar.classList.contains('is-peeking') && !_pointerOverBar && e.clientY > 44) {
      schedulePeekHide(220);
    }
  };
  document.addEventListener('pointermove', _docPointerMoveHandler, { passive: true });

  _unsubs.push(Store.on('window:stateChanged', () => {
    if (_bar && !document.body.classList.contains('os-window-maximized')) {
      _bar.classList.remove('is-peeking');
    }
  }));
  _unsubs.push(Store.on('vault:lock', () => {
    if (_bar) _bar.classList.remove('is-peeking');
  }));

  _unsubs.push(Store.on('window:created', (data) => {
    const win = data?.instanceId ? WindowManager.getWindow(data.instanceId) : WindowManager.getFocusedWindow();
    _updateMenus(win || WindowManager.getFocusedWindow());
  }));
  _unsubs.push(Store.on('window:focused', _updateMenus));
  _unsubs.push(Store.on('window:closed', () => _updateMenus(WindowManager.getFocusedWindow())));
  _updateMenus(WindowManager.getFocusedWindow());
}

export function destroy() {
  clearInterval(_clockInterval);
  window.clearTimeout(_peekHideTimer);
  if (_docPointerMoveHandler) {
    document.removeEventListener('pointermove', _docPointerMoveHandler);
    _docPointerMoveHandler = null;
  }
  if (_nowPlayingCleanup) {
    _nowPlayingCleanup();
    _nowPlayingCleanup = null;
  }
  if (_musicMenuCleanup) {
    _musicMenuCleanup();
    _musicMenuCleanup = null;
  }
  for (const u of _unsubs) u();
  _unsubs = [];
  window.removeEventListener('authProfileReady', _updateUser);
  if (_bar) _bar.remove();
}

export function getElement() { return _bar; }

const TopMenuBar = { init, destroy, getElement };
export default TopMenuBar;
