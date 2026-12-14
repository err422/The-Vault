/**
 * ============================================================================
 *  TouchWidgets.js — Customizable 10-Widget Grid & iOS Jiggle Mode (Phone/iPad)
 * ============================================================================
 *  Brings all 10 VaultOS widgets to Phone OS (2-col grid) and iPadOS (4-col
 *  grid) with S / M / L spans, separate layouts per device (`phoneWidgets` /
 *  `tabletWidgets`), shared cloud-synced `desktopWidgetData`, long-press
 *  jiggle edit mode + quick Edit button, drag/button reordering, and the
 *  unified movable iOS-style slide-up Widget Gallery Sheet.
 * ============================================================================
 */

import Store from '../core/Store.js';
import deviceModeManager from '../core/DeviceModeManager.js';
import windowManager from '../core/WindowManager.js';
import settingsManager, {
  DEFAULT_PHONE_WIDGETS,
  DEFAULT_TABLET_WIDGETS
} from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import { createUiIconEl } from './IconRegistry.js';
import widgetEngine, { WIDGET_SIZE_DIMS } from './WidgetEngine.js';
import widgetGallerySheet from './widgetGalleryLoader.js';
import { isHolidaySeason } from '../core/HolidayManager.js';

const LONG_PRESS_MS = 480;
const LONG_PRESS_MOVE_PX = 9;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function _clone(obj) {
  try { return JSON.parse(JSON.stringify(obj)); } catch { return obj; }
}

export class TouchWidgetDeck {
  constructor(mountEl, options = {}) {
    this._mount = mountEl;
    this._scrollContainer = options.scrollContainer || null;
    this._editMode = false;
    this._widgetNodes = new Map(); // id -> { item, card, body, type, size }
    this._barEl = null;
    this._gridEl = null;
    this._unsubs = [];
    this._longPressTimer = 0;

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._init();
  }

  _init() {
    widgetEngine.ensureStarted();
    this._mount.replaceChildren();
    this._mount.classList.add('vtw-deck-root');

    this._barEl = el('div', 'vtw-deck-bar');
    this._gridEl = el('div', 'vtw-widgets-grid');
    this._mount.append(this._barEl, this._gridEl);

    this._renderAll();
    this._bindHomeSurfaceGestures();

    this._unsubs.push(Store.on('settings:changed', ({ key }) => {
      if (key === 'phoneWidgets' || key === 'tabletWidgets' || key === null) {
        this._renderAll();
        if (this._editMode && widgetGallerySheet.isOpen()) {
          widgetGallerySheet.refreshCounts();
        }
      }
    }));

    this._unsubs.push(Store.on('shell:modeChanged', ({ mode }) => {
      if (mode === 'desktop') {
        this.exitEditMode();
        widgetEngine.setSystemMonitorNeeded('touch', false);
        return;
      }
      this.exitEditMode();
      this._renderAll();
    }));

    this._unsubs.push(Store.on('desktop:editWidgets', () => {
      if (!deviceModeManager.isTouchShell()) return;
      windowManager.goHome?.();
      this.openGallery();
    }));

    this._unsubs.push(Store.on('touch:layoutChanged', ({ homeActive }) => {
      if (!homeActive && this._editMode) {
        this.exitEditMode();
      }
      this._syncSystemDemand();
    }));

    this._unsubs.push(widgetEngine.subscribe((types) => {
      if (!deviceModeManager.isTouchShell() || document.hidden) return;
      for (const type of types) {
        this._refreshByType(type);
      }
    }));

    window.addEventListener('keydown', this._onKeyDown);
  }

  _getMode() {
    return deviceModeManager.getMode() === 'tablet' ? 'tablet' : 'phone';
  }

  _getStorageKey() {
    return this._getMode() === 'tablet' ? 'tabletWidgets' : 'phoneWidgets';
  }

  _getDefaults() {
    return this._getMode() === 'tablet' ? DEFAULT_TABLET_WIDGETS : DEFAULT_PHONE_WIDGETS;
  }

  _getWidgets() {
    const list = settingsManager.get(this._getStorageKey());
    const raw = Array.isArray(list) ? list : _clone(this._getDefaults());
    if (!isHolidaySeason()) {
      return raw.filter((w) => w?.type !== 'christmas-countdown');
    }
    return raw;
  }

  _saveWidgets(nextList) {
    settingsManager.set(this._getStorageKey(), nextList);
  }

  _getActiveCounts() {
    const counts = {};
    for (const w of this._getWidgets()) {
      counts[w.type] = (counts[w.type] || 0) + 1;
    }
    return counts;
  }

  isEditMode() {
    return this._editMode;
  }

  enterEditMode() {
    if (!deviceModeManager.isTouchShell() || this._editMode) return;
    this._editMode = true;
    this._mount.classList.add('is-editing');
    soundEngine.playClick();
    this._renderAll();
  }

  exitEditMode() {
    if (!this._editMode) return;
    this._editMode = false;
    this._mount.classList.remove('is-editing');
    if (widgetGallerySheet.isOpen()) {
      widgetGallerySheet.close();
    }
    this._renderAll();
  }

  openGallery() {
    if (!this._editMode) this.enterEditMode();
    widgetGallerySheet.open({
      mode: this._getMode(),
      onAdd: (type, size) => this._addWidget(type, size),
      getActiveCounts: () => this._getActiveCounts()
    });
  }

  _handleKeyDown(e) {
    if (e.key === 'Escape' && this._editMode) {
      if (widgetGallerySheet.isOpen()) return;
      e.preventDefault();
      this.exitEditMode();
    }
  }

  // ── Mutations ───────────────────────────────────────────────────────────

  _addWidget(type, size = 'sm') {
    const widgets = _clone(this._getWidgets());
    if (widgets.length >= 16) return;
    const prefix = this._getMode() === 'tablet' ? 'tw' : 'pw';
    const id = `${prefix}-${type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    widgets.push({ id, type, size, config: {} });
    this._saveWidgets(widgets);
  }

  _removeWidget(id) {
    widgetEngine.clearWidgetState(id);
    const next = this._getWidgets().filter((w) => w.id !== id);
    this._saveWidgets(next);
  }

  _resizeWidget(id, nextSize) {
    const widgets = _clone(this._getWidgets());
    const target = widgets.find((w) => w.id === id);
    if (!target || target.size === nextSize) return;
    target.size = nextSize;
    this._saveWidgets(widgets);
  }

  _moveWidget(id, delta) {
    const widgets = _clone(this._getWidgets());
    const idx = widgets.findIndex((w) => w.id === id);
    if (idx < 0) return;
    const nextIdx = Math.max(0, Math.min(widgets.length - 1, idx + delta));
    if (nextIdx === idx) return;
    const [moved] = widgets.splice(idx, 1);
    widgets.splice(nextIdx, 0, moved);
    this._saveWidgets(widgets);
  }

  _reorderWidgetToIndex(sourceId, targetId) {
    if (!sourceId || !targetId || sourceId === targetId) return;
    const widgets = _clone(this._getWidgets());
    const from = widgets.findIndex((w) => w.id === sourceId);
    const to = widgets.findIndex((w) => w.id === targetId);
    if (from < 0 || to < 0 || from === to) return;
    const [moved] = widgets.splice(from, 1);
    widgets.splice(to, 0, moved);
    soundEngine.playSnap();
    this._saveWidgets(widgets);
  }

  // ── Long-Press Jiggle Mode & Tap-Outside Exit ───────────────────────────

  _cancelLongPress() {
    if (this._longPressTimer) {
      clearTimeout(this._longPressTimer);
      this._longPressTimer = 0;
    }
  }

  _bindHomeSurfaceGestures() {
    const target = this._scrollContainer || this._mount;
    let startX = 0;
    let startY = 0;

    target.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;
      if (this._editMode) return;
      // Don't start long-press on interactive controls inside widgets or app icons
      if (e.target.closest('button, input, textarea, select, a, .vts-app-tile')) return;

      startX = e.clientX;
      startY = e.clientY;
      this._cancelLongPress();
      this._longPressTimer = window.setTimeout(() => {
        this._longPressTimer = 0;
        this.enterEditMode();
      }, LONG_PRESS_MS);
    });

    target.addEventListener('pointermove', (e) => {
      if (!this._longPressTimer) return;
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > LONG_PRESS_MOVE_PX) {
        this._cancelLongPress();
      }
    });

    const clear = () => this._cancelLongPress();
    target.addEventListener('pointerup', clear);
    target.addEventListener('pointercancel', clear);

    // Tap empty background space while editing to exit Jiggle Mode
    target.addEventListener('click', (e) => {
      if (!this._editMode) return;
      if (widgetGallerySheet.isOpen()) return;
      if (e.target.closest('.vtw-item, .vtw-deck-bar, .vwg-sheet, button')) return;
      soundEngine.playClick();
      this.exitEditMode();
    });
  }

  // ── Rendering ───────────────────────────────────────────────────────────

  _renderBar(widgetCount) {
    this._barEl.replaceChildren();

    if (this._editMode) {
      const addBtn = el('button', 'vtw-bar-btn vtw-bar-btn--add');
      addBtn.type = 'button';
      addBtn.append(createUiIconEl('plus', { size: 14 }), el('span', '', 'Add'));
      addBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openGallery();
      });

      const rightGroup = el('div', 'vtw-bar-right');

      const resetBtn = el('button', 'vtw-bar-btn', 'Reset');
      resetBtn.type = 'button';
      resetBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        this._saveWidgets(_clone(this._getDefaults()));
      });

      const doneBtn = el('button', 'vtw-bar-btn vtw-bar-btn--primary', 'Done');
      doneBtn.type = 'button';
      doneBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        this.exitEditMode();
      });

      rightGroup.append(resetBtn, doneBtn);
      this._barEl.append(addBtn, rightGroup);
      return;
    }

    const label = el('span', 'vtw-bar-label', widgetCount > 0 ? 'Widgets' : 'No widgets placed');

    const editBtn = el('button', 'vtw-bar-edit-trigger');
    editBtn.type = 'button';
    if (widgetCount === 0) {
      editBtn.append(createUiIconEl('plus', { size: 13 }), el('span', '', 'Add Widget'));
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openGallery();
      });
    } else {
      editBtn.append(createUiIconEl('edit', { size: 12 }), el('span', '', 'Edit'));
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.enterEditMode();
      });
    }

    this._barEl.append(label, editBtn);
  }

  _renderAll() {
    if (!this._gridEl || !this._barEl) return;
    this._widgetNodes.clear();
    this._gridEl.replaceChildren();

    const widgets = this._getWidgets();
    const surface = this._getMode();

    this._renderBar(widgets.length);

    if (widgets.length === 0) {
      if (this._editMode) {
        const empty = el('button', 'vtw-empty-add');
        empty.type = 'button';
        empty.append(createUiIconEl('plus', { size: 18 }), el('span', '', 'Tap to add widgets from the gallery'));
        empty.addEventListener('click', (e) => {
          e.stopPropagation();
          this.openGallery();
        });
        this._gridEl.appendChild(empty);
      }
      this._syncSystemDemand();
      return;
    }

    widgets.forEach((w, idx) => {
      const item = el('div', `vtw-item vtw-size--${w.size}${this._editMode ? (idx % 2 === 0 ? ' vtw-jiggle-a' : ' vtw-jiggle-b') : ''}`);
      item.dataset.widgetId = w.id;
      item.dataset.widgetType = w.type;

      const card = el('article', `vdw-card vdw-card--${w.size} vdw-type--${w.type} vtw-grid-card`);
      const body = el('div', 'vdw-card__body');
      card.appendChild(body);
      item.appendChild(card);

      if (this._editMode) {
        // iOS top-left circular minus remove badge with generous 44px touch hitbox
        const delHit = el('button', 'vtw-jiggle-del');
        delHit.type = 'button';
        delHit.setAttribute('aria-label', 'Remove widget');
        delHit.appendChild(el('span', 'vtw-jiggle-del-dot', '−'));
        delHit.addEventListener('pointerdown', (e) => e.stopPropagation());
        delHit.addEventListener('click', (e) => {
          e.stopPropagation();
          soundEngine.playClick();
          this._removeWidget(w.id);
        });
        item.appendChild(delHit);

        // Compact floating edit controls bar inside card bottom (S/M/L + reorder arrows)
        const controls = el('div', 'vtw-edit-controls');

        const seg = el('div', 'vtw-edit-seg');
        for (const sz of ['sm', 'md', 'lg']) {
          const b = el('button', `vtw-edit-seg-btn${w.size === sz ? ' is-active' : ''}`, WIDGET_SIZE_DIMS[sz].label);
          b.type = 'button';
          b.setAttribute('aria-label', `Resize to ${WIDGET_SIZE_DIMS[sz].name}`);
          b.addEventListener('pointerdown', (e) => e.stopPropagation());
          b.addEventListener('click', (e) => {
            e.stopPropagation();
            soundEngine.playClick();
            this._resizeWidget(w.id, sz);
          });
          seg.appendChild(b);
        }

        const moveGroup = el('div', 'vtw-edit-move');
        const prevBtn = el('button', 'vtw-edit-move-btn', '‹');
        prevBtn.type = 'button';
        prevBtn.disabled = idx === 0;
        prevBtn.setAttribute('aria-label', 'Move widget earlier');
        prevBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
        prevBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          soundEngine.playClick();
          this._moveWidget(w.id, -1);
        });

        const nextBtn = el('button', 'vtw-edit-move-btn', '›');
        nextBtn.type = 'button';
        nextBtn.disabled = idx === widgets.length - 1;
        nextBtn.setAttribute('aria-label', 'Move widget later');
        nextBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
        nextBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          soundEngine.playClick();
          this._moveWidget(w.id, 1);
        });

        moveGroup.append(prevBtn, nextBtn);
        controls.append(seg, moveGroup);
        item.appendChild(controls);

        this._bindEditDragReorder(item, w.id);
      }

      this._widgetNodes.set(w.id, { item, card, body, type: w.type, size: w.size });
      widgetEngine.renderWidget(w.id, w.type, w.size, body, { surface });
      this._gridEl.appendChild(item);
    });

    this._syncSystemDemand();
  }

  _bindEditDragReorder(item, widgetId) {
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let dragging = false;
    let overTargetId = null;

    item.addEventListener('pointerdown', (e) => {
      if (!this._editMode) return;
      if (e.button && e.button !== 0) return;
      if (e.target.closest('button, input')) return;

      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      dragging = false;
      overTargetId = null;
      try { item.setPointerCapture(pointerId); } catch {}
    });

    item.addEventListener('pointermove', (e) => {
      if (pointerId === null || e.pointerId !== pointerId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!dragging && Math.hypot(dx, dy) < 12) return;

      if (!dragging) {
        dragging = true;
        item.classList.add('is-reordering');
      }

      item.style.transform = `translate3d(${Math.round(dx)}px, ${Math.round(dy)}px, 0) scale(1.03)`;

      // Hit-test peer items under pointer
      item.style.pointerEvents = 'none';
      const under = document.elementFromPoint(e.clientX, e.clientY);
      item.style.pointerEvents = '';
      const peer = under?.closest?.('.vtw-item');
      const peerId = peer?.dataset?.widgetId || null;

      for (const entry of this._widgetNodes.values()) {
        entry.item.classList.toggle('is-drop-target', Boolean(peerId && peerId !== widgetId && entry.item.dataset.widgetId === peerId));
      }
      overTargetId = (peerId && peerId !== widgetId) ? peerId : null;
    });

    const finish = (e, cancelled) => {
      if (pointerId === null || e.pointerId !== pointerId) return;
      const pid = pointerId;
      pointerId = null;
      try {
        if (item.hasPointerCapture(pid)) item.releasePointerCapture(pid);
      } catch {}

      item.classList.remove('is-reordering');
      item.style.transform = '';
      for (const entry of this._widgetNodes.values()) {
        entry.item.classList.remove('is-drop-target');
      }

      if (!cancelled && dragging && overTargetId) {
        this._reorderWidgetToIndex(widgetId, overTargetId);
      }
      dragging = false;
      overTargetId = null;
    };

    item.addEventListener('pointerup', (e) => finish(e, false));
    item.addEventListener('pointercancel', (e) => finish(e, true));
  }

  _refreshByType(type) {
    const surface = this._getMode();
    for (const [id, entry] of this._widgetNodes.entries()) {
      if (entry.type !== type) continue;
      if (entry.body.contains(document.activeElement) && document.activeElement?.tagName === 'INPUT') {
        continue;
      }
      widgetEngine.renderWidget(id, entry.type, entry.size, entry.body, { surface });
    }
  }

  _syncSystemDemand() {
    let needs = false;
    if (deviceModeManager.isTouchShell() && !document.body.classList.contains('vault-touch-app-active')) {
      for (const entry of this._widgetNodes.values()) {
        if (entry.type === 'system') { needs = true; break; }
      }
    }
    widgetEngine.setSystemMonitorNeeded('touch', needs);
  }

  // Preserved public methods for compatibility with TouchShell
  updateClock() { this._refreshByType('clock'); }
  renderNowPlaying() { this._refreshByType('now-playing'); }
  renderFriends() { this._refreshByType('friends'); }
  renderStats() { this._refreshByType('stats'); }

  destroy() {
    this._cancelLongPress();
    window.removeEventListener('keydown', this._onKeyDown);
    for (const fn of this._unsubs) {
      try { fn(); } catch {}
    }
    this._unsubs = [];
    this._widgetNodes.clear();
    widgetEngine.setSystemMonitorNeeded('touch', false);
  }
}

export default TouchWidgetDeck;
