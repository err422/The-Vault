/**
 * ============================================================================
 *  DesktopWidgets.js — Desktop Widget Studio with Movable iOS-Style Gallery
 * ============================================================================
 *  Free-positioned desktop widgets with magnetic alignment snap guides, S/M/L
 *  sizes, soft Sonoma dimming behind open windows, a draggable floating Edit
 *  Bar, and the unified movable iOS-style Widget Gallery Sheet (no screen-
 *  blocking side panel).
 * ============================================================================
 */

import Store from '../../../core/Store.js';
import settingsManager, { DEFAULT_DESKTOP_WIDGETS } from '../../../core/SettingsManager.js';
import soundEngine from '../../../core/SoundEngine.js';
import windowManager from '../../../core/WindowManager.js';
import { createUiIconEl } from '../../IconRegistry.js';
import widgetEngine, { WIDGET_SIZE_DIMS, WIDGET_CATALOG } from '../../WidgetEngine.js';
import widgetGallerySheet from '../../widgetGalleryLoader.js';
import {
  getGridMetrics,
  getWidgetSpan,
  cellRectToPixels,
  clampArea,
  pixelsToCell,
  rectsOverlap,
  setWidgetRects,
  isAreaFree,
  findNearestFreeArea,
  canDisplaceIconsForWidget,
  pixelRectsOverlap
} from '../../DesktopGrid.js';

export { WIDGET_SIZE_DIMS, WIDGET_CATALOG };

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

export function _isDesktopShell() {
  const mode = document.documentElement.dataset.shellMode;
  return mode !== 'phone' && mode !== 'tablet';
}

export function _clone(obj) {
  try { return JSON.parse(JSON.stringify(obj)); } catch { return obj; }
}


class _Mixin {
  _getMetrics() {
    return getGridMetrics(this._layer);
  }

  _getLayerOffsets() {
    const rect = this._layer?.getBoundingClientRect?.();
    if (rect && rect.width > 0 && rect.height > 0) {
      return { left: rect.left, top: rect.top };
    }
    const topBarH = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--vault-menubar-height'), 10) || 32;
    const dockPos = settingsManager.get('dockPosition') || 'bottom';
    return {
      left: dockPos === 'left' ? 74 : 0,
      top: topBarH
    };
  }

  _resolveTargetCellForWidget(widget, colSpan, rowSpan, metrics) {
    if (widget.col !== undefined && widget.col !== null && Number.isFinite(Number(widget.col)) &&
        widget.row !== undefined && widget.row !== null && Number.isFinite(Number(widget.row))) {
      const rawCol = Number(widget.col);
      const rawRow = Number(widget.row);
      const targetCol = rawCol < 0 ? metrics.maxCols + rawCol : rawCol;
      const targetRow = rawRow < 0 ? metrics.maxRows + rawRow : rawRow;
      return clampArea(targetCol, targetRow, colSpan, rowSpan, metrics);
    }

    // Legacy pixel coordinates (e.g., from earlier cloud saves) -> convert cleanly to shared grid cell
    const offsets = this._getLayerOffsets();
    const rawX = Number(widget.x);
    const rawY = Number(widget.y);
    const relX = Number.isFinite(rawX)
      ? (rawX < 0 ? metrics.width + rawX : rawX - offsets.left)
      : metrics.width - (colSpan * metrics.spec.cellW);
    const relY = Number.isFinite(rawY)
      ? Math.max(0, rawY - offsets.top)
      : 0;
    return pixelsToCell(relX, relY, colSpan, rowSpan, metrics);
  }

  _resolveAllPlacements(widgets, metrics) {
    const placed = new Map();
    const resolved = new Map();

    for (const w of widgets) {
      const { colSpan, rowSpan } = getWidgetSpan(w.size, metrics);
      const preferred = this._resolveTargetCellForWidget(w, colSpan, rowSpan, metrics);

      let chosen = null;
      const preferredRect = { col: preferred.col, row: preferred.row, colSpan, rowSpan };
      const hitsOtherWidget = Array.from(placed.values()).some((other) => rectsOverlap(preferredRect, other));

      if (!hitsOtherWidget) {
        chosen = preferred;
      } else {
        // First try to find a spot free of both already-placed widgets and desktop icons
        chosen = findNearestFreeArea(preferred.col, preferred.row, colSpan, rowSpan, {
          metrics,
          customWidgetRects: placed,
          ignoreIcons: false,
          preferRight: true
        });
        // If icons fill the grid, still never overlap another widget (icons will cleanly reflow around it)
        if (!chosen) {
          chosen = findNearestFreeArea(preferred.col, preferred.row, colSpan, rowSpan, {
            metrics,
            customWidgetRects: placed,
            ignoreIcons: true,
            preferRight: true
          });
        }
      }

      if (!chosen) {
        // Extreme case: viewport too small to fit all widgets without overlap — hide overflow cleanly
        continue;
      }

      const gridRect = { col: chosen.col, row: chosen.row, colSpan, rowSpan };
      const px = cellRectToPixels(chosen.col, chosen.row, colSpan, rowSpan, metrics);
      placed.set(w.id, gridRect);
      resolved.set(w.id, { ...gridRect, ...px });
    }

    return { placed, resolved };
  }

  // ── Draggable Floating Edit Bar & Movable Gallery Integration ───────────

  _buildEditChrome() {
    this._editBar = el('div', 'vdw-edit-bar');
    this._editBar.setAttribute('role', 'region');
    this._editBar.setAttribute('aria-label', 'Widget Editing Controls');

    const grip = el('div', 'vdw-edit-bar__grip');
    grip.title = 'Drag bar to move out of the way';
    grip.append(el('span'), el('span'), el('span'));

    const barLeft = el('div', 'vdw-edit-bar__info');
    barLeft.append(
      grip,
      el('span', 'vdw-edit-bar__title', 'Edit Widgets'),
      el('span', 'vdw-edit-bar__hint', 'Snaps to desktop grid · never overlaps apps')
    );

    const barActions = el('div', 'vdw-edit-bar__actions');

    const addBtn = el('button', 'vdw-edit-bar__btn vdw-edit-bar__btn--add');
    addBtn.type = 'button';
    addBtn.append(createUiIconEl('plus', { size: 13 }), el('span', '', 'Add Widget'));
    addBtn.addEventListener('click', () => {
      if (widgetGallerySheet.isOpen()) {
        soundEngine.playClick();
        widgetGallerySheet.close();
      } else {
        this._openGallery();
      }
    });

    const resetBtn = el('button', 'vdw-edit-bar__btn', 'Reset');
    resetBtn.type = 'button';
    resetBtn.title = 'Reset to default desktop widgets';
    resetBtn.addEventListener('click', () => {
      soundEngine.playClick();
      this._saveWidgets(_clone(DEFAULT_DESKTOP_WIDGETS));
    });

    const doneBtn = el('button', 'vdw-edit-bar__btn vdw-edit-bar__btn--primary', 'Done');
    doneBtn.type = 'button';
    doneBtn.addEventListener('click', () => {
      soundEngine.playClick();
      this.closeEditMode();
    });

    barActions.append(addBtn, resetBtn, doneBtn);
    this._editBar.append(barLeft, barActions);

    this._bindEditBarDrag(this._editBar);
    document.body.appendChild(this._editBar);
  }

  _bindEditBarDrag(bar) {
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let origLeft = 0;
    let origTop = 0;
    let barW = 0;
    let barH = 0;
    let dragging = false;

    bar.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;
      if (e.target.closest('button')) return;

      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      dragging = true;
      const r = bar.getBoundingClientRect();
      origLeft = r.left;
      origTop = r.top;
      barW = r.width;
      barH = r.height;

      bar.classList.add('is-dragging');
      try { bar.setPointerCapture(pointerId); } catch {}
    });

    bar.addEventListener('pointermove', (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.hypot(dx, dy) < 3) return;

      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 800;
      const topBarH = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--vault-menubar-height'), 10) || 32;
      const nextLeft = Math.max(10, Math.min(vw - barW - 10, origLeft + dx));
      const nextTop = Math.max(topBarH + 8, Math.min(vh - barH - 10, origTop + dy));

      this._editBarPos = { left: Math.round(nextLeft), top: Math.round(nextTop) };
      bar.classList.add('is-moved');
      bar.style.left = `${this._editBarPos.left}px`;
      bar.style.top = `${this._editBarPos.top}px`;
    });

    const endDrag = (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      dragging = false;
      const pid = pointerId;
      pointerId = null;
      bar.classList.remove('is-dragging');
      try {
        if (bar.hasPointerCapture(pid)) bar.releasePointerCapture(pid);
      } catch {}
    };

    bar.addEventListener('pointerup', endDrag);
    bar.addEventListener('pointercancel', endDrag);
  }

  _clampEditBar() {
    if (!this._editBar || !this._editBarPos) return;
    const r = this._editBar.getBoundingClientRect();
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const topBarH = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--vault-menubar-height'), 10) || 32;
    const left = Math.max(10, Math.min(vw - r.width - 10, this._editBarPos.left));
    const top = Math.max(topBarH + 8, Math.min(vh - r.height - 10, this._editBarPos.top));
    this._editBarPos = { left: Math.round(left), top: Math.round(top) };
    this._editBar.style.left = `${this._editBarPos.left}px`;
    this._editBar.style.top = `${this._editBarPos.top}px`;
  }

  _openGallery() {
    widgetGallerySheet.open({
      mode: 'desktop',
      onAdd: (type, size) => this._addWidget(type, size),
      getActiveCounts: () => this._getActiveCounts()
    });
  }

  openEditMode() {
    if (!_isDesktopShell()) return;
    if (this._editMode) return;
    this._editMode = true;
    this._layer?.classList.add('is-editing');
    this._layer?.classList.remove('has-open-windows');
    this._editBar?.classList.add('is-open');
    document.body.classList.add('vault-widgets-editing');
    Store.emit('desktop:editWidgetsChanged', { editing: true });
  }

  closeEditMode() {
    if (!this._editMode) return;
    this._editMode = false;
    if (widgetGallerySheet.isOpen()) {
      widgetGallerySheet.close();
    }
    this._layer?.classList.remove('is-editing');
    this._editBar?.classList.remove('is-open');
    document.body.classList.remove('vault-widgets-editing');
    this._hideDropPreview();
    this._syncWindowDimming();
    Store.emit('desktop:editWidgetsChanged', { editing: false });
  }

  toggleEditMode() {
    if (this._editMode) this.closeEditMode();
    else this.openEditMode();
  }

  _handleKeyDown(e) {
    if (e.key === 'Escape' && this._editMode) {
      if (widgetGallerySheet.isOpen()) return;
      e.preventDefault();
      this.closeEditMode();
    }
  }

  _handleResize() {
    this.syncToGrid();
    this._clampEditBar();
  }

  _syncWindowDimming() {
    if (!this._layer) return;
    if (this._editMode) {
      this._layer.classList.remove('has-open-windows');
      return;
    }
    const wins = windowManager.getWindows?.() || [];
    const hasVisible = wins.some((w) => w.state !== 'minimized' && !w.minimized);
    this._layer.classList.toggle('has-open-windows', hasVisible);
  }

  // ── Unified Grid Placement, Resize, Delete ──────────────────────────────

  _findOpenGridSlot(size) {
    const metrics = this._getMetrics();
    const { colSpan, rowSpan } = getWidgetSpan(size, metrics);
    const offsets = this._getLayerOffsets();
    const galleryRect = widgetGallerySheet.getBoundingRect();
    const localGallery = galleryRect
      ? {
          x: galleryRect.x - offsets.left,
          y: galleryRect.y - offsets.top,
          w: galleryRect.w,
          h: galleryRect.h
        }
      : null;

    const scan = (avoidGallery, allowIconDisplace) => {
      for (let col = metrics.maxCols - colSpan; col >= 0; col--) {
        for (let row = 0; row <= metrics.maxRows - rowSpan; row++) {
          if (avoidGallery && localGallery) {
            const px = cellRectToPixels(col, row, colSpan, rowSpan, metrics);
            if (pixelRectsOverlap(px, localGallery, 6)) continue;
          }
          if (!allowIconDisplace) {
            if (isAreaFree(col, row, colSpan, rowSpan, { metrics })) {
              return { col, row, colSpan, rowSpan };
            }
          } else if (canDisplaceIconsForWidget({ col, row, colSpan, rowSpan }, null, metrics)) {
            return { col, row, colSpan, rowSpan };
          }
        }
      }
      return null;
    };

    return (
      scan(true, false) ||
      scan(false, false) ||
      scan(true, true) ||
      scan(false, true)
    );
  }

  _addWidget(type, size = 'sm') {
    const widgets = _clone(this._getWidgets());
    if (widgets.length >= 16) return;
    const slot = this._findOpenGridSlot(size);
    if (!slot) return;
    const metrics = this._getMetrics();
    const px = cellRectToPixels(slot.col, slot.row, slot.colSpan, slot.rowSpan, metrics);
    const id = `w-${type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    widgets.push({
      id,
      type,
      size,
      col: slot.col,
      row: slot.row,
      x: px.x,
      y: px.y,
      config: {}
    });
    this._saveWidgets(widgets);
  }

  _findBestDropCell(desiredCol, desiredRow, colSpan, rowSpan, widgetId, metrics) {
    const clamped = clampArea(desiredCol, desiredRow, colSpan, rowSpan, metrics);
    if (isAreaFree(clamped.col, clamped.row, colSpan, rowSpan, { ignoreWidgetId: widgetId, metrics })) {
      return clamped;
    }
    if (canDisplaceIconsForWidget({ col: clamped.col, row: clamped.row, colSpan, rowSpan }, widgetId, metrics)) {
      return clamped;
    }

    // Prefer nearest completely free slot first
    const freeSpot = findNearestFreeArea(clamped.col, clamped.row, colSpan, rowSpan, {
      ignoreWidgetId: widgetId,
      metrics
    });
    if (freeSpot) return freeSpot;

    // Otherwise search nearest slot that can cleanly push displaced icons
    const maxCol = Math.max(0, metrics.maxCols - colSpan);
    const maxRow = Math.max(0, metrics.maxRows - rowSpan);
    const maxRadius = Math.max(metrics.maxCols, metrics.maxRows);
    for (let radius = 1; radius <= maxRadius; radius++) {
      const candidates = [];
      for (let dc = -radius; dc <= radius; dc++) {
        for (let dr = -radius; dr <= radius; dr++) {
          if (Math.max(Math.abs(dc), Math.abs(dr)) !== radius) continue;
          const col = clamped.col + dc;
          const row = clamped.row + dr;
          if (col < 0 || col > maxCol || row < 0 || row > maxRow) continue;
          candidates.push({ col, row, dist: dc * dc + dr * dr });
        }
      }
      candidates.sort((a, b) => a.dist - b.dist || a.row - b.row || a.col - b.col);
      const valid = candidates.find(({ col, row }) => (
        canDisplaceIconsForWidget({ col, row, colSpan, rowSpan }, widgetId, metrics)
      ));
      if (valid) return { col: valid.col, row: valid.row };
    }

    return null;
  }

  _resizeWidget(id, nextSize) {
    const widgets = _clone(this._getWidgets());
    const target = widgets.find((w) => w.id === id);
    if (!target || target.size === nextSize) return;

    const metrics = this._getMetrics();
    const { colSpan, rowSpan } = getWidgetSpan(nextSize, metrics);
    const prev = this._resolvedRects.get(id) || this._resolveTargetCellForWidget(target, colSpan, rowSpan, metrics);

    const best = this._findBestDropCell(prev.col, prev.row, colSpan, rowSpan, id, metrics);
    if (!best) return; // Not enough free space on the grid for the larger size without overlapping

    const px = cellRectToPixels(best.col, best.row, colSpan, rowSpan, metrics);
    target.size = nextSize;
    target.col = best.col;
    target.row = best.row;
    target.x = px.x;
    target.y = px.y;
    this._saveWidgets(widgets);
  }

  _removeWidget(id) {
    widgetEngine.clearWidgetState(id);
    const widgets = this._getWidgets().filter((w) => w.id !== id);
    this._saveWidgets(widgets);
  }

  // ── Rendering & Positioning ─────────────────────────────────────────────

}

export function attachPlacementAndEdit(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(TargetClass.prototype, key, Object.getOwnPropertyDescriptor(_Mixin.prototype, key));
  }
}
