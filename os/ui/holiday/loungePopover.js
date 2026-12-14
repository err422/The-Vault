/**
 * ============================================================================
 *  loungePopover.js — Top-Bar Winter Lounge Trigger & Popover
 * ============================================================================
 *  Renders the December top-bar snowflake countdown pill and interactive
 *  Winter Lounge popover (live ticking countdown, Cozy Hearth Mode toggle,
 *  Holiday/Snowfall/Lights switches, Pin Countdown widget, and Snow Flurry).
 * ============================================================================
 */

import store from '../../core/Store.js';
import ticker from '../../core/Ticker.js';
import settingsManager from '../../core/SettingsManager.js';
import soundEngine from '../../core/SoundEngine.js';
import musicEngine from '../../core/MusicEngine.js';
import notificationManager from '../../core/NotificationManager.js';
import holidayManager, {
  isHolidaySeason,
  isHolidayEnabled,
  getChristmasCountdown
} from '../../core/HolidayManager.js';
import { createUiIconEl, getUiIconSvg } from '../IconRegistry.js';

function isCountdownWidgetPinned() {
  const list = settingsManager.get('desktopWidgets');
  return Array.isArray(list) && list.some((w) => w.type === 'christmas-countdown');
}

function toggleCountdownWidget() {
  const current = Array.isArray(settingsManager.get('desktopWidgets'))
    ? [...settingsManager.get('desktopWidgets')]
    : [];
  const existingIdx = current.findIndex((w) => w.type === 'christmas-countdown');
  if (existingIdx >= 0) {
    current.splice(existingIdx, 1);
    settingsManager.set('desktopWidgets', current);
    return false;
  }
  current.push({
    id: `w-christmas-${Date.now()}`,
    type: 'christmas-countdown',
    size: 'md',
    col: -4,
    row: 0,
    x: -400,
    y: 52,
    config: {}
  });
  settingsManager.set('desktopWidgets', current);
  return true;
}

export function mountHolidayTrigger(containerEl) {
  if (!containerEl) return () => {};

  const btn = document.createElement('span');
  btn.className = 'vault-topbar__holiday-btn';
  btn.setAttribute('role', 'button');
  btn.setAttribute('tabindex', '0');
  btn.setAttribute('aria-label', 'Winter Lounge');

  const popover = document.createElement('div');
  popover.className = 'vault-holiday-popover';
  popover.setAttribute('role', 'dialog');
  popover.setAttribute('aria-label', 'VaultOS Winter Lounge');
  document.body.appendChild(popover);

  let isOpen = false;
  let tickTimer = 0;

  const syncTrigger = () => {
    const season = isHolidaySeason();
    btn.style.display = season ? '' : 'none';
    if (!season) {
      closePopover();
      return;
    }

    const enabled = isHolidayEnabled();
    const cd = getChristmasCountdown();
    btn.classList.toggle('is-muted', !enabled);
    btn.classList.toggle('is-active', isOpen);

    const dayLabel = cd.isChristmasDay
      ? 'Dec 25'
      : cd.isChristmasEve
      ? 'Eve'
      : `${cd.days}d`;

    const daysSpan = document.createElement('span');
    daysSpan.className = 'vault-topbar__holiday-days';
    daysSpan.textContent = dayLabel;

    btn.replaceChildren(createUiIconEl('snowflake', { size: 13 }), daysSpan);
    btn.title = enabled
      ? `Winter Lounge · ${cd.subtitle}`
      : 'Winter Lounge (Holiday Mode paused — click to enable)';
  };

  const renderPopover = () => {
    const enabled = isHolidayEnabled();
    const snowOn = settingsManager.get('holidaySnowEnabled') !== false;
    const lightsOn = settingsManager.get('holidayLightsEnabled') !== false;
    const cd = getChristmasCountdown();
    const hearthPlaying = Boolean(musicEngine.isCozyHearthActive?.());
    const widgetPinned = isCountdownWidgetPinned();

    const pad = (n) => String(n).padStart(2, '0');
    const countdownHero = cd.isChristmasDay
      ? `
        <div class="vh-pop-countdown">
          <div class="text-[17px] font-extrabold text-[#fef3c7] tracking-[-0.02em]">Merry Christmas</div>
          <div class="vh-pop-cd-sub">
            <span>${cd.subtitle}</span>
            <span>100%</span>
          </div>
          <div class="vh-progress-track"><div class="vh-progress-fill w-full"></div></div>
        </div>
      `
      : `
        <div class="vh-pop-countdown">
          <div class="vh-pop-cd-grid">
            <div class="vh-pop-cd-cell">
              <span class="vh-pop-cd-val" data-vh-d>${cd.days}</span>
              <span class="vh-pop-cd-lbl">Days</span>
            </div>
            <div class="vh-pop-cd-cell">
              <span class="vh-pop-cd-val" data-vh-h>${pad(cd.hours)}</span>
              <span class="vh-pop-cd-lbl">Hours</span>
            </div>
            <div class="vh-pop-cd-cell">
              <span class="vh-pop-cd-val" data-vh-m>${pad(cd.minutes)}</span>
              <span class="vh-pop-cd-lbl">Min</span>
            </div>
            <div class="vh-pop-cd-cell">
              <span class="vh-pop-cd-val" data-vh-s>${pad(cd.seconds)}</span>
              <span class="vh-pop-cd-lbl">Sec</span>
            </div>
          </div>
          <div class="vh-pop-cd-sub">
            <span>${cd.subtitle}</span>
            <span>${Math.round(cd.progressPct)}%</span>
          </div>
          <div class="vh-progress-track"><div class="vh-progress-fill" style="width:${cd.progressPct}%;"></div></div>
        </div>
      `;

    popover.innerHTML = `
      <div class="vh-pop-head">
        <span class="vh-pop-brand">
          ${getUiIconSvg('snowflake', { size: 15 })}
          <span>Winter Lounge</span>
        </span>
        <span class="vh-pop-badge">${cd.badge}</span>
      </div>

      ${countdownHero}

      <button type="button" class="vh-hearth-btn ${hearthPlaying ? 'is-playing' : ''}" id="vh-hearth-toggle">
        <span class="vh-hearth-left">
          <span class="vh-hearth-icon">${getUiIconSvg('flame', { size: 16 })}</span>
          <span>
            <span class="vh-hearth-title">Cozy Hearth Mode</span>
            <span class="vh-hearth-sub">${hearthPlaying ? 'Winter Hearth Lofi + Fireplace playing' : 'Winter Hearth Lofi + crackling fireplace'}</span>
          </span>
        </span>
        <span class="vh-hearth-pill">${hearthPlaying ? 'PLAYING' : 'START'}</span>
      </button>

      <div class="vh-toggle-grid">
        <button type="button" class="vh-tile-btn ${enabled ? 'active' : ''}" id="vh-master-toggle" title="Toggle all December holiday visuals">
          ${getUiIconSvg('tree-pine', { size: 16 })}
          <span class="vh-tile-btn__lbl">Holiday</span>
          <span class="vh-tile-btn__sub">${enabled ? 'On' : 'Paused'}</span>
        </button>
        <button type="button" class="vh-tile-btn ${enabled && snowOn ? 'active' : ''}" id="vh-snow-toggle" title="Toggle gentle desktop snowfall">
          ${getUiIconSvg('snowflake', { size: 16 })}
          <span class="vh-tile-btn__lbl">Snowfall</span>
          <span class="vh-tile-btn__sub">${snowOn ? 'On' : 'Off'}</span>
        </button>
        <button type="button" class="vh-tile-btn ${enabled && lightsOn ? 'active' : ''}" id="vh-lights-toggle" title="Toggle top-bar fairy string lights">
          ${getUiIconSvg('sparkles', { size: 16 })}
          <span class="vh-tile-btn__lbl">Lights</span>
          <span class="vh-tile-btn__sub">${lightsOn ? 'On' : 'Off'}</span>
        </button>
      </div>

      <div class="vh-pop-actions">
        <button type="button" class="vh-action-btn" id="vh-pin-widget">
          ${getUiIconSvg('gift', { size: 13 })}
          <span>${widgetPinned ? 'Unpin Widget' : 'Pin Countdown'}</span>
        </button>
        <button type="button" class="vh-action-btn" id="vh-flurry-btn">
          ${getUiIconSvg('snowflake', { size: 13 })}
          <span>Snow Flurry</span>
        </button>
      </div>
    `;

    popover.querySelector('#vh-hearth-toggle')?.addEventListener('click', () => {
      const next = musicEngine.toggleCozyHearthPreset?.();
      soundEngine.playHolidayChime?.(next ? 4 : 1);
      renderPopover();
    });

    popover.querySelector('#vh-master-toggle')?.addEventListener('click', () => {
      const next = !Boolean(settingsManager.get('holidayModeEnabled') !== false);
      settingsManager.set('holidayModeEnabled', next);
      soundEngine.playToggle(next);
      renderPopover();
    });

    popover.querySelector('#vh-snow-toggle')?.addEventListener('click', () => {
      const next = !(settingsManager.get('holidaySnowEnabled') !== false);
      if (next && settingsManager.get('holidayModeEnabled') === false) {
        settingsManager.set('holidayModeEnabled', true);
      }
      settingsManager.set('holidaySnowEnabled', next);
      soundEngine.playToggle(next);
      renderPopover();
    });

    popover.querySelector('#vh-lights-toggle')?.addEventListener('click', () => {
      const next = !(settingsManager.get('holidayLightsEnabled') !== false);
      if (next && settingsManager.get('holidayModeEnabled') === false) {
        settingsManager.set('holidayModeEnabled', true);
      }
      settingsManager.set('holidayLightsEnabled', next);
      soundEngine.playToggle(next);
      renderPopover();
    });

    popover.querySelector('#vh-pin-widget')?.addEventListener('click', () => {
      const pinned = toggleCountdownWidget();
      soundEngine.playHolidayChime?.(pinned ? 5 : 2);
      notificationManager.notify({
        title: pinned ? 'Christmas Countdown Pinned' : 'Christmas Countdown Removed',
        message: pinned
          ? 'Added to your desktop grid. Drag or resize it anytime via Edit Widgets.'
          : 'You can re-add it anytime from Winter Lounge or the Widget Gallery.',
        type: 'info',
        duration: 2800
      });
      renderPopover();
    });

    popover.querySelector('#vh-flurry-btn')?.addEventListener('click', () => {
      if (settingsManager.get('holidayModeEnabled') === false) {
        settingsManager.set('holidayModeEnabled', true);
      }
      if (settingsManager.get('holidaySnowEnabled') === false) {
        settingsManager.set('holidaySnowEnabled', true);
      }
      soundEngine.playHolidayChime?.(7);
      holidayManager.triggerSnowFlurry(1.3);
    });
  };

  const updateTickingDigits = () => {
    if (!isOpen) return;
    const cd = getChristmasCountdown();
    const pad = (n) => String(n).padStart(2, '0');
    const dEl = popover.querySelector('[data-vh-d]');
    const hEl = popover.querySelector('[data-vh-h]');
    const mEl = popover.querySelector('[data-vh-m]');
    const sEl = popover.querySelector('[data-vh-s]');
    if (dEl) dEl.textContent = String(cd.days);
    if (hEl) hEl.textContent = pad(cd.hours);
    if (mEl) mEl.textContent = pad(cd.minutes);
    if (sEl) sEl.textContent = pad(cd.seconds);
  };

  const openPopover = () => {
    isOpen = true;
    renderPopover();
    popover.classList.add('open');
    syncTrigger();
    if (typeof tickTimer === 'function') tickTimer();
    tickTimer = ticker.onSecond(updateTickingDigits);
    soundEngine.playClick();
  };

  const closePopover = () => {
    if (!isOpen) return;
    isOpen = false;
    popover.classList.remove('open');
    if (typeof tickTimer === 'function') tickTimer();
    tickTimer = 0;
    syncTrigger();
  };

  const togglePopover = () => {
    if (isOpen) closePopover();
    else openPopover();
  };

  btn.addEventListener('click', togglePopover);
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      togglePopover();
    }
  });

  const onOutsidePointer = (e) => {
    if (isOpen && !popover.contains(e.target) && !btn.contains(e.target)) {
      closePopover();
    }
  };
  const onEsc = (e) => {
    if (e.key === 'Escape' && isOpen) closePopover();
  };

  document.addEventListener('pointerdown', onOutsidePointer);
  document.addEventListener('keydown', onEsc);

  const unsubs = [
    store.on('holiday:changed', () => {
      syncTrigger();
      if (isOpen) renderPopover();
    }),
    store.on('settings:changed', ({ key }) => {
      if (key === 'desktopWidgets' || key === null) {
        if (isOpen) renderPopover();
      }
    }),
    musicEngine.subscribe(() => {
      if (isOpen) renderPopover();
    })
  ];

  const stopPillTimer = ticker.onMinute(syncTrigger);

  containerEl.appendChild(btn);
  syncTrigger();

  return () => {
    if (typeof tickTimer === 'function') tickTimer();
    stopPillTimer();
    document.removeEventListener('pointerdown', onOutsidePointer);
    document.removeEventListener('keydown', onEsc);
    for (const u of unsubs) u();
    btn.remove();
    popover.remove();
  };
}
