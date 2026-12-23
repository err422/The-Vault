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
import chatService from '../../services/ChatService.js';
import { createAppIconEl, createUiIconEl, renderIconInto } from '../IconRegistry.js';
import { TouchWidgetDeck } from '../TouchWidgets.js';

import { PHONE_DOCK_IDS, IPAD_DOCK_PINNED_IDS, HOME_APP_ORDER, el } from './constants.js';

class _Mixin {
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
        this._syncBadgeOnContainer(iconBox, this._getAppBadgeCount(app.id));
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
    const hidden = studyMode ? new Set(['games', 'ugs-hub', 'obsidian-casino', 'vault-versus']) : null;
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
      btn.dataset.appId = appId;
      btn.title = app.name || appId;
      btn.setAttribute('aria-label', app.name || appId);
      const iconWrap = el('span', 'vts-dock-icon-wrap');
      renderIconInto(iconWrap, app.icon || appId, { size: iconSize, variant: 'tile' });
      this._syncBadgeOnContainer(iconWrap, this._getAppBadgeCount(appId));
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

  _getAppBadgeCount(appId) {
    if (appId === 'vault-chat') return chatService.getTotalUnread?.() || 0;
    if (appId === 'profile') return socialService.getSnapshot()?.unreadCount || 0;
    return 0;
  }

  _syncBadgeOnContainer(container, count) {
    if (!container) return;
    let badge = container.querySelector(':scope > .vts-app-badge');
    if (!count || count <= 0) {
      badge?.remove();
      return;
    }
    if (!badge) {
      badge = el('span', 'vts-app-badge');
      container.appendChild(badge);
    }
    badge.textContent = count > 99 ? '99+' : String(count);
  }

  _updateAppBadges() {
    if (!this._root) return;
    this._root.querySelectorAll('.vts-app-tile[data-app-id], .vts-dock-btn[data-app-id]').forEach((btn) => {
      const appId = btn.dataset.appId;
      const box = btn.querySelector('.vts-app-icon, .vts-dock-icon-wrap');
      this._syncBadgeOnContainer(box, this._getAppBadgeCount(appId));
    });
  }

  _getAppBadgeCount(appId) {
    if (appId === 'vault-chat') return chatService.getTotalUnread?.() || 0;
    if (appId === 'profile') return socialService.getSnapshot()?.unreadCount || 0;
    return 0;
  }

  _syncBadgeOnContainer(container, count) {
    if (!container) return;
    let badge = container.querySelector(':scope > .vts-app-badge');
    if (!count || count <= 0) {
      badge?.remove();
      return;
    }
    if (!badge) {
      badge = el('span', 'vts-app-badge');
      container.appendChild(badge);
    }
    badge.textContent = count > 99 ? '99+' : String(count);
  }

  _updateAppBadges() {
    if (!this._root) return;
    this._root.querySelectorAll('.vts-app-tile[data-app-id], .vts-dock-btn[data-app-id]').forEach((btn) => {
      const appId = btn.dataset.appId;
      const box = btn.querySelector('.vts-app-icon, .vts-dock-icon-wrap');
      this._syncBadgeOnContainer(box, this._getAppBadgeCount(appId));
    });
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

}

export function attachGridAndDock(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(TargetClass.prototype, key, Object.getOwnPropertyDescriptor(_Mixin.prototype, key));
  }
}
