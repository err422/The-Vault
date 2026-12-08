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

import Store from '../core/Store.js';
import settingsManager, { DEFAULT_DESKTOP_WIDGETS } from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import windowManager from '../core/WindowManager.js';
import { createUiIconEl } from './IconRegistry.js';
import widgetEngine, { WIDGET_SIZE_DIMS, WIDGET_CATALOG } from './WidgetEngine.js';
import widgetGallerySheet from './WidgetGallerySheet.js';

export { WIDGET_SIZE_DIMS, WIDGET_CATALOG };

const SNAP_THRESHOLD = 10;
const GRID_STEP = 16;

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

function _getSafeBounds() {
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 800;
  const dockPos = settingsManager.get('dockPosition') || 'bottom';
  const autoHide = settingsManager.get('dockAutoHide') !== false;
  const topBarH = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--vault-menubar-height'), 10) || 32;
  const topPad = topBarH + 14;
  const bottomPad = (!autoHide && dockPos === 'bottom') ? 82 : 18;
  const leftPad = (!autoHide && dockPos === 'left') ? 82 : 16;
  const rightPad = (!autoHide && dockPos === 'right') ? 82 : 16;
  return {
    minX: leftPad,
    minY: topPad,
    maxX: Math.max(leftPad + 200, vw - rightPad),
    maxY: Math.max(topPad + 200, vh - bottomPad),
    vw,
    vh
  };
}

function _resolveCoords(widget, bounds) {
  const dim = WIDGET_SIZE_DIMS[widget.size] || WIDGET_SIZE_DIMS.sm;
  let rx = Number(widget.x);
  let ry = Number(widget.y);
  if (!Number.isFinite(rx)) rx = -dim.w - 24;
  if (!Number.isFinite(ry)) ry = bounds.minY;
  // Negative x is anchored from the right edge so presets fit any screen width
  if (rx < 0) rx = bounds.vw + rx;
  const x = Math.max(bounds.minX, Math.min(bounds.maxX - dim.w, Math.round(rx)));
  const y = Math.max(bounds.minY, Math.min(bounds.maxY - dim.h, Math.round(ry)));
  return { x, y, w: dim.w, h: dim.h };
}

class DesktopWidgetsController {
  constructor() {
    this._host = null;
    this._layer = null;
    this._snapLineX = null;
    this._snapLineY = null;
    this._editBar = null;
    this._editBarPos = null;
    this._editMode = false;
    this._widgetNodes = new Map(); // id -> { card, body, type, size }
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

    this._snapLineX = el('div', 'vdw-snap-line vdw-snap-line--x');
    this._snapLineY = el('div', 'vdw-snap-line vdw-snap-line--y');
    this._layer.append(this._snapLineX, this._snapLineY);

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
      } else if (key === 'dockPosition' || key === 'dockAutoHide' || key === 'topBarDensity' || key === 'topBarStyle') {
        this._repositionAll();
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
    }));

    window.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('keydown', this._onKeyDown);
  }

  _getWidgets() {
    const list = settingsManager.get('desktopWidgets');
    return Array.isArray(list) ? list : _clone(DEFAULT_DESKTOP_WIDGETS);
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
      el('span', 'vdw-edit-bar__hint', 'Drag widgets or move this bar')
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
    this._hideSnapLines();
    this._syncWindowDimming();
    Store.emit('desktop:editWidgetsChanged', { editing: false });
  }

  toggleEditMode() {
    if (this._editMode) this.closeEditMode();
    else this.openEditMode();
  }

  _handleKeyDown(e) {
    if (e.key === 'Escape' && this._editMode) {
      if (widgetGallerySheet.isOpen()) return; // Gallery handles Escape first
      e.preventDefault();
      this.closeEditMode();
    }
  }

  _handleResize() {
    this._repositionAll();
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

  // ── Smart Gallery-Aware Placement, Resize, Delete ───────────────────────

  _findOpenSpot(size) {
    const bounds = _getSafeBounds();
    const dim = WIDGET_SIZE_DIMS[size] || WIDGET_SIZE_DIMS.sm;
    const occupied = this._getWidgets().map((w) => _resolveCoords(w, bounds));

    // Avoid spawning underneath wherever the movable Widget Gallery currently sits
    const galleryRect = widgetGallerySheet.getBoundingRect();
    if (galleryRect) occupied.push(galleryRect);

    const overlaps = (cx, cy) => occupied.some((r) => !(
      cx + dim.w + 12 <= r.x ||
      cx >= r.x + r.w + 12 ||
      cy + dim.h + 12 <= r.y ||
      cy >= r.y + r.h + 12
    ));

    // Sweep columns right-to-left (keeps desktop icons on the left clear)
    for (let x = bounds.maxX - dim.w; x >= bounds.minX; x -= 196) {
      for (let y = bounds.minY; y + dim.h <= bounds.maxY; y += 196) {
        const clampedX = Math.max(bounds.minX, Math.round(x));
        const clampedY = Math.max(bounds.minY, Math.round(y));
        if (!overlaps(clampedX, clampedY)) {
          return { x: clampedX, y: clampedY };
        }
      }
    }

    // Fallback cascaded spot
    const offset = (occupied.length % 5) * 24;
    return {
      x: Math.max(bounds.minX, Math.min(bounds.maxX - dim.w, Math.round(bounds.vw * 0.5) + offset)),
      y: Math.max(bounds.minY, Math.min(bounds.maxY - dim.h, bounds.minY + 32 + offset))
    };
  }

  _addWidget(type, size = 'sm') {
    const widgets = _clone(this._getWidgets());
    if (widgets.length >= 16) return;
    const spot = this._findOpenSpot(size);
    const id = `w-${type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    widgets.push({ id, type, size, x: spot.x, y: spot.y, config: {} });
    this._saveWidgets(widgets);
  }

  _resizeWidget(id, nextSize) {
    const widgets = _clone(this._getWidgets());
    const target = widgets.find((w) => w.id === id);
    if (!target || target.size === nextSize) return;
    const bounds = _getSafeBounds();
    const prevRect = _resolveCoords(target, bounds);
    target.size = nextSize;
    const dim = WIDGET_SIZE_DIMS[nextSize] || WIDGET_SIZE_DIMS.sm;
    target.x = Math.max(bounds.minX, Math.min(bounds.maxX - dim.w, prevRect.x));
    target.y = Math.max(bounds.minY, Math.min(bounds.maxY - dim.h, prevRect.y));
    this._saveWidgets(widgets);
  }

  _removeWidget(id) {
    widgetEngine.clearWidgetState(id);
    const widgets = this._getWidgets().filter((w) => w.id !== id);
    this._saveWidgets(widgets);
  }

  // ── Rendering & Positioning ─────────────────────────────────────────────

  _renderAllWidgets() {
    if (!this._layer) return;
    for (const entry of this._widgetNodes.values()) {
      entry.card.remove();
    }
    this._widgetNodes.clear();

    const widgets = this._getWidgets();
    const bounds = _getSafeBounds();

    for (const w of widgets) {
      const card = this._buildWidgetCard(w, bounds);
      this._layer.appendChild(card);
    }

    this._syncSystemDemand();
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

  _repositionAll() {
    if (!this._layer) return;
    const widgets = this._getWidgets();
    const bounds = _getSafeBounds();
    for (const w of widgets) {
      const entry = this._widgetNodes.get(w.id);
      if (!entry) continue;
      const rect = _resolveCoords(w, bounds);
      entry.card.style.left = `${rect.x}px`;
      entry.card.style.top = `${rect.y}px`;
    }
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

  _buildWidgetCard(widget, bounds) {
    const rect = _resolveCoords(widget, bounds);
    const card = el('article', `vdw-card vdw-card--${widget.size} vdw-type--${widget.type}`);
    card.dataset.widgetId = widget.id;
    card.dataset.widgetType = widget.type;
    card.style.left = `${rect.x}px`;
    card.style.top = `${rect.y}px`;
    card.style.width = `${rect.w}px`;
    card.style.height = `${rect.h}px`;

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

  // ── Free Drag + Magnetic Alignment Snap Guides ──────────────────────────

  _showSnapLines(xPos, yPos) {
    if (this._snapLineX) {
      if (Number.isFinite(xPos)) {
        this._snapLineX.style.left = `${Math.round(xPos)}px`;
        this._snapLineX.classList.add('is-visible');
      } else {
        this._snapLineX.classList.remove('is-visible');
      }
    }
    if (this._snapLineY) {
      if (Number.isFinite(yPos)) {
        this._snapLineY.style.top = `${Math.round(yPos)}px`;
        this._snapLineY.classList.add('is-visible');
      } else {
        this._snapLineY.classList.remove('is-visible');
      }
    }
  }

  _hideSnapLines() {
    this._snapLineX?.classList.remove('is-visible');
    this._snapLineY?.classList.remove('is-visible');
  }

  _bindDrag(card, widgetId) {
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let origX = 0;
    let origY = 0;
    let dragging = false;
    let moved = false;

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

      const bounds = _getSafeBounds();
      const w = card.offsetWidth || 184;
      const h = card.offsetHeight || 184;
      let nx = origX + dx;
      let ny = origY + dy;

      let snapGuideX = null;
      let snapGuideY = null;
      const others = this._getWidgets()
        .filter((item) => item.id !== widgetId)
        .map((item) => _resolveCoords(item, bounds));

      const xTargets = [
        { pos: bounds.minX, guide: bounds.minX },
        { pos: bounds.maxX - w, guide: bounds.maxX }
      ];
      const yTargets = [
        { pos: bounds.minY, guide: bounds.minY },
        { pos: bounds.maxY - h, guide: bounds.maxY }
      ];

      for (const o of others) {
        xTargets.push(
          { pos: o.x, guide: o.x },
          { pos: o.x + o.w - w, guide: o.x + o.w },
          { pos: o.x + o.w + 16, guide: o.x + o.w + 8 },
          { pos: o.x - w - 16, guide: o.x - 8 }
        );
        yTargets.push(
          { pos: o.y, guide: o.y },
          { pos: o.y + o.h - h, guide: o.y + o.h },
          { pos: o.y + o.h + 16, guide: o.y + o.h + 8 },
          { pos: o.y - h - 16, guide: o.y - 8 }
        );
      }

      let bestDx = SNAP_THRESHOLD + 1;
      for (const t of xTargets) {
        const dist = Math.abs(nx - t.pos);
        if (dist < bestDx) {
          bestDx = dist;
          nx = t.pos;
          snapGuideX = t.guide;
        }
      }

      let bestDy = SNAP_THRESHOLD + 1;
      for (const t of yTargets) {
        const dist = Math.abs(ny - t.pos);
        if (dist < bestDy) {
          bestDy = dist;
          ny = t.pos;
          snapGuideY = t.guide;
        }
      }

      if (snapGuideX === null) nx = Math.round(nx / GRID_STEP) * GRID_STEP;
      if (snapGuideY === null) ny = Math.round(ny / GRID_STEP) * GRID_STEP;

      nx = Math.max(bounds.minX, Math.min(bounds.maxX - w, Math.round(nx)));
      ny = Math.max(bounds.minY, Math.min(bounds.maxY - h, Math.round(ny)));

      card.style.left = `${nx}px`;
      card.style.top = `${ny}px`;
      this._showSnapLines(snapGuideX, snapGuideY);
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
      this._hideSnapLines();

      if (!moved || cancelled) return;
      const finalX = Math.round(parseFloat(card.style.left) || origX);
      const finalY = Math.round(parseFloat(card.style.top) || origY);

      const widgets = _clone(this._getWidgets());
      const target = widgets.find((w) => w.id === widgetId);
      if (target) {
        target.x = finalX;
        target.y = finalY;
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
    widgetEngine.setSystemMonitorNeeded('desktop', false);
    this._layer?.remove();
    this._editBar?.remove();
    document.body.classList.remove('vault-widgets-editing');
    this._layer = null;
    this._editBar = null;
    this._editBarPos = null;
    this._host = null;
    this._editMode = false;
  }
}

const desktopWidgets = new DesktopWidgetsController();
export default desktopWidgets;
