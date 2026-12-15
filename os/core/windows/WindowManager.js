/**
 * WindowManager.js - Owns every open window frame, z-index stacking (100..899), snapping,
 * virtual desktop placement, and Phone/iPadOS touch multitasking.
 * Keep Z_CEILING below 900 so notifications, context menus, and the lock screen always sit on top.
 */
import store from '../Store.js';
import windowSwitcher from '../../ui/WindowSwitcher.js';
let _missionControl = null;
const loadMissionControl = async () => {
  if (!_missionControl) _missionControl = (await import('../../ui/MissionControl.js')).default;
  return _missionControl;
};
import settingsManager from '../SettingsManager.js';
import soundEngine from '../SoundEngine.js';
import deviceModeManager from '../DeviceModeManager.js';
import workspaceManager from '../WorkspaceManager.js';
import { attachWindowLifecycle } from './windowLifecycle.js';
import { attachWindowSnapAndWorkspaces } from './windowSnapAndWorkspaces.js';
import { attachTouchLayout } from './touchLayout.js';

const Z_BASE = 100;
const Z_CEILING = 899;
const MENUBAR_HEIGHT = 32;
const DOCK_HEIGHT = 74;

class WindowManager {
  constructor() {
    /** @type {number} Tracks the next z-index to assign on focus */
    this._nextZ = Z_BASE;
    /** @type {Map<string, WindowFrame>} */
    this._frames = new Map();
    /** @type {number|null} Debounce timer for saving window session */
    this._sessionSaveTimer = null;

    /** Touch multitasking state (Phone full-screen & iPadOS Split View / Slide Over) */
    this._touchHomeActive = true;
    this._tabletLayout = {
      mode: 'home', // 'home' | 'full' | 'split'
      primaryId: null,
      secondaryId: null,
      splitRatio: 0.5,
      slideOverId: null,
      slideOverSide: 'right'
    };

    this._installGlobalShortcuts();

    if (typeof window !== 'undefined') {
      const handleResize = () => {
        if (deviceModeManager.isTouchShell()) {
          this.syncTouchLayout();
          return;
        }
        const fullBounds = this.getWorkArea(true, true);
        const workArea = this.getWorkArea();
        const maxW = Math.max(280, workArea.width - 16);
        const maxH = Math.max(220, workArea.height - 16);
        for (const win of this.getAllWindows()) {
          if (!win) continue;
          if (win.state === 'maximized') {
            store.setState(`windows.${win.instanceId}.bounds`, { ...fullBounds });
            this._frames.get(win.instanceId)?.updateBounds(fullBounds, false);
          } else if (win.state === 'normal' && win.bounds) {
            const nextW = Math.min(win.bounds.width, maxW);
            const nextH = Math.min(win.bounds.height, maxH);
            const nextX = Math.max(workArea.x, Math.min(win.bounds.x, workArea.x + workArea.width - nextW));
            const nextY = Math.max(workArea.y, Math.min(win.bounds.y, workArea.y + workArea.height - nextH));
            if (nextW !== win.bounds.width || nextH !== win.bounds.height || nextX !== win.bounds.x || nextY !== win.bounds.y) {
              const clamped = { x: nextX, y: nextY, width: nextW, height: nextH };
              store.setState(`windows.${win.instanceId}.bounds`, clamped);
              this._frames.get(win.instanceId)?.updateBounds(clamped, false);
            }
          }
        }
      };

      window.addEventListener('resize', handleResize);
      window.visualViewport?.addEventListener('resize', () => {
        if (deviceModeManager.isTouchShell()) this.syncTouchLayout();
      });

      store.on('shell:modeChanged', ({ mode, prevMode }) => {
        this._handleShellModeChanged(mode, prevMode);
      });

      store.on('workspace:changed', () => {
        if (!deviceModeManager.isTouchShell()) {
          this.syncWorkspaceVisibility();
          this._focusTopWindow();
          this._syncMaximizedClass();
        }
      });

      store.on('workspace:windowMoved', () => {
        if (!deviceModeManager.isTouchShell()) {
          this.syncWorkspaceVisibility();
          this._focusTopWindow();
          this._syncMaximizedClass();
        }
      });
    }
  }

  /**
   * Global OS keyboard shortcuts owned by the window manager:
   * - F3 / Alt+M: Toggle Mission Control live overview
   * - Alt+Tab / Alt+`: Open & cycle Alt+Tab Visual Window Switcher
   * - Alt+ArrowLeft / Alt+ArrowRight: Snap focused window left / right half
   * - Alt+ArrowUp: Maximize focused window edge-to-edge
   * - Alt+ArrowDown: Restore focused window
   * - Alt+Shift+L: Lock VaultOS from anywhere
   * - Alt+L: Lock VaultOS when not focused inside Vault Browser or a text field
   * @private
   */
  _installGlobalShortcuts() {
    if (typeof window === 'undefined' || window.__vaultWmShortcutsInstalled) return;
    window.__vaultWmShortcutsInstalled = true;

    window.addEventListener('keydown', (e) => {
      if (settingsManager.isRecordingPanicKey?.()) return;

      // Mission Control: F3 (no modifiers) or Alt+M
      if (e.key === 'F3' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        if (!document.getElementById('auth-required-overlay')) {
          e.preventDefault();
          this.toggleMissionControl();
        }
        return;
      }

      if (!e.altKey || e.ctrlKey || e.metaKey) return;

      const activeEl = document.activeElement;
      const inEditable = Boolean(
        activeEl && (
          activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.isContentEditable
        )
      );

      // Alt+Tab or browser-safe Alt+` -> Visual Window Switcher
      if (e.key === 'Tab' || e.key === '`' || e.code === 'Backquote') {
        if (document.getElementById('auth-required-overlay')) return;
        e.preventDefault();
        if (_missionControl?.isOpen) _missionControl.close();
        if (windowSwitcher.isOpen) {
          windowSwitcher.step(e.shiftKey ? -1 : 1);
        } else {
          this.openWindowSwitcher({ reverse: e.shiftKey });
        }
        return;
      }

      // Alt+M -> Mission Control Overview
      if ((e.key === 'm' || e.key === 'M') && !e.shiftKey && !inEditable) {
        if (!document.getElementById('auth-required-overlay')) {
          e.preventDefault();
          this.toggleMissionControl();
        }
        return;
      }

      // Lock Screen: Alt+Shift+L anywhere, or Alt+L outside text inputs & Vault Browser
      if (e.key === 'l' || e.key === 'L') {
        const focusedWin = this.getFocusedWindow();
        const inBrowser = focusedWin?.appId === 'browser';
        if (e.shiftKey || (!inEditable && !inBrowser)) {
          const authOverlay = document.getElementById('auth-required-overlay');
          if (!authOverlay && typeof window.authSystem?.lockScreen === 'function') {
            e.preventDefault();
            window.authSystem.lockScreen();
          }
        }
        return;
      }

      // Alt+Shift+N -> Launch Incognito Vault Browser globally when Browser is not focused
      if ((e.key === 'n' || e.key === 'N') && e.shiftKey && !inEditable) {
        const focusedWin = this.getFocusedWindow();
        const inBrowser = focusedWin?.appId === 'browser';
        if (!inBrowser && !document.getElementById('auth-required-overlay')) {
          e.preventDefault();
          store.emit('shortcut:incognito-browser');
        }
        return;
      }

      // Keyboard Window Snapping: Alt+Arrow keys
      if (inEditable || e.shiftKey) return;
      if (settingsManager.get('windowSnapping') === false) return;

      const focused = this.getFocusedWindow();
      if (!focused) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.snapWindow(focused.instanceId, 'left');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.snapWindow(focused.instanceId, 'right');
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (focused.state !== 'maximized') {
          this.maximizeWindow(focused.instanceId);
          soundEngine.playSnap();
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (focused.state === 'maximized' || focused.state === 'snapped') {
          this.restoreWindow(focused.instanceId);
          soundEngine.playSnap();
        }
      }
    });

    store.on('mission-control:toggle', () => this.toggleMissionControl());
    store.on('window-switcher:open', () => this.openWindowSwitcher());
    store.on('shell:viewportChanged', () => {
      if (deviceModeManager.isTouchShell()) {
        this.syncTouchLayout();
      }
    });
  }

  toggleMissionControl() {
    if (windowSwitcher.isOpen) windowSwitcher.cancel();
    loadMissionControl().then((mc) => mc.toggle(this));
  }

  openWindowSwitcher({ reverse = false } = {}) {
    const wins = this.getAllWindows()
      .sort((a, b) => (b.lastFocusedAt || b.zIndex || 0) - (a.lastFocusedAt || a.zIndex || 0));
    if (wins.length === 0) return false;
    return windowSwitcher.open(wins, {
      reverse,
      onSelect: (instanceId) => this.focusWindow(instanceId)
    });
  }

  /**
   * Persist the current open windows list (debounced) when Restore Open Windows is ON.
   * @private
   */
  _scheduleSessionSave() {
    if (this._sessionSaveTimer) clearTimeout(this._sessionSaveTimer);
    this._sessionSaveTimer = setTimeout(() => {
      this._sessionSaveTimer = null;
      if (settingsManager.get('restoreOpenWindows')) {
        settingsManager.saveWindowSession(this.getAllWindows());
      }
    }, 280);
  }

  /* ---------------------------------------------------------------- */
  /*  Work area                                                        */
  /* ---------------------------------------------------------------- */

  /**
   * Returns the usable desktop rectangle, accounting for the top menu bar
   * and bottom dock (only reserves dock space when Dock Auto-Hide is OFF).
   *
   * @returns {WindowBounds}
   */
  getWorkArea(ignoreDock = false, ignoreTopBar = false) {
    let topOffset = 0;
    if (!ignoreTopBar) {
      const topBar = document.querySelector(
        '.vault-topbar, .vault-menubar, #vault-top-bar, #top-menu-bar, .vault-top-menu, .top-menu-bar',
      );
      topOffset = topBar && topBar.getClientRects().length
        ? topBar.getBoundingClientRect().height
        : MENUBAR_HEIGHT;
    }
    const dockAlwaysVisible = settingsManager.get('dockAutoHide') === false;
    const reserveDock = !ignoreDock && dockAlwaysVisible;

    return {
      x: 0,
      y: topOffset,
      width: window.innerWidth,
      height: Math.max(0, window.innerHeight - topOffset - (reserveDock ? DOCK_HEIGHT : 0)),
    };
  }

  /* ---------------------------------------------------------------- */
  /*  Window creation                                                   */
  /* ---------------------------------------------------------------- */

  /**
   * Create a new window instance and register it in the Store.
   *
   * @param {string} appId   - Application identifier.
   * @param {Object} [options]
   * @param {string} [options.title]
   * @param {string} [options.icon]
   * @param {WindowBounds} [options.bounds]
   * @param {MinSize}      [options.minSize]
   * @returns {string} The unique `instanceId`.
   */

  /* ---------------------------------------------------------------- */
  /*  Queries                                                           */
  /* ---------------------------------------------------------------- */

  /**
   * Get all window instances for a given appId.
   *
   * @param {string} appId
   * @returns {WindowInstance[]}
   */
  getWindowsByApp(appId) {
    const all = this.getAllWindows();
    return all.filter(w => w.appId === appId);
  }

  /**
   * Get every window instance.
   *
   * @returns {WindowInstance[]}
   */
  getAllWindows() {
    /** @type {Map<string, WindowInstance>} */
    const windowsMap = store.getState('windows');
    if (!windowsMap || !(windowsMap instanceof Map)) return [];
    return Array.from(windowsMap.values());
  }

  /**
   * Get every window instance (alias for getAllWindows).
   * @returns {WindowInstance[]}
   */
  getWindows() {
    return this.getAllWindows();
  }

  /**
   * Get currently focused window instance.
   * @returns {WindowInstance|null}
   */
  getFocusedWindow() {
    return this.getAllWindows().find(w => w.isFocused) || null;
  }

  /**
   * Get a single window instance by ID (or null).
   *
   * @param {string} instanceId
   * @returns {WindowInstance|null}
   */
  getWindow(instanceId) {
    return this._getWindow(instanceId);
  }

  /* ---------------------------------------------------------------- */
  /*  Internal helpers                                                  */
  /* ---------------------------------------------------------------- */

  /**
   * @private
   * @param {string} instanceId
   * @returns {WindowInstance|null}
   */
  _getWindow(instanceId) {
    return store.getState(`windows.${instanceId}`) ?? null;
  }

  /**
   * Un-focus every window in the store.
   * @private
   */
  _unfocusAll() {
    const windowsMap = store.getState('windows');
    if (!windowsMap || !(windowsMap instanceof Map)) return;

    for (const [id, win] of windowsMap) {
      if (win.isFocused) {
        store.setState(`windows.${id}`, { ...win, isFocused: false });
      }
    }
  }

  /**
   * Focus the highest-z non-minimized window.
   * @private
   */
  _focusTopWindow() {
    const activeWs = workspaceManager.getActiveWorkspaceId();
    const isDesktop = !deviceModeManager.isTouchShell();
    const windows = this.getAllWindows()
      .filter((w) => w.state !== 'minimized' && (!isDesktop || (w.workspaceId || 'desktop-1') === activeWs))
      .sort((a, b) => b.zIndex - a.zIndex);

    this._unfocusAll();
    if (windows.length > 0) {
      const top = windows[0];
      store.setState(`windows.${top.instanceId}`, {
        ...top,
        isFocused: true,
        lastFocusedAt: Date.now(),
      });
      for (const [id, frame] of this._frames) {
        frame.setFocused?.(id === top.instanceId);
      }
      store.emit('window:focused', { instanceId: top.instanceId });
    } else {
      for (const frame of this._frames.values()) {
        frame.setFocused?.(false);
      }
      store.emit('window:focused', { instanceId: null });
    }
  }

  /**
   * Assign the next z-index value. Compacts the stack when approaching
   * the ceiling to avoid overflow.
   *
   * @private
   * @returns {number}
   */
  _assignZ() {
    this._nextZ++;

    // Compact when we're getting close to the ceiling
    if (this._nextZ >= Z_CEILING - 10) {
      this._compactZIndices();
    }

    return this._nextZ;
  }

  /**
   * Reassign z-indices for all windows starting from Z_BASE, preserving
   * their existing stacking order.
   *
   * @private
   */
  _compactZIndices() {
    const windows = this.getAllWindows().sort((a, b) => a.zIndex - b.zIndex);

    let z = Z_BASE;
    for (const win of windows) {
      z++;
      if (win.zIndex !== z) {
        store.setState(`windows.${win.instanceId}`, { ...win, zIndex: z });
      }
    }
    this._nextZ = z;
  }

  /**
   * Synchronize body.os-window-maximized class with current window states.
   * Ensures topbar and dock are restored if all maximized windows are minimized or closed.
   *
   * @private
   */
  _syncMaximizedClass() {
    if (deviceModeManager.isTouchShell()) {
      document.body.classList.remove('os-window-maximized');
      return;
    }
    const activeWs = workspaceManager.getActiveWorkspaceId();
    const windows = this.getAllWindows();
    const hasMax = windows.some((w) => w && w.state === 'maximized' && (w.workspaceId || 'desktop-1') === activeWs);
    if (hasMax) {
      document.body.classList.add('os-window-maximized');
    } else {
      document.body.classList.remove('os-window-maximized');
    }
  }

  /* ---------------------------------------------------------------- */
  /*  Touch Shell Multitasking (Phone Full-Screen & iPadOS Split/Slide) */
  /* ---------------------------------------------------------------- */

}

attachWindowLifecycle(WindowManager);
attachWindowSnapAndWorkspaces(WindowManager);
attachTouchLayout(WindowManager);

const windowManager = new WindowManager();
export default windowManager;
