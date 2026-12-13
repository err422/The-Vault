import { VAULTOS_VERSION, VAULTOS_VERSION_LABEL } from '../Version.js';

export const CATALOG_METADATA_PART2 = {
  'ugs-hub': {
    id: 'ugs-hub',
    name: 'UGS Hub',
    section: 'builtin',
    category: 'Web Apps',
    tagline: 'Nearly 3,000 standalone HTML5 web applets from the UGS community archive.',
    description: 'Browse and open the UGS community single-file HTML5 archive directly inside VaultOS or pop any item out into a clean browser tab, complete with A–Z jump filtering, favorites, and recent history.',
    developer: 'UGS Community · VaultOS Integration',
    version: '1.0',
    size: '42 KB',
    rating: 4.9,
    ratingCount: 4120,
    accent: '#10b981',
    highlights: ['~2,956 standalone HTML5 applets streamed via jsDelivr', 'Readable cleaned titles, A–Z filter, search & favorites', 'Open inside VaultOS or pop out to a new tab in one click'],
    reviews: []
  },
  'file-explorer': {
    id: 'file-explorer',
    name: 'File Explorer',
    section: 'builtin',
    category: 'System',
    tagline: 'Manage your VaultFS folders, notes, exports, and pixel art.',
    description: 'Navigate your virtual filesystem, organize folders, preview saved files, and open documents directly in Notes.',
    developer: 'VaultOS Core',
    version: '2.5',
    size: '310 KB',
    rating: 4.6,
    ratingCount: 3890,
    accent: '#60a5fa',
    highlights: ['Full VirtualFS directory navigation', 'Create, rename, and delete files & folders', 'Seamless integration with Notes, Pixel Canvas & Quick Tasks'],
    reviews: [
      { author: 'tidy_folders', rating: 5, date: '5d ago', title: 'Where all my pixel art lives', body: 'Fast, clean, and does exactly what a file manager should.' }
    ]
  },
  terminal: {
    id: 'terminal',
    name: 'Terminal',
    section: 'builtin',
    category: 'Developer',
    tagline: 'Interactive shell for power users, file ops, and Vault easter eggs.',
    description: 'Run commands against VirtualFS, inspect system diagnostics, and flex your hacker aesthetic in an authentic monospace console.',
    developer: 'VaultOS Core',
    version: '2.5',
    size: '280 KB',
    rating: 4.9,
    ratingCount: 4410,
    accent: '#22c55e',
    highlights: ['Real VirtualFS command support (`ls`, `cd`, `cat`, `mkdir`)', 'Command history & crisp monospace typography', 'Hidden VaultOS system utilities'],
    reviews: [
      { author: 'root_wannabe', rating: 5, date: '3d ago', title: 'Makes me look busy in class', body: 'Typing `ls -la` with full confidence while actually planning my Minecraft base.' }
    ]
  },
  notes: {
    id: 'notes',
    name: 'Notes',
    section: 'builtin',
    category: 'Productivity',
    tagline: 'Live Markdown + LaTeX math study notes with templates, Docs copy & PDF export.',
    description: 'Capture lecture notes with live Markdown & LaTeX math rendering, one-click Cornell Notes / Lab Report / Essay Outline / Formula Sheet templates, 24-hour share codes, Light Paper reading mode, Google Docs rich copy, and print-ready PDF export.',
    developer: 'VaultOS Core',
    version: '3.0',
    size: '280 KB',
    rating: 4.9,
    ratingCount: 5420,
    accent: '#fbbf24',
    highlights: ['Live Write / Split / Preview Markdown editor with offline LaTeX math', 'Built-in Cornell Notes, Lab Report, Essay Outline & Formula Sheet templates', '24-hour note share codes, Copy for Google Docs, Print PDF & Paper Mode'],
    reviews: [
      { author: 'lecture_scribe', rating: 5, date: '1d ago', title: 'Cornell template + LaTeX preview is awesome', body: 'Finally takes math equations cleanly and prints like a real study guide.' }
    ]
  },
  calculator: {
    id: 'calculator',
    name: 'Calculator',
    section: 'builtin',
    category: 'Utilities',
    tagline: 'Clean desktop calculator for fast everyday arithmetic.',
    description: 'Quick keyboard-friendly arithmetic without opening a heavyweight math suite.',
    developer: 'VaultOS Core',
    version: '2.4',
    size: '110 KB',
    rating: 4.6,
    ratingCount: 2780,
    accent: '#94a3b8',
    highlights: ['Full keyboard input support', 'Compact floating window footprint', 'Zero clutter'],
    reviews: [
      { author: 'double_check_7plus8', rating: 5, date: '1w ago', title: 'Confirmed 7 + 8 is still 15', body: 'Never trust mental math under exam stress.' }
    ]
  },
  'vault-math': {
    id: 'vault-math',
    name: 'VaultMath',
    section: 'builtin',
    category: 'Education',
    tagline: 'Interactive math toolkit, solver, and study companion.',
    description: 'Solve expressions, explore math tools, and speed through STEM problem sets inside VaultOS.',
    developer: 'VaultOS Core',
    version: '2.5',
    size: '390 KB',
    rating: 4.8,
    ratingCount: 5620,
    accent: '#818cf8',
    highlights: ['Built-in STEM & algebra utilities', 'Designed for fast side-by-side homework sessions', 'Works offline'],
    reviews: [
      { author: 'algebra_escape_artist', rating: 5, date: '3d ago', title: 'Actual lifesaver', body: 'Saved me from staring at a quadratic equation for 40 minutes.' }
    ]
  },
  'system-monitor': {
    id: 'system-monitor',
    name: 'System Monitor',
    section: 'builtin',
    category: 'System',
    tagline: 'Live window processes, memory stats, and performance telemetry.',
    description: 'Keep tabs on running VaultOS applications, inspect active windows, and terminate misbehaving tasks.',
    developer: 'VaultOS Core',
    version: '2.5',
    size: '215 KB',
    rating: 4.7,
    ratingCount: 2340,
    accent: '#10b981',
    highlights: ['Live process list of running windows', 'Performance & hardware readout', 'One-click task termination'],
    reviews: [
      { author: 'ram_detective', rating: 5, date: '5d ago', title: 'Caught my 14 tabs red-handed', body: 'Now I have scientific proof of why my Chromebook sounds like a Boeing 737.' }
    ]
  },
  profile: {
    id: 'profile',
    name: 'Profile',
    section: 'builtin',
    category: 'Social',
    tagline: 'Manage your Vault account, avatar, bio, and cloud sync status.',
    description: 'Customize your public VaultOS identity, inspect friends, and verify cloud preference syncing across devices.',
    developer: 'VaultOS Core',
    version: '2.5',
    size: '330 KB',
    rating: 4.7,
    ratingCount: 3180,
    accent: '#c084fc',
    highlights: ['Cloud account management & avatar customization', 'Friends list & presence indicators', 'Synced preferences overview'],
    reviews: [
      { author: 'cloud_nomad', rating: 5, date: '4d ago', title: 'Syncs my setup everywhere', body: 'Logged in on a different laptop and all my installed apps came right back.' }
    ]
  },
  about: {
    id: 'about',
    name: 'About VaultOS',
    section: 'builtin',
    category: 'System',
    tagline: 'System release notes, version history, and OS credits.',
    description: `Read what is new in ${VAULTOS_VERSION_LABEL}, explore changelog highlights, and inspect your desktop build details.`,
    developer: 'VaultOS Core',
    version: VAULTOS_VERSION,
    size: '160 KB',
    rating: 4.8,
    ratingCount: 1940,
    accent: '#a78bfa',
    highlights: [`Full ${VAULTOS_VERSION_LABEL} changelog`, 'Build & environment summary', 'Quick release highlights'],
    reviews: [
      { author: 'changelog_reader', rating: 5, date: '1w ago', title: 'The 2AM dev energy is unmatched', body: 'Actually fun to read release notes for once.' }
    ]
  },
  settings: {
    id: 'settings',
    name: 'Settings',
    section: 'builtin',
    category: 'System',
    tagline: 'GPU wallpapers, themes, dock physics, sound, and privacy.',
    description: 'Configure every detail of VaultOS — from real-time WebGL wallpapers and accent palettes to dock magnification, sound effects, and cloud sync.',
    developer: 'VaultOS Core',
    version: '2.5',
    size: '620 KB',
    rating: 4.9,
    ratingCount: 7850,
    accent: '#64748b',
    highlights: ['Real-time WebGL GPU live wallpapers & living photos', 'Dock, desktop icon sizing, and theme accents', 'System Essential — protected from accidental uninstall'],
    reviews: [
      { author: 'wallpaper_addict', rating: 5, date: '2d ago', title: 'Liquid Obsidian shader is unreal', body: 'Spent 20 minutes just previewing GPU wallpapers in full-screen peek.' }
    ]
  },
  'app-store': {
    id: 'app-store',
    name: 'Vault App Store',
    section: 'builtin',
    category: 'System',
    tagline: 'Editorial storefront for Vault Originals, Web Apps, Activity Hub & Custom Apps.',
    description: 'Discover native mini-apps, standalone web apps, installable Activity Hub items, and build your own custom URL apps.',
    developer: 'VaultOS Core',
    version: '3.0',
    size: '480 KB',
    rating: 5.0,
    ratingCount: 8910,
    accent: '#3b82f6',
    highlights: ['Editorial Today showcase & curated collections', 'Installable mini-apps, web apps, and Activity Hub items', 'Built-in Custom Web App Builder'],
    reviews: [
      { author: 'glow_up_witness', rating: 5, date: 'Just now', title: 'Finally looks like a real App Store', body: 'Remember what this used to look like? We do not speak of those dark times anymore.' }
    ]
  },
  music: {
    id: 'music',
    name: 'Vault Music',
    section: 'builtin',
    category: 'Entertainment',
    tagline: 'Obsidian audio studio for YouTube, SoundCloud, Live Radio, Local FLAC/MP3 & Focus Beats.',
    description: 'Listen across YouTube (including normalized YouTube Music links), SoundCloud tracks, 12 resilient HTTPS live radio stations with automatic backup failover, persistent IndexedDB local audio uploads, and offline procedural lofi beats — complete with a 5-band native EQ, independent 4-layer ambient soundscape channel, live spectrum visualizer, Sleep Timer, and Zen Mode.',
    developer: 'VaultOS Core',
    version: '3.0',
    size: '520 KB',
    rating: 4.9,
    ratingCount: 11420,
    accent: '#f43f5e',
    featuredImage: '/src/assets/images/music_cover_lofi_1796783625700.jpg',
    highlights: [
      'YouTube & SoundCloud link hub plus 12 resilient Live Radio channels with backup relay failover',
      'Persistent IndexedDB local MP3/WAV/OGG/FLAC library & custom cross-source playlists',
      '5-Band Web Audio EQ, independent Rain/Vinyl/Fireplace/Brown ambient channel, Zen Mode & Sleep Timer'
    ],
    reviews: [
      { author: 'lofi_desk_ceo', rating: 5, date: '1d ago', title: 'Replaced 4 open browser tabs', body: 'Having my YouTube links, SomaFM radio, and local MP3s in one obsidian studio that syncs with the top bar is unreal.' },
      { author: 'late_night_coder', rating: 5, date: '3d ago', title: 'The Lofi Tape EQ + Rain channel hits different', body: 'Midnight Rhodes procedural beats even work completely offline when the school Wi-Fi gives up.' }
    ]
  }
};


export const STAFF_PICK_GAME_TITLES = [
  'Buckshot Roulette',
  'UltraKill',
  'Minecraft',
  'Run 3',
  'Kour.io',
  'Diablo 1'
];

export function _slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'app';
}

export function _isLikelyLocalOrDirectGameUrl(url) {
  const s = String(url || '').trim();
  if (!s) return true;
  if (!/^https?:\/\//i.test(s)) return true; // relative path like Games/...
  try {
    const u = new URL(s);
    if (u.origin === window.location.origin) return true;
    if (/thewebvault|the-game-vault|github\.io|itch\.io|crazygames/i.test(u.hostname)) return false;
  } catch { /* ignore */ }
  return true;
}

