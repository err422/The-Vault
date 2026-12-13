/**
 * ============================================================================
 *  SoundEngine.js — Zero-Asset Synthesized UI Audio & Focus Soundscapes
 * ============================================================================
 *
 *  Provides crisp Web Audio UI feedback tones (clicks, toggles, snaps, chimes)
 *  PLUS three zero-asset ambient Focus Audio soundscapes that power the
 *  Phone/iPadOS Now Playing widget, Dynamic Island, and Control Center.
 * ============================================================================
 */

export const AMBIENT_TRACKS = [
  {
    id: 'obsidian-lofi',
    title: 'Midnight Obsidian',
    subtitle: 'Ambient Synth Pad',
    accent: '#8b5cf6'
  },
  {
    id: 'neon-rain',
    title: 'Obsidian Rain',
    subtitle: 'Filtered Rain Wash',
    accent: '#38bdf8'
  },
  {
    id: 'starlight-drift',
    title: 'Starlight Drift',
    subtitle: 'Deep Cosmic Drone',
    accent: '#ec4899'
  }
];

class SoundEngine {
  constructor() {
    this._ctx = null;
    this._enabled = true;
    this._volume = 0.55;
    this._dnd = false;

    // Synthesized Focus Audio state
    this._ambientPlaying = false;
    this._ambientTrackIndex = 0;
    this._ambientMaster = null;
    this._ambientNodes = [];
    this._ambientTimer = null;
    this._ambientListeners = new Set();
  }

  configure({ enabled, volume, dnd } = {}) {
    if (typeof enabled === 'boolean') this._enabled = enabled;
    if (typeof volume === 'number' && Number.isFinite(volume)) {
      this._volume = Math.max(0, Math.min(1, volume / 100));
    }
    if (typeof dnd === 'boolean') this._dnd = dnd;

    if (this._ambientMaster && this._ctx) {
      const target = this._ambientPlaying ? Math.max(0.02, this._volume * 0.24) : 0.0001;
      try {
        this._ambientMaster.gain.setTargetAtTime(target, this._ctx.currentTime, 0.08);
      } catch {}
    }
  }

  _getContext({ ignoreEnabled = false } = {}) {
    if (!ignoreEnabled && (!this._enabled || this._volume <= 0.005)) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this._ctx) {
      try {
        this._ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }
    return this._ctx;
  }

  _tone({ freq = 520, endFreq = null, duration = 0.055, type = 'sine', gain = 0.14, delay = 0 } = {}) {
    const ctx = this._getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }

      const peak = Math.max(0.0001, gain * this._volume);
      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.exponentialRampToValueAtTime(peak, now + Math.min(0.008, duration * 0.25));
      amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(amp);
      amp.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.015);
    } catch {
      // Never let a beep crash an entire OS window.
    }
  }

  playClick() {
    this._tone({ freq: 680, endFreq: 420, duration: 0.028, type: 'triangle', gain: 0.12 });
  }

  playToggle(isOn = true) {
    if (isOn) {
      this._tone({ freq: 440, endFreq: 660, duration: 0.055, type: 'sine', gain: 0.13 });
    } else {
      this._tone({ freq: 520, endFreq: 340, duration: 0.05, type: 'sine', gain: 0.11 });
    }
  }

  playOpen() {
    this._tone({ freq: 392, endFreq: 523.25, duration: 0.075, type: 'sine', gain: 0.12 });
    this._tone({ freq: 587.33, endFreq: 659.25, duration: 0.085, type: 'sine', gain: 0.09, delay: 0.04 });
  }

  playClose() {
    this._tone({ freq: 480, endFreq: 290, duration: 0.065, type: 'sine', gain: 0.10 });
  }

  playSnap() {
    this._tone({ freq: 820, endFreq: 560, duration: 0.036, type: 'triangle', gain: 0.13 });
  }

  playLock() {
    this._tone({ freq: 540, endFreq: 380, duration: 0.065, type: 'sine', gain: 0.12 });
    this._tone({ freq: 380, endFreq: 260, duration: 0.085, type: 'sine', gain: 0.10, delay: 0.055 });
  }

  playUnlock() {
    this._tone({ freq: 440, duration: 0.06, type: 'sine', gain: 0.11 });
    this._tone({ freq: 554.37, duration: 0.07, type: 'sine', gain: 0.11, delay: 0.055 });
    this._tone({ freq: 659.25, duration: 0.11, type: 'sine', gain: 0.12, delay: 0.11 });
  }

  playNotify(type = 'info') {
    if (this._dnd) return;
    if (type === 'error') {
      this._tone({ freq: 310, endFreq: 220, duration: 0.11, type: 'triangle', gain: 0.14 });
      this._tone({ freq: 240, endFreq: 185, duration: 0.12, type: 'triangle', gain: 0.12, delay: 0.09 });
      return;
    }
    if (type === 'success') {
      this._tone({ freq: 523.25, duration: 0.075, type: 'sine', gain: 0.11 });
      this._tone({ freq: 783.99, duration: 0.12, type: 'sine', gain: 0.11, delay: 0.065 });
      return;
    }
    this._tone({ freq: 587.33, duration: 0.07, type: 'sine', gain: 0.10 });
    this._tone({ freq: 739.99, duration: 0.10, type: 'sine', gain: 0.09, delay: 0.06 });
  }

  playPotato(active = true) {
    if (active) {
      this._tone({ freq: 360, endFreq: 190, duration: 0.12, type: 'square', gain: 0.07 });
    } else {
      this.playUnlock();
    }
  }

  /**
   * Soft warm celesta / glass-bell chime used for interactive December fairy lights
   * and Winter Lounge controls. Strictly respects sound mute & volume.
   */
  playHolidayChime(stepIndex = 0) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1174.66, 1318.51];
    const idx = Math.abs(Math.round(Number(stepIndex) || 0)) % scale.length;
    const base = scale[idx];
    this._tone({ freq: base, duration: 0.22, type: 'sine', gain: 0.075 });
    this._tone({ freq: base * 2, duration: 0.12, type: 'triangle', gain: 0.028, delay: 0.008 });
  }

  /* ---------------------------------------------------------------- */
  /*  Focus Audio Bridge -> Proxies to Global Vault Music Engine      */
  /* ---------------------------------------------------------------- */

  _getMusicBridge() {
    return typeof window !== 'undefined' ? window.VaultMusic || null : null;
  }

  getAmbientState() {
    const m = this._getMusicBridge();
    if (m) {
      const s = m.getState();
      const t = s.currentTrack || AMBIENT_TRACKS[0];
      return {
        playing: Boolean(s.isPlaying),
        trackIndex: s.queueIndex || 0,
        volume: (s.volume ?? 82) / 100,
        track: {
          id: t.id,
          title: t.title,
          subtitle: t.artist || 'Vault Music',
          accent: t.accent || '#8b5cf6',
          artwork: t.artwork || ''
        },
        tracks: AMBIENT_TRACKS
      };
    }
    const track = AMBIENT_TRACKS[this._ambientTrackIndex] || AMBIENT_TRACKS[0];
    return {
      playing: this._ambientPlaying,
      trackIndex: this._ambientTrackIndex,
      volume: this._volume,
      track,
      tracks: AMBIENT_TRACKS
    };
  }

  subscribeAmbient(listener) {
    this._ambientListeners.add(listener);
    const m = this._getMusicBridge();
    let unsubMusic = null;
    if (m) {
      unsubMusic = m.subscribe(() => {
        try { listener(this.getAmbientState()); } catch {}
      });
    } else {
      try { listener(this.getAmbientState()); } catch {}
    }
    return () => {
      this._ambientListeners.delete(listener);
      try { unsubMusic?.(); } catch {}
    };
  }

  _emitAmbientState() {
    const state = this.getAmbientState();
    for (const fn of this._ambientListeners) {
      try { fn(state); } catch {}
    }
    try {
      window.dispatchEvent(new CustomEvent('vault:ambient-changed', { detail: state }));
    } catch {}
  }

  setAmbientVolume(val01) {
    const m = this._getMusicBridge();
    if (m) {
      m.setVolume(Math.round(Math.max(0, Math.min(1, Number(val01) || 0)) * 100));
      return;
    }
    this._volume = Math.max(0, Math.min(1, Number(val01) || 0.55));
    this._emitAmbientState();
  }

  playAmbient(index = this._ambientTrackIndex) {
    const m = this._getMusicBridge();
    if (m) {
      m.resume();
      this._emitAmbientState();
      return;
    }
    this._ambientTrackIndex = ((Number(index) || 0) % AMBIENT_TRACKS.length + AMBIENT_TRACKS.length) % AMBIENT_TRACKS.length;
    this._ambientPlaying = true;
    this._emitAmbientState();
  }

  pauseAmbient() {
    const m = this._getMusicBridge();
    if (m) {
      m.pause();
      this._emitAmbientState();
      return;
    }
    this._ambientPlaying = false;
    this._emitAmbientState();
  }

  toggleAmbient() {
    const m = this._getMusicBridge();
    if (m) {
      const playing = m.togglePlay();
      this._emitAmbientState();
      return playing;
    }
    this._ambientPlaying = !this._ambientPlaying;
    this._emitAmbientState();
    return this._ambientPlaying;
  }

  nextAmbientTrack() {
    const m = this._getMusicBridge();
    if (m) {
      m.next();
      this._emitAmbientState();
      return;
    }
    this._ambientTrackIndex = (this._ambientTrackIndex + 1) % AMBIENT_TRACKS.length;
    this._emitAmbientState();
  }

  prevAmbientTrack() {
    const m = this._getMusicBridge();
    if (m) {
      m.prev();
      this._emitAmbientState();
      return;
    }
    this._ambientTrackIndex = (this._ambientTrackIndex - 1 + AMBIENT_TRACKS.length) % AMBIENT_TRACKS.length;
    this._emitAmbientState();
  }
}

const soundEngine = new SoundEngine();
if (typeof window !== 'undefined') {
  window.VaultSound = soundEngine;
}
export default soundEngine;
