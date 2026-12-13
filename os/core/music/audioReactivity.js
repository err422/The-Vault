/** Real-time FFT frequency analysis and beat energy extractor. */

class _Mixin {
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

}

export function attachAudioReactivity(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    const desc = Object.getOwnPropertyDescriptor(_Mixin.prototype, key);
    if (desc) Object.defineProperty(TargetClass.prototype, key, desc);
  }
}
