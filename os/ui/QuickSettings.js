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
import appRegistry from '../core/AppRegistry.js';
import settingsManager, { THEMES, ACCENTS } from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import { isHolidaySeason, isHolidayEnabled } from '../core/HolidayManager.js';
import notificationManager from '../core/NotificationManager.js';
import { getUiIconSvg } from './IconRegistry.js';
import {
  CLOAK_PRESETS,
  getPresetById,
  syncSettingsToPrebootStorage,
  launchAboutBlank,
  launchBlobTab,
  downloadLocalHtmlLauncher,
  openGoogleSitesMirror
} from '../core/cloakEngine.js';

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
    store.on('holiday:changed', () => {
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
    /* Styles imported statically via CSS module */
  }

  _buildDOM() {
    _popover = document.createElement('div');
    _popover.className = 'vault-quick-settings fixed top-[38px] right-3 w-[344px] bg-vault-popover [backdrop-filter:var(--vault-glass-blur-heavy,blur(22px)_saturate(145%))] border border-solid border-vault-border rounded-[14px] shadow-[0_22px_54px_rgba(0,0,0,0.52),inset_0_0_0_1px_var(--vault-border-subtle,rgba(255,255,255,0.04))] z-[9970] p-[14px] text-vault-text font-sans hidden [&.open]:flex flex-col gap-3 select-none animate-vault-qs-in';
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
    const isHolidayWin = isHolidaySeason();
    const isHolidayOn = isHolidayEnabled(s);
    const brightness = Number(s.brightness ?? 100);
    const nightLight = Number(s.nightLight ?? 0);
    const isOnline = navigator.onLine;

    const tileBase = 'vault-qs-btn group flex flex-col items-center justify-center gap-[6px] py-[11px] px-[6px] bg-[var(--vault-surface-raised,rgba(255,255,255,0.04))] border border-solid border-vault-border-subtle rounded-[10px] text-vault-text-secondary cursor-pointer transition-[background,border-color,color,transform] duration-[140ms] hover:bg-vault-hover hover:border-vault-border hover:text-vault-text active:scale-[0.97] [&.active]:bg-vault-accent-soft [&.active]:border-vault-accent-border [&.active]:text-vault-text';
    const tileSub = 'vault-qs-btn__sub text-[9.5px] text-vault-text-muted leading-none group-[.active]:text-vault-accent-light';
    const linkBtn = 'vault-qs-link-btn inline-flex items-center gap-1 py-1 px-2 rounded-[6px] border border-solid border-vault-border-subtle bg-transparent text-vault-text-secondary text-[11px] font-semibold cursor-pointer transition-[background,color,border-color] duration-120 hover:bg-vault-hover hover:border-vault-border hover:text-vault-text';

    _popover.innerHTML = `
      <div class="vault-qs-header flex items-center justify-between px-[2px]">
        <span class="vault-qs-title text-[12px] font-bold tracking-[0.04em] uppercase text-vault-text-secondary">Control Center</span>
        ${s.potatoMode ? `<span class="vault-qs-potato-tag text-[10.5px] font-semibold text-[#f59e0b]">Potato Mode Active</span>` : ''}
      </div>

      <div class="vault-qs-grid grid grid-cols-3 gap-2">
        <button type="button" class="${tileBase} active" id="qs-theme-btn" title="Cycle Dark Obsidian, Light Alabaster, and Midnight AMOLED">
          <span class="vault-qs-btn__icon inline-flex items-center justify-center h-5">${getUiIconSvg(s.theme === 'light' ? 'sun' : 'moon', { size: 18 })}</span>
          <span class="vault-qs-btn__label text-[11px] font-semibold leading-[1.15] text-center whitespace-nowrap overflow-hidden text-ellipsis max-w-full">Theme</span>
          <span class="${tileSub}">${themeMeta.shortLabel}</span>
        </button>

        <button type="button" class="${tileBase}" id="qs-accent-btn" title="Cycle OS Accent Color">
          <span class="vault-qs-btn__icon inline-flex items-center justify-center h-5"><span class="vault-qs-accent-dot w-[14px] h-[14px] rounded-full border-2 border-solid border-white/45 shadow-[0_0_10px_var(--vault-accent-glow,rgba(139,92,246,0.4))]" style="background:${accentColor};"></span></span>
          <span class="vault-qs-btn__label text-[11px] font-semibold leading-[1.15] text-center whitespace-nowrap overflow-hidden text-ellipsis max-w-full">Accent</span>
          <span class="${tileSub}">${accentMeta.name}</span>
        </button>

        <button type="button" class="${tileBase} ${isReduced ? 'active' : ''}" id="qs-motion-btn" title="Toggle Reduced Motion">
          <span class="vault-qs-btn__icon inline-flex items-center justify-center h-5">${getUiIconSvg('bolt', { size: 18 })}</span>
          <span class="vault-qs-btn__label text-[11px] font-semibold leading-[1.15] text-center whitespace-nowrap overflow-hidden text-ellipsis max-w-full">Motion</span>
          <span class="${tileSub}">${isReduced ? 'Reduced' : 'Full'}</span>
        </button>

        <button type="button" class="${tileBase} ${isFs ? 'active' : ''}" id="qs-fs-btn" title="Toggle Fullscreen">
          <span class="vault-qs-btn__icon inline-flex items-center justify-center h-5">${getUiIconSvg('maximize', { size: 18 })}</span>
          <span class="vault-qs-btn__label text-[11px] font-semibold leading-[1.15] text-center whitespace-nowrap overflow-hidden text-ellipsis max-w-full">Screen</span>
          <span class="${tileSub}">${isFs ? 'Fullscreen' : 'Windowed'}</span>
        </button>

        <button type="button" class="${tileBase} ${isSoundOn ? 'active' : ''}" id="qs-sound-btn" title="Toggle Synthesized UI Sounds">
          <span class="vault-qs-btn__icon inline-flex items-center justify-center h-5">${getUiIconSvg(isSoundOn ? 'volume' : 'volume-x', { size: 18 })}</span>
          <span class="vault-qs-btn__label text-[11px] font-semibold leading-[1.15] text-center whitespace-nowrap overflow-hidden text-ellipsis max-w-full">Sounds</span>
          <span class="${tileSub}">${isSoundOn ? 'On' : 'Muted'}</span>
        </button>

        <button type="button" class="${tileBase} ${isDnd ? 'active' : ''}" id="qs-dnd-btn" title="Do Not Disturb — silence toast popups">
          <span class="vault-qs-btn__icon inline-flex items-center justify-center h-5">${getUiIconSvg(isDnd ? 'bell-off' : 'bell', { size: 18 })}</span>
          <span class="vault-qs-btn__label text-[11px] font-semibold leading-[1.15] text-center whitespace-nowrap overflow-hidden text-ellipsis max-w-full">Quiet</span>
          <span class="${tileSub}">${isDnd ? 'DND On' : 'Alerts On'}</span>
        </button>
      </div>

      <button type="button" class="vault-qs-study-bar group flex items-center justify-between gap-[10px] w-full py-[10px] px-3 rounded-[10px] bg-[var(--vault-surface-raised,rgba(255,255,255,0.04))] border border-solid border-vault-border-subtle text-vault-text cursor-pointer text-left transition-[background,border-color] duration-[140ms] hover:bg-vault-hover [&.active]:bg-emerald-500/16 [&.active]:border-emerald-500/48 ${isStudy ? 'active' : ''}" id="qs-study-btn" title="Hide Activity Hub & Obsidian Casino across Desktop, Dock & Launcher">
        <span class="vault-qs-study-left flex items-center gap-[9px]">
          ${getUiIconSvg('graduation-cap', { size: 17 })}
          <span>
            <span class="vault-qs-study-title text-[12px] font-semibold block">Study Mode</span>
            <span class="vault-qs-study-sub text-[10px] text-vault-text-muted block">${isStudy ? 'Activity Hub & Casino hidden' : 'Hide Activity Hub & Casino'}</span>
          </span>
        </span>
        <span class="vault-qs-study-state text-[10.5px] font-bold py-[3px] px-2 rounded-[6px] bg-white/[0.07] text-vault-text-secondary group-[.active]:bg-emerald-500/28 group-[.active]:text-emerald-200">${isStudy ? 'ON' : 'OFF'}</span>
      </button>

      ${(() => {
        const activePreset = getPresetById(s.tabAppearancePreset || 'none');
        const activeLabel = s.tabAppearancePreset === 'custom'
          ? (s.tabAppearanceTitle || 'Custom')
          : (activePreset.shortName || activePreset.name);
        const miniAction = 'flex-1 py-[5px] px-[6px] rounded-[7px] border border-solid border-vault-border-subtle bg-transparent text-vault-text-secondary text-[10.5px] font-semibold cursor-pointer transition hover:bg-vault-hover hover:border-vault-border hover:text-vault-text text-center whitespace-nowrap';
        return `
      <div class="flex flex-col gap-[7px] py-[9px] px-3 rounded-[10px] bg-[var(--vault-surface-raised,rgba(255,255,255,0.04))] border border-solid border-vault-border-subtle">
        <div class="flex items-center justify-between gap-2">
          <button type="button" id="qs-cloak-cycle-btn" class="flex items-center gap-2 min-w-0 flex-1 p-0 border-0 bg-transparent text-left cursor-pointer text-vault-text" title="Click to cycle Tab Cloak preset">
            ${getUiIconSvg('shield', { size: 15 })}
            <span class="min-w-0">
              <span class="text-[11.5px] font-semibold block leading-tight">Tab Cloak</span>
              <span class="text-[10px] text-vault-text-muted block truncate">${activeLabel}</span>
            </span>
          </button>
          <button type="button" id="qs-aboutblank-btn" class="py-[5px] px-[9px] rounded-[7px] border border-solid border-vault-accent-border bg-vault-accent-soft text-vault-text text-[11px] font-semibold cursor-pointer transition hover:brightness-110 shrink-0" title="Launch VaultOS in an about:blank tab">about:blank</button>
        </div>
        <div class="flex items-center gap-[5px]">
          <button type="button" id="qs-blob-btn" class="${miniAction}" title="Open in a Blob URL cloaked tab">Blob Tab</button>
          <button type="button" id="qs-html-btn" class="${miniAction}" title="Download standalone local .html launcher">Local .html</button>
          <button type="button" id="qs-sites-btn" class="${miniAction}" title="Open Google Sites mirror">Google Sites</button>
        </div>
      </div>
        `;
      })()}

      ${isHolidayWin ? `
      <button type="button" class="vault-qs-holiday-bar group flex items-center justify-between gap-[10px] w-full py-[9px] px-3 rounded-[10px] bg-[var(--vault-surface-raised,rgba(255,255,255,0.04))] border border-solid border-vault-border-subtle text-vault-text cursor-pointer text-left transition-[background,border-color] duration-[140ms] hover:bg-vault-hover ${isHolidayOn ? 'active' : ''}" id="qs-holiday-btn" title="Toggle cozy December snowfall, fairy lights & seasonal touches">
        <span class="vault-qs-study-left flex items-center gap-[9px]">
          ${getUiIconSvg('snowflake', { size: 17 })}
          <span>
            <span class="vault-qs-study-title text-[12px] font-semibold block">Winter Holiday Mode</span>
            <span class="vault-qs-study-sub text-[10px] text-vault-text-muted block">${isHolidayOn ? 'Snowfall, fairy lights & cozy touches active' : 'December visuals paused'}</span>
          </span>
        </span>
        <span class="vault-qs-study-state text-[10.5px] font-bold py-[3px] px-2 rounded-[6px] bg-white/[0.07] text-vault-text-secondary">${isHolidayOn ? 'ON' : 'OFF'}</span>
      </button>
      ` : ''}

      <div class="vault-qs-sliders flex flex-col gap-[10px] bg-[var(--vault-surface-raised,rgba(255,255,255,0.03))] py-[11px] px-3 rounded-[10px] border border-solid border-vault-border-muted">
        <div class="vault-qs-slider-row flex flex-col gap-[5px]">
          <div class="vault-qs-slider-header flex justify-between items-center text-[11px] font-medium text-vault-text-secondary">
            <span>Display Brightness</span>
            <strong id="qs-brightness-val" class="tabular-nums text-vault-text font-semibold">${brightness}%</strong>
          </div>
          <input type="range" class="vault-qs-slider w-full h-1 accent-vault-accent cursor-pointer" id="qs-brightness-range" min="35" max="100" step="1" value="${brightness}" aria-label="Display Brightness">
        </div>

        <div class="vault-qs-slider-row flex flex-col gap-[5px]">
          <div class="vault-qs-slider-header flex justify-between items-center text-[11px] font-medium text-vault-text-secondary">
            <span>Night Light Warmth</span>
            <strong id="qs-nightlight-val" class="tabular-nums text-vault-text font-semibold">${nightLight}%</strong>
          </div>
          <input type="range" class="vault-qs-slider w-full h-1 accent-vault-accent cursor-pointer" id="qs-nightlight-range" min="0" max="80" step="1" value="${nightLight}" aria-label="Night Light Warmth">
        </div>
      </div>

      <div class="vault-qs-footer flex justify-between items-center pt-2 border-t border-solid border-vault-border-subtle text-[11px] text-vault-text-muted">
        <span>${isOnline ? 'Online' : 'Offline'}</span>
        <div class="vault-qs-footer-actions flex items-center gap-[6px]">
          <button type="button" class="${linkBtn}" id="qs-lock-btn" title="Lock VaultOS (Alt+L)">
            ${getUiIconSvg('lock', { size: 12 })}
            <span>Lock</span>
          </button>
          <button type="button" class="${linkBtn}" id="qs-open-settings">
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

    // Quick Tab Cloak cycle & cloaked launchers
    _popover.querySelector('#qs-cloak-cycle-btn')?.addEventListener('click', () => {
      const cycleIds = CLOAK_PRESETS.filter((p) => p.id !== 'custom').map((p) => p.id);
      const currIdx = cycleIds.indexOf(s.tabAppearancePreset || 'none');
      const nextId = cycleIds[(currIdx + 1) % cycleIds.length];
      settingsManager.set('tabAppearancePreset', nextId);
      soundEngine.playClick();
    });

    _popover.querySelector('#qs-aboutblank-btn')?.addEventListener('click', () => {
      soundEngine.playClick();
      const res = launchAboutBlank(syncSettingsToPrebootStorage(settingsManager.getAll()), { redirectOriginal: true });
      if (!res.ok) {
        notificationManager.notify({
          title: 'Popup Blocked',
          message: 'Allow popups for this site, or try Blob Tab / Local .html.',
          type: 'warning',
          duration: 3600
        });
      }
      this.close();
    });

    _popover.querySelector('#qs-blob-btn')?.addEventListener('click', () => {
      soundEngine.playClick();
      const res = launchBlobTab(syncSettingsToPrebootStorage(settingsManager.getAll()), { redirectOriginal: true });
      if (!res.ok) {
        notificationManager.notify({
          title: 'Popup Blocked',
          message: 'Allow popups for this site or download the Local .html launcher.',
          type: 'warning',
          duration: 3400
        });
      }
      this.close();
    });

    _popover.querySelector('#qs-html-btn')?.addEventListener('click', () => {
      soundEngine.playClick();
      const res = downloadLocalHtmlLauncher(syncSettingsToPrebootStorage(settingsManager.getAll()));
      if (res.ok) {
        notificationManager.notify({
          title: 'Local Launcher Saved',
          message: `Downloaded ${res.filename}. Double-click it anytime to launch cloaked.`,
          type: 'success',
          duration: 3200
        });
      }
      this.close();
    });

    _popover.querySelector('#qs-sites-btn')?.addEventListener('click', () => {
      soundEngine.playClick();
      openGoogleSitesMirror(syncSettingsToPrebootStorage(settingsManager.getAll()), { newTab: true });
      this.close();
    });

    // December Holiday Mode
    _popover.querySelector('#qs-holiday-btn')?.addEventListener('click', () => {
      const next = !(s.holidayModeEnabled !== false);
      settingsManager.set('holidayModeEnabled', next);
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
      appRegistry.launch('settings');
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
