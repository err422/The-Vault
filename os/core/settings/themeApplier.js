import store from '../Store.js';
import soundEngine from '../SoundEngine.js';
import { THEMES, WALLPAPERS, AMBIENT_WALLPAPERS } from './wallpapers.js';
import { FONT_PRESETS, TAB_APPEARANCE_PRESETS, ACCENTS, DEFAULT_DOCK_PINNED_APPS } from './presetsAndDefaults.js';
import { sanitizeWallpaperUrl, isVideoWallpaperUrl, sanitizeHttpUrl, sanitizeHexColor, hexToRgb, mixHex, eventToKeyCombo } from './settingsUtils.js';
import {
  applyTabCloakToDocument,
  setAntiCloseProtection,
  triggerPanicRedirect,
  DEFAULT_REDIRECT_URL
} from '../cloakEngine.js';

class _Mixin {
  _ensureDisplayOverlay() {
    if (this._displayOverlay && this._displayOverlay.isConnected) return this._displayOverlay;
    let overlay = document.getElementById('vault-display-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'vault-display-overlay';
      overlay.setAttribute('aria-hidden', 'true');
      overlay.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483600;transition:background-color 120ms ease;';

      const dimLayer = document.createElement('div');
      dimLayer.id = 'vault-display-dim';
      dimLayer.style.cssText = 'position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity 120ms ease;';

      const warmLayer = document.createElement('div');
      warmLayer.id = 'vault-display-nightlight';
      warmLayer.style.cssText = 'position:absolute;inset:0;background:rgb(255,148,48);mix-blend-mode:multiply;opacity:0;pointer-events:none;transition:opacity 180ms ease;';

      overlay.append(dimLayer, warmLayer);
      document.body.appendChild(overlay);
    }
    this._displayOverlay = overlay;
    return overlay;
  }

  _applyDisplayFilters() {
    const overlay = this._ensureDisplayOverlay();
    const dim = overlay.querySelector('#vault-display-dim');
    const warm = overlay.querySelector('#vault-display-nightlight');
    const brightness = Math.max(35, Math.min(100, Number(this._settings.brightness ?? 100)));
    const nightLight = Math.max(0, Math.min(80, Number(this._settings.nightLight ?? 0)));

    if (dim) {
      const dimOpacity = Math.max(0, Math.min(0.68, (100 - brightness) / 100));
      dim.style.opacity = dimOpacity.toFixed(3);
    }
    if (warm) {
      const warmOpacity = Math.max(0, Math.min(0.42, (nightLight / 80) * 0.42));
      warm.style.opacity = warmOpacity.toFixed(3);
    }
  }

  _resolveTimeOfDayPhase(date = new Date()) {
    const h = date.getHours() + date.getMinutes() / 60;
    if (h >= 5 && h < 8.5) {
      return {
        phase: 'dawn',
        isDay: true,
        bg: 'radial-gradient(ellipse at 22% 85%, rgba(251, 146, 60, 0.24), transparent 62%), radial-gradient(ellipse at 82% 20%, rgba(167, 139, 250, 0.20), transparent 58%)',
        blend: 'screen',
      };
    }
    if (h >= 8.5 && h < 17) {
      return {
        phase: 'day',
        isDay: true,
        bg: 'radial-gradient(ellipse at 72% 14%, rgba(56, 189, 248, 0.16), transparent 60%), linear-gradient(180deg, rgba(254, 249, 195, 0.06), transparent 55%)',
        blend: 'screen',
      };
    }
    if (h >= 17 && h < 20.5) {
      return {
        phase: 'dusk',
        isDay: false,
        bg: 'radial-gradient(ellipse at 80% 82%, rgba(244, 63, 94, 0.24), transparent 62%), radial-gradient(ellipse at 20% 18%, rgba(99, 102, 241, 0.22), transparent 60%)',
        blend: 'screen',
      };
    }
    return {
      phase: 'night',
      isDay: false,
      bg: 'radial-gradient(ellipse at 50% 10%, rgba(30, 27, 75, 0.34), transparent 65%), linear-gradient(180deg, rgba(2, 6, 23, 0.18), rgba(15, 23, 42, 0.28))',
      blend: 'multiply',
    };
  }

  _applyDynamicTimeOfDay() {
    const enabled = Boolean(this._settings.dynamicTimeLighting);
    const autoTheme = Boolean(this._settings.autoDayNightTheme);
    const info = this._resolveTimeOfDayPhase(new Date());
    document.documentElement.setAttribute('data-time-phase', enabled ? info.phase : 'off');

    let layer = document.getElementById('vault-dynamic-tod-layer');
    if (enabled) {
      if (!layer) {
        layer = document.createElement('div');
        layer.id = 'vault-dynamic-tod-layer';
        layer.setAttribute('aria-hidden', 'true');
        layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2;transition:background 900ms ease,opacity 700ms ease;';
        const desktopEl = document.getElementById('vault-desktop');
        if (desktopEl) desktopEl.appendChild(layer);
        else document.body.appendChild(layer);
      }
      layer.style.background = info.bg;
      layer.style.mixBlendMode = info.blend;
      layer.style.opacity = '1';
    } else if (layer) {
      layer.style.opacity = '0';
    }

    if (autoTheme) {
      const desired = info.isDay ? 'light' : 'dark';
      if (this._settings.theme !== desired) {
        this._settings.theme = desired;
        document.documentElement.setAttribute('data-theme', desired);
        store.setState('theme', desired);
        store.emit('theme:changed', desired);
      }
    }

    if ((enabled || autoTheme) && !this._todInterval) {
      this._todInterval = window.setInterval(() => {
        if (!this._settings.dynamicTimeLighting && !this._settings.autoDayNightTheme) {
          window.clearInterval(this._todInterval);
          this._todInterval = null;
          return;
        }
        this._applyDynamicTimeOfDay();
      }, 60000);
    }
  }

  _applyAccentTokens() {
    const doc = document.documentElement;
    let primary = '#8b5cf6';
    let secondary = '#a78bfa';

    if (this._settings.accent === 'custom') {
      primary = sanitizeHexColor(this._settings.customAccentHex, '#8b5cf6');
      secondary = mixHex(primary, '#ffffff', 0.28);
    } else {
      const acc = ACCENTS.find((a) => a.id === this._settings.accent) || ACCENTS[0];
      primary = acc.primary;
      secondary = acc.secondary;
    }

    const tertiary = mixHex(primary, '#111827', 0.22);
    const { r, g, b } = hexToRgb(primary);

    doc.style.setProperty('--vault-accent-primary', primary);
    doc.style.setProperty('--vault-accent-secondary', secondary);
    doc.style.setProperty('--vault-accent-tertiary', tertiary);
    doc.style.setProperty('--vault-accent-rgb', `${r}, ${g}, ${b}`);
    doc.style.setProperty('--vault-accent-glow', `rgba(${r}, ${g}, ${b}, 0.28)`);
    doc.style.setProperty('--vault-accent-glow-strong', `rgba(${r}, ${g}, ${b}, 0.45)`);
    doc.style.setProperty('--vault-accent-soft', `rgba(${r}, ${g}, ${b}, 0.16)`);
    doc.style.setProperty('--vault-accent-border', `rgba(${r}, ${g}, ${b}, 0.46)`);
    doc.style.setProperty('--vault-border-focused', `rgba(${r}, ${g}, ${b}, 0.48)`);
    doc.style.setProperty('--vault-text-link', secondary);
    doc.style.setProperty('--vault-scrollbar-thumb-hover', `rgba(${r}, ${g}, ${b}, 0.48)`);
    doc.style.setProperty(
      '--vault-accent-gradient',
      `linear-gradient(135deg, ${secondary} 0%, ${primary} 55%, ${tertiary} 100%)`
    );

    if (this._settings.starsMatchAccent) {
      this._applyStarfieldConfig();
    }
  }

  _applyGlassBlur() {
    const doc = document.documentElement;
    const blurPx = Math.max(0, Math.min(28, Number(this._settings.glassBlur ?? 18)));
    doc.setAttribute('data-reduce-transparency', this._settings.reduceTransparency ? 'true' : 'false');
    doc.style.setProperty('--vault-glass-blur-px', `${blurPx}px`);
    if (blurPx <= 0) {
      doc.style.setProperty('--vault-glass-blur', 'none');
      doc.style.setProperty('--vault-glass-blur-heavy', 'none');
      doc.style.setProperty('--vault-glass-blur-light', 'none');
      doc.setAttribute('data-glass-solid', 'true');
    } else {
      const heavy = Math.min(34, Math.round(blurPx * 1.35));
      const light = Math.max(4, Math.round(blurPx * 0.6));
      doc.style.setProperty('--vault-glass-blur', `blur(${blurPx}px) saturate(140%)`);
      doc.style.setProperty('--vault-glass-blur-heavy', `blur(${heavy}px) saturate(150%)`);
      doc.style.setProperty('--vault-glass-blur-light', `blur(${light}px) saturate(125%)`);
      doc.removeAttribute('data-glass-solid');
    }
  }

  _applyStarfieldConfig() {
    if (!window.VaultStars?.configure) return;
    window.VaultStars.configure({
      enabled: Boolean(this._settings.starsEnabled),
      density: this._settings.starDensity,
      speed: this._settings.starSpeed,
      twinkle: Boolean(this._settings.starsTwinkle),
      shootingStars: Boolean(this._settings.shootingStars),
      matchAccent: Boolean(this._settings.starsMatchAccent),
      reducedMotion: Boolean(this._settings.reducedMotion)
    });
  }

  _applyTabAppearance() {
    applyTabCloakToDocument({
      presetId: this._settings.tabAppearancePreset || 'none',
      customTitle: this._settings.tabAppearanceTitle || '',
      customIcon: this._settings.tabAppearanceIcon || ''
    });
  }

  _applyAntiClose() {
    setAntiCloseProtection(Boolean(this._settings.antiCloseEnabled));
  }

  _installFullscreenEscLock() {
    if (this._fullscreenEscLockInstalled) return;
    this._fullscreenEscLockInstalled = true;

    const HOLD_MS = 1200;
    let escDownAt = 0;
    let holdRaf = 0;
    let pillEl = null;

    const ensurePill = () => {
      if (pillEl && document.body.contains(pillEl)) return pillEl;
      if (!document.getElementById('vault-fs-esc-styles')) {
        /* Styles imported statically via CSS module */
      }
      pillEl = document.createElement('div');
      pillEl.className = 'vault-fs-esc-pill fixed top-[44px] left-1/2 [transform:translateX(-50%)_translateY(-8px)] z-[2147483600] flex flex-col gap-[6px] min-w-[210px] py-[9px] px-[14px] rounded-[12px] bg-[rgba(12,12,20,0.92)] border border-solid border-[rgba(255,255,255,0.16)] text-[#f8fafc] font-sans text-[12px] font-semibold shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-[16px] opacity-0 pointer-events-none transition-[opacity,transform] duration-[120ms] ease-in-out [&.visible]:opacity-100 [&.visible]:[transform:translateX(-50%)_translateY(0)]';
      pillEl.innerHTML = `
        <span>Hold Esc to exit fullscreen</span>
        <div class="vault-fs-esc-pill__track h-[4px] rounded-[999px] bg-[rgba(255,255,255,0.16)] overflow-hidden"><div class="vault-fs-esc-pill__fill h-full w-0 rounded-[999px] bg-[var(--vault-accent-primary,#8b5cf6)]"></div></div>
      `;
      document.body.appendChild(pillEl);
      return pillEl;
    };

    const cancelHold = () => {
      escDownAt = 0;
      if (holdRaf) {
        cancelAnimationFrame(holdRaf);
        holdRaf = 0;
      }
      if (pillEl) {
        pillEl.classList.remove('visible');
        const fill = pillEl.querySelector('.vault-fs-esc-pill__fill');
        if (fill) fill.style.width = '0%';
      }
    };

    const isFullscreen = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);

    const onFsChange = () => {
      cancelHold();
      this._syncFullscreenKeyboardLock();
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);

    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!this._settings.holdEscToExitFullscreen) return;
      if (!isFullscreen()) return;
      if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.repeat) return;

      escDownAt = performance.now();
      const pill = ensurePill();
      const fill = pill.querySelector('.vault-fs-esc-pill__fill');

      const tick = (now) => {
        if (!escDownAt || !isFullscreen()) {
          cancelHold();
          return;
        }
        const elapsed = now - escDownAt;
        // Wait 180ms before showing the pill so normal quick Esc pauses never flash the HUD
        if (elapsed >= 180) {
          pill.classList.add('visible');
          const pct = Math.min(100, Math.round(((elapsed - 180) / (HOLD_MS - 180)) * 100));
          if (fill) fill.style.width = `${pct}%`;
        }
        if (elapsed >= HOLD_MS) {
          cancelHold();
          try {
            if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
          } catch {}
          return;
        }
        holdRaf = requestAnimationFrame(tick);
      };
      holdRaf = requestAnimationFrame(tick);
    }, true);

    window.addEventListener('keyup', (e) => {
      if (e.key === 'Escape') cancelHold();
    }, true);
    window.addEventListener('blur', cancelHold);
  }

  _syncFullscreenKeyboardLock() {
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    const kb = typeof navigator !== 'undefined' ? navigator.keyboard : null;
    if (!kb) return;
    if (isFs && this._settings.holdEscToExitFullscreen !== false) {
      if (typeof kb.lock === 'function') {
        kb.lock(['Escape']).catch(() => {});
      }
    } else if (typeof kb.unlock === 'function') {
      try { kb.unlock(); } catch {}
    }
  }

  _installQuickSwitchListener() {
    if (this._quickSwitchHandlerInstalled) return;
    this._quickSwitchHandlerInstalled = true;

    window.addEventListener('keydown', (e) => {
      if (this._isRecordingQuickSwitch) return;
      if (!this._settings.quickSwitchEnabled) return;
      const targetCombo = this._settings.quickSwitchCombo;
      if (!targetCombo) return;

      // Never hijack typing inside inputs unless the combo uses a modifier or Escape/Function key
      const tag = (e.target?.tagName || '').toLowerCase();
      const inEditable = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;
      const pressed = eventToKeyCombo(e);
      if (!pressed) return;
      if (inEditable && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey && !/^F\d+$/.test(pressed) && pressed !== 'Escape') {
        return;
      }

      if (pressed.toLowerCase() === targetCombo.toLowerCase()) {
        e.preventDefault();
        e.stopPropagation();
        this.triggerQuickSwitch();
      }
    }, true);
  }

  triggerQuickSwitch() {
    const url = sanitizeHttpUrl(this._settings.quickSwitchUrl, DEFAULT_REDIRECT_URL);
    triggerPanicRedirect(url);
  }

  applySetting(key, value) {
    const doc = document.documentElement;

    switch (key) {
      case 'theme':
        doc.setAttribute('data-theme', value);
        store.setState('theme', value);
        store.emit('theme:changed', value);
        break;

      case 'accent':
      case 'customAccentHex':
        this._applyAccentTokens();
        break;

      case 'wallpaper':
      case 'customWallpaperUrl': {
        let wpValue = '';
        const safeCustomUrl = sanitizeWallpaperUrl(this._settings.customWallpaperUrl);
        if (safeCustomUrl) {
          wpValue = isVideoWallpaperUrl(safeCustomUrl)
            ? 'linear-gradient(180deg, #06060b 0%, #06060b 100%)'
            : `url("${safeCustomUrl}")`;
        } else {
          const wp = WALLPAPERS.find((w) => w.id === this._settings.wallpaper) || WALLPAPERS[0];
          wpValue = wp.value.startsWith('http') || wp.value.startsWith('/')
            ? `url("${wp.value}")`
            : wp.value;
        }
        doc.style.setProperty('--vault-wallpaper', wpValue);
        store.setState('desktop.wallpaper', wpValue);
        store.emit('wallpaper:changed', wpValue);
        break;
      }

      case 'wallpaperDim': {
        const dimPct = Math.max(0, Math.min(70, Math.round(Number(value) || 0)));
        doc.style.setProperty('--vault-wallpaper-dim', (dimPct / 100).toFixed(3));
        store.setState('desktop.wallpaperDim', dimPct);
        break;
      }

      case 'glassBlur':
      case 'reduceTransparency':
        this._applyGlassBlur();
        break;

      case 'monochromeWindowControls':
        doc.setAttribute('data-window-controls', value ? 'mono' : 'color');
        break;

      case 'fontFamily': {
        const preset = FONT_PRESETS.find((f) => f.id === value) || FONT_PRESETS[0];
        doc.style.setProperty('--vault-font-sans', preset.sans);
        doc.style.setProperty('--vault-font-display', preset.display);
        break;
      }

      case 'uiScale': {
        const scale = Math.max(90, Math.min(115, Number(value) || 100));
        doc.style.setProperty('--vault-ui-scale', String(scale / 100));
        doc.style.fontSize = `${(16 * scale) / 100}px`;
        break;
      }

      case 'starsEnabled':
      case 'starDensity':
      case 'starSpeed':
      case 'starsTwinkle':
      case 'shootingStars':
      case 'starsMatchAccent':
        this._applyStarfieldConfig();
        break;

      case 'reducedMotion':
        doc.setAttribute('data-reduced-motion', String(Boolean(value)));
        this._applyStarfieldConfig();
        break;

      case 'dockAutoHide':
        store.setState('dock.autoHide', Boolean(value));
        doc.style.setProperty('--vault-taskbar-height', value || this._settings.dockPosition !== 'bottom' ? '0px' : '72px');
        break;

      case 'dockPosition':
        doc.setAttribute('data-dock-position', value || 'bottom');
        doc.style.setProperty('--vault-taskbar-height', this._settings.dockAutoHide || value !== 'bottom' ? '0px' : '72px');
        store.setState('dock.position', value || 'bottom');
        break;

      case 'dockPinnedApps':
        store.setState('dock.pinned', Array.isArray(value) ? [...value] : [...DEFAULT_DOCK_PINNED_APPS]);
        break;

      case 'dockIconSize':
        doc.style.setProperty('--vault-dock-icon-size', `${Math.max(34, Math.min(56, Number(value) || 42))}px`);
        store.setState('dock.iconSize', Number(value) || 42);
        break;

      case 'dockMagnification':
        store.setState('dock.magnification', Boolean(value));
        break;

      case 'topBarStyle':
        doc.setAttribute('data-topbar-style', value || 'full');
        break;

      case 'topBarDensity': {
        const hMap = { compact: 28, standard: 32, comfortable: 36 };
        const h = hMap[value] || 32;
        doc.setAttribute('data-topbar-density', value || 'standard');
        doc.style.setProperty('--vault-menubar-height', `${h}px`);
        doc.style.setProperty('--vault-desktop-padding-top', `${h + 8}px`);
        break;
      }

      case 'ambientWallpaper':
      case 'ambientIntensity':
        doc.setAttribute('data-ambient-wallpaper', this._settings.ambientWallpaper || 'none');
        store.emit('desktop:ambientChanged', {
          scene: this._settings.ambientWallpaper || 'none',
          intensity: Number(this._settings.ambientIntensity ?? 0.75)
        });
        break;

      case 'desktopIconSize':
      case 'snapToGrid':
        store.setState(`desktop.${key}`, value);
        break;

      case 'brightness':
      case 'nightLight':
        this._applyDisplayFilters();
        break;

      case 'soundEnabled':
      case 'soundVolume':
      case 'dndEnabled':
        soundEngine.configure({
          enabled: Boolean(this._settings.soundEnabled),
          volume: Number(this._settings.soundVolume ?? 55),
          dnd: Boolean(this._settings.dndEnabled)
        });
        break;

      case 'tabAppearancePreset':
      case 'tabAppearanceTitle':
      case 'tabAppearanceIcon':
        this._applyTabAppearance();
        break;

      case 'antiCloseEnabled':
        this._applyAntiClose();
        break;

      case 'holdEscToExitFullscreen':
        this._syncFullscreenKeyboardLock();
        break;

      case 'studyMode':
        doc.setAttribute('data-study-mode', value ? 'true' : 'false');
        break;

      case 'dynamicTimeLighting':
      case 'autoDayNightTheme':
        this._applyDynamicTimeOfDay();
        break;

      default:
        break;
    }
  }

  applyAll() {
    for (const [k, v] of Object.entries(this._settings)) {
      this.applySetting(k, v);
    }
  }

}

export function attachThemeApplier(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    const desc = Object.getOwnPropertyDescriptor(_Mixin.prototype, key);
    if (desc) Object.defineProperty(TargetClass.prototype, key, desc);
  }
}
