import store from '../Store.js';
import settingsManager from '../SettingsManager.js';
import musicLibraryDB from '../MusicLibraryDB.js';
import { EQ_PRESETS, PROCEDURAL_BEATS, RADIO_STATIONS } from './catalog.js';
import { parseExternalMusicUrl, parseCustomRadioUrl } from './urlParsers.js';

class _Mixin {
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

export function attachPlaybackAndLibrary(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    const desc = Object.getOwnPropertyDescriptor(_Mixin.prototype, key);
    if (desc) Object.defineProperty(TargetClass.prototype, key, desc);
  }
}
