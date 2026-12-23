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
    store.on('holiday:changed', () => {
      this._updateStatusIcons();
      if (this._controlCenterOpen) this._renderControlCenter();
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

    chatService.init();

    store.on('chat:unreadChanged', () => {
      this._updateAppBadges();
      this._updateStatusIcons();
      if (this._notifShadeOpen) this._renderNotificationShade();
    });

    socialService.subscribe(() => {
      this._updateAppBadges();
      this._updateStatusIcons();
      if (this._notifShadeOpen) this._renderNotificationShade();
    });

    store.on('presence:onlineCount', () => {
      this._updateStatusIcons();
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

export function attachSpotlightAndSync(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(TargetClass.prototype, key, Object.getOwnPropertyDescriptor(_Mixin.prototype, key));
  }
}
