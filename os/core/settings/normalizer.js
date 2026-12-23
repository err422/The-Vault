import { THEMES, WALLPAPERS, AMBIENT_WALLPAPERS } from './wallpapers.js';
import {
  DEFAULT_DOCK_PINNED_APPS,
  DEFAULT_DESKTOP_WIDGETS,
  DEFAULT_PHONE_WIDGETS,
  DEFAULT_TABLET_WIDGETS,
  DEFAULT_WIDGET_DATA,
  ACCENTS,
  FONT_PRESETS,
  TAB_APPEARANCE_PRESETS,
  DEFAULT_SETTINGS
} from './presetsAndDefaults.js';
import { sanitizeWallpaperUrl, sanitizeHttpUrl, sanitizeHexColor } from './settingsUtils.js';
import {
  DEFAULT_GOOGLE_SITES_URL,
  DEFAULT_REDIRECT_URL,
  resolveCustomFaviconInput,
  sanitizeExternalUrl
} from '../cloakEngine.js';

class _Mixin {
  _normalizeSettings(candidate) {
    const out = { ...DEFAULT_SETTINGS, ...candidate };
    if (!['dark', 'light', 'amoled'].includes(out.theme)) out.theme = 'dark';
    out.customAccentHex = sanitizeHexColor(out.customAccentHex, '#8b5cf6');
    out.customWallpaperUrl = sanitizeWallpaperUrl(out.customWallpaperUrl);
    out.glassBlur = Math.max(0, Math.min(28, Number(out.glassBlur ?? 18) || 0));
    out.reduceTransparency = Boolean(out.reduceTransparency);
    out.uiScale = Math.max(90, Math.min(115, Math.round(Number(out.uiScale ?? 100) || 100)));
    out.starDensity = Math.max(30, Math.min(220, Math.round(Number(out.starDensity ?? 115) || 115)));
    out.starSpeed = Math.max(0.4, Math.min(2.5, Number(out.starSpeed ?? 1) || 1));
    out.dockIconSize = Math.max(34, Math.min(56, Math.round(Number(out.dockIconSize ?? 42) || 42)));
    out.brightness = Math.max(35, Math.min(100, Math.round(Number(out.brightness ?? 100) || 100)));
    out.nightLight = Math.max(0, Math.min(80, Math.round(Number(out.nightLight ?? 0) || 0)));
    out.soundVolume = Math.max(0, Math.min(100, Math.round(Number(out.soundVolume ?? 55) || 55)));
    if (!['auto', 'desktop', 'tablet', 'phone'].includes(out.shellMode)) out.shellMode = 'auto';
    if (!AMBIENT_WALLPAPERS.some((a) => a.id === out.ambientWallpaper)) out.ambientWallpaper = 'none';
    out.ambientIntensity = Math.max(0.3, Math.min(1, Number(out.ambientIntensity ?? 0.75) || 0.75));
    out.desktopGreetingEnabled = Boolean(out.desktopGreetingEnabled);
    out.desktopGreetingTitle = String(out.desktopGreetingTitle ?? '').slice(0, 60);
    out.desktopGreetingSubtitle = String(out.desktopGreetingSubtitle ?? '').slice(0, 110);
    if (!['left', 'center'].includes(out.desktopGreetingAlign)) out.desktopGreetingAlign = 'center';
    if (!['small', 'medium', 'large'].includes(out.desktopIconSize)) out.desktopIconSize = 'medium';
    if (!['bottom', 'left', 'right'].includes(out.dockPosition)) out.dockPosition = 'bottom';
    if (!Array.isArray(out.dockPinnedApps) || out.dockPinnedApps.length === 0) {
      out.dockPinnedApps = [...DEFAULT_DOCK_PINNED_APPS];
    } else {
      const hadUgsPin = out.dockPinnedApps.includes('ugs-hub');
      out.dockPinnedApps = out.dockPinnedApps
        .filter((id) => typeof id === 'string' && id.trim().length > 0 && id !== 'bell' && id !== 'lounge' && id !== 'ugs-hub')
        .slice(0, 16);
      if (hadUgsPin && !out.dockPinnedApps.includes('games')) {
        out.dockPinnedApps.push('games');
      }
      if (out.dockPinnedApps.length === 0) out.dockPinnedApps = [...DEFAULT_DOCK_PINNED_APPS];
    }
    if (Array.isArray(out.desktopApps)) {
      const hadUgsDesktop = out.desktopApps.includes('ugs-hub');
      out.desktopApps = out.desktopApps.filter((id) => id !== 'ugs-hub');
      if (hadUgsDesktop && !out.desktopApps.includes('games')) {
        out.desktopApps.push('games');
      }
    }
    if (!['full', 'floating', 'minimal'].includes(out.topBarStyle)) out.topBarStyle = 'full';
    if (!['compact', 'standard', 'comfortable'].includes(out.topBarDensity)) out.topBarDensity = 'standard';

    // Normalize desktop widgets array
    const validWidgetTypes = new Set([
      'clock', 'now-playing', 'friends', 'stats', 'pomodoro',
      'todo', 'mantra', 'countdown', 'exam-countdown', 'calendar', 'system',
      'christmas-countdown'
    ]);
    if (!Array.isArray(out.desktopWidgets)) {
      out.desktopWidgets = DEFAULT_DESKTOP_WIDGETS.map((w) => ({ ...w, config: { ...(w.config || {}) } }));
    } else {
      out.desktopWidgets = out.desktopWidgets
        .filter((w) => w && typeof w === 'object' && validWidgetTypes.has(w.type))
        .slice(0, 18)
        .map((w, idx) => {
          const item = {
            id: typeof w.id === 'string' && w.id ? w.id.slice(0, 48) : `w-${w.type}-${idx}`,
            type: w.type,
            size: ['sm', 'md', 'lg'].includes(w.size) ? w.size : 'sm',
            x: Number.isFinite(Number(w.x)) ? Math.round(Number(w.x)) : -220,
            y: Number.isFinite(Number(w.y)) ? Math.round(Number(w.y)) : 56 + idx * 40,
            config: w.config && typeof w.config === 'object' && !Array.isArray(w.config) ? { ...w.config } : {}
          };
          if (w.col !== undefined && w.col !== null && Number.isFinite(Number(w.col))) {
            item.col = Math.round(Number(w.col));
          }
          if (w.row !== undefined && w.row !== null && Number.isFinite(Number(w.row))) {
            item.row = Math.round(Number(w.row));
          }
          return item;
        });
    }

    const normalizeTouchWidgets = (rawList, fallbackList, prefix) => {
      if (!Array.isArray(rawList)) {
        return fallbackList.map((w) => ({ ...w, config: { ...(w.config || {}) } }));
      }
      return rawList
        .filter((w) => w && typeof w === 'object' && validWidgetTypes.has(w.type))
        .slice(0, 16)
        .map((w, idx) => ({
          id: typeof w.id === 'string' && w.id ? w.id.slice(0, 48) : `${prefix}-${w.type}-${idx}`,
          type: w.type,
          size: ['sm', 'md', 'lg'].includes(w.size) ? w.size : 'sm',
          config: w.config && typeof w.config === 'object' && !Array.isArray(w.config) ? { ...w.config } : {}
        }));
    };
    out.phoneWidgets = normalizeTouchWidgets(out.phoneWidgets, DEFAULT_PHONE_WIDGETS, 'pw');
    out.tabletWidgets = normalizeTouchWidgets(out.tabletWidgets, DEFAULT_TABLET_WIDGETS, 'tw');

    // Normalize mobileHomePages (array of appId arrays per page)
    if (Array.isArray(out.mobileHomePages)) {
      const seenPageApps = new Set();
      const cleanedPages = out.mobileHomePages
        .slice(0, 12)
        .map((pg) => (Array.isArray(pg)
          ? pg
              .filter((id) => typeof id === 'string' && id.trim() && !seenPageApps.has(id) && (seenPageApps.add(id), true))
              .slice(0, 30)
          : []))
        .filter((pg, idx, arr) => pg.length > 0 || idx < arr.length - 1);
      out.mobileHomePages = cleanedPages.length > 0 ? cleanedPages : null;
    } else {
      out.mobileHomePages = null;
    }

    // Normalize custom keyboardShortcuts map
    if (out.keyboardShortcuts && typeof out.keyboardShortcuts === 'object' && !Array.isArray(out.keyboardShortcuts)) {
      const cleanShortcuts = {};
      for (const [k, v] of Object.entries(out.keyboardShortcuts)) {
        if (typeof k === 'string' && k.length <= 48 && typeof v === 'string' && v.trim().length <= 40) {
          cleanShortcuts[k] = v.trim();
        }
      }
      out.keyboardShortcuts = cleanShortcuts;
    } else {
      out.keyboardShortcuts = {};
    }
    out.showDebugAppOnDesktop = Boolean(out.showDebugAppOnDesktop);

    // Normalize desktopWidgetData
    const rawData = out.desktopWidgetData && typeof out.desktopWidgetData === 'object' ? out.desktopWidgetData : {};
    const todos = Array.isArray(rawData.todos)
      ? rawData.todos
          .filter((t) => t && typeof t.text === 'string' && t.text.trim())
          .slice(0, 30)
          .map((t, i) => ({
            id: typeof t.id === 'string' && t.id ? t.id : `t-${i}`,
            text: t.text.trim().slice(0, 120),
            done: Boolean(t.done)
          }))
      : DEFAULT_WIDGET_DATA.todos.map((t) => ({ ...t }));
    const countdown = {
      title: String(rawData.countdown?.title ?? DEFAULT_WIDGET_DATA.countdown.title).slice(0, 48),
      targetIso: typeof rawData.countdown?.targetIso === 'string' ? rawData.countdown.targetIso.slice(0, 40) : ''
    };
    const mantra = {
      customGreeting: String(rawData.mantra?.customGreeting ?? '').slice(0, 48),
      mantra: String(rawData.mantra?.mantra ?? DEFAULT_WIDGET_DATA.mantra.mantra).slice(0, 140)
    };
    const pomodoro = {
      focusMin: Math.max(5, Math.min(90, Math.round(Number(rawData.pomodoro?.focusMin ?? 25) || 25))),
      breakMin: Math.max(1, Math.min(30, Math.round(Number(rawData.pomodoro?.breakMin ?? 5) || 5))),
      completedCount: Math.max(0, Math.round(Number(rawData.pomodoro?.completedCount ?? 0) || 0))
    };
    const exams = Array.isArray(rawData.exams)
      ? rawData.exams
          .filter((ex) => ex && typeof ex.title === 'string' && ex.title.trim())
          .slice(0, 20)
          .map((ex, i) => ({
            id: typeof ex.id === 'string' && ex.id ? ex.id.slice(0, 48) : `ex-${i}`,
            title: ex.title.trim().slice(0, 64),
            course: String(ex.course || 'General').trim().slice(0, 32),
            dueIso: typeof ex.dueIso === 'string' ? ex.dueIso.slice(0, 40) : '',
            color: sanitizeHexColor(ex.color, '#8b5cf6')
          }))
      : DEFAULT_WIDGET_DATA.exams.map((ex) => ({ ...ex }));
    out.desktopWidgetData = { todos, countdown, mantra, pomodoro, exams };

    if (!Array.isArray(out.workspacePresets)) {
      out.workspacePresets = [];
    } else {
      out.workspacePresets = out.workspacePresets
        .filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string' && p.snapshot && typeof p.snapshot === 'object')
        .slice(0, 12)
        .map((p) => ({
          id: p.id.slice(0, 48),
          name: p.name.trim().slice(0, 36) || 'Custom Preset',
          createdAt: Number(p.createdAt) || Date.now(),
          snapshot: { ...p.snapshot }
        }));
    }

    const LEGACY_WALLPAPER_MAP = {
      'live-lofi-city': 'live-rain-glass',
      'live-ocean-tide': 'live-ocean-caustics',
      'art-obsidian-peaks': 'art-alpine-fjord',
      'art-obsidian-ribbons': 'art-obsidian-titanium',
      'art-alabaster-dunes': 'art-arch-daylight',
      'art-event-horizon': 'art-iridescent-silk',
      'art-rainy-shinjuku': 'art-arch-dusk',
      'art-kyoto-courtyard': 'art-kyoto-zen'
    };
    if (LEGACY_WALLPAPER_MAP[out.wallpaper]) {
      out.wallpaper = LEGACY_WALLPAPER_MAP[out.wallpaper];
    }
    if (!WALLPAPERS.some((w) => w.id === out.wallpaper)) {
      out.wallpaper = DEFAULT_SETTINGS.wallpaper;
    }

    out.wallpaperDim = Math.max(0, Math.min(70, Math.round(Number(out.wallpaperDim) || 0)));
    out.customWallpaperEnabled = Boolean(out.customWallpaperEnabled);
    if (out.customWallpaperRecipe && typeof out.customWallpaperRecipe !== 'object') {
      out.customWallpaperRecipe = null;
    }
    if (!Array.isArray(out.customWallpaperPresets)) {
      out.customWallpaperPresets = [];
    } else {
      out.customWallpaperPresets = out.customWallpaperPresets.slice(0, 24);
    }
    out.liveWallpaperSpeed = Math.max(0.4, Math.min(2.0, Math.round((Number(out.liveWallpaperSpeed ?? 1) || 1) * 10) / 10));
    if (!['auto', 'eco', 'balanced', 'ultra'].includes(out.liveWallpaperQuality)) out.liveWallpaperQuality = 'auto';
    out.liveWallpaperAutoPause = out.liveWallpaperAutoPause !== false;
    out.liveWallpaperMatchAccent = out.liveWallpaperMatchAccent !== false;
    out.livingPhotoMotion = out.livingPhotoMotion !== false;
    out.bgVisualizerEnabled = Boolean(out.bgVisualizerEnabled);
    if (!['bars', 'halo', 'ribbons', 'aurora'].includes(out.bgVisualizerStyle)) out.bgVisualizerStyle = 'bars';
    out.bgVisualizerIntensity = Math.max(20, Math.min(100, Math.round(Number(out.bgVisualizerIntensity ?? 70) || 70)));
    if (!['accent', 'album', 'mono', 'prism'].includes(out.bgVisualizerColorMode)) out.bgVisualizerColorMode = 'accent';
    out.bgVisualizerReactShaders = out.bgVisualizerReactShaders !== false;
    out.seriousMode = Boolean(out.seriousMode);
    out.studyMode = Boolean(out.studyMode);
    out.holidayModeEnabled = out.holidayModeEnabled !== false;
    out.holidaySnowEnabled = out.holidaySnowEnabled !== false;
    out.holidayLightsEnabled = out.holidayLightsEnabled !== false;
    out.holdEscToExitFullscreen = out.holdEscToExitFullscreen !== false;
    if (!FONT_PRESETS.some((f) => f.id === out.fontFamily)) out.fontFamily = 'obsidian';
    if (!Array.isArray(out.startupApps)) out.startupApps = [];
    out.quickSwitchUrl = sanitizeExternalUrl(out.quickSwitchUrl, DEFAULT_REDIRECT_URL);
    out.aboutBlankMode = ['normal', 'manual', 'auto'].includes(out.aboutBlankMode) ? out.aboutBlankMode : 'normal';
    out.aboutBlankRedirectUrl = sanitizeExternalUrl(out.aboutBlankRedirectUrl, DEFAULT_REDIRECT_URL);
    out.googleSitesUrl = sanitizeExternalUrl(out.googleSitesUrl, DEFAULT_GOOGLE_SITES_URL);
    out.antiCloseEnabled = Boolean(out.antiCloseEnabled);
    out.cloakSyncToAccount = Boolean(out.cloakSyncToAccount);
    if (out.tabAppearanceIcon) {
      out.tabAppearanceIcon = resolveCustomFaviconInput(out.tabAppearanceIcon);
    }

    // Normalize App Store & Package Manager state
    const PROTECTED_SYSTEM_APPS = new Set(['app-store', 'settings']);
    out.installedCatalogApps = Array.isArray(out.installedCatalogApps)
      ? [...new Set(out.installedCatalogApps.filter((id) => typeof id === 'string' && id.trim().length > 0))].slice(0, 80)
      : [];
    out.uninstalledBuiltinApps = Array.isArray(out.uninstalledBuiltinApps)
      ? [...new Set(out.uninstalledBuiltinApps.filter((id) => typeof id === 'string' && id.trim().length > 0 && !PROTECTED_SYSTEM_APPS.has(id)))].slice(0, 40)
      : [];
    out.customWebApps = Array.isArray(out.customWebApps)
      ? out.customWebApps
          .filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string' && item.name.trim() && sanitizeHttpUrl(item.url))
          .slice(0, 60)
          .map((item) => ({
            id: item.id.slice(0, 64),
            name: item.name.trim().slice(0, 42),
            url: sanitizeHttpUrl(item.url),
            category: ['Productivity', 'Entertainment', 'Social', 'Utility', 'Education', 'Creative'].includes(item.category) ? item.category : 'Utility',
            iconMode: item.iconMode === 'favicon' ? 'favicon' : 'glyph',
            iconGlyph: typeof item.iconGlyph === 'string' && item.iconGlyph ? item.iconGlyph.slice(0, 32) : 'globe',
            accentColor: sanitizeHexColor(item.accentColor, '#8b5cf6'),
            faviconUrl: item.faviconUrl ? sanitizeHttpUrl(item.faviconUrl) : '',
            compatMode: item.compatMode !== false,
            createdAt: Number(item.createdAt) || Date.now()
          }))
      : [];
    out.installedGames = Array.isArray(out.installedGames)
      ? out.installedGames
          .filter((g) => g && typeof g.id === 'string' && typeof g.title === 'string' && g.title.trim() && sanitizeHttpUrl(g.url))
          .slice(0, 80)
          .map((g) => ({
            id: g.id.slice(0, 72),
            title: g.title.trim().slice(0, 48),
            url: sanitizeHttpUrl(g.url),
            category: typeof g.category === 'string' ? g.category.slice(0, 28) : 'Games',
            description: typeof g.description === 'string' ? g.description.slice(0, 180) : 'Installed from Activity Hub catalog.',
            accentColor: sanitizeHexColor(g.accentColor, '#a855f7'),
            compatMode: g.compatMode === true
          }))
      : [];
    const cleanReviews = {};
    if (out.userStoreReviews && typeof out.userStoreReviews === 'object' && !Array.isArray(out.userStoreReviews)) {
      for (const [k, rev] of Object.entries(out.userStoreReviews).slice(0, 80)) {
        if (rev && typeof rev === 'object' && typeof rev.body === 'string' && rev.body.trim()) {
          cleanReviews[k.slice(0, 72)] = {
            rating: Math.max(1, Math.min(5, Math.round(Number(rev.rating) || 5))),
            author: String(rev.author || 'Vault User').slice(0, 32),
            title: String(rev.title || '').slice(0, 64),
            body: rev.body.trim().slice(0, 280),
            createdAt: Number(rev.createdAt) || Date.now()
          };
        }
      }
    }
    out.userStoreReviews = cleanReviews;

    // Normalize Vault Music Studio state
    const validMusicSources = new Set(['youtube', 'soundcloud', 'radio', 'local', 'beat']);
    const sanitizeTrackItem = (item) => {
      if (!item || typeof item !== 'object') return null;
      const source = validMusicSources.has(item.source) ? item.source : '';
      if (!source) return null;
      const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 96) : '';
      if (!id) return null;
      const cleanUrl = item.url ? sanitizeHttpUrl(item.url, '') : '';
      if ((source === 'youtube' || source === 'soundcloud' || source === 'radio') && !cleanUrl && !item.videoId && !item.playlistId) {
        return null;
      }
      return {
        id,
        source,
        title: String(item.title || 'Untitled Track').trim().slice(0, 110) || 'Untitled Track',
        artist: String(item.artist || '').trim().slice(0, 80),
        url: cleanUrl,
        backupUrl: item.backupUrl ? sanitizeHttpUrl(item.backupUrl, '') : '',
        videoId: typeof item.videoId === 'string' ? item.videoId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) : '',
        playlistId: typeof item.playlistId === 'string' ? item.playlistId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) : '',
        artwork: typeof item.artwork === 'string' && (item.artwork.startsWith('/src/assets/') || /^https?:\/\//i.test(item.artwork)) ? item.artwork.slice(0, 280) : '',
        accent: sanitizeHexColor(item.accent, '#8b5cf6'),
        duration: Math.max(0, Math.round(Number(item.duration) || 0)),
        isLive: Boolean(item.isLive),
        createdAt: Number(item.createdAt) || Date.now()
      };
    };

    out.musicSavedLinks = Array.isArray(out.musicSavedLinks)
      ? out.musicSavedLinks.map(sanitizeTrackItem).filter(Boolean).slice(0, 150)
      : [];

    out.musicPlaylists = Array.isArray(out.musicPlaylists)
      ? out.musicPlaylists
          .filter((pl) => pl && typeof pl.id === 'string' && typeof pl.name === 'string' && pl.name.trim())
          .slice(0, 40)
          .map((pl) => ({
            id: pl.id.trim().slice(0, 64),
            name: pl.name.trim().slice(0, 56),
            description: String(pl.description || '').trim().slice(0, 140),
            accent: sanitizeHexColor(pl.accent, '#8b5cf6'),
            items: Array.isArray(pl.items) ? pl.items.map(sanitizeTrackItem).filter(Boolean).slice(0, 120) : [],
            createdAt: Number(pl.createdAt) || Date.now()
          }))
      : [];

    out.musicFavorites = Array.isArray(out.musicFavorites)
      ? [...new Set(out.musicFavorites.filter((id) => typeof id === 'string' && id.trim()).map((id) => id.trim().slice(0, 96)))].slice(0, 200)
      : [];

    if (!['flat', 'bass-boost', 'lofi', 'vocal', 'late-night', 'custom'].includes(out.musicEqPreset)) {
      out.musicEqPreset = 'flat';
    }
    out.musicEqBands = Array.isArray(out.musicEqBands) && out.musicEqBands.length === 5
      ? out.musicEqBands.map((v) => Math.max(-12, Math.min(12, Math.round(Number(v) || 0))))
      : [0, 0, 0, 0, 0];

    const rawAmb = out.musicAmbientLevels && typeof out.musicAmbientLevels === 'object' ? out.musicAmbientLevels : {};
    out.musicAmbientLevels = {
      rain: Math.max(0, Math.min(100, Math.round(Number(rawAmb.rain ?? 42) || 0))),
      vinyl: Math.max(0, Math.min(100, Math.round(Number(rawAmb.vinyl ?? 28) || 0))),
      fireplace: Math.max(0, Math.min(100, Math.round(Number(rawAmb.fireplace ?? 0) || 0))),
      brown: Math.max(0, Math.min(100, Math.round(Number(rawAmb.brown ?? 0) || 0)))
    };
    out.musicAmbientEnabled = Boolean(out.musicAmbientEnabled);
    out.musicVolume = Math.max(0, Math.min(100, Math.round(Number(out.musicVolume ?? 82) || 82)));

    return out;
  }

}

export function attachSettingsNormalizer(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    const desc = Object.getOwnPropertyDescriptor(_Mixin.prototype, key);
    if (desc) Object.defineProperty(TargetClass.prototype, key, desc);
  }
}
