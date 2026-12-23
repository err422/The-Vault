/**
 * SettingsManager.js - Single source of truth for every user preference, theme token,
 * wallpaper preset, and window session snapshot.
 * Writes locally to `vault_os_settings_v1` and emits `settings:changed` so FirebaseSync can batch it.
 */
import store from '../Store.js';
import soundEngine from '../SoundEngine.js';
import { THEMES, WALLPAPER_CATEGORIES, WALLPAPERS, AMBIENT_WALLPAPERS } from './wallpapers.js';
import {
  DEFAULT_DOCK_PINNED_APPS,
  DEFAULT_DESKTOP_WIDGETS,
  DEFAULT_PHONE_WIDGETS,
  DEFAULT_TABLET_WIDGETS,
  DEFAULT_WIDGET_DATA,
  PRESET_SNAPSHOT_KEYS,
  BUILT_IN_PRESETS,
  ACCENTS,
  FONT_PRESETS,
  TAB_APPEARANCE_PRESETS,
  DEFAULT_SETTINGS
} from './presetsAndDefaults.js';
import {
  sanitizeWallpaperUrl,
  isVideoWallpaperUrl,
  sanitizeHttpUrl,
  sanitizeHexColor,
  formatComboLabel,
  eventToKeyCombo
} from './settingsUtils.js';
import { attachSettingsNormalizer } from './normalizer.js';
import { attachThemeApplier } from './themeApplier.js';
import { attachPresetsAndSession } from './presetsAndSession.js';
import {
  DEFAULT_GOOGLE_SITES_URL,
  DEFAULT_REDIRECT_URL,
  readPrebootConfig,
  prebootConfigToSettingsPatch,
  syncSettingsToPrebootStorage,
  resolveCustomFaviconInput,
  sanitizeExternalUrl
} from '../cloakEngine.js';

export {
  THEMES,
  WALLPAPER_CATEGORIES,
  WALLPAPERS,
  AMBIENT_WALLPAPERS,
  DEFAULT_DOCK_PINNED_APPS,
  DEFAULT_DESKTOP_WIDGETS,
  DEFAULT_PHONE_WIDGETS,
  DEFAULT_TABLET_WIDGETS,
  DEFAULT_WIDGET_DATA,
  PRESET_SNAPSHOT_KEYS,
  BUILT_IN_PRESETS,
  ACCENTS,
  FONT_PRESETS,
  TAB_APPEARANCE_PRESETS,
  DEFAULT_SETTINGS,
  sanitizeWallpaperUrl,
  isVideoWallpaperUrl,
  sanitizeHttpUrl,
  sanitizeHexColor,
  formatComboLabel,
  eventToKeyCombo
};

const STORAGE_KEY = 'vault_os_settings_v1';
const WINDOW_SESSION_KEY = 'vault_os_window_session_v1';

class SettingsManager {
  constructor() {
    this._settings = { ...DEFAULT_SETTINGS };
    this._initialized = false;
    this._originalTitle = '';
    this._originalFavicon = '';
    this._displayOverlay = null;
    this._quickSwitchHandlerInstalled = false;
    this._isRecordingQuickSwitch = false;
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

    // Hydrate device-local pre-boot cloak & launch choices (device-local first)
    try {
      const preboot = readPrebootConfig();
      if (preboot && preboot.completed) {
        this._settings = this._normalizeSettings({
          ...this._settings,
          ...prebootConfigToSettingsPatch(preboot)
        });
      }
    } catch {}

    this._initialized = true;
    this._installQuickSwitchListener();
    this._installFullscreenEscLock();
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


  setRecordingQuickSwitch(active) {
    this._isRecordingQuickSwitch = Boolean(active);
  }

  isRecordingQuickSwitch() {
    return Boolean(this._isRecordingQuickSwitch);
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
    else if (key === 'wallpaperDim') nextValue = Math.max(0, Math.min(70, Math.round(Number(value) || 0)));
    else if (key === 'liveWallpaperSpeed') nextValue = Math.max(0.4, Math.min(2.0, Math.round((Number(value) || 1) * 10) / 10));
    else if (key === 'liveWallpaperQuality') nextValue = ['auto', 'eco', 'balanced', 'ultra'].includes(value) ? value : 'auto';
    else if (key === 'liveWallpaperAutoPause') nextValue = Boolean(value);
    else if (key === 'liveWallpaperMatchAccent') nextValue = Boolean(value);
    else if (key === 'livingPhotoMotion') nextValue = Boolean(value);
    else if (key === 'bgVisualizerEnabled') nextValue = Boolean(value);
    else if (key === 'bgVisualizerStyle') nextValue = ['bars', 'halo', 'ribbons', 'aurora'].includes(value) ? value : 'bars';
    else if (key === 'bgVisualizerIntensity') nextValue = Math.max(20, Math.min(100, Math.round(Number(value) || 70)));
    else if (key === 'bgVisualizerColorMode') nextValue = ['accent', 'album', 'mono', 'prism'].includes(value) ? value : 'accent';
    else if (key === 'bgVisualizerReactShaders') nextValue = Boolean(value);
    else if (key === 'seriousMode') nextValue = Boolean(value);
    else if (key === 'studyMode') nextValue = Boolean(value);
    else if (key === 'holidayModeEnabled') nextValue = Boolean(value);
    else if (key === 'holidaySnowEnabled') nextValue = Boolean(value);
    else if (key === 'holidayLightsEnabled') nextValue = Boolean(value);
    else if (key === 'holdEscToExitFullscreen') nextValue = Boolean(value);
    else if (key === 'customAccentHex') nextValue = sanitizeHexColor(value, this._settings.customAccentHex);
    else if (key === 'quickSwitchUrl') nextValue = sanitizeExternalUrl(value, DEFAULT_REDIRECT_URL);
    else if (key === 'aboutBlankMode') nextValue = ['normal', 'manual', 'auto'].includes(value) ? value : 'normal';
    else if (key === 'aboutBlankRedirectUrl') nextValue = sanitizeExternalUrl(value, DEFAULT_REDIRECT_URL);
    else if (key === 'googleSitesUrl') nextValue = sanitizeExternalUrl(value, DEFAULT_GOOGLE_SITES_URL);
    else if (key === 'antiCloseEnabled') nextValue = Boolean(value);
    else if (key === 'cloakSyncToAccount') nextValue = Boolean(value);
    else if (key === 'decoyMode') nextValue = value === 'graphing' ? 'graphing' : 'docs';
    else if (key === 'dynamicTimeLighting') nextValue = Boolean(value);
    else if (key === 'autoDayNightTheme') nextValue = Boolean(value);
    else if (key === 'bootTheme') nextValue = ['obsidian-violet', 'retro-amber', 'crt-green', 'minimal-stealth'].includes(value) ? value : 'obsidian-violet';
    else if (key === 'bootGreeting') nextValue = String(value ?? '').slice(0, 96);
    else if (key === 'tabAppearanceIcon') nextValue = resolveCustomFaviconInput(String(value ?? ''));
    else if (key === 'glassBlur') nextValue = Math.max(0, Math.min(28, Number(value) || 0));
    else if (key === 'uiScale') nextValue = Math.max(90, Math.min(115, Math.round(Number(value) || 100)));
    else if (key === 'brightness') nextValue = Math.max(35, Math.min(100, Math.round(Number(value) || 100)));
    else if (key === 'nightLight') nextValue = Math.max(0, Math.min(80, Math.round(Number(value) || 0)));
    else if (key === 'starDensity') nextValue = Math.max(30, Math.min(220, Math.round(Number(value) || 115)));
    else if (key === 'starSpeed') nextValue = Math.max(0.4, Math.min(2.5, Number(value) || 1));
    else if (key === 'dockIconSize') nextValue = Math.max(34, Math.min(56, Math.round(Number(value) || 42)));
    else if (key === 'soundVolume') nextValue = Math.max(0, Math.min(100, Math.round(Number(value) || 55)));
    else if (key === 'shellMode') nextValue = ['auto', 'desktop', 'tablet', 'phone'].includes(value) ? value : 'auto';
    else if (key === 'ambientWallpaper') nextValue = AMBIENT_WALLPAPERS.some((a) => a.id === value) ? value : 'none';
    else if (key === 'ambientIntensity') nextValue = Math.max(0.3, Math.min(1, Number(value) || 0.75));
    else if (key === 'dockPosition') nextValue = ['bottom', 'left', 'right'].includes(value) ? value : 'bottom';
    else if (key === 'topBarStyle') nextValue = ['full', 'floating', 'minimal'].includes(value) ? value : 'full';
    else if (key === 'topBarDensity') nextValue = ['compact', 'standard', 'comfortable'].includes(value) ? value : 'standard';
    else if (key === 'desktopGreetingAlign') nextValue = ['left', 'center'].includes(value) ? value : 'center';
    else if (key === 'desktopGreetingTitle') nextValue = String(value ?? '').slice(0, 60);
    else if (key === 'desktopGreetingSubtitle') nextValue = String(value ?? '').slice(0, 110);
    else if (key === 'musicVolume') nextValue = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
    else if (key === 'musicAmbientEnabled') nextValue = Boolean(value);
    else if (key === 'musicEqPreset') nextValue = ['flat', 'bass-boost', 'lofi', 'vocal', 'late-night', 'custom'].includes(value) ? value : 'flat';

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
        ambientWallpaper: this._settings.ambientWallpaper,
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
        ambientWallpaper: 'none',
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
            ambientWallpaper: 'none',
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
      syncSettingsToPrebootStorage(this._settings);
    } catch (err) {
      console.error('[SettingsManager] Failed to save settings:', err);
    }
  }

}

attachSettingsNormalizer(SettingsManager);
attachThemeApplier(SettingsManager);
attachPresetsAndSession(SettingsManager);

const settingsManager = new SettingsManager();
export default settingsManager;
