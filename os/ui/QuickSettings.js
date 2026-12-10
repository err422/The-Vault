/**
 * ============================================================================
 *  2AM DEV JOURNAL — QuickSettings.js (Control Center Popover)
 *  What this does: The sleek dropdown Control Center hanging off the top-right
 *  menu bar. Zero placebo switches allowed here anymore:
 *    - Theme cycler (Dark Obsidian -> Light Alabaster -> Midnight AMOLED)
 *    - Accent cycler with live swatch dot
 *    - Reduced Motion, Fullscreen, UI Sounds Mute, Do Not Disturb
 *    - Saved Brightness & Night Light sliders (safe overlay, never html filter!)
 *    - 1-click Lock Screen & Open Settings
 *
 *  PLAIN-ENGLISH RECAP:
 *  The old version did `document.documentElement.style.filter = brightness(...)`
 *  which secretly broke `position: fixed` across the whole OS and forgot your
 *  brightness every reload. Now it writes directly to SettingsManager which
 *  drives `#vault-display-overlay`. Much less cursed.
 * ============================================================================
 * @module os/ui/QuickSettings
 */

import store from '../core/Store.js';
import settingsManager, { THEMES, ACCENTS } from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import { getUiIconSvg } from './IconRegistry.js';

let _popover = null;
let _open = false;

class QuickSettings {
  constructor() {
    this._initialized = false;
  }

  init() {
    if (this._initialized) return;
    this._initialized = true;

    this._injectStyles();
    this._buildDOM();

    store.on('quicksettings:toggle', () => this.toggle());
    store.on('settings:changed', () => {
      if (_open) this._updateContent();
    });

    document.addEventListener('fullscreenchange', () => {
      if (_open) this._updateContent();
    });

    // Close on outside click
    document.addEventListener('pointerdown', (e) => {
      if (_open && _popover && !_popover.contains(e.target) && !e.target.closest('.vault-topbar__control-center-trigger')) {
        this.close();
      }
    });

    // Close on Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && _open) {
        this.close();
      }
    });
  }

  _injectStyles() {
    if (document.getElementById('vault-quicksettings-styles')) return;
    const s = document.createElement('style');
    s.id = 'vault-quicksettings-styles';
    s.textContent = `
      .vault-quick-settings {
        position: fixed;
        top: 38px;
        right: 12px;
        width: 344px;
        background: var(--vault-popover-bg, rgba(14, 14, 22, 0.94));
        backdrop-filter: blur(var(--vault-glass-blur-heavy, 22px)) saturate(1.45);
        -webkit-backdrop-filter: blur(var(--vault-glass-blur-heavy, 22px)) saturate(1.45);
        border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.1));
        border-radius: 14px;
        box-shadow: 0 22px 54px rgba(0, 0, 0, 0.52), 0 0 0 1px var(--vault-border-subtle, rgba(255,255,255,0.04)) inset;
        z-index: 9970;
        padding: 14px;
        color: var(--vault-text-primary, #f5f3ff);
        font-family: var(--vault-font-sans);
        display: none;
        flex-direction: column;
        gap: 12px;
        user-select: none;
        animation: qs-in 150ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      .vault-quick-settings.open {
        display: flex;
      }
      @keyframes qs-in {
        from { opacity: 0; transform: translateY(-6px) scale(0.97); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .vault-qs-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 2px;
      }
      .vault-qs-title {
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--vault-text-secondary, #a1a1aa);
      }
      .vault-qs-potato-tag {
        font-size: 10.5px;
        font-weight: 600;
        color: #f59e0b;
      }
      .vault-qs-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
      }
      .vault-qs-btn {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 11px 6px;
        background: var(--vault-surface-raised, rgba(255, 255, 255, 0.04));
        border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.07));
        border-radius: 10px;
        color: var(--vault-text-secondary, #a1a1aa);
        cursor: pointer;
        transition: background 140ms ease, border-color 140ms ease, color 140ms ease, transform 140ms ease;
      }
      .vault-qs-btn:hover {
        background: var(--vault-surface-hover, rgba(255, 255, 255, 0.08));
        border-color: var(--vault-border-default, rgba(255, 255, 255, 0.14));
        color: var(--vault-text-primary, #ffffff);
      }
      .vault-qs-btn:active {
        transform: scale(0.97);
      }
      .vault-qs-btn.active {
        background: var(--vault-accent-soft, rgba(139, 92, 246, 0.22));
        border-color: var(--vault-accent-border, rgba(139, 92, 246, 0.55));
        color: var(--vault-text-primary, #ffffff);
      }
      .vault-qs-btn__icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        height: 20px;
      }
      .vault-qs-btn__label {
        font-size: 11px;
        font-weight: 600;
        line-height: 1.15;
        text-align: center;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 100%;
      }
      .vault-qs-btn__sub {
        font-size: 9.5px;
        color: var(--vault-text-muted, #71717a);
        line-height: 1;
      }
      .vault-qs-btn.active .vault-qs-btn__sub {
        color: var(--vault-accent-light, #c4b5fd);
      }
      .vault-qs-accent-dot {
        width: 14px;
        height: 14px;
        border-radius: 50%;
        border: 2px solid rgba(255, 255, 255, 0.45);
        box-shadow: 0 0 10px var(--vault-accent-glow, rgba(139,92,246,0.4));
      }
      .vault-qs-study-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        width: 100%;
        padding: 10px 12px;
        border-radius: 10px;
        background: var(--vault-surface-raised, rgba(255, 255, 255, 0.04));
        border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
        color: var(--vault-text-primary, #f8fafc);
        cursor: pointer;
        text-align: left;
        transition: background 140ms ease, border-color 140ms ease;
      }
      .vault-qs-study-bar:hover {
        background: var(--vault-surface-hover, rgba(255, 255, 255, 0.08));
      }
      .vault-qs-study-bar.active {
        background: rgba(16, 185, 129, 0.16);
        border-color: rgba(16, 185, 129, 0.48);
      }
      .vault-qs-study-left {
        display: flex;
        align-items: center;
        gap: 9px;
      }
      .vault-qs-study-title {
        font-size: 12px;
        font-weight: 600;
        display: block;
      }
      .vault-qs-study-sub {
        font-size: 10px;
        color: var(--vault-text-muted, #94a3b8);
        display: block;
      }
      .vault-qs-study-state {
        font-size: 10.5px;
        font-weight: 700;
        padding: 3px 8px;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.07);
        color: var(--vault-text-secondary, #cbd5e1);
      }
      .vault-qs-study-bar.active .vault-qs-study-state {
        background: rgba(16, 185, 129, 0.28);
        color: #a7f3d0;
      }
      .vault-qs-sliders {
        display: flex;
        flex-direction: column;
        gap: 10px;
        background: var(--vault-surface-raised, rgba(255, 255, 255, 0.03));
        padding: 11px 12px;
        border-radius: 10px;
        border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.06));
      }
      .vault-qs-slider-row {
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .vault-qs-slider-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 11px;
        font-weight: 500;
        color: var(--vault-text-secondary, #a1a1aa);
      }
      .vault-qs-slider-header strong {
        font-variant-numeric: tabular-nums;
        color: var(--vault-text-primary, #f5f3ff);
        font-weight: 600;
      }
      .vault-qs-slider {
        width: 100%;
        height: 4px;
        accent-color: var(--vault-accent-primary, #8b5cf6);
        cursor: pointer;
      }
      .vault-qs-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding-top: 8px;
        border-top: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
        font-size: 11px;
        color: var(--vault-text-muted, #71717a);
      }
      .vault-qs-footer-actions {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .vault-qs-link-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 8px;
        border-radius: 6px;
        border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.08));
        background: transparent;
        color: var(--vault-text-secondary, #a1a1aa);
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
      }
      .vault-qs-link-btn:hover {
        background: var(--vault-surface-hover, rgba(255,255,255,0.08));
        border-color: var(--vault-border-default, rgba(255,255,255,0.16));
        color: var(--vault-text-primary, #fff);
      }
    `;
    document.head.appendChild(s);
  }

  _buildDOM() {
    _popover = document.createElement('div');
    _popover.className = 'vault-quick-settings';
    _popover.setAttribute('role', 'dialog');
    _popover.setAttribute('aria-label', 'Control Center');

    this._updateContent();
    document.body.appendChild(_popover);
  }

  _updateContent() {
    if (!_popover) return;
    const s = settingsManager.getAll();
    const themeMeta = THEMES.find(t => t.id === s.theme) || THEMES[0];
    const accentColor = settingsManager.getActiveAccentHex();
    const accentMeta = s.accent === 'custom'
      ? { name: 'Custom' }
      : (ACCENTS.find(a => a.id === s.accent) || ACCENTS[0]);
    const isReduced = Boolean(s.reducedMotion);
    const isFs = Boolean(document.fullscreenElement);
    const isSoundOn = s.soundEnabled !== false;
    const isDnd = Boolean(s.dndEnabled);
    const isStudy = Boolean(s.studyMode);
    const brightness = Number(s.brightness ?? 100);
    const nightLight = Number(s.nightLight ?? 0);
    const isOnline = navigator.onLine;

    _popover.innerHTML = `
      <div class="vault-qs-header">
        <span class="vault-qs-title">Control Center</span>
        ${s.potatoMode ? `<span class="vault-qs-potato-tag">Potato Mode Active</span>` : ''}
      </div>

      <div class="vault-qs-grid">
        <button type="button" class="vault-qs-btn active" id="qs-theme-btn" title="Cycle Dark Obsidian, Light Alabaster, and Midnight AMOLED">
          <span class="vault-qs-btn__icon">${getUiIconSvg(s.theme === 'light' ? 'sun' : 'moon', { size: 18 })}</span>
          <span class="vault-qs-btn__label">Theme</span>
          <span class="vault-qs-btn__sub">${themeMeta.shortLabel}</span>
        </button>

        <button type="button" class="vault-qs-btn" id="qs-accent-btn" title="Cycle OS Accent Color">
          <span class="vault-qs-btn__icon"><span class="vault-qs-accent-dot" style="background:${accentColor};"></span></span>
          <span class="vault-qs-btn__label">Accent</span>
          <span class="vault-qs-btn__sub">${accentMeta.name}</span>
        </button>

        <button type="button" class="vault-qs-btn ${isReduced ? 'active' : ''}" id="qs-motion-btn" title="Toggle Reduced Motion">
          <span class="vault-qs-btn__icon">${getUiIconSvg('bolt', { size: 18 })}</span>
          <span class="vault-qs-btn__label">Motion</span>
          <span class="vault-qs-btn__sub">${isReduced ? 'Reduced' : 'Full'}</span>
        </button>

        <button type="button" class="vault-qs-btn ${isFs ? 'active' : ''}" id="qs-fs-btn" title="Toggle Fullscreen">
          <span class="vault-qs-btn__icon">${getUiIconSvg('maximize', { size: 18 })}</span>
          <span class="vault-qs-btn__label">Screen</span>
          <span class="vault-qs-btn__sub">${isFs ? 'Fullscreen' : 'Windowed'}</span>
        </button>

        <button type="button" class="vault-qs-btn ${isSoundOn ? 'active' : ''}" id="qs-sound-btn" title="Toggle Synthesized UI Sounds">
          <span class="vault-qs-btn__icon">${getUiIconSvg(isSoundOn ? 'volume' : 'volume-x', { size: 18 })}</span>
          <span class="vault-qs-btn__label">Sounds</span>
          <span class="vault-qs-btn__sub">${isSoundOn ? 'On' : 'Muted'}</span>
        </button>

        <button type="button" class="vault-qs-btn ${isDnd ? 'active' : ''}" id="qs-dnd-btn" title="Do Not Disturb — silence toast popups">
          <span class="vault-qs-btn__icon">${getUiIconSvg(isDnd ? 'bell-off' : 'bell', { size: 18 })}</span>
          <span class="vault-qs-btn__label">Quiet</span>
          <span class="vault-qs-btn__sub">${isDnd ? 'DND On' : 'Alerts On'}</span>
        </button>
      </div>

      <button type="button" class="vault-qs-study-bar ${isStudy ? 'active' : ''}" id="qs-study-btn" title="Hide Activity Hub & UGS Hub across Desktop, Dock & Launcher">
        <span class="vault-qs-study-left">
          ${getUiIconSvg('graduation-cap', { size: 17 })}
          <span>
            <span class="vault-qs-study-title">Study Mode</span>
            <span class="vault-qs-study-sub">${isStudy ? 'Activity Hub & UGS Hub hidden' : 'Hide Activity Hub & UGS Hub'}</span>
          </span>
        </span>
        <span class="vault-qs-study-state">${isStudy ? 'ON' : 'OFF'}</span>
      </button>

      <div class="vault-qs-sliders">
        <div class="vault-qs-slider-row">
          <div class="vault-qs-slider-header">
            <span>Display Brightness</span>
            <strong id="qs-brightness-val">${brightness}%</strong>
          </div>
          <input type="range" class="vault-qs-slider" id="qs-brightness-range" min="35" max="100" step="1" value="${brightness}" aria-label="Display Brightness">
        </div>

        <div class="vault-qs-slider-row">
          <div class="vault-qs-slider-header">
            <span>Night Light Warmth</span>
            <strong id="qs-nightlight-val">${nightLight}%</strong>
          </div>
          <input type="range" class="vault-qs-slider" id="qs-nightlight-range" min="0" max="80" step="1" value="${nightLight}" aria-label="Night Light Warmth">
        </div>
      </div>

      <div class="vault-qs-footer">
        <span>${isOnline ? 'Online' : 'Offline'}</span>
        <div class="vault-qs-footer-actions">
          <button type="button" class="vault-qs-link-btn" id="qs-lock-btn" title="Lock VaultOS (Alt+L)">
            ${getUiIconSvg('lock', { size: 12 })}
            <span>Lock</span>
          </button>
          <button type="button" class="vault-qs-link-btn" id="qs-open-settings">
            <span>Settings</span>
            ${getUiIconSvg('external', { size: 11 })}
          </button>
        </div>
      </div>
    `;

    // Cycle 3 themes: dark -> light -> amoled -> dark
    _popover.querySelector('#qs-theme-btn')?.addEventListener('click', () => {
      const idx = THEMES.findIndex(t => t.id === s.theme);
      const next = THEMES[(idx + 1) % THEMES.length];
      settingsManager.set('theme', next.id);
      soundEngine.playToggle(true);
    });

    // Cycle built-in accent colors
    _popover.querySelector('#qs-accent-btn')?.addEventListener('click', () => {
      const idx = ACCENTS.findIndex(a => a.id === s.accent);
      const next = ACCENTS[(idx + 1) % ACCENTS.length];
      settingsManager.set('accent', next.id);
      soundEngine.playClick();
    });

    // Reduced motion
    _popover.querySelector('#qs-motion-btn')?.addEventListener('click', () => {
      const next = !isReduced;
      settingsManager.set('reducedMotion', next);
      soundEngine.playToggle(next);
    });

    // Fullscreen
    _popover.querySelector('#qs-fs-btn')?.addEventListener('click', () => {
      soundEngine.playClick();
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
      this.close();
    });

    // UI Sounds
    _popover.querySelector('#qs-sound-btn')?.addEventListener('click', () => {
      const next = !isSoundOn;
      settingsManager.set('soundEnabled', next);
      if (next) soundEngine.playToggle(true);
    });

    // Do Not Disturb
    _popover.querySelector('#qs-dnd-btn')?.addEventListener('click', () => {
      const next = !isDnd;
      settingsManager.set('dndEnabled', next);
      soundEngine.playToggle(next);
    });

    // Study Mode
    _popover.querySelector('#qs-study-btn')?.addEventListener('click', () => {
      const next = !isStudy;
      settingsManager.set('studyMode', next);
      soundEngine.playToggle(next);
    });

    // Saved Brightness slider
    const bRange = _popover.querySelector('#qs-brightness-range');
    const bVal = _popover.querySelector('#qs-brightness-val');
    bRange?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (bVal) bVal.textContent = `${val}%`;
      settingsManager.set('brightness', val);
    });

    // Saved Night Light slider
    const nRange = _popover.querySelector('#qs-nightlight-range');
    const nVal = _popover.querySelector('#qs-nightlight-val');
    nRange?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (nVal) nVal.textContent = `${val}%`;
      settingsManager.set('nightLight', val);
    });

    // Lock screen
    _popover.querySelector('#qs-lock-btn')?.addEventListener('click', () => {
      this.close();
      window.authSystem?.lockScreen?.();
    });

    // Open full Settings app
    _popover.querySelector('#qs-open-settings')?.addEventListener('click', () => {
      soundEngine.playClick();
      import('../core/AppRegistry.js').then(m => (m.default || m).launch('settings'));
      this.close();
    });
  }

  toggle() {
    this.init();
    if (_open) {
      this.close();
    } else {
      this.open();
    }
  }

  open() {
    this.init();
    this._updateContent();
    _open = true;
    _popover.classList.add('open');
    soundEngine.playClick();
  }

  close() {
    _open = false;
    if (_popover) _popover.classList.remove('open');
  }
}

const quickSettings = new QuickSettings();
export default quickSettings;
