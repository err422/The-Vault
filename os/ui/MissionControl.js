/**
 * ============================================================================
 *  MissionControl.js — Windows Task View + macOS Spaces Overview for VaultOS
 * ============================================================================
 *
 *  Combines a Windows Task View virtual desktop strip at the top (Desktop 1..6,
 *  custom rename, + New Desktop, and dedicated macOS-style Fullscreen Spaces)
 *  with a live Exposé spatial grid of every window on the active workspace —
 *  all without reparenting DOM nodes so iframes and games never reload.
 *
 *  Supports drag-and-drop moving of any window tile onto any Desktop card or
 *  "+ New Desktop" button!
 *
 * @module os/ui/MissionControl
 */

import Store from '../core/Store.js';
import soundEngine from '../core/SoundEngine.js';
import workspaceManager from '../core/WorkspaceManager.js';
import { renderIconInto, createUiIconEl } from './IconRegistry.js';
import snapLayoutPicker from './SnapLayoutPicker.js';
import './MissionControl.css';

const STYLE_ID = 'vault-mission-control-styles';

function injectStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  /* Styles imported statically via CSS module */
}

class MissionControl {
  constructor() {
    this._isOpen = false;
    this._wm = null;
    this._backdrop = null;
    this._layer = null;
    this._snapshots = new Map();
    this._wasMaxClass = false;
    this._dragState = null;

    this._onKeyDown = (e) => {
      if (!this._isOpen) return;
      if (e.target && e.target.tagName === 'INPUT') return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      } else if (e.key === 'ArrowLeft' && (e.ctrlKey || e.altKey)) {
        e.preventDefault();
        this._switchInsideOverview(-1);
      } else if (e.key === 'ArrowRight' && (e.ctrlKey || e.altKey)) {
        e.preventDefault();
        this._switchInsideOverview(1);
      }
    };
    this._onResize = () => {
      if (this._isOpen) this._layoutOverview();
    };
  }

  get isOpen() {
    return this._isOpen;
  }

  toggle(windowManager) {
    if (this._isOpen) this.close();
    else this.open(windowManager);
  }

  open(windowManager) {
    if (this._isOpen || !windowManager) return;
    injectStyles();
    snapLayoutPicker.hide(true);

    this._wm = windowManager;
    this._isOpen = true;
    this._snapshots.clear();

    this._wasMaxClass = document.body.classList.contains('os-window-maximized');
    if (this._wasMaxClass) {
      document.body.classList.remove('os-window-maximized');
    }

    this._ensureDOM();
    this._layoutOverview();

    window.addEventListener('keydown', this._onKeyDown, true);
    window.addEventListener('resize', this._onResize);
    Store.emit('mission-control:changed', { open: true });
    soundEngine.playClick();

    requestAnimationFrame(() => {
      if (!this._isOpen) return;
      this._backdrop?.classList.add('visible');
      this._layer?.classList.add('visible');
    });
  }

  _restoreAllSnapshots({ immediate = false } = {}) {
    for (const [id, snap] of this._snapshots) {
      const frame = this._wm?.getFrame?.(id);
      const el = frame?.element;
      if (!el) continue;
      const b = frame.bounds;
      el.style.transform = `translate3d(${b.x}px, ${b.y}px, 0)`;
      el.style.borderRadius = snap.borderRadius;
      if (immediate) {
        el.classList.remove('mc-overview-tile');
        el.style.transformOrigin = snap.transformOrigin;
      } else {
        window.setTimeout(() => {
          if (!el || this._isOpen) return;
          el.classList.remove('mc-overview-tile');
          el.style.transformOrigin = snap.transformOrigin;
        }, 220);
      }
    }
    this._snapshots.clear();
  }

  _switchInsideOverview(delta) {
    this._restoreAllSnapshots({ immediate: true });
    workspaceManager.cycleWorkspace(delta);
    this._wm?.syncWorkspaceVisibility?.();
    if (document.body.classList.contains('os-window-maximized')) {
      document.body.classList.remove('os-window-maximized');
    }
    this._layoutOverview();
  }

  _selectWorkspaceInOverview(wsId, closeIfActive = true) {
    if (wsId === workspaceManager.getActiveWorkspaceId()) {
      if (closeIfActive) this.close();
      return;
    }
    this._restoreAllSnapshots({ immediate: true });
    workspaceManager.switchWorkspace(wsId);
    this._wm?.syncWorkspaceVisibility?.();
    if (document.body.classList.contains('os-window-maximized')) {
      document.body.classList.remove('os-window-maximized');
    }
    this._layoutOverview();
  }

  close(focusInstanceId = null) {
    if (!this._isOpen) return;
    this._isOpen = false;
    this._cleanupDrag();

    window.removeEventListener('keydown', this._onKeyDown, true);
    window.removeEventListener('resize', this._onResize);

    this._restoreAllSnapshots({ immediate: false });

    this._backdrop?.classList.remove('visible');
    this._layer?.classList.remove('visible');

    const wm = this._wm;
    this._wm = null;

    if (focusInstanceId && wm) {
      wm.focusWindow(focusInstanceId);
    } else if (wm) {
      wm.syncWorkspaceVisibility?.();
      wm._syncMaximizedClass?.();
    }

    Store.emit('mission-control:changed', { open: false });
  }

  _ensureDOM() {
    if (!this._backdrop || !this._backdrop.isConnected) {
      this._backdrop = document.createElement('div');
      this._backdrop.className = 'vmc-backdrop';
      this._backdrop.setAttribute('aria-hidden', 'true');
      document.body.appendChild(this._backdrop);
    }

    if (!this._layer || !this._layer.isConnected) {
      this._layer = document.createElement('div');
      this._layer.className = 'vmc-layer';
      this._layer.setAttribute('role', 'dialog');
      this._layer.setAttribute('aria-label', 'Task View and Virtual Desktops');
      this._layer.addEventListener('pointerdown', (e) => {
        if (e.target === this._layer) {
          this.close();
        }
      });
      document.body.appendChild(this._layer);
    }
  }

  _cleanupDrag() {
    if (!this._dragState) return;
    this._dragState.ghostEl?.remove();
    this._layer?.querySelectorAll('.is-drop-target').forEach((n) => n.classList.remove('is-drop-target'));
    window.removeEventListener('pointermove', this._dragState.onMove);
    window.removeEventListener('pointerup', this._dragState.onUp);
    window.removeEventListener('pointercancel', this._dragState.onUp);
    this._dragState = null;
  }

  _startWindowDrag(win, startEvent) {
    const startX = startEvent.clientX;
    const startY = startEvent.clientY;
    let dragging = false;
    let ghostEl = null;
    let activeTargetEl = null;

    const findDropTarget = (x, y) => {
      const els = document.elementsFromPoint(x, y);
      for (const el of els) {
        const card = el.closest?.('.vmc-space-card[data-desktop-id], .vmc-space-add');
        if (card) return card;
      }
      return null;
    };

    const onMove = (e) => {
      const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
      if (!dragging && dist < 8) return;
      if (!dragging) {
        dragging = true;
        ghostEl = document.createElement('div');
        ghostEl.className = 'vmc-drag-ghost';
        const ic = document.createElement('span');
        ic.style.display = 'inline-flex';
        renderIconInto(ic, win.icon || win.appId, { size: 15, variant: 'glyph' });
        const lbl = document.createElement('span');
        lbl.textContent = `Move "${win.title || win.appId}"`;
        ghostEl.append(ic, lbl);
        document.body.appendChild(ghostEl);
        if (this._dragState) this._dragState.ghostEl = ghostEl;
      }
      if (ghostEl) {
        ghostEl.style.left = `${e.clientX}px`;
        ghostEl.style.top = `${e.clientY}px`;
      }
      const nextTarget = findDropTarget(e.clientX, e.clientY);
      if (nextTarget !== activeTargetEl) {
        activeTargetEl?.classList.remove('is-drop-target');
        activeTargetEl = nextTarget;
        activeTargetEl?.classList.add('is-drop-target');
      }
    };

    const onUp = (e) => {
      const wasDragging = dragging;
      const dropEl = activeTargetEl || (dragging ? findDropTarget(e.clientX, e.clientY) : null);
      this._cleanupDrag();

      if (!wasDragging) {
        soundEngine.playClick();
        this.close(win.instanceId);
        return;
      }

      if (dropEl) {
        if (dropEl.classList.contains('vmc-space-add')) {
          const created = workspaceManager.createDesktop();
          if (created) {
            this._restoreAllSnapshots({ immediate: true });
            this._wm?.moveWindowToWorkspace?.(win.instanceId, created.id);
            soundEngine.playSnap();
            this._layoutOverview();
          }
        } else if (dropEl.dataset.desktopId) {
          this._restoreAllSnapshots({ immediate: true });
          this._wm?.moveWindowToWorkspace?.(win.instanceId, dropEl.dataset.desktopId);
          soundEngine.playSnap();
          this._layoutOverview();
        }
      }
    };

    this._dragState = { ghostEl: null, onMove, onUp };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  _buildSpacesStrip() {
    const strip = document.createElement('div');
    strip.className = 'vmc-spaces-strip';
    strip.setAttribute('aria-label', 'Virtual Desktops and Fullscreen Spaces');

    const activeId = workspaceManager.getActiveWorkspaceId();
    const desktops = workspaceManager.getDesktops();
    const spaces = workspaceManager.getSpaces();
    const allWins = this._wm.getAllWindows();
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);

    // 1. Desktop cards
    for (const d of desktops) {
      const dWins = allWins.filter((w) => (w.workspaceId || 'desktop-1') === d.id);
      const card = document.createElement('div');
      card.className = 'vmc-space-card' + (d.id === activeId ? ' is-active' : '');
      card.dataset.desktopId = d.id;
      card.title = `${d.name} (${dWins.length} window${dWins.length === 1 ? '' : 's'}) — Double-click name to rename`;

      const preview = document.createElement('div');
      preview.className = 'vmc-space-preview';
      for (const w of dWins.filter((x) => x.state !== 'minimized').slice(0, 6)) {
        const mw = document.createElement('div');
        mw.className = 'vmc-mini-win';
        const b = w.bounds || { x: 100, y: 100, width: 640, height: 420 };
        mw.style.left = `${Math.max(2, Math.min(86, (b.x / vw) * 100))}%`;
        mw.style.top = `${Math.max(2, Math.min(80, (b.y / vh) * 100))}%`;
        mw.style.width = `${Math.max(12, Math.min(92, (b.width / vw) * 100))}%`;
        mw.style.height = `${Math.max(14, Math.min(88, (b.height / vh) * 100))}%`;
        preview.appendChild(mw);
      }

      const footer = document.createElement('div');
      footer.className = 'vmc-space-footer';
      const nameEl = document.createElement('span');
      nameEl.className = 'vmc-space-name';
      nameEl.textContent = d.name;

      nameEl.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'vmc-space-rename-input';
        input.value = d.name;
        input.maxLength = 28;
        const commit = () => {
          const val = input.value.trim();
          if (val) workspaceManager.renameDesktop(d.id, val);
          this._layoutOverview();
        };
        input.addEventListener('blur', commit);
        input.addEventListener('keydown', (ke) => {
          ke.stopPropagation();
          if (ke.key === 'Enter') commit();
          else if (ke.key === 'Escape') this._layoutOverview();
        });
        nameEl.replaceWith(input);
        input.focus();
        input.select();
      });

      const countEl = document.createElement('span');
      countEl.className = 'vmc-space-count';
      countEl.textContent = String(dWins.length);
      footer.append(nameEl, countEl);
      card.append(preview, footer);

      if (desktops.length > 1) {
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'vmc-space-close';
        closeBtn.title = `Remove ${d.name} (windows move safely to another desktop)`;
        closeBtn.setAttribute('aria-label', `Remove ${d.name}`);
        closeBtn.appendChild(createUiIconEl('close', { size: 11 }));
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._restoreAllSnapshots({ immediate: true });
          workspaceManager.removeDesktop(d.id);
          this._wm?.syncWorkspaceVisibility?.();
          this._layoutOverview();
        });
        card.appendChild(closeBtn);
      }

      card.addEventListener('click', (e) => {
        if (e.target.tagName === 'INPUT') return;
        e.stopPropagation();
        this._selectWorkspaceInOverview(d.id, true);
      });

      strip.appendChild(card);
    }

    // 2. + New Desktop button (up to 6)
    if (workspaceManager.canCreateDesktop()) {
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'vmc-space-add';
      addBtn.title = 'Add a new Desktop screen (or drop a window here)';
      addBtn.append(createUiIconEl('plus', { size: 18 }), document.createTextNode('New Desktop'));
      addBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const created = workspaceManager.createDesktop();
        if (created) {
          this._selectWorkspaceInOverview(created.id, false);
        }
      });
      strip.appendChild(addBtn);
    }

    // 3. Dedicated macOS-style Fullscreen Spaces on the right
    if (spaces.length > 0) {
      const sep = document.createElement('div');
      sep.className = 'vmc-spaces-sep';
      strip.appendChild(sep);

      for (const sp of spaces) {
        const win = this._wm.getWindow(sp.windowId);
        const card = document.createElement('div');
        card.className = 'vmc-space-card is-fullscreen-space' + (sp.id === activeId ? ' is-active' : '');
        card.dataset.spaceId = sp.id;
        card.title = `Fullscreen Space: ${sp.name}`;

        const preview = document.createElement('div');
        preview.className = 'vmc-space-preview';
        const fsWin = document.createElement('div');
        fsWin.className = 'vmc-mini-win is-fs';
        renderIconInto(fsWin, win?.icon || win?.appId || 'maximize-2', { size: 20, variant: 'glyph' });
        preview.appendChild(fsWin);

        const footer = document.createElement('div');
        footer.className = 'vmc-space-footer';
        const nameEl = document.createElement('span');
        nameEl.className = 'vmc-space-name';
        nameEl.textContent = sp.name;
        const badge = document.createElement('span');
        badge.className = 'vmc-space-count';
        badge.textContent = 'FS';
        footer.append(nameEl, badge);

        const exitBtn = document.createElement('button');
        exitBtn.type = 'button';
        exitBtn.className = 'vmc-space-close';
        exitBtn.title = `Exit Fullscreen Space (${sp.name})`;
        exitBtn.setAttribute('aria-label', `Exit Fullscreen ${sp.name}`);
        exitBtn.appendChild(createUiIconEl('minimize-2', { size: 11 }));
        exitBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._restoreAllSnapshots({ immediate: true });
          this._wm.restoreWindow(sp.windowId);
          if (document.body.classList.contains('os-window-maximized')) {
            document.body.classList.remove('os-window-maximized');
          }
          this._layoutOverview();
        });

        card.append(preview, footer, exitBtn);
        card.addEventListener('click', (e) => {
          e.stopPropagation();
          this._selectWorkspaceInOverview(sp.id, true);
        });
        strip.appendChild(card);
      }
    }

    return strip;
  }

  _layoutOverview() {
    if (!this._layer || !this._wm) return;
    this._layer.textContent = '';

    this._layer.appendChild(this._buildSpacesStrip());

    const activeWs = workspaceManager.getActiveWorkspace();
    const activeId = activeWs.id;
    const wsWins = this._wm.getAllWindows()
      .filter((w) => (w.workspaceId || 'desktop-1') === activeId)
      .sort((a, b) => (b.lastFocusedAt || 0) - (a.lastFocusedAt || 0));
    const visibleWins = wsWins.filter((w) => w.state !== 'minimized');
    const minimizedWins = wsWins.filter((w) => w.state === 'minimized');

    // Header hint
    const header = document.createElement('div');
    header.className = 'vmc-header';
    const hTitle = document.createElement('span');
    hTitle.textContent = activeWs.type === 'space' ? `Fullscreen Space: ${activeWs.name}` : activeWs.name;
    const hSep = document.createElement('span');
    hSep.className = 'vmc-header-sep';
    hSep.textContent = '\u00B7';
    const hSub = document.createElement('span');
    hSub.className = 'vmc-header-sub';
    hSub.textContent = `${wsWins.length} window${wsWins.length === 1 ? '' : 's'} \u00B7 Drag any window onto a Desktop above or press Esc`;
    header.append(hTitle, hSep, hSub);
    this._layer.appendChild(header);

    if (wsWins.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'vmc-empty';
      const t = document.createElement('div');
      t.className = 'vmc-empty-title';
      t.textContent = `No open windows on ${activeWs.name}`;
      const sub = document.createElement('div');
      sub.className = 'vmc-empty-sub';
      sub.textContent = 'Launch an app here, or switch to another Desktop or Fullscreen Space above.';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vmc-empty-btn';
      btn.textContent = 'Open Launcher';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.close();
        Store.emit('launcher:toggle');
      });
      empty.append(t, sub, btn);
      this._layer.appendChild(empty);
      return;
    }

    // Spatial grid calculation for live visible windows (below Task View strip)
    const count = visibleWins.length;
    if (count > 0) {
      const topPad = 190;
      const bottomPad = minimizedWins.length > 0 ? 116 : 64;
      const sidePad = 48;
      const gapX = 32;
      const gapY = 48;

      const areaW = Math.max(320, window.innerWidth - sidePad * 2);
      const areaH = Math.max(200, window.innerHeight - topPad - bottomPad);

      const cols = count === 1 ? 1 : (count <= 4 ? 2 : Math.ceil(Math.sqrt(count)));
      const rows = Math.ceil(count / cols);
      const cellW = (areaW - gapX * (cols - 1)) / cols;
      const cellH = (areaH - gapY * (rows - 1)) / rows;

      visibleWins.forEach((win, idx) => {
        const frame = this._wm.getFrame?.(win.instanceId);
        const el = frame?.element;
        if (!el) return;

        if (!this._snapshots.has(win.instanceId)) {
          this._snapshots.set(win.instanceId, {
            transformOrigin: el.style.transformOrigin || '',
            borderRadius: el.style.borderRadius || ''
          });
        }

        const row = Math.floor(idx / cols);
        const col = idx % cols;
        const itemsInRow = row === rows - 1 ? count - row * cols : cols;
        const rowWidth = itemsInRow * cellW + (itemsInRow - 1) * gapX;
        const rowStartX = sidePad + (areaW - rowWidth) / 2;

        const slotX = rowStartX + col * (cellW + gapX);
        const slotY = topPad + row * (cellH + gapY);

        const b = frame.bounds;
        const w = Math.max(240, b.width || 800);
        const h = Math.max(180, b.height || 500);
        const maxScale = count === 1 ? 0.72 : 0.82;
        const scale = Math.min(cellW / w, cellH / h, maxScale);
        const rw = w * scale;
        const rh = h * scale;
        const tx = Math.round(slotX + (cellW - rw) / 2);
        const ty = Math.round(slotY + (cellH - rh) / 2);

        el.style.transformOrigin = '0 0';
        el.style.borderRadius = '12px';
        el.classList.add('mc-overview-tile');
        el.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale.toFixed(4)})`;

        // Interactive overlay hitbox flush over the live scaled window (supports drag-to-desktop!)
        const slot = document.createElement('div');
        slot.className = 'vmc-slot';
        slot.tabIndex = 0;
        slot.setAttribute('role', 'button');
        slot.setAttribute('aria-label', `Focus or drag ${win.title}`);
        slot.style.left = `${tx}px`;
        slot.style.top = `${ty}px`;
        slot.style.width = `${Math.round(rw)}px`;
        slot.style.height = `${Math.round(rh)}px`;

        const caption = document.createElement('div');
        caption.className = 'vmc-slot-caption';
        const iconWrap = document.createElement('span');
        iconWrap.style.display = 'inline-flex';
        renderIconInto(iconWrap, win.icon || win.appId, { size: 14, variant: 'glyph' });
        const capText = document.createElement('span');
        capText.className = 'vmc-slot-caption-text';
        capText.textContent = win.title || win.appId;
        caption.append(iconWrap, capText);

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'vmc-slot-close';
        closeBtn.title = `Close ${win.title}`;
        closeBtn.setAttribute('aria-label', `Close ${win.title}`);
        closeBtn.innerHTML = '<svg viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M2 2L8 8M8 2L2 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
        closeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
        closeBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this._snapshots.delete(win.instanceId);
          this._wm.closeWindow(win.instanceId);
          this._layoutOverview();
        });

        slot.append(caption, closeBtn);
        slot.addEventListener('pointerdown', (e) => {
          if (e.button !== 0 || e.target.closest('.vmc-slot-close')) return;
          e.stopPropagation();
          this._startWindowDrag(win, e);
        });
        slot.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this.close(win.instanceId);
          }
        });

        this._layer.appendChild(slot);
      });
    }

    // Minimized windows tray at bottom
    if (minimizedWins.length > 0) {
      const tray = document.createElement('div');
      tray.className = 'vmc-minimized-tray';
      const lbl = document.createElement('span');
      lbl.className = 'vmc-min-label';
      lbl.textContent = 'Minimized';
      tray.appendChild(lbl);

      for (const win of minimizedWins) {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'vmc-min-item';
        const ic = document.createElement('span');
        ic.style.display = 'inline-flex';
        renderIconInto(ic, win.icon || win.appId, { size: 15, variant: 'glyph' });
        const txt = document.createElement('span');
        txt.textContent = win.title || win.appId;
        item.append(ic, txt);
        item.addEventListener('click', (e) => {
          e.stopPropagation();
          soundEngine.playClick();
          this.close(win.instanceId);
        });
        tray.appendChild(item);
      }

      this._layer.appendChild(tray);
    }
  }
}

export default new MissionControl();
