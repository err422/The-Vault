/**
 * ============================================================================
 *  SettingsManager.js — Zero-Placebo Settings & Runtime Engine for VaultOS
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  Remember when half the checkboxes in Settings just saved a boolean into
 *  localStorage and went back to sleep? Yeah, we evicted those freeloaders.
 *  Every single key in DEFAULT_SETTINGS now drives a real CSS token, DOM
 *  overlay, audio engine, tab appearance preset, starfield knob, or OS listener.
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

export const WALLPAPER_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'live', label: 'Live' },
  { id: 'artwork', label: 'Artwork' },
  { id: 'landscapes', label: 'Landscapes' },
  { id: 'cosmic', label: 'Cosmic' },
  { id: 'abstract', label: 'Abstract 3D' },
  { id: 'night-zen', label: 'Night & Zen' },
  { id: 'daylight', label: 'Daylight' }
];

export const WALLPAPERS = [
  // ── 11 Full-Scene WebGL GPU Live Wallpapers (Zero 2D JS Shapes) ───────
  {
    id: 'live-liquid-obsidian',
    sceneId: 'liquid-obsidian',
    name: 'Liquid Obsidian',
    subtitle: 'Molten titanium · GPU Shader',
    category: 'abstract',
    kind: 'live',
    tone: 'dark',
    suggestedAccent: 'violet',
    previewBg: 'radial-gradient(ellipse at 30% 35%, rgba(167, 139, 250, 0.42) 0%, transparent 48%), radial-gradient(ellipse at 72% 68%, rgba(56, 189, 248, 0.34) 0%, transparent 50%), linear-gradient(135deg, #090910 0%, #1d1a2e 48%, #07070c 100%)',
    value: 'linear-gradient(135deg, #090910 0%, #181628 50%, #07070c 100%)'
  },
  {
    id: 'live-northern-aurora',
    sceneId: 'northern-aurora',
    name: 'Northern Aurora',
    subtitle: 'Volumetric curtains · GPU Shader',
    category: 'landscapes',
    kind: 'live',
    tone: 'dark',
    suggestedAccent: 'emerald',
    previewBg: 'radial-gradient(ellipse at 48% 36%, rgba(16, 185, 129, 0.46) 0%, rgba(56, 189, 248, 0.24) 36%, transparent 66%), linear-gradient(180deg, #040814 0%, #091828 54%, #050a14 100%)',
    value: 'linear-gradient(180deg, #040814 0%, #091828 55%, #050a14 100%)'
  },
  {
    id: 'live-black-hole',
    sceneId: 'black-hole',
    name: 'Gargantua Singularity',
    subtitle: 'Raymarched lensing · GPU Shader',
    category: 'cosmic',
    kind: 'live',
    tone: 'dark',
    suggestedAccent: 'amber',
    previewBg: 'radial-gradient(circle at 50% 50%, #020204 0%, #020204 16%, rgba(251, 191, 36, 0.85) 20%, rgba(234, 88, 12, 0.45) 30%, rgba(76, 29, 149, 0.25) 48%, #04040a 76%)',
    value: 'radial-gradient(circle at 50% 50%, #1b1109 0%, #05050a 70%)'
  },
  {
    id: 'live-dynamic-alpine',
    sceneId: 'dynamic-alpine',
    name: 'Alpine Horizon',
    subtitle: 'Real-Time 24h sky · GPU Shader',
    category: 'landscapes',
    kind: 'live',
    tone: 'dark',
    suggestedAccent: 'cyan',
    previewBg: 'radial-gradient(circle at 74% 28%, rgba(251, 191, 36, 0.55) 0%, transparent 28%), linear-gradient(180deg, #10203a 0%, #2d3e66 42%, #7a526e 68%, #161d2e 82%, #0a0f1a 100%)',
    value: 'linear-gradient(180deg, #10203a 0%, #1c2c4a 55%, #090e18 100%)'
  },
  {
    id: 'live-rain-glass',
    sceneId: 'rain-glass',
    name: 'Rain on Glass',
    subtitle: 'Refractive bokeh · GPU Shader',
    category: 'night-zen',
    kind: 'live',
    tone: 'dark',
    suggestedAccent: 'rose',
    previewBg: 'radial-gradient(ellipse at 28% 62%, rgba(236, 72, 153, 0.35) 0%, transparent 45%), radial-gradient(ellipse at 74% 58%, rgba(56, 189, 248, 0.34) 0%, transparent 46%), linear-gradient(180deg, #090d1b 0%, #161830 56%, #0c0e1c 100%)',
    value: 'linear-gradient(180deg, #090d1b 0%, #14172b 58%, #090b16 100%)'
  },
  {
    id: 'live-ocean-caustics',
    sceneId: 'ocean-caustics',
    name: 'Deep Ocean Caustics',
    subtitle: 'Underwater light · GPU Shader',
    category: 'landscapes',
    kind: 'live',
    tone: 'dark',
    suggestedAccent: 'cyan',
    previewBg: 'radial-gradient(ellipse at 50% 35%, rgba(34, 211, 238, 0.44) 0%, transparent 56%), linear-gradient(180deg, #06283a 0%, #091c31 48%, #040e1c 100%)',
    value: 'linear-gradient(180deg, #062235 0%, #07192c 55%, #030b14 100%)'
  },
  {
    id: 'live-sakura-river',
    sceneId: 'sakura-river',
    name: 'Sakura River',
    subtitle: 'Moonlit reflections · GPU Shader',
    category: 'night-zen',
    kind: 'live',
    tone: 'dark',
    suggestedAccent: 'rose',
    previewBg: 'radial-gradient(circle at 68% 26%, rgba(255, 241, 242, 0.72) 0%, rgba(244, 114, 182, 0.28) 18%, transparent 44%), linear-gradient(180deg, #120d21 0%, #2b1938 48%, #1f1730 68%, #0e1022 100%)',
    value: 'linear-gradient(180deg, #120d21 0%, #231530 55%, #0c0d1c 100%)'
  },
  {
    id: 'live-ringed-planet',
    sceneId: 'ringed-planet',
    name: 'Saturnian Rings',
    subtitle: 'Raymarched gas giant · GPU Shader',
    category: 'cosmic',
    kind: 'live',
    tone: 'dark',
    suggestedAccent: 'violet',
    previewBg: 'radial-gradient(circle at 54% 48%, #c4b5fd 0%, #4c1d95 22%, #130b29 46%, #05040d 100%)',
    value: 'radial-gradient(ellipse at 55% 45%, #221445 0%, #06050e 72%)'
  },
  {
    id: 'live-starlit-campfire',
    sceneId: 'starlit-campfire',
    name: 'Starlit Campfire',
    subtitle: 'Milky Way embers · GPU Shader',
    category: 'night-zen',
    kind: 'live',
    tone: 'dark',
    suggestedAccent: 'amber',
    previewBg: 'radial-gradient(ellipse at 50% 88%, rgba(249, 115, 22, 0.65) 0%, rgba(217, 119, 6, 0.24) 32%, transparent 60%), linear-gradient(180deg, #060a18 0%, #0f172a 56%, #080b12 100%)',
    value: 'linear-gradient(180deg, #060a18 0%, #101626 56%, #090b12 100%)'
  },
  {
    id: 'live-topo-waves',
    sceneId: 'topo-waves',
    name: 'Topographic Flow',
    subtitle: '3D silk contours · GPU Shader',
    category: 'abstract',
    kind: 'live',
    tone: 'dark',
    suggestedAccent: 'emerald',
    previewBg: 'radial-gradient(ellipse at 50% 58%, rgba(16, 185, 129, 0.32) 0%, transparent 56%), linear-gradient(180deg, #070a0f 0%, #0c171b 54%, #05070b 100%)',
    value: 'linear-gradient(180deg, #070a0f 0%, #0b1519 55%, #05070b 100%)'
  },
  {
    id: 'live-synthwave-highway',
    sceneId: 'synthwave-highway',
    name: 'Outrun Highway',
    subtitle: 'Volumetric dusk grid · GPU Shader',
    category: 'abstract',
    kind: 'live',
    tone: 'dark',
    suggestedAccent: 'magenta',
    previewBg: 'radial-gradient(circle at 50% 52%, rgba(251, 146, 60, 0.78) 0%, rgba(236, 72, 153, 0.48) 24%, transparent 48%), linear-gradient(180deg, #0f0524 0%, #2e094d 48%, #160628 54%, #090414 100%)',
    value: 'linear-gradient(180deg, #0f0524 0%, #2b0948 52%, #090414 100%)'
  },

  // ── 6 Ultra-Clean Zero-Grain High-Clarity Photography Artworks ───────
  {
    id: 'art-alpine-fjord',
    name: 'Alpine Fjord Peaks',
    subtitle: 'Glacial twilight · Photo',
    category: 'landscapes',
    kind: 'artwork',
    tone: 'dark',
    suggestedAccent: 'cyan',
    fallbackBg: 'linear-gradient(180deg, #3c5d99 0%, #1e3354 52%, #091321 100%)',
    value: '/src/assets/images/wp_alpine_fjord_clean_1796771100205.jpg'
  },
  {
    id: 'art-obsidian-titanium',
    name: 'Obsidian Titanium',
    subtitle: 'Sculptural glass · Studio',
    category: 'abstract',
    kind: 'artwork',
    tone: 'dark',
    suggestedAccent: 'violet',
    fallbackBg: 'linear-gradient(135deg, #1b1724 0%, #0e0c14 52%, #1d1628 100%)',
    value: '/src/assets/images/wp_obsidian_titanium_1796771100421.jpg'
  },
  {
    id: 'art-arch-daylight',
    name: 'Alabaster Curve',
    subtitle: 'Daylight minimalism · Photo',
    category: 'daylight',
    kind: 'artwork',
    tone: 'light',
    suggestedAccent: 'cyan',
    fallbackBg: 'linear-gradient(180deg, #d7e8f7 0%, #e7e3dc 58%, #d2c7b8 100%)',
    value: '/src/assets/images/wp_arch_daylight_1796771101581.jpg'
  },
  {
    id: 'art-arch-dusk',
    name: 'Basalt Pavilion',
    subtitle: 'Coastal dusk · Photo',
    category: 'night-zen',
    kind: 'artwork',
    tone: 'dark',
    suggestedAccent: 'amber',
    fallbackBg: 'linear-gradient(180deg, #192d4a 0%, #1d2838 55%, #090e16 100%)',
    value: '/src/assets/images/wp_arch_dusk_1796771102607.jpg'
  },
  {
    id: 'art-kyoto-zen',
    name: 'Kyoto Mirror Pavilion',
    subtitle: 'Nocturnal zen · Photo',
    category: 'night-zen',
    kind: 'artwork',
    tone: 'dark',
    suggestedAccent: 'emerald',
    fallbackBg: 'linear-gradient(180deg, #1e2d42 0%, #16231e 55%, #070c0d 100%)',
    value: '/src/assets/images/wp_kyoto_zen_night_1796771103514.jpg'
  },
  {
    id: 'art-iridescent-silk',
    name: 'Iridescent Silk',
    subtitle: 'Macro liquid fold · Studio',
    category: 'abstract',
    kind: 'artwork',
    tone: 'dark',
    suggestedAccent: 'violet',
    fallbackBg: 'linear-gradient(135deg, #161426 0%, #090912 52%, #1d1832 100%)',
    value: '/src/assets/images/wp_iridescent_silk_1796771103816.jpg'
  },

  // ── 9 New Multi-Layered Studio Atmospheric Gradients ─────────────────
  {
    id: 'nordic-fjord',
    name: 'Nordic Fjord Dusk',
    subtitle: 'Glacial horizon · Gradient',
    category: 'landscapes',
    kind: 'gradient',
    tone: 'dark',
    suggestedAccent: 'cyan',
    value: 'radial-gradient(ellipse at 25% 15%, rgba(56, 189, 248, 0.24) 0%, transparent 52%), linear-gradient(180deg, #07131e 0%, #0d2233 48%, #09131c 74%, #04070b 100%)'
  },
  {
    id: 'emerald-pine',
    name: 'Emerald Pine Mist',
    subtitle: 'Evergreen valley · Gradient',
    category: 'landscapes',
    kind: 'gradient',
    tone: 'dark',
    suggestedAccent: 'emerald',
    value: 'radial-gradient(ellipse at 72% 24%, rgba(16, 185, 129, 0.22) 0%, transparent 56%), linear-gradient(175deg, #061513 0%, #0b2620 46%, #071412 82%, #030706 100%)'
  },
  {
    id: 'solar-eclipse',
    name: 'Solar Eclipse',
    subtitle: 'Amber corona · Gradient',
    category: 'cosmic',
    kind: 'gradient',
    tone: 'dark',
    suggestedAccent: 'amber',
    value: 'radial-gradient(circle at 50% 42%, #050507 0%, #050507 14%, rgba(245, 158, 11, 0.52) 17%, rgba(180, 83, 9, 0.24) 28%, rgba(28, 12, 8, 0.72) 56%, #040406 100%)'
  },
  {
    id: 'deep-andromeda',
    name: 'Deep Andromeda',
    subtitle: 'Indigo galaxy · Gradient',
    category: 'cosmic',
    kind: 'gradient',
    tone: 'dark',
    suggestedAccent: 'violet',
    value: 'radial-gradient(ellipse at 76% 26%, rgba(139, 92, 246, 0.34) 0%, transparent 52%), radial-gradient(ellipse at 20% 78%, rgba(56, 189, 248, 0.2) 0%, transparent 54%), linear-gradient(145deg, #050511 0%, #100b26 52%, #04040a 100%)'
  },
  {
    id: 'velvet-prism',
    name: 'Velvet Prism',
    subtitle: 'Refracted obsidian · Gradient',
    category: 'abstract',
    kind: 'gradient',
    tone: 'dark',
    suggestedAccent: 'magenta',
    value: 'radial-gradient(circle at 18% 22%, rgba(236, 72, 153, 0.32) 0%, transparent 48%), radial-gradient(circle at 82% 76%, rgba(124, 58, 237, 0.34) 0%, transparent 54%), linear-gradient(135deg, #0c0714 0%, #170d24 54%, #090610 100%)'
  },
  {
    id: 'liquid-chrome',
    name: 'Liquid Chrome',
    subtitle: 'Brushed titanium · Gradient',
    category: 'abstract',
    kind: 'gradient',
    tone: 'dark',
    suggestedAccent: 'cyan',
    value: 'radial-gradient(ellipse at 32% 28%, rgba(203, 213, 225, 0.22) 0%, transparent 48%), radial-gradient(ellipse at 74% 72%, rgba(94, 234, 212, 0.16) 0%, transparent 52%), linear-gradient(135deg, #090b10 0%, #181d27 48%, #0b0e14 100%)'
  },
  {
    id: 'matcha-stone',
    name: 'Matcha Stone',
    subtitle: 'Quiet slate · Gradient',
    category: 'night-zen',
    kind: 'gradient',
    tone: 'dark',
    suggestedAccent: 'emerald',
    value: 'radial-gradient(ellipse at 50% 22%, rgba(52, 211, 153, 0.14) 0%, transparent 58%), linear-gradient(180deg, #111614 0%, #171e1b 52%, #0a0d0c 100%)'
  },
  {
    id: 'nordic-frost',
    name: 'Nordic Frost',
    subtitle: 'Cool daylight · Gradient',
    category: 'daylight',
    kind: 'gradient',
    tone: 'light',
    suggestedAccent: 'cyan',
    value: 'radial-gradient(ellipse at 18% 18%, #ffffff 0%, transparent 52%), radial-gradient(ellipse at 85% 82%, rgba(125, 211, 252, 0.45) 0%, transparent 56%), linear-gradient(135deg, #f8fafc 0%, #e0f2fe 54%, #e2e8f0 100%)'
  },
  {
    id: 'warm-apricot',
    name: 'Warm Apricot Sky',
    subtitle: 'Soft morning · Gradient',
    category: 'daylight',
    kind: 'gradient',
    tone: 'light',
    suggestedAccent: 'amber',
    value: 'radial-gradient(ellipse at 22% 16%, #fffbeb 0%, transparent 54%), radial-gradient(ellipse at 80% 78%, rgba(251, 146, 60, 0.34) 0%, transparent 58%), linear-gradient(145deg, #fef3c7 0%, #ffedd5 50%, #fde68a 100%)'
  },

  // ── 7 Classic VaultOS Wallpapers (preserved for backward compatibility) ──
  {
    id: 'vault-default',
    name: 'Vault Deep (Default)',
    subtitle: 'Signature dark · Gradient',
    category: 'cosmic',
    kind: 'gradient',
    tone: 'dark',
    suggestedAccent: 'violet',
    value: 'linear-gradient(to top, #1a0033, #0d001a, #000000)'
  },
  {
    id: 'nebula-purple',
    name: 'Cosmic Nebula',
    subtitle: 'Deep violet · Gradient',
    category: 'cosmic',
    kind: 'gradient',
    tone: 'dark',
    suggestedAccent: 'violet',
    value: 'radial-gradient(ellipse at 50% 50%, #2e0854 0%, #15002b 60%, #070014 100%)'
  },
  {
    id: 'cyber-grid',
    name: 'Midnight Slate',
    subtitle: 'Clean obsidian · Gradient',
    category: 'night-zen',
    kind: 'gradient',
    tone: 'dark',
    suggestedAccent: 'cyan',
    value: 'linear-gradient(135deg, #070912 0%, #11162b 52%, #1b1334 100%)'
  },
  {
    id: 'abyss-dark',
    name: 'Pure Obsidian',
    subtitle: 'Minimal OLED · Solid',
    category: 'night-zen',
    kind: 'gradient',
    tone: 'dark',
    suggestedAccent: 'violet',
    value: 'linear-gradient(180deg, #050508 0%, #050508 100%)'
  },
  {
    id: 'synthwave',
    name: 'Synthwave Dusk',
    subtitle: 'Retro horizon · Gradient',
    category: 'abstract',
    kind: 'gradient',
    tone: 'dark',
    suggestedAccent: 'magenta',
    value: 'linear-gradient(180deg, #16062c 0%, #3a0ca3 45%, #7209b7 75%, #e11d74 100%)'
  },
  {
    id: 'deep-space',
    name: 'Starlight Void',
    subtitle: 'Void horizon · Gradient',
    category: 'cosmic',
    kind: 'gradient',
    tone: 'dark',
    suggestedAccent: 'violet',
    value: 'radial-gradient(circle at top right, #2e1058, #0a0314 65%, #030007 100%)'
  },
  {
    id: 'alabaster-mist',
    name: 'Alabaster Mist',
    subtitle: 'Daylight soft · Gradient',
    category: 'daylight',
    kind: 'gradient',
    tone: 'light',
    suggestedAccent: 'violet',
    value: 'radial-gradient(circle at 20% 20%, #ffffff 0%, #ede9fe 52%, #ddd6fe 100%)'
  }
];

export const AMBIENT_WALLPAPERS = [
  { id: 'none', name: 'Static Only', desc: 'Clean gradient or custom image with optional stars', preview: 'linear-gradient(135deg, #12121c 0%, #1b1530 100%)' },
  { id: 'aurora', name: 'Aurora Waves', desc: 'Slow northern-lights ribbons tinted to your accent', preview: 'linear-gradient(135deg, #0a1026 0%, #2d1b69 48%, #0f766e 100%)' },
  { id: 'rain', name: 'Rain on Glass', desc: 'Subtle nocturnal droplets & soft vertical streaks', preview: 'linear-gradient(180deg, #0b101d 0%, #172136 55%, #090d16 100%)' },
  { id: 'bokeh', name: 'Floating Bokeh', desc: 'Soft out-of-focus depth orbs drifting slowly', preview: 'radial-gradient(circle at 30% 35%, rgba(167,139,250,0.55), #0b0b14 68%)' },
  { id: 'cyber-horizon', name: 'Cyber Horizon', desc: 'Minimal perspective grid gliding toward dusk', preview: 'linear-gradient(180deg, #090814 0%, #1d1138 56%, #0c0d18 100%)' },
  { id: 'matrix', name: 'Obsidian Matrix', desc: 'Understated low-opacity vertical glyph rain', preview: 'linear-gradient(180deg, #050a08 0%, #092117 55%, #030705 100%)' }
];

export const DEFAULT_DOCK_PINNED_APPS = [
  'file-explorer',
  'browser',
  'music',
  'games',
  'ugs-hub',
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

function makeSvgFavicon(svgBody) {
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${svgBody}</svg>`)}`;
}

export const TAB_APPEARANCE_PRESETS = [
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
  { id: 'custom', name: 'Custom Tab Style', title: '', icon: '' }
];

export const DEFAULT_SETTINGS = {
  // Appearance
  theme: 'dark',
  accent: 'violet',
  customAccentHex: '#8b5cf6',
  wallpaper: 'live-liquid-obsidian',
  customWallpaperUrl: '',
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

  // Workspace & Focus
  tabAppearancePreset: 'none',
  tabAppearanceTitle: '',
  tabAppearanceIcon: '',
  quickSwitchEnabled: false,
  quickSwitchCombo: 'Shift+Escape',
  quickSwitchUrl: 'https://classroom.google.com',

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

export function isVideoWallpaperUrl(rawUrl) {
  const safe = sanitizeWallpaperUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.hash && parsed.hash.toLowerCase() === '#video') return true;
    return /\.(mp4|webm|ogv|mov|m4v)$/i.test(parsed.pathname);
  } catch {
    return false;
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
      out.dockPinnedApps = out.dockPinnedApps
        .filter((id) => typeof id === 'string' && id.trim().length > 0 && id !== 'bell' && id !== 'lounge')
        .slice(0, 16);
      if (out.dockPinnedApps.length === 0) out.dockPinnedApps = [...DEFAULT_DOCK_PINNED_APPS];
    }
    try {
      if (localStorage.getItem('vault_ugs_hub_pinned_v1') !== '1') {
        if (!out.dockPinnedApps.includes('ugs-hub')) {
          const gIdx = out.dockPinnedApps.indexOf('games');
          if (gIdx >= 0) out.dockPinnedApps.splice(gIdx + 1, 0, 'ugs-hub');
          else out.dockPinnedApps.push('ugs-hub');
        }
        if (Array.isArray(out.desktopApps) && !out.desktopApps.includes('ugs-hub')) {
          const dIdx = out.desktopApps.indexOf('games');
          if (dIdx >= 0) out.desktopApps.splice(dIdx + 1, 0, 'ugs-hub');
          else out.desktopApps.push('ugs-hub');
        }
        localStorage.setItem('vault_ugs_hub_pinned_v1', '1');
      }
    } catch {}
    if (!['full', 'floating', 'minimal'].includes(out.topBarStyle)) out.topBarStyle = 'full';
    if (!['compact', 'standard', 'comfortable'].includes(out.topBarDensity)) out.topBarDensity = 'standard';

    // Normalize desktop widgets array
    const validWidgetTypes = new Set([
      'clock', 'now-playing', 'friends', 'stats', 'pomodoro',
      'todo', 'mantra', 'countdown', 'exam-countdown', 'calendar', 'system'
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
    out.holdEscToExitFullscreen = out.holdEscToExitFullscreen !== false;
    if (!FONT_PRESETS.some((f) => f.id === out.fontFamily)) out.fontFamily = 'obsidian';
    if (!Array.isArray(out.startupApps)) out.startupApps = [];
    out.quickSwitchUrl = sanitizeHttpUrl(out.quickSwitchUrl, 'https://classroom.google.com');
    if (out.tabAppearanceIcon && !out.tabAppearanceIcon.startsWith('data:image/')) {
      out.tabAppearanceIcon = sanitizeWallpaperUrl(out.tabAppearanceIcon);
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
    else if (key === 'holdEscToExitFullscreen') nextValue = Boolean(value);
    else if (key === 'customAccentHex') nextValue = sanitizeHexColor(value, this._settings.customAccentHex);
    else if (key === 'quickSwitchUrl') nextValue = sanitizeHttpUrl(value, 'https://classroom.google.com');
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

  _applyTabAppearance() {
    const presetId = this._settings.tabAppearancePreset || 'none';
    const preset = TAB_APPEARANCE_PRESETS.find((p) => p.id === presetId) || TAB_APPEARANCE_PRESETS[0];

    let nextTitle = this._originalTitle || 'The Vault';
    let nextIcon = this._originalFavicon;

    if (presetId === 'custom') {
      if (this._settings.tabAppearanceTitle?.trim()) nextTitle = this._settings.tabAppearanceTitle.trim().slice(0, 80);
      if (this._settings.tabAppearanceIcon?.trim()) nextIcon = this._settings.tabAppearanceIcon.trim();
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
        const st = document.createElement('style');
        st.id = 'vault-fs-esc-styles';
        st.textContent = `
          .vault-fs-esc-pill {
            position: fixed;
            top: 44px;
            left: 50%;
            transform: translateX(-50%) translateY(-8px);
            z-index: 2147483600;
            display: flex;
            flex-direction: column;
            gap: 6px;
            min-width: 210px;
            padding: 9px 14px;
            border-radius: 12px;
            background: rgba(12, 12, 20, 0.92);
            border: 1px solid rgba(255, 255, 255, 0.16);
            color: #f8fafc;
            font-family: var(--vault-font-sans, system-ui, sans-serif);
            font-size: 12px;
            font-weight: 600;
            box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
            backdrop-filter: blur(16px);
            opacity: 0;
            pointer-events: none;
            transition: opacity 120ms ease, transform 120ms ease;
          }
          .vault-fs-esc-pill.visible {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
          }
          .vault-fs-esc-pill__track {
            height: 4px;
            border-radius: 999px;
            background: rgba(255, 255, 255, 0.16);
            overflow: hidden;
          }
          .vault-fs-esc-pill__fill {
            height: 100%;
            width: 0%;
            border-radius: 999px;
            background: var(--vault-accent-primary, #8b5cf6);
          }
        `;
        document.head.appendChild(st);
      }
      pillEl = document.createElement('div');
      pillEl.className = 'vault-fs-esc-pill';
      pillEl.innerHTML = `
        <span>Hold Esc to exit fullscreen</span>
        <div class="vault-fs-esc-pill__track"><div class="vault-fs-esc-pill__fill"></div></div>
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
    const url = sanitizeHttpUrl(this._settings.quickSwitchUrl, 'https://classroom.google.com');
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

      case 'holdEscToExitFullscreen':
        this._syncFullscreenKeyboardLock();
        break;

      case 'studyMode':
        doc.setAttribute('data-study-mode', value ? 'true' : 'false');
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

  getPersonalizationSnapshot() {
    const snap = {};
    for (const key of PRESET_SNAPSHOT_KEYS) {
      if (this._settings[key] !== undefined) {
        snap[key] = JSON.parse(JSON.stringify(this._settings[key]));
      }
    }
    return snap;
  }

  applyWorkspacePreset(presetOrId) {
    let snapshot = null;
    if (typeof presetOrId === 'string') {
      const builtIn = BUILT_IN_PRESETS.find((p) => p.id === presetOrId);
      const custom = (this._settings.workspacePresets || []).find((p) => p.id === presetOrId);
      snapshot = builtIn?.snapshot || custom?.snapshot || null;
    } else if (presetOrId && typeof presetOrId === 'object') {
      snapshot = presetOrId.snapshot || presetOrId;
    }
    if (!snapshot || typeof snapshot !== 'object') return false;

    const cleanPatch = {};
    for (const key of PRESET_SNAPSHOT_KEYS) {
      if (Object.prototype.hasOwnProperty.call(snapshot, key)) {
        cleanPatch[key] = JSON.parse(JSON.stringify(snapshot[key]));
      }
    }
    if (Object.keys(cleanPatch).length === 0) return false;
    this.setMultiple(cleanPatch);
    return true;
  }

  saveCustomPreset(name) {
    const cleanName = String(name || '').trim().slice(0, 36) || `My Setup ${(this._settings.workspacePresets?.length || 0) + 1}`;
    const preset = {
      id: `custom-${Date.now().toString(36)}`,
      name: cleanName,
      createdAt: Date.now(),
      snapshot: this.getPersonalizationSnapshot()
    };
    const next = [preset, ...(this._settings.workspacePresets || [])].slice(0, 12);
    this.set('workspacePresets', next);
    return preset;
  }

  deleteCustomPreset(id) {
    const next = (this._settings.workspacePresets || []).filter((p) => p.id !== id);
    this.set('workspacePresets', next);
  }

  exportShareCode() {
    const payload = {
      v: 1,
      s: this.getPersonalizationSnapshot()
    };
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return `VAULT-SETUP-1:${btoa(bin)}`;
  }

  importShareCode(rawCode) {
    try {
      const trimmed = String(rawCode || '').trim();
      if (!trimmed) return { ok: false, error: 'Paste a VAULT-SETUP-1 share code first.' };
      const encoded = trimmed.startsWith('VAULT-SETUP-1:')
        ? trimmed.slice('VAULT-SETUP-1:'.length).trim()
        : trimmed;
      const bin = atob(encoded);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const decoded = new TextDecoder().decode(bytes);
      const parsed = JSON.parse(decoded);
      const incoming = parsed?.s && typeof parsed.s === 'object' ? parsed.s : parsed;
      if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
        return { ok: false, error: 'Invalid setup code format.' };
      }
      const ok = this.applyWorkspacePreset(incoming);
      if (!ok) return { ok: false, error: 'No recognizable VaultOS setup fields found in that code.' };
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not decode that share code. Make sure you copied the entire string.' };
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
        .filter((w) => w && w.appId && w.appId !== 'about' && !w.incognito)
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
      localStorage.removeItem('vaultos_onboarding_cache_v2');
      localStorage.removeItem('vaultos_device_profiles_v1');
      localStorage.removeItem('vaultos_guest_tour_seen_v2_desktop');
      localStorage.removeItem('vaultos_guest_tour_seen_v2_mobile');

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
