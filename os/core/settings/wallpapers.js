/** VaultOS themes and wallpaper catalog presets. */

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
    name: 'Warm Paper',
    shortLabel: 'Paper',
    desc: 'Soft off-white paper, warm charcoal ink & muted violet',
    description: 'Soft off-white paper, warm charcoal ink & muted violet',
    previewBg: 'linear-gradient(135deg, #fffefb 0%, #ede8df 100%)'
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

