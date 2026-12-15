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
import { isSafeHttpUrl } from '../../services/SocialService.js';
import socialService from '../../services/SocialService.js';
import chatService from '../../services/ChatService.js';
import { createAppIconEl, createUiIconEl, renderIconInto } from '../IconRegistry.js';
import { TouchWidgetDeck } from '../TouchWidgets.js';
import holidayManager, {
  isHolidaySeason,
  isHolidayEnabled,
  getChristmasCountdown
} from '../../core/HolidayManager.js';

import { PHONE_DOCK_IDS, IPAD_DOCK_PINNED_IDS, HOME_APP_ORDER, el } from './constants.js';

class _Mixin {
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

    // Winter Lounge Panel (strictly December / forced holiday preview)
    let holidayPanel = null;
    if (isHolidaySeason()) {
      const enabled = isHolidayEnabled();
      const snowOn = s.holidaySnowEnabled !== false;
      const lightsOn = s.holidayLightsEnabled !== false;
      const hearthPlaying = Boolean(musicEngine.isCozyHearthActive?.());
      const cd = getChristmasCountdown();

      holidayPanel = el('div', 'vts-cc-panel border border-amber-400/25 bg-[radial-gradient(ellipse_at_15%_0%,rgba(16,185,129,0.16),transparent_58%),radial-gradient(ellipse_at_88%_10%,rgba(251,191,36,0.14),transparent_54%)]');
      const hTop = el('div', 'flex items-center justify-between gap-2 mb-2');
      const hTitle = el('span', 'inline-flex items-center gap-1.5 text-[12px] font-bold text-amber-200');
      hTitle.append(createUiIconEl('snowflake', { size: 14 }), el('span', '', 'Winter Lounge'));
      const hBadge = el(
        'span',
        'text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-200 border border-amber-300/25',
        cd.isChristmasDay ? 'Merry Christmas' : `${cd.days}d · ${cd.badge}`
      );
      hTop.append(hTitle, hBadge);

      const hBtns = el('div', 'flex flex-wrap gap-1.5');
      const makeHolidayChip = (label, active, onClick) => {
        const b = el('button', `vts-chip-btn${active ? ' primary' : ''}`, label);
        b.type = 'button';
        b.addEventListener('click', onClick);
        return b;
      };

      hBtns.append(
        makeHolidayChip(enabled ? 'Holiday: On' : 'Holiday: Off', enabled, () => {
          const next = !(settingsManager.get('holidayModeEnabled') !== false);
          settingsManager.set('holidayModeEnabled', next);
          soundEngine.playToggle(next);
          this._renderControlCenter();
        }),
        makeHolidayChip(enabled && snowOn ? 'Snow: On' : 'Snow: Off', enabled && snowOn, () => {
          const next = !(settingsManager.get('holidaySnowEnabled') !== false);
          if (next && settingsManager.get('holidayModeEnabled') === false) {
            settingsManager.setMany({ holidayModeEnabled: true, holidaySnowEnabled: true });
          } else {
            settingsManager.set('holidaySnowEnabled', next);
          }
          soundEngine.playToggle(next);
          this._renderControlCenter();
        }),
        makeHolidayChip(enabled && lightsOn ? 'Lights: On' : 'Lights: Off', enabled && lightsOn, () => {
          const next = !(settingsManager.get('holidayLightsEnabled') !== false);
          if (next && settingsManager.get('holidayModeEnabled') === false) {
            settingsManager.setMany({ holidayModeEnabled: true, holidayLightsEnabled: true });
          } else {
            settingsManager.set('holidayLightsEnabled', next);
          }
          soundEngine.playToggle(next);
          this._renderControlCenter();
        }),
        makeHolidayChip(hearthPlaying ? 'Hearth: Playing' : 'Cozy Hearth', hearthPlaying, () => {
          const next = musicEngine.toggleCozyHearthPreset?.();
          soundEngine.playHolidayChime?.(next ? 4 : 1);
          this._renderControlCenter();
        }),
        makeHolidayChip('Flurry', false, () => {
          if (settingsManager.get('holidayModeEnabled') === false) {
            settingsManager.set('holidayModeEnabled', true);
          }
          if (settingsManager.get('holidaySnowEnabled') === false) {
            settingsManager.set('holidaySnowEnabled', true);
          }
          soundEngine.playHolidayChime?.(7);
          holidayManager.triggerSnowFlurry(1.3);
        })
      );

      holidayPanel.append(hTop, hBtns);
    }

    if (holidayPanel) {
      inner.append(head, holidayPanel, grid, mediaTile, sliders, modePanel, foot);
    } else {
      inner.append(head, grid, mediaTile, sliders, modePanel, foot);
    }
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

    // Vault Chat Unread Summary
    const unreadChat = chatService.getTotalUnread?.() || 0;
    if (unreadChat > 0) {
      const card = el('div', 'vts-notif-card');
      const body = el('div', 'vts-notif-card-body');
      body.append(
        el('div', 'vts-notif-card-title', 'Vault Chat'),
        el('div', 'vts-notif-card-msg', `${unreadChat} unread ${unreadChat === 1 ? 'message' : 'messages'}`)
      );
      const openBtn = el('button', 'vts-chip-btn primary', 'Open');
      openBtn.type = 'button';
      openBtn.addEventListener('click', () => {
        this.closeNotificationShade();
        this._launchOrFocusApp('vault-chat');
      });
      card.append(body, openBtn);
      list.appendChild(card);
    }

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

}

export function attachControlCenterAndShade(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(TargetClass.prototype, key, Object.getOwnPropertyDescriptor(_Mixin.prototype, key));
  }
}
