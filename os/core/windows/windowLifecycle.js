import store from '../Store.js';
import WindowFrame from '../../ui/WindowFrame.js';
import settingsManager from '../SettingsManager.js';
import soundEngine from '../SoundEngine.js';
import deviceModeManager from '../DeviceModeManager.js';
import workspaceManager from '../WorkspaceManager.js';

let idCounter = 0;

class _Mixin {
  createWindow(appId, options = {}) {
    const instanceId = `win_${appId}_${++idCounter}`;
    const workArea = this.getWorkArea();

    const rawWidth = options.bounds?.width ?? 800;
    const rawHeight = options.bounds?.height ?? 600;
    const maxAvailW = Math.max(280, workArea.width - 24);
    const maxAvailH = Math.max(240, workArea.height - 20);

    const minWidth = Math.min(options.minSize?.width ?? 320, maxAvailW);
    const minHeight = Math.min(options.minSize?.height ?? 240, maxAvailH);
    const defaultWidth = Math.max(minWidth, Math.min(rawWidth, maxAvailW));
    const defaultHeight = Math.max(minHeight, Math.min(rawHeight, maxAvailH));

    // Centre the window in the work area with a small cascade offset, clamped inside viewport
    const cascadeOffset = (idCounter % 8) * 20;
    const maxX = Math.max(workArea.x, workArea.x + workArea.width - defaultWidth - 8);
    const maxY = Math.max(workArea.y, workArea.y + workArea.height - defaultHeight - 8);
    const rawX = options.bounds?.x
      ?? (workArea.x + Math.round((workArea.width - defaultWidth) / 2) + cascadeOffset);
    const rawY = options.bounds?.y
      ?? (workArea.y + Math.round((workArea.height - defaultHeight) / 2) + cascadeOffset);
    const defaultX = Math.max(workArea.x, Math.min(rawX, maxX));
    const defaultY = Math.max(workArea.y, Math.min(rawY, maxY));

    // If launching an app while viewing a dedicated Fullscreen Space on Desktop,
    // place the new window on the user's active Desktop and switch there smoothly.
    let targetWorkspaceId = options.workspaceId || workspaceManager.getActiveDesktopId();
    if (!deviceModeManager.isTouchShell() && workspaceManager.isFullscreenSpace()) {
      workspaceManager.switchWorkspace(targetWorkspaceId, { silent: true });
    }

    /** @type {WindowInstance} */
    const instance = {
      instanceId,
      appId,
      title: options.title ?? appId,
      subtitle: options.subtitle ?? '',
      icon: options.icon ?? 'file-explorer',
      workspaceId: targetWorkspaceId,
      returnDesktopId: null,
      bounds: {
        x: defaultX,
        y: defaultY,
        width: defaultWidth,
        height: defaultHeight,
      },
      restoreBounds: null,
      minSize: {
        width: minWidth,
        height: minHeight,
      },
      state: 'normal',
      snapZone: null,
      zIndex: this._assignZ(),
      lastFocusedAt: Date.now(),
      isFocused: true,
      incognito: Boolean(options.incognito),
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
        onTitlebarContextMenu: (id, cx, cy) => this.showTitlebarContextMenu(id, cx, cy),
        onExitFullscreenSpace: (id) => {
          workspaceManager.exitFullscreenSpace(id, { activateDesktop: true });
          this.syncWorkspaceVisibility();
          this._syncMaximizedClass();
        },
        getSnapPeers: (excludeId) => this.getOtherVisibleBounds(excludeId),
      });
      frame.setZIndex(instance.zIndex);
      if (instance.incognito && frame.element) {
        frame.element.classList.add('is-incognito-window');
      }

      const targetLayer = document.getElementById('vault-windows-layer') || document.body;
      targetLayer.appendChild(frame.element);
      this._frames.set(instanceId, frame);
    } catch (err) {
      console.warn('[WindowManager] Could not attach WindowFrame DOM:', err);
    }

    if (!deviceModeManager.isTouchShell()) {
      this.syncWorkspaceVisibility();
    }

    soundEngine.playOpen();
    this._scheduleSessionSave();

    if (deviceModeManager.isPhone()) {
      this._touchHomeActive = false;
      this.syncTouchLayout();
    } else if (deviceModeManager.isTablet()) {
      this._touchHomeActive = false;
      if (this._tabletLayout.mode === 'split' && this._tabletLayout.primaryId && !this._tabletLayout.secondaryId) {
        this._tabletLayout.secondaryId = instanceId;
      } else if (this._tabletLayout.mode === 'split' && this._tabletLayout.primaryId && this._tabletLayout.secondaryId) {
        this._tabletLayout.secondaryId = instanceId;
      } else {
        this._tabletLayout.mode = 'full';
        this._tabletLayout.primaryId = instanceId;
        this._tabletLayout.secondaryId = null;
      }
      this.syncTouchLayout();
    }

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

    // Clean up dedicated Fullscreen Space if this window owned one
    workspaceManager.handleWindowClosed(instanceId);

    soundEngine.playClose();
    store.emit('window:closed', { instanceId, appId });

    if (deviceModeManager.isTouchShell()) {
      this._cleanupClosedFromTouchLayout(instanceId);
    } else {
      this.syncWorkspaceVisibility();
    }

    // Focus the next top window
    this._focusTopWindow();
    this._syncMaximizedClass();
    if (deviceModeManager.isTouchShell()) {
      this.syncTouchLayout();
    }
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

    // On Desktop, if the target window lives on another virtual screen or
    // Fullscreen Space, glide straight to that workspace first.
    let switchedWorkspace = false;
    if (!deviceModeManager.isTouchShell() && win.workspaceId && win.workspaceId !== workspaceManager.getActiveWorkspaceId()) {
      workspaceManager.switchWorkspace(win.workspaceId, { silent: true });
      switchedWorkspace = true;
    }

    const wasTouchHome = deviceModeManager.isTouchShell() && this._touchHomeActive;
    const isTabletHidden = deviceModeManager.isTablet() && !this._isVisibleInTabletLayout(instanceId);
    if (win.isFocused && !wasTouchHome && !isTabletHidden && !switchedWorkspace) return;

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

    if (deviceModeManager.isPhone()) {
      this._touchHomeActive = false;
      this.syncTouchLayout();
    } else if (deviceModeManager.isTablet()) {
      this._touchHomeActive = false;
      if (!this._isVisibleInTabletLayout(instanceId)) {
        this._tabletLayout.mode = 'full';
        this._tabletLayout.primaryId = instanceId;
        this._tabletLayout.secondaryId = null;
      }
      this.syncTouchLayout();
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

    // If minimizing a Fullscreen Space window, exit its space cleanly to its desktop
    if (!deviceModeManager.isTouchShell() && workspaceManager.getSpaceForWindow(instanceId)) {
      workspaceManager.exitFullscreenSpace(instanceId, { activateDesktop: true });
      this.syncWorkspaceVisibility();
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

    // On Desktop, promote fullscreen windows into dedicated macOS-style Spaces
    // so users can have multiple simultaneous fullscreen windows!
    if (!deviceModeManager.isTouchShell()) {
      workspaceManager.enterFullscreenSpace(instanceId, win.title || win.appId);
      this.syncWorkspaceVisibility();
    }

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

    if (!deviceModeManager.isTouchShell()) {
      if (targetState === 'maximized') {
        workspaceManager.enterFullscreenSpace(instanceId, win.title || win.appId);
      } else {
        workspaceManager.exitFullscreenSpace(instanceId, { activateDesktop: true });
      }
      this.syncWorkspaceVisibility();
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
}

export function attachWindowLifecycle(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    const desc = Object.getOwnPropertyDescriptor(_Mixin.prototype, key);
    if (desc) Object.defineProperty(TargetClass.prototype, key, desc);
  }
}
