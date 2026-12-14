import store from '../Store.js';
import settingsManager from '../SettingsManager.js';
import musicLibraryDB from '../MusicLibraryDB.js';
import {
  MUSIC_ARTWORK,
  EQ_BANDS_META,
  EQ_PRESETS,
  RADIO_GENRES,
  RADIO_STATIONS,
  PROCEDURAL_BEATS,
  HOLIDAY_RADIO_STATIONS,
  HOLIDAY_PROCEDURAL_BEATS,
  STARTER_COLLECTIONS
} from './catalog.js';
import { parseExternalMusicUrl, parseCustomRadioUrl } from './urlParsers.js';
import { attachAudioGraph } from './audioGraph.js';
import { attachAudioReactivity } from './audioReactivity.js';
import { attachEmbedAndRadio } from './embedAndRadio.js';
import { attachProceduralAndAmbient } from './proceduralAndAmbient.js';
import { attachPlaybackAndLibrary } from './playbackAndLibrary.js';

export {
  MUSIC_ARTWORK,
  EQ_BANDS_META,
  EQ_PRESETS,
  RADIO_GENRES,
  RADIO_STATIONS,
  PROCEDURAL_BEATS,
  HOLIDAY_RADIO_STATIONS,
  HOLIDAY_PROCEDURAL_BEATS,
  STARTER_COLLECTIONS,
  parseExternalMusicUrl,
  parseCustomRadioUrl
};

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
      this._syncEmbedPollTimer();
    });

    window.addEventListener('resize', () => this._layoutEmbedHost(), { passive: true });
  }

  _syncEmbedPollTimer() {
    const shouldPoll = Boolean((this._isPlaying || this._wantPlaying) && !document.hidden);
    if (shouldPoll && !this._embedPollTimer) {
      this._embedPollTimer = window.setInterval(() => this._pollActiveProgress(), 500);
    } else if (!shouldPoll && this._embedPollTimer) {
      window.clearInterval(this._embedPollTimer);
      this._embedPollTimer = 0;
    }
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
    this._syncEmbedPollTimer();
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

}

attachAudioGraph(MusicEngine);
attachAudioReactivity(MusicEngine);
attachEmbedAndRadio(MusicEngine);
attachProceduralAndAmbient(MusicEngine);
attachPlaybackAndLibrary(MusicEngine);

const musicEngine = new MusicEngine();
export default musicEngine;
