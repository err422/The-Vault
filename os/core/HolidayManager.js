/**
 * ============================================================================
 *  HolidayManager.js — VaultOS Cozy December Edition Controller
 * ============================================================================
 *  Central, strictly December-gated seasonal controller for VaultOS.
 *
 *  Trigger rules:
 *    - Activates ONLY when the local calendar month is December (month === 11).
 *    - Honors user toggles (`holidayModeEnabled`, `holidaySnowEnabled`,
 *      `holidayLightsEnabled`) as well as Safe Mode, Potato Mode, and
 *      Reduced Motion so school Chromebooks stay silky smooth.
 *    - Supports an explicit developer/testing override via URL query
 *      (`?holiday=1` / `?holiday=0`) or Debug Console / Terminal (`holiday force|off|auto`).
 * ============================================================================
 */

import store from './Store.js';
import ticker from './Ticker.js';

const SETTINGS_STORAGE_KEY = 'vault_os_settings_v1';
const OVERRIDE_STORAGE_KEY = 'vaultos_holiday_override_v1';

function _readRawSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Returns 'auto' | 'force' | 'off' from URL query param or persisted debug override.
 */
export function getHolidayOverride() {
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('holiday');
    if (q === '1' || q === 'true' || q === 'force' || q === 'on') return 'force';
    if (q === '0' || q === 'false' || q === 'off') return 'off';
  } catch { /* ignore */ }

  try {
    const saved = localStorage.getItem(OVERRIDE_STORAGE_KEY);
    if (saved === 'force' || saved === 'off') return saved;
  } catch { /* ignore */ }

  return 'auto';
}

export function setHolidayOverride(mode) {
  const normalized = mode === 'force' || mode === 'off' ? mode : 'auto';
  try {
    if (normalized === 'auto') localStorage.removeItem(OVERRIDE_STORAGE_KEY);
    else localStorage.setItem(OVERRIDE_STORAGE_KEY, normalized);
  } catch { /* ignore */ }
  holidayManager.syncDocumentState({ emit: true });
  return normalized;
}

/**
 * Strict calendar check: true ONLY during December (0-indexed month 11).
 */
export function isDecember(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return d.getMonth() === 11;
}

/**
 * True when VaultOS is in its December seasonal window (or explicitly forced for preview).
 */
export function isHolidaySeason(date = new Date()) {
  const override = getHolidayOverride();
  if (override === 'force') return true;
  if (override === 'off') return false;
  return isDecember(date);
}

function _isSafeModeActive() {
  return Boolean(
    store.getState('system.safeMode') ||
    document.documentElement?.classList?.contains('vault-safe-mode') ||
    document.body?.classList?.contains('vault-safe-mode')
  );
}

/**
 * True when December seasonal mode is actively rendering for the user.
 */
export function isHolidayEnabled(settingsOverride = null) {
  if (!isHolidaySeason()) return false;
  if (_isSafeModeActive()) return false;
  const s = settingsOverride || _readRawSettings();
  if (s.holidayModeEnabled === false) return false;
  return true;
}

/**
 * True when animated snowfall should render.
 */
export function isSnowActive(settingsOverride = null) {
  if (!isHolidayEnabled(settingsOverride)) return false;
  const s = settingsOverride || _readRawSettings();
  if (s.holidaySnowEnabled === false) return false;
  if (s.potatoMode === true) return false;
  if (s.reducedMotion === true) return false;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return false;
  }
  return true;
}

/**
 * True when top-bar fairy string lights should display.
 */
export function isFairyLightsActive(settingsOverride = null) {
  if (!isHolidayEnabled(settingsOverride)) return false;
  const s = settingsOverride || _readRawSettings();
  if (s.holidayLightsEnabled === false) return false;
  if (s.potatoMode === true) return false;
  return true;
}

/**
 * Computes live countdown details toward December 25th (midnight local time).
 */
export function getChristmasCountdown(now = new Date()) {
  const d = now instanceof Date ? now : new Date(now);
  const year = d.getFullYear();
  const month = d.getMonth();
  const day = d.getDate();

  const isChristmasEve = month === 11 && day === 24;
  const isChristmasDay = month === 11 && day === 25;
  const isAfterChristmas = month === 11 && day > 25;

  const targetYear = isAfterChristmas ? year + 1 : year;
  const target = new Date(targetYear, 11, 25, 0, 0, 0, 0);

  const diffMs = Math.max(0, target.getTime() - d.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  // Progress through December 1 -> December 25 (0..100%)
  let progressPct = 0;
  if (month === 11) {
    if (day >= 25) {
      progressPct = 100;
    } else {
      const dec1 = new Date(year, 11, 1, 0, 0, 0, 0).getTime();
      const dec25 = new Date(year, 11, 25, 0, 0, 0, 0).getTime();
      progressPct = Math.max(0, Math.min(100, ((d.getTime() - dec1) / (dec25 - dec1)) * 100));
    }
  }

  let badge = 'December';
  let subtitle = 'Cozy winter nights in VaultOS';
  if (isChristmasDay) {
    badge = 'Dec 25';
    subtitle = 'Merry Christmas — warm hearth & quiet joy';
  } else if (isChristmasEve) {
    badge = 'Christmas Eve';
    subtitle = 'Lights low, cocoa warm — almost midnight';
  } else if (isAfterChristmas) {
    badge = 'Winter Break';
    subtitle = 'Twelfth-night glow before the New Year';
  } else if (days === 1) {
    badge = 'Tomorrow';
    subtitle = 'One quiet sleep until Christmas morning';
  } else if (days <= 7 && month === 11) {
    badge = 'Final Week';
    subtitle = `${days} wintry days until Christmas`;
  } else if (month === 11) {
    badge = `Dec ${day}`;
    subtitle = `${days} nights until Christmas morning`;
  } else {
    badge = 'Preview';
    subtitle = `${days} days until Christmas ${targetYear}`;
  }

  return {
    year: targetYear,
    days,
    hours,
    minutes,
    seconds,
    totalSeconds,
    isChristmasEve,
    isChristmasDay,
    isAfterChristmas,
    progressPct: Math.round(progressPct * 10) / 10,
    badge,
    subtitle
  };
}

class HolidayManager {
  constructor() {
    this._initialized = false;
    this._unsubs = [];
    this._midnightTimer = 0;
  }

  init() {
    if (this._initialized) {
      this.syncDocumentState();
      return;
    }
    this._initialized = true;

    this.syncDocumentState();

    this._unsubs.push(
      store.on('settings:changed', ({ key, settings }) => {
        if (
          key === null ||
          key === 'holidayModeEnabled' ||
          key === 'holidaySnowEnabled' ||
          key === 'holidayLightsEnabled' ||
          key === 'reducedMotion' ||
          key === 'potatoMode' ||
          key === 'studyMode'
        ) {
          this.syncDocumentState({ settings, emit: true });
        }
      })
    );

    // Re-check periodically in case a long-lived tab crosses Nov 30 -> Dec 1 or Dec 31 -> Jan 1
    this._midnightTimer = ticker.onMinute(() => {
      const prev = document.documentElement.dataset.holidaySeason === 'true';
      const next = isHolidaySeason();
      if (prev !== next) {
        this.syncDocumentState({ emit: true });
      }
    });
  }

  getState(settingsOverride = null) {
    const s = settingsOverride || _readRawSettings();
    const season = isHolidaySeason();
    const enabled = isHolidayEnabled(s);
    const snow = isSnowActive(s);
    const lights = isFairyLightsActive(s);
    return {
      season,
      enabled,
      snow,
      lights,
      override: getHolidayOverride(),
      countdown: getChristmasCountdown()
    };
  }

  syncDocumentState({ settings = null, emit = false } = {}) {
    const state = this.getState(settings);
    const root = document.documentElement;
    if (root) {
      root.dataset.holidaySeason = state.season ? 'true' : 'false';
      root.dataset.holidayActive = state.enabled ? 'true' : 'false';
      root.dataset.holidaySnow = state.snow ? 'true' : 'false';
      root.dataset.holidayLights = state.lights ? 'true' : 'false';
    }
    if (emit) {
      store.emit('holiday:changed', state);
    }
    return state;
  }

  triggerSnowFlurry(intensity = 1) {
    if (!isHolidayEnabled()) return false;
    store.emit('holiday:flurry', { intensity: Math.max(0.4, Math.min(2, Number(intensity) || 1)) });
    return true;
  }

  triggerSleighFlyby() {
    if (!isHolidayEnabled()) return false;
    store.emit('holiday:sleigh');
    return true;
  }
}

const holidayManager = new HolidayManager();
export default holidayManager;
