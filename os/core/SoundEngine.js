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

  /* ---------------------------------------------------------------- */
  /*  Focus Audio Soundscapes (Now Playing Widget / Dynamic Island)   */
  /* ---------------------------------------------------------------- */

  getAmbientState() {
    const track = AMBIENT_TRACKS[this._ambientTrackIndex] || AMBIENT_TRACKS[0];
    return {
      playing: this._ambientPlaying,
      trackIndex: this._ambientTrackIndex,
      track,
      tracks: AMBIENT_TRACKS
    };
  }

  subscribeAmbient(listener) {
    this._ambientListeners.add(listener);
    try { listener(this.getAmbientState()); } catch {}
    return () => this._ambientListeners.delete(listener);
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

  _stopAmbientGraph() {
    if (this._ambientTimer) {
      clearInterval(this._ambientTimer);
      this._ambientTimer = null;
    }
    for (const node of this._ambientNodes) {
      try { node.stop?.(); } catch {}
      try { node.disconnect?.(); } catch {}
    }
    this._ambientNodes = [];
    if (this._ambientMaster) {
      try { this._ambientMaster.disconnect(); } catch {}
      this._ambientMaster = null;
    }
  }

  _startAmbientGraph(trackId) {
    this._stopAmbientGraph();
    const ctx = this._getContext({ ignoreEnabled: true });
    if (!ctx) return;

    const master = ctx.createGain();
    const level = Math.max(0.05, this._volume * 0.22);
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(level, ctx.currentTime + 0.45);
    master.connect(ctx.destination);
    this._ambientMaster = master;

    if (trackId === 'neon-rain') {
      const sampleRate = ctx.sampleRate || 44100;
      const length = sampleRate * 3;
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1150;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 190;

      src.connect(lp);
      lp.connect(hp);
      hp.connect(master);
      src.start();
      this._ambientNodes.push(src, lp, hp);
      return;
    }

    if (trackId === 'starlight-drift') {
      const freqs = [110, 164.81, 220.4, 329.63];
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 540;

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.11;
      lfoGain.gain.value = 210;
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);
      lfo.start();
      lp.connect(master);
      this._ambientNodes.push(lp, lfo, lfoGain);

      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        g.gain.value = idx === 0 ? 0.28 : 0.16;
        osc.connect(g);
        g.connect(lp);
        osc.start();
        this._ambientNodes.push(osc, g);
      });
      return;
    }

    // Default: obsidian-lofi gentle Rhodes chord loop
    const chords = [
      [261.63, 329.63, 392.00, 493.88], // Cmaj7
      [220.00, 261.63, 329.63, 392.00], // Am7
      [174.61, 220.00, 261.63, 329.63], // Fmaj7
      [196.00, 246.94, 293.66, 392.00]  // G6
    ];
    let step = 0;

    const triggerChord = () => {
      if (!this._ambientPlaying || !this._ambientMaster) return;
      const chord = chords[step % chords.length];
      step += 1;
      const now = ctx.currentTime;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(920, now);
      lp.connect(this._ambientMaster);

      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.04);
        env.gain.setValueAtTime(0.0001, now + i * 0.04);
        env.gain.exponentialRampToValueAtTime(0.18, now + i * 0.04 + 0.35);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);
        osc.connect(env);
        env.connect(lp);
        osc.start(now + i * 0.04);
        osc.stop(now + 3.7);
      });
    };

    triggerChord();
    this._ambientTimer = setInterval(triggerChord, 3800);
  }

  playAmbient(index = this._ambientTrackIndex) {
    const safeIdx = ((Number(index) || 0) % AMBIENT_TRACKS.length + AMBIENT_TRACKS.length) % AMBIENT_TRACKS.length;
    this._ambientTrackIndex = safeIdx;
    this._ambientPlaying = true;
    const track = AMBIENT_TRACKS[safeIdx];
    this._startAmbientGraph(track.id);
    this._emitAmbientState();
  }

  pauseAmbient() {
    this._ambientPlaying = false;
    this._stopAmbientGraph();
    this._emitAmbientState();
  }

  toggleAmbient() {
    if (this._ambientPlaying) {
      this.pauseAmbient();
    } else {
      this.playAmbient(this._ambientTrackIndex);
    }
    return this._ambientPlaying;
  }

  nextAmbientTrack() {
    const nextIdx = (this._ambientTrackIndex + 1) % AMBIENT_TRACKS.length;
    this._ambientTrackIndex = nextIdx;
    if (this._ambientPlaying) {
      this.playAmbient(nextIdx);
    } else {
      this._emitAmbientState();
    }
  }

  prevAmbientTrack() {
    const prevIdx = (this._ambientTrackIndex - 1 + AMBIENT_TRACKS.length) % AMBIENT_TRACKS.length;
    this._ambientTrackIndex = prevIdx;
    if (this._ambientPlaying) {
      this.playAmbient(prevIdx);
    } else {
      this._emitAmbientState();
    }
  }
}

const soundEngine = new SoundEngine();
if (typeof window !== 'undefined') {
  window.VaultSound = soundEngine;
}
export default soundEngine;
