/**
 * @fileoverview Centralized Compact Serialization & Shorthand Registry for VaultOS.
 *
 * Keeps Firebase RTDB payloads and localStorage caches tiny by:
 *   1. Mapping verbose 25-char setting keys to 2-3 char domain codes.
 *   2. Mapping built-in enum/preset strings (themes, wallpapers, shaders, accents,
 *      fonts, profile cosmetics) to stable domain-prefixed codes (`th:dk`, `wp:01`).
 *   3. Eliding unchanged defaults (delta compression) so a normal user's cloud save
 *      drops from ~4 KB of JSON to ~150 bytes.
 *   4. Keeping image URLs and slider numbers intact (sliders rounded to 2 decimals
 *      because JS floats love turning 0.65 into 0.6500000000000001).
 *
 * Backwards compatible by design: legacy verbose Firebase records decode cleanly
 * without ever overwriting old data until the user actually changes a setting.
 *
 * @module os/core/CompactCodec
 */

import { DEFAULT_SETTINGS } from './settings/presetsAndDefaults.js';

export const CODEC_VERSION = 1;

// If you ever remove a preset, DO NOT reuse its code for something else —
// retire the code so old Firebase records fall back cleanly instead of
// turning someone's dark desktop into hot pink neon.
const KEY_MAP = {
  // Appearance & Theme
  theme: 'th',
  accent: 'ac',
  customAccentHex: 'ch',
  wallpaper: 'wp',
  customWallpaperUrl: 'wu',
  customWallpaperEnabled: 'we',
  customWallpaperRecipe: 'wr',
  customWallpaperPresets: 'wpr',
  wallpaperDim: 'wd',
  liveWallpaperSpeed: 'ls',
  liveWallpaperQuality: 'lq',
  liveWallpaperAutoPause: 'lp',
  liveWallpaperMatchAccent: 'lm',
  livingPhotoMotion: 'lpm',
  bgVisualizerEnabled: 'bve',
  bgVisualizerStyle: 'bvs',
  bgVisualizerIntensity: 'bvi',
  bgVisualizerColorMode: 'bvc',
  bgVisualizerReactShaders: 'bvr',
  ambientWallpaper: 'aw',
  ambientIntensity: 'ai',
  glassBlur: 'gb',
  reduceTransparency: 'rt',
  monochromeWindowControls: 'mwc',
  fontFamily: 'ff',
  uiScale: 'us',

  // Starfield
  starsEnabled: 'se',
  starDensity: 'sd',
  starSpeed: 'ss',
  starsTwinkle: 'st',
  shootingStars: 'sh',
  starsMatchAccent: 'sa',

  // Shell, Desktop, Dock, Top Bar
  shellMode: 'shm',
  desktopApps: 'da',
  desktopIconSize: 'dz',
  snapToGrid: 'sg',
  dockPosition: 'dp',
  dockAutoHide: 'dh',
  dockIconSize: 'di',
  dockMagnification: 'dm',
  dockPinnedApps: 'dn',
  topBarStyle: 'tbs',
  topBarDensity: 'tbd',
  desktopGreetingEnabled: 'dge',
  desktopGreetingTitle: 'dgt',
  desktopGreetingSubtitle: 'dgs',
  desktopGreetingAlign: 'dga',
  desktopWidgets: 'dw',
  phoneWidgets: 'pw',
  tabletWidgets: 'tw',
  mobileHomePages: 'mhp',
  desktopWidgetData: 'dwd',
  workspacePresets: 'wsp',

  // Display, Clock, Audio & Input
  brightness: 'br',
  nightLight: 'nl',
  clock24h: 'c24',
  clockShowSeconds: 'cs',
  clockShowDate: 'cd',
  soundEnabled: 'snd',
  soundVolume: 'sv',
  dndEnabled: 'dnd',
  windowSnapping: 'ws',
  holdEscToExitFullscreen: 'he',
  reducedMotion: 'rm',
  potatoMode: 'pm',
  skipBootAnimation: 'sb',
  restoreOpenWindows: 'rw',
  startupApps: 'su',
  studyMode: 'sm',
  seriousMode: 'sr',
  showDebugAppOnDesktop: 'dbg',

  // Holiday & Lock Screen
  holidayModeEnabled: 'hme',
  holidaySnowEnabled: 'hsn',
  holidayLightsEnabled: 'hlt',
  lockShowBell: 'lsb',
  lockBellDetail: 'lbd',
  lockClockFont: 'lcf',
  lockClockSize: 'lcs',
  lockShowQuip: 'lsq',
  lockShowNowPlaying: 'lnp',
  lockBackdropBlur: 'lbb',
  lockGreeting: 'lgr',

  // Focus / Tab Cloaking / Shortcuts
  tabAppearancePreset: 'tap',
  tabAppearanceTitle: 'tat',
  tabAppearanceIcon: 'tai',
  aboutBlankMode: 'abm',
  aboutBlankRedirectUrl: 'abr',
  googleSitesUrl: 'gsu',
  antiCloseEnabled: 'ace',
  cloakSyncToAccount: 'csa',
  decoyMode: 'dcm',
  dynamicTimeLighting: 'dtl',
  autoDayNightTheme: 'adn',
  bootTheme: 'bth',
  bootGreeting: 'bgr',
  quickSwitchEnabled: 'qse',
  quickSwitchCombo: 'qsc',
  quickSwitchUrl: 'qsu',
  keyboardShortcuts: 'kb',

  // App Store & Music
  installedCatalogApps: 'ica',
  uninstalledBuiltinApps: 'uba',
  customWebApps: 'cwa',
  installedGames: 'igm',
  userStoreReviews: 'usr',
  musicSavedLinks: 'msl',
  musicPlaylists: 'mpl',
  musicFavorites: 'mfv',
  musicEqPreset: 'meq',
  musicEqBands: 'meb',
  musicAmbientLevels: 'mal',
  musicAmbientEnabled: 'mae',
  musicVolume: 'mvl',
};

const REVERSE_KEY_MAP = Object.fromEntries(
  Object.entries(KEY_MAP).map(([full, short]) => [short, full])
);

// Domain-prefixed enum value registries (full -> short).
// Keeping prefixes like `wp:` / `th:` / `ac:` means if you peek at Firebase Console
// at 1 AM you can still tell what everything is without pulling up a decoder ring.
const VALUE_MAPS = {
  theme: {
    dark: 'th:dk',
    light: 'th:lt',
    amoled: 'th:am',
  },
  accent: {
    violet: 'ac:vl',
    cyan: 'ac:cy',
    emerald: 'ac:em',
    rose: 'ac:rs',
    amber: 'ac:am',
    indigo: 'ac:in',
    crimson: 'ac:cr',
    slate: 'ac:sl',
    custom: 'ac:cu',
  },
  wallpaper: {
    'live-liquid-obsidian': 'wp:01',
    'live-northern-aurora': 'wp:02',
    'live-black-hole': 'wp:03',
    'live-dynamic-alpine': 'wp:04',
    'live-rain-glass': 'wp:05',
    'live-ocean-caustics': 'wp:06',
    'live-sakura-river': 'wp:07',
    'live-ringed-planet': 'wp:08',
    'live-starlit-campfire': 'wp:09',
    'live-topo-waves': 'wp:10',
    'live-synthwave-highway': 'wp:11',
    'art-alpine-fjord': 'wp:12',
    'art-obsidian-titanium': 'wp:13',
    'art-arch-daylight': 'wp:14',
    'art-arch-dusk': 'wp:15',
    'art-kyoto-zen': 'wp:16',
    'art-iridescent-silk': 'wp:17',
    'nordic-fjord': 'wp:18',
    'emerald-pine': 'wp:19',
    'solar-eclipse': 'wp:20',
    'deep-andromeda': 'wp:21',
    'velvet-prism': 'wp:22',
    'liquid-chrome': 'wp:23',
    'matcha-stone': 'wp:24',
    'nordic-frost': 'wp:25',
    'warm-apricot': 'wp:26',
    'vault-default': 'wp:27',
    'nebula-purple': 'wp:28',
    'cyber-grid': 'wp:29',
    'abyss-dark': 'wp:30',
    'synthwave': 'wp:31',
    'deep-space': 'wp:32',
    'alabaster-mist': 'wp:33',
    'custom': 'wp:cu',
  },
  ambientWallpaper: {
    none: 'fx:00',
    aurora: 'fx:01',
    rain: 'fx:02',
    bokeh: 'fx:03',
    'cyber-horizon': 'fx:04',
    matrix: 'fx:05',
  },
  fontFamily: {
    obsidian: 'fn:ob',
    inter: 'fn:in',
    mono: 'fn:mn',
    system: 'fn:sy',
  },
  liveWallpaperQuality: {
    auto: 'lq:au',
    eco: 'lq:ec',
    balanced: 'lq:bl',
    ultra: 'lq:ul',
  },
  bgVisualizerStyle: {
    bars: 'vs:br',
    halo: 'vs:hl',
    ribbons: 'vs:rb',
    aurora: 'vs:au',
  },
  bgVisualizerColorMode: {
    accent: 'vc:ac',
    album: 'vc:al',
    mono: 'vc:mn',
    prism: 'vc:pr',
  },
  dockPosition: {
    bottom: 'dp:bt',
    left: 'dp:lf',
    right: 'dp:rt',
  },
  desktopIconSize: {
    small: 'sz:sm',
    medium: 'sz:md',
    large: 'sz:lg',
  },
  topBarStyle: {
    full: 'tb:fl',
    floating: 'tb:ft',
    minimal: 'tb:mn',
  },
  topBarDensity: {
    compact: 'td:cp',
    standard: 'td:st',
    comfortable: 'td:cf',
  },
  desktopGreetingAlign: {
    left: 'ga:lf',
    center: 'ga:ct',
  },
  tabAppearancePreset: {
    none: 'tp:nn',
    docs: 'tp:dc',
    classroom: 'tp:cl',
    drive: 'tp:dr',
    slides: 'tp:sl',
    canvas: 'tp:cv',
    schoology: 'tp:sc',
    clever: 'tp:lv',
    khan: 'tp:kh',
    gmail: 'tp:gm',
    calendar: 'tp:ca',
    search: 'tp:gs',
    wikipedia: 'tp:wk',
    custom: 'tp:cu',
  },
  aboutBlankMode: {
    normal: 'ab:nm',
    manual: 'ab:mn',
    auto: 'ab:au',
  },
  decoyMode: {
    docs: 'dc:dc',
    graphing: 'dc:gr',
  },
  bootTheme: {
    'obsidian-violet': 'bt:ov',
    'retro-amber': 'bt:ra',
    'crt-green': 'bt:cg',
    'minimal-stealth': 'bt:ms',
  },
  lockBellDetail: {
    countdown: 'lb:cd',
    upnext: 'lb:un',
    mini: 'lb:mn',
  },
  lockClockFont: {
    sans: 'lf:sn',
    mono: 'lf:mn',
    serif: 'lf:sf',
  },
  lockClockSize: {
    compact: 'lz:sm',
    default: 'lz:md',
    large: 'lz:lg',
  },
};

const REVERSE_VALUE_MAPS = Object.fromEntries(
  Object.entries(VALUE_MAPS).map(([field, map]) => [
    field,
    Object.fromEntries(Object.entries(map).map(([full, short]) => [short, full])),
  ])
);

// Profile cosmetic shorthand tables (used for localStorage profile caching).
const PROFILE_VALUE_MAPS = {
  avatar: {
    av_cipher: 'av:01', av_orbit: 'av:02', av_prism: 'av:03', av_hex: 'av:04',
    av_vortex: 'av:05', av_beacon: 'av:06', av_nova: 'av:07', av_pulse: 'av:08',
    av_apex: 'av:09', av_crescent: 'av:10', av_halo: 'av:11', av_grid: 'av:12',
    av_echo: 'av:13', av_crest: 'av:14', av_flux: 'av:15', av_zenith: 'av:16',
  },
  profileVisibility: {
    friends: 'pv:fr',
    public: 'pv:pb',
  },
  showNowPlaying: {
    friends: 'np:fr',
    everyone: 'np:ev',
    hidden: 'np:hd',
  },
};

const REVERSE_PROFILE_MAPS = Object.fromEntries(
  Object.entries(PROFILE_VALUE_MAPS).map(([field, map]) => [
    field,
    Object.fromEntries(Object.entries(map).map(([full, short]) => [short, full])),
  ])
);

function roundSlider(val) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return val;
  return Math.round(val * 100) / 100;
}

function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number') {
    return roundSlider(a) === roundSlider(b);
  }
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

export function encodeValue(field, value) {
  if (typeof value === 'number') return roundSlider(value);
  if (typeof value === 'string') {
    const table = VALUE_MAPS[field];
    if (table && Object.prototype.hasOwnProperty.call(table, value)) {
      return table[value];
    }
  }
  return value;
}

export function decodeValue(field, value, fallback) {
  if (typeof value === 'string') {
    const rev = REVERSE_VALUE_MAPS[field];
    if (rev && Object.prototype.hasOwnProperty.call(rev, value)) {
      return rev[value];
    }
    // Already a valid full value or custom URL? Keep it.
    const fwd = VALUE_MAPS[field];
    if (fwd) {
      if (Object.prototype.hasOwnProperty.call(fwd, value)) return value;
      // Custom image URLs pass through untouched
      if (/^https?:\/\//i.test(value) || value.startsWith('url:')) return value;
      // Unknown shorthand code (e.g. from a newer/retired codec version) -> graceful fallback
      if (/^[a-z]{2,3}:[a-z0-9_-]+$/i.test(value)) {
        return fallback !== undefined ? fallback : value;
      }
    }
  }
  return value;
}

/**
 * Encode a settings object into a compact delta payload.
 * Only keys present in `allowedKeys` AND differing from `defaults` are emitted.
 */
export function encodeSettings(fullSettings = {}, allowedKeys = null, defaults = DEFAULT_SETTINGS) {
  const out = { _v: CODEC_VERSION };
  const keys = Array.isArray(allowedKeys) ? allowedKeys : Object.keys(fullSettings);

  for (const key of keys) {
    const val = fullSettings[key];
    if (val === undefined) continue;
    // Skip defaults completely — 0 bytes is the best compression algorithm on Earth
    if (defaults && Object.prototype.hasOwnProperty.call(defaults, key) && deepEqual(val, defaults[key])) {
      continue;
    }
    const shortKey = KEY_MAP[key] || key;
    out[shortKey] = encodeValue(key, val);
  }
  return out;
}

/**
 * Decode either a compact (`_v: 1`) settings payload, a legacy verbose payload,
 * or a mixed object back into full VaultOS setting keys and values.
 */
export function decodeSettings(raw = {}, allowedKeys = null, defaults = DEFAULT_SETTINGS) {
  if (!raw || typeof raw !== 'object') return {};
  const allowedSet = Array.isArray(allowedKeys) ? new Set(allowedKeys) : null;
  const out = {};

  for (const [k, v] of Object.entries(raw)) {
    if (k === '_v' || k === '_rev' || k === 'updatedAt' || k === 'lastSynced') continue;
    if (v === undefined) continue;
    const fullKey = REVERSE_KEY_MAP[k] || k;
    if (allowedSet && !allowedSet.has(fullKey)) continue;
    const fallback = defaults && Object.prototype.hasOwnProperty.call(defaults, fullKey)
      ? defaults[fullKey]
      : undefined;
    out[fullKey] = decodeValue(fullKey, v, fallback);
  }
  return out;
}

/**
 * Compact profile encoder for localStorage caching (uses same shorthand conventions).
 * Keeps image URLs (`url:...`) untouched and drops empty defaults.
 */
export function encodeProfileCache(profile = {}) {
  if (!profile || typeof profile !== 'object') return null;
  const p = { _v: CODEC_VERSION };
  if (profile.uid) p.u = profile.uid;
  if (profile.username) p.un = profile.username;
  if (profile.displayName) p.dn = profile.displayName;
  if (profile.avatar) p.av = PROFILE_VALUE_MAPS.avatar[profile.avatar] || profile.avatar;
  if (profile.avatarFrame && profile.avatarFrame !== 'none') p.af = profile.avatarFrame;
  if (profile.banner && profile.banner !== 'nebula') p.bn = profile.banner;
  if (profile.accentColor && profile.accentColor !== '#8b5cf6') p.ac = profile.accentColor;
  if (profile.nameColor && profile.nameColor !== 'default') p.nc = profile.nameColor;
  if (profile.title && profile.title !== 'none') p.tt = profile.title;
  if (Array.isArray(profile.tags) && profile.tags.length) p.tg = profile.tags;
  if (profile.crewTag) p.ct = profile.crewTag;
  if (profile.cardEffect && profile.cardEffect !== 'none') p.ce = profile.cardEffect;
  if (profile.bio) p.bi = profile.bio;
  if (profile.customStatus) p.cs = profile.customStatus;
  if (Array.isArray(profile.pinnedItems) && profile.pinnedItems.length) p.pi = profile.pinnedItems;
  if (profile.privacy && typeof profile.privacy === 'object') {
    p.pr = {
      v: PROFILE_VALUE_MAPS.profileVisibility[profile.privacy.profileVisibility] || profile.privacy.profileVisibility || 'pv:fr',
      n: PROFILE_VALUE_MAPS.showNowPlaying[profile.privacy.showNowPlaying] || profile.privacy.showNowPlaying || 'np:fr',
      j: profile.privacy.allowJoin !== false ? 1 : 0,
      s: profile.privacy.showSites !== false ? 1 : 0,
      l: profile.privacy.showOnLeaderboard !== false ? 1 : 0,
    };
  }
  if (profile.stats && typeof profile.stats === 'object') p.st = profile.stats;
  if (profile.rewards && typeof profile.rewards === 'object') p.rw = profile.rewards;
  return p;
}

export function decodeProfileCache(raw) {
  if (!raw || typeof raw !== 'object') return null;
  // Legacy full-key object passthrough
  if (!raw._v && (raw.username || raw.uid)) return { ...raw };
  const pr = raw.pr && typeof raw.pr === 'object' ? raw.pr : null;
  return {
    uid: raw.u || null,
    username: raw.un || '',
    displayName: raw.dn || raw.un || '',
    avatar: REVERSE_PROFILE_MAPS.avatar[raw.av] || raw.av || 'av_cipher',
    avatarFrame: raw.af || 'none',
    banner: raw.bn || 'nebula',
    accentColor: raw.ac || '#8b5cf6',
    nameColor: raw.nc || 'default',
    title: raw.tt || 'none',
    tags: Array.isArray(raw.tg) ? raw.tg : [],
    crewTag: raw.ct || '',
    cardEffect: raw.ce || 'none',
    bio: raw.bi || '',
    customStatus: raw.cs || '',
    pinnedItems: Array.isArray(raw.pi) ? raw.pi : [],
    privacy: pr ? {
      profileVisibility: REVERSE_PROFILE_MAPS.profileVisibility[pr.v] || 'friends',
      showNowPlaying: REVERSE_PROFILE_MAPS.showNowPlaying[pr.n] || 'friends',
      allowJoin: pr.j !== 0,
      showSites: pr.s !== 0,
      showOnLeaderboard: pr.l !== 0,
    } : undefined,
    stats: raw.st || undefined,
    rewards: raw.rw || undefined,
  };
}

// Obsidian Casino shorthand registries (game codes & VIP tier codes)
export const CASINO_GAME_CODES = {
  blackjack: 'bj',
  roulette: 'rl',
  slots: 'sl',
  crash: 'cr',
  mines: 'mn',
  plinko: 'pl',
  'video-poker': 'vp',
  'high-low': 'hl',
  dice: 'dc',
  wheel: 'wh',
  'coin-flip': 'cf',
  market: 'mk',
  duel: 'd1',
  daily: 'dy',
};

const REVERSE_CASINO_GAME_CODES = Object.fromEntries(
  Object.entries(CASINO_GAME_CODES).map(([full, short]) => [short, full])
);

export const CASINO_VIP_CODES = {
  bronze: 'vp:0',
  silver: 'vp:1',
  gold: 'vp:2',
  platinum: 'vp:3',
  diamond: 'vp:4',
  obsidian: 'vp:5',
};

const REVERSE_CASINO_VIP_CODES = Object.fromEntries(
  Object.entries(CASINO_VIP_CODES).map(([full, short]) => [short, full])
);

function _round2(n) {
  const num = Number(n);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
}

/**
 * Compact encoder for a user's Obsidian Casino save (`users/$uid/webos/cas`).
 * Strips default zeros and encodes bet logs as ultra-short tuples `[gameCode, wager, net, mult, tsSec]`.
 */
export function encodeCasinoState(state = {}) {
  const out = {
    _v: CODEC_VERSION,
    _rev: Number(state.rev) || Date.now(),
    b: Math.max(0, Math.round(Number(state.balance) || 0)),
  };
  if (state.totalWagered) out.tw = Math.max(0, Math.round(Number(state.totalWagered) || 0));
  if (state.totalWon) out.tn = Math.max(0, Math.round(Number(state.totalWon) || 0));
  if (state.totalProfit) out.tp = Math.round(Number(state.totalProfit) || 0);
  if (state.biggestWin) out.bw = Math.max(0, Math.round(Number(state.biggestWin) || 0));
  if (state.winStreak) out.ws = Math.max(0, Math.floor(Number(state.winStreak) || 0));
  if (state.bestStreak) out.bs = Math.max(0, Math.floor(Number(state.bestStreak) || 0));
  if (state.gamesPlayed) out.gp = Math.max(0, Math.floor(Number(state.gamesPlayed) || 0));
  if (state.winsCount) out.wc = Math.max(0, Math.floor(Number(state.winsCount) || 0));
  if (state.dailyStreak) out.ds = Math.max(0, Math.floor(Number(state.dailyStreak) || 0));
  if (state.lastDailyDate) out.ld = String(state.lastDailyDate).slice(0, 12);
  if (state.lastFreeSpinAt) out.lf = Math.floor(Number(state.lastFreeSpinAt) / 1000);
  if (state.lastRefillAt) out.lr = Math.floor(Number(state.lastRefillAt) / 1000);
  if (state.lastBailoutAt) out.lb = Math.floor(Number(state.lastBailoutAt) / 1000);
  if (state.duelWins) out.dw = Math.max(0, Math.floor(Number(state.duelWins) || 0));

  if (state.portfolio && typeof state.portfolio === 'object') {
    const pf = {};
    for (const [sym, pos] of Object.entries(state.portfolio)) {
      const shares = _round2(pos?.shares || 0);
      if (shares > 0.001) {
        pf[sym] = { s: shares, a: _round2(pos?.avgCost || 0) };
      }
    }
    if (Object.keys(pf).length) out.pf = pf;
  }

  if (Array.isArray(state.ownedShopItems) && state.ownedShopItems.length) {
    out.sh = [...new Set(state.ownedShopItems.map(String))].slice(0, 40);
  }
  if (Array.isArray(state.unlockedMilestones) && state.unlockedMilestones.length) {
    out.ul = [...new Set(state.unlockedMilestones.map(String))].slice(0, 40);
  }

  if (state.gameBreakdown && typeof state.gameBreakdown === 'object') {
    const gb = {};
    for (const [g, rec] of Object.entries(state.gameBreakdown)) {
      const code = CASINO_GAME_CODES[g] || g;
      if (rec && (rec.played || rec.net)) {
        gb[code] = [Math.floor(Number(rec.played) || 0), Math.round(Number(rec.net) || 0)];
      }
    }
    if (Object.keys(gb).length) out.gb = gb;
  }

  if (Array.isArray(state.history) && state.history.length) {
    out.hl = state.history.slice(0, 40).map((h) => [
      CASINO_GAME_CODES[h.game] || String(h.game || 'bj').slice(0, 4),
      Math.round(Number(h.wager) || 0),
      Math.round(Number(h.net) || 0),
      _round2(h.mult || 0),
      Math.floor((Number(h.ts) || Date.now()) / 1000),
    ]);
  }

  if (Array.isArray(state.pnlCurve) && state.pnlCurve.length) {
    out.pl = state.pnlCurve.slice(-40).map((n) => Math.round(Number(n) || 0));
  }

  return out;
}

/**
 * Decodes a compact (`_v: 1`) or legacy verbose Obsidian Casino save into full client state.
 */
export function decodeCasinoState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const isCompact = raw._v !== undefined || raw.b !== undefined;
  if (!isCompact) return { ...raw };

  const portfolio = {};
  if (raw.pf && typeof raw.pf === 'object') {
    for (const [sym, pos] of Object.entries(raw.pf)) {
      const shares = _round2(pos?.s ?? pos?.shares ?? 0);
      if (shares > 0.001) {
        portfolio[sym] = {
          shares,
          avgCost: _round2(pos?.a ?? pos?.avgCost ?? 0),
        };
      }
    }
  }

  const gameBreakdown = {};
  if (raw.gb && typeof raw.gb === 'object') {
    for (const [code, tuple] of Object.entries(raw.gb)) {
      const fullGame = REVERSE_CASINO_GAME_CODES[code] || code;
      if (Array.isArray(tuple)) {
        gameBreakdown[fullGame] = {
          played: Math.max(0, Math.floor(Number(tuple[0]) || 0)),
          net: Math.round(Number(tuple[1]) || 0),
        };
      }
    }
  }

  const history = Array.isArray(raw.hl)
    ? raw.hl
        .filter((t) => Array.isArray(t) && t.length >= 4)
        .map((t) => ({
          game: REVERSE_CASINO_GAME_CODES[t[0]] || String(t[0]),
          wager: Math.round(Number(t[1]) || 0),
          net: Math.round(Number(t[2]) || 0),
          mult: _round2(t[3] || 0),
          ts: (Number(t[4]) || 0) * 1000,
        }))
    : [];

  return {
    rev: Number(raw._rev) || 0,
    balance: Math.max(0, Math.round(Number(raw.b ?? 1000))),
    totalWagered: Math.max(0, Math.round(Number(raw.tw) || 0)),
    totalWon: Math.max(0, Math.round(Number(raw.tn) || 0)),
    totalProfit: Math.round(Number(raw.tp) || 0),
    biggestWin: Math.max(0, Math.round(Number(raw.bw) || 0)),
    winStreak: Math.max(0, Math.floor(Number(raw.ws) || 0)),
    bestStreak: Math.max(0, Math.floor(Number(raw.bs) || 0)),
    gamesPlayed: Math.max(0, Math.floor(Number(raw.gp) || 0)),
    winsCount: Math.max(0, Math.floor(Number(raw.wc) || 0)),
    dailyStreak: Math.max(0, Math.floor(Number(raw.ds) || 0)),
    lastDailyDate: typeof raw.ld === 'string' ? raw.ld : '',
    lastFreeSpinAt: (Number(raw.lf) || 0) * 1000,
    lastRefillAt: (Number(raw.lr) || 0) * 1000,
    lastBailoutAt: (Number(raw.lb) || 0) * 1000,
    duelWins: Math.max(0, Math.floor(Number(raw.dw) || 0)),
    portfolio,
    ownedShopItems: Array.isArray(raw.sh) ? raw.sh.map(String) : [],
    unlockedMilestones: Array.isArray(raw.ul) ? raw.ul.map(String) : [],
    gameBreakdown,
    history,
    pnlCurve: Array.isArray(raw.pl) ? raw.pl.map((n) => Math.round(Number(n) || 0)) : [],
  };
}

/**
 * Compact Global Richest Leaderboard entry (`casino/lb/$uid`).
 */
export function encodeCasinoLeaderboardEntry(entry = {}) {
  const out = {
    _v: CODEC_VERSION,
    u: String(entry.uid || ''),
    un: String(entry.username || 'player').slice(0, 30),
    dn: String(entry.displayName || entry.username || 'Player').slice(0, 40),
    av: PROFILE_VALUE_MAPS.avatar[entry.avatar] || entry.avatar || 'av:01',
    b: Math.max(0, Math.round(Number(entry.netWorth) || 0)),
    vt: CASINO_VIP_CODES[entry.vipId] || 'vp:0',
    bw: Math.max(0, Math.round(Number(entry.biggestWin) || 0)),
    ts: Number(entry.updatedAt) || Date.now(),
  };
  if (entry.avatarFrame && entry.avatarFrame !== 'none') out.af = String(entry.avatarFrame).slice(0, 32);
  if (entry.nameColor && entry.nameColor !== 'default') out.nc = String(entry.nameColor).slice(0, 32);
  return out;
}

export function decodeCasinoLeaderboardEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    uid: raw.u || raw.uid || '',
    username: raw.un || raw.username || 'player',
    displayName: raw.dn || raw.displayName || raw.un || 'Player',
    avatar: REVERSE_PROFILE_MAPS.avatar[raw.av] || raw.av || 'av_cipher',
    avatarFrame: raw.af || raw.avatarFrame || 'none',
    nameColor: raw.nc || raw.nameColor || 'default',
    netWorth: Math.max(0, Math.round(Number(raw.b ?? raw.netWorth) || 0)),
    vipId: REVERSE_CASINO_VIP_CODES[raw.vt] || raw.vipId || 'bronze',
    biggestWin: Math.max(0, Math.round(Number(raw.bw ?? raw.biggestWin) || 0)),
    updatedAt: Number(raw.ts ?? raw.updatedAt) || 0,
  };
}

/**
 * Compact Vault Exchange Stock Market ticker record (`casino/mkt/t/$sym`).
 */
export function encodeCasinoMarketTicker(ticker = {}) {
  return {
    _v: CODEC_VERSION,
    p: _round2(ticker.impact || 0),
    v: Math.max(0, Math.round(Number(ticker.volume) || 0)),
    d: _round2(ticker.netFlow || 0),
    ts: Number(ticker.updatedAt) || Date.now(),
  };
}

export function decodeCasinoMarketTicker(raw) {
  if (!raw || typeof raw !== 'object') return { impact: 0, volume: 0, netFlow: 0, updatedAt: 0 };
  return {
    impact: _round2(raw.p ?? raw.impact ?? 0),
    volume: Math.max(0, Math.round(Number(raw.v ?? raw.volume) || 0)),
    netFlow: _round2(raw.d ?? raw.netFlow ?? 0),
    updatedAt: Number(raw.ts ?? raw.updatedAt) || 0,
  };
}

export function getCodecStats() {
  return {
    version: CODEC_VERSION,
    mappedKeys: Object.keys(KEY_MAP).length,
    mappedValueDomains: Object.keys(VALUE_MAPS).length,
    mappedWallpapers: Object.keys(VALUE_MAPS.wallpaper).length,
    mappedCasinoGames: Object.keys(CASINO_GAME_CODES).length,
  };
}

