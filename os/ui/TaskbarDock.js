/**
 * ============================================================================
 *  TaskbarDock.js — Auto-Hiding Floating Obsidian Dock for VaultOS
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  Your apps deserve maximum viewport real estate, so the dock now behaves
 *  like a classy macOS auto-hiding dock:
 *   - When NO visible windows are open (clean desktop), the dock stays up.
 *   - Once a window is open, the dock tucks neatly off the bottom edge and
 *     leaves a tiny subtle obsidian grab-bar hint.
 *   - Glide your mouse to the bottom 14px of the screen (or tap the grab bar)
 *     and it snaps right up in 150ms!
 *
 *  FRAGILE-CODE WARNING:
 *  Do NOT remove the 240ms `_hideTimer` grace period on pointerleave! Without
 *  it, moving 1 pixel from the hot-zone onto a bouncing dock icon causes the
 *  dock to panic-slam shut in your face like a haunted garage door.
 *
 *  FUTURE-YOU TODO:
 *  - Add a "Keep Dock Always Visible" toggle in SettingsApp if anyone misses
 *    the pinned-forever dock.
 *  - Add drag-to-reorder pinned icons.
 * ============================================================================
 */

import Store from '../core/Store.js';
import AppRegistry from '../core/AppRegistry.js';
import WindowManager from '../core/WindowManager.js';
import { showContextMenu } from './ContextMenu.js';
import { renderIconInto } from './IconRegistry.js';

const PINNED_IDS = ['file-explorer', 'browser', 'games', 'profile', 'terminal', 'notes', 'settings', 'vault-hub'];
const REMOVED_APP_IDS = new Set(['bell', 'lounge']);
const HOTZONE_EDGE_PX = 16;

let _dock = null;
let _hotzone = null;
let _hintBar = null;
let _pinnedContainer = null;
let _runningContainer = null;
let _unsubs = [];
let _pointerOverDock = false;
let _hideTimer = 0;
let _peekTimer = 0;
let _docPointerMoveHandler = null;

// ── Styles ─────────────────────────────────────────────────────────
function _injectStyles() {
  if (document.getElementById('vault-dock-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-dock-styles';
  s.textContent = `
    /* Invisible bottom-edge trigger strip + subtle obsidian peek indicator */
    .vault-dock-hotzone {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      height: 14px;
      z-index: 938;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      padding-bottom: 4px;
      pointer-events: auto;
    }
    .vault-dock-hint {
      width: 64px;
      height: 4px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.22);
      border: 0.5px solid rgba(255, 255, 255, 0.14);
      box-shadow: 0 1px 6px rgba(0, 0, 0, 0.5);
      opacity: 0.72;
      transition: opacity 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  width 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  background 150ms cubic-bezier(0.16, 1, 0.3, 1);
      pointer-events: none;
    }
    .vault-dock-hotzone:hover .vault-dock-hint {
      width: 86px;
      background: rgba(167, 139, 250, 0.55);
    }
    .vault-dock-hotzone.dock-visible .vault-dock-hint {
      opacity: 0;
    }

    /* Floating Obsidian Glass Dock */
    .vault-dock {
      position: fixed;
      bottom: 10px;
      left: 50%;
      transform: translate3d(-50%, calc(100% + 22px), 0);
      opacity: 0;
      pointer-events: none;
      z-index: 940;
      display: flex;
      align-items: center;
      gap: 0;
      height: 58px;
      padding: 0 9px;
      background: rgba(14, 14, 21, 0.86);
      backdrop-filter: blur(22px) saturate(145%);
      -webkit-backdrop-filter: blur(22px) saturate(145%);
      border: 1px solid rgba(255, 255, 255, 0.10);
      border-radius: 16px;
      box-shadow:
        0 14px 36px rgba(0, 0, 0, 0.62),
        0  2px  8px rgba(0, 0, 0, 0.38),
        inset 0 1px 0 rgba(255, 255, 255, 0.08);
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
      gap: 4px;
      padding: 0 3px;
    }
    .vault-dock__sep {
      width: 1px;
      height: 28px;
      background: rgba(255, 255, 255, 0.10);
      margin: 0 5px;
      flex-shrink: 0;
    }
    .vault-dock__icon {
      position: relative;
      width: 42px;
      height: 42px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 11px;
      cursor: pointer;
      transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  background 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vault-dock__icon:hover {
      transform: scale(1.12) translateY(-4px);
      background: rgba(255, 255, 255, 0.08);
    }
    .vault-dock__icon:active {
      transform: scale(1.02) translateY(-1px);
    }

    /* Obsidian Hover Tooltip */
    .vault-dock__icon::after {
      content: attr(data-tooltip);
      position: absolute;
      bottom: calc(100% + 10px);
      left: 50%;
      transform: translateX(-50%) translateY(3px);
      padding: 4px 10px;
      border-radius: 7px;
      background: rgba(15, 15, 22, 0.96);
      border: 1px solid rgba(255, 255, 255, 0.12);
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.55);
      color: #f4f4f7;
      font-family: var(--vault-font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
      font-size: 11.5px;
      font-weight: 500;
      letter-spacing: -0.01em;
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

    /* Running indicator dot */
    .vault-dock__dot {
      position: absolute;
      bottom: 1px;
      left: 50%;
      transform: translateX(-50%);
      width: 4px;
      height: 4px;
      border-radius: 50%;
      background: var(--vault-accent-secondary, #a78bfa);
      box-shadow: 0 0 8px rgba(139, 92, 246, 0.8);
      opacity: 0;
      transition: opacity 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  width 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vault-dock__icon.running .vault-dock__dot {
      opacity: 1;
    }
    .vault-dock__icon.focused .vault-dock__dot {
      width: 12px;
      border-radius: 999px;
      background: #c4b5fd;
    }
  `;
  document.head.appendChild(s);
}

// ── Auto-Hide Visibility Controller ────────────────────────────────
function _hasVisibleWindows() {
  const wins = WindowManager.getWindows();
  return wins.some(w => w.state !== 'minimized' && !w.minimized);
}

function _setRevealed(show) {
  if (!_dock) return;
  _dock.classList.toggle('revealed', show);
  if (_hotzone) _hotzone.classList.toggle('dock-visible', show);
}

function _syncAutoHideState() {
  // Empty desktop? Keep dock visible so users always have instant launch access.
  if (!_hasVisibleWindows() || _pointerOverDock) {
    window.clearTimeout(_hideTimer);
    _setRevealed(true);
  } else {
    _scheduleHide(220);
  }
}

function _scheduleHide(delayMs = 240) {
  window.clearTimeout(_hideTimer);
  _hideTimer = window.setTimeout(() => {
    if (_pointerOverDock || !_hasVisibleWindows()) return;
    _setRevealed(false);
  }, delayMs);
}

function _peekBriefly(ms = 1100) {
  window.clearTimeout(_hideTimer);
  window.clearTimeout(_peekTimer);
  _setRevealed(true);
  _peekTimer = window.setTimeout(() => {
    if (!_pointerOverDock && _hasVisibleWindows()) {
      _setRevealed(false);
    }
  }, ms);
}

// ── Build icon element ─────────────────────────────────────────────
function _createDockIcon(appId, isPinned) {
  const app = AppRegistry.getApp(appId);
  const el = document.createElement('div');
  el.className = 'vault-dock__icon';
  el.dataset.appId = appId;
  el.dataset.tooltip = app?.name || appId;
  renderIconInto(el, app?.icon || appId, { size: 36, variant: 'tile' });

  // Running indicator dot
  const dot = document.createElement('div');
  dot.className = 'vault-dock__dot';
  el.appendChild(dot);

  _refreshRunningState(el, appId);

  // Click -> restore a minimized window, minimize the focused window, or focus another.
  el.addEventListener('click', () => {
    const wins = WindowManager.getWindowsByApp(appId);
    if (wins.length > 0) {
      const targetWin = [...wins].reverse().find(w =>
        w.state === 'minimized' || w.minimized
      ) || wins[wins.length - 1];
      const winId = targetWin.instanceId || targetWin.id;
      if (!winId) return;

      if (targetWin.state === 'minimized' || targetWin.minimized) {
        WindowManager.restoreWindow(winId);
      } else if (targetWin.isFocused) {
        WindowManager.minimizeWindow(winId);
      } else {
        WindowManager.focusWindow(winId);
      }
    } else {
      AppRegistry.launch(appId);
    }
  });

  // Right-click context menu
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const items = [];
    if (!isPinned) {
      items.push({ label: 'Pin to Dock', icon: 'pin', action: () => pinApp(appId) });
    } else {
      items.push({ label: 'Unpin from Dock', icon: 'pin', action: () => unpinApp(appId) });
    }

    const wins = WindowManager.getWindowsByApp(appId);
    if (wins.length) {
      items.push({ type: 'separator' });
      const minimizedWins = wins.filter(w => w.state === 'minimized' || w.minimized);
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
          },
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
        },
      });
    }
    showContextMenu(e.clientX, e.clientY, items);
  });

  return el;
}

function _refreshRunningState(el, appId) {
  const wins = WindowManager.getWindowsByApp(appId);
  el.classList.toggle('running', wins.length > 0);
  el.classList.toggle('focused', wins.some(w => w.isFocused && w.state !== 'minimized'));
}

// ── Pin / Unpin with LocalStorage Persistence ──────────────────────
const DOCK_STORAGE_KEY = 'vaultos_dock_pinned_v1';
function _loadPinned() {
  try {
    const raw = localStorage.getItem(DOCK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const cleaned = parsed.filter(id => typeof id === 'string' && !REMOVED_APP_IDS.has(id));
        if (cleaned.length !== parsed.length) {
          try { localStorage.setItem(DOCK_STORAGE_KEY, JSON.stringify(cleaned)); } catch {}
        }
        if (cleaned.length > 0) return new Set(cleaned);
      }
    }
  } catch {}
  return new Set(PINNED_IDS);
}

const _pinned = _loadPinned();

function _savePinned() {
  try {
    localStorage.setItem(DOCK_STORAGE_KEY, JSON.stringify([..._pinned]));
    Store.setState('dock.pinned', [..._pinned]);
  } catch {}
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

// ── Render ──────────────────────────────────────────────────────────
function _render() {
  if (!_pinnedContainer || !_runningContainer) return;
  _pinnedContainer.textContent = '';
  _runningContainer.textContent = '';

  // Pinned icons
  for (const id of _pinned) {
    if (!AppRegistry.getApp(id)) continue;
    _pinnedContainer.appendChild(_createDockIcon(id, true));
  }

  // Running but not pinned
  const allWins = WindowManager.getWindows();
  const runningIds = new Set(allWins.map(w => w.appId));
  for (const id of runningIds) {
    if (!_pinned.has(id)) {
      _runningContainer.appendChild(_createDockIcon(id, false));
    }
  }

  // Show/hide separator
  const sep = _dock?.querySelector('.vault-dock__sep');
  if (sep) sep.style.display = _runningContainer.children.length ? '' : 'none';
}

// ── Public init ─────────────────────────────────────────────────────
export function init() {
  _injectStyles();

  // Bottom hot-zone + subtle indicator pill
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
  _hotzone.addEventListener('pointerdown', () => {
    _peekBriefly(2500);
  });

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

  _pinnedContainer = document.createElement('div');
  _pinnedContainer.className = 'vault-dock__section';

  const sep = document.createElement('div');
  sep.className = 'vault-dock__sep';

  _runningContainer = document.createElement('div');
  _runningContainer.className = 'vault-dock__section';

  _dock.appendChild(_pinnedContainer);
  _dock.appendChild(sep);
  _dock.appendChild(_runningContainer);

  document.body.appendChild(_hotzone);
  document.body.appendChild(_dock);

  // Also reveal when the cursor brushes the bottom 16px anywhere (helps when dragging/over windows)
  _docPointerMoveHandler = (e) => {
    if (e.clientY >= window.innerHeight - HOTZONE_EDGE_PX) {
      window.clearTimeout(_hideTimer);
      _setRevealed(true);
    } else if (!_pointerOverDock && _hasVisibleWindows() && e.clientY < window.innerHeight - 92) {
      if (_dock?.classList.contains('revealed')) {
        _scheduleHide(220);
      }
    }
  };
  document.addEventListener('pointermove', _docPointerMoveHandler, { passive: true });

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
    if (payload?.state === 'minimized') {
      _peekBriefly(1100);
    } else {
      _syncAutoHideState();
    }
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
