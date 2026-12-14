/**
 * ============================================================================
 *  WidgetGallerySheet.js — Unified Movable iOS-Style Slide-Up Widget Gallery
 * ============================================================================
 *  Replaces the screen-blocking side panel on Desktop and powers widget adding
 *  across Phone OS, iPadOS, and Desktop:
 *   - Browse View: Search, category filter, featured live strip, all 10 widgets
 *   - Live Preview Stage: Real live-rendered preview + S / M / L size switcher
 *     with swipe support, arrows, and page dots
 *   - Movable & Modeless on Desktop & iPad: Drag by the top handle or header
 *     anywhere on screen so it never blocks a spot where you want to place a
 *     widget; exposes live bounding rect for smart Desktop placement.
 *   - Phone Bottom Sheet: Rounded-top frosted sheet with backdrop & swipe-down
 *     dismissal.
 * ============================================================================
 */

import soundEngine from '../core/SoundEngine.js';
import { createUiIconEl } from './IconRegistry.js';
import widgetEngine, { WIDGET_CATALOG, WIDGET_SIZE_DIMS } from './WidgetEngine.js';
import { isHolidaySeason } from '../core/HolidayManager.js';

const SIZES = ['sm', 'md', 'lg'];
const CATEGORIES = ['All', 'Live & Social', 'Study & Productivity'];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

class WidgetGallerySheet {
  constructor() {
    this._mounted = false;
    this._isOpen = false;
    this._mode = 'desktop'; // 'desktop' | 'tablet' | 'phone'
    this._onAdd = null;
    this._onClose = null;
    this._getActiveCounts = null;

    this._searchQuery = '';
    this._activeCategory = 'All';
    this._selectedType = null; // null => browse stage, string => detail live preview stage
    this._selectedSize = 'sm';

    // Custom dragged position (desktop / tablet floating mode)
    this._customPos = null; // { left, top }
    this._isDragging = false;

    this._backdrop = null;
    this._sheet = null;
    this._grabWrap = null;
    this._header = null;
    this._body = null;
    this._footer = null;
    this._previewCardBody = null;
    this._featuredBodies = [];
    this._unsubEngine = null;
    this._addFlashTimer = 0;

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onResize = this._clampToViewport.bind(this);
  }

  _ensureMounted() {
    if (this._mounted && this._sheet?.isConnected) return;
    this._mounted = true;

    this._backdrop = el('div', 'vwg-backdrop');
    this._backdrop.addEventListener('click', () => this.close());

    this._sheet = el('section', 'vwg-sheet');
    this._sheet.setAttribute('role', 'dialog');
    this._sheet.setAttribute('aria-label', 'Widget Gallery');
    this._sheet.setAttribute('aria-modal', 'false');

    // Top grab bar (swipe down on phone, drag-to-move on desktop & iPad)
    this._grabWrap = el('div', 'vwg-grab-wrap');
    this._grabWrap.title = 'Drag to move menu';
    this._grabWrap.appendChild(el('span', 'vwg-grab-handle'));

    this._header = el('header', 'vwg-header');
    this._body = el('div', 'vwg-body');
    this._footer = el('footer', 'vwg-footer');

    this._sheet.append(this._grabWrap, this._header, this._body, this._footer);
    document.body.append(this._backdrop, this._sheet);

    this._bindSheetDrag(this._grabWrap);
    this._bindSheetDrag(this._header);

    this._unsubEngine = widgetEngine.subscribe((types) => {
      if (!this._isOpen) return;
      if (this._selectedType && this._previewCardBody && types.includes(this._selectedType)) {
        widgetEngine.renderWidget(`preview-${this._selectedType}`, this._selectedType, this._selectedSize, this._previewCardBody, {
          preview: true,
          surface: this._mode
        });
      }
      if (!this._selectedType && this._featuredBodies.length > 0) {
        for (const item of this._featuredBodies) {
          if (types.includes(item.type)) {
            widgetEngine.renderWidget(`feat-${item.type}`, item.type, item.size, item.body, {
              preview: true,
              surface: this._mode
            });
          }
        }
      }
    });
  }

  isOpen() {
    return this._isOpen;
  }

  /**
   * Returns live screen bounding box of the open sheet (used by Desktop smart placement).
   */
  getBoundingRect() {
    if (!this._isOpen || !this._sheet) return null;
    const r = this._sheet.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  }

  open({ mode = 'desktop', onAdd = null, onClose = null, getActiveCounts = null, resetPosition = false } = {}) {
    this._ensureMounted();
    const prevMode = this._mode;
    this._mode = mode;
    this._onAdd = onAdd;
    this._onClose = onClose;
    this._getActiveCounts = getActiveCounts;
    this._selectedType = null;
    this._searchQuery = '';
    this._activeCategory = 'All';

    if (resetPosition || prevMode !== mode || mode === 'phone') {
      this._customPos = null;
    }

    this._sheet.dataset.galleryMode = mode;
    this._backdrop.dataset.galleryMode = mode;
    this._sheet.setAttribute('aria-modal', mode === 'phone' ? 'true' : 'false');

    this._applyPositionStyle();
    this._render();

    this._isOpen = true;
    widgetEngine.setSystemMonitorNeeded('gallery', true);

    requestAnimationFrame(() => {
      this._backdrop?.classList.add('is-open');
      this._sheet?.classList.add('is-open');
      this._clampToViewport();
    });

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('resize', this._onResize, { passive: true });
    soundEngine.playClick();
  }

  close() {
    if (!this._isOpen) return;
    this._isOpen = false;
    this._selectedType = null;
    this._previewCardBody = null;
    this._featuredBodies = [];
    if (this._addFlashTimer) {
      clearTimeout(this._addFlashTimer);
      this._addFlashTimer = 0;
    }

    widgetEngine.setSystemMonitorNeeded('gallery', false);
    this._backdrop?.classList.remove('is-open');
    this._sheet?.classList.remove('is-open');
    this._sheet?.classList.remove('is-dragging');
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('resize', this._onResize);

    if (typeof this._onClose === 'function') {
      try { this._onClose(); } catch {}
    }
  }

  refreshCounts() {
    if (!this._isOpen || this._selectedType) return;
    this._render();
  }

  _handleKeyDown(e) {
    if (!this._isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (this._selectedType) {
        soundEngine.playClick();
        this._selectedType = null;
        this._render();
      } else {
        this.close();
      }
    } else if (this._selectedType && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      if (document.activeElement?.tagName === 'INPUT') return;
      e.preventDefault();
      const idx = SIZES.indexOf(this._selectedSize);
      const nextIdx = e.key === 'ArrowRight'
        ? (idx + 1) % SIZES.length
        : (idx - 1 + SIZES.length) % SIZES.length;
      this._setPreviewSize(SIZES[nextIdx]);
    }
  }

  _applyPositionStyle() {
    if (!this._sheet) return;
    if (this._mode === 'phone' || !this._customPos) {
      this._sheet.classList.remove('is-moved');
      this._sheet.style.left = '';
      this._sheet.style.top = '';
      this._sheet.style.bottom = '';
    } else {
      this._sheet.classList.add('is-moved');
      this._sheet.style.left = `${this._customPos.left}px`;
      this._sheet.style.top = `${this._customPos.top}px`;
      this._sheet.style.bottom = 'auto';
    }
  }

  _clampToViewport() {
    if (!this._isOpen || !this._sheet || this._mode === 'phone' || !this._customPos) return;
    const rect = this._sheet.getBoundingClientRect();
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const pad = 10;
    const minTop = this._mode === 'desktop' ? 40 : 36;
    const left = Math.max(pad, Math.min(vw - rect.width - pad, this._customPos.left));
    const top = Math.max(minTop, Math.min(vh - Math.min(rect.height, 140) - pad, this._customPos.top));
    this._customPos = { left: Math.round(left), top: Math.round(top) };
    this._sheet.style.left = `${this._customPos.left}px`;
    this._sheet.style.top = `${this._customPos.top}px`;
  }

  _bindSheetDrag(handleEl) {
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let origLeft = 0;
    let origTop = 0;
    let sheetW = 0;
    let sheetH = 0;
    let active = false;
    let dragged = false;

    handleEl.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;
      if (e.target.closest('button, input, a')) return;

      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      active = true;
      dragged = false;

      const r = this._sheet.getBoundingClientRect();
      origLeft = r.left;
      origTop = r.top;
      sheetW = r.width;
      sheetH = r.height;

      try { handleEl.setPointerCapture(pointerId); } catch {}
    });

    handleEl.addEventListener('pointermove', (e) => {
      if (!active || e.pointerId !== pointerId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (!dragged && Math.hypot(dx, dy) < 5) return;
      dragged = true;

      if (this._mode === 'phone') {
        // Vertical swipe-down to dismiss on Phone
        const clampedDy = Math.max(0, dy);
        this._sheet.classList.add('is-dragging');
        this._sheet.style.transform = `translate3d(0, ${clampedDy}px, 0)`;
        return;
      }

      // Free 2D dragging on Desktop & iPad
      this._isDragging = true;
      this._sheet.classList.add('is-dragging', 'is-moved');
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 800;
      const pad = 10;
      const minTop = this._mode === 'desktop' ? 40 : 36;
      const nextLeft = Math.max(pad, Math.min(vw - sheetW - pad, origLeft + dx));
      const nextTop = Math.max(minTop, Math.min(vh - Math.min(sheetH, 160) - pad, origTop + dy));

      this._customPos = { left: Math.round(nextLeft), top: Math.round(nextTop) };
      this._sheet.style.left = `${this._customPos.left}px`;
      this._sheet.style.top = `${this._customPos.top}px`;
      this._sheet.style.bottom = 'auto';
    });

    const endDrag = (e, cancelled) => {
      if (!active || e.pointerId !== pointerId) return;
      active = false;
      const pid = pointerId;
      pointerId = null;
      try {
        if (handleEl.hasPointerCapture(pid)) handleEl.releasePointerCapture(pid);
      } catch {}

      this._isDragging = false;
      this._sheet.classList.remove('is-dragging');

      if (this._mode === 'phone') {
        const dy = e.clientY - startY;
        this._sheet.style.transform = '';
        if (!cancelled && dragged && dy > 95) {
          this.close();
        }
      }
    };

    handleEl.addEventListener('pointerup', (e) => endDrag(e, false));
    handleEl.addEventListener('pointercancel', (e) => endDrag(e, true));
  }

  _setPreviewSize(sz) {
    if (!SIZES.includes(sz)) return;
    this._selectedSize = sz;
    soundEngine.playClick();
    this._renderDetailStage();
  }

  _selectWidget(type) {
    const spec = WIDGET_CATALOG.find((w) => w.type === type);
    if (!spec) return;
    soundEngine.playClick();
    this._selectedType = type;
    this._selectedSize = spec.defaultSize || 'sm';
    this._render();
  }

  _confirmAdd() {
    if (!this._selectedType || typeof this._onAdd !== 'function') return;
    soundEngine.playSnap();
    this._onAdd(this._selectedType, this._selectedSize);

    if (this._mode === 'phone') {
      this.close();
      return;
    }

    // On Desktop & iPad (movable modeless sheet), flash confirmation so user can keep adding or drag immediately
    const addBtn = this._footer?.querySelector('.vwg-add-cta');
    if (addBtn) {
      const origLabel = addBtn.textContent;
      addBtn.textContent = 'Added to Screen';
      addBtn.classList.add('is-confirmed');
      if (this._addFlashTimer) clearTimeout(this._addFlashTimer);
      this._addFlashTimer = window.setTimeout(() => {
        if (addBtn.isConnected) {
          addBtn.textContent = origLabel;
          addBtn.classList.remove('is-confirmed');
        }
      }, 900);
    }
  }

  _render() {
    if (this._selectedType) {
      this._renderDetailStage();
    } else {
      this._renderBrowseStage();
    }
  }

  // ── Stage 1: Browse Catalog ─────────────────────────────────────────────

  _renderBrowseStage() {
    this._previewCardBody = null;
    this._featuredBodies = [];
    this._header.replaceChildren();
    this._body.replaceChildren();
    this._footer.replaceChildren();
    this._footer.style.display = 'none';

    const titleWrap = el('div', 'vwg-header-title-wrap');
    const title = el('h3', 'vwg-title', 'Widgets');
    const subText = this._mode === 'phone'
      ? 'Choose a widget to preview sizes'
      : 'Drag this menu anywhere · Tap a widget to preview S, M, or L';
    titleWrap.append(title, el('p', 'vwg-subtitle', subText));

    const closeBtn = el('button', 'vwg-close-btn');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close Widget Gallery');
    closeBtn.appendChild(createUiIconEl('close', { size: 15 }));
    closeBtn.addEventListener('click', () => {
      soundEngine.playClick();
      this.close();
    });

    this._header.append(titleWrap, closeBtn);

    // Search + Category Filter bar
    const controls = el('div', 'vwg-controls');
    const searchWrap = el('div', 'vwg-search-wrap');
    searchWrap.appendChild(createUiIconEl('search', { size: 14 }));
    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'vwg-search-input';
    searchInput.placeholder = 'Search widgets...';
    searchInput.value = this._searchQuery;
    searchInput.setAttribute('aria-label', 'Search widgets');
    searchInput.addEventListener('input', () => {
      this._searchQuery = searchInput.value;
      this._renderCatalogList(listHost);
    });
    searchWrap.appendChild(searchInput);

    const seg = el('div', 'vwg-seg');
    seg.setAttribute('role', 'tablist');
    for (const cat of CATEGORIES) {
      const btn = el('button', `vwg-seg-btn${this._activeCategory === cat ? ' is-active' : ''}`, cat);
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(this._activeCategory === cat));
      btn.addEventListener('click', () => {
        soundEngine.playClick();
        this._activeCategory = cat;
        for (const b of seg.querySelectorAll('.vwg-seg-btn')) {
          const isAct = b.textContent === cat;
          b.classList.toggle('is-active', isAct);
          b.setAttribute('aria-selected', String(isAct));
        }
        this._renderCatalogList(listHost);
      });
      seg.appendChild(btn);
    }

    controls.append(searchWrap, seg);

    const listHost = el('div', 'vwg-list-host');
    this._body.append(controls, listHost);
    this._renderCatalogList(listHost);
  }

  _renderCatalogList(host) {
    host.replaceChildren();
    this._featuredBodies = [];
    const counts = typeof this._getActiveCounts === 'function' ? (this._getActiveCounts() || {}) : {};
    const q = this._searchQuery.trim().toLowerCase();

    // Featured live preview strip when viewing All with no search query
    if (!q && this._activeCategory === 'All') {
      const featSection = el('div', 'vwg-featured-wrap');
      featSection.appendChild(el('div', 'vwg-section-label', 'Live Previews'));

      const featGrid = el('div', 'vwg-featured-grid');
      const featuredSpecs = isHolidaySeason()
        ? [
            { type: 'christmas-countdown', size: 'sm' },
            { type: 'clock', size: 'sm' }
          ]
        : [
            { type: 'clock', size: 'sm' },
            { type: 'pomodoro', size: 'sm' }
          ];
      for (const f of featuredSpecs) {
        const spec = WIDGET_CATALOG.find((w) => w.type === f.type);
        if (!spec) continue;
        const tile = el('button', 'vwg-featured-tile');
        tile.type = 'button';
        tile.setAttribute('aria-label', `Preview ${spec.name}`);

        const miniCard = el('div', `vdw-card vdw-card--sm vdw-type--${f.type} vwg-live-mini`);
        const miniBody = el('div', 'vdw-card__body');
        miniCard.appendChild(miniBody);
        widgetEngine.renderWidget(`feat-${f.type}`, f.type, 'sm', miniBody, {
          preview: true,
          surface: this._mode
        });
        this._featuredBodies.push({ type: f.type, size: 'sm', body: miniBody });

        tile.append(miniCard, el('span', 'vwg-featured-name', spec.name));
        tile.addEventListener('click', () => this._selectWidget(f.type));
        featGrid.appendChild(tile);
      }

      featSection.appendChild(featGrid);
      host.appendChild(featSection);
    }

    const filtered = WIDGET_CATALOG.filter((w) => {
      if (w.seasonal === 'december' && !isHolidaySeason()) return false;
      if (this._activeCategory !== 'All' && w.category !== this._activeCategory) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        w.desc.toLowerCase().includes(q) ||
        w.category.toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      host.appendChild(el('div', 'vwg-empty', 'No widgets match your search.'));
      return;
    }

    const catalogWrap = el('div', 'vwg-catalog-wrap');
    catalogWrap.appendChild(el('div', 'vwg-section-label', q ? 'Results' : 'All Widgets'));

    const grid = el('div', 'vwg-catalog-grid');
    for (const spec of filtered) {
      const activeCount = Number(counts[spec.type]) || 0;
      const row = el('button', 'vwg-catalog-row');
      row.type = 'button';

      const iconWrap = el('div', 'vwg-catalog-icon');
      iconWrap.appendChild(createUiIconEl(spec.icon, { size: 18 }));

      const meta = el('div', 'vwg-catalog-meta');
      const titleLine = el('div', 'vwg-catalog-name', spec.name);
      const subParts = [spec.category];
      if (activeCount > 0) subParts.push(`${activeCount} placed`);
      const subLine = el('div', 'vwg-catalog-sub', subParts.join(' · '));
      const descLine = el('div', 'vwg-catalog-desc', spec.desc);
      meta.append(titleLine, subLine, descLine);

      const chev = el('span', 'vwg-catalog-chev', '›');
      row.append(iconWrap, meta, chev);
      row.addEventListener('click', () => this._selectWidget(spec.type));
      grid.appendChild(row);
    }

    catalogWrap.appendChild(grid);
    host.appendChild(catalogWrap);
  }

  // ── Stage 2: Live Preview & S / M / L Size Picker ───────────────────────

  _renderDetailStage() {
    const spec = WIDGET_CATALOG.find((w) => w.type === this._selectedType);
    if (!spec) {
      this._selectedType = null;
      this._renderBrowseStage();
      return;
    }

    this._featuredBodies = [];
    this._header.replaceChildren();
    this._body.replaceChildren();
    this._footer.replaceChildren();
    this._footer.style.display = 'flex';

    const backBtn = el('button', 'vwg-back-btn');
    backBtn.type = 'button';
    backBtn.append(el('span', 'vwg-back-arrow', '‹'), el('span', '', 'Widgets'));
    backBtn.addEventListener('click', () => {
      soundEngine.playClick();
      this._selectedType = null;
      this._renderBrowseStage();
    });

    const headerCenter = el('div', 'vwg-detail-head-center');
    headerCenter.appendChild(el('h3', 'vwg-title', spec.name));

    const closeBtn = el('button', 'vwg-close-btn');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close Widget Gallery');
    closeBtn.appendChild(createUiIconEl('close', { size: 15 }));
    closeBtn.addEventListener('click', () => {
      soundEngine.playClick();
      this.close();
    });

    this._header.append(backBtn, headerCenter, closeBtn);

    const detailWrap = el('div', 'vwg-detail-wrap');
    detailWrap.appendChild(el('p', 'vwg-detail-desc', spec.desc));

    // Size segmented switcher (Small / Medium / Large)
    const sizeSeg = el('div', 'vwg-size-seg');
    sizeSeg.setAttribute('role', 'tablist');
    for (const sz of SIZES) {
      const dim = WIDGET_SIZE_DIMS[sz];
      const btn = el('button', `vwg-size-seg-btn${this._selectedSize === sz ? ' is-active' : ''}`, dim.name);
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(this._selectedSize === sz));
      btn.addEventListener('click', () => this._setPreviewSize(sz));
      sizeSeg.appendChild(btn);
    }
    detailWrap.appendChild(sizeSeg);

    // Live preview stage with left/right arrows & swipe support
    const stage = el('div', 'vwg-preview-stage');

    const prevArrow = el('button', 'vwg-stage-arrow', '‹');
    prevArrow.type = 'button';
    prevArrow.setAttribute('aria-label', 'Previous size');
    prevArrow.addEventListener('click', () => {
      const idx = SIZES.indexOf(this._selectedSize);
      this._setPreviewSize(SIZES[(idx - 1 + SIZES.length) % SIZES.length]);
    });

    const frameWrap = el('div', `vwg-preview-frame vwg-preview-frame--${this._selectedSize}`);
    const liveCard = el('article', `vdw-card vdw-card--${this._selectedSize} vdw-type--${spec.type} vwg-live-card`);
    const liveBody = el('div', 'vdw-card__body');
    liveCard.appendChild(liveBody);
    frameWrap.appendChild(liveCard);
    this._previewCardBody = liveBody;

    widgetEngine.renderWidget(`preview-${spec.type}`, spec.type, this._selectedSize, liveBody, {
      preview: true,
      surface: this._mode
    });

    const nextArrow = el('button', 'vwg-stage-arrow', '›');
    nextArrow.type = 'button';
    nextArrow.setAttribute('aria-label', 'Next size');
    nextArrow.addEventListener('click', () => {
      const idx = SIZES.indexOf(this._selectedSize);
      this._setPreviewSize(SIZES[(idx + 1) % SIZES.length]);
    });

    // Horizontal swipe gesture on the live preview stage to cycle S / M / L
    let swipeX = 0;
    let swipeActive = false;
    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      swipeX = e.clientX;
      swipeActive = true;
    });
    stage.addEventListener('pointerup', (e) => {
      if (!swipeActive) return;
      swipeActive = false;
      const dx = e.clientX - swipeX;
      if (Math.abs(dx) > 42) {
        const idx = SIZES.indexOf(this._selectedSize);
        if (dx < 0 && idx < SIZES.length - 1) this._setPreviewSize(SIZES[idx + 1]);
        else if (dx > 0 && idx > 0) this._setPreviewSize(SIZES[idx - 1]);
      }
    });

    stage.append(prevArrow, frameWrap, nextArrow);
    detailWrap.appendChild(stage);

    // iOS-style page dots + grid footprint caption
    const footMeta = el('div', 'vwg-stage-meta');
    const dots = el('div', 'vwg-dots');
    for (const sz of SIZES) {
      const dot = el('button', `vwg-dot${this._selectedSize === sz ? ' is-active' : ''}`);
      dot.type = 'button';
      dot.setAttribute('aria-label', `${WIDGET_SIZE_DIMS[sz].name} size`);
      dot.addEventListener('click', () => this._setPreviewSize(sz));
      dots.appendChild(dot);
    }
    const spanText = this._selectedSize === 'sm'
      ? 'Small · 1×1 Square'
      : this._selectedSize === 'md'
        ? 'Medium · 2×1 Wide'
        : 'Large · 2×2 Expanded';
    footMeta.append(dots, el('div', 'vwg-stage-caption', spanText));
    detailWrap.appendChild(footMeta);

    this._body.appendChild(detailWrap);

    // Sticky bottom primary CTA
    const addBtn = el('button', 'vwg-add-cta', `Add ${WIDGET_SIZE_DIMS[this._selectedSize].name} Widget`);
    addBtn.type = 'button';
    addBtn.addEventListener('click', () => this._confirmAdd());
    this._footer.appendChild(addBtn);
  }
}

const widgetGallerySheet = new WidgetGallerySheet();
export default widgetGallerySheet;
