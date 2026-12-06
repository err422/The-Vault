/**
 * ============================================================================
 *  SoundEngine.js — Zero-Asset Synthesized UI Audio for VaultOS
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  Why ship 4MB of .mp3 click files that break when someone goes offline when
 *  we can literally synthesize crisp obsidian clicks, toggles, snaps, and
 *  chimes straight out of thin air using the Web Audio API?
 *
 *  PLAIN-ENGLISH WORKAROUND RECAP:
 *  Browsers lock AudioContext until the user clicks or presses a key. So we
 *  lazily create/resume the context inside play() and swallow autoplay errors
 *  silently instead of spamming red warnings in DevTools.
 *
 *  FUTURE-YOU TODO:
 *  - Add optional "Mechanical Keyboard" click pack if people ever ask for it.
 * ============================================================================
 */

class SoundEngine {
  constructor() {
    this._ctx = null;
    this._enabled = true;
    this._volume = 0.55;
    this._dnd = false;
  }

  configure({ enabled, volume, dnd } = {}) {
    if (typeof enabled === 'boolean') this._enabled = enabled;
    if (typeof volume === 'number' && Number.isFinite(volume)) {
      this._volume = Math.max(0, Math.min(1, volume / 100));
    }
    if (typeof dnd === 'boolean') this._dnd = dnd;
  }

  _getContext() {
    if (!this._enabled || this._volume <= 0.005) return null;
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
      // Comedic little descending boop when entering Potato Mode
      this._tone({ freq: 360, endFreq: 190, duration: 0.12, type: 'square', gain: 0.07 });
    } else {
      this.playUnlock();
    }
  }
}

const soundEngine = new SoundEngine();
if (typeof window !== 'undefined') {
  window.VaultSound = soundEngine;
}
export default soundEngine;
