import store from '../Store.js';
import { computeSnapBounds } from '../../ui/SnapOverlay.js';
import settingsManager from '../SettingsManager.js';
import soundEngine from '../SoundEngine.js';
import workspaceManager from '../WorkspaceManager.js';
import deviceModeManager from '../DeviceModeManager.js';
import { showContextMenu } from '../../ui/ContextMenu.js';

class _Mixin {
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
    if (updates.state) {
      const win = this._getWindow(instanceId);
      if (!win) return;

      const nextBounds = updates.bounds
        ? {
            ...win.bounds,
            ...updates.bounds,
            width: Math.max(updates.bounds.width ?? win.bounds.width, win.minSize.width),
            height: Math.max(updates.bounds.height ?? win.bounds.height, win.minSize.height),
          }
        : win.bounds;

      const nextState = updates.state;
      let nextRestoreBounds = win.restoreBounds;
      if (nextState === 'normal') {
        nextRestoreBounds = null;
      } else if ((nextState === 'maximized' || nextState === 'snapped') && !nextRestoreBounds && win.state === 'normal') {
        nextRestoreBounds = { ...win.bounds };
      }

      const nextSnapZone = updates.snapZone !== undefined
        ? updates.snapZone
        : (nextState === 'normal' ? null : win.snapZone);

      store.setState(`windows.${instanceId}`, {
        ...win,
        bounds: nextBounds,
        state: nextState,
        snapZone: nextSnapZone,
        restoreBounds: nextRestoreBounds,
      });

      this._syncMaximizedClass();
      if (updates.bounds) {
        store.emit('window:boundsChanged', { instanceId, bounds: nextBounds });
      }
      this._scheduleSessionSave();
      return;
    }

    if (updates.bounds) {
      this.updateBounds(instanceId, updates.bounds);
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
    workspaceManager.syncSpaceTitle(instanceId, title);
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
   * Move a window to a specific Desktop workspace (restores from Fullscreen Space if needed).
   */
  moveWindowToWorkspace(instanceId, targetDesktopId) {
    const win = this._getWindow(instanceId);
    if (!win) return false;
    if (workspaceManager.getSpaceForWindow(instanceId)) {
      workspaceManager.moveWindowToDesktop(instanceId, targetDesktopId);
      this.restoreWindow(instanceId);
      return true;
    }
    const moved = workspaceManager.moveWindowToDesktop(instanceId, targetDesktopId);
    if (moved && !deviceModeManager.isTouchShell()) {
      this.syncWorkspaceVisibility();
      this._focusTopWindow();
      this._syncMaximizedClass();
    }
    return moved;
  }

  /**
   * Show desktop titlebar context menu with Snap, Fullscreen Space, and Move-to-Desktop actions.
   */
  showTitlebarContextMenu(instanceId, clientX, clientY) {
    const win = this._getWindow(instanceId);
    if (!win || deviceModeManager.isTouchShell()) return;
    const desktops = workspaceManager.getDesktops();
    const isMax = win.state === 'maximized';

    const items = [
      {
        label: isMax ? 'Exit Fullscreen Space' : 'Enter Fullscreen Space',
        icon: isMax ? 'minimize-2' : 'maximize-2',
        action: () => (isMax ? this.restoreWindow(instanceId) : this.maximizeWindow(instanceId))
      },
      {
        label: 'Minimize',
        icon: 'minimize-2',
        action: () => this.minimizeWindow(instanceId)
      },
      { type: 'separator' },
      {
        label: 'Snap Left Half',
        icon: 'layout',
        action: () => this.snapWindow(instanceId, 'left')
      },
      {
        label: 'Snap Right Half',
        icon: 'layout',
        action: () => this.snapWindow(instanceId, 'right')
      },
      { type: 'separator' }
    ];

    for (const d of desktops) {
      const isCurrent = win.workspaceId === d.id;
      items.push({
        label: isCurrent ? `Move to ${d.name} (Current)` : `Move to ${d.name}`,
        icon: isCurrent ? 'check' : 'monitor',
        disabled: isCurrent,
        action: () => {
          this.moveWindowToWorkspace(instanceId, d.id);
          soundEngine.playSnap();
        }
      });
    }

    if (workspaceManager.canCreateDesktop()) {
      items.push({
        label: 'Move to New Desktop',
        icon: 'plus',
        action: () => {
          const created = workspaceManager.createDesktop();
          if (created) {
            this.moveWindowToWorkspace(instanceId, created.id);
            workspaceManager.switchWorkspace(created.id);
          }
        }
      });
    }

    items.push(
      { type: 'separator' },
      {
        label: 'Close Window',
        icon: 'close',
        action: () => this.closeWindow(instanceId)
      }
    );

    showContextMenu(clientX, clientY, items);
  }

  /**
   * Synchronize desktop window DOM visibility with the active Desktop or Fullscreen Space.
   * Uses CSS class `.vault-win-offspace` so embedded iframes stay mounted and never reload!
   */
  syncWorkspaceVisibility() {
    if (deviceModeManager.isTouchShell()) return;
    const activeId = workspaceManager.getActiveWorkspaceId();
    for (const [id, frame] of this._frames) {
      const win = this._getWindow(id);
      if (!frame?.element || !win) continue;
      const winSpace = win.workspaceId || 'desktop-1';
      const onActive = winSpace === activeId;
      frame.element.classList.toggle('vault-win-offspace', !onActive);
    }
  }

  /**
   * Get windows belonging to a specific workspace (or active workspace by default).
   */
  getWindowsInWorkspace(workspaceId = workspaceManager.getActiveWorkspaceId()) {
    return this.getAllWindows().filter((w) => (w.workspaceId || 'desktop-1') === workspaceId);
  }

  /**
   * Return bounding rectangles of all visible non-minimized sibling windows
   * on the active workspace for magnetic window-to-window edge snapping.
   * @param {string} excludeInstanceId
   */
  getOtherVisibleBounds(excludeInstanceId) {
    const activeId = workspaceManager.getActiveWorkspaceId();
    const peers = [];
    for (const [id, frame] of this._frames) {
      if (id === excludeInstanceId) continue;
      const win = this._getWindow(id);
      if (!win || (win.workspaceId || 'desktop-1') !== activeId) continue;
      if (frame.state === 'minimized' || frame.state === 'maximized') continue;
      peers.push(frame.bounds);
    }
    return peers;
  }

}

export function attachWindowSnapAndWorkspaces(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    const desc = Object.getOwnPropertyDescriptor(_Mixin.prototype, key);
    if (desc) Object.defineProperty(TargetClass.prototype, key, desc);
  }
}
