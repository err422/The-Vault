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

import store from '../../core/Store.js';
import appRegistry from '../../core/AppRegistry.js';
import windowManager from '../../core/WindowManager.js';
import settingsManager, { THEMES, ACCENTS } from '../../core/SettingsManager.js';
import deviceModeManager, { SHELL_MODES } from '../../core/DeviceModeManager.js';
import notificationManager from '../../core/NotificationManager.js';
import soundEngine from '../../core/SoundEngine.js';
import musicEngine from '../../core/MusicEngine.js';
import virtualFS from '../../core/VirtualFS.js';
import socialService from '../../services/SocialService.js';
import { createAppIconEl, createUiIconEl, renderIconInto } from '../IconRegistry.js';
import { TouchWidgetDeck } from '../TouchWidgets.js';

import { PHONE_DOCK_IDS, IPAD_DOCK_PINNED_IDS, HOME_APP_ORDER, el } from './constants.js';

class _Mixin {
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
    const hidden = studyMode ? new Set(['games', 'ugs-hub', 'obsidian-casino', 'vault-versus']) : null;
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
        if (c.includes('social')) return 'Social';
        if (c.includes('personal') || c.includes('creative')) return 'Creative';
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

}

export function attachHomePages(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(TargetClass.prototype, key, Object.getOwnPropertyDescriptor(_Mixin.prototype, key));
  }
}
