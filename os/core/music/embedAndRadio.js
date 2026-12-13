import { _loadScriptOnce } from './urlParsers.js';
import { MUSIC_ARTWORK } from './catalog.js';

class _Mixin {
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

}

export function attachEmbedAndRadio(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    const desc = Object.getOwnPropertyDescriptor(_Mixin.prototype, key);
    if (desc) Object.defineProperty(TargetClass.prototype, key, desc);
  }
}
