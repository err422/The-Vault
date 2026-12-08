/**
 * ============================================================================
 *  DesktopWidgets.js — macOS Sonoma-Style Desktop Widget Studio (Desktop Only)
 * ============================================================================
 *  10 interactive frosted-obsidian widgets placed directly on the desktop
 *  wallpaper with free dragging, magnetic alignment snap guides, S/M/L sizes,
 *  soft Sonoma dimming behind open windows, and a slide-out Widget Gallery.
 *
 *  Widgets:
 *   Live & Social:
 *     1. clock        — Clock & Date + live Bell Schedule countdown
 *     2. now-playing  — Focus Audio player + active session Resume
 *     3. friends      — Friends Online + 1-click Join
 *     4. stats        — Playtime & Daily Stats summary
 *     5. system       — Real Telemetry (measured FPS, windows, heap/cores, VFS)
 *   Study & Productivity:
 *     6. pomodoro     — Focus / Break Pomodoro Timer with ring & chime
 *     7. todo         — Persistent Daily To-Do Checklist
 *     8. countdown    — Custom Event / Exam live countdown
 *     9. mantra       — Time-aware Personal Greeting & editable Mantra
 *    10. calendar     — Interactive Mini Calendar month view
 * ============================================================================
 */

import Store from '../core/Store.js';
import settingsManager, { DEFAULT_DESKTOP_WIDGETS, DEFAULT_WIDGET_DATA } from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import appRegistry from '../core/AppRegistry.js';
import windowManager from '../core/WindowManager.js';
import virtualFS from '../core/VirtualFS.js';
import socialService, { formatDuration, isSafeHttpUrl } from '../services/SocialService.js';
import activityTracker from '../services/ActivityTracker.js';
import { loadActiveSchedule, loadDayOverride, evaluateSchedule } from '../services/BellScheduleService.js';
import { createAvatarEl, createUiIconEl } from './IconRegistry.js';
import { getLoadingQuip } from './LoadingQuips.js';

export const WIDGET_SIZE_DIMS = {
  sm: { w: 184, h: 184, label: 'S' },
  md: { w: 376, h: 184, label: 'M' },
  lg: { w: 376, h: 376, label: 'L' }
};

export const WIDGET_CATALOG = [
  {
    type: 'clock',
    category: 'Live & Social',
    name: 'Clock & Bell',
    desc: 'Live time, date, and school bell schedule countdown.',
    icon: 'clock',
    defaultSize: 'sm'
  },
  {
    type: 'now-playing',
    category: 'Live & Social',
    name: 'Now Playing & Focus Audio',
    desc: 'Ambient focus soundscapes plus one-click resume for active tabs.',
    icon: 'volume',
    defaultSize: 'md'
  },
  {
    type: 'friends',
    category: 'Live & Social',
    name: 'Friends Online',
    desc: 'See friends currently online or playing and jump in with one click.',
    icon: 'users',
    defaultSize: 'md'
  },
  {
    type: 'stats',
    category: 'Live & Social',
    name: 'Playtime & Daily Stats',
    desc: 'Weekly playtime, daily streak, and top played app or game.',
    icon: 'activity',
    defaultSize: 'sm'
  },
  {
    type: 'system',
    category: 'Live & Social',
    name: 'System Monitor',
    desc: 'Live frame rate, open windows, runtime memory, and storage count.',
    icon: 'monitor',
    defaultSize: 'sm'
  },
  {
    type: 'pomodoro',
    category: 'Study & Productivity',
    name: 'Pomodoro Timer',
    desc: 'Focus and break interval timer with session counter and chime.',
    icon: 'target',
    defaultSize: 'sm'
  },
  {
    type: 'todo',
    category: 'Study & Productivity',
    name: 'Daily To-Do List',
    desc: 'Quick checklist with inline add, toggle, and cloud-synced tasks.',
    icon: 'check-circle',
    defaultSize: 'md'
  },
  {
    type: 'countdown',
    category: 'Study & Productivity',
    name: 'Event Countdown',
    desc: 'Live countdown to an upcoming exam, break, or personal milestone.',
    icon: 'flame',
    defaultSize: 'sm'
  },
  {
    type: 'mantra',
    category: 'Study & Productivity',
    name: 'Greeting & Mantra',
    desc: 'Time-aware personal greeting paired with your custom focus quote.',
    icon: 'sparkles',
    defaultSize: 'sm'
  },
  {
    type: 'calendar',
    category: 'Study & Productivity',
    name: 'Mini Calendar',
    desc: 'Clean month grid with today highlight and month navigation.',
    icon: 'calendar',
    defaultSize: 'sm'
  }
];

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
  // Negative x is anchored from the right edge so presets fit any laptop width!
  if (rx < 0) rx = bounds.vw + rx;
  const x = Math.max(bounds.minX, Math.min(bounds.maxX - dim.w, Math.round(rx)));
  const y = Math.max(bounds.minY, Math.min(bounds.maxY - dim.h, Math.round(ry)));
  return { x, y, w: dim.w, h: dim.h };
}

function _getGreetingForHour(hour) {
  if (hour < 5) return 'Late night focus';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 21) return 'Good evening';
  return 'Good night';
}

function _getActiveDisplayName() {
  const socialSnap = socialService.getSnapshot?.();
  const profileName = socialSnap?.myProfile?.displayName || socialSnap?.myProfile?.username;
  if (profileName) return profileName;
  if (window.AuthCore?.currentUsername) return window.AuthCore.currentUsername;
  return '';
}

class DesktopWidgetsController {
  constructor() {
    this._host = null;
    this._layer = null;
    this._snapLineX = null;
    this._snapLineY = null;
    this._editBar = null;
    this._gallery = null;
    this._editMode = false;
    this._widgetNodes = new Map(); // id -> { card, body, type, size }
    this._editingConfigIds = new Set(); // widget ids currently showing inline config form
    this._calendarOffsets = new Map(); // widget id -> month offset from current month

    // Shared runtime Pomodoro state
    this._pomo = {
      mode: 'focus', // 'focus' | 'break'
      running: false,
      remainingSec: 25 * 60,
      totalSec: 25 * 60
    };

    // Real system telemetry state
    this._sys = {
      fps: 60,
      vfsCount: 0,
      fpsFrames: 0,
      fpsLastSample: 0,
      fpsRaf: 0
    };

    this._clockTimer = 0;
    this._unsubs = [];
    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onResize = this._repositionAll.bind(this);
    this._onOnlineToggle = () => this._refreshWidgetsByType('system');
  }

  init(desktopRoot) {
    if (!desktopRoot) return;
    if (this._layer && this._layer.isConnected && this._host === desktopRoot) return;

    this.destroy();
    this._host = desktopRoot;

    // Sync initial pomodoro duration from settings
    const data = this._getWidgetData();
    const fMin = Math.max(1, Math.min(90, Number(data.pomodoro?.focusMin) || 25));
    this._pomo.remainingSec = fMin * 60;
    this._pomo.totalSec = fMin * 60;

    // Main desktop widgets container
    this._layer = el('div', 'vault-desktop-widgets');
    this._layer.setAttribute('aria-label', 'Desktop Widgets');

    this._snapLineX = el('div', 'vdw-snap-line vdw-snap-line--x');
    this._snapLineY = el('div', 'vdw-snap-line vdw-snap-line--y');
    this._layer.append(this._snapLineX, this._snapLineY);

    desktopRoot.appendChild(this._layer);

    // Floating Edit Mode top bar + Right Slide-out Gallery (mounted on body so z-index sits cleanly above windows during editing)
    this._buildEditChrome();

    this._renderAllWidgets();
    this._syncWindowDimming();
    this._refreshVfsCount();

    // 1-second heartbeat for clock, pomodoro, countdown
    this._clockTimer = window.setInterval(() => this._onSecondTick(), 1000);

    // Event subscriptions
    this._unsubs.push(Store.on('desktop:editWidgets', () => this.openEditMode()));
    this._unsubs.push(Store.on('desktop:toggleEditWidgets', () => this.toggleEditMode()));

    this._unsubs.push(Store.on('settings:changed', ({ key }) => {
      if (key === 'desktopWidgets' || key === null) {
        this._renderAllWidgets();
      } else if (key === 'desktopWidgetData') {
        this._refreshWidgetsByType('todo');
        this._refreshWidgetsByType('mantra');
        this._refreshWidgetsByType('countdown');
        this._refreshWidgetsByType('pomodoro');
      } else if (key === 'clock24h' || key === 'clockShowSeconds') {
        this._refreshWidgetsByType('clock');
      } else if (key === 'seriousMode') {
        this._refreshWidgetsByType('mantra');
      } else if (key === 'dockPosition' || key === 'dockAutoHide' || key === 'topBarDensity' || key === 'topBarStyle') {
        this._repositionAll();
      }
    }));

    const onWinChange = () => {
      this._syncWindowDimming();
      this._refreshWidgetsByType('system');
    };
    this._unsubs.push(Store.on('window:created', onWinChange));
    this._unsubs.push(Store.on('window:closed', onWinChange));
    this._unsubs.push(Store.on('window:stateChanged', onWinChange));
    this._unsubs.push(Store.on('window:focused', onWinChange));
    this._unsubs.push(Store.on('vfs:change', () => this._refreshVfsCount()));
    this._unsubs.push(Store.on('shell:modeChanged', () => {
      if (!_isDesktopShell() && this._editMode) this.closeEditMode();
      this._syncFpsLoop();
    }));

    this._unsubs.push(soundEngine.subscribeAmbient(() => this._refreshWidgetsByType('now-playing')));
    this._unsubs.push(activityTracker.subscribe(() => {
      this._refreshWidgetsByType('now-playing');
      this._refreshWidgetsByType('stats');
    }));
    this._unsubs.push(socialService.subscribe(() => {
      this._refreshWidgetsByType('friends');
      this._refreshWidgetsByType('stats');
      this._refreshWidgetsByType('mantra');
    }));

    window.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('online', this._onOnlineToggle);
    window.addEventListener('offline', this._onOnlineToggle);
    document.addEventListener('visibilitychange', () => this._syncFpsLoop());
  }

  _getWidgets() {
    const list = settingsManager.get('desktopWidgets');
    return Array.isArray(list) ? list : _clone(DEFAULT_DESKTOP_WIDGETS);
  }

  _saveWidgets(nextList) {
    settingsManager.set('desktopWidgets', nextList);
  }

  _getWidgetData() {
    const raw = settingsManager.get('desktopWidgetData');
    if (raw && typeof raw === 'object') return raw;
    return _clone(DEFAULT_WIDGET_DATA);
  }

  _updateWidgetData(mutator) {
    const draft = _clone(this._getWidgetData());
    mutator(draft);
    settingsManager.set('desktopWidgetData', draft);
  }

  // ── Edit Mode & Slide-Out Gallery ───────────────────────────────────────

  _buildEditChrome() {
    this._editBar = el('div', 'vdw-edit-bar');
    this._editBar.setAttribute('role', 'region');
    this._editBar.setAttribute('aria-label', 'Widget Editing Controls');

    const barLeft = el('div', 'vdw-edit-bar__info');
    barLeft.append(
      createUiIconEl('layout', { size: 15 }),
      el('span', 'vdw-edit-bar__title', 'Edit Widgets'),
      el('span', 'vdw-edit-bar__hint', 'Drag widgets anywhere · Snap guides active · Press Esc to finish')
    );

    const barActions = el('div', 'vdw-edit-bar__actions');
    const resetBtn = el('button', 'vdw-edit-bar__btn', 'Reset Default');
    resetBtn.type = 'button';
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

    barActions.append(resetBtn, doneBtn);
    this._editBar.append(barLeft, barActions);

    // Slide-out Widget Gallery Drawer
    this._gallery = el('aside', 'vdw-gallery');
    this._gallery.setAttribute('aria-label', 'Desktop Widget Gallery');

    const galHeader = el('div', 'vdw-gallery__header');
    const galTitleWrap = el('div', 'vdw-gallery__title-wrap');
    galTitleWrap.append(
      el('h3', 'vdw-gallery__title', 'Widget Gallery'),
      el('p', 'vdw-gallery__sub', 'Pick a size to place a widget on your desktop.')
    );
    const closeGalBtn = el('button', 'vdw-icon-btn');
    closeGalBtn.type = 'button';
    closeGalBtn.setAttribute('aria-label', 'Close Widget Gallery');
    closeGalBtn.appendChild(createUiIconEl('close', { size: 15 }));
    closeGalBtn.addEventListener('click', () => {
      soundEngine.playClick();
      this.closeEditMode();
    });
    galHeader.append(galTitleWrap, closeGalBtn);

    const galBody = el('div', 'vdw-gallery__body');
    const categories = ['Live & Social', 'Study & Productivity'];

    for (const cat of categories) {
      const section = el('div', 'vdw-gallery__section');
      section.appendChild(el('div', 'vdw-gallery__cat', cat));

      const items = WIDGET_CATALOG.filter((w) => w.category === cat);
      for (const spec of items) {
        const card = el('div', 'vdw-gallery__item');
        const top = el('div', 'vdw-gallery__item-top');
        const iconBox = el('div', 'vdw-gallery__item-icon');
        iconBox.appendChild(createUiIconEl(spec.icon, { size: 16 }));
        const info = el('div', 'vdw-gallery__item-info');
        info.append(
          el('div', 'vdw-gallery__item-name', spec.name),
          el('div', 'vdw-gallery__item-desc', spec.desc)
        );
        top.append(iconBox, info);

        const sizeRow = el('div', 'vdw-gallery__size-row');
        sizeRow.appendChild(el('span', 'vdw-gallery__add-label', 'Add size'));
        const btnGroup = el('div', 'vdw-gallery__size-btns');
        for (const sz of ['sm', 'md', 'lg']) {
          const b = el('button', 'vdw-gallery__add-btn', WIDGET_SIZE_DIMS[sz].label);
          b.type = 'button';
          b.title = `Add ${spec.name} (${sz.toUpperCase()})`;
          b.addEventListener('click', () => {
            soundEngine.playSnap();
            this._addWidget(spec.type, sz);
          });
          btnGroup.appendChild(b);
        }
        sizeRow.appendChild(btnGroup);
        card.append(top, sizeRow);
        section.appendChild(card);
      }
      galBody.appendChild(section);
    }

    this._gallery.append(galHeader, galBody);
    document.body.append(this._editBar, this._gallery);
  }

  openEditMode() {
    if (!_isDesktopShell()) return;
    if (this._editMode) return;
    this._editMode = true;
    this._layer?.classList.add('is-editing');
    this._layer?.classList.remove('has-open-windows');
    this._editBar?.classList.add('is-open');
    this._gallery?.classList.add('is-open');
    document.body.classList.add('vault-widgets-editing');
    Store.emit('desktop:editWidgetsChanged', { editing: true });
  }

  closeEditMode() {
    if (!this._editMode) return;
    this._editMode = false;
    this._layer?.classList.remove('is-editing');
    this._editBar?.classList.remove('is-open');
    this._gallery?.classList.remove('is-open');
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
      e.preventDefault();
      this.closeEditMode();
    }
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

  // ── Smart Placement, Resize, Delete ─────────────────────────────────────

  _findOpenSpot(size) {
    const bounds = _getSafeBounds();
    const dim = WIDGET_SIZE_DIMS[size] || WIDGET_SIZE_DIMS.sm;
    const existing = this._getWidgets().map((w) => _resolveCoords(w, bounds));
    // Account for gallery width when gallery is open on the right
    const galleryReserve = this._editMode ? 336 : 0;
    const rightLimit = Math.max(bounds.minX + dim.w, bounds.maxX - galleryReserve);

    const overlaps = (cx, cy) => existing.some((r) => !(
      cx + dim.w + 12 <= r.x ||
      cx >= r.x + r.w + 12 ||
      cy + dim.h + 12 <= r.y ||
      cy >= r.y + r.h + 12
    ));

    // Try columns sweeping from right-to-left (avoiding desktop icons on the far left)
    for (let x = rightLimit - dim.w; x >= bounds.minX; x -= 196) {
      for (let y = bounds.minY; y + dim.h <= bounds.maxY; y += 196) {
        const clampedX = Math.max(bounds.minX, Math.round(x));
        const clampedY = Math.max(bounds.minY, Math.round(y));
        if (!overlaps(clampedX, clampedY)) {
          return { x: clampedX, y: clampedY };
        }
      }
    }

    // Fallback cascaded placement near center-right
    const offset = (existing.length % 5) * 24;
    return {
      x: Math.max(bounds.minX, Math.min(rightLimit - dim.w, Math.round(bounds.vw * 0.5) + offset)),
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
    this._editingConfigIds.delete(id);
    this._calendarOffsets.delete(id);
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

    this._syncFpsLoop();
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

  _buildWidgetCard(widget, bounds) {
    const rect = _resolveCoords(widget, bounds);
    const card = el('article', `vdw-card vdw-card--${widget.size} vdw-type--${widget.type}`);
    card.dataset.widgetId = widget.id;
    card.dataset.widgetType = widget.type;
    card.style.left = `${rect.x}px`;
    card.style.top = `${rect.y}px`;
    card.style.width = `${rect.w}px`;
    card.style.height = `${rect.h}px`;

    // Stop desktop right-click from overriding widget-specific interactions (except we expose Edit Widgets cleanly)
    card.addEventListener('pointerdown', (e) => e.stopPropagation());

    // Edit Mode overlay toolbar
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
    this._attachDragBehavior(card, widget.id);
    this._renderWidgetContent(widget.id, widget.type, widget.size, body);

    return card;
  }

  // ── Free Drag + Magnetic Snap Guides ────────────────────────────────────

  _hideSnapLines() {
    if (this._snapLineX) this._snapLineX.classList.remove('is-visible');
    if (this._snapLineY) this._snapLineY.classList.remove('is-visible');
  }

  _showSnapLines(snapX, snapY) {
    if (this._snapLineX) {
      if (snapX !== null) {
        this._snapLineX.style.left = `${Math.round(snapX)}px`;
        this._snapLineX.classList.add('is-visible');
      } else {
        this._snapLineX.classList.remove('is-visible');
      }
    }
    if (this._snapLineY) {
      if (snapY !== null) {
        this._snapLineY.style.top = `${Math.round(snapY)}px`;
        this._snapLineY.classList.add('is-visible');
      } else {
        this._snapLineY.classList.remove('is-visible');
      }
    }
  }

  _attachDragBehavior(card, widgetId) {
    let dragging = false;
    let moved = false;
    let pointerId = null;
    let startPX = 0;
    let startPY = 0;
    let origX = 0;
    let origY = 0;
    let otherRects = [];

    card.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      // Only drag freely in Edit Mode, OR when dragging from the card header while not clicking an interactive button/input
      const interactive = e.target.closest('button, input, textarea, select, a, label');
      if (interactive) return;
      if (!this._editMode && !e.target.closest('.vdw-head')) return;

      e.stopPropagation();
      dragging = true;
      moved = false;
      pointerId = e.pointerId;
      startPX = e.clientX;
      startPY = e.clientY;
      origX = parseFloat(card.style.left) || 0;
      origY = parseFloat(card.style.top) || 0;

      const bounds = _getSafeBounds();
      otherRects = this._getWidgets()
        .filter((w) => w.id !== widgetId)
        .map((w) => _resolveCoords(w, bounds));

      try { card.setPointerCapture(e.pointerId); } catch {}
    });

    card.addEventListener('pointermove', (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      const dx = e.clientX - startPX;
      const dy = e.clientY - startPY;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      if (!moved) {
        moved = true;
        card.classList.add('is-dragging');
      }

      const bounds = _getSafeBounds();
      const w = card.offsetWidth || 184;
      const h = card.offsetHeight || 184;

      let nx = Math.max(bounds.minX, Math.min(bounds.maxX - w, origX + dx));
      let ny = Math.max(bounds.minY, Math.min(bounds.maxY - h, origY + dy));

      // Compute magnetic alignment snap candidates (other widgets + viewport safe margins)
      let snapGuideX = null;
      let snapGuideY = null;
      let bestDx = SNAP_THRESHOLD + 1;
      let bestDy = SNAP_THRESHOLD + 1;

      const xTargets = [
        { guide: bounds.minX, pos: bounds.minX },
        { guide: bounds.maxX, pos: bounds.maxX - w },
        { guide: Math.round(bounds.vw / 2), pos: Math.round(bounds.vw / 2 - w / 2) }
      ];
      const yTargets = [
        { guide: bounds.minY, pos: bounds.minY },
        { guide: bounds.maxY, pos: bounds.maxY - h }
      ];

      for (const r of otherRects) {
        xTargets.push(
          { guide: r.x, pos: r.x },
          { guide: r.x + r.w, pos: r.x + r.w - w },
          { guide: r.x + r.w + 12, pos: r.x + r.w + 12 },
          { guide: r.x - 12, pos: r.x - 12 - w }
        );
        yTargets.push(
          { guide: r.y, pos: r.y },
          { guide: r.y + r.h, pos: r.y + r.h - h },
          { guide: r.y + r.h + 12, pos: r.y + r.h + 12 },
          { guide: r.y - 12, pos: r.y - 12 - h }
        );
      }

      for (const t of xTargets) {
        const dist = Math.abs(nx - t.pos);
        if (dist < bestDx) {
          bestDx = dist;
          nx = t.pos;
          snapGuideX = t.guide;
        }
      }
      for (const t of yTargets) {
        const dist = Math.abs(ny - t.pos);
        if (dist < bestDy) {
          bestDy = dist;
          ny = t.pos;
          snapGuideY = t.guide;
        }
      }

      // Soft 16px grid snap when not locked to another widget edge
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

  // ── Live Heartbeat & Real Telemetry ─────────────────────────────────────

  _onSecondTick() {
    if (!_isDesktopShell() || document.hidden) return;

    this._refreshWidgetsByType('clock');
    this._refreshWidgetsByType('countdown');

    if (this._pomo.running) {
      this._pomo.remainingSec = Math.max(0, this._pomo.remainingSec - 1);
      if (this._pomo.remainingSec === 0) {
        this._pomo.running = false;
        soundEngine.playUnlock();
        const data = this._getWidgetData();
        if (this._pomo.mode === 'focus') {
          this._updateWidgetData((d) => {
            if (!d.pomodoro) d.pomodoro = { focusMin: 25, breakMin: 5, completedCount: 0 };
            d.pomodoro.completedCount = (Number(d.pomodoro.completedCount) || 0) + 1;
          });
          this._pomo.mode = 'break';
          const bMin = Math.max(1, Math.min(30, Number(data.pomodoro?.breakMin) || 5));
          this._pomo.totalSec = bMin * 60;
          this._pomo.remainingSec = bMin * 60;
        } else {
          this._pomo.mode = 'focus';
          const fMin = Math.max(1, Math.min(90, Number(data.pomodoro?.focusMin) || 25));
          this._pomo.totalSec = fMin * 60;
          this._pomo.remainingSec = fMin * 60;
        }
      }
      this._refreshWidgetsByType('pomodoro');
    }
  }

  _hasWidgetType(type) {
    for (const entry of this._widgetNodes.values()) {
      if (entry.type === type) return true;
    }
    return false;
  }

  _syncFpsLoop() {
    const needsFps = _isDesktopShell() && !document.hidden && this._hasWidgetType('system');
    if (!needsFps) {
      if (this._sys.fpsRaf) {
        cancelAnimationFrame(this._sys.fpsRaf);
        this._sys.fpsRaf = 0;
      }
      return;
    }
    if (this._sys.fpsRaf) return;
    this._sys.fpsFrames = 0;
    this._sys.fpsLastSample = performance.now();
    const step = (now) => {
      if (!_isDesktopShell() || document.hidden || !this._hasWidgetType('system')) {
        this._sys.fpsRaf = 0;
        return;
      }
      this._sys.fpsFrames += 1;
      const elapsed = now - this._sys.fpsLastSample;
      if (elapsed >= 1000) {
        this._sys.fps = Math.max(1, Math.min(240, Math.round((this._sys.fpsFrames * 1000) / elapsed)));
        this._sys.fpsFrames = 0;
        this._sys.fpsLastSample = now;
        this._refreshWidgetsByType('system');
      }
      this._sys.fpsRaf = requestAnimationFrame(step);
    };
    this._sys.fpsRaf = requestAnimationFrame(step);
  }

  async _refreshVfsCount() {
    try {
      const desktopFiles = await virtualFS.list('/Desktop').catch(() => []);
      const docsFiles = await virtualFS.list('/Documents').catch(() => []);
      const notesFiles = await virtualFS.list('/Notes').catch(() => []);
      this._sys.vfsCount =
        (Array.isArray(desktopFiles) ? desktopFiles.length : 0) +
        (Array.isArray(docsFiles) ? docsFiles.length : 0) +
        (Array.isArray(notesFiles) ? notesFiles.length : 0);
      this._refreshWidgetsByType('system');
    } catch {}
  }

  _refreshWidgetsByType(type) {
    for (const [id, entry] of this._widgetNodes.entries()) {
      if (entry.type !== type) continue;
      // Avoid blowing away an active text input while the user is typing in it
      if (entry.body.contains(document.activeElement) && document.activeElement?.tagName === 'INPUT') {
        continue;
      }
      this._renderWidgetContent(id, entry.type, entry.size, entry.body);
    }
  }

  _renderWidgetContent(id, type, size, body) {
    switch (type) {
      case 'clock':
        this._renderClock(body, size);
        break;
      case 'now-playing':
        this._renderNowPlaying(body, size);
        break;
      case 'friends':
        this._renderFriends(body, size);
        break;
      case 'stats':
        this._renderStats(body, size);
        break;
      case 'pomodoro':
        this._renderPomodoro(id, body, size);
        break;
      case 'todo':
        this._renderTodo(body, size);
        break;
      case 'mantra':
        this._renderMantra(id, body, size);
        break;
      case 'countdown':
        this._renderCountdown(id, body, size);
        break;
      case 'calendar':
        this._renderCalendar(id, body, size);
        break;
      case 'system':
        this._renderSystem(body, size);
        break;
      default:
        body.replaceChildren(el('div', 'vdw-empty', 'Unknown widget'));
    }
  }

  // ── 1. Clock & Bell Schedule ────────────────────────────────────────────

  _renderClock(body, size) {
    const now = new Date();
    const use24 = Boolean(settingsManager.get('clock24h'));
    const showSec = Boolean(settingsManager.get('clockShowSeconds'));
    const timeOpts = {
      hour: use24 ? '2-digit' : 'numeric',
      minute: '2-digit',
      hour12: !use24
    };
    if (showSec) timeOpts.second = '2-digit';

    const timeStr = now.toLocaleTimeString([], timeOpts);
    const dateStr = now.toLocaleDateString([], {
      weekday: size === 'sm' ? 'short' : 'long',
      month: 'short',
      day: 'numeric'
    });

    let bellLine = 'VaultOS Desktop';
    let bellSub = '';
    let isBellLive = false;
    try {
      const sched = loadActiveSchedule();
      const override = loadDayOverride();
      const res = evaluateSchedule(sched, override, now);
      if (res && (res.status === 'active' || res.status === 'ending' || res.status === 'passing')) {
        bellLine = `${res.headline} · ${res.countdown}`;
        bellSub = res.subtext || (sched?.schoolName || '');
        isBellLive = true;
      } else if (sched?.schoolName) {
        bellLine = `${sched.schoolName} · Off hours`;
      }
    } catch {}

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    head.append(el('span', 'vdw-kicker', 'Clock'), createUiIconEl('clock', { size: 13 }));

    const main = el('div', 'vdw-clock-main');
    main.append(
      el('div', `vdw-clock-time${size !== 'sm' ? ' vdw-clock-time--lg' : ''}`, timeStr),
      el('div', 'vdw-clock-date', dateStr)
    );

    const bell = el('div', `vdw-clock-bell${isBellLive ? ' is-live' : ''}`, bellLine);
    body.append(head, main, bell);

    if (size === 'lg' && bellSub) {
      body.appendChild(el('div', 'vdw-muted-line', bellSub));
    }
  }

  // ── 2. Now Playing & Focus Audio ────────────────────────────────────────

  _renderNowPlaying(body, size) {
    const ambient = soundEngine.getAmbientState();
    const act = activityTracker.getCurrentActivity();
    body.replaceChildren();

    const head = el('div', 'vdw-head');
    const kicker = el('span', 'vdw-kicker', ambient.playing ? 'Focus Audio' : (act ? 'Active Session' : 'Now Playing'));
    const eq = el('span', `vdw-eq${ambient.playing ? ' is-playing' : ''}`);
    eq.append(el('i'), el('i'), el('i'));
    head.append(kicker, eq);

    const meta = el('div', 'vdw-np-meta');
    meta.append(
      el('div', 'vdw-np-title', ambient.track.title),
      el('div', 'vdw-np-sub', act ? `${act.type === 'game' ? 'Playing' : 'Browsing'} ${act.title}` : ambient.track.subtitle)
    );

    const controls = el('div', 'vdw-np-controls');
    const prevBtn = el('button', 'vdw-ctrl-btn');
    prevBtn.type = 'button';
    prevBtn.setAttribute('aria-label', 'Previous soundscape');
    prevBtn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/></svg>';
    prevBtn.addEventListener('click', () => soundEngine.prevAmbientTrack());

    const playBtn = el('button', 'vdw-ctrl-btn vdw-ctrl-btn--primary');
    playBtn.type = 'button';
    playBtn.setAttribute('aria-label', ambient.playing ? 'Pause Focus Audio' : 'Play Focus Audio');
    playBtn.innerHTML = ambient.playing
      ? '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>'
      : '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><polygon points="7 5 19 12 7 19 7 5"/></svg>';
    playBtn.addEventListener('click', () => soundEngine.toggleAmbient());

    const nextBtn = el('button', 'vdw-ctrl-btn');
    nextBtn.type = 'button';
    nextBtn.setAttribute('aria-label', 'Next soundscape');
    nextBtn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>';
    nextBtn.addEventListener('click', () => soundEngine.nextAmbientTrack());

    controls.append(prevBtn, playBtn, nextBtn);

    if (act && isSafeHttpUrl(act.url)) {
      const resumeBtn = el('button', 'vdw-action-btn', 'Resume');
      resumeBtn.type = 'button';
      resumeBtn.addEventListener('click', () => {
        soundEngine.playClick();
        appRegistry.launch('browser', { url: act.url, title: act.title, source: act.type });
      });
      controls.appendChild(resumeBtn);
    }

    body.append(head, meta, controls);

    if (size === 'lg') {
      const volRow = el('div', 'vdw-vol-row');
      volRow.appendChild(el('span', 'vdw-muted-line', `Ambient Volume · ${Math.round((ambient.volume ?? 0.35) * 100)}%`));
      const slider = document.createElement('input');
      slider.type = 'range';
      slider.className = 'vdw-range';
      slider.min = '5';
      slider.max = '100';
      slider.value = String(Math.round((ambient.volume ?? 0.35) * 100));
      slider.setAttribute('aria-label', 'Ambient audio volume');
      slider.addEventListener('input', () => {
        soundEngine.setAmbientVolume?.(Number(slider.value) / 100);
      });
      volRow.appendChild(slider);
      body.appendChild(volRow);
    }
  }

  // ── 3. Friends Online ───────────────────────────────────────────────────

  _renderFriends(body, size) {
    const snap = socialService.getSnapshot();
    body.replaceChildren();

    const head = el('div', 'vdw-head');
    head.append(
      el('span', 'vdw-kicker', snap.isLoggedIn ? `${snap.onlineFriendsCount} Online` : 'Friends'),
      createUiIconEl('users', { size: 13 })
    );

    const list = el('div', 'vdw-list');
    const maxItems = size === 'lg' ? 6 : (size === 'md' ? 2 : 2);

    if (!snap.isLoggedIn) {
      list.appendChild(el('div', 'vdw-empty', 'Sign in to see friends playing and join in one click.'));
      const btn = el('button', 'vdw-action-btn', 'Open Profile');
      btn.type = 'button';
      btn.addEventListener('click', () => {
        soundEngine.playClick();
        appRegistry.launch('profile', { tab: 'friends' });
      });
      list.appendChild(btn);
    } else if (snap.onlineFriends.length === 0) {
      list.appendChild(el(
        'div',
        'vdw-empty',
        snap.friendsList.length === 0 ? 'Add friends by @username to see live activity.' : 'No friends online right now.'
      ));
      const btn = el('button', 'vdw-action-btn', 'Friends Roster');
      btn.type = 'button';
      btn.addEventListener('click', () => {
        soundEngine.playClick();
        appRegistry.launch('profile', { tab: 'friends' });
      });
      list.appendChild(btn);
    } else {
      for (const f of snap.onlineFriends.slice(0, maxItems)) {
        const row = el('div', 'vdw-friend-row');
        const left = el('div', 'vdw-friend-left');
        left.appendChild(createAvatarEl(f.profile?.avatar || 'av_cipher', {
          size: 26,
          frame: f.profile?.avatarFrame || 'none',
          status: f.presence?.state === 'playing' ? 'playing' : 'online'
        }));
        const info = el('div', 'vdw-friend-info');
        info.append(
          el('div', 'vdw-friend-name', `@${f.profile?.username || 'friend'}`),
          el('div', 'vdw-friend-sub', f.presence?.title || 'Online')
        );
        left.appendChild(info);
        left.addEventListener('click', () => {
          soundEngine.playClick();
          appRegistry.launch('profile', { tab: 'profile', inspectUid: f.uid });
        });
        row.appendChild(left);

        if (f.presence?.url && isSafeHttpUrl(f.presence.url)) {
          const joinBtn = el('button', 'vdw-join-btn', 'Join');
          joinBtn.type = 'button';
          joinBtn.addEventListener('click', () => {
            soundEngine.playClick();
            socialService.joinActivityUrl(f.presence.url, f.presence.title, f.presence.type === 'game' ? 'game' : 'site');
          });
          row.appendChild(joinBtn);
        }
        list.appendChild(row);
      }
    }

    body.append(head, list);
  }

  // ── 4. Playtime & Daily Stats ───────────────────────────────────────────

  _renderStats(body, size) {
    const socialSnap = socialService.getSnapshot();
    const localStats = activityTracker.getLocalStats();
    const stats = socialSnap.myProfile?.stats || localStats || {};

    const weeklySec = Number(stats.weeklySeconds) || 0;
    const totalSec = Number(stats.totalSeconds) || 0;
    const streak = Number(stats.currentStreak) || 0;

    const gamesArr = Object.values(stats.games || {}).sort((a, b) => (b.seconds || 0) - (a.seconds || 0));
    const sitesArr = Object.values(stats.sites || {}).sort((a, b) => (b.seconds || 0) - (a.seconds || 0));
    const topItems = [...gamesArr, ...sitesArr].sort((a, b) => (b.seconds || 0) - (a.seconds || 0));

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    head.append(el('span', 'vdw-kicker', 'Playtime'), createUiIconEl('activity', { size: 13 }));

    const grid = el('div', 'vdw-kpi-grid');
    const c1 = el('div', 'vdw-kpi');
    c1.append(
      el('div', 'vdw-kpi__val', formatDuration(weeklySec || totalSec)),
      el('div', 'vdw-kpi__lbl', weeklySec > 0 ? 'This Week' : 'Total Time')
    );
    const c2 = el('div', 'vdw-kpi');
    c2.append(
      el('div', 'vdw-kpi__val', `${streak}d`),
      el('div', 'vdw-kpi__lbl', 'Streak')
    );
    grid.append(c1, c2);

    if (size !== 'sm') {
      const c3 = el('div', 'vdw-kpi');
      c3.append(
        el('div', 'vdw-kpi__val', formatDuration(totalSec)),
        el('div', 'vdw-kpi__lbl', 'All-Time')
      );
      grid.appendChild(c3);
    }

    body.append(head, grid);

    if (size === 'lg' && topItems.length > 0) {
      const topList = el('div', 'vdw-sublist');
      for (const item of topItems.slice(0, 4)) {
        const row = el('div', 'vdw-sublist__row');
        row.append(
          el('span', 'vdw-sublist__name', item.title || 'Session'),
          el('span', 'vdw-sublist__val', formatDuration(item.seconds || 0))
        );
        topList.appendChild(row);
      }
      body.appendChild(topList);
    } else {
      body.appendChild(el(
        'div',
        'vdw-muted-line',
        topItems[0] ? `Top: ${topItems[0].title}` : 'Launch Games or Browser to log playtime'
      ));
    }
  }

  // ── 5. Pomodoro & Focus Timer ───────────────────────────────────────────

  _renderPomodoro(id, body, size) {
    const data = this._getWidgetData();
    const cfg = data.pomodoro || { focusMin: 25, breakMin: 5, completedCount: 0 };
    const isConfig = this._editingConfigIds.has(id);

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    head.appendChild(el('span', 'vdw-kicker', this._pomo.mode === 'focus' ? 'Focus Timer' : 'Break Timer'));

    const cfgBtn = el('button', 'vdw-mini-icon-btn');
    cfgBtn.type = 'button';
    cfgBtn.title = 'Configure intervals';
    cfgBtn.appendChild(createUiIconEl(isConfig ? 'check' : 'sliders', { size: 12 }));
    cfgBtn.addEventListener('click', () => {
      soundEngine.playClick();
      if (isConfig) this._editingConfigIds.delete(id);
      else this._editingConfigIds.add(id);
      this._renderPomodoro(id, body, size);
    });
    head.appendChild(cfgBtn);

    if (isConfig) {
      const form = el('form', 'vdw-inline-form');
      const fInput = document.createElement('input');
      fInput.type = 'number';
      fInput.min = '1';
      fInput.max = '90';
      fInput.value = String(cfg.focusMin || 25);
      fInput.className = 'vdw-input';
      const bInput = document.createElement('input');
      bInput.type = 'number';
      bInput.min = '1';
      bInput.max = '30';
      bInput.value = String(cfg.breakMin || 5);
      bInput.className = 'vdw-input';

      const row = el('div', 'vdw-form-grid');
      const g1 = el('label', 'vdw-field');
      g1.append(el('span', '', 'Focus (min)'), fInput);
      const g2 = el('label', 'vdw-field');
      g2.append(el('span', '', 'Break (min)'), bInput);
      row.append(g1, g2);

      const saveBtn = el('button', 'vdw-action-btn vdw-action-btn--primary', 'Save Intervals');
      saveBtn.type = 'submit';
      form.append(row, saveBtn);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const nextF = Math.max(1, Math.min(90, parseInt(fInput.value, 10) || 25));
        const nextB = Math.max(1, Math.min(30, parseInt(bInput.value, 10) || 5));
        this._updateWidgetData((d) => {
          d.pomodoro = { ...(d.pomodoro || {}), focusMin: nextF, breakMin: nextB };
        });
        this._pomo.running = false;
        const mins = this._pomo.mode === 'focus' ? nextF : nextB;
        this._pomo.totalSec = mins * 60;
        this._pomo.remainingSec = mins * 60;
        this._editingConfigIds.delete(id);
        soundEngine.playClick();
        this._refreshWidgetsByType('pomodoro');
      });
      body.append(head, form);
      return;
    }

    const mins = Math.floor(this._pomo.remainingSec / 60);
    const secs = this._pomo.remainingSec % 60;
    const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const progress = this._pomo.totalSec > 0 ? 1 - (this._pomo.remainingSec / this._pomo.totalSec) : 0;
    const radius = size === 'lg' ? 54 : 32;
    const circ = 2 * Math.PI * radius;
    const dashOffset = circ * (1 - Math.max(0, Math.min(1, progress)));

    const center = el('div', `vdw-pomo-center${size === 'md' ? ' vdw-pomo-center--row' : ''}`);
    const ringWrap = el('div', 'vdw-pomo-ring');
    const svgSize = (radius + 6) * 2;
    ringWrap.innerHTML = `<svg width="${svgSize}" height="${svgSize}" viewBox="0 0 ${svgSize} ${svgSize}" aria-hidden="true">
      <circle cx="${svgSize / 2}" cy="${svgSize / 2}" r="${radius}" fill="none" stroke="var(--vault-border-default)" stroke-width="4"/>
      <circle cx="${svgSize / 2}" cy="${svgSize / 2}" r="${radius}" fill="none" stroke="var(--vault-accent-primary)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}" transform="rotate(-90 ${svgSize / 2} ${svgSize / 2})"/>
    </svg>`;
    const timeLabel = el('span', 'vdw-pomo-time', formatted);
    ringWrap.appendChild(timeLabel);

    const side = el('div', 'vdw-pomo-controls');
    const modeRow = el('div', 'vdw-pomo-modes');
    for (const m of ['focus', 'break']) {
      const mb = el('button', `vdw-seg-mini${this._pomo.mode === m ? ' is-active' : ''}`, m === 'focus' ? 'Focus' : 'Break');
      mb.type = 'button';
      mb.addEventListener('click', () => {
        soundEngine.playClick();
        this._pomo.mode = m;
        this._pomo.running = false;
        const dur = m === 'focus' ? (cfg.focusMin || 25) : (cfg.breakMin || 5);
        this._pomo.totalSec = dur * 60;
        this._pomo.remainingSec = dur * 60;
        this._refreshWidgetsByType('pomodoro');
      });
      modeRow.appendChild(mb);
    }

    const actRow = el('div', 'vdw-pomo-btns');
    const toggleBtn = el('button', 'vdw-action-btn vdw-action-btn--primary', this._pomo.running ? 'Pause' : 'Start');
    toggleBtn.type = 'button';
    toggleBtn.addEventListener('click', () => {
      soundEngine.playClick();
      this._pomo.running = !this._pomo.running;
      this._refreshWidgetsByType('pomodoro');
    });

    const resetBtn = el('button', 'vdw-action-btn', 'Reset');
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', () => {
      soundEngine.playClick();
      this._pomo.running = false;
      const dur = this._pomo.mode === 'focus' ? (cfg.focusMin || 25) : (cfg.breakMin || 5);
      this._pomo.totalSec = dur * 60;
      this._pomo.remainingSec = dur * 60;
      this._refreshWidgetsByType('pomodoro');
    });

    actRow.append(toggleBtn, resetBtn);
    side.append(modeRow, actRow);

    if (size !== 'sm') {
      side.appendChild(el('div', 'vdw-muted-line', `${Number(cfg.completedCount) || 0} sessions completed`));
    }

    center.append(ringWrap, side);
    body.append(head, center);
  }

  // ── 6. Daily To-Do Checklist ────────────────────────────────────────────

  _renderTodo(body, size) {
    const data = this._getWidgetData();
    const todos = Array.isArray(data.todos) ? data.todos : [];
    const doneCount = todos.filter((t) => t.done).length;

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    head.appendChild(el('span', 'vdw-kicker', `To-Do · ${doneCount}/${todos.length}`));

    if (doneCount > 0) {
      const clearBtn = el('button', 'vdw-link-btn', 'Clear done');
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', () => {
        soundEngine.playClick();
        this._updateWidgetData((d) => {
          d.todos = (Array.isArray(d.todos) ? d.todos : []).filter((t) => !t.done);
        });
      });
      head.appendChild(clearBtn);
    } else {
      head.appendChild(createUiIconEl('check-circle', { size: 13 }));
    }

    const addForm = el('form', 'vdw-todo-add');
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 80;
    input.placeholder = 'Add task...';
    input.className = 'vdw-input';
    const addBtn = el('button', 'vdw-mini-icon-btn vdw-mini-icon-btn--accent');
    addBtn.type = 'submit';
    addBtn.setAttribute('aria-label', 'Add task');
    addBtn.appendChild(createUiIconEl('plus', { size: 13 }));
    addForm.append(input, addBtn);

    addForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      soundEngine.playClick();
      this._updateWidgetData((d) => {
        const list = Array.isArray(d.todos) ? d.todos : [];
        list.unshift({ id: `t-${Date.now().toString(36)}`, text, done: false });
        d.todos = list.slice(0, 30);
      });
    });

    const list = el('div', 'vdw-todo-list');
    const maxVisible = size === 'lg' ? 10 : 4;
    if (todos.length === 0) {
      list.appendChild(el('div', 'vdw-empty', 'All caught up. Add a task above.'));
    } else {
      for (const item of todos.slice(0, maxVisible)) {
        const row = el('div', `vdw-todo-row${item.done ? ' is-done' : ''}`);
        const checkBtn = el('button', 'vdw-todo-check');
        checkBtn.type = 'button';
        checkBtn.setAttribute('aria-label', item.done ? 'Mark incomplete' : 'Mark complete');
        if (item.done) checkBtn.appendChild(createUiIconEl('check', { size: 11 }));
        checkBtn.addEventListener('click', () => {
          soundEngine.playClick();
          this._updateWidgetData((d) => {
            const target = (d.todos || []).find((t) => t.id === item.id);
            if (target) target.done = !target.done;
          });
        });

        const textEl = el('span', 'vdw-todo-text', item.text);
        const delBtn = el('button', 'vdw-todo-del');
        delBtn.type = 'button';
        delBtn.setAttribute('aria-label', 'Delete task');
        delBtn.appendChild(createUiIconEl('close', { size: 11 }));
        delBtn.addEventListener('click', () => {
          soundEngine.playClick();
          this._updateWidgetData((d) => {
            d.todos = (d.todos || []).filter((t) => t.id !== item.id);
          });
        });

        row.append(checkBtn, textEl, delBtn);
        list.appendChild(row);
      }
    }

    body.append(head, addForm, list);
  }

  // ── 7. Personal Greeting / Custom Mantra ────────────────────────────────

  _renderMantra(id, body, size) {
    const data = this._getWidgetData();
    const cfg = data.mantra || { customGreeting: '', mantra: 'Stay curious. Ship something small today.' };
    const isEditing = this._editingConfigIds.has(id);

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    head.appendChild(el('span', 'vdw-kicker', 'Daily Focus'));
    const headActions = el('div', 'vdw-head-actions');
    headActions.style.display = 'flex';
    headActions.style.alignItems = 'center';
    headActions.style.gap = '4px';

    if (!isEditing) {
      const shuffleBtn = el('button', 'vdw-mini-icon-btn');
      shuffleBtn.type = 'button';
      shuffleBtn.title = 'Shuffle VaultOS quote';
      shuffleBtn.appendChild(createUiIconEl('refresh', { size: 11 }));
      shuffleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        const quoteEl = body.querySelector('.vdw-mantra-quote');
        if (!quoteEl) return;
        quoteEl.style.opacity = '0';
        setTimeout(() => {
          const next = getLoadingQuip('desktop', quoteEl.textContent || '');
          quoteEl.textContent = next;
          quoteEl.style.opacity = '1';
        }, 125);
      });
      headActions.appendChild(shuffleBtn);
    }

    const editBtn = el('button', 'vdw-mini-icon-btn');
    editBtn.type = 'button';
    editBtn.title = isEditing ? 'Cancel edit' : 'Edit mantra';
    editBtn.appendChild(createUiIconEl(isEditing ? 'close' : 'edit', { size: 12 }));
    editBtn.addEventListener('click', () => {
      soundEngine.playClick();
      if (isEditing) this._editingConfigIds.delete(id);
      else this._editingConfigIds.add(id);
      this._renderMantra(id, body, size);
    });
    headActions.appendChild(editBtn);
    head.appendChild(headActions);

    if (isEditing) {
      const form = el('form', 'vdw-inline-form');
      const gInput = document.createElement('input');
      gInput.type = 'text';
      gInput.maxLength = 48;
      gInput.placeholder = 'Custom greeting (optional)';
      gInput.value = cfg.customGreeting || '';
      gInput.className = 'vdw-input';

      const mInput = document.createElement('input');
      mInput.type = 'text';
      mInput.maxLength = 140;
      mInput.placeholder = 'Your focus mantra or quote';
      mInput.value = cfg.mantra || '';
      mInput.className = 'vdw-input';

      const saveBtn = el('button', 'vdw-action-btn vdw-action-btn--primary', 'Save');
      saveBtn.type = 'submit';
      form.append(gInput, mInput, saveBtn);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        soundEngine.playClick();
        this._updateWidgetData((d) => {
          d.mantra = {
            customGreeting: gInput.value.trim(),
            mantra: mInput.value.trim() || 'Stay curious. Ship something small today.'
          };
        });
        this._editingConfigIds.delete(id);
      });
      body.append(head, form);
      return;
    }

    const hour = new Date().getHours();
    const name = _getActiveDisplayName();
    const autoGreet = name ? `${_getGreetingForHour(hour)}, ${name}` : _getGreetingForHour(hour);
    const greetText = cfg.customGreeting?.trim() || autoGreet;
    const isDefaultMantra = !cfg.mantra || cfg.mantra === 'Stay curious. Ship something small today.';
    const initialQuote = isDefaultMantra ? getLoadingQuip('desktop') : cfg.mantra;

    const quoteEl = el('div', `vdw-mantra-quote${size === 'lg' ? ' vdw-mantra-quote--lg' : ''}`, initialQuote);
    quoteEl.style.cursor = 'pointer';
    quoteEl.style.transition = 'opacity 135ms ease';
    quoteEl.title = 'Click for a fresh quote';
    quoteEl.addEventListener('click', (e) => {
      e.stopPropagation();
      soundEngine.playClick();
      quoteEl.style.opacity = '0';
      setTimeout(() => {
        quoteEl.textContent = getLoadingQuip('desktop', quoteEl.textContent || '');
        quoteEl.style.opacity = '1';
      }, 125);
    });

    const wrap = el('div', 'vdw-mantra-wrap');
    wrap.append(
      el('div', 'vdw-mantra-greet', greetText),
      quoteEl
    );
    body.append(head, wrap);
  }

  // ── 8. Custom Event / Exam Countdown ────────────────────────────────────

  _renderCountdown(id, body, size) {
    const data = this._getWidgetData();
    const cfg = data.countdown || { title: 'Next Milestone', targetIso: '' };
    const isEditing = this._editingConfigIds.has(id);

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    head.appendChild(el('span', 'vdw-kicker', 'Countdown'));

    const editBtn = el('button', 'vdw-mini-icon-btn');
    editBtn.type = 'button';
    editBtn.title = 'Set target event';
    editBtn.appendChild(createUiIconEl(isEditing ? 'close' : 'edit', { size: 12 }));
    editBtn.addEventListener('click', () => {
      soundEngine.playClick();
      if (isEditing) this._editingConfigIds.delete(id);
      else this._editingConfigIds.add(id);
      this._renderCountdown(id, body, size);
    });
    head.appendChild(editBtn);

    if (isEditing) {
      const form = el('form', 'vdw-inline-form');
      const titleInput = document.createElement('input');
      titleInput.type = 'text';
      titleInput.maxLength = 48;
      titleInput.placeholder = 'Event or exam name';
      titleInput.value = cfg.title || '';
      titleInput.className = 'vdw-input';

      const dateInput = document.createElement('input');
      dateInput.type = 'datetime-local';
      dateInput.className = 'vdw-input';
      if (cfg.targetIso) {
        const d = new Date(cfg.targetIso);
        if (!Number.isNaN(d.getTime())) {
          const pad = (n) => String(n).padStart(2, '0');
          dateInput.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
        }
      }

      const saveBtn = el('button', 'vdw-action-btn vdw-action-btn--primary', 'Set Countdown');
      saveBtn.type = 'submit';
      form.append(titleInput, dateInput, saveBtn);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        soundEngine.playClick();
        const iso = dateInput.value ? new Date(dateInput.value).toISOString() : '';
        this._updateWidgetData((d) => {
          d.countdown = {
            title: titleInput.value.trim() || 'Upcoming Event',
            targetIso: iso
          };
        });
        this._editingConfigIds.delete(id);
      });
      body.append(head, form);
      return;
    }

    const titleEl = el('div', 'vdw-cd-title', cfg.title || 'Next Milestone');
    const targetMs = cfg.targetIso ? Date.parse(cfg.targetIso) : NaN;

    if (!Number.isFinite(targetMs)) {
      const empty = el('div', 'vdw-empty', 'Set an exam, trip, or project deadline.');
      const setBtn = el('button', 'vdw-action-btn', 'Pick Date');
      setBtn.type = 'button';
      setBtn.addEventListener('click', () => {
        soundEngine.playClick();
        this._editingConfigIds.add(id);
        this._renderCountdown(id, body, size);
      });
      body.append(head, titleEl, empty, setBtn);
      return;
    }

    const diffMs = targetMs - Date.now();
    if (diffMs <= 0) {
      body.append(
        head,
        titleEl,
        el('div', 'vdw-cd-reached', 'Arrived'),
        el('div', 'vdw-muted-line', new Date(targetMs).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }))
      );
      return;
    }

    const totalSec = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSec / 86400);
    const hrs = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;

    const grid = el('div', 'vdw-cd-grid');
    const units = size === 'sm'
      ? [{ v: days, l: 'D' }, { v: hrs, l: 'H' }, { v: mins, l: 'M' }]
      : [{ v: days, l: 'Days' }, { v: hrs, l: 'Hrs' }, { v: mins, l: 'Min' }, { v: secs, l: 'Sec' }];

    for (const u of units) {
      const cell = el('div', 'vdw-cd-cell');
      cell.append(
        el('div', 'vdw-cd-num', String(u.v).padStart(2, '0')),
        el('div', 'vdw-cd-unit', u.l)
      );
      grid.appendChild(cell);
    }

    const targetLabel = new Date(targetMs).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    body.append(head, titleEl, grid, el('div', 'vdw-muted-line', targetLabel));
  }

  // ── 9. Mini Calendar ────────────────────────────────────────────────────

  _renderCalendar(id, body, size) {
    const offset = this._calendarOffsets.get(id) || 0;
    const today = new Date();
    const viewDate = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const monthLabel = viewDate.toLocaleDateString([], { month: size === 'sm' ? 'short' : 'long', year: 'numeric' });

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    const titleBtn = el('button', 'vdw-kicker-btn', monthLabel);
    titleBtn.type = 'button';
    titleBtn.title = 'Jump to current month';
    titleBtn.addEventListener('click', () => {
      soundEngine.playClick();
      this._calendarOffsets.set(id, 0);
      this._renderCalendar(id, body, size);
    });

    const nav = el('div', 'vdw-cal-nav');
    const prev = el('button', 'vdw-mini-icon-btn', '<');
    prev.type = 'button';
    prev.setAttribute('aria-label', 'Previous month');
    prev.addEventListener('click', () => {
      soundEngine.playClick();
      this._calendarOffsets.set(id, offset - 1);
      this._renderCalendar(id, body, size);
    });
    const next = el('button', 'vdw-mini-icon-btn', '>');
    next.type = 'button';
    next.setAttribute('aria-label', 'Next month');
    next.addEventListener('click', () => {
      soundEngine.playClick();
      this._calendarOffsets.set(id, offset + 1);
      this._renderCalendar(id, body, size);
    });
    nav.append(prev, next);
    head.append(titleBtn, nav);

    const grid = el('div', 'vdw-cal-grid');
    for (const d of ['S', 'M', 'T', 'W', 'T', 'F', 'S']) {
      grid.appendChild(el('div', 'vdw-cal-dow', d));
    }

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let i = 0; i < firstDay; i++) {
      grid.appendChild(el('div', 'vdw-cal-day is-empty', ''));
    }

    const isCurrentMonth = year === today.getFullYear() && month === today.getMonth();
    for (let day = 1; day <= daysInMonth; day++) {
      const isToday = isCurrentMonth && day === today.getDate();
      grid.appendChild(el('div', `vdw-cal-day${isToday ? ' is-today' : ''}`, String(day)));
    }

    body.append(head, grid);
  }

  // ── 10. System Monitor (Real Telemetry Only) ────────────────────────────

  _renderSystem(body, size) {
    const wins = windowManager.getWindows?.() || [];
    const activeWins = wins.filter((w) => w.state !== 'minimized' && !w.minimized).length;
    const online = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;

    let memVal = `${navigator.hardwareConcurrency || 4} cores`;
    let memLbl = 'CPU Threads';
    if (performance?.memory?.usedJSHeapSize) {
      const mb = Math.round(performance.memory.usedJSHeapSize / (1024 * 1024));
      memVal = `${mb} MB`;
      memLbl = 'JS Heap';
    }

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    head.append(
      el('span', 'vdw-kicker', 'System'),
      el('span', `vdw-net-dot${online ? ' is-online' : ''}`, online ? 'Online' : 'Offline')
    );

    const grid = el('div', 'vdw-sys-grid');
    const items = [
      { v: `${this._sys.fps}`, l: 'FPS' },
      { v: `${activeWins}/${wins.length}`, l: 'Windows' },
      { v: memVal, l: memLbl },
      { v: `${this._sys.vfsCount}`, l: 'Vault Files' }
    ];

    for (const m of items) {
      const cell = el('div', 'vdw-sys-cell');
      cell.append(el('div', 'vdw-sys-val', m.v), el('div', 'vdw-sys-lbl', m.l));
      grid.appendChild(cell);
    }

    body.append(head, grid);

    if (size === 'lg') {
      const barWrap = el('div', 'vdw-sys-meter');
      const pct = Math.min(100, Math.round((this._sys.fps / 60) * 100));
      barWrap.appendChild(el('div', 'vdw-muted-line', `Frame pacing · ${this._sys.fps} Hz`));
      const track = el('div', 'vdw-meter-track');
      const fill = el('div', 'vdw-meter-fill');
      fill.style.width = `${pct}%`;
      track.appendChild(fill);
      barWrap.appendChild(track);
      body.appendChild(barWrap);
    }
  }

  destroy() {
    if (this._clockTimer) {
      clearInterval(this._clockTimer);
      this._clockTimer = 0;
    }
    if (this._sys.fpsRaf) {
      cancelAnimationFrame(this._sys.fpsRaf);
      this._sys.fpsRaf = 0;
    }
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('online', this._onOnlineToggle);
    window.removeEventListener('offline', this._onOnlineToggle);
    for (const unsub of this._unsubs) {
      try { unsub(); } catch {}
    }
    this._unsubs = [];
    this._widgetNodes.clear();
    this._layer?.remove();
    this._editBar?.remove();
    this._gallery?.remove();
    document.body.classList.remove('vault-widgets-editing');
    this._layer = null;
    this._editBar = null;
    this._gallery = null;
    this._host = null;
    this._editMode = false;
  }
}

const desktopWidgets = new DesktopWidgetsController();
export default desktopWidgets;
