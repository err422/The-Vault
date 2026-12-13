/**
 * ============================================================================
 *  TaskbarDock.js — Reactive Obsidian Floating Dock (Auto-Hide + Size + Magnify)
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  The dock finally listens to SettingsManager instead of doing whatever it
 *  feels like:
 *   - `dockAutoHide: false` => Always Visible floating dock
 *   - `dockAutoHide: true`  => Auto-hides cleanly when any window is open
 *   - `dockIconSize`        => Smooth 34px-56px icon sizing
 *   - `dockMagnification`   => macOS-style hover lift & scale (auto-disabled
 *                              whenever Reduced Motion is active!)
 *
 *  FRAGILE-CODE WARNING:
 *  Keep the 240ms `_hideTimer` grace period on pointerleave so brushing from
 *  the bottom hot-zone onto a dock icon doesn't slam the dock shut in your face.
 * ============================================================================
 */

import Store from '../core/Store.js';
import settingsManager from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import AppRegistry from '../core/AppRegistry.js';
import WindowManager from '../core/WindowManager.js';
import workspaceManager from '../core/WorkspaceManager.js';
import { showContextMenu } from './ContextMenu.js';
import { renderIconInto, createUiIconEl } from './IconRegistry.js';

const PINNED_IDS = ['file-explorer', 'browser', 'games', 'ugs-hub', 'profile', 'terminal', 'notes', 'vault-math', 'settings', 'vault-hub'];
const REMOVED_APP_IDS = new Set(['bell', 'lounge']);
const HOTZONE_EDGE_PX = 16;

let _dock = null;
let _hotzone = null;
let _hintBar = null;
let _pinnedContainer = null;
let _runningContainer = null;
let _unsubs = [];
let _pointerOverDock = false;
let _tourForceVisible = false;
let _hideTimer = 0;
let _peekTimer = 0;
let _docPointerMoveHandler = null;

function _isAutoHideEnabled() {
  return settingsManager.get('dockAutoHide') !== false || document.body.classList.contains('os-window-maximized');
}

function _isMagnificationEnabled() {
  return settingsManager.get('dockMagnification') !== false && !settingsManager.get('reducedMotion');
}

function _getIconPx() {
  return Math.max(34, Math.min(56, Number(settingsManager.get('dockIconSize') ?? 42) || 42));
}

function _getDockPosition() {
  const pos = settingsManager.get('dockPosition');
  return (pos === 'left' || pos === 'right') ? pos : 'bottom';
}

function _injectStyles() {
  if (document.getElementById('vault-dock-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-dock-styles';
  s.textContent = `
    .vault-dock-hotzone {
      position: fixed;
      left: 0; right: 0; bottom: 0;
      height: 14px;
      z-index: 938;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      padding-bottom: 4px;
      pointer-events: auto;
    }
    .vault-dock-hotzone.disabled {
      pointer-events: none;
      opacity: 0;
    }
    .vault-dock-hint {
      width: 64px;
      height: 4px;
      border-radius: 999px;
      background: var(--vault-border-default, rgba(255, 255, 255, 0.22));
      box-shadow: 0 1px 6px rgba(0, 0, 0, 0.4);
      opacity: 0.72;
      transition: opacity 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  width 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  background 150ms cubic-bezier(0.16, 1, 0.3, 1);
      pointer-events: none;
    }
    .vault-dock-hotzone:hover .vault-dock-hint {
      width: 88px;
      background: var(--vault-accent-primary, #8b5cf6);
    }
    body.os-window-maximized .vault-dock-hint { opacity: 0.28; }
    .vault-dock-hotzone.dock-visible .vault-dock-hint { opacity: 0; }

    .vault-dock {
      position: fixed;
      bottom: 10px;
      left: 50%;
      transform: translate3d(-50%, calc(100% + 26px), 0);
      opacity: 0;
      pointer-events: none;
      z-index: 940;
      display: flex;
      align-items: center;
      gap: 0;
      padding: 8px 9px;
      background: var(--vault-dock-bg, rgba(14, 14, 21, 0.86));
      backdrop-filter: var(--vault-glass-blur-heavy, blur(22px) saturate(145%));
      -webkit-backdrop-filter: var(--vault-glass-blur-heavy, blur(22px) saturate(145%));
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.11));
      border-radius: 16px;
      box-shadow: var(--vault-shadow-dock, 0 14px 36px rgba(0, 0, 0, 0.62));
      user-select: none;
      will-change: transform, opacity;
      transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  opacity 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vault-dock.revealed {
      transform: translate3d(-50%, 0, 0);
      opacity: 1;
      pointer-events: auto;
    }

    .vault-dock__section {
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 0 3px;
    }
    .vault-dock__sep {
      width: 1px;
      height: 28px;
      background: var(--vault-border-default, rgba(255, 255, 255, 0.12));
      margin: 0 5px;
      flex-shrink: 0;
    }
    .vault-dock__icon {
      position: relative;
      width: var(--vault-dock-icon-size, 42px);
      height: var(--vault-dock-icon-size, 42px);
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 11px;
      cursor: pointer;
      transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  background 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vault-dock__icon:hover {
      background: var(--vault-surface-hover, rgba(255, 255, 255, 0.08));
    }
    .vault-dock.magnify .vault-dock__icon:hover {
      transform: scale(1.18) translateY(-6px);
    }
    .vault-dock.magnify .vault-dock__icon:active {
      transform: scale(1.04) translateY(-2px);
    }
    .vault-dock:not(.magnify) .vault-dock__icon:active {
      transform: scale(0.95);
    }

    .vault-dock__icon::after {
      content: attr(data-tooltip);
      position: absolute;
      bottom: calc(100% + 10px);
      left: 50%;
      transform: translateX(-50%) translateY(3px);
      padding: 4px 10px;
      border-radius: 7px;
      background: var(--vault-popover-bg, rgba(15, 15, 22, 0.96));
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.12));
      box-shadow: var(--vault-shadow-md, 0 8px 20px rgba(0, 0, 0, 0.5));
      color: var(--vault-text-primary, #f4f4f7);
      font-family: var(--vault-font-sans, system-ui, sans-serif);
      font-size: 11.5px;
      font-weight: 500;
      white-space: nowrap;
      opacity: 0;
      pointer-events: none;
      transition: opacity 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  transform 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vault-dock__icon:hover::after {
      opacity: 1;
      transform: translateX(-50%) translateY(0);
    }

    .vault-dock__dot {
      position: absolute;
      bottom: -3px;
      left: 50%;
      transform: translateX(-50%);
      width: 4px;
      height: 4px;
      border-radius: 50%;
      background: var(--vault-accent-secondary, #a78bfa);
      box-shadow: 0 0 8px var(--vault-accent-glow-strong, rgba(139, 92, 246, 0.7));
      opacity: 0;
      transition: opacity 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  width 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vault-dock__icon.running .vault-dock__dot { opacity: 1; }
    .vault-dock__icon.focused .vault-dock__dot {
      width: 14px;
      border-radius: 999px;
      background: var(--vault-accent-primary, #8b5cf6);
    }
  `;
  document.head.appendChild(s);
}

function _hasVisibleWindows() {
  const activeWs = workspaceManager.getActiveWorkspaceId();
  const wins = WindowManager.getWindows();
  return wins.some((w) => (w.workspaceId || 'desktop-1') === activeWs && w.state !== 'minimized' && !w.minimized);
}

function _setRevealed(show) {
  if (!_dock) return;
  _dock.classList.toggle('revealed', show);
  if (_hotzone) _hotzone.classList.toggle('dock-visible', show);
}

function _applyDockStyleFlags() {
  if (!_dock) return;
  _dock.classList.toggle('magnify', _isMagnificationEnabled());
  if (_hotzone) _hotzone.classList.toggle('disabled', !_isAutoHideEnabled());
}

function _syncAutoHideState() {
  _applyDockStyleFlags();
  if (!_isAutoHideEnabled() || _tourForceVisible || !_hasVisibleWindows() || _pointerOverDock) {
    window.clearTimeout(_hideTimer);
    _setRevealed(true);
  } else {
    _scheduleHide(220);
  }
}

function _scheduleHide(delayMs = 240) {
  if (!_isAutoHideEnabled() || _tourForceVisible) return;
  window.clearTimeout(_hideTimer);
  _hideTimer = window.setTimeout(() => {
    if (!_isAutoHideEnabled() || _tourForceVisible || _pointerOverDock || !_hasVisibleWindows()) return;
    _setRevealed(false);
  }, delayMs);
}

function _peekBriefly(ms = 1100) {
  window.clearTimeout(_hideTimer);
  window.clearTimeout(_peekTimer);
  _setRevealed(true);
  if (!_isAutoHideEnabled() || _tourForceVisible) return;
  _peekTimer = window.setTimeout(() => {
    if (_isAutoHideEnabled() && !_tourForceVisible && !_pointerOverDock && _hasVisibleWindows()) {
      _setRevealed(false);
    }
  }, ms);
}

function _createDockIcon(appId, isPinned) {
  const app = AppRegistry.getApp(appId);
  const el = document.createElement('div');
  el.className = 'vault-dock__icon';
  el.dataset.appId = appId;
  el.dataset.tooltip = app?.name || appId;
  const tileSize = Math.max(28, _getIconPx() - 6);
  renderIconInto(el, app?.icon || appId, { size: tileSize, variant: 'tile' });

  const dot = document.createElement('div');
  dot.className = 'vault-dock__dot';
  el.appendChild(dot);

  _refreshRunningState(el, appId);

  el.addEventListener('click', () => {
    soundEngine.playClick();
    const wins = WindowManager.getWindowsByApp(appId);
    if (wins.length > 0) {
      const targetWin = [...wins].reverse().find((w) => w.state === 'minimized' || w.minimized) || wins[wins.length - 1];
      const winId = targetWin.instanceId || targetWin.id;
      if (!winId) return;
      if (targetWin.state === 'minimized' || targetWin.minimized) WindowManager.restoreWindow(winId);
      else if (targetWin.isFocused) WindowManager.minimizeWindow(winId);
      else WindowManager.focusWindow(winId);
    } else {
      AppRegistry.launch(appId);
    }
  });

  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const items = [];
    if (appId === 'browser') {
      items.push({
        label: 'New Window',
        icon: 'globe',
        action: () => AppRegistry.launch('browser')
      });
      items.push({
        label: 'New Incognito Window',
        icon: 'incognito',
        action: () => AppRegistry.launch('browser', { incognito: true })
      });
      items.push({ type: 'separator' });
    }
    if (!isPinned) items.push({ label: 'Pin to Dock', icon: 'pin', action: () => pinApp(appId) });
    else items.push({ label: 'Unpin from Dock', icon: 'pin', action: () => unpinApp(appId) });

    const wins = WindowManager.getWindowsByApp(appId);
    if (wins.length) {
      items.push({ type: 'separator' });
      const minimizedWins = wins.filter((w) => w.state === 'minimized' || w.minimized);
      if (minimizedWins.length) {
        items.push({
          label: 'Restore Window',
          icon: 'maximize',
          action: () => {
            for (const w of minimizedWins) {
              const winId = w.instanceId || w.id;
              if (winId) WindowManager.restoreWindow(winId);
            }
            _render();
          }
        });
      }
      items.push({
        label: wins.length > 1 ? `Close All (${wins.length}) Windows` : 'Close Window',
        icon: 'close',
        action: () => {
          for (const w of [...wins]) {
            const winId = w.instanceId || w.id;
            if (winId) WindowManager.closeWindow(winId);
          }
          _render();
        }
      });
    }
    showContextMenu(e.clientX, e.clientY, items);
  });

  return el;
}

function _refreshRunningState(el, appId) {
  const wins = WindowManager.getWindowsByApp(appId);
  el.classList.toggle('running', wins.length > 0);
  el.classList.toggle('focused', wins.some((w) => w.isFocused && w.state !== 'minimized'));
}

const DOCK_STORAGE_KEY = 'vaultos_dock_pinned_v1';
function _loadPinned() {
  const fromSettings = settingsManager.get('dockPinnedApps');
  if (Array.isArray(fromSettings) && fromSettings.length > 0) {
    const cleaned = fromSettings.filter((id) => typeof id === 'string' && !REMOVED_APP_IDS.has(id));
    if (cleaned.length > 0) return new Set(cleaned);
  }
  try {
    const raw = localStorage.getItem(DOCK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const cleaned = parsed.filter((id) => typeof id === 'string' && !REMOVED_APP_IDS.has(id));
        if (cleaned.length > 0) return new Set(cleaned);
      }
    }
  } catch {}
  return new Set(PINNED_IDS);
}

let _pinned = _loadPinned();

function _savePinned() {
  const arr = [..._pinned];
  try {
    localStorage.setItem(DOCK_STORAGE_KEY, JSON.stringify(arr));
    Store.setState('dock.pinned', arr);
    settingsManager.set('dockPinnedApps', arr);
  } catch {}
}

function _syncPinnedFromSettings() {
  const fromSettings = settingsManager.get('dockPinnedApps');
  if (Array.isArray(fromSettings) && fromSettings.length > 0) {
    const cleaned = fromSettings.filter((id) => typeof id === 'string' && !REMOVED_APP_IDS.has(id));
    if (cleaned.length > 0) {
      _pinned = new Set(cleaned);
      try { localStorage.setItem(DOCK_STORAGE_KEY, JSON.stringify(cleaned)); } catch {}
    }
  }
}

export function pinApp(appId) {
  _pinned.add(appId);
  _savePinned();
  _render();
  _peekBriefly(1000);
}

export function unpinApp(appId) {
  _pinned.delete(appId);
  _savePinned();
  _render();
}

export function isPinned(appId) {
  return _pinned.has(appId);
}

const STUDY_HIDDEN_APP_IDS = new Set(['games', 'ugs-hub']);

function _render() {
  if (!_pinnedContainer || !_runningContainer) return;
  _pinnedContainer.textContent = '';
  _runningContainer.textContent = '';
  const studyMode = Boolean(settingsManager.get('studyMode'));

  for (const id of _pinned) {
    if (studyMode && STUDY_HIDDEN_APP_IDS.has(id)) continue;
    if (!AppRegistry.getApp(id)) continue;
    _pinnedContainer.appendChild(_createDockIcon(id, true));
  }

  const allWins = WindowManager.getWindows();
  const runningIds = new Set(allWins.map((w) => w.appId));
  for (const id of runningIds) {
    if (!_pinned.has(id)) {
      _runningContainer.appendChild(_createDockIcon(id, false));
    }
  }

  const sep = _dock?.querySelector('.vault-dock__run-sep');
  if (sep) sep.style.display = _runningContainer.children.length ? '' : 'none';
}

export function init() {
  _injectStyles();

  _hotzone = document.createElement('div');
  _hotzone.className = 'vault-dock-hotzone';
  _hotzone.setAttribute('aria-hidden', 'true');
  _hintBar = document.createElement('div');
  _hintBar.className = 'vault-dock-hint';
  _hotzone.appendChild(_hintBar);

  _hotzone.addEventListener('pointerenter', () => {
    _pointerOverDock = true;
    window.clearTimeout(_hideTimer);
    _setRevealed(true);
  });
  _hotzone.addEventListener('pointerleave', () => {
    _pointerOverDock = false;
    _scheduleHide(240);
  });
  _hotzone.addEventListener('pointerdown', () => _peekBriefly(2500));

  _dock = document.createElement('div');
  _dock.className = 'vault-dock';

  _dock.addEventListener('pointerenter', () => {
    _pointerOverDock = true;
    window.clearTimeout(_hideTimer);
    window.clearTimeout(_peekTimer);
    _setRevealed(true);
  });
  _dock.addEventListener('pointerleave', () => {
    _pointerOverDock = false;
    _scheduleHide(240);
  });

  // System controls section at far left: Start Launcher + Task View Virtual Desktops Switcher
  const sysContainer = document.createElement('div');
  sysContainer.className = 'vault-dock__section vault-dock__sys-section';

  const launcherIcon = document.createElement('div');
  launcherIcon.className = 'vault-dock__icon vault-dock__sys-btn';
  launcherIcon.dataset.tooltip = 'Start Launcher (Alt+Space)';
  launcherIcon.setAttribute('role', 'button');
  launcherIcon.setAttribute('aria-label', 'Start Launcher');
  renderIconInto(launcherIcon, 'vault-logo', { size: 28, variant: 'tile' });
  launcherIcon.addEventListener('click', () => {
    soundEngine.playClick();
    Store.emit('launcher:toggle');
  });

  const taskViewIcon = document.createElement('div');
  taskViewIcon.className = 'vault-dock__icon vault-dock__sys-btn';
  taskViewIcon.dataset.tooltip = 'Task View & Desktops (F3)';
  taskViewIcon.setAttribute('role', 'button');
  taskViewIcon.setAttribute('aria-label', 'Task View and Virtual Desktops');
  const tvInner = document.createElement('div');
  tvInner.style.cssText = 'width:32px;height:32px;border-radius:9px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.14);color:var(--vault-text-primary,#f4f4f7);';
  tvInner.appendChild(createUiIconEl('layers', { size: 17 }));
  taskViewIcon.appendChild(tvInner);
  taskViewIcon.addEventListener('click', () => {
    soundEngine.playClick();
    Store.emit('mission-control:toggle');
  });
  taskViewIcon.addEventListener('contextmenu', (e) => {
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
    showContextMenu(e.clientX, e.clientY, items);
  });

  sysContainer.append(launcherIcon, taskViewIcon);

  const sysSep = document.createElement('div');
  sysSep.className = 'vault-dock__sep vault-dock__sys-sep';

  _pinnedContainer = document.createElement('div');
  _pinnedContainer.className = 'vault-dock__section';
  const sep = document.createElement('div');
  sep.className = 'vault-dock__sep vault-dock__run-sep';
  _runningContainer = document.createElement('div');
  _runningContainer.className = 'vault-dock__section';

  _dock.append(sysContainer, sysSep, _pinnedContainer, sep, _runningContainer);
  document.body.append(_hotzone, _dock);

  _docPointerMoveHandler = (e) => {
    if (!_isAutoHideEnabled() || _tourForceVisible) return;
    const pos = _getDockPosition();
    const nearEdge = pos === 'left'
      ? e.clientX <= HOTZONE_EDGE_PX
      : pos === 'right'
        ? e.clientX >= window.innerWidth - HOTZONE_EDGE_PX
        : e.clientY >= window.innerHeight - HOTZONE_EDGE_PX;
    const farFromEdge = pos === 'left'
      ? e.clientX > 96
      : pos === 'right'
        ? e.clientX < window.innerWidth - 96
        : e.clientY < window.innerHeight - 96;

    if (nearEdge) {
      window.clearTimeout(_hideTimer);
      _setRevealed(true);
    } else if (!_pointerOverDock && _hasVisibleWindows() && farFromEdge) {
      if (_dock?.classList.contains('revealed')) {
        _scheduleHide(220);
      }
    }
  };
  document.addEventListener('pointermove', _docPointerMoveHandler, { passive: true });

  _syncPinnedFromSettings();
  _render();
  _syncAutoHideState();

  const refresh = () => {
    _render();
    _syncAutoHideState();
  };
  _unsubs.push(Store.on('window:created', refresh));
  _unsubs.push(Store.on('window:closed', refresh));
  _unsubs.push(Store.on('window:focused', refresh));
  _unsubs.push(Store.on('window:stateChanged', (payload) => {
    _render();
    if (payload?.state === 'minimized') _peekBriefly(1100);
    else _syncAutoHideState();
  }));
  _unsubs.push(Store.on('packages:changed', () => {
    _syncPinnedFromSettings();
    refresh();
  }));
  _unsubs.push(Store.on('app:registered', refresh));
  _unsubs.push(Store.on('app:unregistered', refresh));
  _unsubs.push(Store.on('workspace:changed', refresh));
  _unsubs.push(Store.on('workspace:windowMoved', refresh));

  // Live Settings sync!
  _unsubs.push(Store.on('settings:changed', ({ key }) => {
    if (key === 'dockAutoHide' || key === 'dockMagnification' || key === 'dockPosition' || key === 'reducedMotion' || key === null) {
      _syncAutoHideState();
    }
    if (key === 'dockPinnedApps' || key === null) {
      _syncPinnedFromSettings();
      _render();
    }
    if (key === 'dockIconSize' || key === 'studyMode' || key === null) {
      _render();
    }
  }));

  // Spotlight tour hook so the dock smoothly reveals during its step
  _unsubs.push(Store.on('dock:forceVisible', (visible) => {
    _tourForceVisible = Boolean(visible);
    _syncAutoHideState();
  }));
}

export function destroy() {
  window.clearTimeout(_hideTimer);
  window.clearTimeout(_peekTimer);
  if (_docPointerMoveHandler) {
    document.removeEventListener('pointermove', _docPointerMoveHandler);
    _docPointerMoveHandler = null;
  }
  for (const u of _unsubs) u();
  _unsubs = [];
  if (_dock) _dock.remove();
  if (_hotzone) _hotzone.remove();
}

export function getElement() { return _dock; }

const TaskbarDock = { init, destroy, getElement, pinApp, unpinApp, isPinned };
export default TaskbarDock;
