/** Music artwork, EQ metadata/presets, radio stations, procedural beats, and starter collections. */

export const MUSIC_ARTWORK = {
  lofi: '/src/assets/images/music_cover_lofi_1796783625700.jpg',
  synthwave: '/src/assets/images/music_cover_synthwave_1796783626749.jpg',
  space: '/src/assets/images/music_cover_space_1796783628215.jpg',
  jazz: '/src/assets/images/music_cover_jazz_1796783626927.jpg'
};

export const EQ_BANDS_META = [
  { freq: 60, label: '60Hz', type: 'lowshelf' },
  { freq: 230, label: '230Hz', type: 'peaking' },
  { freq: 910, label: '910Hz', type: 'peaking' },
  { freq: 3600, label: '3.6kHz', type: 'peaking' },
  { freq: 14000, label: '14kHz', type: 'highshelf' }
];

export const EQ_PRESETS = {
  flat: { id: 'flat', label: 'Flat', gains: [0, 0, 0, 0, 0] },
  'bass-boost': { id: 'bass-boost', label: 'Bass Boost', gains: [6, 4, 0, 1, 2] },
  lofi: { id: 'lofi', label: 'Lofi Tape', gains: [3, 2, -2, -5, -8] },
  vocal: { id: 'vocal', label: 'Vocal', gains: [-2, 0, 4, 3, 1] },
  'late-night': { id: 'late-night', label: 'Late Night', gains: [3, 1, -1, -3, -4] }
};

export const RADIO_GENRES = [
  { id: 'all', label: 'All Channels' },
  { id: 'lofi', label: 'Lofi & Study' },
  { id: 'synthwave', label: 'Synthwave & Chillstep' },
  { id: 'ambient', label: 'Space & Focus' },
  { id: 'jazz', label: 'Late-Night Jazz' }
];

export const RADIO_STATIONS = [
  // Lofi Hip-Hop & Study Beats
  {
    id: 'radio-groove-salad',
    source: 'radio',
    genre: 'lofi',
    title: 'Groove Salad',
    artist: 'SomaFM · Ambient Downtempo',
    url: 'https://ice1.somafm.com/groovesalad-128-mp3',
    backupUrl: 'https://ice2.somafm.com/groovesalad-128-mp3',
    artwork: MUSIC_ARTWORK.lofi,
    accent: '#f59e0b',
    isLive: true,
    duration: 0
  },
  {
    id: 'radio-fluid',
    source: 'radio',
    genre: 'lofi',
    title: 'Fluid Beats',
    artist: 'SomaFM · Instrumental Hip-Hop & Liquid',
    url: 'https://ice1.somafm.com/fluid-128-mp3',
    backupUrl: 'https://ice2.somafm.com/fluid-128-mp3',
    artwork: MUSIC_ARTWORK.lofi,
    accent: '#a78bfa',
    isLive: true,
    duration: 0
  },
  {
    id: 'radio-lush',
    source: 'radio',
    genre: 'lofi',
    title: 'Lush Chill',
    artist: 'SomaFM · Mellow Vocal & Study',
    url: 'https://ice1.somafm.com/lush-128-mp3',
    backupUrl: 'https://ice2.somafm.com/lush-128-mp3',
    artwork: MUSIC_ARTWORK.lofi,
    accent: '#fb923c',
    isLive: true,
    duration: 0
  },
  // Synthwave, Retrowave & Chillstep
  {
    id: 'radio-nightride',
    source: 'radio',
    genre: 'synthwave',
    title: 'Nightride FM',
    artist: 'Nightride · Outrun & Synthwave',
    url: 'https://stream.nightride.fm/nightride.mp3',
    backupUrl: 'https://ice1.somafm.com/vaporwaves-128-mp3',
    artwork: MUSIC_ARTWORK.synthwave,
    accent: '#ec4899',
    isLive: true,
    duration: 0
  },
  {
    id: 'radio-chillsynth',
    source: 'radio',
    genre: 'synthwave',
    title: 'Chillsynth FM',
    artist: 'Nightride · Midnight Chillwave',
    url: 'https://stream.nightride.fm/chillsynth.mp3',
    backupUrl: 'https://ice2.somafm.com/vaporwaves-128-mp3',
    artwork: MUSIC_ARTWORK.synthwave,
    accent: '#38bdf8',
    isLive: true,
    duration: 0
  },
  {
    id: 'radio-vaporwaves',
    source: 'radio',
    genre: 'synthwave',
    title: 'Vaporwaves',
    artist: 'SomaFM · Dreamwave & Retrowave',
    url: 'https://ice1.somafm.com/vaporwaves-128-mp3',
    backupUrl: 'https://ice2.somafm.com/vaporwaves-128-mp3',
    artwork: MUSIC_ARTWORK.synthwave,
    accent: '#a855f7',
    isLive: true,
    duration: 0
  },
  // Deep Space Ambient, Drone & Classical Focus
  {
    id: 'radio-deepspace',
    source: 'radio',
    genre: 'ambient',
    title: 'Deep Space One',
    artist: 'SomaFM · Deep Ambient Cosmos',
    url: 'https://ice1.somafm.com/deepspaceone-128-mp3',
    backupUrl: 'https://ice2.somafm.com/deepspaceone-128-mp3',
    artwork: MUSIC_ARTWORK.space,
    accent: '#818cf8',
    isLive: true,
    duration: 0
  },
  {
    id: 'radio-dronezone',
    source: 'radio',
    genre: 'ambient',
    title: 'Drone Zone',
    artist: 'SomaFM · Atmospheric Minimal Textures',
    url: 'https://ice1.somafm.com/dronezone-128-mp3',
    backupUrl: 'https://ice2.somafm.com/dronezone-128-mp3',
    artwork: MUSIC_ARTWORK.space,
    accent: '#6366f1',
    isLive: true,
    duration: 0
  },
  {
    id: 'radio-spacestation',
    source: 'radio',
    genre: 'ambient',
    title: 'Space Station Soma',
    artist: 'SomaFM · Spaced-Out Electronica',
    url: 'https://ice1.somafm.com/spacestation-128-mp3',
    backupUrl: 'https://ice2.somafm.com/spacestation-128-mp3',
    artwork: MUSIC_ARTWORK.space,
    accent: '#c084fc',
    isLive: true,
    duration: 0
  },
  // Late-Night Jazz, Piano & Cafe Lounge
  {
    id: 'radio-sonicuniverse',
    source: 'radio',
    genre: 'jazz',
    title: 'Sonic Universe',
    artist: 'SomaFM · Nu-Jazz & Midnight Quartet',
    url: 'https://ice1.somafm.com/sonicuniverse-128-mp3',
    backupUrl: 'https://ice2.somafm.com/sonicuniverse-128-mp3',
    artwork: MUSIC_ARTWORK.jazz,
    accent: '#f59e0b',
    isLive: true,
    duration: 0
  },
  {
    id: 'radio-secretagent',
    source: 'radio',
    genre: 'jazz',
    title: 'Secret Agent Lounge',
    artist: 'SomaFM · Downtempo Cafe & Spy Jazz',
    url: 'https://ice1.somafm.com/secretagent-128-mp3',
    backupUrl: 'https://ice2.somafm.com/secretagent-128-mp3',
    artwork: MUSIC_ARTWORK.jazz,
    accent: '#d97706',
    isLive: true,
    duration: 0
  },
  {
    id: 'radio-defcon',
    source: 'radio',
    genre: 'jazz',
    title: 'DEF CON Focus',
    artist: 'SomaFM · Late-Night Coding Lounge',
    url: 'https://ice1.somafm.com/defcon-128-mp3',
    backupUrl: 'https://ice2.somafm.com/defcon-128-mp3',
    artwork: MUSIC_ARTWORK.jazz,
    accent: '#10b981',
    isLive: true,
    duration: 0
  }
];

export const PROCEDURAL_BEATS = [
  {
    id: 'beat-midnight-rhodes',
    source: 'beat',
    title: 'Midnight Rhodes',
    artist: 'Vault Studio · 74 BPM Dusty Lofi',
    bpm: 74,
    artwork: MUSIC_ARTWORK.lofi,
    accent: '#f59e0b',
    isLive: true,
    duration: 0,
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 164.81, 196.0, 246.94]  // Cmaj7
    ],
    bass: [87.31, 82.41, 73.42, 65.41],
    arp: false
  },
  {
    id: 'beat-tokyo-rain',
    source: 'beat',
    title: 'Tokyo Rain',
    artist: 'Vault Studio · 78 BPM Study Groove',
    bpm: 78,
    artwork: MUSIC_ARTWORK.lofi,
    accent: '#8b5cf6',
    isLive: true,
    duration: 0,
    chords: [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [146.83, 174.61, 220.0, 293.66], // Dm9
      [164.81, 207.65, 246.94, 329.63] // E7
    ],
    bass: [110.0, 87.31, 73.42, 82.41],
    arp: false
  },
  {
    id: 'beat-neon-drift',
    source: 'beat',
    title: 'Neon Drift',
    artist: 'Vault Studio · 96 BPM Chillsynth',
    bpm: 96,
    artwork: MUSIC_ARTWORK.synthwave,
    accent: '#ec4899',
    isLive: true,
    duration: 0,
    chords: [
      [130.81, 155.56, 196.0, 233.08], // Cm7
      [207.65, 261.63, 311.13, 392.0], // Abmaj7
      [174.61, 207.65, 261.63, 311.13], // Fm7
      [196.0, 233.08, 293.66, 349.23]  // Gm7
    ],
    bass: [65.41, 103.83, 87.31, 98.0],
    arp: true
  },
  {
    id: 'beat-velvet-espresso',
    source: 'beat',
    title: 'Velvet Espresso',
    artist: 'Vault Studio · 68 BPM Cafe Jazz-Hop',
    bpm: 68,
    artwork: MUSIC_ARTWORK.jazz,
    accent: '#d97706',
    isLive: true,
    duration: 0,
    chords: [
      [233.08, 293.66, 349.23, 440.0], // Bbmaj7
      [196.0, 233.08, 293.66, 349.23], // Gm7
      [130.81, 155.56, 196.0, 233.08], // Cm7
      [174.61, 220.0, 261.63, 311.13]  // F7
    ],
    bass: [116.54, 98.0, 65.41, 87.31],
    arp: false
  }
];

export const HOLIDAY_RADIO_STATIONS = [
  {
    id: 'radio-christmas-lounge',
    source: 'radio',
    genre: 'lofi',
    seasonal: 'december',
    title: 'Christmas Lounge',
    artist: 'SomaFM · Warm Holiday Chillout',
    url: 'https://ice1.somafm.com/christmas-128-mp3',
    backupUrl: 'https://ice2.somafm.com/christmas-128-mp3',
    artwork: MUSIC_ARTWORK.lofi,
    accent: '#f59e0b',
    isLive: true,
    duration: 0
  },
  {
    id: 'radio-jolly-soul',
    source: 'radio',
    genre: 'jazz',
    seasonal: 'december',
    title: 'Jolly Ol\' Soul',
    artist: 'SomaFM · Classic Warm Holiday Soul & Jazz',
    url: 'https://ice1.somafm.com/jollysoul-128-mp3',
    backupUrl: 'https://ice2.somafm.com/jollysoul-128-mp3',
    artwork: MUSIC_ARTWORK.jazz,
    accent: '#10b981',
    isLive: true,
    duration: 0
  }
];

export const HOLIDAY_PROCEDURAL_BEATS = [
  {
    id: 'beat-winter-hearth',
    source: 'beat',
    seasonal: 'december',
    title: 'Winter Hearth',
    artist: 'Vault Studio · 70 BPM Cozy Celesta & Rhodes Lofi',
    bpm: 70,
    artwork: MUSIC_ARTWORK.lofi,
    accent: '#f59e0b',
    isLive: true,
    duration: 0,
    chords: [
      [174.61, 220.0, 261.63, 329.63, 392.0],
      [146.83, 174.61, 220.0, 261.63, 329.63],
      [233.08, 293.66, 349.23, 440.0],
      [130.81, 164.81, 196.0, 233.08, 293.66]
    ],
    bass: [87.31, 73.42, 116.54, 65.41],
    arp: false,
    celesta: true
  },
  {
    id: 'beat-snowfall-nocturne',
    source: 'beat',
    seasonal: 'december',
    title: 'Snowfall Nocturne',
    artist: 'Vault Studio · 66 BPM Fireside Winter Jazz',
    bpm: 66,
    artwork: MUSIC_ARTWORK.jazz,
    accent: '#10b981',
    isLive: true,
    duration: 0,
    chords: [
      [196.0, 246.94, 293.66, 369.99],
      [164.81, 196.0, 246.94, 293.66],
      [130.81, 164.81, 196.0, 246.94],
      [146.83, 185.0, 220.0, 261.63]
    ],
    bass: [98.0, 82.41, 65.41, 73.42],
    arp: false,
    celesta: true
  }
];

export const STARTER_COLLECTIONS = [
  {
    id: 'starter-lofi',
    name: 'Lofi Study Desk',
    genre: 'Lofi',
    subtitle: 'Dusty Rhodes beats, SomaFM Groove Salad & Fluid liquid instrumentals.',
    artwork: MUSIC_ARTWORK.lofi,
    accent: '#f59e0b',
    items: [PROCEDURAL_BEATS[0], RADIO_STATIONS[0], RADIO_STATIONS[1], RADIO_STATIONS[2]]
  },
  {
    id: 'starter-hiphop',
    name: 'Instrumental Hip-Hop',
    genre: 'Hip-Hop',
    subtitle: 'Liquid beats, Tokyo Rain studio groove & mellow vocal study loops.',
    artwork: MUSIC_ARTWORK.lofi,
    accent: '#a78bfa',
    items: [RADIO_STATIONS[1], PROCEDURAL_BEATS[1], RADIO_STATIONS[2], PROCEDURAL_BEATS[0]]
  },
  {
    id: 'starter-synthwave',
    name: 'Synthwave Night Drive',
    genre: 'Synthwave',
    subtitle: 'Outrun neon highways with Nightride FM, Chillsynth & Neon Drift.',
    artwork: MUSIC_ARTWORK.synthwave,
    accent: '#ec4899',
    items: [RADIO_STATIONS[3], RADIO_STATIONS[4], PROCEDURAL_BEATS[2], RADIO_STATIONS[5]]
  },
  {
    id: 'starter-indie',
    name: 'Indie & Dreamwave',
    genre: 'Indie',
    subtitle: 'Lush vocal chill, vaporwave synths & hazy evening melodies.',
    artwork: MUSIC_ARTWORK.synthwave,
    accent: '#38bdf8',
    items: [RADIO_STATIONS[2], RADIO_STATIONS[5], RADIO_STATIONS[4], RADIO_STATIONS[0]]
  },
  {
    id: 'starter-study',
    name: 'Deep Space Focus',
    genre: 'Study',
    subtitle: 'Distraction-free cosmic drones & atmospheric ambient channels.',
    artwork: MUSIC_ARTWORK.space,
    accent: '#818cf8',
    items: [RADIO_STATIONS[6], RADIO_STATIONS[7], RADIO_STATIONS[8], PROCEDURAL_BEATS[0]]
  },
  {
    id: 'starter-chill',
    name: 'Midnight Jazz Lounge',
    genre: 'Chill',
    subtitle: 'Warm brass nu-jazz, velvet cafe grooves & late-night coding.',
    artwork: MUSIC_ARTWORK.jazz,
    accent: '#d97706',
    items: [RADIO_STATIONS[9], PROCEDURAL_BEATS[3], RADIO_STATIONS[10], RADIO_STATIONS[11]]
  }
];

/**
 * URL normalizer for SoundCloud tracks and playlists.
 */
