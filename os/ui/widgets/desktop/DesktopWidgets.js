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
import { isHolidaySeason } from '../../../core/HolidayManager.js';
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

import { attachPlacementAndEdit } from './placementAndEdit.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function _isDesktopShell() {
  const mode = document.documentElement.dataset.shellMode;
  return mode !== 'phone' && mode !== 'tablet';
}

function _clone(obj) {
  try { return JSON.parse(JSON.stringify(obj)); } catch { return obj; }
}

class DesktopWidgetsController {
  constructor() {
    this._host = null;
    this._layer = null;
    this._dropPreview = null;
    this._editBar = null;
    this._editBarPos = null;
    this._editMode = false;
    this._widgetNodes = new Map(); // id -> { card, body, type, size }
    this._resolvedRects = new Map(); // id -> { col, row, colSpan, rowSpan, x, y, w, h }
    this._unsubs = [];
    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onResize = this._handleResize.bind(this);
  }

  init(desktopRoot) {
    if (!desktopRoot) return;
    if (this._layer && this._layer.isConnected && this._host === desktopRoot) return;

    this.destroy();
    this._host = desktopRoot;
    widgetEngine.ensureStarted();

    this._layer = el('div', 'vault-desktop-widgets');
    this._layer.setAttribute('aria-label', 'Desktop Widgets');

    this._dropPreview = el('div', 'vdw-drop-preview');
    this._layer.appendChild(this._dropPreview);

    desktopRoot.appendChild(this._layer);

    this._buildEditChrome();
    this._renderAllWidgets();
    this._syncWindowDimming();

    this._unsubs.push(Store.on('desktop:editWidgets', () => this.openEditMode()));
    this._unsubs.push(Store.on('desktop:toggleEditWidgets', () => this.toggleEditMode()));

    this._unsubs.push(Store.on('settings:changed', ({ key }) => {
      if (key === 'desktopWidgets' || key === null) {
        this._renderAllWidgets();
        if (this._editMode && widgetGallerySheet.isOpen()) {
          widgetGallerySheet.refreshCounts();
        }
      } else if (
        key === 'desktopIconSize' ||
        key === 'dockPosition' ||
        key === 'dockAutoHide' ||
        key === 'topBarDensity' ||
        key === 'topBarStyle'
      ) {
        this.syncToGrid();
      }
    }));

    this._unsubs.push(Store.on('holiday:changed', () => {
      this._renderAllWidgets();
      if (this._editMode && widgetGallerySheet.isOpen()) {
        widgetGallerySheet.refreshCounts();
      }
    }));

    this._unsubs.push(widgetEngine.subscribe((types) => {
      if (!_isDesktopShell() || document.hidden) return;
      for (const type of types) {
        this._refreshWidgetsByType(type);
      }
    }));

    const onWinChange = () => this._syncWindowDimming();
    this._unsubs.push(Store.on('window:created', onWinChange));
    this._unsubs.push(Store.on('window:closed', onWinChange));
    this._unsubs.push(Store.on('window:stateChanged', onWinChange));
    this._unsubs.push(Store.on('window:focused', onWinChange));

    this._unsubs.push(Store.on('shell:modeChanged', () => {
      if (!_isDesktopShell() && this._editMode) this.closeEditMode();
      this._syncSystemDemand();
      if (_isDesktopShell()) {
        this.syncToGrid();
      }
    }));

    window.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('keydown', this._onKeyDown);
  }

  _getWidgets() {
    const list = settingsManager.get('desktopWidgets');
    const raw = Array.isArray(list) ? list : _clone(DEFAULT_DESKTOP_WIDGETS);
    if (!isHolidaySeason()) {
      return raw.filter((w) => w?.type !== 'christmas-countdown');
    }
    return raw;
  }

  _saveWidgets(nextList) {
    settingsManager.set('desktopWidgets', nextList);
  }

  _getActiveCounts() {
    const counts = {};
    for (const w of this._getWidgets()) {
      counts[w.type] = (counts[w.type] || 0) + 1;
    }
    return counts;
  }

  _applyCardRect(card, rect) {
    card.style.display = '';
    card.style.left = `${rect.x}px`;
    card.style.top = `${rect.y}px`;
    card.style.width = `${rect.w}px`;
    card.style.height = `${rect.h}px`;
    card.classList.toggle('vdw-card--compact', rect.w < 170);
  }

  _renderAllWidgets() {
    if (!this._layer) return;
    for (const entry of this._widgetNodes.values()) {
      entry.card.remove();
    }
    this._widgetNodes.clear();

    const widgets = this._getWidgets();
    const metrics = this._getMetrics();
    const { placed, resolved } = this._resolveAllPlacements(widgets, metrics);
    this._resolvedRects = resolved;
    setWidgetRects(placed);

    for (const w of widgets) {
      const rect = resolved.get(w.id);
      if (!rect) continue;
      const card = this._buildWidgetCard(w, rect);
      this._layer.appendChild(card);
    }

    this._syncSystemDemand();
    Store.emit('desktop:gridChanged', { source: 'widgets' });
  }

  syncToGrid({ emit = true } = {}) {
    if (!this._layer) return;
    const widgets = this._getWidgets();
    const metrics = this._getMetrics();
    const { placed, resolved } = this._resolveAllPlacements(widgets, metrics);
    this._resolvedRects = resolved;
    setWidgetRects(placed);

    for (const w of widgets) {
      const entry = this._widgetNodes.get(w.id);
      const rect = resolved.get(w.id);
      if (!entry) {
        if (rect) {
          const card = this._buildWidgetCard(w, rect);
          this._layer.appendChild(card);
        }
        continue;
      }
      if (!rect) {
        entry.card.style.display = 'none';
        continue;
      }
      this._applyCardRect(entry.card, rect);
    }

    if (emit) {
      Store.emit('desktop:gridChanged', { source: 'widgets' });
    }
  }

  _syncSystemDemand() {
    let hasSystem = false;
    if (_isDesktopShell()) {
      for (const entry of this._widgetNodes.values()) {
        if (entry.type === 'system') { hasSystem = true; break; }
      }
    }
    widgetEngine.setSystemMonitorNeeded('desktop', hasSystem);
  }

  _refreshWidgetsByType(type) {
    for (const [id, entry] of this._widgetNodes.entries()) {
      if (entry.type !== type) continue;
      if (entry.body.contains(document.activeElement) && document.activeElement?.tagName === 'INPUT') {
        continue;
      }
      widgetEngine.renderWidget(id, entry.type, entry.size, entry.body, { surface: 'desktop' });
    }
  }

  _buildWidgetCard(widget, rect) {
    const card = el('article', `vdw-card vdw-card--${widget.size} vdw-type--${widget.type}`);
    card.dataset.widgetId = widget.id;
    card.dataset.widgetType = widget.type;
    this._applyCardRect(card, rect);

    card.addEventListener('pointerdown', (e) => e.stopPropagation());

    const editToolbar = el('div', 'vdw-edit-toolbar');
    const dragPill = el('span', 'vdw-edit-drag-hint', 'Drag');

    const seg = el('div', 'vdw-size-seg');
    for (const sz of ['sm', 'md', 'lg']) {
      const btn = el('button', `vdw-size-seg__btn${widget.size === sz ? ' is-active' : ''}`, WIDGET_SIZE_DIMS[sz].label);
      btn.type = 'button';
      btn.title = `Resize to ${sz.toUpperCase()}`;
      btn.addEventListener('pointerdown', (e) => e.stopPropagation());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        this._resizeWidget(widget.id, sz);
      });
      seg.appendChild(btn);
    }

    const delBtn = el('button', 'vdw-edit-del');
    delBtn.type = 'button';
    delBtn.setAttribute('aria-label', 'Remove widget');
    delBtn.appendChild(createUiIconEl('close', { size: 12 }));
    delBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      soundEngine.playClick();
      this._removeWidget(widget.id);
    });

    editToolbar.append(dragPill, seg, delBtn);

    const body = el('div', 'vdw-card__body');
    card.append(editToolbar, body);

    this._widgetNodes.set(widget.id, { card, body, type: widget.type, size: widget.size });
    widgetEngine.renderWidget(widget.id, widget.type, widget.size, body, { surface: 'desktop' });
    this._bindDrag(card, widget.id);

    return card;
  }

  // ── Shared Grid Drag + Drop Preview ─────────────────────────────────────

  _showDropPreview(rect) {
    if (!this._dropPreview || !rect) return;
    this._dropPreview.style.left = `${rect.x}px`;
    this._dropPreview.style.top = `${rect.y}px`;
    this._dropPreview.style.width = `${rect.w}px`;
    this._dropPreview.style.height = `${rect.h}px`;
    this._dropPreview.classList.add('is-visible');
  }

  _hideDropPreview() {
    this._dropPreview?.classList.remove('is-visible');
  }

  _bindDrag(card, widgetId) {
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let origX = 0;
    let origY = 0;
    let dragging = false;
    let moved = false;
    let pendingTarget = null;

    card.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;
      const inInteractive = Boolean(e.target.closest('button, input, textarea, select, a, label'));
      if (inInteractive) return;
      const inHeader = Boolean(e.target.closest('.vdw-edit-toolbar, .vdw-head'));
      if (!this._editMode && !inHeader) return;

      e.stopPropagation();
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      origX = parseFloat(card.style.left) || 0;
      origY = parseFloat(card.style.top) || 0;
      dragging = true;
      moved = false;
      pendingTarget = null;
      try { card.setPointerCapture(pointerId); } catch {}
    });

    card.addEventListener('pointermove', (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 5) return;

      if (!moved) {
        moved = true;
        card.classList.add('is-dragging');
      }

      const metrics = this._getMetrics();
      const current = this._resolvedRects.get(widgetId);
      const entry = this._widgetNodes.get(widgetId);
      const span = current
        ? { colSpan: current.colSpan, rowSpan: current.rowSpan }
        : getWidgetSpan(entry?.size || 'sm', metrics);

      const w = card.offsetWidth || cellRectToPixels(0, 0, span.colSpan, span.rowSpan, metrics).w;
      const h = card.offsetHeight || cellRectToPixels(0, 0, span.colSpan, span.rowSpan, metrics).h;
      const nx = Math.max(0, Math.min(Math.max(0, metrics.width - w), Math.round(origX + dx)));
      const ny = Math.max(0, Math.min(Math.max(0, metrics.height - h), Math.round(origY + dy)));

      card.style.left = `${nx}px`;
      card.style.top = `${ny}px`;

      const desired = pixelsToCell(nx, ny, span.colSpan, span.rowSpan, metrics);
      const best = this._findBestDropCell(desired.col, desired.row, span.colSpan, span.rowSpan, widgetId, metrics)
        || (current ? { col: current.col, row: current.row } : null);

      pendingTarget = best ? { ...best, colSpan: span.colSpan, rowSpan: span.rowSpan } : null;
      if (pendingTarget) {
        this._showDropPreview(cellRectToPixels(pendingTarget.col, pendingTarget.row, pendingTarget.colSpan, pendingTarget.rowSpan, metrics));
      } else {
        this._hideDropPreview();
      }
    });

    const finishDrag = (e, cancelled) => {
      if (!dragging || e.pointerId !== pointerId) return;
      dragging = false;
      const pid = pointerId;
      pointerId = null;
      try {
        if (card.hasPointerCapture(pid)) card.releasePointerCapture(pid);
      } catch {}
      card.classList.remove('is-dragging');
      this._hideDropPreview();

      const current = this._resolvedRects.get(widgetId);
      if (!moved || cancelled || !pendingTarget) {
        if (current) this._applyCardRect(card, current);
        return;
      }

      const metrics = this._getMetrics();
      const px = cellRectToPixels(pendingTarget.col, pendingTarget.row, pendingTarget.colSpan, pendingTarget.rowSpan, metrics);
      this._applyCardRect(card, px);

      const widgets = _clone(this._getWidgets());
      const target = widgets.find((w) => w.id === widgetId);
      if (target) {
        target.col = pendingTarget.col;
        target.row = pendingTarget.row;
        target.x = px.x;
        target.y = px.y;
        soundEngine.playSnap();
        this._saveWidgets(widgets);
      }
    };

    card.addEventListener('pointerup', (e) => finishDrag(e, false));
    card.addEventListener('pointercancel', (e) => finishDrag(e, true));
  }

  destroy() {
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    for (const unsub of this._unsubs) {
      try { unsub(); } catch {}
    }
    this._unsubs = [];
    this._widgetNodes.clear();
    this._resolvedRects.clear();
    setWidgetRects(null);
    widgetEngine.setSystemMonitorNeeded('desktop', false);
    this._layer?.remove();
    this._editBar?.remove();
    document.body.classList.remove('vault-widgets-editing');
    this._layer = null;
    this._dropPreview = null;
    this._editBar = null;
    this._editBarPos = null;
    this._host = null;
    this._editMode = false;
  }
}

attachPlacementAndEdit(DesktopWidgetsController);


const desktopWidgets = new DesktopWidgetsController();
export default desktopWidgets;

