import { EQ_BANDS_META } from './catalog.js';

class _Mixin {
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

}

export function attachAudioGraph(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    const desc = Object.getOwnPropertyDescriptor(_Mixin.prototype, key);
    if (desc) Object.defineProperty(TargetClass.prototype, key, desc);
  }
}
