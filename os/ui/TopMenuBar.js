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
import ticker from '../core/Ticker.js';
import soundEngine from '../core/SoundEngine.js';
import WindowManager from '../core/WindowManager.js';
import AppRegistry from '../core/AppRegistry.js';
import workspaceManager from '../core/WorkspaceManager.js';
import { showContextMenu } from './ContextMenu.js';
import { mountNowPlayingTrigger } from './NowPlayingPopover.js';
import { mountMusicTrigger } from './MusicMenuPopover.js';
import { createAppIconEl, createUiIconEl } from './IconRegistry.js';
import liveOnlineService, { formatOnlineNumber } from '../services/LiveOnlineService.js';

let _bar = null;
let _menuArea = null;
let _clockEl = null;
let _userEl = null;
let _bellEl = null;
let _onlineEl = null;
let _clockInterval = null;
let _unsubs = [];
let _nowPlayingCleanup = null;
let _musicMenuCleanup = null;
let _holidayTriggerCleanup = null;
let _peekHideTimer = 0;
let _pointerOverBar = false;
let _docPointerMoveHandler = null;

const TOPBAR_ACTIVE_APP_CLASS =
  'vault-topbar__active-app py-[3px] px-[8px] rounded-[5px] font-semibold tracking-[-0.01em] text-[var(--vault-text-primary,#f4f4f7)] whitespace-nowrap';
const TOPBAR_MENU_ITEM_CLASS =
  'vault-topbar__menu-item py-[3px] px-[9px] rounded-[5px] cursor-pointer font-medium text-[var(--vault-text-secondary,rgba(244,244,247,0.78))] transition-[background,color] duration-[150ms] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.09))] hover:text-[var(--vault-text-primary,#ffffff)] max-[1200px]:px-[6px] max-[820px]:hidden';
const TOPBAR_BELL_CLASS =
  'vault-topbar__bell inline-flex items-center justify-center w-[24px] h-[24px] rounded-[6px] cursor-pointer text-[var(--vault-text-secondary,rgba(244,244,247,0.74))] transition-[color,background] duration-[150ms] hover:text-[var(--vault-text-primary,#ffffff)] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.09))] [&.dnd-active]:text-[var(--vault-accent-primary,#8b5cf6)] [&.dnd-active]:bg-[var(--vault-surface-hover,rgba(255,255,255,0.09))] [&.is-active]:text-[var(--vault-accent-primary,#8b5cf6)] [&.is-active]:bg-[var(--vault-surface-hover,rgba(255,255,255,0.09))]';

function _injectStyles() {
  /* Styled with Tailwind utility classes */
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
  if (_clockInterval) {
    _clockInterval();
    _clockInterval = null;
  }
  const showSeconds = Boolean(settingsManager.get('clockShowSeconds'));
  _updateClock();
  _clockInterval = showSeconds ? ticker.onSecond(_updateClock) : ticker.on15s(_updateClock);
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
    desktopTag.className = TOPBAR_ACTIVE_APP_CLASS;
    desktopTag.textContent = 'VaultOS';
    _menuArea.appendChild(desktopTag);
    return;
  }
  const app = AppRegistry.getApp(win.appId);
  if (!app) return;

  const appName = document.createElement('span');
  appName.className = TOPBAR_ACTIVE_APP_CLASS;
  appName.textContent = win.incognito
    ? `${app.name || win.appId} (Incognito)`
    : (app.name || win.appId);
  _menuArea.appendChild(appName);

  if (!app.menus) return;
  for (const menu of app.menus) {
    const btn = document.createElement('div');
    btn.className = TOPBAR_MENU_ITEM_CLASS;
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
  _bar.className = 'vault-topbar fixed top-0 inset-x-0 h-[var(--vault-menubar-height,32px)] z-[950] flex items-center justify-between gap-[8px] px-[10px] bg-[var(--vault-topbar-bg,rgba(10,10,16,0.84))] [backdrop-filter:var(--vault-glass-blur,blur(18px)_saturate(140%))] [-webkit-backdrop-filter:var(--vault-glass-blur,blur(18px)_saturate(140%))] border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] shadow-[var(--vault-shadow-menubar,0_1px_0_rgba(0,0,0,0.25))] font-sans text-[12.5px] text-[var(--vault-text-primary,#f4f4f7)] select-none [transform:translate3d(0,0,0)] opacity-100 will-change-[transform,opacity] [transition:transform_180ms_cubic-bezier(0.16,1,0.3,1),opacity_160ms_cubic-bezier(0.16,1,0.3,1)] max-[1200px]:px-[8px] max-[1200px]:gap-[6px]';

  _menuArea = document.createElement('div');
  _menuArea.className = 'vault-topbar__left flex items-center gap-[2px] h-full min-w-0 overflow-hidden flex-auto';

  const logo = document.createElement('div');
  logo.className = 'vault-topbar__logo flex items-center justify-center w-[28px] h-[24px] mr-[2px] cursor-pointer rounded-[6px] text-[var(--vault-accent-secondary,#a78bfa)] [transition:background_150ms_cubic-bezier(0.16,1,0.3,1),color_150ms,transform_150ms] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.08))] hover:text-[var(--vault-text-primary,#ffffff)] active:[transform:scale(0.94)]';
  logo.appendChild(createAppIconEl('vault-logo', { size: 18, variant: 'glyph' }));
  logo.title = 'Vault Launcher (Alt+Space)';
  logo.addEventListener('click', () => {
    soundEngine.playClick();
    Store.emit('launcher:toggle');
  });
  _menuArea.appendChild(logo);

  const right = document.createElement('div');
  right.className = 'vault-topbar__right flex items-center gap-[5px] h-full pr-[2px] shrink-0 max-[1200px]:gap-[3px]';

  _bellEl = document.createElement('span');
  _bellEl.className = TOPBAR_BELL_CLASS;
  _bellEl.appendChild(createUiIconEl('bell', { size: 14 }));
  _bellEl.title = 'Notifications';
  _bellEl.setAttribute('aria-label', 'Notifications');
  _bellEl.addEventListener('click', () => {
    soundEngine.playClick();
    Store.emit('notifications:toggle');
  });

  const controlCenter = document.createElement('span');
  controlCenter.className = `${TOPBAR_BELL_CLASS} vault-topbar__control-center-trigger`;
  controlCenter.appendChild(createUiIconEl('sliders', { size: 14 }));
  controlCenter.title = 'Control Center';
  controlCenter.setAttribute('aria-label', 'Control Center');
  controlCenter.addEventListener('click', () => {
    soundEngine.playClick();
    Store.emit('quicksettings:toggle');
  });

  const decoyBtn = document.createElement('span');
  decoyBtn.className = `${TOPBAR_BELL_CLASS} vault-topbar__decoy-trigger`;
  decoyBtn.appendChild(createUiIconEl('eye-off', { size: 13.5 }));
  decoyBtn.title = 'Boss Key Decoy Screen + Mute (Ctrl+Shift+D)';
  decoyBtn.setAttribute('aria-label', 'Toggle Boss Key Decoy Screen');
  decoyBtn.addEventListener('click', () => {
    Store.emit('decoy:toggle');
  });

  const lockBtn = document.createElement('span');
  lockBtn.className = `${TOPBAR_BELL_CLASS} vault-topbar__lock-trigger`;
  lockBtn.appendChild(createUiIconEl('lock', { size: 13.5 }));
  lockBtn.title = 'Lock Screen (Alt+L)';
  lockBtn.setAttribute('aria-label', 'Lock Screen');
  lockBtn.addEventListener('click', () => {
    soundEngine.playLock();
    Store.emit('vault:lock');
    window.authSystem?.lockScreen?.();
  });

  _userEl = document.createElement('span');
  _userEl.className = 'vault-topbar__user text-[12px] font-medium text-[var(--vault-text-secondary,rgba(244,244,247,0.78))] max-w-[118px] py-[3px] px-[8px] rounded-[5px] overflow-hidden text-ellipsis whitespace-nowrap cursor-pointer transition-[background,color] duration-[150ms] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.08))] hover:text-[var(--vault-text-primary,#ffffff)] max-[1200px]:max-w-[84px] max-[1200px]:px-[5px] max-[980px]:hidden';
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
  divider.className = 'vault-topbar__divider w-[1px] h-[13px] bg-[var(--vault-border-default,rgba(255,255,255,0.12))] mx-[3px] max-[980px]:hidden';

  _clockEl = document.createElement('span');
  _clockEl.className = 'vault-topbar__clock tabular-nums text-[var(--vault-text-primary,rgba(244,244,247,0.9))] text-[12px] font-medium py-[3px] px-[6px] rounded-[5px] tracking-[-0.01em] whitespace-nowrap max-[980px]:text-[11.5px] max-[980px]:px-[4px]';

  const wsBtn = document.createElement('span');
  wsBtn.className = 'vault-topbar__ws-btn inline-flex items-center gap-[5px] h-[22px] max-w-[152px] px-[8px] rounded-[6px] cursor-pointer text-[11px] font-semibold text-[var(--vault-text-secondary,rgba(244,244,247,0.82))] bg-[rgba(255,255,255,0.04)] border border-solid border-[rgba(255,255,255,0.08)] transition-[background,color,border-color] duration-[150ms] whitespace-nowrap overflow-hidden hover:text-[var(--vault-text-primary,#ffffff)] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.10))] hover:border-[rgba(255,255,255,0.16)] [&.is-space]:text-[#7dd3fc] [&.is-space]:bg-[rgba(56,189,248,0.12)] [&.is-space]:border-[rgba(56,189,248,0.34)] [&.is-active]:text-white [&.is-active]:border-[rgba(var(--vault-accent-rgb,139,92,246),0.72)] [&.is-active]:bg-[rgba(var(--vault-accent-rgb,139,92,246),0.22)] max-[1200px]:max-w-[112px] max-[1200px]:px-[6px]';
  wsBtn.setAttribute('role', 'button');
  wsBtn.setAttribute('tabindex', '0');
  const syncWsBtn = () => {
    const active = workspaceManager.getActiveWorkspace();
    const total = workspaceManager.getAllWorkspaces().length;
    const isSpace = active?.type === 'space';
    wsBtn.classList.toggle('is-space', isSpace);
    const lbl = document.createElement('span');
    lbl.className = 'vault-topbar__ws-label overflow-hidden text-ellipsis whitespace-nowrap max-[980px]:hidden';
    lbl.textContent = isSpace ? `Space: ${active.name}` : (active?.name || 'Desktop 1');
    const nodes = [createUiIconEl(isSpace ? 'maximize-2' : 'layers', { size: 12 }), lbl];
    if (total > 1) {
      const idx = workspaceManager.getAllWorkspaces().findIndex((w) => w.id === active?.id) + 1;
      const cnt = document.createElement('span');
      cnt.className = 'vault-topbar__ws-count text-[10px] opacity-[0.72] tabular-nums shrink-0';
      cnt.textContent = `${idx}/${total}`;
      nodes.push(cnt);
    }
    wsBtn.replaceChildren(...nodes);
    wsBtn.title = `${lbl.textContent}: Click for Task View (F3), right-click to switch, scroll to cycle`;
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
  missionBtn.className = `${TOPBAR_BELL_CLASS} vault-topbar__mission-trigger`;
  missionBtn.setAttribute('role', 'button');
  missionBtn.setAttribute('tabindex', '0');
  missionBtn.appendChild(createUiIconEl('layout', { size: 14 }));
  missionBtn.title = 'Task View & Virtual Desktops (F3 / Alt+M)';
  missionBtn.setAttribute('aria-label', 'Task View');
  missionBtn.addEventListener('click', () => {
    soundEngine.playClick();
    Store.emit('mission-control:toggle');
  });
  missionBtn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      soundEngine.playClick();
      Store.emit('mission-control:toggle');
    }
  });
  _unsubs.push(Store.on('mission-control:changed', ({ open }) => {
    missionBtn.classList.toggle('is-active', Boolean(open));
  }));

  const studyBtn = document.createElement('span');
  studyBtn.className = 'vault-topbar__study-btn inline-flex items-center gap-[5px] h-[22px] px-[8px] rounded-[6px] cursor-pointer text-[11px] font-semibold text-[var(--vault-text-secondary,rgba(244,244,247,0.78))] transition-[background,color,border-color] duration-[150ms] border border-solid border-transparent hover:text-[var(--vault-text-primary,#ffffff)] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.09))] [&.is-active]:text-[#6ee7b7] [&.is-active]:bg-[rgba(16,185,129,0.16)] [&.is-active]:border-[rgba(16,185,129,0.42)] max-[980px]:px-[6px]';
  studyBtn.setAttribute('role', 'button');
  studyBtn.setAttribute('tabindex', '0');
  const syncStudyBtn = () => {
    const active = Boolean(settingsManager.get('studyMode'));
    studyBtn.classList.toggle('is-active', active);
    const studyLbl = document.createElement('span');
    studyLbl.className = 'max-[1120px]:hidden';
    studyLbl.textContent = active ? 'Study On' : 'Study';
    studyBtn.replaceChildren(
      createUiIconEl('graduation-cap', { size: 13 }),
      studyLbl
    );
    studyBtn.title = active
      ? 'Study Mode active: Activity Hub, Vault Versus & Obsidian Casino hidden (click to exit)'
      : 'Enable Study Mode: hide Activity Hub, Vault Versus & Obsidian Casino';
    studyBtn.setAttribute('aria-label', active ? 'Disable Study Mode' : 'Enable Study Mode');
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
  if (new Date().getMonth() === 11) {
    const holidaySlot = document.createElement('span');
    holidaySlot.className = 'contents';
    right.appendChild(holidaySlot);
    let cancelled = false;
    _holidayTriggerCleanup = () => { cancelled = true; };
    import('./HolidayAtmosphere.js')
      .then(({ mountHolidayTrigger }) => {
        if (cancelled || !holidaySlot.isConnected) return;
        const cleanup = mountHolidayTrigger(holidaySlot);
        _holidayTriggerCleanup = () => { cleanup?.(); holidaySlot.remove(); };
      })
      .catch((err) => {
        console.warn('[TopMenuBar] HolidayAtmosphere trigger unavailable:', err?.message || err);
      });
  }
  wsBtn.classList.add('max-[1020px]:hidden');
  _userEl.classList.add('max-[940px]:hidden');
  _onlineEl = document.createElement('span');
  _onlineEl.id = 'vault-live-online-pill';
  _onlineEl.className = 'vault-topbar__online-pill hidden items-center gap-[4px] h-[22px] px-[8px] rounded-[5px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.1))] bg-[var(--vault-surface-raised,rgba(255,255,255,0.05))] text-[var(--vault-text-primary,#f3f0fa)] text-[11.5px] font-semibold whitespace-nowrap tabular-nums select-none';
  _onlineEl.setAttribute('role', 'status');
  _onlineEl.setAttribute('aria-live', 'polite');
  const onlineCountNum = document.createElement('span');
  onlineCountNum.id = 'vault-live-online-num';
  onlineCountNum.className = 'text-[#34d399] in-data-[theme=light]:text-[#15803d] font-bold tabular-nums';
  const onlineCountLabel = document.createElement('span');
  onlineCountLabel.id = 'vault-live-online-count';
  onlineCountLabel.textContent = 'online';
  _onlineEl.append(onlineCountNum, onlineCountLabel);

  const syncOnlineChip = (snap) => {
    if (!_onlineEl) return;
    const count = snap && typeof snap.count === 'number' && snap.count > 0 ? snap.count : null;
    if (count === null) {
      _onlineEl.classList.add('hidden');
      _onlineEl.classList.remove('inline-flex');
      return;
    }
    onlineCountNum.textContent = formatOnlineNumber(count);
    const noun = count === 1 ? 'person' : 'people';
    _onlineEl.title = `${count.toLocaleString('en-US')} ${noun} online right now (anonymous count)`;
    _onlineEl.setAttribute('aria-label', `${count} ${noun} online right now`);
    _onlineEl.classList.remove('hidden');
    _onlineEl.classList.add('inline-flex');
  };

  _unsubs.push(liveOnlineService.subscribe(syncOnlineChip));
  _unsubs.push(Store.on('presence:onlineCount', syncOnlineChip));

  right.appendChild(wsBtn);
  right.appendChild(missionBtn);
  right.appendChild(_bellEl);
  right.appendChild(controlCenter);
  right.appendChild(decoyBtn);
  right.appendChild(lockBtn);
  _musicMenuCleanup = mountMusicTrigger(right);
  _nowPlayingCleanup = mountNowPlayingTrigger(right);
  right.appendChild(_onlineEl);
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
  if (_clockInterval) {
    _clockInterval();
    _clockInterval = null;
  }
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
  if (_holidayTriggerCleanup) {
    _holidayTriggerCleanup();
    _holidayTriggerCleanup = null;
  }
  for (const u of _unsubs) u();
  _unsubs = [];
  window.removeEventListener('authProfileReady', _updateUser);
  if (_bar) _bar.remove();
  _onlineEl = null;
}

export function getElement() { return _bar; }

const TopMenuBar = { init, destroy, getElement };
export default TopMenuBar;
