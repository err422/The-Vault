/**
 * ============================================================================
 *  MusicEngine.js — Global Unified Audio Engine for Vault Music & VaultOS
 * ============================================================================
 *  Single source of truth for OS-wide playback across:
 *   1. SoundCloud Widget API (tracks & playlists with live metadata sync)
 *   2. Resilient HTTPS Live Radio (12 curated stations, backup relay failover,
 *      7-second connection watchdog, live status & Retry/Next recovery)
 *   3. Persistent Local Audio Uploads (IndexedDB MP3/WAV/OGG/FLAC)
 *   4. Upgraded 4-Mood Procedural Lofi Beat Studio (Web Audio synth groove)
 *
 *  STRICT REAL-AUDIO & POLICY-SAFE PIPELINE:
 *   - 5-Band Biquad EQ, smooth track fades, and real 1024-pt Web Audio FFT
 *     apply natively to Local Uploads, Focus Beats, and CORS-enabled Radio.
 *   - For cross-origin SoundCloud embeds or no-CORS radio relays, optional
 *     echo-free Tab Audio Capture (with Microphone room-audio fallback) feeds
 *     an isolated AnalyserNode (never routed to destination) for true beat FFT.
 *   - Zero fake sine-wave visualizer animations — visuals strictly reflect
 *     real live audio energy and spectral-flux beat transients.
 * ============================================================================
 */

import store from './Store.js';
import settingsManager from './SettingsManager.js';
import musicLibraryDB from './MusicLibraryDB.js';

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
export function parseExternalMusicUrl(rawInput, customTitle = '') {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return { error: 'Paste a SoundCloud track or playlist link first.' };
  }

  let parsed;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    parsed = new URL(withProto);
  } catch {
    return { error: 'That does not look like a valid web link.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { error: 'Only HTTP and HTTPS links are supported.' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const path = parsed.pathname || '/';

  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtu.be'
  ) {
    return {
      error: 'YouTube playback has been disabled for now. Paste a SoundCloud link, tune Live Radio, or upload MP3/FLAC/WAV files instead.'
    };
  }

  if (host === 'soundcloud.com' || host === 'm.soundcloud.com') {
    const segments = path.split('/').filter(Boolean);
    const blockedFirst = new Set(['discover', 'stream', 'search', 'you', 'upload', 'stations', 'charts', 'pro']);
    if (segments.length < 2 || blockedFirst.has(segments[0].toLowerCase())) {
      return {
        error: 'Paste a direct SoundCloud track or playlist link (for example: soundcloud.com/artist/track-name).'
      };
    }

    const cleanScUrl = `https://soundcloud.com/${segments.join('/')}`;
    const rawArtist = decodeURIComponent(segments[0]).replace(/[-_]+/g, ' ');
    const rawTrackSlug = decodeURIComponent(segments[segments[1] === 'sets' ? 2 : 1] || segments[1]).replace(/[-_]+/g, ' ');
    const titleCase = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase()).trim();

    const id = `sc-${segments.join('-').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)}`;
    return {
      track: {
        id,
        source: 'soundcloud',
        title: (customTitle.trim() || titleCase(rawTrackSlug) || 'SoundCloud Track').slice(0, 110),
        artist: `${titleCase(rawArtist) || 'SoundCloud'} · SoundCloud`,
        url: cleanScUrl,
        videoId: '',
        playlistId: '',
        artwork: MUSIC_ARTWORK.synthwave,
        accent: '#f97316',
        duration: 0,
        isLive: false,
        createdAt: Date.now()
      }
    };
  }

  return {
    error: 'Supported links: SoundCloud tracks and playlists (soundcloud.com/artist/track).'
  };
}

/**
 * Validates a custom live radio stream URL (HTTPS/HTTP Icecast/MP3/AAC/OGG).
 */
export function parseCustomRadioUrl(rawInput, stationName = '') {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return { error: 'Enter a direct HTTPS audio stream URL.' };
  let parsed;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    parsed = new URL(withProto);
  } catch {
    return { error: 'Enter a valid stream URL (for example: https://ice1.somafm.com/groovesalad-128-mp3).' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { error: 'Only HTTP and HTTPS audio streams are allowed.' };
  }
  const title = (stationName.trim() || parsed.hostname.replace(/^www\./, '')).slice(0, 80);
  const id = `radio-custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    track: {
      id,
      source: 'radio',
      genre: 'lofi',
      title,
      artist: 'Custom Radio Stream',
      url: parsed.href,
      backupUrl: '',
      artwork: MUSIC_ARTWORK.space,
      accent: '#38bdf8',
      duration: 0,
      isLive: true,
      createdAt: Date.now()
    }
  };
}

function _loadScriptOnce(id, src) {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(id);
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.id = id;
    script.src = src;
    script.async = true;
    script.onload = () => {
      script.dataset.loaded = 'true';
      resolve();
    };
    script.onerror = () => reject(new Error(`Could not load external API: ${src}`));
    document.head.appendChild(script);
  });
}

class MusicEngine {
  constructor() {
    this._initialized = false;
    this._listeners = new Set();

    // Playback State
    this._queue = [...STARTER_COLLECTIONS[0].items];
    this._queueIndex = 0;
    this._currentTrack = this._queue[0];
    this._isPlaying = false;
    this._wantPlaying = false;
    this._isBuffering = false;
    this._needsResume = false;
    this._currentTime = 0;
    this._duration = 0;
    this._volume = 82;
    this._muted = false;
    this._shuffle = false;
    this._repeat = 'off'; // 'off' | 'all' | 'one'

    // Radio health & resilience state
    this._radioStatus = 'idle'; // 'idle' | 'connecting' | 'live' | 'backup' | 'offline'
    this._statusMessage = '';
    this._radioWatchdog = 0;
    this._radioUsingBackup = false;
    this._radioUsingNoCors = false;
    this._radioLoadToken = 0;

    // Video & Embed Dock state
    this._showVideo = false;
    this._embedDockRect = null; // When Vault Music window is visible & provides a slot
    this._embedAppVisible = false;
    this._embedMiniHiddenByUser = false;

    // Sleep Timer
    this._sleepMode = 'off'; // 'off' | '15' | '30' | '60' | 'end'
    this._sleepRemainingSec = 0;
    this._sleepTickTimer = 0;

    // Local Library Cache (IndexedDB)
    this._localTracks = [];

    // Web Audio (Native pipeline ONLY — never intercepts YouTube/SoundCloud)
    this._ctx = null;
    this._eqFilters = [];
    this._nativeGain = null;
    this._analyser = null;
    this._audioCors = null;
    this._audioDirect = null;
    this._audioCorsSource = null;
    this._activeNativeAudio = null;

    // Procedural Lofi Beat Sequencer
    this._beatTimer = 0;
    this._beatStep = 0;
    this._beatBus = null;

    // Independent 4-Layer Ambient Soundscape Channel
    this._ambientEnabled = false;
    this._ambientLevels = { rain: 42, vinyl: 28, fireplace: 0, brown: 0 };
    this._ambientMaster = null;
    this._ambientLayerGains = {};
    this._ambientNodes = [];
    this._ambientCrackleTimer = 0;

    // Isolated Persistent Embed Host (SoundCloud)
    this._embedHostEl = null;
    this._scIframeEl = null;
    this._scWidget = null;
    this._scReady = false;
    this._scApiPromise = null;
    this._embedPollTimer = 0;

    // EQ state
    this._eqPreset = 'flat';
    this._eqBands = [0, 0, 0, 0, 0];

    // Optional Echo-Free Real Audio Capture (Tab Audio + Microphone room-audio fallback)
    this._captureStream = null;
    this._captureSource = null;
    this._captureAnalyser = null;
    this._audioCaptureMode = 'none'; // 'none' | 'tab' | 'mic'
    this._audioCaptureError = '';

    // Real 1024-pt FFT buffers, spectral-flux beat detector & quiet-to-loud peak envelope
    this._rawFreq512 = new Uint8Array(512);
    this._vizFreqBuf = new Uint8Array(256);
    this._vizWaveBuf = new Uint8Array(256);
    this._smoothBass = 0;
    this._smoothMid = 0;
    this._smoothTreble = 0;
    this._smoothOverall = 0;
    this._prevBass = 0;
    this._prevKick = 0;
    this._bassAvg = 0.06;
    this._fluxAvg = 0.025;
    this._peakEnv = 0.34;
    this._beatPulse = 0;
    this._lastBeatAt = 0;
    this._lastReactivityAt = -1;
    this._lastReactivityFrame = null;
  }

  init() {
    if (this._initialized) return;
    this._initialized = true;

    this._hydrateFromSettings();
    this.refreshLocalLibrary();

    store.on('settings:changed', ({ key }) => {
      if (
        key === null ||
        key === 'musicVolume' ||
        key === 'musicEqPreset' ||
        key === 'musicEqBands' ||
        key === 'musicAmbientLevels' ||
        key === 'musicAmbientEnabled'
      ) {
        this._hydrateFromSettings();
        this._emitState();
      } else if (key === 'musicSavedLinks' || key === 'musicPlaylists' || key === 'musicFavorites') {
        store.emit('music:libraryChanged');
        this._emitState();
      }
    });

    // Cross-context browser & mobile suspension detection
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this._wantPlaying) {
        if (this._ctx && this._ctx.state === 'suspended') {
          this._ctx.resume().catch(() => {
            this._needsResume = true;
            this._emitState();
          });
        }
        // Check if mobile OS paused the HTML audio element while backgrounded
        if (this._activeNativeAudio && this._activeNativeAudio.paused && !this._isBuffering) {
          this._isPlaying = false;
          this._needsResume = true;
          this._emitState();
        }
      }
    });

    this._embedPollTimer = window.setInterval(() => this._pollActiveProgress(), 500);
    window.addEventListener('resize', () => this._layoutEmbedHost(), { passive: true });
  }

  _hydrateFromSettings() {
    const vol = Number(settingsManager.get('musicVolume'));
    if (Number.isFinite(vol)) this._volume = Math.max(0, Math.min(100, vol));

    const preset = settingsManager.get('musicEqPreset');
    if (preset) this._eqPreset = preset;

    const bands = settingsManager.get('musicEqBands');
    if (Array.isArray(bands) && bands.length === 5) {
      this._eqBands = bands.map((v) => Math.max(-12, Math.min(12, Number(v) || 0)));
    }

    const levels = settingsManager.get('musicAmbientLevels');
    if (levels && typeof levels === 'object') {
      this._ambientLevels = {
        rain: Number(levels.rain) || 0,
        vinyl: Number(levels.vinyl) || 0,
        fireplace: Number(levels.fireplace) || 0,
        brown: Number(levels.brown) || 0
      };
    }

    this._applyEqGains();
    this._applyMasterVolume();
    this._syncAmbientLayerGains();
  }

  // ── Public Subscriptions & Snapshot ───────────────────────────────────

  subscribe(listener) {
    this.init();
    this._listeners.add(listener);
    try { listener(this.getState()); } catch {}
    return () => this._listeners.delete(listener);
  }

  _emitState() {
    const snap = this.getState();
    for (const fn of this._listeners) {
      try { fn(snap); } catch {}
    }
    store.emit('music:stateChanged', snap);
  }

  _emitTime() {
    store.emit('music:timeUpdate', {
      currentTime: this._currentTime,
      duration: this._duration,
      sleepRemainingSec: this._sleepRemainingSec
    });
  }

  getState() {
    const track = (this._currentTrack && this._currentTrack.source !== 'youtube')
      ? this._currentTrack
      : RADIO_STATIONS[0];
    const eqApplies = track.source === 'local' || track.source === 'beat' || (track.source === 'radio' && !this._radioUsingNoCors);
    const audioSignalMode = this._getAudioSignalMode();
    const savedLinks = (settingsManager.get('musicSavedLinks') || []).filter((t) => t && t.source !== 'youtube');
    const playlists = (settingsManager.get('musicPlaylists') || []).map((p) => ({
      ...p,
      items: (p.items || []).filter((t) => t && t.source !== 'youtube')
    }));
    const captureActive = this._audioCaptureMode !== 'none';
    return {
      currentTrack: track,
      queue: this._queue.filter((t) => t && t.source !== 'youtube'),
      queueIndex: this._queueIndex,
      isPlaying: this._isPlaying,
      isBuffering: this._isBuffering,
      needsResume: this._needsResume,
      currentTime: this._currentTime,
      duration: this._duration,
      volume: this._volume,
      muted: this._muted,
      shuffle: this._shuffle,
      repeat: this._repeat,
      radioStatus: this._radioStatus,
      statusMessage: this._statusMessage,
      showVideo: false,
      sleepMode: this._sleepMode,
      sleepRemainingSec: this._sleepRemainingSec,
      eqPreset: this._eqPreset,
      eqBands: this._eqBands.slice(),
      eqApplies,
      fftAvailable: audioSignalMode === 'native-fft' || audioSignalMode === 'tab-fft' || audioSignalMode === 'mic-fft',
      needsAudioSync: audioSignalMode === 'needs-capture',
      audioSignalMode,
      audioCaptureMode: this._audioCaptureMode,
      tabCaptureActive: captureActive,
      tabCaptureSupported: this.isTabCaptureSupported(),
      micCaptureSupported: this.isMicCaptureSupported(),
      tabCaptureError: this._audioCaptureError,
      ambientEnabled: this._ambientEnabled,
      ambientLevels: { ...this._ambientLevels },
      localTracks: this._localTracks.slice(),
      savedLinks,
      playlists,
      favorites: settingsManager.get('musicFavorites') || []
    };
  }

  // ── Web Audio Pipeline (Strictly for Local, Beats & CORS Radio) ───────

  _ensureAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this._ctx) {
      try {
        this._ctx = new AudioCtx();
      } catch {
        return null;
      }

      // Build 5-band EQ -> Smooth Fade/Volume Gain -> 1024-pt FFT Analyser -> Destination
      this._eqFilters = EQ_BANDS_META.map((meta, idx) => {
        const filter = this._ctx.createBiquadFilter();
        filter.type = meta.type;
        filter.frequency.value = meta.freq;
        if (meta.type === 'peaking') filter.Q.value = 1.1;
        filter.gain.value = this._eqBands[idx] || 0;
        return filter;
      });

      this._nativeGain = this._ctx.createGain();
      this._nativeGain.gain.value = this._getEffectiveGain();

      this._analyser = this._ctx.createAnalyser();
      this._analyser.fftSize = 1024;
      this._analyser.smoothingTimeConstant = 0.54;
      this._analyser.minDecibels = -88;
      this._analyser.maxDecibels = -16;

      for (let i = 0; i < this._eqFilters.length - 1; i++) {
        this._eqFilters[i].connect(this._eqFilters[i + 1]);
      }
      this._eqFilters[this._eqFilters.length - 1].connect(this._nativeGain);
      this._nativeGain.connect(this._analyser);
      this._analyser.connect(this._ctx.destination);
    }

    if (this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }
    return this._ctx;
  }

  _getEffectiveGain() {
    if (this._muted) return 0.0001;
    return Math.max(0.0001, Math.min(1, this._volume / 100));
  }

  _applyMasterVolume() {
    const eff = this._muted ? 0 : this._volume;
    if (this._nativeGain && this._ctx) {
      try {
        this._nativeGain.gain.setTargetAtTime(this._getEffectiveGain(), this._ctx.currentTime, 0.05);
      } catch {}
    }
    if (this._audioDirect) {
      this._audioDirect.volume = Math.max(0, Math.min(1, eff / 100));
    }
    if (this._scWidget && this._scReady) {
      try {
        this._scWidget.setVolume(eff);
      } catch {}
    }
  }

  _applyEqGains() {
    if (!this._eqFilters.length || !this._ctx) return;
    const now = this._ctx.currentTime;
    this._eqFilters.forEach((f, idx) => {
      try {
        f.gain.setTargetAtTime(this._eqBands[idx] || 0, now, 0.04);
      } catch {}
    });
  }

  _ensureNativeAudioElements() {
    if (!this._audioCors) {
      const a = new Audio();
      a.crossOrigin = 'anonymous';
      a.preload = 'auto';
      this._bindNativeAudioEvents(a, true);
      this._audioCors = a;
    }
    if (!this._audioDirect) {
      const b = new Audio();
      b.preload = 'auto';
      b.volume = this._muted ? 0 : this._volume / 100;
      this._bindNativeAudioEvents(b, false);
      this._audioDirect = b;
    }

    const ctx = this._ensureAudioContext();
    if (ctx && !this._audioCorsSource && this._audioCors) {
      try {
        this._audioCorsSource = ctx.createMediaElementSource(this._audioCors);
        this._audioCorsSource.connect(this._eqFilters[0]);
      } catch (err) {
        console.warn('[MusicEngine] MediaElementSource unavailable:', err);
      }
    }
  }

  _bindNativeAudioEvents(audioEl, isCors) {
    audioEl.addEventListener('playing', () => {
      if (this._activeNativeAudio !== audioEl) return;
      this._clearRadioWatchdog();
      this._isBuffering = false;
      this._isPlaying = true;
      this._needsResume = false;
      if (this._currentTrack?.source === 'radio') {
        this._radioStatus = this._radioUsingBackup ? 'backup' : 'live';
        this._statusMessage = this._radioUsingBackup ? 'Connected via backup relay' : '';
      } else {
        this._statusMessage = '';
      }
      this._emitState();
    });

    audioEl.addEventListener('waiting', () => {
      if (this._activeNativeAudio !== audioEl || !this._wantPlaying) return;
      this._isBuffering = true;
      this._emitState();
    });

    audioEl.addEventListener('timeupdate', () => {
      if (this._activeNativeAudio !== audioEl) return;
      if (this._currentTrack?.isLive) {
        this._currentTime = Math.floor(audioEl.currentTime || 0);
        this._duration = 0;
      } else {
        this._currentTime = audioEl.currentTime || 0;
        if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
          this._duration = audioEl.duration;
        }
      }
      this._emitTime();
    });

    audioEl.addEventListener('ended', () => {
      if (this._activeNativeAudio !== audioEl) return;
      if (this._currentTrack?.source === 'local') {
        this._handleTrackEnded();
      }
    });

    audioEl.addEventListener('error', () => {
      if (this._activeNativeAudio !== audioEl) return;
      if (this._currentTrack?.source === 'radio') {
        this._handleRadioFailure(isCors ? 'cors-error' : 'direct-error');
      } else {
        this._isBuffering = false;
        this._isPlaying = false;
        this._statusMessage = 'Could not decode this local audio file.';
        this._emitState();
      }
    });
  }

  // ── Optional Echo-Free Real Audio Capture (Tab Audio + Mic Fallback) ──

  isTabCaptureSupported() {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) return false;
    const isCoarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)')?.matches;
    if (isCoarse && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '')) return false;
    return true;
  }

  isMicCaptureSupported() {
    return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
  }

  _getAudioSignalMode() {
    if (this._audioCaptureMode === 'tab' && this._captureAnalyser) return 'tab-fft';
    if (this._audioCaptureMode === 'mic' && this._captureAnalyser) return 'mic-fft';
    const track = this._currentTrack;
    const isNativeActive = Boolean(
      this._isPlaying &&
      track &&
      (track.source === 'local' || track.source === 'beat' || (track.source === 'radio' && !this._radioUsingNoCors)) &&
      this._analyser
    );
    if (isNativeActive) return 'native-fft';
    if (this._isPlaying) return 'needs-capture';
    return 'idle';
  }

  _attachCaptureStream(audioTracks, mode) {
    const ctx = this._ensureAudioContext();
    if (!ctx) {
      try { audioTracks.forEach((t) => t.stop()); } catch {}
      this._audioCaptureError = 'Web Audio API is unavailable in this browser.';
      this._emitState();
      return { ok: false, error: this._audioCaptureError };
    }

    this.stopTabAudioCapture({ silent: true });

    const audioOnlyStream = new MediaStream(audioTracks);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.54;
    analyser.minDecibels = -88;
    analyser.maxDecibels = -16;

    // Connect ONLY to analyser (NEVER to ctx.destination) so there is zero audio echo/doubling
    const source = ctx.createMediaStreamSource(audioOnlyStream);
    source.connect(analyser);

    this._captureStream = audioOnlyStream;
    this._captureSource = source;
    this._captureAnalyser = analyser;
    this._audioCaptureMode = mode;
    this._audioCaptureError = '';

    audioTracks[0].addEventListener('ended', () => {
      this.stopTabAudioCapture();
    }, { once: true });

    this._emitState();
    return { ok: true, mode };
  }

  async startTabAudioCapture({ allowMicFallback = false } = {}) {
    this.init();
    this._audioCaptureError = '';
    if (!this.isTabCaptureSupported()) {
      if (allowMicFallback && this.isMicCaptureSupported()) {
        return this.startMicAudioCapture();
      }
      this._audioCaptureError = 'Tab Audio Capture is only supported on desktop Chromium browsers. Try Mic Beat Sync instead.';
      this._emitState();
      return { ok: false, error: this._audioCaptureError };
    }

    if (this._audioCaptureMode === 'tab') {
      return { ok: true, mode: 'tab' };
    }

    let rawStream = null;
    try {
      rawStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        },
        preferCurrentTab: true,
        selfBrowserSurface: 'include',
        systemAudio: 'include'
      });
    } catch (firstErr) {
      if (firstErr?.name === 'NotAllowedError' || firstErr?.name === 'AbortError') {
        if (allowMicFallback && this.isMicCaptureSupported() && /permissions policy|disallowed/i.test(String(firstErr?.message || ''))) {
          return this.startMicAudioCapture();
        }
        this._audioCaptureError = 'Tab audio capture was cancelled.';
        this._emitState();
        return { ok: false, error: this._audioCaptureError };
      }
      try {
        rawStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      } catch (err) {
        if (allowMicFallback && this.isMicCaptureSupported() && err?.name !== 'AbortError') {
          return this.startMicAudioCapture();
        }
        this._audioCaptureError = err?.name === 'NotAllowedError'
          ? 'Tab audio capture was cancelled.'
          : 'Tab Audio Capture is blocked in this browser/frame — try Mic Beat Sync instead.';
        this._emitState();
        return { ok: false, error: this._audioCaptureError };
      }
    }

    // Immediately release the unused video track — we only inspect audio frequencies
    try {
      rawStream.getVideoTracks().forEach((vt) => vt.stop());
    } catch {}

    const audioTracks = rawStream.getAudioTracks();
    if (!audioTracks.length) {
      try { rawStream.getTracks().forEach((t) => t.stop()); } catch {}
      this._audioCaptureError = 'No audio track was shared. Re-click Tab Audio and enable "Also share tab audio", or use Mic Beat Sync.';
      this._emitState();
      return { ok: false, error: this._audioCaptureError };
    }

    return this._attachCaptureStream(audioTracks, 'tab');
  }

  async startMicAudioCapture() {
    this.init();
    this._audioCaptureError = '';
    if (!this.isMicCaptureSupported()) {
      this._audioCaptureError = 'Microphone capture is unavailable in this browser.';
      this._emitState();
      return { ok: false, error: this._audioCaptureError };
    }
    if (this._audioCaptureMode === 'mic') {
      return { ok: true, mode: 'mic' };
    }

    let micStream = null;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        },
        video: false
      });
    } catch (err) {
      this._audioCaptureError = err?.name === 'NotAllowedError'
        ? 'Microphone permission was denied.'
        : 'Could not access microphone for live beat sync.';
      this._emitState();
      return { ok: false, error: this._audioCaptureError };
    }

    const audioTracks = micStream.getAudioTracks();
    if (!audioTracks.length) {
      try { micStream.getTracks().forEach((t) => t.stop()); } catch {}
      this._audioCaptureError = 'No microphone audio channel found.';
      this._emitState();
      return { ok: false, error: this._audioCaptureError };
    }

    return this._attachCaptureStream(audioTracks, 'mic');
  }

  stopTabAudioCapture({ silent = false } = {}) {
    const wasActive = this._audioCaptureMode !== 'none';
    this._audioCaptureMode = 'none';
    if (this._captureSource) {
      try { this._captureSource.disconnect(); } catch {}
      this._captureSource = null;
    }
    if (this._captureAnalyser) {
      try { this._captureAnalyser.disconnect(); } catch {}
      this._captureAnalyser = null;
    }
    if (this._captureStream) {
      try { this._captureStream.getTracks().forEach((t) => t.stop()); } catch {}
      this._captureStream = null;
    }
    if (wasActive && !silent) {
      this._emitState();
    }
  }

  async toggleTabAudioCapture() {
    if (this._audioCaptureMode !== 'none') {
      this.stopTabAudioCapture();
      return { ok: true, active: false, mode: 'none' };
    }
    const res = await this.startTabAudioCapture({ allowMicFallback: true });
    return { ...res, active: this._audioCaptureMode !== 'none', mode: this._audioCaptureMode };
  }

  async toggleMicAudioCapture() {
    if (this._audioCaptureMode === 'mic') {
      this.stopTabAudioCapture();
      return { ok: true, active: false, mode: 'none' };
    }
    const res = await this.startMicAudioCapture();
    return { ...res, active: this._audioCaptureMode !== 'none', mode: this._audioCaptureMode };
  }

  // ── Real-Only Punchy FFT & Spectral-Flux Beat-Onset Reactivity Reader ──

  getAudioReactivityFrame(freqOut = null, waveOut = null) {
    const now = performance.now();

    // Share one consistent reactivity & beat snapshot across all consumers in the same animation tick
    if (this._lastReactivityFrame && (now - this._lastReactivityAt) < 10) {
      if (freqOut && freqOut !== this._vizFreqBuf) {
        freqOut.set(this._vizFreqBuf.subarray(0, freqOut.length));
      }
      if (waveOut && waveOut !== this._vizWaveBuf) {
        waveOut.set(this._vizWaveBuf.subarray(0, waveOut.length));
      }
      return {
        ...this._lastReactivityFrame,
        freq: freqOut || this._vizFreqBuf,
        wave: waveOut || this._vizWaveBuf
      };
    }

    const mode = this._getAudioSignalMode();
    const analyser = (mode === 'tab-fft' || mode === 'mic-fft')
      ? this._captureAnalyser
      : (mode === 'native-fft' ? this._analyser : null);

    const raw512 = this._rawFreq512;
    const freqBuf = this._vizFreqBuf;
    const waveBuf = this._vizWaveBuf;

    let rawBass = 0;
    let rawKick = 0;
    let rawMid = 0;
    let rawTreble = 0;
    let rawOverall = 0;
    let beatHit = false;

    if (analyser) {
      analyser.getByteFrequencyData(raw512);
      analyser.getByteTimeDomainData(waveBuf);

      // True perceptual frequency bands (at 48kHz, 1024 FFT => ~46.8 Hz/bin):
      // Sub-bass / kick fundamental: bins 1..5 (47–235 Hz)
      // Kick punch / low-mid snare body: bins 6..18 (280–840 Hz)
      // Vocals / lead instruments: bins 19..64 (890–3000 Hz)
      // Hi-hats / crisp presence & air: bins 65..210 (3.0–9.8 kHz)
      let bSum = 0;
      for (let i = 1; i <= 5; i++) bSum += raw512[i];
      const subBass = bSum / (5 * 255);

      let kSum = 0;
      for (let i = 6; i <= 18; i++) kSum += raw512[i];
      rawKick = kSum / (13 * 255);

      let mSum = 0;
      for (let i = 19; i <= 64; i++) mSum += raw512[i];
      const midRaw = mSum / (46 * 255);

      let tSum = 0;
      for (let i = 65; i <= 210; i++) tSum += raw512[i];
      const trebleRaw = tSum / (146 * 255);

      const bassRaw = subBass * 0.72 + rawKick * 0.28;
      const overallRaw = bassRaw * 0.48 + midRaw * 0.34 + trebleRaw * 0.18;

      // Dynamic quiet-to-loud peak envelope with a strict floor (0.28) so quiet sections
      // stay genuinely calm & delicate instead of getting boosted up to loud levels!
      if (overallRaw > this._peakEnv) {
        this._peakEnv = this._peakEnv + (overallRaw - this._peakEnv) * 0.22;
      } else {
        this._peakEnv = Math.max(0.28, this._peakEnv * 0.9965);
      }
      const dynScale = Math.min(1.85, 0.86 / Math.max(0.28, this._peakEnv));

      // Noise gate + exponential contrast curve for clear quiet-to-loud separation
      const shape = (v, gate) => {
        const gated = Math.max(0, (v - gate) / (1 - gate));
        return Math.min(1, Math.pow(gated * dynScale, 1.32));
      };

      rawBass = shape(bassRaw, 0.05);
      rawMid = shape(midRaw, 0.04);
      rawTreble = shape(trebleRaw, 0.03);
      rawOverall = shape(overallRaw, 0.04);

      // Fill 256-bin visual spectrum buffer with crisp quiet-to-loud contrast
      for (let i = 0; i < 256; i++) {
        // Focus lower bins cleanly with 1:1 resolution up to bin 128, then compact highs
        const srcIdx = i < 128 ? i : Math.min(511, 128 + Math.floor((i - 128) * 2.2));
        const norm = raw512[srcIdx] / 255;
        const gated = Math.max(0, (norm - 0.045) / 0.955);
        const shaped = Math.min(1, Math.pow(gated * dynScale, 1.28));
        freqBuf[i] = Math.round(shaped * 255);
      }

      // Spectral-flux transient beat-onset detector (locks onto kick drums & sharp drops)
      const bassFlux = Math.max(0, subBass - this._prevBass);
      const kickFlux = Math.max(0, rawKick - this._prevKick);
      const flux = bassFlux * 1.35 + kickFlux * 0.65;
      this._prevBass = subBass;
      this._prevKick = rawKick;

      this._bassAvg = this._bassAvg * 0.92 + bassRaw * 0.08;
      this._fluxAvg = this._fluxAvg * 0.90 + flux * 0.10;

      const fluxHit = flux > Math.max(0.052, this._fluxAvg * 1.65) && bassRaw > 0.14;
      const surgeHit = bassRaw > Math.max(0.26, this._bassAvg * 1.38);

      if ((fluxHit || surgeHit) && (now - this._lastBeatAt) > 125) {
        beatHit = true;
        this._lastBeatAt = now;
        const punch = Math.min(1, 0.62 + flux * 2.6 + Math.max(0, bassRaw - this._bassAvg) * 1.4);
        this._beatPulse = Math.max(this._beatPulse, punch);
      }
    } else {
      // Zero fake animation when paused or when SoundCloud is not synced to real FFT
      this._prevBass = 0;
      this._prevKick = 0;
      for (let i = 0; i < freqBuf.length; i++) freqBuf[i] = Math.max(0, Math.floor(freqBuf[i] * 0.72));
      for (let i = 0; i < waveBuf.length; i++) waveBuf[i] = Math.round(waveBuf[i] + (128 - waveBuf[i]) * 0.28);
    }

    // Crisp fast-attack / tight-release envelopes for snappy beat fidelity
    const lerpBand = (cur, target) => cur + (target - cur) * (target > cur ? 0.68 : 0.22);
    this._smoothBass = lerpBand(this._smoothBass, rawBass);
    this._smoothMid = lerpBand(this._smoothMid, rawMid);
    this._smoothTreble = lerpBand(this._smoothTreble, rawTreble);
    this._smoothOverall = lerpBand(this._smoothOverall, rawOverall);

    this._beatPulse *= 0.83;
    if (this._beatPulse < 0.006) this._beatPulse = 0;

    if (freqOut && freqOut !== freqBuf) {
      freqOut.set(freqBuf.subarray(0, freqOut.length));
    }
    if (waveOut && waveOut !== waveBuf) {
      waveOut.set(waveBuf.subarray(0, waveOut.length));
    }

    const hasRealFft = Boolean(analyser);
    const result = {
      freq: freqOut || freqBuf,
      wave: waveOut || waveBuf,
      bass: this._smoothBass,
      mid: this._smoothMid,
      treble: this._smoothTreble,
      overall: this._smoothOverall,
      beatHit,
      beatPulse: this._beatPulse,
      realFft: hasRealFft,
      active: hasRealFft,
      sourceMode: mode,
      trackAccent: this._currentTrack?.accent || ''
    };
    this._lastReactivityAt = now;
    this._lastReactivityFrame = result;
    return result;
  }

  getVisualizerData(freqOut, waveOut) {
    const frame = this.getAudioReactivityFrame(freqOut, waveOut);
    return {
      realFft: frame.realFft,
      active: frame.active,
      sourceMode: frame.sourceMode,
      bass: frame.bass,
      beatPulse: frame.beatPulse
    };
  }

  // ── Resilient Live Radio Loader with 7s Watchdog & Backup Relay ───────

  _clearRadioWatchdog() {
    if (this._radioWatchdog) {
      clearTimeout(this._radioWatchdog);
      this._radioWatchdog = 0;
    }
  }

  _startRadioStream(track, { useBackup = false, useNoCors = false } = {}) {
    this._clearRadioWatchdog();
    this._ensureNativeAudioElements();

    const token = ++this._radioLoadToken;
    const targetUrl = useBackup && track.backupUrl ? track.backupUrl : track.url;
    this._radioUsingBackup = Boolean(useBackup && track.backupUrl);
    this._radioUsingNoCors = Boolean(useNoCors);
    this._radioStatus = 'connecting';
    this._isBuffering = true;
    this._statusMessage = this._radioUsingBackup ? 'Switching to backup relay...' : 'Connecting to live radio...';
    this._emitState();

    // Stop the inactive native element cleanly
    const activeEl = useNoCors ? this._audioDirect : this._audioCors;
    const otherEl = useNoCors ? this._audioCors : this._audioDirect;
    try {
      otherEl.pause();
      otherEl.removeAttribute('src');
      otherEl.load();
    } catch {}

    this._activeNativeAudio = activeEl;

    if (!useNoCors && this._nativeGain && this._ctx) {
      try {
        this._nativeGain.gain.setValueAtTime(0.0001, this._ctx.currentTime);
        this._nativeGain.gain.linearRampToValueAtTime(this._getEffectiveGain(), this._ctx.currentTime + 0.35);
      } catch {}
    } else if (useNoCors) {
      activeEl.volume = this._muted ? 0 : this._volume / 100;
    }

    activeEl.src = targetUrl;
    activeEl.load();

    // 7-second watchdog timeout triggers automatic failover
    this._radioWatchdog = window.setTimeout(() => {
      if (token !== this._radioLoadToken) return;
      if (this._isBuffering && this._currentTrack?.id === track.id) {
        this._handleRadioFailure('timeout');
      }
    }, 7000);

    const p = activeEl.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        if (token !== this._radioLoadToken) return;
        if (err?.name === 'NotAllowedError') {
          this._clearRadioWatchdog();
          this._isBuffering = false;
          this._isPlaying = false;
          this._needsResume = true;
          this._statusMessage = 'Tap Resume to start audio.';
          this._emitState();
        } else {
          this._handleRadioFailure('play-error');
        }
      });
    }
  }

  _handleRadioFailure(reason) {
    this._clearRadioWatchdog();
    const track = this._currentTrack;
    if (!track || track.source !== 'radio') return;

    // 1. If CORS mode failed on primary, retry same URL without CORS first (still plays cleanly)
    if (!this._radioUsingNoCors && reason === 'cors-error') {
      this._startRadioStream(track, { useBackup: this._radioUsingBackup, useNoCors: true });
      return;
    }

    // 2. If primary failed and backupUrl exists, failover once to backup relay
    if (!this._radioUsingBackup && track.backupUrl) {
      this._startRadioStream(track, { useBackup: true, useNoCors: false });
      return;
    }

    // 3. If backup CORS failed, try backup direct once
    if (this._radioUsingBackup && !this._radioUsingNoCors && track.backupUrl) {
      this._startRadioStream(track, { useBackup: true, useNoCors: true });
      return;
    }

    // 4. Explicit graceful offline state with Retry / Next Station actions
    this._isBuffering = false;
    this._isPlaying = false;
    this._wantPlaying = false;
    this._radioStatus = 'offline';
    this._statusMessage = 'Station unreachable right now. Try Retry or skip to the next channel.';
    this._emitState();
  }

  retryCurrentTrack() {
    if (!this._currentTrack) return;
    this.playTrack(this._currentTrack, { keepQueue: true });
  }

  // ── Procedural Lofi Beat Studio (4-Mood Multi-Voice Groove Engine) ────

  _stopProceduralBeat() {
    if (this._beatTimer) {
      clearInterval(this._beatTimer);
      this._beatTimer = 0;
    }
    if (this._beatBus) {
      try { this._beatBus.disconnect(); } catch {}
      this._beatBus = null;
    }
  }

  _startProceduralBeat(beatTrack) {
    this._stopProceduralBeat();
    const ctx = this._ensureAudioContext();
    if (!ctx) return;

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, ctx.currentTime);
    bus.gain.linearRampToValueAtTime(0.72, ctx.currentTime + 0.35);
    bus.connect(this._eqFilters[0]);
    this._beatBus = bus;

    const bpm = beatTrack.bpm || 76;
    const stepMs = (60 / bpm / 4) * 1000; // 16th-note grid
    this._beatStep = 0;

    // Create reusable noise buffer for soft brushed hats & dusty snare
    const noiseLen = Math.floor(ctx.sampleRate * 0.25);
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const nData = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) nData[i] = Math.random() * 2 - 1;

    const triggerKick = (time) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(128, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.13);
      gain.gain.setValueAtTime(0.52, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
      osc.connect(gain);
      gain.connect(bus);
      osc.start(time);
      osc.stop(time + 0.26);
    };

    const triggerSnare = (time) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, time);
      bp.Q.value = 1.2;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(bus);
      src.start(time);
      src.stop(time + 0.14);

      const body = ctx.createOscillator();
      const bg = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(195, time);
      body.frequency.exponentialRampToValueAtTime(115, time + 0.06);
      bg.gain.setValueAtTime(0.16, time);
      bg.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
      body.connect(bg);
      bg.connect(bus);
      body.start(time);
      body.stop(time + 0.09);
    };

    const triggerHat = (time, accent = false) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(6200, time);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(accent ? 0.07 : 0.038, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
      src.connect(hp);
      hp.connect(gain);
      gain.connect(bus);
      src.start(time);
      src.stop(time + 0.055);
    };

    const triggerChord = (time, notes, durSec) => {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(beatTrack.arp ? 1650 : 1080, time);
      lp.connect(bus);
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
        const onset = time + idx * 0.022;
        osc.frequency.setValueAtTime(freq, onset);
        env.gain.setValueAtTime(0.0001, onset);
        env.gain.linearRampToValueAtTime(0.085, onset + 0.06);
        env.gain.exponentialRampToValueAtTime(0.001, onset + durSec);
        osc.connect(env);
        env.connect(lp);
        osc.start(onset);
        osc.stop(onset + durSec + 0.05);
      });
    };

    const triggerBass = (time, freq, durSec) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = beatTrack.arp ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(freq, time);
      lp.type = 'lowpass';
      lp.frequency.value = beatTrack.arp ? 360 : 240;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.24, time + 0.03);
      env.gain.exponentialRampToValueAtTime(0.001, time + durSec);
      osc.connect(lp);
      lp.connect(env);
      env.connect(bus);
      osc.start(time);
      osc.stop(time + durSec + 0.04);
    };

    const triggerArpNote = (time, freq) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 2, time);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.055, time + 0.015);
      env.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
      osc.connect(env);
      env.connect(bus);
      osc.start(time);
      osc.stop(time + 0.2);
    };

    const tick = () => {
      if (!this._isPlaying || !this._beatBus || this._currentTrack?.source !== 'beat') return;
      const step = this._beatStep;
      const barStep = step % 16;
      const barIdx = Math.floor(step / 16) % beatTrack.chords.length;
      const swingSec = (barStep % 2 === 1) ? (stepMs / 1000) * 0.16 : 0;
      const now = ctx.currentTime + 0.02 + swingSec;

      if (barStep === 0) {
        triggerChord(now, beatTrack.chords[barIdx], (stepMs / 1000) * 14.5);
        triggerBass(now, beatTrack.bass[barIdx], (stepMs / 1000) * 7.5);
      }
      if (barStep === 8) {
        triggerBass(now, beatTrack.bass[barIdx] * 1.5, (stepMs / 1000) * 6.5);
      }
      if (barStep === 0 || barStep === 7 || barStep === 10) {
        triggerKick(now);
      }
      if (barStep === 4 || barStep === 12) {
        triggerSnare(now);
      }
      if (barStep % 2 === 0) {
        triggerHat(now, barStep % 4 === 2);
      }
      if (beatTrack.arp && barStep % 2 === 0) {
        const chord = beatTrack.chords[barIdx];
        triggerArpNote(now, chord[(barStep / 2) % chord.length]);
      }

      this._beatStep += 1;
      this._currentTime = Math.floor((this._beatStep * stepMs) / 1000);
      if (barStep % 4 === 0) this._emitTime();
    };

    this._isPlaying = true;
    this._isBuffering = false;
    this._needsResume = false;
    this._statusMessage = '';
    tick();
    this._beatTimer = window.setInterval(tick, stepMs);
    this._emitState();
  }

  // ── Independent 4-Layer Ambient Soundscape Channel ────────────────────
  // Completely decoupled from YouTube/SoundCloud embeds.

  _stopAmbientChannel() {
    if (this._ambientCrackleTimer) {
      clearInterval(this._ambientCrackleTimer);
      this._ambientCrackleTimer = 0;
    }
    for (const node of this._ambientNodes) {
      try { node.stop?.(); } catch {}
      try { node.disconnect?.(); } catch {}
    }
    this._ambientNodes = [];
    this._ambientLayerGains = {};
    if (this._ambientMaster) {
      try { this._ambientMaster.disconnect(); } catch {}
      this._ambientMaster = null;
    }
  }

  _startAmbientChannel() {
    this._stopAmbientChannel();
    const ctx = this._ensureAudioContext();
    if (!ctx) return;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.45, ctx.currentTime + 0.4);
    master.connect(ctx.destination);
    this._ambientMaster = master;

    const sampleRate = ctx.sampleRate || 44100;
    const len = sampleRate * 4;

    // 1. Rain (Filtered pink noise + slow breeze LFO)
    const rainBuf = ctx.createBuffer(1, len, sampleRate);
    const rData = rainBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      rData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.08;
      b6 = w * 0.115926;
    }
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = rainBuf;
    rainSrc.loop = true;
    const rainLp = ctx.createBiquadFilter();
    rainLp.type = 'lowpass';
    rainLp.frequency.value = 1400;
    const rainHp = ctx.createBiquadFilter();
    rainHp.type = 'highpass';
    rainHp.frequency.value = 260;
    const rainGain = ctx.createGain();
    rainSrc.connect(rainLp);
    rainLp.connect(rainHp);
    rainHp.connect(rainGain);
    rainGain.connect(master);
    rainSrc.start();
    this._ambientLayerGains.rain = rainGain;
    this._ambientNodes.push(rainSrc, rainLp, rainHp, rainGain);

    // 2. Vinyl Crackle (warm tape hiss + subtle dust pops)
    const vinylBuf = ctx.createBuffer(1, len, sampleRate);
    const vData = vinylBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const hiss = (Math.random() * 2 - 1) * 0.014;
      const pop = Math.random() < 0.00042 ? (Math.random() * 2 - 1) * 0.42 : 0;
      vData[i] = hiss + pop;
    }
    const vinylSrc = ctx.createBufferSource();
    vinylSrc.buffer = vinylBuf;
    vinylSrc.loop = true;
    const vinylBp = ctx.createBiquadFilter();
    vinylBp.type = 'bandpass';
    vinylBp.frequency.value = 2600;
    vinylBp.Q.value = 0.8;
    const vinylGain = ctx.createGain();
    vinylSrc.connect(vinylBp);
    vinylBp.connect(vinylGain);
    vinylGain.connect(master);
    vinylSrc.start();
    this._ambientLayerGains.vinyl = vinylGain;
    this._ambientNodes.push(vinylSrc, vinylBp, vinylGain);

    // 3. Fireplace (deep warm hearth rumble + gentle ember snaps)
    const fireBuf = ctx.createBuffer(1, len, sampleRate);
    const fData = fireBuf.getChannelData(0);
    let lastF = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      lastF = (lastF + 0.03 * w) / 1.03;
      const snap = Math.random() < 0.00025 ? (Math.random() * 0.55) : 0;
      fData[i] = lastF * 1.9 + snap;
    }
    const fireSrc = ctx.createBufferSource();
    fireSrc.buffer = fireBuf;
    fireSrc.loop = true;
    const fireLp = ctx.createBiquadFilter();
    fireLp.type = 'lowpass';
    fireLp.frequency.value = 420;
    const fireGain = ctx.createGain();
    fireSrc.connect(fireLp);
    fireLp.connect(fireGain);
    fireGain.connect(master);
    fireSrc.start();
    this._ambientLayerGains.fireplace = fireGain;
    this._ambientNodes.push(fireSrc, fireLp, fireGain);

    // 4. Brown Noise (velvet deep focus noise)
    const brownBuf = ctx.createBuffer(1, len, sampleRate);
    const brData = brownBuf.getChannelData(0);
    let lastBr = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      lastBr = (lastBr + 0.02 * w) / 1.02;
      brData[i] = lastBr * 2.4;
    }
    const brownSrc = ctx.createBufferSource();
    brownSrc.buffer = brownBuf;
    brownSrc.loop = true;
    const brownLp = ctx.createBiquadFilter();
    brownLp.type = 'lowpass';
    brownLp.frequency.value = 520;
    const brownGain = ctx.createGain();
    brownSrc.connect(brownLp);
    brownLp.connect(brownGain);
    brownGain.connect(master);
    brownSrc.start();
    this._ambientLayerGains.brown = brownGain;
    this._ambientNodes.push(brownSrc, brownLp, brownGain);

    this._syncAmbientLayerGains();
  }

  _syncAmbientLayerGains() {
    if (!this._ctx || !this._ambientMaster) return;
    const now = this._ctx.currentTime;
    for (const key of ['rain', 'vinyl', 'fireplace', 'brown']) {
      const gainNode = this._ambientLayerGains[key];
      if (!gainNode) continue;
      const pct = Math.max(0, Math.min(100, Number(this._ambientLevels[key]) || 0)) / 100;
      try {
        gainNode.gain.setTargetAtTime(pct * 0.6, now, 0.08);
      } catch {}
    }
  }

  setAmbientEnabled(enabled) {
    this.init();
    const next = Boolean(enabled);
    this._ambientEnabled = next;
    settingsManager.set('musicAmbientEnabled', next, { silent: true });
    if (next) {
      this._startAmbientChannel();
    } else {
      this._stopAmbientChannel();
    }
    this._emitState();
  }

  toggleAmbientChannel() {
    this.setAmbientEnabled(!this._ambientEnabled);
    return this._ambientEnabled;
  }

  setAmbientLevel(layerKey, value) {
    if (!['rain', 'vinyl', 'fireplace', 'brown'].includes(layerKey)) return;
    const clamped = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
    this._ambientLevels[layerKey] = clamped;
    settingsManager.set('musicAmbientLevels', { ...this._ambientLevels }, { silent: true });
    if (clamped > 0 && !this._ambientEnabled) {
      this._ambientEnabled = true;
      settingsManager.set('musicAmbientEnabled', true, { silent: true });
      this._startAmbientChannel();
    } else {
      this._syncAmbientLayerGains();
    }
    this._emitState();
  }

  // ── Persistent Non-Reparented Embed Host (SoundCloud) ─────────────────

  _ensureEmbedHost() {
    if (this._embedHostEl && this._embedHostEl.isConnected) return this._embedHostEl;

    const host = document.createElement('div');
    host.id = 'vault-music-embed-host';
    host.style.cssText = [
      'position:fixed',
      'left:-9999px',
      'top:0',
      'width:300px',
      'height:166px',
      'overflow:hidden',
      'pointer-events:none',
      'display:none'
    ].join(';');

    const scFrame = document.createElement('iframe');
    scFrame.id = 'vault-music-sc-iframe';
    scFrame.allow = 'autoplay';
    scFrame.frameBorder = '0';
    scFrame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:none;';

    host.appendChild(scFrame);
    document.body.appendChild(host);

    this._embedHostEl = host;
    this._scIframeEl = scFrame;
    return host;
  }

  setVideoDockRect() {}

  setShowVideo() {}

  toggleShowVideo() {}

  _layoutEmbedHost() {
    if (!this._embedHostEl) return;
    const track = this._currentTrack;
    const isSc = track?.source === 'soundcloud' && (this._isPlaying || this._isBuffering || this._wantPlaying);
    this._embedHostEl.style.display = isSc ? 'block' : 'none';
  }

  // ── SoundCloud Widget API Controller ──────────────────────────────────

  _ensureSoundCloudApi() {
    if (window.SC && window.SC.Widget) return Promise.resolve(window.SC);
    if (this._scApiPromise) return this._scApiPromise;

    this._scApiPromise = _loadScriptOnce('vault-sc-widget-api', 'https://w.soundcloud.com/player/api.js')
      .then(() => {
        if (!window.SC || !window.SC.Widget) throw new Error('SoundCloud Widget API unavailable');
        return window.SC;
      })
      .catch((err) => {
        this._scApiPromise = null;
        throw err;
      });
    return this._scApiPromise;
  }

  async _playSoundCloudTrack(track) {
    this._ensureEmbedHost();
    this._isBuffering = true;
    this._statusMessage = 'Loading SoundCloud player...';
    this._layoutEmbedHost();
    this._emitState();

    let SC;
    try {
      SC = await this._ensureSoundCloudApi();
    } catch {
      this._isBuffering = false;
      this._isPlaying = false;
      this._wantPlaying = false;
      this._statusMessage = 'SoundCloud Widget API could not be reached on this network.';
      this._emitState();
      return;
    }

    if (this._currentTrack?.id !== track.id) return;

    const embedSrc = `https://w.soundcloud.com/player/?url=${encodeURIComponent(track.url)}&auto_play=true&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false`;

    if (!this._scWidget) {
      this._scIframeEl.src = embedSrc;
      const widget = SC.Widget(this._scIframeEl);
      this._scWidget = widget;

      widget.bind(SC.Widget.Events.READY, () => {
        this._scReady = true;
        this._applyMasterVolume();
        if (this._currentTrack?.source === 'soundcloud' && this._wantPlaying) {
          widget.play();
        }
        this._syncSoundCloudMetadata();
      });

      widget.bind(SC.Widget.Events.PLAY, () => {
        if (this._currentTrack?.source !== 'soundcloud') return;
        this._isPlaying = true;
        this._isBuffering = false;
        this._needsResume = false;
        this._statusMessage = '';
        this._syncSoundCloudMetadata();
        this._emitState();
      });

      widget.bind(SC.Widget.Events.PAUSE, () => {
        if (this._currentTrack?.source !== 'soundcloud') return;
        this._isPlaying = false;
        this._isBuffering = false;
        this._emitState();
      });

      widget.bind(SC.Widget.Events.FINISH, () => {
        if (this._currentTrack?.source !== 'soundcloud') return;
        this._handleTrackEnded();
      });

      widget.bind(SC.Widget.Events.PLAY_PROGRESS, (ev) => {
        if (this._currentTrack?.source !== 'soundcloud') return;
        if (typeof ev?.currentPosition === 'number') {
          this._currentTime = ev.currentPosition / 1000;
          this._emitTime();
        }
      });

      widget.bind(SC.Widget.Events.ERROR, () => {
        if (this._currentTrack?.source !== 'soundcloud') return;
        this._isBuffering = false;
        this._isPlaying = false;
        this._wantPlaying = false;
        this._statusMessage = 'SoundCloud track is unavailable or disabled for embeds.';
        this._emitState();
      });
    } else {
      this._scWidget.load(track.url, {
        auto_play: true,
        hide_related: true,
        show_comments: false,
        show_teaser: false,
        callback: () => {
          this._applyMasterVolume();
          this._syncSoundCloudMetadata();
        }
      });
    }
  }

  _syncSoundCloudMetadata() {
    if (!this._scWidget || this._currentTrack?.source !== 'soundcloud') return;
    try {
      this._scWidget.getCurrentSound((sound) => {
        if (!sound || this._currentTrack?.source !== 'soundcloud') return;
        const art = sound.artwork_url ? sound.artwork_url.replace('-large', '-t500x500') : this._currentTrack.artwork;
        const durSec = sound.duration ? Math.round(sound.duration / 1000) : this._currentTrack.duration;
        this._duration = durSec || 0;
        this._currentTrack = {
          ...this._currentTrack,
          title: sound.title || this._currentTrack.title,
          artist: sound.user?.username ? `${sound.user.username} · SoundCloud` : this._currentTrack.artist,
          artwork: art || MUSIC_ARTWORK.synthwave,
          duration: durSec || 0
        };
        this._queue[this._queueIndex] = this._currentTrack;
        this._updateSavedLinkMetadata(this._currentTrack);
        this._emitState();
      });
    } catch {}
  }

  _pollActiveProgress() {
    // SoundCloud reports live PLAY_PROGRESS via Widget events; native tracks use timeupdate.
  }

  // ── Core Unified Transport Controls ───────────────────────────────────

  _stopAllSources() {
    this._clearRadioWatchdog();
    this._radioLoadToken += 1;
    this._stopProceduralBeat();

    for (const a of [this._audioCors, this._audioDirect]) {
      if (!a) continue;
      try { a.pause(); } catch {}
    }
    this._activeNativeAudio = null;

    if (this._scWidget && this._scReady) {
      try { this._scWidget.pause?.(); } catch {}
    }
  }

  async playTrack(track, { queue = null, keepQueue = false } = {}) {
    this.init();
    if (!track) return;

    this._stopAllSources();

    if (Array.isArray(queue) && queue.length > 0) {
      this._queue = queue.slice();
      const idx = this._queue.findIndex((t) => t.id === track.id);
      this._queueIndex = idx >= 0 ? idx : 0;
    } else if (!keepQueue) {
      const idx = this._queue.findIndex((t) => t.id === track.id);
      if (idx >= 0) {
        this._queueIndex = idx;
      } else {
        this._queue.splice(this._queueIndex + 1, 0, track);
        this._queueIndex += 1;
      }
    }

    this._currentTrack = { ...track };
    this._wantPlaying = true;
    this._needsResume = false;
    this._currentTime = 0;
    this._duration = Number(track.duration) || 0;
    this._radioStatus = track.source === 'radio' ? 'connecting' : 'idle';
    this._statusMessage = '';
    this._layoutEmbedHost();
    this._emitState();

    if (track.source === 'beat') {
      const def = PROCEDURAL_BEATS.find((b) => b.id === track.id) || PROCEDURAL_BEATS[0];
      this._startProceduralBeat(def);
      return;
    }

    if (track.source === 'radio') {
      this._startRadioStream(track, { useBackup: false, useNoCors: false });
      return;
    }

    if (track.source === 'local') {
      this._ensureNativeAudioElements();
      this._isBuffering = true;
      this._emitState();
      const objUrl = await musicLibraryDB.getTrackObjectUrl(track.id);
      if (this._currentTrack?.id !== track.id) return;
      if (!objUrl) {
        this._isBuffering = false;
        this._isPlaying = false;
        this._wantPlaying = false;
        this._statusMessage = 'Local file not found in this browser’s IndexedDB storage.';
        this._emitState();
        return;
      }
      this._radioUsingNoCors = false;
      this._activeNativeAudio = this._audioCors;
      if (this._nativeGain && this._ctx) {
        try {
          this._nativeGain.gain.setValueAtTime(0.0001, this._ctx.currentTime);
          this._nativeGain.gain.linearRampToValueAtTime(this._getEffectiveGain(), this._ctx.currentTime + 0.25);
        } catch {}
      }
      this._audioCors.src = objUrl;
      this._audioCors.load();
      this._audioCors.play().catch((err) => {
        if (err?.name === 'NotAllowedError') {
          this._needsResume = true;
          this._isBuffering = false;
          this._isPlaying = false;
          this._emitState();
        }
      });
      return;
    }

    if (track.source === 'youtube') {
      this._isBuffering = false;
      this._isPlaying = false;
      this._wantPlaying = false;
      this._statusMessage = 'YouTube playback has been disabled for now. Play SoundCloud, Live Radio, Focus Beats, or Local uploads instead.';
      this._emitState();
      return;
    }

    if (track.source === 'soundcloud') {
      this._playSoundCloudTrack(track);
    }
  }

  playCollection(items, startIndex = 0) {
    if (!Array.isArray(items) || !items.length) return;
    const safeIdx = Math.max(0, Math.min(items.length - 1, startIndex));
    this.playTrack(items[safeIdx], { queue: items });
  }

  addToQueue(track) {
    if (!track || track.source === 'youtube') return;
    this._queue.push({ ...track });
    this._emitState();
  }

  removeFromQueue(index) {
    if (index < 0 || index >= this._queue.length || this._queue.length <= 1) return;
    this._queue.splice(index, 1);
    if (index < this._queueIndex) {
      this._queueIndex -= 1;
    } else if (index === this._queueIndex) {
      this._queueIndex = Math.min(this._queueIndex, this._queue.length - 1);
      this.playTrack(this._queue[this._queueIndex], { keepQueue: true });
      return;
    }
    this._emitState();
  }

  togglePlay() {
    this.init();
    if (this._isPlaying) {
      this.pause();
    } else {
      this.resume();
    }
    return this._isPlaying;
  }

  resume() {
    this.init();
    const track = (this._currentTrack && this._currentTrack.source !== 'youtube')
      ? this._currentTrack
      : (this._queue.find((t) => t && t.source !== 'youtube') || RADIO_STATIONS[0]);
    this._wantPlaying = true;
    this._needsResume = false;

    if (this._ctx && this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }

    if (track.source === 'beat') {
      if (!this._beatTimer) {
        const def = PROCEDURAL_BEATS.find((b) => b.id === track.id) || PROCEDURAL_BEATS[0];
        this._startProceduralBeat(def);
      }
      return;
    }

    if (track.source === 'radio') {
      if (!this._activeNativeAudio || !this._activeNativeAudio.src || this._radioStatus === 'offline') {
        this.playTrack(track, { keepQueue: true });
      } else {
        this._activeNativeAudio.play().catch(() => this.playTrack(track, { keepQueue: true }));
      }
      return;
    }

    if (track.source === 'local') {
      if (!this._activeNativeAudio || !this._activeNativeAudio.src) {
        this.playTrack(track, { keepQueue: true });
      } else {
        this._activeNativeAudio.play().catch(() => this.playTrack(track, { keepQueue: true }));
      }
      return;
    }

    if (track.source === 'soundcloud') {
      if (this._scWidget && this._scReady) {
        try { this._scWidget.play(); } catch { this.playTrack(track, { keepQueue: true }); }
      } else {
        this.playTrack(track, { keepQueue: true });
      }
    }
  }

  pause() {
    this._wantPlaying = false;
    this._isPlaying = false;
    this._isBuffering = false;
    this._needsResume = false;
    this._clearRadioWatchdog();

    if (this._currentTrack?.source === 'beat') {
      this._stopProceduralBeat();
    } else if (this._activeNativeAudio) {
      try { this._activeNativeAudio.pause(); } catch {}
    } else if (this._currentTrack?.source === 'soundcloud' && this._scWidget && this._scReady) {
      try { this._scWidget.pause(); } catch {}
    }

    this._layoutEmbedHost();
    this._emitState();
  }

  next() {
    if (!this._queue.length) return;
    let nextIdx;
    if (this._shuffle && this._queue.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * this._queue.length);
      } while (nextIdx === this._queueIndex);
    } else {
      nextIdx = (this._queueIndex + 1) % this._queue.length;
    }
    this._queueIndex = nextIdx;
    this.playTrack(this._queue[nextIdx], { keepQueue: true });
  }

  prev() {
    if (!this._queue.length) return;
    if (!this._currentTrack?.isLive && this._currentTime > 3.5) {
      this.seek(0);
      return;
    }
    const prevIdx = (this._queueIndex - 1 + this._queue.length) % this._queue.length;
    this._queueIndex = prevIdx;
    this.playTrack(this._queue[prevIdx], { keepQueue: true });
  }

  seek(seconds) {
    const track = this._currentTrack;
    if (!track || track.isLive || track.source === 'beat' || track.source === 'radio') return;
    const clamped = Math.max(0, Math.min(this._duration || 99999, Number(seconds) || 0));
    this._currentTime = clamped;

    if (track.source === 'local' && this._activeNativeAudio) {
      try { this._activeNativeAudio.currentTime = clamped; } catch {}
    } else if (track.source === 'soundcloud' && this._scWidget && this._scReady) {
      try { this._scWidget.seekTo(clamped * 1000); } catch {}
    }
    this._emitTime();
  }

  _handleTrackEnded() {
    if (this._sleepMode === 'end') {
      this.setSleepTimer('off');
      this.pause();
      if (this._ambientEnabled) this.setAmbientEnabled(false);
      return;
    }
    if (this._repeat === 'one') {
      this.seek(0);
      this.resume();
      return;
    }
    if (this._queueIndex < this._queue.length - 1 || this._repeat === 'all' || this._shuffle) {
      this.next();
    } else {
      this._isPlaying = false;
      this._wantPlaying = false;
      this._emitState();
    }
  }

  setVolume(pct) {
    this._volume = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    if (this._volume > 0 && this._muted) this._muted = false;
    settingsManager.set('musicVolume', this._volume, { silent: true });
    this._applyMasterVolume();
    this._emitState();
  }

  toggleMute() {
    this._muted = !this._muted;
    this._applyMasterVolume();
    this._emitState();
  }

  toggleShuffle() {
    this._shuffle = !this._shuffle;
    this._emitState();
  }

  cycleRepeat() {
    const order = ['off', 'all', 'one'];
    this._repeat = order[(order.indexOf(this._repeat) + 1) % order.length];
    this._emitState();
  }

  // ── 5-Band Graphic EQ Controls (Native Web Audio Only) ────────────────

  setEqPreset(presetId) {
    const preset = EQ_PRESETS[presetId];
    if (!preset) return;
    this._eqPreset = preset.id;
    this._eqBands = preset.gains.slice();
    settingsManager.setMultiple({ musicEqPreset: this._eqPreset, musicEqBands: this._eqBands.slice() }, { silent: true });
    this._applyEqGains();
    this._emitState();
  }

  setEqBand(index, gainDb) {
    if (index < 0 || index >= 5) return;
    const clamped = Math.max(-12, Math.min(12, Math.round(Number(gainDb) || 0)));
    this._eqBands[index] = clamped;
    this._eqPreset = 'custom';
    settingsManager.setMultiple({ musicEqPreset: 'custom', musicEqBands: this._eqBands.slice() }, { silent: true });
    this._applyEqGains();
    this._emitState();
  }

  // ── Sleep Timer ───────────────────────────────────────────────────────

  setSleepTimer(mode) {
    if (this._sleepTickTimer) {
      clearInterval(this._sleepTickTimer);
      this._sleepTickTimer = 0;
    }
    this._sleepMode = ['off', '15', '30', '60', 'end'].includes(String(mode)) ? String(mode) : 'off';
    if (this._sleepMode === 'off' || this._sleepMode === 'end') {
      this._sleepRemainingSec = 0;
      this._emitState();
      return;
    }

    this._sleepRemainingSec = Number(this._sleepMode) * 60;
    this._sleepTickTimer = window.setInterval(() => {
      this._sleepRemainingSec = Math.max(0, this._sleepRemainingSec - 1);
      if (this._sleepRemainingSec === 0) {
        clearInterval(this._sleepTickTimer);
        this._sleepTickTimer = 0;
        this._sleepMode = 'off';
        this.pause();
        if (this._ambientEnabled) this.setAmbientEnabled(false);
        this._emitState();
      } else {
        this._emitTime();
      }
    }, 1000);
    this._emitState();
  }

  // ── Library, Links, Local Uploads, Favorites & Mixed Playlists ────────

  async refreshLocalLibrary() {
    this._localTracks = await musicLibraryDB.listTracks();
    store.emit('music:libraryChanged');
    this._emitState();
    return this._localTracks;
  }

  async importLocalFiles(fileList) {
    const res = await musicLibraryDB.addFiles(fileList);
    if (res.added.length) {
      await this.refreshLocalLibrary();
    }
    return res;
  }

  async deleteLocalTrack(trackId) {
    const ok = await musicLibraryDB.deleteTrack(trackId);
    if (ok) {
      if (this._currentTrack?.id === trackId) {
        this.pause();
      }
      await this.refreshLocalLibrary();
    }
    return ok;
  }

  saveExternalLink(rawUrl, customTitle = '') {
    const res = parseExternalMusicUrl(rawUrl, customTitle);
    if (res.error) return res;
    const existing = settingsManager.get('musicSavedLinks') || [];
    const filtered = existing.filter((t) => t.id !== res.track.id);
    settingsManager.set('musicSavedLinks', [res.track, ...filtered].slice(0, 150));
    store.emit('music:libraryChanged');
    return res;
  }

  saveCustomRadioStation(rawUrl, name = '') {
    const res = parseCustomRadioUrl(rawUrl, name);
    if (res.error) return res;
    const existing = settingsManager.get('musicSavedLinks') || [];
    settingsManager.set('musicSavedLinks', [res.track, ...existing].slice(0, 150));
    store.emit('music:libraryChanged');
    return res;
  }

  removeSavedLink(trackId) {
    const existing = settingsManager.get('musicSavedLinks') || [];
    settingsManager.set('musicSavedLinks', existing.filter((t) => t.id !== trackId));
    store.emit('music:libraryChanged');
  }

  _updateSavedLinkMetadata(track) {
    const existing = settingsManager.get('musicSavedLinks') || [];
    const idx = existing.findIndex((t) => t.id === track.id);
    if (idx < 0) return;
    const next = existing.slice();
    next[idx] = { ...next[idx], title: track.title, artist: track.artist, artwork: track.artwork, duration: track.duration };
    settingsManager.set('musicSavedLinks', next, { silent: true });
  }

  toggleFavorite(trackId) {
    if (!trackId) return false;
    const favs = new Set(settingsManager.get('musicFavorites') || []);
    let added = false;
    if (favs.has(trackId)) favs.delete(trackId);
    else { favs.add(trackId); added = true; }
    settingsManager.set('musicFavorites', [...favs]);
    return added;
  }

  isFavorite(trackId) {
    return (settingsManager.get('musicFavorites') || []).includes(trackId);
  }

  createPlaylist(name, description = '') {
    const clean = String(name || '').trim().slice(0, 56);
    if (!clean) return { error: 'Enter a playlist name.' };
    const playlists = settingsManager.get('musicPlaylists') || [];
    const accentPool = ['#8b5cf6', '#f43f5e', '#38bdf8', '#f59e0b', '#10b981', '#ec4899'];
    const pl = {
      id: `pl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      name: clean,
      description: String(description || '').trim().slice(0, 140),
      accent: accentPool[playlists.length % accentPool.length],
      items: [],
      createdAt: Date.now()
    };
    settingsManager.set('musicPlaylists', [pl, ...playlists]);
    return { playlist: pl };
  }

  deletePlaylist(playlistId) {
    const playlists = settingsManager.get('musicPlaylists') || [];
    settingsManager.set('musicPlaylists', playlists.filter((p) => p.id !== playlistId));
  }

  addTrackToPlaylist(playlistId, track) {
    if (!playlistId || !track) return false;
    const playlists = (settingsManager.get('musicPlaylists') || []).map((p) => ({ ...p, items: [...(p.items || [])] }));
    const target = playlists.find((p) => p.id === playlistId);
    if (!target) return false;
    if (!target.items.some((t) => t.id === track.id)) {
      target.items.push({ ...track });
      settingsManager.set('musicPlaylists', playlists);
    }
    return true;
  }

  removeTrackFromPlaylist(playlistId, trackId) {
    const playlists = (settingsManager.get('musicPlaylists') || []).map((p) => ({ ...p, items: [...(p.items || [])] }));
    const target = playlists.find((p) => p.id === playlistId);
    if (!target) return false;
    target.items = target.items.filter((t) => t.id !== trackId);
    settingsManager.set('musicPlaylists', playlists);
    return true;
  }
}

const musicEngine = new MusicEngine();
if (typeof window !== 'undefined') {
  window.VaultMusic = musicEngine;
}
export default musicEngine;
