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
import ticker from '../../core/Ticker.js';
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
import liveOnlineService, { formatOnlineNumber } from '../../services/LiveOnlineService.js';
import { createAppIconEl, createUiIconEl, renderIconInto } from '../IconRegistry.js';
import { TouchWidgetDeck } from '../TouchWidgets.js';
import { isHolidayEnabled } from '../../core/HolidayManager.js';

import { PHONE_DOCK_IDS, IPAD_DOCK_PINNED_IDS, HOME_APP_ORDER, el } from './constants.js';

import { attachHomePages } from './homePages.js';
import { attachGridAndDock } from './gridAndDock.js';
import { attachSwitcherAndIpad } from './switcherAndIpad.js';
import { attachControlCenterAndShade } from './controlCenterAndShade.js';
import { attachSpotlightAndSync } from './spotlightAndSync.js';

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

    this._clockTimer = ticker.onSecond(() => {
      this._updateStatusClock();
      if (this._notifShadeOpen) this._updateShadeClock();
    });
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

    if (isHolidayEnabled()) {
      const snow = el('span', 'vts-status-glyph text-amber-200');
      snow.appendChild(createUiIconEl('snowflake', { size: 12 }));
      this._statusIconsEl.appendChild(snow);
    }

    if (s.dndEnabled) {
      const dnd = el('span', 'vts-status-glyph');
      dnd.appendChild(createUiIconEl('moon', { size: 12 }));
      this._statusIconsEl.appendChild(dnd);
    }

    const liveCount = liveOnlineService.getSnapshot().count;
    if (online && typeof liveCount === 'number' && liveCount > 0) {
      const liveChip = el('span', 'vts-status-live inline-flex items-center gap-[3px] text-[11px] font-semibold tabular-nums mr-[2px]');
      liveChip.setAttribute('aria-label', `${liveCount} online right now`);
      const liveNum = el('span', 'text-[#34d399] font-bold', formatOnlineNumber(liveCount));
      const liveLbl = el('span', 'opacity-85', 'online');
      liveChip.append(liveNum, liveLbl);
      this._statusIconsEl.appendChild(liveChip);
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
    const unreadChat = chatService.getTotalUnread?.() || 0;
    this._statusNotifDot?.classList.toggle('active', history.length > 0 || unreadSocial > 0 || unreadChat > 0);
  }

  /* ---------------------------------------------------------------- */
  /*  2. iOS-Style Paged Home Screen (Today | Pages 1..N | Library)   */
  /* ---------------------------------------------------------------- */

}

attachHomePages(TouchShell);
attachGridAndDock(TouchShell);
attachSwitcherAndIpad(TouchShell);
attachControlCenterAndShade(TouchShell);
attachSpotlightAndSync(TouchShell);


const touchShell = new TouchShell();
if (typeof window !== 'undefined') {
  window.VaultTouchShell = touchShell;
}
export default touchShell;

