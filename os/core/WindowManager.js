/**
 * @fileoverview Window Manager for The Web Vault WebOS.
 *
 * Manages the full lifecycle of window instances: creation, focus, z-index
 * stacking, minimize, maximize, restore, snap zones, and cleanup.
 * All window state lives in {@link Store} under the `windows` Map.
 *
 * Z-index range: 100–899 (compacts automatically when nearing ceiling).
 *
 * @module os/core/WindowManager
 */

/*
 * ============================================================================
 *  2AM DEV JOURNAL — WindowManager.js
 *  The air traffic controller for every floating window in VaultOS.
 *  Handles z-index stacking, snap zones, Alt+Arrow keyboard snapping,
 *  open/close audio chimes, and saving your window layout for reload restore.
 *
 *  FRAGILE WARNING: Z-index compaction kicks in at 889. Do not change Z_CEILING
 *  above 999 or windows will start climbing on top of TopMenuBar and the Dock.
 * ============================================================================
 */
import store from './Store.js';
import WindowFrame from '../ui/WindowFrame.js';
import { computeSnapBounds } from '../ui/SnapOverlay.js';
import windowSwitcher from '../ui/WindowSwitcher.js';
import missionControl from '../ui/MissionControl.js';
import settingsManager from './SettingsManager.js';
import soundEngine from './SoundEngine.js';

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

/** @type {number} Lowest z-index available for windows */
const Z_BASE = 100;

/** @type {number} Highest z-index available for windows */
const Z_CEILING = 899;

/** @type {number} Height of the top menu bar in px */
const MENUBAR_HEIGHT = 32;

/** @type {number} Reserved height when bottom dock is pinned (Always Visible) */
const DOCK_HEIGHT = 74;

/** @type {number} Auto-increment counter for unique instance IDs */
let idCounter = 0;

/* ------------------------------------------------------------------ */
/*  Window state schema (JSDoc only – no runtime class needed)          */
/* ------------------------------------------------------------------ */

/**
 * @typedef {Object} WindowBounds
 * @property {number} x
 * @property {number} y
 * @property {number} width
 * @property {number} height
 */

/**
 * @typedef {Object} MinSize
 * @property {number} width
 * @property {number} height
 */

/**
 * @typedef {'normal'|'minimized'|'maximized'|'snapped'} WindowState
 */

/**
 * @typedef {'left'|'right'|'top-left'|'top-right'|'bottom-left'|'bottom-right'} SnapZone
 */

/**
 * @typedef {Object} WindowInstance
 * @property {string}       instanceId
 * @property {string}       appId
 * @property {string}       title
 * @property {string}       icon       - Emoji or URL
 * @property {WindowBounds} bounds
 * @property {WindowBounds|null} restoreBounds - Saved bounds before maximize/snap
 * @property {MinSize}      minSize
 * @property {WindowState}  state
 * @property {SnapZone|null} snapZone
 * @property {number}       zIndex
 * @property {boolean}      isFocused
 */

/* ------------------------------------------------------------------ */
/*  WindowManager class                                                 */
/* ------------------------------------------------------------------ */

class WindowManager {
  constructor() {
    /** @type {number} Tracks the next z-index to assign on focus */
    this._nextZ = Z_BASE;
    /** @type {Map<string, WindowFrame>} */
    this._frames = new Map();
    /** @type {number|null} Debounce timer for saving window session */
    this._sessionSaveTimer = null;

    this._installGlobalShortcuts();

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', () => {
        const fullBounds = this.getWorkArea(true, true);
        for (const win of this.getAllWindows()) {
          if (win && win.state === 'maximized') {
            store.setState(`windows.${win.instanceId}.bounds`, { ...fullBounds });
            this._frames.get(win.instanceId)?.updateBounds(fullBounds, false);
          }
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
        if (missionControl.isOpen) missionControl.close();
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
  }

  toggleMissionControl() {
    if (windowSwitcher.isOpen) windowSwitcher.cancel();
    missionControl.toggle(this);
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
  createWindow(appId, options = {}) {
    const instanceId = `win_${appId}_${++idCounter}`;
    const workArea = this.getWorkArea();

    const defaultWidth = options.bounds?.width ?? 800;
    const defaultHeight = options.bounds?.height ?? 600;

    // Centre the window in the work area with a small cascade offset
    const cascadeOffset = (idCounter % 10) * 24;
    const defaultX = options.bounds?.x
      ?? Math.max(workArea.x, Math.round((workArea.width - defaultWidth) / 2) + cascadeOffset);
    const defaultY = options.bounds?.y
      ?? Math.max(workArea.y, Math.round((workArea.height - defaultHeight) / 2) + cascadeOffset);

    /** @type {WindowInstance} */
    const instance = {
      instanceId,
      appId,
      title: options.title ?? appId,
      subtitle: options.subtitle ?? '',
      icon: options.icon ?? 'file-explorer',
      bounds: {
        x: defaultX,
        y: defaultY,
        width: defaultWidth,
        height: defaultHeight,
      },
      restoreBounds: null,
      minSize: {
        width: options.minSize?.width ?? 320,
        height: options.minSize?.height ?? 240,
      },
      state: 'normal',
      snapZone: null,
      zIndex: this._assignZ(),
      lastFocusedAt: Date.now(),
      isFocused: true,
    };

    // Unfocus every other window first
    this._unfocusAll();

    // Write to store
    store.setState(`windows.${instanceId}`, instance);

    // Track in dock running list
    const running = store.getState('dock.running') ?? [];
    if (!running.includes(instanceId)) {
      store.setState('dock.running', [...running, instanceId]);
    }

    // Instantiate WindowFrame DOM
    try {
      const frame = new WindowFrame(instanceId, {
        appId: instance.appId,
        title: instance.title,
        subtitle: instance.subtitle,
        icon: instance.icon,
        x: instance.bounds.x,
        y: instance.bounds.y,
        width: instance.bounds.width,
        height: instance.bounds.height,
        minWidth: instance.minSize.width,
        minHeight: instance.minSize.height,
        onClose: () => this.closeWindow(instanceId),
        onMinimize: () => this.minimizeWindow(instanceId),
        onMaximize: () => this.maximizeWindow(instanceId),
        onRestore: () => this.restoreWindow(instanceId),
        onSnap: (id, zone) => this.snapWindow(id, zone),
        onFocus: () => this.focusWindow(instanceId),
        getSnapPeers: (excludeId) => this.getOtherVisibleBounds(excludeId),
      });
      frame.setZIndex(instance.zIndex);

      const targetLayer = document.getElementById('vault-windows-layer') || document.body;
      targetLayer.appendChild(frame.element);
      this._frames.set(instanceId, frame);
    } catch (err) {
      console.warn('[WindowManager] Could not attach WindowFrame DOM:', err);
    }

    soundEngine.playOpen();
    this._scheduleSessionSave();
    store.emit('window:created', { instanceId, appId });
    return instanceId;
  }

  /* ---------------------------------------------------------------- */
  /*  Window destruction                                                */
  /* ---------------------------------------------------------------- */

  /**
   * Close and remove a window instance.
   *
   * @param {string} instanceId
   */
  closeWindow(instanceId) {
    const win = this._getWindow(instanceId);
    if (!win) return;

    const { appId } = win;

    // Destroy WindowFrame DOM
    const frame = this._frames.get(instanceId);
    if (frame) {
      try { frame.destroy(); } catch {}
      this._frames.delete(instanceId);
    }

    // Remove from store
    store.deleteState(`windows.${instanceId}`);

    // Remove from dock running list
    const running = (store.getState('dock.running') ?? []).filter(id => id !== instanceId);
    store.setState('dock.running', running);

    soundEngine.playClose();
    store.emit('window:closed', { instanceId, appId });

    // Focus the next top window
    this._focusTopWindow();
    this._syncMaximizedClass();
    this._scheduleSessionSave();
  }

  /* ---------------------------------------------------------------- */
  /*  Focus / z-index                                                   */
  /* ---------------------------------------------------------------- */

  /**
   * Bring a window to the front and mark it as focused.
   *
   * @param {string} instanceId
   */
  focusWindow(instanceId) {
    const win = this._getWindow(instanceId);
    if (!win) return;

    // A minimized frame may be hidden with inline display:none, so it needs
    // the full restore path even if the store still says it was focused.
    if (win.state === 'minimized') {
      this.restoreWindow(instanceId);
      return;
    }
    if (win.isFocused) return;

    this._unfocusAll();
    const z = this._assignZ();
    store.setState(`windows.${instanceId}`, {
      ...win,
      zIndex: z,
      lastFocusedAt: Date.now(),
      isFocused: true,
    });

    for (const [id, frame] of this._frames) {
      const isTarget = id === instanceId;
      frame.setFocused(isTarget);
      if (isTarget) frame.setZIndex(z);
    }

    store.emit('window:focused', { instanceId });
  }

  /* ---------------------------------------------------------------- */
  /*  Minimize                                                          */
  /* ---------------------------------------------------------------- */

  /**
   * Minimize a window (animates smoothly toward its Dock icon).
   *
   * @param {string} instanceId
   */
  minimizeWindow(instanceId) {
    const win = this._getWindow(instanceId);
    if (!win || win.state === 'minimized') return;

    store.setState(`windows.${instanceId}`, {
      ...win,
      prevState: win.state,
      state: 'minimized',
      isFocused: false,
    });

    const frame = this._frames.get(instanceId);
    if (frame) {
      frame.setFocused?.(false);
      // Let WindowFrame perform its smooth dock-pull animation before hiding.
      frame.updateState('minimized');
    }

    store.emit('window:stateChanged', { instanceId, state: 'minimized' });

    this._focusTopWindow();
    this._syncMaximizedClass();
  }

  /* ---------------------------------------------------------------- */
  /*  Maximize                                                          */
  /* ---------------------------------------------------------------- */

  /**
   * Expand a window to fill the entire work area.
   * Saves current bounds for later restore.
   *
   * @param {string} instanceId
   */
  maximizeWindow(instanceId) {
    const win = this._getWindow(instanceId);
    if (!win) return;

    // If already maximized, restore instead (toggle behaviour)
    if (win.state === 'maximized') {
      this.restoreWindow(instanceId);
      return;
    }

    // Maximized windows fill the full viewport while the top bar & dock slide away.
    const workArea = this.getWorkArea(true, true);
    const maxBounds = {
      x: workArea.x,
      y: workArea.y,
      width: workArea.width,
      height: workArea.height,
    };

    this._unfocusAll();
    const z = this._assignZ();

    store.setState(`windows.${instanceId}`, {
      ...win,
      restoreBounds: win.restoreBounds ?? { ...win.bounds },
      bounds: maxBounds,
      state: 'maximized',
      snapZone: null,
      isFocused: true,
      lastFocusedAt: Date.now(),
      zIndex: z,
    });

    document.body.classList.add('os-window-maximized');

    for (const [id, f] of this._frames) {
      f.setFocused?.(id === instanceId);
    }

    const frame = this._frames.get(instanceId);
    if (frame) {
      frame.setZIndex(z);
      // Let the frame preserve its pre-maximize bounds before applying the new geometry.
      frame.updateState('maximized');
    }

    store.emit('window:stateChanged', { instanceId, state: 'maximized' });
    store.emit('window:focused', { instanceId });
    this._scheduleSessionSave();
  }

  /* ---------------------------------------------------------------- */
  /*  Restore                                                           */
  /* ---------------------------------------------------------------- */

  /**
   * Restore a window from maximized, minimized, or snapped state to
   * its previous normal bounds.
   *
   * @param {string} instanceId
   */
  restoreWindow(instanceId) {
    const win = this._getWindow(instanceId);
    if (!win) return;

    this._unfocusAll();

    const wasMinimized = win.state === 'minimized';
    const targetState = wasMinimized
      ? (win.prevState === 'maximized' ? 'maximized'
        : win.prevState === 'snapped' ? 'snapped' : 'normal')
      : 'normal';
    const bounds = targetState === 'maximized'
      ? this.getWorkArea(true, true)
      : (win.restoreBounds ?? win.bounds);
    const z = this._assignZ();

    store.setState(`windows.${instanceId}`, {
      ...win,
      bounds: { ...bounds },
      restoreBounds: targetState === 'maximized'
        ? (win.restoreBounds ?? win.bounds)
        : targetState === 'normal' ? null : win.restoreBounds,
      prevState: null,
      state: targetState,
      snapZone: targetState === 'snapped' ? win.snapZone : null,
      isFocused: true,
      lastFocusedAt: Date.now(),
      zIndex: z,
    });

    for (const [id, f] of this._frames) {
      f.setFocused?.(id === instanceId);
    }

    const frame = this._frames.get(instanceId);
    if (frame) {
      // Clear visibility overrides before asking the frame to restore its state.
      if (frame.element) {
        frame.element.style.display = '';
        frame.element.style.visibility = 'visible';
        frame.element.style.opacity = '1';
        frame.element.style.pointerEvents = 'auto';
      }
      frame.setZIndex(z);
      if (targetState === 'maximized') {
        // Rebuild the frame's saved normal bounds before maximizing it again.
        // Otherwise a later unmaximize would incorrectly restore to full-screen.
        const normalBounds = win.restoreBounds ?? win.bounds;
        frame.updateState('normal');
        frame.updateBounds(normalBounds, false);
        frame.updateState('maximized');
        frame.updateBounds(bounds, false);
      } else {
        frame.updateState('normal');
        frame.updateBounds(bounds, true);
        if (targetState === 'snapped') frame.updateBounds(bounds, false);
      }
    }

    if (targetState === 'maximized') document.body.classList.add('os-window-maximized');
    else this._syncMaximizedClass();

    store.emit('window:stateChanged', { instanceId, state: targetState });
    store.emit('window:focused', { instanceId });
    this._scheduleSessionSave();
  }

  /* ---------------------------------------------------------------- */
  /*  Snap                                                              */
  /* ---------------------------------------------------------------- */

  /**
   * Snap a window to a predefined zone of the work area.
   *
   * Zones:
   * - `'left'`  / `'right'`       → half-screen
   * - `'top-left'` / `'top-right'` / `'bottom-left'` / `'bottom-right'` → quarter
   *
   * @param {string}   instanceId
   * @param {SnapZone} zone
   */
  snapWindow(instanceId, zone) {
    const win = this._getWindow(instanceId);
    if (!win) return;

    if (zone === 'full') {
      if (win.state !== 'maximized') {
        this.maximizeWindow(instanceId);
        soundEngine.playSnap();
      }
      return;
    }

    const wa = this.getWorkArea();
    const bounds = computeSnapBounds(zone, wa);
    if (!bounds) {
      console.warn(`[WindowManager] Unknown snap zone: "${zone}"`);
      return;
    }

    this._unfocusAll();
    const z = this._assignZ();
    const restoreBounds = win.restoreBounds ?? (win.state === 'normal' ? { ...win.bounds } : null);

    store.setState(`windows.${instanceId}`, {
      ...win,
      restoreBounds,
      bounds,
      state: 'snapped',
      snapZone: zone,
      isFocused: true,
      lastFocusedAt: Date.now(),
      zIndex: z,
    });

    const frame = this._frames.get(instanceId);
    if (frame) {
      frame.setFocused(true);
      frame.setZIndex(z);
      frame.updateState('snapped');
      frame.updateBounds(bounds, true);
    }

    this._syncMaximizedClass();
    soundEngine.playSnap();
    store.emit('window:stateChanged', { instanceId, state: 'snapped', zone });
    this._scheduleSessionSave();
  }

  /* ---------------------------------------------------------------- */
  /*  Bounds update (used by drag / resize)                             */
  /* ---------------------------------------------------------------- */

  /**
   * Update a window's position and/or size.
   * Clamps to min size and resets state to 'normal' if it was snapped/maximized.
   *
   * @param {string} instanceId
   * @param {Partial<WindowBounds>} boundsUpdate
   */
  updateBounds(instanceId, boundsUpdate) {
    const win = this._getWindow(instanceId);
    if (!win) return;

    const newBounds = {
      ...win.bounds,
      ...boundsUpdate,
    };

    // Enforce minimum size
    newBounds.width = Math.max(newBounds.width, win.minSize.width);
    newBounds.height = Math.max(newBounds.height, win.minSize.height);

    // If user manually moves / resizes, drop out of maximized/snapped
    const newState = (win.state === 'maximized' || win.state === 'snapped')
      ? 'normal'
      : win.state;

    store.setState(`windows.${instanceId}`, {
      ...win,
      bounds: newBounds,
      state: newState,
      snapZone: newState === 'normal' ? null : win.snapZone,
      restoreBounds: newState === 'normal' ? null : win.restoreBounds,
    });

    store.emit('window:boundsChanged', { instanceId, bounds: newBounds });
    this._scheduleSessionSave();
  }

  /**
   * Compatibility method for external calls from WindowFrame
   * @param {string} instanceId
   * @param {Object} updates
   */
  updateWindow(instanceId, updates = {}) {
    if (updates.bounds) {
      this.updateBounds(instanceId, updates.bounds);
    }
    if (updates.state) {
      const win = this._getWindow(instanceId);
      if (win) {
        store.setState(`windows.${instanceId}.state`, updates.state);
      }
      this._syncMaximizedClass();
    }
  }

  /**
   * Update a window's title.
   *
   * @param {string} instanceId
   * @param {string} title
   */
  setTitle(instanceId, title) {
    const win = this._getWindow(instanceId);
    if (!win) return;
    store.setState(`windows.${instanceId}.title`, title);
    this._frames.get(instanceId)?.updateTitle?.(title);
  }

  /**
   * Update a window's optional muted subtitle in the centered titlebar.
   *
   * @param {string} instanceId
   * @param {string} subtitle
   */
  setSubtitle(instanceId, subtitle) {
    const win = this._getWindow(instanceId);
    if (!win) return;
    const clean = String(subtitle || '').trim();
    store.setState(`windows.${instanceId}.subtitle`, clean);
    this._frames.get(instanceId)?.updateSubtitle?.(clean);
  }

  /**
   * Return the WindowFrame instance for a given instanceId.
   * @param {string} instanceId
   */
  getFrame(instanceId) {
    return this._frames.get(instanceId) || null;
  }

  /**
   * Return bounding rectangles of all visible non-minimized sibling windows
   * for magnetic window-to-window edge snapping.
   * @param {string} excludeInstanceId
   */
  getOtherVisibleBounds(excludeInstanceId) {
    const peers = [];
    for (const [id, frame] of this._frames) {
      if (id === excludeInstanceId) continue;
      if (frame.state === 'minimized' || frame.state === 'maximized') continue;
      peers.push(frame.bounds);
    }
    return peers;
  }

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
    const windows = this.getAllWindows()
      .filter(w => w.state !== 'minimized')
      .sort((a, b) => b.zIndex - a.zIndex);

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
    const windows = this.getAllWindows();
    const hasMax = windows.some(w => w && w.state === 'maximized');
    if (hasMax) {
      document.body.classList.add('os-window-maximized');
    } else {
      document.body.classList.remove('os-window-maximized');
    }
  }
}

/** Singleton instance */
export default new WindowManager();
