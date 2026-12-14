/**
 * ============================================================================
 *  LiveWallpaperEngine.js — Unified WebGL Shader, Living Photo & Video Engine
 * ============================================================================
 *  Renders:
 *   1. All 11 Full-Scene WebGL GPU Live Wallpapers (zero 2D JS shapes)
 *   2. Living Photo Layer (compositor-only damped parallax + gentle breathing)
 *   3. Custom looping MP4/WebM video wallpapers
 *   4. Shared Single-Context Live Thumbnail Previewer for Settings Gallery
 *
 *  Features:
 *   - Adaptive 'auto' GPU scaling (+ manual 'eco', 'balanced', 'ultra')
 *   - Subtle pointer/touch light drift + click/tap ripple pulses
 *   - Smooth 220ms scene crossfade & WebGL context-loss recovery
 *   - Frame-retention Auto-Pause when a window is maximized, tab is hidden,
 *     or Reduced Motion / Potato Mode is active (0% idle CPU/GPU)
 * ============================================================================
 */

import Store from '../../../core/Store.js';
import settingsManager, {
  WALLPAPERS,
  sanitizeWallpaperUrl,
  isVideoWallpaperUrl
} from '../../../core/SettingsManager.js';
import {
  LIVE_SHADERS,
  resolveLiveSceneId,
  compileShaderProgram
} from '../../WallpaperShaders.js';
import musicEngine from '../../../core/MusicEngine.js';

import { QUALITY_SPECS, MAX_RIPPLES, clamp, readAccentRgb, detectInitialAutoDpr } from './helpers.js';

class _Mixin {
  _readFromSettings() {
    const customUrl = sanitizeWallpaperUrl(settingsManager.get('customWallpaperUrl') || '');
    const wpId = settingsManager.get('wallpaper') || 'live-liquid-obsidian';
    const wpObj = WALLPAPERS.find((w) => w.id === wpId) || WALLPAPERS[0];

    this._speed = clamp(Number(settingsManager.get('liveWallpaperSpeed') ?? 1.0) || 1.0, 0.4, 2.0);
    const rawQual = settingsManager.get('liveWallpaperQuality') || 'auto';
    const prevQual = this._quality;
    this._quality = QUALITY_SPECS[rawQual] ? rawQual : 'auto';
    this._autoPause = settingsManager.get('liveWallpaperAutoPause') !== false;
    this._matchAccent = settingsManager.get('liveWallpaperMatchAccent') !== false;
    this._livingMotionEnabled = settingsManager.get('livingPhotoMotion') !== false;
    this._audioReactEnabled = Boolean(settingsManager.get('bgVisualizerEnabled')) && (settingsManager.get('bgVisualizerReactShaders') !== false);
    this._audioIntensity = clamp((Number(settingsManager.get('bgVisualizerIntensity') ?? 70) || 70) / 100, 0.2, 1.0);
    this._reducedMotion = Boolean(settingsManager.get('reducedMotion')) || Boolean(settingsManager.get('potatoMode'));
    this._accent = readAccentRgb();

    let nextMode = 'none';
    let nextScene = null;
    let nextVideoUrl = '';
    let nextPhotoUrl = '';

    if (customUrl && isVideoWallpaperUrl(customUrl)) {
      nextMode = 'video';
      nextVideoUrl = customUrl;
    } else if (customUrl) {
      nextMode = 'photo';
      nextPhotoUrl = customUrl;
    } else if (wpObj && wpObj.kind === 'live' && wpObj.sceneId) {
      const resolved = resolveLiveSceneId(wpObj.sceneId);
      if (resolved) {
        nextMode = 'live';
        nextScene = resolved;
      }
    } else if (wpObj && wpObj.kind === 'artwork' && wpObj.value) {
      nextMode = 'photo';
      nextPhotoUrl = wpObj.value;
    }

    const modeChanged = nextMode !== this._mode;
    const sceneChanged = nextScene !== this._sceneId;
    const videoChanged = nextVideoUrl !== this._videoUrl;
    const photoChanged = nextPhotoUrl !== this._livingUrl;

    this._mode = nextMode;
    this._sceneId = nextScene;

    // Anti-banding micro-dither overlay strictly for static CSS gradients
    if (this._host) {
      this._host.classList.toggle('vault-desktop--dither', nextMode === 'none');
    }

    if (nextMode === 'video') {
      this._hideGlCanvas();
      this._hideLivingPhoto();
      if (videoChanged || !this._videoEl) {
        this._mountVideo(nextVideoUrl);
      } else if (this._videoEl) {
        this._videoEl.playbackRate = this._speed;
      }
    } else if (nextMode === 'photo') {
      this._teardownVideo();
      this._hideGlCanvas();
      this._showLivingPhoto(nextPhotoUrl, photoChanged || modeChanged);
    } else if (nextMode === 'live') {
      this._teardownVideo();
      this._hideLivingPhoto();
      if (this._initWebGL()) {
        if (this._glCanvas) {
          this._glCanvas.style.display = 'block';
          if (sceneChanged || modeChanged) {
            // Subtle crossfade when swapping live scenes
            this._glCanvas.style.opacity = '0.35';
            requestAnimationFrame(() => {
              if (this._glCanvas && this._mode === 'live' && !this._glLost) {
                this._glCanvas.style.opacity = '1';
              }
            });
          } else {
            this._glCanvas.style.opacity = '1';
          }
        }
        if (prevQual !== this._quality || modeChanged) {
          this._frameTimes = [];
          this._handleResize();
        }
        if (sceneChanged || modeChanged) {
          this._ripples = [];
          this._staticRendered = false;
        }
      } else {
        this._hideGlCanvas();
      }
    } else {
      this._teardownVideo();
      this._hideGlCanvas();
      this._hideLivingPhoto();
    }

    this._syncLoop();
  }

  _hideGlCanvas() {
    if (!this._glCanvas) return;
    this._glCanvas.style.opacity = '0';
    this._glCanvas.style.display = 'none';
  }

  _showLivingPhoto(url, changed) {
    if (!this._livingEl) return;
    this._livingUrl = url;
    this._livingActive = true;
    this._livingEl.style.display = 'block';
    if (changed) {
      this._livingEl.style.backgroundImage = `url("${url}")`;
      this._livingEl.style.opacity = '0.4';
      requestAnimationFrame(() => {
        if (this._livingEl && this._livingActive) {
          this._livingEl.style.opacity = '1';
        }
      });
    } else {
      this._livingEl.style.opacity = '1';
    }
    if (!this._livingMotionEnabled || this._reducedMotion) {
      this._livingEl.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
      this._livingEl.style.inset = '0';
      this._livingEl.style.width = '100%';
      this._livingEl.style.height = '100%';
    } else {
      this._livingEl.style.inset = '-3.5%';
      this._livingEl.style.width = '107%';
      this._livingEl.style.height = '107%';
    }
  }

  _hideLivingPhoto() {
    if (!this._livingEl) return;
    this._livingActive = false;
    this._livingUrl = '';
    this._livingEl.style.opacity = '0';
    this._livingEl.style.display = 'none';
    this._livingEl.style.backgroundImage = '';
    this._livingEl.style.transform = '';
  }

  _mountVideo(url) {
    this._teardownVideo();
    if (!this._layer || !url) return;
    this._videoUrl = url;
    this._videoFailed = false;

    const video = document.createElement('video');
    video.className = 'vault-live-wallpaper-video';
    video.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;opacity:0;transition:opacity 240ms ease;';
    video.muted = true;
    video.loop = true;
    video.autoplay = true;
    video.playsInline = true;
    video.setAttribute('muted', '');
    video.setAttribute('loop', '');
    video.setAttribute('playsinline', '');
    video.preload = 'auto';
    video.playbackRate = this._speed;

    video.addEventListener('canplay', () => {
      if (this._videoEl !== video) return;
      video.style.opacity = '1';
      this._syncVideoPlayback();
    });

    video.addEventListener('error', () => {
      if (this._videoEl !== video) return;
      this._videoFailed = true;
      video.style.opacity = '0';
      Store.emit('live-wallpaper:videoError', { url });
    });

    video.src = url;
    this._layer.appendChild(video);
    this._videoEl = video;
  }

  _teardownVideo() {
    if (this._videoEl) {
      try {
        this._videoEl.pause();
        this._videoEl.removeAttribute('src');
        this._videoEl.load();
      } catch {
        // Ignore teardown errors
      }
      this._videoEl.remove();
      this._videoEl = null;
    }
    this._videoUrl = '';
    this._videoFailed = false;
  }

  _checkMaximizedWindows() {
    const mode = document.documentElement.dataset.shellMode;
    if (mode === 'phone' || mode === 'tablet') {
      this._hasMaximizedWindow = false;
      this._syncLoop();
      return;
    }
    const wins = Store.getState('windows') || {};
    const vpArea = Math.max(1, (window.innerWidth || 1280) * (window.innerHeight || 720));
    let hasHeavyCover = false;
    let combinedArea = 0;
    for (const id of Object.keys(wins)) {
      const w = wins[id];
      if (!w || w.state === 'minimized') continue;
      if (w.state === 'maximized') {
        hasHeavyCover = true;
        break;
      }
      const b = w.bounds;
      if (b && b.width > 0 && b.height > 0) {
        const area = b.width * b.height;
        combinedArea += area;
        // Pause background WebGL shader when a large window (e.g. Browser or Settings)
        // already covers most of the viewport so GPU stays free for foreground apps.
        if (area / vpArea >= 0.58 || combinedArea / vpArea >= 0.72) {
          hasHeavyCover = true;
          break;
        }
      }
    }
    if (hasHeavyCover !== this._hasMaximizedWindow) {
      this._hasMaximizedWindow = hasHeavyCover;
      this._syncLoop();
    }
  }

  _shouldPause() {
    if (document.hidden) return true;
    if (this._reducedMotion) return true;
    if (document.body.classList.contains('vault-custom-wallpaper-active')) return true;
    if (this._autoPause && (this._hasMaximizedWindow || document.body.classList.contains('os-window-maximized') || document.body.classList.contains('os-game-active'))) return true;
    return false;
  }

  _syncVideoPlayback() {
    if (!this._videoEl || this._videoFailed) return;
    this._videoEl.playbackRate = this._speed;
    if (this._shouldPause()) {
      try { this._videoEl.pause(); } catch { /* noop */ }
    } else {
      const p = this._videoEl.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  }

}

export function attachMediaSources(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(TargetClass.prototype, key, Object.getOwnPropertyDescriptor(_Mixin.prototype, key));
  }
}
