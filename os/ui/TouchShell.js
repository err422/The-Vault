/**
 * ============================================================================
 *  TouchShell.js — Authentic Phone OS & iPadOS Shell Controller for VaultOS
 * ============================================================================
 *
 *  Active strictly when `data-shell-mode="phone"` or `data-shell-mode="tablet"`.
 *  Desktop mode (`data-shell-mode="desktop"`) remains 100% untouched!
 *
 *  Provides:
 *    - Phone iOS-style Status Bar + Interactive Dynamic Island Pill
 *    - iPadOS Status Bar + Spacious Home Screen + Floating Dock (Pinned | Recent)
 *    - 4-Widget Live Obsidian Deck (Clock, Now Playing, Friends Online, Stats)
 *    - Pull-Down Spotlight Search Overlay (Apps, Settings, VFS Files)
 *    - Home Indicator Bar (Tap/Swipe Up -> Home; Swipe-Up-Hold / Trigger -> Switcher)
 *    - iOS Horizontal Card Switcher (Phone) & Multi-Column Grid Switcher (iPadOS)
 *    - iPadOS Multitasking Popover (Full Screen, Split View 50/50 + Draggable Divider,
 *      Slide Over Left/Right, Close)
 *    - Full Glass Tile Control Center & Notification Shade (top-right / top-left)
 * ============================================================================
 */

import store from '../core/Store.js';
import appRegistry from '../core/AppRegistry.js';
import windowManager from '../core/WindowManager.js';
import settingsManager, { THEMES, ACCENTS } from '../core/SettingsManager.js';
import deviceModeManager, { SHELL_MODES } from '../core/DeviceModeManager.js';
import notificationManager from '../core/NotificationManager.js';
import soundEngine from '../core/SoundEngine.js';
import musicEngine from '../core/MusicEngine.js';
import virtualFS from '../core/VirtualFS.js';
import socialService from '../services/SocialService.js';
import { createAppIconEl, createUiIconEl, renderIconInto } from './IconRegistry.js';
import { TouchWidgetDeck } from './TouchWidgets.js';

const PHONE_DOCK_IDS = ['browser', 'music', 'games', 'settings'];
const IPAD_DOCK_PINNED_IDS = ['browser', 'music', 'games', 'ugs-hub', 'profile', 'notes', 'file-explorer', 'settings'];
const HOME_APP_ORDER = [
  'vault-hub',
  'browser',
  'music',
  'games',
  'ugs-hub',
  'profile',
  'notes',
  'file-explorer',
  'vault-math',
  'terminal',
  'calculator',
  'app-store',
  'system-monitor',
  'settings',
  'about'
];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

class TouchShell {
  constructor() {
    this._initialized = false;
    this._root = null;
    this._statusEl = null;
    this._homeEl = null;
    this._appGridEl = null;
    this._dockEl = null;
    this._homeBarEl = null;
    this._switcherEl = null;
    this._controlCenterEl = null;
    this._notifShadeEl = null;
    this._spotlightEl = null;
    this._ipadMenuEl = null;
    this._splitDividerEl = null;
    this._widgetDeck = null;

    this._switcherOpen = false;
    this._controlCenterOpen = false;
    this._notifShadeOpen = false;
    this._spotlightOpen = false;
    this._ipadMenuState = null; // { instanceId, pickingSplit: false }
    this._clockTimer = null;
    this._dockPeekTimer = null;
    this._lastNotifCount = 0;

    // iOS-style horizontal pager state (slide 0 = Today, 1..N = App Pages, N+1 = App Library)
    this._pagerEl = null;
    this._pageDotsEl = null;
    this._todaySlideEl = null;
    this._librarySlideEl = null;
    this._librarySearchQuery = '';
    this._activeSlideIndex = 1;
    this._hasPositionedInitialSlide = false;
    this._homeEditMode = false;
    this._edgeLeftEl = null;
    this._edgeRightEl = null;
    this._scrollTrackRaf = 0;
  }

  init() {
    if (this._initialized) return;
    this._initialized = true;

    this._root = el('div', 'vault-touch-shell');
    this._root.id = 'vault-touch-shell';
    document.body.appendChild(this._root);

    this._buildStatusBar();
    this._buildHomeScreen();
    this._buildSplitDivider();
    this._buildHomeIndicator();
    this._buildAppSwitcher();
    this._buildControlCenter();
    this._buildNotificationShade();
    this._buildSpotlight();
    this._buildIpadMenu();

    this._bindGlobalEvents();
    this._syncAll();

    this._clockTimer = setInterval(() => {
      this._updateStatusClock();
      if (this._notifShadeOpen) this._updateShadeClock();
    }, 1000);
  }

  /* ---------------------------------------------------------------- */
  /*  1. Clean Touch Status Bar (Center Clear for Device Camera)      */
  /* ---------------------------------------------------------------- */

  _buildStatusBar() {
    this._statusEl = el('header', 'vts-statusbar');

    const left = el('button', 'vts-status-left');
    left.type = 'button';
    left.setAttribute('aria-label', 'Open Notification Shade');
    this._statusTimeEl = el('span', 'vts-status-time', '12:00');
    this._statusDateEl = el('span', 'vts-status-date', '');
    this._statusNotifDot = el('span', 'vts-status-dot');
    left.append(this._statusTimeEl, this._statusDateEl, this._statusNotifDot);
    left.addEventListener('click', () => this.toggleNotificationShade());

    const right = el('button', 'vts-status-right');
    right.type = 'button';
    right.setAttribute('aria-label', 'Open Control Center');
    this._statusIconsEl = el('span', 'vts-status-icons');
    right.appendChild(this._statusIconsEl);
    right.addEventListener('click', () => this.toggleControlCenter());

    // Pull-down gesture directly from the status bar
    let pullStartY = 0;
    let pullStartX = 0;
    let pulling = false;
    this._statusEl.addEventListener('pointerdown', (e) => {
      pullStartY = e.clientY;
      pullStartX = e.clientX;
      pulling = true;
    });
    this._statusEl.addEventListener('pointerup', (e) => {
      if (!pulling) return;
      pulling = false;
      const dy = e.clientY - pullStartY;
      if (dy > 38) {
        if (pullStartX > window.innerWidth * 0.5) {
          this.openControlCenter();
        } else {
          this.openNotificationShade();
        }
      }
    });

    this._statusEl.append(left, right);
    this._root.appendChild(this._statusEl);
    this._updateStatusClock();
    this._updateStatusIcons();
  }

  _updateStatusClock() {
    if (!this._statusTimeEl) return;
    const now = new Date();
    const use24 = Boolean(settingsManager.get('clock24h'));
    this._statusTimeEl.textContent = now.toLocaleTimeString([], {
      hour: use24 ? '2-digit' : 'numeric',
      minute: '2-digit',
      hour12: !use24
    });
    if (this._statusDateEl) {
      this._statusDateEl.textContent = now.toLocaleDateString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
      });
    }
  }

  _updateStatusIcons() {
    if (!this._statusIconsEl) return;
    const s = settingsManager.getAll();
    const online = navigator.onLine !== false;
    this._statusIconsEl.replaceChildren();

    if (s.dndEnabled) {
      const dnd = el('span', 'vts-status-glyph');
      dnd.appendChild(createUiIconEl('moon', { size: 12 }));
      this._statusIconsEl.appendChild(dnd);
    }

    const net = el('span', `vts-status-net${online ? '' : ' offline'}`);
    net.innerHTML = '<svg viewBox="0 0 18 14" width="14" height="11" aria-hidden="true"><path d="M1.5 5.2C5.6 1.6 12.4 1.6 16.5 5.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M4.4 8.2C6.9 6 11.1 6 13.6 8.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="11.4" r="1.4" fill="currentColor"/></svg>';
    this._statusIconsEl.appendChild(net);

    // Crisp battery glyph
    const batt = el('span', 'vts-status-batt');
    batt.innerHTML = '<svg viewBox="0 0 26 13" width="22" height="11" aria-hidden="true"><rect x="1" y="1.5" width="21" height="10" rx="2.8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.85"/><rect x="3" y="3.5" width="15" height="6" rx="1.4" fill="currentColor"/><path d="M23.5 4.6v3.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/></svg>';
    this._statusIconsEl.appendChild(batt);

    const history = notificationManager.getHistory();
    const unreadSocial = socialService.getSnapshot().unreadCount || 0;
    this._statusNotifDot?.classList.toggle('active', history.length > 0 || unreadSocial > 0);
  }

  /* ---------------------------------------------------------------- */
  /*  2. iOS-Style Paged Home Screen (Today | Pages 1..N | Library)   */
  /* ---------------------------------------------------------------- */

  _buildHomeScreen() {
    this._homeEl = el('main', 'vts-home');
    this._homeEl.setAttribute('aria-label', 'Home Screen');

    // Floating Edit Mode header bar (shown only while rearranging apps)
    const editBar = el('div', 'vts-home-editbar');
    const editTitle = el('span', 'vts-home-editbar-title', 'Drag icons to reorder or hold at edge for a new page');
    const editActions = el('div', 'vts-home-editbar-actions');
    const addPageBtn = el('button', 'vts-home-edit-btn', '+ Page');
    addPageBtn.type = 'button';
    addPageBtn.addEventListener('click', () => {
      soundEngine.playClick();
      const pages = this._getNormalizedHomePages();
      if (pages.length < 10) {
        pages.push([]);
        this._saveHomePages(pages, { allowTrailingEmpty: true });
        this._renderAppGrid();
        this._scrollToSlide(pages.length, true);
      }
    });
    const doneBtn = el('button', 'vts-home-edit-btn vts-home-edit-btn--done', 'Done');
    doneBtn.type = 'button';
    doneBtn.addEventListener('click', () => {
      soundEngine.playClick();
      this._setHomeEditMode(false);
    });
    editActions.append(addPageBtn, doneBtn);
    editBar.append(editTitle, editActions);

    // Horizontal snap pager: [Today View] [Page 1] ... [Page N] [App Library]
    this._pagerEl = el('div', 'vts-home-pager');
    this._pagerEl.addEventListener('scroll', () => {
      if (this._scrollTrackRaf) return;
      this._scrollTrackRaf = requestAnimationFrame(() => {
        this._scrollTrackRaf = 0;
        const w = this._pagerEl.clientWidth || window.innerWidth || 1;
        const idx = Math.round(this._pagerEl.scrollLeft / w);
        if (idx !== this._activeSlideIndex) {
          this._activeSlideIndex = idx;
          this._updatePageDotsActive();
        }
      });
    }, { passive: true });

    // Pull-down gesture on any App Page to open Spotlight Search
    let startY = 0;
    let startX = 0;
    let tracking = false;
    this._pagerEl.addEventListener('pointerdown', (e) => {
      if (this._homeEditMode || this._widgetDeck?.isEditMode?.()) return;
      if (e.target.closest('button, input, .vts-today-slide, .vts-library-slide')) return;
      startY = e.clientY;
      startX = e.clientX;
      tracking = true;
    });
    this._pagerEl.addEventListener('pointerup', (e) => {
      if (!tracking) return;
      tracking = false;
      if (this._homeEditMode || this._widgetDeck?.isEditMode?.()) return;
      const dy = e.clientY - startY;
      const dx = Math.abs(e.clientX - startX);
      if (dy > 58 && dx < 44) {
        this.openSpotlight();
      }
    });

    // Edge-drag indicators for page switching / creating a new page
    this._edgeLeftEl = el('div', 'vts-edge-zone vts-edge-zone--left', '‹');
    this._edgeRightEl = el('div', 'vts-edge-zone vts-edge-zone--right', '+');

    // Interactive Page Dots + Search Pill right above the Dock
    const pagerControls = el('div', 'vts-pager-controls');
    this._pageDotsEl = el('div', 'vts-page-dots');
    this._pageDotsEl.setAttribute('role', 'tablist');
    this._pageDotsEl.setAttribute('aria-label', 'Home screen pages');

    const searchPill = el('button', 'vts-search-pill');
    searchPill.type = 'button';
    searchPill.append(createUiIconEl('search', { size: 13 }), el('span', '', 'Search'));
    searchPill.addEventListener('click', () => this.openSpotlight());

    pagerControls.append(this._pageDotsEl, searchPill);

    this._homeEl.append(editBar, this._pagerEl, pagerControls);

    // Bottom Dock (Phone: 4 icons; iPadOS: Pinned + Divider + Recent/Open + Switcher)
    this._dockEl = el('nav', 'vts-dock');
    this._dockEl.setAttribute('aria-label', 'App Dock');

    this._root.append(this._homeEl, this._dockEl, this._edgeLeftEl, this._edgeRightEl);
    this._renderAppGrid();
    this._renderDock();
  }

  _setHomeEditMode(enabled) {
    this._homeEditMode = Boolean(enabled);
    this._homeEl?.classList.toggle('is-editing-apps', this._homeEditMode);
    if (!this._homeEditMode) {
      // Prune trailing empty pages when exiting edit mode
      const pages = this._getNormalizedHomePages();
      while (pages.length > 1 && pages[pages.length - 1].length === 0) {
        pages.pop();
      }
      this._saveHomePages(pages);
      this._renderAppGrid();
    }
  }

  _getHomeApps() {
    const studyMode = Boolean(settingsManager.get('studyMode'));
    const showDebug = Boolean(settingsManager.get('showDebugAppOnDesktop'));
    const hidden = studyMode ? new Set(['games', 'ugs-hub']) : null;
    const all = (appRegistry.getAllApps?.() || []).filter((a) => {
      if (a.id === 'vault-plus-admin') return false;
      if (a.hidden && !(a.id === 'vault-debug' && showDebug)) return false;
      if (hidden && hidden.has(a.id)) return false;
      return true;
    });
    const byId = new Map(all.map((a) => [a.id, a]));
    const ordered = [];
    for (const id of HOME_APP_ORDER) {
      if (byId.has(id)) {
        ordered.push(byId.get(id));
        byId.delete(id);
      }
    }
    for (const app of byId.values()) {
      ordered.push(app);
    }
    return ordered;
  }

  _getSlotsPerPage() {
    return deviceModeManager.getMode() === 'tablet' ? 24 : 16;
  }

  _getNormalizedHomePages() {
    const mode = deviceModeManager.getMode();
    const dockIds = new Set(mode === 'phone' ? PHONE_DOCK_IDS : IPAD_DOCK_PINNED_IDS);
    const availableApps = this._getHomeApps().filter((a) => !dockIds.has(a.id) || mode === 'tablet');
    const availableIds = new Set(availableApps.map((a) => a.id));
    const slotsPerPage = this._getSlotsPerPage();

    const stored = settingsManager.get('mobileHomePages');
    const pages = [];
    const placed = new Set();

    if (Array.isArray(stored) && stored.length > 0) {
      for (const rawPage of stored) {
        if (!Array.isArray(rawPage)) continue;
        const clean = [];
        for (const id of rawPage) {
          if (availableIds.has(id) && !placed.has(id)) {
            placed.add(id);
            clean.push(id);
          }
        }
        pages.push(clean);
      }
    }

    // Append any newly installed or unplaced apps into pages with room
    for (const app of availableApps) {
      if (placed.has(app.id)) continue;
      let target = pages.find((pg) => pg.length < slotsPerPage);
      if (!target) {
        target = [];
        pages.push(target);
      }
      target.push(app.id);
      placed.add(app.id);
    }

    if (pages.length === 0) pages.push([]);
    return pages;
  }

  _saveHomePages(pages, { allowTrailingEmpty = false } = {}) {
    const next = pages.map((pg) => [...pg]);
    if (!allowTrailingEmpty) {
      while (next.length > 1 && next[next.length - 1].length === 0) {
        next.pop();
      }
    }
    settingsManager.set('mobileHomePages', next);
  }

  _scrollToSlide(index, smooth = true) {
    if (!this._pagerEl) return;
    const total = this._pagerEl.children.length;
    const clamped = Math.max(0, Math.min(total - 1, index));
    this._activeSlideIndex = clamped;
    const w = this._pagerEl.clientWidth || window.innerWidth || 390;
    this._pagerEl.scrollTo({
      left: clamped * w,
      behavior: smooth ? 'smooth' : 'auto'
    });
    this._updatePageDotsActive();
  }

  _updatePageDotsActive() {
    if (!this._pageDotsEl) return;
    const dots = this._pageDotsEl.querySelectorAll('.vts-page-dot');
    dots.forEach((dot, idx) => {
      const active = idx === this._activeSlideIndex;
      dot.classList.toggle('active', active);
      dot.setAttribute('aria-selected', String(active));
    });
  }

  _buildTodaySlide() {
    const slide = el('section', 'vts-home-slide vts-today-slide');
    slide.setAttribute('aria-label', 'Today View Widgets');

    const header = el('div', 'vts-today-header');
    const title = el('div', 'vts-today-title', 'Today');
    const dateStr = new Date().toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
    const dateEl = el('div', 'vts-today-date', dateStr);
    header.append(title, dateEl);

    const widgetsHost = el('div', 'vts-widgets-deck');
    if (this._widgetDeck) {
      // Re-mount existing widget deck root cleanly into Today View
      widgetsHost.appendChild(this._widgetDeck._barEl);
      widgetsHost.appendChild(this._widgetDeck._gridEl);
      widgetsHost.classList.add('vtw-deck-root');
      this._widgetDeck._mount = widgetsHost;
      this._widgetDeck._scrollContainer = slide;
    } else {
      this._widgetDeck = new TouchWidgetDeck(widgetsHost, { scrollContainer: slide });
    }

    slide.append(header, widgetsHost);
    return slide;
  }

  _buildAppLibrarySlide(allApps) {
    const slide = el('section', 'vts-home-slide vts-library-slide');
    slide.setAttribute('aria-label', 'App Library');

    const head = el('div', 'vts-library-head');
    head.appendChild(el('div', 'vts-library-title', 'App Library'));

    const searchWrap = el('div', 'vts-library-search-wrap');
    const icon = el('span', 'vts-library-search-icon');
    icon.appendChild(createUiIconEl('search', { size: 15 }));
    const input = el('input', 'vts-library-search');
    input.type = 'search';
    input.placeholder = 'Search App Library';
    input.value = this._librarySearchQuery;
    searchWrap.append(icon, input);
    head.appendChild(searchWrap);

    const foldersEl = el('div', 'vts-library-folders');

    const renderFolders = () => {
      foldersEl.replaceChildren();
      const q = this._librarySearchQuery.trim().toLowerCase();
      const filtered = q
        ? allApps.filter((a) => `${a.name || ''} ${a.category || ''} ${a.id || ''}`.toLowerCase().includes(q))
        : allApps;

      const groups = new Map();
      const mapCat = (cat) => {
        const c = String(cat || 'Utilities').toLowerCase();
        if (c.includes('game') || c.includes('media') || c.includes('entertain') || c.includes('web')) return 'Entertainment';
        if (c.includes('edu') || c.includes('math') || c.includes('study')) return 'Education';
        if (c.includes('system') || c.includes('util')) return 'System';
        return 'Workspace';
      };

      for (const app of filtered) {
        const bucket = mapCat(app.category);
        if (!groups.has(bucket)) groups.set(bucket, []);
        groups.get(bucket).push(app);
      }

      if (groups.size === 0) {
        const empty = el('div', '', `No apps match "${this._librarySearchQuery.trim()}"`);
        empty.style.cssText = 'grid-column:1/-1;text-align:center;padding:28px 12px;color:var(--vault-text-muted);font-size:13px;';
        foldersEl.appendChild(empty);
        return;
      }

      for (const [folderName, list] of groups.entries()) {
        const folder = el('div', 'vts-lib-folder');
        const fHead = el('div', 'vts-lib-folder-head');
        fHead.append(
          el('span', 'vts-lib-folder-name', folderName),
          el('span', 'vts-lib-folder-count', String(list.length))
        );
        const grid = el('div', 'vts-lib-folder-apps');
        for (const app of list) {
          const btn = el('button', 'vts-lib-app-btn');
          btn.type = 'button';
          const ico = el('span', 'vts-app-icon');
          renderIconInto(ico, app.icon || app.id, { size: 42, variant: 'tile' });
          btn.append(ico, el('span', 'vts-lib-app-label', app.name || app.id));
          btn.addEventListener('click', () => {
            soundEngine.playClick();
            this._launchOrFocusApp(app.id);
          });
          grid.appendChild(btn);
        }
        folder.append(fHead, grid);
        foldersEl.appendChild(folder);
      }
    };

    input.addEventListener('input', () => {
      this._librarySearchQuery = input.value;
      renderFolders();
    });

    renderFolders();
    slide.append(head, foldersEl);
    return slide;
  }

  _bindTileInteractions(btn, app, pageIdx, appIdx, iconSize) {
    let longPressTimer = 0;
    let startX = 0;
    let startY = 0;
    let dragging = false;
    let ghostEl = null;
    let edgeHoldTimer = 0;
    let edgeDir = 0;
    let currentPageIdx = pageIdx;
    let suppressClick = false;

    const clearEdgeHold = () => {
      if (edgeHoldTimer) {
        clearTimeout(edgeHoldTimer);
        edgeHoldTimer = 0;
      }
      edgeDir = 0;
      this._edgeLeftEl?.classList.remove('active');
      this._edgeRightEl?.classList.remove('active');
    };

    const startDrag = (e) => {
      dragging = true;
      suppressClick = true;
      btn.classList.add('is-drag-source');
      ghostEl = el('div', 'vts-app-drag-ghost');
      const ico = el('span', 'vts-app-icon');
      renderIconInto(ico, app.icon || app.id, { size: iconSize, variant: 'tile' });
      ghostEl.append(ico, el('span', 'vts-app-label', app.name || app.id));
      ghostEl.style.transform = `translate3d(${Math.round(e.clientX - iconSize / 2)}px, ${Math.round(e.clientY - iconSize / 2)}px, 0) scale(1.1)`;
      document.body.appendChild(ghostEl);
    };

    const onPointerMove = (e) => {
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!dragging) {
        if (Math.hypot(dx, dy) > 10) {
          clearTimeout(longPressTimer);
          if (this._homeEditMode) {
            startDrag(e);
          } else {
            cleanupListeners();
            return;
          }
        } else {
          return;
        }
      }

      if (ghostEl) {
        ghostEl.style.transform = `translate3d(${Math.round(e.clientX - iconSize / 2)}px, ${Math.round(e.clientY - iconSize / 2)}px, 0) scale(1.1)`;
      }

      // Highlight hovered drop target tile
      this._pagerEl?.querySelectorAll('.vts-app-tile.is-drop-over').forEach((n) => n.classList.remove('is-drop-over'));
      const under = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.vts-app-tile');
      if (under && under !== btn) {
        under.classList.add('is-drop-over');
      }

      // Edge-hold detection: left edge -> previous page; right edge -> next page or auto-create new page
      const vw = window.innerWidth || 390;
      const nextEdge = e.clientX < 40 ? -1 : (e.clientX > vw - 40 ? 1 : 0);
      if (nextEdge !== edgeDir) {
        clearEdgeHold();
        edgeDir = nextEdge;
        if (edgeDir === -1 && currentPageIdx > 0) {
          this._edgeLeftEl?.classList.add('active');
          edgeHoldTimer = setTimeout(() => {
            currentPageIdx = Math.max(0, currentPageIdx - 1);
            this._scrollToSlide(currentPageIdx + 1, true);
            soundEngine.playClick();
            clearEdgeHold();
          }, 440);
        } else if (edgeDir === 1) {
          this._edgeRightEl?.classList.add('active');
          edgeHoldTimer = setTimeout(() => {
            const pages = this._getNormalizedHomePages();
            if (currentPageIdx + 1 >= pages.length && pages.length < 10) {
              pages.push([]);
              this._saveHomePages(pages, { allowTrailingEmpty: true });
              this._renderAppGrid({ keepSlide: false });
            }
            currentPageIdx = Math.min(pages.length - 1, currentPageIdx + 1);
            this._scrollToSlide(currentPageIdx + 1, true);
            soundEngine.playClick();
            clearEdgeHold();
          }, 440);
        }
      }
    };

    const onPointerUp = (e) => {
      clearTimeout(longPressTimer);
      clearEdgeHold();
      cleanupListeners();

      if (!dragging) return;
      dragging = false;
      btn.classList.remove('is-drag-source');
      ghostEl?.remove();
      ghostEl = null;

      const overEl = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.vts-app-tile');
      this._pagerEl?.querySelectorAll('.vts-app-tile.is-drop-over').forEach((n) => n.classList.remove('is-drop-over'));

      const pages = this._getNormalizedHomePages();
      // Remove from source page
      for (const pg of pages) {
        const idx = pg.indexOf(app.id);
        if (idx !== -1) pg.splice(idx, 1);
      }

      if (overEl && overEl.dataset.appId && overEl.dataset.appId !== app.id) {
        const targetId = overEl.dataset.appId;
        let inserted = false;
        for (const pg of pages) {
          const tIdx = pg.indexOf(targetId);
          if (tIdx !== -1) {
            pg.splice(tIdx, 0, app.id);
            inserted = true;
            break;
          }
        }
        if (!inserted) {
          while (pages.length <= currentPageIdx) pages.push([]);
          pages[currentPageIdx].push(app.id);
        }
      } else {
        while (pages.length <= currentPageIdx) pages.push([]);
        pages[currentPageIdx].push(app.id);
      }

      // Overflow-spill any page exceeding slot cap cleanly onto next page
      const cap = this._getSlotsPerPage();
      for (let i = 0; i < pages.length; i++) {
        while (pages[i].length > cap) {
          const spilled = pages[i].pop();
          if (!pages[i + 1]) pages.push([]);
          pages[i + 1].unshift(spilled);
        }
      }

      this._saveHomePages(pages, { allowTrailingEmpty: this._homeEditMode });
      this._renderAppGrid({ targetSlide: currentPageIdx + 1 });
      soundEngine.playSnap?.();
    };

    const cleanupListeners = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };

    btn.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;
      startX = e.clientX;
      startY = e.clientY;
      currentPageIdx = pageIdx;
      suppressClick = false;

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);

      if (!this._homeEditMode) {
        longPressTimer = setTimeout(() => {
          soundEngine.playClick();
          this._setHomeEditMode(true);
          startDrag(e);
        }, 460);
      }
    });

    btn.addEventListener('click', (e) => {
      if (suppressClick || this._homeEditMode) {
        e.preventDefault();
        return;
      }
      soundEngine.playClick();
      this._launchOrFocusApp(app.id);
    });
  }

  _renderAppGrid({ targetSlide = null, keepSlide = true } = {}) {
    if (!this._pagerEl) return;
    const mode = deviceModeManager.getMode();
    const iconSize = mode === 'phone' ? 54 : 62;
    const allApps = this._getHomeApps();
    const byId = new Map(allApps.map((a) => [a.id, a]));
    const pages = this._getNormalizedHomePages();

    const prevSlide = targetSlide !== null
      ? targetSlide
      : (this._hasPositionedInitialSlide && keepSlide ? this._activeSlideIndex : 1);

    this._pagerEl.replaceChildren();

    // Slide 0: Today View (far left)
    this._todaySlideEl = this._buildTodaySlide();
    this._pagerEl.appendChild(this._todaySlideEl);

    // Slides 1..N: Zero-scroll App Pages
    pages.forEach((appIds, pageIdx) => {
      const slide = el('section', 'vts-home-slide vts-app-page-slide');
      slide.dataset.pageIndex = String(pageIdx);
      slide.setAttribute('aria-label', `Home screen page ${pageIdx + 1}`);
      const grid = el('div', 'vts-app-grid');

      appIds.forEach((id, appIdx) => {
        const app = byId.get(id);
        if (!app) return;
        const btn = el('button', 'vts-app-tile');
        btn.type = 'button';
        btn.dataset.appId = app.id;
        btn.dataset.pageIndex = String(pageIdx);
        const iconBox = el('span', 'vts-app-icon');
        renderIconInto(iconBox, app.icon || app.id, { size: iconSize, variant: 'tile' });
        const label = el('span', 'vts-app-label', app.name || app.id);
        btn.append(iconBox, label);
        this._bindTileInteractions(btn, app, pageIdx, appIdx, iconSize);
        grid.appendChild(btn);
      });

      slide.appendChild(grid);
      this._pagerEl.appendChild(slide);
    });

    // Slide N+1: App Library (far right)
    this._librarySlideEl = this._buildAppLibrarySlide(allApps);
    this._pagerEl.appendChild(this._librarySlideEl);

    // Build Interactive Page Dots (Today + Page 1..N + App Library)
    if (this._pageDotsEl) {
      this._pageDotsEl.replaceChildren();
      const totalSlides = pages.length + 2;
      for (let i = 0; i < totalSlides; i++) {
        const dot = el('button', 'vts-page-dot');
        dot.type = 'button';
        dot.setAttribute('role', 'tab');
        if (i === 0) {
          dot.classList.add('is-special');
          dot.title = 'Today Widgets';
          dot.setAttribute('aria-label', 'Today Widgets');
          dot.appendChild(createUiIconEl('layout', { size: 11 }));
        } else if (i === totalSlides - 1) {
          dot.classList.add('is-special');
          dot.title = 'App Library';
          dot.setAttribute('aria-label', 'App Library');
          dot.appendChild(createUiIconEl('grid', { size: 11 }));
        } else {
          dot.title = `Page ${i}`;
          dot.setAttribute('aria-label', `Home screen page ${i}`);
        }
        dot.addEventListener('click', () => {
          soundEngine.playClick();
          this._scrollToSlide(i, true);
        });
        this._pageDotsEl.appendChild(dot);
      }
    }

    // Snap cleanly to Page 1 on first load (or preserved slide on re-render)
    const clampedSlide = Math.max(0, Math.min(pages.length + 1, prevSlide));
    this._activeSlideIndex = clampedSlide;
    this._updatePageDotsActive();
    requestAnimationFrame(() => {
      this._scrollToSlide(clampedSlide, false);
      this._hasPositionedInitialSlide = true;
    });
  }

  _renderDock() {
    if (!this._dockEl) return;
    const mode = deviceModeManager.getMode();
    const studyMode = Boolean(settingsManager.get('studyMode'));
    const hidden = studyMode ? new Set(['games', 'ugs-hub']) : null;
    const allApps = new Map(
      (appRegistry.getAllApps?.() || [])
        .filter((a) => !hidden || !hidden.has(a.id))
        .map((a) => [a.id, a])
    );
    const openWins = windowManager.getAllWindows();
    const openByAppId = new Set(openWins.map((w) => w.appId));

    this._dockEl.replaceChildren();

    const pinnedIds = mode === 'phone' ? PHONE_DOCK_IDS : IPAD_DOCK_PINNED_IDS;
    const iconSize = mode === 'phone' ? 50 : 52;

    const addDockButton = (appId, { isRecent = false } = {}) => {
      const app = allApps.get(appId);
      if (!app) return;
      const btn = el('button', `vts-dock-btn${openByAppId.has(appId) ? ' is-open' : ''}${isRecent ? ' is-recent' : ''}`);
      btn.type = 'button';
      btn.title = app.name || appId;
      btn.setAttribute('aria-label', app.name || appId);
      const iconWrap = el('span', 'vts-dock-icon-wrap');
      renderIconInto(iconWrap, app.icon || appId, { size: iconSize, variant: 'tile' });
      btn.appendChild(iconWrap);
      if (openByAppId.has(appId)) {
        btn.appendChild(el('span', 'vts-dock-dot'));
      }
      btn.addEventListener('click', () => {
        soundEngine.playClick();
        this._dockEl.classList.remove('is-peeking');
        this._launchOrFocusApp(appId);
      });
      this._dockEl.appendChild(btn);
    };

    for (const id of pinnedIds) {
      addDockButton(id);
    }

    // iPadOS Floating Dock: Divider + up to 3 Recent/Open non-pinned apps + Switcher button
    if (mode === 'tablet') {
      const pinnedSet = new Set(pinnedIds);
      const recentApps = [];
      const seen = new Set();
      const sortedWins = [...openWins].sort((a, b) => (b.lastFocusedAt || b.zIndex || 0) - (a.lastFocusedAt || a.zIndex || 0));
      for (const w of sortedWins) {
        if (!pinnedSet.has(w.appId) && !seen.has(w.appId)) {
          seen.add(w.appId);
          recentApps.push(w.appId);
          if (recentApps.length >= 3) break;
        }
      }

      const sep = el('span', 'vts-dock-sep');
      sep.setAttribute('aria-hidden', 'true');
      this._dockEl.appendChild(sep);

      for (const id of recentApps) {
        addDockButton(id, { isRecent: true });
      }

      const swBtn = el('button', 'vts-dock-btn vts-dock-switcher-btn');
      swBtn.type = 'button';
      swBtn.title = 'App Switcher';
      swBtn.setAttribute('aria-label', 'Open App Switcher');
      swBtn.appendChild(createUiIconEl('layout', { size: 22 }));
      swBtn.addEventListener('click', () => {
        soundEngine.playClick();
        this._dockEl.classList.remove('is-peeking');
        this.toggleSwitcher();
      });
      this._dockEl.appendChild(swBtn);
    }
  }

  _launchOrFocusApp(appId) {
    const existing = windowManager.getWindowsByApp(appId);
    if (existing.length > 0) {
      const latest = [...existing].sort((a, b) => (b.lastFocusedAt || b.zIndex || 0) - (a.lastFocusedAt || a.zIndex || 0))[0];
      windowManager.focusWindow(latest.instanceId);
    } else {
      appRegistry.launch(appId);
    }
  }

  /* ---------------------------------------------------------------- */
  /*  3. Home Indicator Bar (Swipe-Up Home & Card/Grid Switcher)      */
  /* ---------------------------------------------------------------- */

  _buildHomeIndicator() {
    this._homeBarEl = el('div', 'vts-homebar');

    const pillBtn = el('button', 'vts-homebar-pill-hit');
    pillBtn.type = 'button';
    pillBtn.setAttribute('aria-label', 'Home or swipe up for App Switcher');
    pillBtn.appendChild(el('span', 'vts-homebar-pill'));

    // Subtle right-side switcher trigger (44px hit target) so desktop preview & quick tap both work effortlessly
    const swBtn = el('button', 'vts-homebar-switch');
    swBtn.type = 'button';
    swBtn.setAttribute('aria-label', 'Open App Switcher');
    swBtn.title = 'App Switcher';
    swBtn.appendChild(createUiIconEl('layout', { size: 13 }));
    swBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleSwitcher();
    });

    // Swipe-up gesture handling on Home Indicator
    let startY = 0;
    let startTime = 0;
    let pointerActive = false;

    pillBtn.addEventListener('pointerdown', (e) => {
      startY = e.clientY;
      startTime = Date.now();
      pointerActive = true;
      try { pillBtn.setPointerCapture(e.pointerId); } catch {}
    });

    pillBtn.addEventListener('pointerup', (e) => {
      if (!pointerActive) return;
      pointerActive = false;
      const dy = startY - e.clientY; // positive = dragged up
      const dt = Date.now() - startTime;

      if (this._controlCenterOpen || this._notifShadeOpen || this._spotlightOpen) {
        this.closeAllOverlays();
        return;
      }
      if (this._switcherOpen) {
        this.closeSwitcher();
        return;
      }

      // Swipe up & hold (or drag high > 70px) -> Open App Switcher
      if ((dy > 38 && dt > 220) || dy > 78) {
        this.openSwitcher();
        return;
      }

      // Quick swipe up or tap while in an app -> Go Home (or peek iPad Dock on gentle swipe)
      if (!windowManager.isTouchHomeActive()) {
        if (deviceModeManager.isTablet() && dy > 16 && dy <= 42 && !this._dockEl.classList.contains('is-peeking')) {
          this._peekIpadDock();
          return;
        }
        windowManager.goHome();
      } else if (dy > 24) {
        this.openSwitcher();
      }
    });

    this._homeBarEl.append(pillBtn, swBtn);
    this._root.appendChild(this._homeBarEl);
  }

  _peekIpadDock() {
    if (!this._dockEl) return;
    this._dockEl.classList.add('is-peeking');
    if (this._dockPeekTimer) clearTimeout(this._dockPeekTimer);
    this._dockPeekTimer = setTimeout(() => {
      this._dockEl?.classList.remove('is-peeking');
    }, 4500);
  }

  /* ---------------------------------------------------------------- */
  /*  4. Phone Card App Switcher & iPadOS Grid App Switcher           */
  /* ---------------------------------------------------------------- */

  _buildAppSwitcher() {
    this._switcherEl = el('section', 'vts-switcher');
    this._switcherEl.setAttribute('aria-label', 'App Switcher');
    this._switcherEl.addEventListener('click', (e) => {
      if (e.target === this._switcherEl) this.closeSwitcher();
    });
    this._root.appendChild(this._switcherEl);
  }

  toggleSwitcher() {
    if (this._switcherOpen) this.closeSwitcher();
    else this.openSwitcher();
  }

  openSwitcher() {
    this.closeAllOverlays({ keepSwitcher: true });
    this._switcherOpen = true;
    this._renderSwitcher();
    this._switcherEl.classList.add('open');
    soundEngine.playClick();
  }

  closeSwitcher() {
    this._switcherOpen = false;
    this._switcherEl?.classList.remove('open');
  }

  _renderSwitcher() {
    if (!this._switcherEl) return;
    const wins = windowManager.getAllWindows()
      .sort((a, b) => (b.lastFocusedAt || b.zIndex || 0) - (a.lastFocusedAt || a.zIndex || 0));
    const isTablet = deviceModeManager.isTablet();
    const tl = windowManager.getTabletLayout();

    this._switcherEl.replaceChildren();

    const header = el('div', 'vts-switcher-head');
    header.appendChild(el('span', 'vts-switcher-title', `${wins.length} Open ${wins.length === 1 ? 'App' : 'Apps'}`));

    const actions = el('div', 'vts-switcher-head-actions');
    if (wins.length > 0) {
      const clearBtn = el('button', 'vts-chip-btn', 'Clear All');
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', () => {
        for (const w of [...wins]) windowManager.closeWindow(w.instanceId);
        this.closeSwitcher();
      });
      actions.appendChild(clearBtn);
    }
    const doneBtn = el('button', 'vts-chip-btn primary', 'Home');
    doneBtn.type = 'button';
    doneBtn.addEventListener('click', () => {
      this.closeSwitcher();
      windowManager.goHome();
    });
    actions.appendChild(doneBtn);
    header.appendChild(actions);

    const deck = el('div', isTablet ? 'vts-switcher-grid' : 'vts-switcher-deck');

    if (wins.length === 0) {
      const empty = el('div', 'vts-switcher-empty');
      empty.append(
        createUiIconEl('layout', { size: 32 }),
        el('div', 'vts-switcher-empty-title', 'No open apps'),
        el('div', 'vts-switcher-empty-sub', 'Launch any app from the Home Screen to multitask.')
      );
      deck.appendChild(empty);
    } else {
      for (const win of wins) {
        const card = el('article', `vts-sw-card${win.isFocused ? ' is-focused' : ''}`);

        const top = el('div', 'vts-sw-card-head');
        const ident = el('div', 'vts-sw-card-ident');
        ident.append(
          createAppIconEl(win.icon || win.appId, { size: 22, variant: 'tile' }),
          el('span', 'vts-sw-card-title', win.title || win.appId)
        );

        const closeBtn = el('button', 'vts-sw-close');
        closeBtn.type = 'button';
        closeBtn.setAttribute('aria-label', `Close ${win.title}`);
        closeBtn.appendChild(createUiIconEl('close', { size: 14 }));
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          windowManager.closeWindow(win.instanceId);
          this._renderSwitcher();
        });
        top.append(ident, closeBtn);

        const preview = el('div', 'vts-sw-preview');
        preview.appendChild(createAppIconEl(win.icon || win.appId, { size: 54, variant: 'tile' }));
        if (win.subtitle) {
          preview.appendChild(el('div', 'vts-sw-preview-sub', win.subtitle));
        }

        // iPadOS badge & quick Split / Slide Over actions on each card
        if (isTablet) {
          let roleText = 'Active Window';
          if (tl.slideOverId === win.instanceId) roleText = 'Slide Over';
          else if (tl.mode === 'split' && (tl.primaryId === win.instanceId || tl.secondaryId === win.instanceId)) {
            roleText = 'In Split View';
          }
          preview.appendChild(el('div', 'vts-sw-role', roleText));
        }

        // Swipe up on a Phone card to dismiss/close it
        let cardStartY = 0;
        card.addEventListener('pointerdown', (e) => {
          cardStartY = e.clientY;
        });
        card.addEventListener('pointerup', (e) => {
          const dy = cardStartY - e.clientY;
          if (!isTablet && dy > 75) {
            windowManager.closeWindow(win.instanceId);
            this._renderSwitcher();
          }
        });

        card.addEventListener('click', () => {
          this.closeSwitcher();
          windowManager.focusWindow(win.instanceId);
        });

        card.append(top, preview);
        deck.appendChild(card);
      }
    }

    this._switcherEl.append(header, deck);
  }

  /* ---------------------------------------------------------------- */
  /*  5. iPadOS Split View Divider & Multitasking Popover (•••)       */
  /* ---------------------------------------------------------------- */

  _buildSplitDivider() {
    this._splitDividerEl = el('div', 'vts-split-divider');
    this._splitDividerEl.setAttribute('role', 'separator');
    this._splitDividerEl.setAttribute('aria-orientation', 'vertical');
    this._splitDividerEl.setAttribute('aria-label', 'Resize Split View');
    this._splitDividerEl.appendChild(el('span', 'vts-split-handle'));

    let dragging = false;
    this._splitDividerEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dragging = true;
      document.body.classList.add('is-dragging-window');
      try { this._splitDividerEl.setPointerCapture(e.pointerId); } catch {}
    });

    this._splitDividerEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const rect = windowManager.getTouchWorkspaceRect();
      const ratio = (e.clientX - rect.x) / Math.max(1, rect.width);
      windowManager.setSplitRatio(ratio);
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      document.body.classList.remove('is-dragging-window');
    };
    this._splitDividerEl.addEventListener('pointerup', endDrag);
    this._splitDividerEl.addEventListener('pointercancel', endDrag);

    this._root.appendChild(this._splitDividerEl);
  }

  _buildIpadMenu() {
    this._ipadMenuEl = el('div', 'vts-ipad-menu');
    this._ipadMenuEl.setAttribute('role', 'dialog');
    this._ipadMenuEl.setAttribute('aria-label', 'iPadOS Multitasking Options');
    this._root.appendChild(this._ipadMenuEl);

    document.addEventListener('pointerdown', (e) => {
      if (this._ipadMenuState && !this._ipadMenuEl.contains(e.target) && !e.target.closest('.vault-ipad-pill-btn')) {
        this._closeIpadMenu();
      }
    });
  }

  _openIpadMenu(instanceId, anchorEl) {
    if (this._ipadMenuState?.instanceId === instanceId) {
      this._closeIpadMenu();
      return;
    }
    this._ipadMenuState = { instanceId, pickingSplit: false };
    this._renderIpadMenu(anchorEl);
  }

  _closeIpadMenu() {
    this._ipadMenuState = null;
    this._ipadMenuEl?.classList.remove('open');
  }

  _renderIpadMenu(anchorEl) {
    if (!this._ipadMenuState || !this._ipadMenuEl) return;
    const { instanceId, pickingSplit } = this._ipadMenuState;
    const tl = windowManager.getTabletLayout();
    const isSlide = tl.slideOverId === instanceId;
    const isSplit = tl.mode === 'split' && (tl.primaryId === instanceId || tl.secondaryId === instanceId);

    this._ipadMenuEl.replaceChildren();

    if (!pickingSplit) {
      const row = el('div', 'vts-ipad-menu-row');

      const makeBtn = (label, icon, active, onClick) => {
        const b = el('button', `vts-ipad-menu-btn${active ? ' active' : ''}`);
        b.type = 'button';
        b.append(createUiIconEl(icon, { size: 17 }), el('span', '', label));
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          onClick();
        });
        return b;
      };

      row.append(
        makeBtn('Full Screen', 'maximize', tl.mode === 'full' && tl.primaryId === instanceId && !isSlide, () => {
          windowManager.setTabletFull(instanceId);
          this._closeIpadMenu();
        }),
        makeBtn('Split View', 'layout', isSplit, () => {
          this._ipadMenuState.pickingSplit = true;
          this._renderIpadMenu(anchorEl);
        }),
        makeBtn(isSlide ? 'Hide Slide' : 'Slide Over', 'external', isSlide, () => {
          if (isSlide) windowManager.dismissSlideOver();
          else windowManager.openSlideOver(instanceId, 'right');
          this._closeIpadMenu();
        }),
        makeBtn('Close', 'close', false, () => {
          windowManager.closeWindow(instanceId);
          this._closeIpadMenu();
        })
      );

      this._ipadMenuEl.appendChild(row);

      if (isSplit) {
        const extra = el('div', 'vts-ipad-menu-extra');
        const swapBtn = el('button', 'vts-chip-btn', 'Swap Left / Right');
        swapBtn.type = 'button';
        swapBtn.addEventListener('click', () => {
          windowManager.swapSplitView();
          this._closeIpadMenu();
        });
        extra.appendChild(swapBtn);
        this._ipadMenuEl.appendChild(extra);
      } else if (isSlide) {
        const extra = el('div', 'vts-ipad-menu-extra');
        const nextSide = tl.slideOverSide === 'right' ? 'left' : 'right';
        const sideBtn = el('button', 'vts-chip-btn', `Dock Slide Over ${nextSide === 'left' ? 'Left' : 'Right'}`);
        sideBtn.type = 'button';
        sideBtn.addEventListener('click', () => {
          windowManager.openSlideOver(instanceId, nextSide);
          this._closeIpadMenu();
        });
        extra.appendChild(sideBtn);
        this._ipadMenuEl.appendChild(extra);
      }
    } else {
      // Split View second app picker
      const head = el('div', 'vts-ipad-split-head');
      head.appendChild(el('span', '', 'Choose app for Split View'));
      const backBtn = el('button', 'vts-chip-btn', 'Back');
      backBtn.type = 'button';
      backBtn.addEventListener('click', () => {
        this._ipadMenuState.pickingSplit = false;
        this._renderIpadMenu(anchorEl);
      });
      head.appendChild(backBtn);

      const list = el('div', 'vts-ipad-split-grid');
      const openOthers = windowManager.getAllWindows().filter((w) => w.instanceId !== instanceId);
      const seenAppIds = new Set();

      for (const w of openOthers) {
        seenAppIds.add(w.appId);
        const item = el('button', 'vts-ipad-split-item');
        item.type = 'button';
        item.append(
          createAppIconEl(w.icon || w.appId, { size: 30, variant: 'tile' }),
          el('span', '', w.title || w.appId)
        );
        item.addEventListener('click', () => {
          windowManager.enterSplitView(instanceId, w.instanceId, 0.5);
          this._closeIpadMenu();
        });
        list.appendChild(item);
      }

      for (const app of this._getHomeApps().slice(0, 9)) {
        if (seenAppIds.has(app.id)) continue;
        const item = el('button', 'vts-ipad-split-item');
        item.type = 'button';
        item.append(
          createAppIconEl(app.icon || app.id, { size: 30, variant: 'tile' }),
          el('span', '', app.name || app.id)
        );
        item.addEventListener('click', () => {
          const newId = appRegistry.launch(app.id);
          if (newId && newId !== instanceId) {
            windowManager.enterSplitView(instanceId, newId, 0.5);
          }
          this._closeIpadMenu();
        });
        list.appendChild(item);
      }

      this._ipadMenuEl.append(head, list);
    }

    this._ipadMenuEl.classList.add('open');
    if (anchorEl) {
      const r = anchorEl.getBoundingClientRect();
      const menuW = this._ipadMenuEl.offsetWidth || 310;
      const left = Math.max(12, Math.min(window.innerWidth - menuW - 12, r.left + r.width / 2 - menuW / 2));
      this._ipadMenuEl.style.left = `${Math.round(left)}px`;
      this._ipadMenuEl.style.top = `${Math.round(r.bottom + 8)}px`;
    }
  }

  /* ---------------------------------------------------------------- */
  /*  6. Glass Tile Control Center (Phone & iPadOS)                   */
  /* ---------------------------------------------------------------- */

  _buildControlCenter() {
    this._controlCenterEl = el('section', 'vts-sheet vts-cc');
    this._controlCenterEl.setAttribute('aria-label', 'Control Center');
    this._controlCenterEl.addEventListener('click', (e) => {
      if (e.target === this._controlCenterEl) this.closeControlCenter();
    });
    this._root.appendChild(this._controlCenterEl);
  }

  toggleControlCenter() {
    if (this._controlCenterOpen) this.closeControlCenter();
    else this.openControlCenter();
  }

  openControlCenter() {
    this.closeAllOverlays({ keepCC: true });
    this._controlCenterOpen = true;
    this._renderControlCenter();
    this._controlCenterEl.classList.add('open');
    soundEngine.playClick();
  }

  closeControlCenter() {
    this._controlCenterOpen = false;
    this._controlCenterEl?.classList.remove('open');
  }

  _renderControlCenter() {
    if (!this._controlCenterEl) return;
    const s = settingsManager.getAll();
    const themeMeta = THEMES.find((t) => t.id === s.theme) || THEMES[0];
    const accentHex = settingsManager.getActiveAccentHex();
    const pref = deviceModeManager.getPreference();
    const isFs = Boolean(document.fullscreenElement);

    this._controlCenterEl.replaceChildren();
    const inner = el('div', 'vts-cc-inner');

    const head = el('div', 'vts-sheet-head');
    head.appendChild(el('span', 'vts-sheet-title', 'Control Center'));
    const closeBtn = el('button', 'vts-chip-btn', 'Done');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', () => this.closeControlCenter());
    head.appendChild(closeBtn);

    // Quick Glass Tiles Grid
    const grid = el('div', 'vts-cc-grid');

    const addTile = ({ label, sub, icon, active = false, customIcon = null, onClick }) => {
      const btn = el('button', `vts-cc-tile${active ? ' active' : ''}`);
      btn.type = 'button';
      const iconEl = el('span', 'vts-cc-tile-icon');
      if (customIcon) iconEl.appendChild(customIcon);
      else iconEl.appendChild(createUiIconEl(icon, { size: 20 }));
      btn.append(iconEl, el('span', 'vts-cc-tile-label', label), el('span', 'vts-cc-tile-sub', sub));
      btn.addEventListener('click', onClick);
      grid.appendChild(btn);
    };

    addTile({
      label: 'Theme',
      sub: themeMeta.shortLabel,
      icon: s.theme === 'light' ? 'sun' : 'moon',
      active: true,
      onClick: () => {
        const idx = THEMES.findIndex((t) => t.id === s.theme);
        settingsManager.set('theme', THEMES[(idx + 1) % THEMES.length].id);
        soundEngine.playToggle(true);
      }
    });

    const accentDot = el('span', 'vts-cc-accent-dot');
    accentDot.style.background = accentHex;
    addTile({
      label: 'Accent',
      sub: s.accent === 'custom' ? 'Custom' : (ACCENTS.find((a) => a.id === s.accent)?.name?.split(' ').pop() || 'Violet'),
      customIcon: accentDot,
      onClick: () => {
        const idx = ACCENTS.findIndex((a) => a.id === s.accent);
        settingsManager.set('accent', ACCENTS[(idx + 1) % ACCENTS.length].id);
        soundEngine.playClick();
      }
    });

    addTile({
      label: 'Sounds',
      sub: s.soundEnabled !== false ? 'On' : 'Muted',
      icon: s.soundEnabled !== false ? 'volume' : 'volume-x',
      active: s.soundEnabled !== false,
      onClick: () => {
        const next = s.soundEnabled === false;
        settingsManager.set('soundEnabled', next);
        if (next) soundEngine.playToggle(true);
      }
    });

    addTile({
      label: 'Quiet',
      sub: s.dndEnabled ? 'DND On' : 'Alerts On',
      icon: s.dndEnabled ? 'bell-off' : 'bell',
      active: Boolean(s.dndEnabled),
      onClick: () => {
        const next = !s.dndEnabled;
        settingsManager.set('dndEnabled', next);
        soundEngine.playToggle(next);
      }
    });

    addTile({
      label: 'Motion',
      sub: s.reducedMotion ? 'Reduced' : 'Full',
      icon: 'bolt',
      active: Boolean(s.reducedMotion),
      onClick: () => {
        const next = !s.reducedMotion;
        settingsManager.set('reducedMotion', next);
        soundEngine.playToggle(next);
      }
    });

    addTile({
      label: 'Screen',
      sub: isFs ? 'Fullscreen' : 'Windowed',
      icon: 'maximize',
      active: isFs,
      onClick: () => {
        soundEngine.playClick();
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
        else document.exitFullscreen?.().catch(() => {});
        this.closeControlCenter();
      }
    });

    const vizShortLabels = { bars: 'Bars', halo: 'Halo', ribbons: 'Ribbons', aurora: 'Aurora' };
    const vizOn = Boolean(s.bgVisualizerEnabled);
    addTile({
      label: 'Visualizer',
      sub: vizOn ? (vizShortLabels[s.bgVisualizerStyle] || 'Bars') : 'Off',
      icon: 'waveform',
      active: vizOn,
      onClick: () => {
        const next = !s.bgVisualizerEnabled;
        settingsManager.set('bgVisualizerEnabled', next);
        soundEngine.playToggle(next);
      }
    });

    // Vault Music Now Playing Tile (synced globally across OS)
    const ms = musicEngine.getState();
    const tr = ms.currentTrack;
    const mediaTile = el('div', 'vts-cc-panel vts-cc-media');
    const mediaMeta = el('div', 'vts-cc-media-meta');
    mediaMeta.style.cursor = 'pointer';
    mediaMeta.addEventListener('click', () => {
      this.closeControlCenter();
      this._launchOrFocusApp('music');
    });
    mediaMeta.append(
      el('div', 'vts-cc-panel-kicker', ms.needsResume ? 'Tap to Resume' : 'Vault Music'),
      el('div', 'vts-cc-media-title', tr?.title || 'Vault Music'),
      el('div', 'vts-cc-media-sub', ms.radioStatus === 'offline' ? 'Station offline' : (ms.isPlaying ? (tr?.artist || 'Playing') : (tr?.artist || 'Paused')))
    );
    const mediaBtns = el('div', 'vts-cc-media-btns');
    const mPrev = el('button', 'vts-chip-btn', 'Prev');
    mPrev.type = 'button';
    mPrev.addEventListener('click', () => {
      musicEngine.prev();
      this._renderControlCenter();
    });
    const mPlay = el('button', 'vts-chip-btn primary', ms.needsResume ? 'Resume' : (ms.isPlaying ? 'Pause' : 'Play'));
    mPlay.type = 'button';
    mPlay.addEventListener('click', () => {
      if (ms.needsResume) musicEngine.resume();
      else if (ms.radioStatus === 'offline') musicEngine.retryCurrentTrack();
      else musicEngine.togglePlay();
      this._renderControlCenter();
    });
    const mNext = el('button', 'vts-chip-btn', 'Next');
    mNext.type = 'button';
    mNext.addEventListener('click', () => {
      musicEngine.next();
      this._renderControlCenter();
    });
    mediaBtns.append(mPrev, mPlay, mNext);
    mediaTile.append(mediaMeta, mediaBtns);

    // Brightness & Night Light Sliders
    const sliders = el('div', 'vts-cc-panel vts-cc-sliders');
    const makeSlider = (label, min, max, value, suffix, onInput) => {
      const row = el('div', 'vts-cc-slider-row');
      const top = el('div', 'vts-cc-slider-top');
      const valEl = el('strong', '', `${value}${suffix}`);
      top.append(el('span', '', label), valEl);
      const input = document.createElement('input');
      input.type = 'range';
      input.className = 'vts-cc-range';
      input.min = String(min);
      input.max = String(max);
      input.value = String(value);
      input.addEventListener('input', () => {
        valEl.textContent = `${input.value}${suffix}`;
        onInput(Number(input.value));
      });
      row.append(top, input);
      return row;
    };
    sliders.append(
      makeSlider('Brightness', 35, 100, Number(s.brightness ?? 100), '%', (v) => settingsManager.set('brightness', v)),
      makeSlider('Night Light', 0, 80, Number(s.nightLight ?? 0), '%', (v) => settingsManager.set('nightLight', v))
    );

    // Interface Mode Switcher (so desktop users testing Phone/iPadOS can switch back in 1 tap)
    const modePanel = el('div', 'vts-cc-panel');
    modePanel.appendChild(el('div', 'vts-cc-panel-kicker', 'Interface Mode'));
    const seg = el('div', 'vts-mode-seg');
    for (const m of SHELL_MODES) {
      const b = el('button', `vts-mode-seg-btn${pref === m.id ? ' active' : ''}`, m.label);
      b.type = 'button';
      b.addEventListener('click', () => {
        soundEngine.playClick();
        deviceModeManager.setModePreference(m.id);
        if (m.id === 'desktop') this.closeControlCenter();
        else this._renderControlCenter();
      });
      seg.appendChild(b);
    }
    modePanel.appendChild(seg);

    // Footer actions: Lock & Settings
    const foot = el('div', 'vts-cc-foot');
    const lockBtn = el('button', 'vts-chip-btn');
    lockBtn.type = 'button';
    lockBtn.append(createUiIconEl('lock', { size: 14 }), el('span', '', 'Lock Screen'));
    lockBtn.addEventListener('click', () => {
      this.closeControlCenter();
      window.authSystem?.lockScreen?.();
    });
    const setBtn = el('button', 'vts-chip-btn');
    setBtn.type = 'button';
    setBtn.append(createUiIconEl('settings', { size: 14 }), el('span', '', 'Settings'));
    setBtn.addEventListener('click', () => {
      this.closeControlCenter();
      this._launchOrFocusApp('settings');
    });
    foot.append(lockBtn, setBtn);

    inner.append(head, grid, mediaTile, sliders, modePanel, foot);
    this._controlCenterEl.appendChild(inner);
  }

  /* ---------------------------------------------------------------- */
  /*  7. Notification Shade (Phone & iPadOS)                          */
  /* ---------------------------------------------------------------- */

  _buildNotificationShade() {
    this._notifShadeEl = el('section', 'vts-sheet vts-shade');
    this._notifShadeEl.setAttribute('aria-label', 'Notification Shade');
    this._notifShadeEl.addEventListener('click', (e) => {
      if (e.target === this._notifShadeEl) this.closeNotificationShade();
    });
    this._root.appendChild(this._notifShadeEl);
  }

  toggleNotificationShade() {
    if (this._notifShadeOpen) this.closeNotificationShade();
    else this.openNotificationShade();
  }

  openNotificationShade() {
    this.closeAllOverlays({ keepShade: true });
    this._notifShadeOpen = true;
    this._renderNotificationShade();
    this._notifShadeEl.classList.add('open');
    soundEngine.playClick();
  }

  closeNotificationShade() {
    this._notifShadeOpen = false;
    this._notifShadeEl?.classList.remove('open');
  }

  _updateShadeClock() {
    const timeEl = this._notifShadeEl?.querySelector('.vts-shade-time');
    const dateEl = this._notifShadeEl?.querySelector('.vts-shade-date');
    if (!timeEl) return;
    const now = new Date();
    const use24 = Boolean(settingsManager.get('clock24h'));
    timeEl.textContent = now.toLocaleTimeString([], {
      hour: use24 ? '2-digit' : 'numeric',
      minute: '2-digit',
      hour12: !use24
    });
    if (dateEl) {
      dateEl.textContent = now.toLocaleDateString([], {
        weekday: 'long',
        month: 'long',
        day: 'numeric'
      });
    }
  }

  _renderNotificationShade() {
    if (!this._notifShadeEl) return;
    const history = [...notificationManager.getHistory()].reverse();
    const social = socialService.getSnapshot();
    const isDnd = Boolean(settingsManager.get('dndEnabled'));
    const use24 = Boolean(settingsManager.get('clock24h'));

    this._notifShadeEl.replaceChildren();
    const inner = el('div', 'vts-shade-inner');

    const clockBlock = el('div', 'vts-shade-clock');
    clockBlock.append(
      el('div', 'vts-shade-date', ''),
      el('div', 'vts-shade-time', '')
    );

    const bar = el('div', 'vts-sheet-head');
    bar.appendChild(el('span', 'vts-sheet-title', 'Notifications'));
    const actions = el('div', 'vts-switcher-head-actions');
    const dndBtn = el('button', `vts-chip-btn${isDnd ? ' primary' : ''}`, isDnd ? 'DND On' : 'DND Off');
    dndBtn.type = 'button';
    dndBtn.addEventListener('click', () => {
      settingsManager.set('dndEnabled', !isDnd);
      this._renderNotificationShade();
    });
    if (history.length > 0) {
      const clearBtn = el('button', 'vts-chip-btn', 'Clear All');
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', () => {
        notificationManager.clearHistory();
        this._renderNotificationShade();
        this._updateStatusIcons();
      });
      actions.appendChild(clearBtn);
    }
    const doneBtn = el('button', 'vts-chip-btn', 'Close');
    doneBtn.type = 'button';
    doneBtn.addEventListener('click', () => this.closeNotificationShade());
    actions.append(dndBtn, doneBtn);
    bar.appendChild(actions);

    const list = el('div', 'vts-shade-list');

    // Social Requests & Nudges
    for (const req of social.incomingRequests.slice(0, 4)) {
      const card = el('div', 'vts-notif-card');
      const body = el('div', 'vts-notif-card-body');
      body.append(
        el('div', 'vts-notif-card-title', `Friend Request · @${req.fromUsername}`),
        el('div', 'vts-notif-card-msg', 'Wants to connect on VaultOS')
      );
      const acc = el('button', 'vts-chip-btn primary', 'Accept');
      acc.type = 'button';
      acc.addEventListener('click', async () => {
        await socialService.acceptFriendRequest(req.fromUid);
        this._renderNotificationShade();
      });
      card.append(body, acc);
      list.appendChild(card);
    }

    for (const n of social.nudges.slice(0, 4)) {
      const card = el('div', 'vts-notif-card');
      const body = el('div', 'vts-notif-card-body');
      body.append(
        el('div', 'vts-notif-card-title', `@${n.fromUsername}`),
        el('div', 'vts-notif-card-msg', n.type === 'invite' ? `Invited you to ${n.title || 'an app'}` : 'Waved at you!')
      );
      if (n.type === 'invite' && isSafeHttpUrl(n.url)) {
        const joinBtn = el('button', 'vts-chip-btn primary', 'Join');
        joinBtn.type = 'button';
        joinBtn.addEventListener('click', () => {
          socialService.joinActivityUrl(n.url, n.title || 'App', 'game');
          socialService.dismissNudge(n.id);
          this.closeNotificationShade();
        });
        card.append(body, joinBtn);
      } else {
        const dis = el('button', 'vts-chip-btn', 'Dismiss');
        dis.type = 'button';
        dis.addEventListener('click', () => {
          socialService.dismissNudge(n.id);
          this._renderNotificationShade();
        });
        card.append(body, dis);
      }
      list.appendChild(card);
    }

    // System Notifications
    for (const item of history) {
      const card = el('div', 'vts-notif-card');
      const body = el('div', 'vts-notif-card-body');
      const topRow = el('div', 'vts-notif-card-top');
      topRow.append(
        el('strong', 'vts-notif-card-title', item.title),
        el('span', 'vts-notif-card-time', new Date(item.time).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          hour12: !use24
        }))
      );
      body.append(topRow, el('div', 'vts-notif-card-msg', item.message));
      card.appendChild(body);
      list.appendChild(card);
    }

    if (list.childElementCount === 0) {
      const empty = el('div', 'vts-switcher-empty');
      empty.append(
        createUiIconEl('bell', { size: 28 }),
        el('div', 'vts-switcher-empty-title', 'All Caught Up'),
        el('div', 'vts-switcher-empty-sub', 'Notifications and friend invites appear here.')
      );
      list.appendChild(empty);
    }

    inner.append(clockBlock, bar, list);
    this._notifShadeEl.appendChild(inner);
    this._updateShadeClock();
  }

  /* ---------------------------------------------------------------- */
  /*  8. Pull-Down Spotlight Search                                   */
  /* ---------------------------------------------------------------- */

  _buildSpotlight() {
    this._spotlightEl = el('section', 'vts-sheet vts-spotlight');
    this._spotlightEl.setAttribute('aria-label', 'Spotlight Search');
    this._spotlightEl.addEventListener('click', (e) => {
      if (e.target === this._spotlightEl) this.closeSpotlight();
    });

    const inner = el('div', 'vts-spot-inner');
    const bar = el('div', 'vts-spot-bar');
    bar.appendChild(createUiIconEl('search', { size: 17 }));

    this._spotInput = document.createElement('input');
    this._spotInput.type = 'search';
    this._spotInput.className = 'vts-spot-input';
    this._spotInput.placeholder = 'Search apps, files, settings, or web...';
    this._spotInput.addEventListener('input', () => this._renderSpotlightResults());
    this._spotInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.closeSpotlight();
      if (e.key === 'Enter') {
        const first = this._spotResults.querySelector('.vts-spot-item');
        if (first) first.click();
      }
    });

    const cancelBtn = el('button', 'vts-chip-btn', 'Cancel');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => this.closeSpotlight());

    bar.append(this._spotInput, cancelBtn);
    this._spotResults = el('div', 'vts-spot-results');

    inner.append(bar, this._spotResults);
    this._spotlightEl.appendChild(inner);
    this._root.appendChild(this._spotlightEl);
  }

  openSpotlight() {
    this.closeAllOverlays({ keepSpot: true });
    this._spotlightOpen = true;
    this._spotInput.value = '';
    this._spotlightEl.classList.add('open');
    this._renderSpotlightResults();
    setTimeout(() => this._spotInput?.focus(), 60);
    soundEngine.playClick();
  }

  closeSpotlight() {
    this._spotlightOpen = false;
    this._spotlightEl?.classList.remove('open');
  }

  async _renderSpotlightResults() {
    if (!this._spotResults) return;
    const seq = (this._spotSeq = (this._spotSeq || 0) + 1);
    const rawQuery = (this._spotInput?.value || '').trim();
    const q = rawQuery.toLowerCase();
    this._spotResults.replaceChildren();

    const apps = this._getHomeApps().filter((a) => !q || (a.name || a.id).toLowerCase().includes(q) || a.id.includes(q));

    if (apps.length > 0) {
      this._spotResults.appendChild(el('div', 'vts-spot-kicker', q ? 'Applications' : 'Suggested Apps'));
      const grid = el('div', 'vts-spot-app-row');
      for (const app of apps.slice(0, 8)) {
        const item = el('button', 'vts-spot-item vts-spot-app');
        item.type = 'button';
        item.append(
          createAppIconEl(app.icon || app.id, { size: 42, variant: 'tile' }),
          el('span', '', app.name || app.id)
        );
        item.addEventListener('click', () => {
          this.closeSpotlight();
          this._launchOrFocusApp(app.id);
        });
        grid.appendChild(item);
      }
      this._spotResults.appendChild(grid);
    }

    if (q) {
      // Quick Web Search in Vault Browser
      const filesSlot = el('div', 'vts-spot-files-slot');
      this._spotResults.appendChild(filesSlot);

      this._spotResults.appendChild(el('div', 'vts-spot-kicker', 'Web Search'));
      const webRow = el('button', 'vts-spot-item vts-spot-row');
      webRow.type = 'button';
      webRow.append(
        createUiIconEl('globe', { size: 16 }),
        el('span', 'vts-spot-row-title', `Search web for "${rawQuery}"`),
        el('span', 'vts-spot-row-meta', 'Vault Browser')
      );
      webRow.addEventListener('click', () => {
        this.closeSpotlight();
        appRegistry.launch('browser', { url: `https://duckduckgo.com/?q=${encodeURIComponent(rawQuery)}`, title: rawQuery });
      });
      this._spotResults.appendChild(webRow);

      // Async VirtualFS file lookup
      const fileHits = [];
      for (const dir of ['/Desktop', '/Documents', '/Documents/Notes', '/Downloads']) {
        try {
          const entries = (await virtualFS.list?.(dir)) || [];
          for (const entry of entries) {
            if ((entry.name || '').toLowerCase().includes(q)) {
              fileHits.push({ ...entry, dir });
            }
          }
        } catch {}
      }
      if (seq !== this._spotSeq) return;

      if (fileHits.length > 0) {
        filesSlot.appendChild(el('div', 'vts-spot-kicker', 'Files'));
        for (const f of fileHits.slice(0, 5)) {
          const row = el('button', 'vts-spot-item vts-spot-row');
          row.type = 'button';
          row.append(
            createUiIconEl(f.type === 'dir' ? 'folder' : 'file-text', { size: 16 }),
            el('span', 'vts-spot-row-title', f.name),
            el('span', 'vts-spot-row-meta', f.dir)
          );
          row.addEventListener('click', () => {
            this.closeSpotlight();
            appRegistry.launch('file-explorer', { path: f.dir });
          });
          filesSlot.appendChild(row);
        }
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /*  9. Global Listeners & Synchronization                           */
  /* ---------------------------------------------------------------- */

  closeAllOverlays({ keepSwitcher = false, keepCC = false, keepShade = false, keepSpot = false } = {}) {
    if (!keepSwitcher) this.closeSwitcher();
    if (!keepCC) this.closeControlCenter();
    if (!keepShade) this.closeNotificationShade();
    if (!keepSpot) this.closeSpotlight();
    this._closeIpadMenu();
  }

  _bindGlobalEvents() {
    store.on('shell:modeChanged', () => {
      this.closeAllOverlays();
      this._syncAll();
    });

    store.on('touch:layoutChanged', (detail) => {
      this._syncWorkspaceChrome(detail);
    });

    store.on('ipad:multitaskMenu', ({ instanceId, anchorEl }) => {
      if (deviceModeManager.isTablet()) {
        this._openIpadMenu(instanceId, anchorEl);
      }
    });

    store.on('window:created', () => {
      this._renderDock();
      if (this._switcherOpen) this._renderSwitcher();
    });
    store.on('window:closed', () => {
      this._renderDock();
      if (this._switcherOpen) this._renderSwitcher();
    });
    store.on('window:focused', () => {
      this._renderDock();
      if (this._switcherOpen) this._renderSwitcher();
    });

    store.on('settings:changed', ({ key } = {}) => {
      this._updateStatusClock();
      this._updateStatusIcons();
      this._widgetDeck?.updateClock();
      if (key === 'studyMode' || key === 'mobileHomePages' || key === 'showDebugAppOnDesktop' || key === null) {
        this._renderAppGrid();
        this._renderDock();
      }
      if (this._controlCenterOpen) this._renderControlCenter();
      if (this._notifShadeOpen) this._renderNotificationShade();
    });
    const refreshTouchApps = () => {
      this._renderAppGrid();
      this._renderDock();
    };
    store.on('packages:changed', refreshTouchApps);
    store.on('app:registered', refreshTouchApps);
    store.on('app:unregistered', refreshTouchApps);

    store.on('notify', () => {
      const hist = notificationManager.getHistory();
      if (hist.length > this._lastNotifCount) {
        this._lastNotifCount = hist.length;
      }
      this._updateStatusIcons();
      if (this._notifShadeOpen) this._renderNotificationShade();
    });

    musicEngine.subscribe(() => {
      if (this._controlCenterOpen) this._renderControlCenter();
    });

    socialService.subscribe(() => {
      this._updateStatusIcons();
      if (this._notifShadeOpen) this._renderNotificationShade();
    });

    window.addEventListener('online', () => this._updateStatusIcons());
    window.addEventListener('offline', () => this._updateStatusIcons());

    // Keep notification indicator & shade synced on direct NotificationManager calls
    const origNotify = notificationManager.notify.bind(notificationManager);
    notificationManager.notify = (payload) => {
      const id = origNotify(payload);
      const hist = notificationManager.getHistory();
      this._lastNotifCount = hist.length;
      this._updateStatusIcons();
      if (this._notifShadeOpen) this._renderNotificationShade();
      return id;
    };

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && deviceModeManager.isTouchShell()) {
        this.closeAllOverlays();
      }
    });
  }

  _syncAll() {
    this._renderAppGrid();
    this._renderDock();
    this._updateStatusClock();
    this._updateStatusIcons();
    this._syncWorkspaceChrome({
      mode: deviceModeManager.getMode(),
      homeActive: windowManager.isTouchHomeActive(),
      tabletLayout: windowManager.getTabletLayout()
    });
  }

  _syncWorkspaceChrome(detail = {}) {
    const mode = detail.mode || deviceModeManager.getMode();
    const homeActive = detail.homeActive ?? windowManager.isTouchHomeActive();

    if (this._homeEl) {
      this._homeEl.classList.toggle('is-hidden', !homeActive);
    }
    if (this._dockEl) {
      const hideDock = mode === 'phone' ? !homeActive : !homeActive;
      this._dockEl.classList.toggle('is-hidden', hideDock);
    }

    // Position iPadOS Split View divider
    if (this._splitDividerEl) {
      const tl = detail.tabletLayout || windowManager.getTabletLayout();
      const showDivider = mode === 'tablet' && !homeActive && tl.mode === 'split' && tl.primaryId && tl.secondaryId;
      this._splitDividerEl.classList.toggle('active', Boolean(showDivider));
      if (showDivider) {
        const rect = detail.workspaceRect || windowManager.getTouchWorkspaceRect();
        const x = detail.splitDividerX ?? Math.round(rect.x + rect.width * (tl.splitRatio || 0.5));
        this._splitDividerEl.style.left = `${Math.round(x - 16)}px`;
        this._splitDividerEl.style.top = `${Math.round(rect.y + 4)}px`;
        this._splitDividerEl.style.height = `${Math.max(200, Math.round(rect.height - 8))}px`;
      }
    }
  }
}

const touchShell = new TouchShell();
if (typeof window !== 'undefined') {
  window.VaultTouchShell = touchShell;
}
export default touchShell;
