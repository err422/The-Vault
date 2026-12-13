import settingsManager from '../SettingsManager.js';
import { HOLIDAY_PROCEDURAL_BEATS } from './catalog.js';

class _Mixin {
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

    const triggerCelestaBell = (time, freq) => {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const env = ctx.createGain();
      const oEnv = ctx.createGain();
      osc.type = 'sine';
      overtone.type = 'triangle';
      const targetFreq = freq * 2;
      osc.frequency.setValueAtTime(targetFreq, time);
      overtone.frequency.setValueAtTime(targetFreq * 2, time);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.052, time + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0008, time + 0.58);
      oEnv.gain.setValueAtTime(0.0001, time);
      oEnv.gain.linearRampToValueAtTime(0.018, time + 0.008);
      oEnv.gain.exponentialRampToValueAtTime(0.0005, time + 0.24);
      osc.connect(env);
      overtone.connect(oEnv);
      env.connect(bus);
      oEnv.connect(bus);
      osc.start(time);
      overtone.start(time);
      osc.stop(time + 0.62);
      overtone.stop(time + 0.28);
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
      if (beatTrack.celesta && (barStep === 2 || barStep === 6 || barStep === 11 || barStep === 14)) {
        const chord = beatTrack.chords[barIdx];
        const noteIdx = (barIdx + (barStep === 2 ? 2 : barStep === 6 ? 3 : barStep === 11 ? 1 : 0)) % chord.length;
        triggerCelestaBell(now, chord[noteIdx]);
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

  isCozyHearthActive() {
    const curId = this._currentTrack?.id || '';
    const isWinterBeat = curId === 'beat-winter-hearth' || curId === 'beat-snowfall-nocturne';
    return Boolean(this._isPlaying && isWinterBeat && this._ambientEnabled && (this._ambientLevels.fireplace || 0) >= 35);
  }

  startCozyHearthPreset() {
    this.init();
    const hearthBeat = HOLIDAY_PROCEDURAL_BEATS[0];
    this._ambientLevels = {
      rain: 8,
      vinyl: 32,
      fireplace: 70,
      brown: 0
    };
    settingsManager.set('musicAmbientLevels', { ...this._ambientLevels }, { silent: true });
    this.setAmbientEnabled(true);
    this.playTrack(hearthBeat, { queue: HOLIDAY_PROCEDURAL_BEATS });
    return true;
  }

  toggleCozyHearthPreset() {
    if (this.isCozyHearthActive()) {
      this.pause();
      this.setAmbientEnabled(false);
      return false;
    }
    return this.startCozyHearthPreset();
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

}

export function attachProceduralAndAmbient(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    const desc = Object.getOwnPropertyDescriptor(_Mixin.prototype, key);
    if (desc) Object.defineProperty(TargetClass.prototype, key, desc);
  }
}
