/**
 * @fileoverview Virtual Desktops & macOS-Style Fullscreen Spaces Manager for VaultOS.
 *
 * Manages:
 * - Up to 6 named Desktop workspaces (starts with 1: "Desktop 1")
 * - Dedicated swipeable Fullscreen Spaces promoted automatically when desktop
 *   windows enter fullscreen, allowing multiple simultaneous fullscreen windows
 * - Zero-reload workspace switching (windows stay mounted in the DOM)
 *
 * @module os/core/WorkspaceManager
 */

import store from './Store.js';
import soundEngine from './SoundEngine.js';

const STORAGE_KEY = 'vaultos_desktops_v1';
const MAX_DESKTOPS = 6;

class WorkspaceManager {
  constructor() {
    /** @type {Array<{ id: string, name: string, type: 'desktop' }>} */
    this._desktops = this._loadDesktops();
    /** @type {Array<{ id: string, name: string, type: 'space', windowId: string, returnDesktopId: string }>} */
    this._spaces = [];
    /** @type {string} Currently visible desktop or fullscreen space ID */
    this._activeId = this._desktops[0].id;
    /** @type {string} Most recently active regular desktop ID */
    this._lastDesktopId = this._desktops[0].id;
    /** @type {number} Monotonic desktop ID counter */
    this._nextNum = this._computeNextNum();

    store.setState('workspaces.activeId', this._activeId);
    store.setState('workspaces.desktops', this.getDesktops());
    store.setState('workspaces.spaces', this.getSpaces());
  }

  _loadDesktops() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const valid = parsed
            .filter((d) => d && typeof d.id === 'string' && d.id.startsWith('desktop-'))
            .slice(0, MAX_DESKTOPS)
            .map((d, idx) => ({
              id: d.id,
              name: String(d.name || `Desktop ${idx + 1}`).trim().slice(0, 28) || `Desktop ${idx + 1}`,
              type: 'desktop'
            }));
          if (valid.length > 0) return valid;
        }
      }
    } catch { /* ignore storage errors */ }
    return [{ id: 'desktop-1', name: 'Desktop 1', type: 'desktop' }];
  }

  _saveDesktops() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._desktops));
    } catch { /* ignore quota errors */ }
  }

  _computeNextNum() {
    let max = 1;
    for (const d of this._desktops) {
      const n = parseInt(d.id.replace('desktop-', ''), 10);
      if (Number.isFinite(n) && n > max) max = n;
    }
    return max + 1;
  }

  _syncStore() {
    store.setState('workspaces.activeId', this._activeId);
    store.setState('workspaces.desktops', this.getDesktops());
    store.setState('workspaces.spaces', this.getSpaces());
  }

  getMaxDesktops() {
    return MAX_DESKTOPS;
  }

  getDesktops() {
    return this._desktops.map((d) => ({ ...d }));
  }

  getSpaces() {
    return this._spaces.map((s) => ({ ...s }));
  }

  /**
   * Returns all workspaces in linear spatial order: Desktops 1..N followed by Fullscreen Spaces.
   */
  getAllWorkspaces() {
    return [...this.getDesktops(), ...this.getSpaces()];
  }

  getActiveWorkspaceId() {
    return this._activeId;
  }

  getActiveWorkspace() {
    return this.getAllWorkspaces().find((w) => w.id === this._activeId) || this._desktops[0];
  }

  getActiveDesktopId() {
    if (this._desktops.some((d) => d.id === this._activeId)) {
      return this._activeId;
    }
    if (this._desktops.some((d) => d.id === this._lastDesktopId)) {
      return this._lastDesktopId;
    }
    return this._desktops[0].id;
  }

  isFullscreenSpace(workspaceId = this._activeId) {
    return typeof workspaceId === 'string' && workspaceId.startsWith('space-');
  }

  getSpaceForWindow(instanceId) {
    return this._spaces.find((s) => s.windowId === instanceId) || null;
  }

  canCreateDesktop() {
    return this._desktops.length < MAX_DESKTOPS;
  }

  createDesktop(customName = '') {
    if (!this.canCreateDesktop()) return null;
    const num = this._nextNum++;
    const name = String(customName || '').trim().slice(0, 28) || `Desktop ${this._desktops.length + 1}`;
    const desktop = { id: `desktop-${num}`, name, type: 'desktop' };
    this._desktops.push(desktop);
    this._saveDesktops();
    this._syncStore();
    store.emit('workspace:listChanged', {
      desktops: this.getDesktops(),
      spaces: this.getSpaces(),
      activeId: this._activeId
    });
    soundEngine.playClick();
    return { ...desktop };
  }

  renameDesktop(desktopId, newName) {
    const target = this._desktops.find((d) => d.id === desktopId);
    if (!target) return false;
    const clean = String(newName || '').trim().slice(0, 28);
    if (!clean) return false;
    target.name = clean;
    this._saveDesktops();
    this._syncStore();
    store.emit('workspace:listChanged', {
      desktops: this.getDesktops(),
      spaces: this.getSpaces(),
      activeId: this._activeId
    });
    return true;
  }

  removeDesktop(desktopId) {
    if (this._desktops.length <= 1) return false;
    const idx = this._desktops.findIndex((d) => d.id === desktopId);
    if (idx === -1) return false;

    const fallbackDesktop = this._desktops[idx - 1] || this._desktops[idx + 1];
    this._desktops.splice(idx, 1);

    // Rescue any windows & fullscreen spaces pointing to the removed desktop
    const windowsMap = store.getState('windows');
    if (windowsMap instanceof Map) {
      for (const [winId, win] of windowsMap) {
        if (win && win.workspaceId === desktopId) {
          store.setState(`windows.${winId}`, { ...win, workspaceId: fallbackDesktop.id });
        }
      }
    }
    for (const sp of this._spaces) {
      if (sp.returnDesktopId === desktopId) {
        sp.returnDesktopId = fallbackDesktop.id;
      }
    }

    if (this._lastDesktopId === desktopId) {
      this._lastDesktopId = fallbackDesktop.id;
    }

    const needSwitch = this._activeId === desktopId;
    this._saveDesktops();
    this._syncStore();
    store.emit('workspace:listChanged', {
      desktops: this.getDesktops(),
      spaces: this.getSpaces(),
      activeId: this._activeId
    });

    if (needSwitch) {
      this.switchWorkspace(fallbackDesktop.id, { silent: true });
    } else {
      store.emit('workspace:changed', {
        activeId: this._activeId,
        prevId: desktopId,
        direction: -1
      });
    }
    soundEngine.playClick();
    return true;
  }

  switchWorkspace(workspaceId, { silent = false } = {}) {
    const all = this.getAllWorkspaces();
    const targetIdx = all.findIndex((w) => w.id === workspaceId);
    if (targetIdx === -1) return false;
    if (workspaceId === this._activeId) return true;

    const prevId = this._activeId;
    const prevIdx = all.findIndex((w) => w.id === prevId);
    const direction = targetIdx >= prevIdx ? 1 : -1;

    this._activeId = workspaceId;
    if (!this.isFullscreenSpace(workspaceId)) {
      this._lastDesktopId = workspaceId;
    }

    this._syncStore();
    store.emit('workspace:changed', {
      activeId: this._activeId,
      prevId,
      direction,
      workspace: all[targetIdx]
    });
    if (!silent) soundEngine.playSnap();
    return true;
  }

  switchToIndex(zeroBasedIndex) {
    const all = this.getAllWorkspaces();
    if (zeroBasedIndex < 0 || zeroBasedIndex >= all.length) return false;
    return this.switchWorkspace(all[zeroBasedIndex].id);
  }

  cycleWorkspace(delta = 1) {
    const all = this.getAllWorkspaces();
    if (all.length <= 1) return false;
    const curIdx = Math.max(0, all.findIndex((w) => w.id === this._activeId));
    const nextIdx = (curIdx + delta + all.length) % all.length;
    return this.switchWorkspace(all[nextIdx].id);
  }

  /**
   * Promote a desktop window into its own dedicated macOS-style Fullscreen Space.
   */
  enterFullscreenSpace(instanceId, title = 'Fullscreen App') {
    const existing = this.getSpaceForWindow(instanceId);
    if (existing) {
      existing.name = String(title || existing.name).slice(0, 32);
      this.switchWorkspace(existing.id, { silent: true });
      return existing.id;
    }

    const win = store.getState(`windows.${instanceId}`);
    const returnDesktopId =
      win?.workspaceId && this._desktops.some((d) => d.id === win.workspaceId)
        ? win.workspaceId
        : this.getActiveDesktopId();

    const spaceId = `space-${instanceId}`;
    this._spaces.push({
      id: spaceId,
      name: String(title || win?.title || 'Fullscreen').slice(0, 32),
      type: 'space',
      windowId: instanceId,
      returnDesktopId
    });

    if (win) {
      store.setState(`windows.${instanceId}`, {
        ...win,
        workspaceId: spaceId,
        returnDesktopId
      });
    }

    this._syncStore();
    store.emit('workspace:listChanged', {
      desktops: this.getDesktops(),
      spaces: this.getSpaces(),
      activeId: this._activeId
    });
    this.switchWorkspace(spaceId, { silent: true });
    return spaceId;
  }

  /**
   * Return a fullscreen window back to its origin Desktop and remove its Space.
   */
  exitFullscreenSpace(instanceId, { activateDesktop = true } = {}) {
    const idx = this._spaces.findIndex((s) => s.windowId === instanceId);
    if (idx === -1) return this.getActiveDesktopId();

    const space = this._spaces[idx];
    this._spaces.splice(idx, 1);

    const targetDesktopId = this._desktops.some((d) => d.id === space.returnDesktopId)
      ? space.returnDesktopId
      : this._desktops[0].id;

    const win = store.getState(`windows.${instanceId}`);
    if (win) {
      store.setState(`windows.${instanceId}`, {
        ...win,
        workspaceId: targetDesktopId,
        returnDesktopId: null
      });
    }

    const wasViewingThisSpace = this._activeId === space.id;
    this._syncStore();
    store.emit('workspace:listChanged', {
      desktops: this.getDesktops(),
      spaces: this.getSpaces(),
      activeId: this._activeId
    });

    if (wasViewingThisSpace || activateDesktop) {
      this.switchWorkspace(targetDesktopId, { silent: true });
    }
    return targetDesktopId;
  }

  syncSpaceTitle(instanceId, title) {
    const space = this.getSpaceForWindow(instanceId);
    if (!space || !title) return;
    const clean = String(title).slice(0, 32);
    if (space.name === clean) return;
    space.name = clean;
    this._syncStore();
    store.emit('workspace:listChanged', {
      desktops: this.getDesktops(),
      spaces: this.getSpaces(),
      activeId: this._activeId
    });
  }

  handleWindowClosed(instanceId) {
    const idx = this._spaces.findIndex((s) => s.windowId === instanceId);
    if (idx === -1) return;
    const space = this._spaces[idx];
    this._spaces.splice(idx, 1);

    const targetDesktopId = this._desktops.some((d) => d.id === space.returnDesktopId)
      ? space.returnDesktopId
      : this.getActiveDesktopId();

    this._syncStore();
    store.emit('workspace:listChanged', {
      desktops: this.getDesktops(),
      spaces: this.getSpaces(),
      activeId: this._activeId
    });

    if (this._activeId === space.id) {
      this.switchWorkspace(targetDesktopId, { silent: true });
    }
  }

  /**
   * Move a window to a target Desktop (if it was in a Fullscreen Space, callers
   * should restore it or update its returnDesktopId).
   */
  moveWindowToDesktop(instanceId, targetDesktopId) {
    if (!this._desktops.some((d) => d.id === targetDesktopId)) return false;
    const win = store.getState(`windows.${instanceId}`);
    if (!win) return false;

    const existingSpace = this.getSpaceForWindow(instanceId);
    if (existingSpace) {
      existingSpace.returnDesktopId = targetDesktopId;
    } else {
      store.setState(`windows.${instanceId}`, {
        ...win,
        workspaceId: targetDesktopId
      });
    }

    store.emit('workspace:windowMoved', { instanceId, workspaceId: targetDesktopId });
    return true;
  }
}

export default new WorkspaceManager();
