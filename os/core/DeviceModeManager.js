/**
 * ============================================================================
 *  DeviceModeManager.js — Tri-Form-Factor Shell Engine (Desktop / iPadOS / Phone)
 * ============================================================================
 *
 *  Detects whether VaultOS should present:
 *    - 'desktop' : Precision Obsidian macOS-style desktop (computers)
 *    - 'tablet'  : Authentic iPadOS workspace (iPads & touch tablets)
 *    - 'phone'   : Authentic iOS-inspired obsidian Phone OS (phones)
 *
 *  Supports automatic detection PLUS manual override (`shellMode` setting in
 *  SettingsManager: 'auto' | 'desktop' | 'tablet' | 'phone'), live resize &
 *  orientation changes, and `visualViewport` keyboard-aware height syncing.
 *
 *  Exposes `window.VaultDeviceMode` so classic scripts like `JS/Shared/AuthUI.js`
 *  can read the active form factor before or after ES module boot.
 * ============================================================================
 */

import store from './Store.js';
import settingsManager from './SettingsManager.js';

export const SHELL_MODES = [
  { id: 'auto',    label: 'Auto',   desc: 'Matches your screen size and touch input' },
  { id: 'desktop', label: 'Desktop', desc: 'Precision Obsidian desktop with multi-window WM' },
  { id: 'tablet',  label: 'iPadOS',  desc: 'Tablet widgets, floating Dock, Split View & Slide Over' },
  { id: 'phone',   label: 'Phone',   desc: 'iOS-inspired status bar, Dynamic Island & Card Switcher' }
];

function detectHardwareMode() {
  if (typeof window === 'undefined') return 'desktop';

  const w = window.innerWidth || document.documentElement.clientWidth || 1280;
  const h = window.innerHeight || document.documentElement.clientHeight || 800;
  const minDim = Math.min(w, h);
  const maxDim = Math.max(w, h);

  const coarse = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
  const anyCoarse = Boolean(window.matchMedia?.('(any-pointer: coarse)')?.matches);
  const hasTouch = coarse || anyCoarse || (navigator.maxTouchPoints || 0) > 1;
  const ua = navigator.userAgent || '';
  const isIpadLike =
    /iPad/i.test(ua) ||
    (/Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1);
  const isPhoneUA = /iPhone|iPod|Android.*Mobile|Windows Phone|Mobile Safari/i.test(ua);

  // Narrow viewport or phone handset (portrait or landscape)
  if (w <= 680 || (isPhoneUA && minDim <= 520) || (coarse && minDim <= 480 && maxDim <= 960)) {
    return 'phone';
  }

  // iPad / Touch tablet
  if (
    isIpadLike ||
    (hasTouch && w <= 1200) ||
    (/Android|Tablet|PlayBook|Silk/i.test(ua) && !isPhoneUA && w <= 1366)
  ) {
    return 'tablet';
  }

  return 'desktop';
}

class DeviceModeManager {
  constructor() {
    this._initialized = false;
    this._mode = 'desktop';
    this._pref = 'auto';
    this._listeners = new Set();
    this._resizeTimer = null;
  }

  init() {
    if (this._initialized) return;
    this._initialized = true;

    this._pref = this._normalizePref(settingsManager.get('shellMode'));
    this._syncViewportVars();
    this._applyMode(this._resolveMode(), { emit: true, force: true });

    store.on('settings:changed', ({ key, value }) => {
      if (key === 'shellMode' || key === null) {
        this._pref = this._normalizePref(key === 'shellMode' ? value : settingsManager.get('shellMode'));
        this._applyMode(this._resolveMode(), { emit: true });
      }
    });

    const onViewportChange = () => {
      this._syncViewportVars();
      if (this._resizeTimer) clearTimeout(this._resizeTimer);
      this._resizeTimer = setTimeout(() => {
        this._resizeTimer = null;
        this._applyMode(this._resolveMode(), { emit: true });
      }, 60);
    };

    window.addEventListener('resize', onViewportChange, { passive: true });
    window.addEventListener('orientationchange', onViewportChange, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => this._syncViewportVars(), { passive: true });
      window.visualViewport.addEventListener('scroll', () => this._syncViewportVars(), { passive: true });
    }
  }

  _normalizePref(raw) {
    return ['auto', 'desktop', 'tablet', 'phone'].includes(raw) ? raw : 'auto';
  }

  _resolveMode() {
    if (this._pref === 'desktop' || this._pref === 'tablet' || this._pref === 'phone') {
      return this._pref;
    }
    return detectHardwareMode();
  }

  _syncViewportVars() {
    if (typeof document === 'undefined') return;
    const doc = document.documentElement;
    const vv = window.visualViewport;
    const vh = vv ? Math.round(vv.height) : window.innerHeight;
    const vw = vv ? Math.round(vv.width) : window.innerWidth;
    const offsetTop = vv ? Math.round(vv.offsetTop) : 0;

    doc.style.setProperty('--vault-vh', `${Math.max(320, vh)}px`);
    doc.style.setProperty('--vault-vw', `${Math.max(320, vw)}px`);
    doc.style.setProperty('--vault-vv-offset-top', `${offsetTop}px`);

    // Detect likely open software keyboard (visualViewport noticeably shorter than layout viewport)
    const keyboardOpen = Boolean(vv && (window.innerHeight - vv.height) > 130);
    doc.setAttribute('data-keyboard-open', keyboardOpen ? 'true' : 'false');

    if (this._vvRaf) return;
    this._vvRaf = requestAnimationFrame(() => {
      this._vvRaf = 0;
      store.emit('shell:viewportChanged', {
        width: vw,
        height: vh,
        offsetTop,
        keyboardOpen
      });
    });
  }

  _applyMode(nextMode, { emit = true, force = false } = {}) {
    const prevMode = this._mode;
    const changed = prevMode !== nextMode;
    this._mode = nextMode;

    const doc = document.documentElement;
    doc.setAttribute('data-shell-mode', nextMode);
    doc.setAttribute('data-shell-pref', this._pref);

    if (document.body) {
      document.body.classList.remove('vault-shell-desktop', 'vault-shell-tablet', 'vault-shell-phone');
      document.body.classList.add(`vault-shell-${nextMode}`);
    }

    store.setState('system.shellMode', nextMode);
    store.setState('system.shellPref', this._pref);

    if (emit && (changed || force)) {
      const payload = { mode: nextMode, prevMode, pref: this._pref };
      store.emit('shell:modeChanged', payload);
      for (const fn of this._listeners) {
        try { fn(payload); } catch {}
      }
      try {
        window.dispatchEvent(new CustomEvent('vault:shell-mode-changed', { detail: payload }));
      } catch {}
    }
  }

  getMode() {
    return this._mode || this._resolveMode();
  }

  getPreference() {
    return this._pref;
  }

  getDetectedHardwareMode() {
    return detectHardwareMode();
  }

  isDesktop() {
    return this.getMode() === 'desktop';
  }

  isTablet() {
    return this.getMode() === 'tablet';
  }

  isPhone() {
    return this.getMode() === 'phone';
  }

  isTouchShell() {
    const m = this.getMode();
    return m === 'phone' || m === 'tablet';
  }

  getDeviceBucket() {
    return this.isTouchShell() ? 'mobile' : 'desktop';
  }

  setModePreference(pref) {
    const clean = this._normalizePref(pref);
    settingsManager.set('shellMode', clean);
  }

  cycleMode() {
    const order = ['auto', 'desktop', 'tablet', 'phone'];
    const idx = order.indexOf(this._pref);
    const next = order[(idx + 1) % order.length];
    this.setModePreference(next);
    return next;
  }

  subscribe(listener) {
    this._listeners.add(listener);
    try {
      listener({ mode: this.getMode(), prevMode: this.getMode(), pref: this._pref });
    } catch {}
    return () => this._listeners.delete(listener);
  }
}

const deviceModeManager = new DeviceModeManager();
if (typeof window !== 'undefined') {
  window.VaultDeviceMode = deviceModeManager;
}
export default deviceModeManager;
