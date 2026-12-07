/**
 * ============================================================================
 *  SettingsManager.js — Zero-Placebo Settings & Runtime Engine for VaultOS
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  Remember when half the checkboxes in Settings just saved a boolean into
 *  localStorage and went back to sleep? Yeah, we evicted those freeloaders.
 *  Every single key in DEFAULT_SETTINGS now drives a real CSS token, DOM
 *  overlay, audio engine, stealth cloaker, starfield knob, or OS listener.
 *
 *  FRAGILE-CODE WARNING:
 *  NEVER apply `filter: brightness(...)` directly to `document.documentElement`!
 *  In Chrome/Safari, adding a CSS filter to <html> traps `position: fixed`
 *  elements inside a new containing block and snaps windows/docks into chaos.
 *  That's why Brightness & Night Light live on `#vault-display-overlay` instead.
 *
 *  PLAIN-ENGLISH RECAP:
 *  - Accent colors compute a full RGB + lighter/darker ramp so Light Alabaster,
 *    Dark Obsidian, and Midnight AMOLED all stay crisp and legible.
 *  - Potato Mode snapshots your visual settings before nuking blur/stars/motion
 *    so turning Potato Mode back OFF restores your exact aesthetic.
 * ============================================================================
 */

import store from './Store.js';
import soundEngine from './SoundEngine.js';

const STORAGE_KEY = 'vault_os_settings_v1';
const WINDOW_SESSION_KEY = 'vault_os_window_session_v1';

export const THEMES = [
  {
    id: 'dark',
    name: 'Dark Obsidian',
    shortLabel: 'Obsidian',
    desc: 'Deep neutral glass & crisp 1px borders',
    description: 'Deep neutral glass & crisp 1px borders',
    previewBg: 'linear-gradient(135deg, #161622 0%, #09090f 100%)'
  },
  {
    id: 'light',
    name: 'Light Alabaster',
    shortLabel: 'Alabaster',
    desc: 'Clean daylight alabaster & ink slate',
    description: 'Clean daylight alabaster & ink slate',
    previewBg: 'linear-gradient(135deg, #ffffff 0%, #ede9fe 100%)'
  },
  {
    id: 'amoled',
    name: 'Midnight AMOLED',
    shortLabel: 'AMOLED',
    desc: 'True #000000 black for pure OLED contrast',
    description: 'True #000000 black for pure OLED contrast',
    previewBg: '#000000'
  }
];

export const WALLPAPERS = [
  { id: 'vault-default', name: 'Vault Deep (Default)', value: 'linear-gradient(to top, #1a0033, #0d001a, #000000)' },
  { id: 'nebula-purple', name: 'Cosmic Nebula', value: 'radial-gradient(ellipse at 50% 50%, #2e0854 0%, #15002b 60%, #070014 100%)' },
  { id: 'cyber-grid', name: 'Midnight Slate', value: 'linear-gradient(135deg, #070912 0%, #11162b 52%, #1b1334 100%)' },
  { id: 'abyss-dark', name: 'Pure Obsidian', value: '#050508' },
  { id: 'synthwave', name: 'Synthwave Dusk', value: 'linear-gradient(180deg, #16062c 0%, #3a0ca3 45%, #7209b7 75%, #e11d74 100%)' },
  { id: 'deep-space', name: 'Starlight Void', value: 'radial-gradient(circle at top right, #2e1058, #0a0314 65%, #030007 100%)' },
  { id: 'alabaster-mist', name: 'Alabaster Mist', value: 'radial-gradient(circle at 20% 20%, #ffffff 0%, #ede9fe 52%, #ddd6fe 100%)' }
];

export const ACCENTS = [
  { id: 'violet', name: 'Electric Violet', primary: '#8b5cf6', secondary: '#a78bfa' },
  { id: 'magenta', name: 'Neon Magenta', primary: '#ec4899', secondary: '#f472b6' },
  { id: 'cyan', name: 'Cyber Cyan', primary: '#06b6d4', secondary: '#38bdf8' },
  { id: 'emerald', name: 'Matrix Emerald', primary: '#10b981', secondary: '#34d399' },
  { id: 'amber', name: 'Solar Amber', primary: '#f59e0b', secondary: '#fbbf24' },
  { id: 'rose', name: 'Crimson Rose', primary: '#f43f5e', secondary: '#fb7185' }
];

export const FONT_PRESETS = [
  {
    id: 'obsidian',
    name: 'Obsidian Sans',
    desc: 'Plus Jakarta Sans + DM Sans',
    sans: "'DM Sans', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    display: "'Plus Jakarta Sans', 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif"
  },
  {
    id: 'geometric',
    name: 'Clean Geometric',
    desc: 'Outfit display & body',
    sans: "'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    display: "'Outfit', -apple-system, BlinkMacSystemFont, sans-serif"
  },
  {
    id: 'mono',
    name: 'Terminal Mono',
    desc: 'JetBrains Mono hacker vibe',
    sans: "'JetBrains Mono', 'SF Mono', Menlo, Consolas, monospace",
    display: "'JetBrains Mono', 'SF Mono', Menlo, Consolas, monospace"
  },
  {
    id: 'system',
    name: 'System Native',
    desc: 'Matches your host OS font',
    sans: "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
    display: "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif"
  }
];

function makeSvgFavicon(svgBody) {
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${svgBody}</svg>`)}`;
}

export const TAB_CLOAK_PRESETS = [
  { id: 'none', name: 'Default (The Vault)', title: '', icon: '' },
  {
    id: 'docs',
    name: 'Google Docs',
    title: 'Untitled document - Google Docs',
    icon: makeSvgFavicon('<rect x="4" y="2" width="24" height="28" rx="3" fill="#4285f4"/><path d="M9 11h14M9 16h14M9 21h9" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>')
  },
  {
    id: 'classroom',
    name: 'Google Classroom',
    title: 'Home - Classroom',
    icon: makeSvgFavicon('<rect x="2" y="4" width="28" height="24" rx="3" fill="#0f9d58"/><rect x="5" y="7" width="22" height="16" rx="1.5" fill="#137333"/><circle cx="16" cy="13" r="3" fill="#fbbc04"/><path d="M10.5 21c1-2.5 3-3.5 5.5-3.5s4.5 1 5.5 3.5" fill="#fff"/>')
  },
  {
    id: 'canvas',
    name: 'Canvas LMS',
    title: 'Dashboard',
    icon: makeSvgFavicon('<circle cx="16" cy="16" r="13" fill="#e13f2b"/><circle cx="16" cy="16" r="5" fill="#fff"/>')
  },
  {
    id: 'wikipedia',
    name: 'Wikipedia',
    title: 'Wikipedia, the free encyclopedia',
    icon: makeSvgFavicon('<rect x="2" y="2" width="28" height="28" rx="6" fill="#ffffff" stroke="#d1d5db" stroke-width="1.5"/><text x="16" y="22" text-anchor="middle" font-family="Georgia,serif" font-size="18" font-weight="700" fill="#111827">W</text>')
  },
  { id: 'custom', name: 'Custom Cloak', title: '', icon: '' }
];

export const DEFAULT_SETTINGS = {
  // Appearance
  theme: 'dark',
  accent: 'violet',
  customAccentHex: '#8b5cf6',
  wallpaper: 'vault-default',
  customWallpaperUrl: '',
  glassBlur: 18, // 0..28 px
  monochromeWindowControls: false,
  fontFamily: 'obsidian',
  uiScale: 100, // 90..115

  // Starfield
  starsEnabled: true,
  starDensity: 115, // 30..220
  starSpeed: 1, // 0.4..2.5
  starsTwinkle: true,
  shootingStars: true,
  starsMatchAccent: false,

  // Desktop & Dock
  shellMode: 'auto', // auto, desktop, tablet, phone
  desktopIconSize: 'medium', // small, medium, large
  snapToGrid: true,
  dockAutoHide: true,
  dockIconSize: 42, // 34..56
  dockMagnification: true,

  // Display, Clock & Audio
  brightness: 100, // 35..100
  nightLight: 0, // 0..80
  clock24h: false,
  clockShowSeconds: false,
  clockShowDate: true,
  soundEnabled: true,
  soundVolume: 55, // 0..100
  dndEnabled: false,

  // System & Startup
  reducedMotion: false,
  windowSnapping: true,
  autoFullscreenOnClick: true,
  skipBootAnimation: false,
  startupApps: [],
  restoreOpenWindows: false,
  potatoMode: false,
  potatoSnapshot: null,

  // Privacy & Stealth
  tabCloakPreset: 'none',
  tabCloakTitle: '',
  tabCloakIcon: '',
  panicKeyEnabled: false,
  panicKeyCombo: 'Shift+Escape',
  panicUrl: 'https://classroom.google.com'
};

export function sanitizeWallpaperUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/["'()\\\r\n<>]/.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.href;
  } catch {
    return '';
  }
}

export function sanitizeHttpUrl(rawUrl, fallback = '') {
  if (typeof rawUrl !== 'string') return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallback;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return fallback;
    return parsed.href;
  } catch {
    return fallback;
  }
}

export function sanitizeHexColor(rawHex, fallback = '#8b5cf6') {
  if (typeof rawHex !== 'string') return fallback;
  const clean = rawHex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    const [r, g, b] = clean.slice(1).split('');
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

function hexToRgb(hex) {
  const safe = sanitizeHexColor(hex, '#8b5cf6').slice(1);
  return {
    r: parseInt(safe.slice(0, 2), 16),
    g: parseInt(safe.slice(2, 4), 16),
    b: parseInt(safe.slice(4, 6), 16)
  };
}

function mixHex(hex, targetHex, weight) {
  const a = hexToRgb(hex);
  const b = hexToRgb(targetHex);
  const r = Math.round(a.r + (b.r - a.r) * weight);
  const g = Math.round(a.g + (b.g - a.g) * weight);
  const bl = Math.round(a.b + (b.b - a.b) * weight);
  return `#${[r, g, bl].map((n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0')).join('')}`;
}

export function formatComboLabel(combo) {
  if (!combo) return 'Not set';
  return String(combo)
    .replace('Backquote', '` (Backtick)')
    .replace('Escape', 'Esc');
}

export function eventToKeyCombo(e) {
  const key = e.code === 'Backquote' ? 'Backquote' : (e.key === ' ' ? 'Space' : e.key);
  if (!key || ['Shift', 'Control', 'Alt', 'Meta'].includes(key)) return null;
  const parts = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  if (e.metaKey) parts.push('Meta');
  parts.push(key.length === 1 ? key.toUpperCase() : key);
  return parts.join('+');
}

class SettingsManager {
  constructor() {
    this._settings = { ...DEFAULT_SETTINGS };
    this._initialized = false;
    this._originalTitle = '';
    this._originalFavicon = '';
    this._displayOverlay = null;
    this._panicHandlerInstalled = false;
    this._isRecordingPanicKey = false;
  }

  async init() {
    if (this._initialized) return;

    this._captureOriginalTabIdentity();
    this._ensureFontsLoaded();

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          this._settings = this._normalizeSettings({ ...DEFAULT_SETTINGS, ...parsed });
        }
      }
    } catch (err) {
      console.warn('[SettingsManager] Failed to read localStorage:', err);
    }

    this._initialized = true;
    this._installPanicListener();
    this.applyAll();
  }

  _captureOriginalTabIdentity() {
    this._originalTitle = document.title || 'The Vault';
    const iconLink = document.querySelector('link[rel*="icon"]');
    this._originalFavicon = iconLink ? iconLink.getAttribute('href') || '' : '';
  }

  _ensureFontsLoaded() {
    if (document.getElementById('vault-google-fonts')) return;
    const link = document.createElement('link');
    link.id = 'vault-google-fonts';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Outfit:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap';
    document.head.appendChild(link);
  }

  _normalizeSettings(candidate) {
    const out = { ...DEFAULT_SETTINGS, ...candidate };
    if (!['dark', 'light', 'amoled'].includes(out.theme)) out.theme = 'dark';
    out.customAccentHex = sanitizeHexColor(out.customAccentHex, '#8b5cf6');
    out.customWallpaperUrl = sanitizeWallpaperUrl(out.customWallpaperUrl);
    out.glassBlur = Math.max(0, Math.min(28, Number(out.glassBlur ?? 18) || 0));
    out.uiScale = Math.max(90, Math.min(115, Math.round(Number(out.uiScale ?? 100) || 100)));
    out.starDensity = Math.max(30, Math.min(220, Math.round(Number(out.starDensity ?? 115) || 115)));
    out.starSpeed = Math.max(0.4, Math.min(2.5, Number(out.starSpeed ?? 1) || 1));
    out.dockIconSize = Math.max(34, Math.min(56, Math.round(Number(out.dockIconSize ?? 42) || 42)));
    out.brightness = Math.max(35, Math.min(100, Math.round(Number(out.brightness ?? 100) || 100)));
    out.nightLight = Math.max(0, Math.min(80, Math.round(Number(out.nightLight ?? 0) || 0)));
    out.soundVolume = Math.max(0, Math.min(100, Math.round(Number(out.soundVolume ?? 55) || 55)));
    if (!['auto', 'desktop', 'tablet', 'phone'].includes(out.shellMode)) out.shellMode = 'auto';
    if (!['small', 'medium', 'large'].includes(out.desktopIconSize)) out.desktopIconSize = 'medium';
    if (!FONT_PRESETS.some((f) => f.id === out.fontFamily)) out.fontFamily = 'obsidian';
    if (!Array.isArray(out.startupApps)) out.startupApps = [];
    out.panicUrl = sanitizeHttpUrl(out.panicUrl, 'https://classroom.google.com');
    if (out.tabCloakIcon && !out.tabCloakIcon.startsWith('data:image/')) {
      out.tabCloakIcon = sanitizeWallpaperUrl(out.tabCloakIcon);
    }
    return out;
  }

  setRecordingPanicKey(active) {
    this._isRecordingPanicKey = Boolean(active);
  }

  isRecordingPanicKey() {
    return Boolean(this._isRecordingPanicKey);
  }

  getActiveAccentHex() {
    if (this._settings.accent === 'custom') {
      return sanitizeHexColor(this._settings.customAccentHex, '#8b5cf6');
    }
    const acc = ACCENTS.find((a) => a.id === this._settings.accent) || ACCENTS[0];
    return acc.primary;
  }

  get(key) {
    return this._settings[key];
  }

  getAll() {
    return { ...this._settings };
  }

  set(key, value, { silent = false } = {}) {
    let nextValue = value;
    if (key === 'customWallpaperUrl') nextValue = sanitizeWallpaperUrl(value);
    else if (key === 'customAccentHex') nextValue = sanitizeHexColor(value, this._settings.customAccentHex);
    else if (key === 'panicUrl') nextValue = sanitizeHttpUrl(value, 'https://classroom.google.com');
    else if (key === 'glassBlur') nextValue = Math.max(0, Math.min(28, Number(value) || 0));
    else if (key === 'uiScale') nextValue = Math.max(90, Math.min(115, Math.round(Number(value) || 100)));
    else if (key === 'brightness') nextValue = Math.max(35, Math.min(100, Math.round(Number(value) || 100)));
    else if (key === 'nightLight') nextValue = Math.max(0, Math.min(80, Math.round(Number(value) || 0)));
    else if (key === 'starDensity') nextValue = Math.max(30, Math.min(220, Math.round(Number(value) || 115)));
    else if (key === 'starSpeed') nextValue = Math.max(0.4, Math.min(2.5, Number(value) || 1));
    else if (key === 'dockIconSize') nextValue = Math.max(34, Math.min(56, Math.round(Number(value) || 42)));
    else if (key === 'soundVolume') nextValue = Math.max(0, Math.min(100, Math.round(Number(value) || 55)));
    else if (key === 'shellMode') nextValue = ['auto', 'desktop', 'tablet', 'phone'].includes(value) ? value : 'auto';

    this._settings[key] = nextValue;
    this._save();
    this.applySetting(key, nextValue);
    if (!silent) {
      store.emit('settings:changed', { key, value: nextValue, settings: this.getAll() });
    }
  }

  setMultiple(obj, { silent = false } = {}) {
    if (!obj || typeof obj !== 'object') return;
    const normalized = this._normalizeSettings({ ...this._settings, ...obj });
    this._settings = normalized;
    this._save();
    this.applyAll();
    if (!silent) {
      store.emit('settings:changed', { key: null, settings: this.getAll() });
    }
  }

  setMany(obj, opts = {}) {
    return this.setMultiple(obj, opts);
  }

  /**
   * One-click Potato Mode for aging school Chromebooks.
   * Saves a snapshot of your visual settings first so turning it off puts
   * your exact frosted starfield setup right back.
   */
  togglePotatoMode(enable) {
    const next = Boolean(enable);
    if (next) {
      const snapshot = {
        glassBlur: this._settings.glassBlur,
        starsEnabled: this._settings.starsEnabled,
        shootingStars: this._settings.shootingStars,
        starsTwinkle: this._settings.starsTwinkle,
        reducedMotion: this._settings.reducedMotion,
        dockMagnification: this._settings.dockMagnification
      };
      this.setMultiple({
        potatoMode: true,
        potatoSnapshot: snapshot,
        glassBlur: 0,
        starsEnabled: false,
        shootingStars: false,
        starsTwinkle: false,
        reducedMotion: true,
        dockMagnification: false
      });
      soundEngine.playPotato(true);
    } else {
      const restore = this._settings.potatoSnapshot && typeof this._settings.potatoSnapshot === 'object'
        ? this._settings.potatoSnapshot
        : {
            glassBlur: DEFAULT_SETTINGS.glassBlur,
            starsEnabled: true,
            shootingStars: true,
            starsTwinkle: true,
            reducedMotion: false,
            dockMagnification: true
          };
      this.setMultiple({
        ...restore,
        potatoMode: false,
        potatoSnapshot: null
      });
      soundEngine.playPotato(false);
    }
    return next;
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._settings));
    } catch (err) {
      console.error('[SettingsManager] Failed to save settings:', err);
    }
  }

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

  _applyTabCloak() {
    const presetId = this._settings.tabCloakPreset || 'none';
    const preset = TAB_CLOAK_PRESETS.find((p) => p.id === presetId) || TAB_CLOAK_PRESETS[0];

    let nextTitle = this._originalTitle || 'The Vault';
    let nextIcon = this._originalFavicon;

    if (presetId === 'custom') {
      if (this._settings.tabCloakTitle?.trim()) nextTitle = this._settings.tabCloakTitle.trim().slice(0, 80);
      if (this._settings.tabCloakIcon?.trim()) nextIcon = this._settings.tabCloakIcon.trim();
    } else if (presetId !== 'none') {
      nextTitle = preset.title;
      nextIcon = preset.icon;
    }

    document.title = nextTitle;
    let link = document.querySelector('link[rel="icon"]') || document.querySelector('link[rel*="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    if (nextIcon) {
      link.setAttribute('href', nextIcon);
    }
  }

  _installPanicListener() {
    if (this._panicHandlerInstalled) return;
    this._panicHandlerInstalled = true;

    window.addEventListener('keydown', (e) => {
      if (this._isRecordingPanicKey) return;
      if (!this._settings.panicKeyEnabled) return;
      const targetCombo = this._settings.panicKeyCombo;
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
        this.triggerPanic();
      }
    }, true);
  }

  triggerPanic() {
    const url = sanitizeHttpUrl(this._settings.panicUrl, 'https://classroom.google.com');
    try {
      window.location.replace(url);
    } catch {
      window.location.href = url;
    }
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
          wpValue = `url("${safeCustomUrl}")`;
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

      case 'glassBlur':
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
        doc.style.setProperty('--vault-taskbar-height', value ? '0px' : '72px');
        break;

      case 'dockIconSize':
        doc.style.setProperty('--vault-dock-icon-size', `${Math.max(34, Math.min(56, Number(value) || 42))}px`);
        store.setState('dock.iconSize', Number(value) || 42);
        break;

      case 'dockMagnification':
        store.setState('dock.magnification', Boolean(value));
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

      case 'tabCloakPreset':
      case 'tabCloakTitle':
      case 'tabCloakIcon':
        this._applyTabCloak();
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

  exportSettingsJson() {
    const payload = {
      vaultosSettingsVersion: 2,
      exportedAt: new Date().toISOString(),
      settings: this.getAll()
    };
    return JSON.stringify(payload, null, 2);
  }

  importSettingsJson(rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      const incoming = parsed?.settings && typeof parsed.settings === 'object' ? parsed.settings : parsed;
      if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
        return { ok: false, count: 0, error: 'Invalid settings backup format.' };
      }
      const allowedKeys = Object.keys(DEFAULT_SETTINGS).concat(['desktopApps']);
      const cleanPatch = {};
      for (const key of allowedKeys) {
        if (Object.prototype.hasOwnProperty.call(incoming, key)) {
          cleanPatch[key] = incoming[key];
        }
      }
      const count = Object.keys(cleanPatch).length;
      if (count === 0) {
        return { ok: false, count: 0, error: 'No recognizable VaultOS settings found in that JSON file.' };
      }
      this.setMultiple(cleanPatch);
      return { ok: true, count };
    } catch (err) {
      return { ok: false, count: 0, error: err?.message || 'Could not parse JSON settings file.' };
    }
  }

  resetSettingsOnly() {
    this._settings = { ...DEFAULT_SETTINGS };
    this._save();
    this.applyAll();
    store.emit('settings:changed', { key: null, settings: this.getAll() });
  }

  /**
   * Save / load open window list for the "Restore Open Windows" startup option.
   */
  saveWindowSession(windowsList) {
    try {
      const compact = (Array.isArray(windowsList) ? windowsList : [])
        .filter((w) => w && w.appId && w.appId !== 'about')
        .slice(0, 8)
        .map((w) => ({
          appId: w.appId,
          bounds: w.bounds ? {
            x: Math.round(w.bounds.x),
            y: Math.round(w.bounds.y),
            width: Math.round(w.bounds.width),
            height: Math.round(w.bounds.height)
          } : null
        }));
      localStorage.setItem(WINDOW_SESSION_KEY, JSON.stringify(compact));
    } catch {}
  }

  loadWindowSession() {
    try {
      const raw = localStorage.getItem(WINDOW_SESSION_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  async factoryReset() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(WINDOW_SESSION_KEY);
      localStorage.removeItem('vault_os_prefs');
      localStorage.removeItem('vaultos_desktop_layout_v1');
      localStorage.removeItem('vaultos_dock_pinned_v1');
      localStorage.removeItem('vaultos_onboarded_v4');
      localStorage.removeItem('vault_browser_guide_seen_v3');

      if (window.indexedDB) {
        indexedDB.deleteDatabase('vault_os_vfs_v1');
      }

      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('vault_vfs:')) keysToRemove.push(k);
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));

      window.location.reload();
    } catch (err) {
      console.error('[SettingsManager] Factory reset failed:', err);
    }
  }
}

const settingsManager = new SettingsManager();
export default settingsManager;
