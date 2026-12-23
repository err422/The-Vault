/** Default dock/widget layouts, workspace presets, accents, fonts, and DEFAULT_SETTINGS. */
import {
  CLOAK_PRESETS,
  DEFAULT_GOOGLE_SITES_URL,
  DEFAULT_REDIRECT_URL
} from '../cloakEngine.js';

export const DEFAULT_DOCK_PINNED_APPS = [
  'file-explorer',
  'browser',
  'music',
  'games',
  'obsidian-casino',
  'profile',
  'terminal',
  'notes',
  'vault-math',
  'settings',
  'vault-hub'
];

export const DEFAULT_DESKTOP_WIDGETS = [
  { id: 'w-clock-1', type: 'clock', size: 'sm', col: -2, row: 0, x: -208, y: 52, config: {} },
  { id: 'w-nowplaying-1', type: 'now-playing', size: 'md', col: -4, row: 2, x: -400, y: 252, config: {} }
];

export const DEFAULT_PHONE_WIDGETS = [
  { id: 'pw-clock-1', type: 'clock', size: 'sm', config: {} },
  { id: 'pw-stats-1', type: 'stats', size: 'sm', config: {} },
  { id: 'pw-nowplaying-1', type: 'now-playing', size: 'md', config: {} }
];

export const DEFAULT_TABLET_WIDGETS = [
  { id: 'tw-clock-1', type: 'clock', size: 'sm', config: {} },
  { id: 'tw-friends-1', type: 'friends', size: 'sm', config: {} },
  { id: 'tw-nowplaying-1', type: 'now-playing', size: 'md', config: {} },
  { id: 'tw-todo-1', type: 'todo', size: 'md', config: {} }
];

export const DEFAULT_WIDGET_DATA = {
  todos: [
    { id: 't-1', text: 'Customize my VaultOS desktop', done: false },
    { id: 't-2', text: 'Try a Focus Audio track or Pomodoro', done: false }
  ],
  countdown: {
    title: 'Next Milestone',
    targetIso: ''
  },
  mantra: {
    customGreeting: '',
    mantra: 'Stay curious. Ship something small today.'
  },
  pomodoro: {
    focusMin: 25,
    breakMin: 5,
    completedCount: 0
  },
  exams: [
    {
      id: 'ex-sample-1',
      title: 'Unit Exam Review',
      course: 'AP Studies',
      dueIso: new Date(Date.now() + 5 * 86400000).toISOString(),
      color: '#8b5cf6'
    }
  ]
};

export const PRESET_SNAPSHOT_KEYS = [
  'theme',
  'accent',
  'customAccentHex',
  'wallpaper',
  'customWallpaperUrl',
  'wallpaperDim',
  'liveWallpaperSpeed',
  'liveWallpaperQuality',
  'liveWallpaperAutoPause',
  'liveWallpaperMatchAccent',
  'livingPhotoMotion',
  'ambientWallpaper',
  'ambientIntensity',
  'glassBlur',
  'fontFamily',
  'starsEnabled',
  'starDensity',
  'starSpeed',
  'starsMatchAccent',
  'desktopGreetingEnabled',
  'desktopGreetingTitle',
  'desktopGreetingSubtitle',
  'desktopGreetingAlign',
  'dockPosition',
  'dockAutoHide',
  'dockIconSize',
  'dockMagnification',
  'dockPinnedApps',
  'topBarStyle',
  'topBarDensity',
  'desktopWidgets',
  'desktopWidgetData'
];

export const BUILT_IN_PRESETS = [
  {
    id: 'preset-study',
    name: 'Study Focus',
    desc: 'Calm Aurora backdrop, Left Dock, Clock + Bell, Pomodoro, To-Do & Mini Calendar.',
    snapshot: {
      theme: 'dark',
      accent: 'cyan',
      wallpaper: 'cyber-grid',
      customWallpaperUrl: '',
      ambientWallpaper: 'aurora',
      ambientIntensity: 0.65,
      starsEnabled: false,
      glassBlur: 18,
      desktopGreetingEnabled: true,
      desktopGreetingTitle: 'Study Session',
      desktopGreetingSubtitle: 'Deep focus · One task at a time.',
      desktopGreetingAlign: 'left',
      dockPosition: 'left',
      dockAutoHide: false,
      topBarStyle: 'full',
      topBarDensity: 'compact',
      desktopWidgets: [
        { id: 'w-study-clock', type: 'clock', size: 'sm', x: -400, y: 48, config: {} },
        { id: 'w-study-pomo', type: 'pomodoro', size: 'sm', x: -204, y: 48, config: {} },
        { id: 'w-study-todo', type: 'todo', size: 'md', x: -400, y: 244, config: {} },
        { id: 'w-study-cal', type: 'calendar', size: 'sm', x: -204, y: 440, config: {} }
      ]
    }
  },
  {
    id: 'preset-gaming',
    name: 'Cyber Studio',
    desc: 'Midnight AMOLED, Cyber Horizon grid, Friends Online, Activity Stats, Live Media & Telemetry.',
    snapshot: {
      theme: 'amoled',
      accent: 'violet',
      wallpaper: 'abyss-dark',
      customWallpaperUrl: '',
      ambientWallpaper: 'cyber-horizon',
      ambientIntensity: 0.85,
      starsEnabled: true,
      starsMatchAccent: true,
      glassBlur: 16,
      desktopGreetingEnabled: false,
      dockPosition: 'bottom',
      dockAutoHide: true,
      topBarStyle: 'floating',
      topBarDensity: 'standard',
      desktopWidgets: [
        { id: 'w-game-friends', type: 'friends', size: 'md', x: -400, y: 56, config: {} },
        { id: 'w-game-stats', type: 'stats', size: 'sm', x: -400, y: 252, config: {} },
        { id: 'w-game-sys', type: 'system', size: 'sm', x: -204, y: 252, config: {} },
        { id: 'w-game-np', type: 'now-playing', size: 'md', x: -400, y: 448, config: {} }
      ]
    }
  },
  {
    id: 'preset-minimal',
    name: 'Minimal Calm',
    desc: 'Pure Obsidian with Floating Bokeh, centered Greeting banner, minimal top bar & single Clock.',
    snapshot: {
      theme: 'dark',
      accent: 'emerald',
      wallpaper: 'abyss-dark',
      customWallpaperUrl: '',
      ambientWallpaper: 'bokeh',
      ambientIntensity: 0.6,
      starsEnabled: false,
      glassBlur: 20,
      desktopGreetingEnabled: true,
      desktopGreetingTitle: '',
      desktopGreetingSubtitle: 'Clear space, clear mind.',
      desktopGreetingAlign: 'center',
      dockPosition: 'bottom',
      dockAutoHide: true,
      topBarStyle: 'minimal',
      topBarDensity: 'compact',
      desktopWidgets: [
        { id: 'w-min-clock', type: 'clock', size: 'sm', x: -204, y: 54, config: {} },
        { id: 'w-min-mantra', type: 'mantra', size: 'sm', x: -204, y: 250, config: {} }
      ]
    }
  }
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

export const TAB_APPEARANCE_PRESETS = CLOAK_PRESETS;

export const DEFAULT_SETTINGS = {
  // Appearance
  theme: 'dark',
  accent: 'violet',
  customAccentHex: '#8b5cf6',
  wallpaper: 'live-liquid-obsidian',
  customWallpaperUrl: '',
  customWallpaperEnabled: false,
  customWallpaperRecipe: null,
  customWallpaperPresets: [],
  wallpaperDim: 0, // 0..70 %
  liveWallpaperSpeed: 1.0, // 0.4..2.0
  liveWallpaperQuality: 'auto', // auto, eco, balanced, ultra
  liveWallpaperAutoPause: true,
  liveWallpaperMatchAccent: true,
  livingPhotoMotion: true,
  bgVisualizerEnabled: false,
  bgVisualizerStyle: 'bars', // bars, halo, ribbons, aurora
  bgVisualizerIntensity: 70, // 20..100
  bgVisualizerColorMode: 'accent', // accent, album, mono, prism
  bgVisualizerReactShaders: true,
  glassBlur: 18, // 0..28 px
  reduceTransparency: false,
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

  // Desktop, Dock, Menu Bar & Personalization
  shellMode: 'auto', // auto, desktop, tablet, phone
  ambientWallpaper: 'none', // none, aurora, rain, bokeh, cyber-horizon, matrix
  ambientIntensity: 0.75, // 0.3..1.0
  desktopGreetingEnabled: false,
  desktopGreetingTitle: '',
  desktopGreetingSubtitle: 'Focus on what matters today.',
  desktopGreetingAlign: 'center', // left, center
  desktopIconSize: 'medium', // small, medium, large
  snapToGrid: true,
  dockPosition: 'bottom', // bottom, left, right
  dockAutoHide: true,
  dockIconSize: 42, // 34..56
  dockMagnification: true,
  dockPinnedApps: DEFAULT_DOCK_PINNED_APPS,
  topBarStyle: 'full', // full, floating, minimal
  topBarDensity: 'standard', // compact, standard, comfortable
  desktopWidgets: DEFAULT_DESKTOP_WIDGETS,
  phoneWidgets: DEFAULT_PHONE_WIDGETS,
  tabletWidgets: DEFAULT_TABLET_WIDGETS,
  mobileHomePages: null, // null = auto-paginated; otherwise string[][] of appIds
  desktopWidgetData: DEFAULT_WIDGET_DATA,
  workspacePresets: [],
  keyboardShortcuts: {}, // custom { actionId: keyCombo } overrides
  showDebugAppOnDesktop: false,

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
  holdEscToExitFullscreen: true,
  skipBootAnimation: false,
  startupApps: [],
  restoreOpenWindows: false,
  potatoMode: false,
  potatoSnapshot: null,
  seriousMode: false,
  studyMode: false,

  // Cozy December Holiday Edition (auto-gated to December only)
  holidayModeEnabled: true,
  holidaySnowEnabled: true,
  holidayLightsEnabled: true,

  // Workspace, Privacy & Cloaking
  tabAppearancePreset: 'none',
  tabAppearanceTitle: '',
  tabAppearanceIcon: '',
  aboutBlankMode: 'normal', // normal, manual, auto
  aboutBlankRedirectUrl: DEFAULT_REDIRECT_URL,
  googleSitesUrl: DEFAULT_GOOGLE_SITES_URL,
  antiCloseEnabled: false,
  cloakSyncToAccount: false,
  decoyMode: 'docs', // docs | graphing
  quickSwitchEnabled: false,
  quickSwitchCombo: 'Shift+Escape',
  quickSwitchUrl: DEFAULT_REDIRECT_URL,

  // Dynamic Time-of-Day & Boot Screen Personalization
  dynamicTimeLighting: false,
  autoDayNightTheme: false,
  bootTheme: 'obsidian-violet', // obsidian-violet | retro-amber | crt-green | minimal-stealth
  bootGreeting: '',

  // App Store & Package Manager (cloud-synced)
  installedCatalogApps: [],
  uninstalledBuiltinApps: [],
  customWebApps: [],
  installedGames: [],
  userStoreReviews: {},

  // Vault Music Studio (cloud-synced preferences & playlists)
  musicSavedLinks: [],
  musicPlaylists: [],
  musicFavorites: [],
  musicEqPreset: 'flat',
  musicEqBands: [0, 0, 0, 0, 0],
  musicAmbientLevels: { rain: 42, vinyl: 28, fireplace: 0, brown: 0 },
  musicAmbientEnabled: false,
  musicVolume: 82
};

