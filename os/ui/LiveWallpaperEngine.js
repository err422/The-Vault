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

import Store from '../core/Store.js';
import settingsManager, {
  WALLPAPERS,
  sanitizeWallpaperUrl,
  isVideoWallpaperUrl
} from '../core/SettingsManager.js';
import {
  LIVE_SHADERS,
  resolveLiveSceneId,
  compileShaderProgram
} from './WallpaperShaders.js';
import musicEngine from '../core/MusicEngine.js';

const QUALITY_SPECS = {
  auto:     { minFrameMs: 16, dprCap: 1.75 },
  eco:      { minFrameMs: 40, dprCap: 0.75 },
  balanced: { minFrameMs: 24, dprCap: 1.15 },
  ultra:    { minFrameMs: 15, dprCap: 2.0  }
};

const MAX_RIPPLES = 4;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function readAccentRgb() {
  const styles = getComputedStyle(document.documentElement);
  const raw = styles.getPropertyValue('--vault-accent-rgb').trim();
  if (raw) {
    const parts = raw.split(',').map((n) => parseInt(n.trim(), 10));
    if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
      return [parts[0] / 255, parts[1] / 255, parts[2] / 255];
    }
  }
  return [139 / 255, 92 / 255, 246 / 255];
}

function detectInitialAutoDpr() {
  const nativeDpr = window.devicePixelRatio || 1;
  const cores = navigator.hardwareConcurrency || 4;
  const isTouch = window.matchMedia?.('(pointer: coarse)')?.matches || false;
  if (isTouch) return clamp(nativeDpr * 0.65, 0.85, 1.25);
  if (cores <= 4) return clamp(nativeDpr * 0.75, 0.9, 1.25);
  return clamp(nativeDpr, 1.0, 1.65);
}

class LiveWallpaperEngine {
  constructor() {
    this._host = null;
    this._layer = null;
    this._glCanvas = null;
    this._gl = null;
    this._quadBuf = null;
    this._programs = new Map();
    this._glLost = false;
    this._glUnavailable = false;

    this._livingEl = null;
    this._livingUrl = '';
    this._livingActive = false;
    this._livingMotionEnabled = true;

    this._videoEl = null;
    this._videoUrl = '';
    this._videoFailed = false;

    this._mode = 'none'; // 'none' | 'live' | 'video' | 'photo'
    this._sceneId = null;
    this._speed = 1.0;
    this._quality = 'auto';
    this._autoDpr = 1.15;
    this._frameTimes = [];
    this._autoPause = true;
    this._matchAccent = true;
    this._reducedMotion = false;
    this._hasMaximizedWindow = false;

    this._raf = 0;
    this._lastNow = 0;
    this._lastDraw = 0;
    this._elapsed = 0;
    this._width = 0;
    this._height = 0;
    this._renderScale = 1;
    this._staticRendered = false;

    this._accent = [139 / 255, 92 / 255, 246 / 255];

    // Smoothly damped pointer/touch light drift (normalized 0..1)
    this._pointerX = 0.5;
    this._pointerY = 0.5;
    this._smoothX = 0.5;
    this._smoothY = 0.5;
    this._ripples = [];
    this._rippleUniformData = new Float32Array(MAX_RIPPLES * 4);
    this._audioReactEnabled = false;
    this._audioIntensity = 0.7;
    this._audioFrame = { bass: 0, mid: 0, treble: 0, beatPulse: 0, beatHit: false, active: false };
    this._lastAudioRippleAt = 0;

    // Shared single-context live thumbnail previewer for Settings Gallery
    this._previewGlCanvas = null;
    this._previewGl = null;
    this._previewQuadBuf = null;
    this._previewPrograms = new Map();
    this._previewTiles = [];
    this._previewObserver = null;
    this._previewVisibleSet = new Set();
    this._previewRaf = 0;
    this._previewLastDraw = 0;
    this._previewStartTime = 0;

    this._unsubs = [];
    this._onResize = this._handleResize.bind(this);
    this._onVisibility = this._syncLoop.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onContextLost = this._handleContextLost.bind(this);
    this._onContextRestored = this._handleContextRestored.bind(this);
    this._tick = this._frame.bind(this);
  }

  mount(desktopRoot) {
    if (!desktopRoot) return;
    if (this._layer && this._layer.isConnected && this._host === desktopRoot) {
      this._readFromSettings();
      return;
    }

    this.destroy();
    this._host = desktopRoot;
    this._autoDpr = detectInitialAutoDpr();

    const layer = document.createElement('div');
    layer.className = 'vault-live-wallpaper-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;overflow:hidden;';

    const glCanvas = document.createElement('canvas');
    glCanvas.className = 'vault-live-wallpaper-webgl';
    glCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:none;opacity:0;transition:opacity 220ms cubic-bezier(0.16, 1, 0.3, 1);';

    const livingEl = document.createElement('div');
    livingEl.className = 'vault-living-photo';
    livingEl.style.cssText = 'position:absolute;inset:-4%;width:108%;height:108%;background-size:cover;background-position:center;background-repeat:no-repeat;display:none;opacity:0;will-change:transform,opacity;transition:opacity 240ms cubic-bezier(0.16, 1, 0.3, 1);';

    layer.appendChild(livingEl);
    layer.appendChild(glCanvas);
    desktopRoot.insertBefore(layer, desktopRoot.firstChild);

    this._layer = layer;
    this._glCanvas = glCanvas;
    this._livingEl = livingEl;

    glCanvas.addEventListener('webglcontextlost', this._onContextLost, false);
    glCanvas.addEventListener('webglcontextrestored', this._onContextRestored, false);

    window.addEventListener('resize', this._onResize, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibility);
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('pointerdown', this._onPointerDown, { passive: true });

    this._unsubs.push(Store.on('settings:changed', ({ key }) => {
      if (
        key === null ||
        key === 'wallpaper' ||
        key === 'customWallpaperUrl' ||
        key === 'liveWallpaperSpeed' ||
        key === 'liveWallpaperQuality' ||
        key === 'liveWallpaperAutoPause' ||
        key === 'liveWallpaperMatchAccent' ||
        key === 'livingPhotoMotion' ||
        key === 'bgVisualizerEnabled' ||
        key === 'bgVisualizerReactShaders' ||
        key === 'bgVisualizerIntensity' ||
        key === 'reducedMotion' ||
        key === 'potatoMode' ||
        key === 'accent' ||
        key === 'customAccentHex' ||
        key === 'theme'
      ) {
        this._readFromSettings();
      }
    }));

    this._unsubs.push(Store.on('state:windows', () => this._checkMaximizedWindows()));
    this._unsubs.push(Store.on('shell:modeChanged', () => {
      this._checkMaximizedWindows();
      this._handleResize();
    }));

    this._handleResize();
    this._checkMaximizedWindows();
    this._readFromSettings();
  }

  _initWebGL() {
    if (this._gl || this._glUnavailable || !this._glCanvas) return Boolean(this._gl);
    try {
      const gl = this._glCanvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false
      }) || this._glCanvas.getContext('experimental-webgl', { alpha: false, depth: false });

      if (!gl) {
        this._glUnavailable = true;
        return false;
      }

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

      this._gl = gl;
      this._quadBuf = buf;
      this._programs.clear();
      this._glLost = false;
      return true;
    } catch {
      this._glUnavailable = true;
      return false;
    }
  }

  _getProgram(sceneId) {
    if (!this._gl || this._glLost) return null;
    if (this._programs.has(sceneId)) return this._programs.get(sceneId);
    const src = LIVE_SHADERS[sceneId];
    if (!src) return null;
    const compiled = compileShaderProgram(this._gl, src);
    if (compiled) {
      this._programs.set(sceneId, compiled);
    }
    return compiled;
  }

  _handleContextLost(e) {
    e.preventDefault();
    this._glLost = true;
    this._stopLoop();
    if (this._glCanvas) {
      this._glCanvas.style.opacity = '0';
    }
  }

  _handleContextRestored() {
    this._glLost = false;
    this._gl = null;
    this._quadBuf = null;
    this._programs.clear();
    if (this._mode === 'live' && this._initWebGL()) {
      this._handleResize();
      this._staticRendered = false;
      if (this._glCanvas) this._glCanvas.style.opacity = '1';
      this._syncLoop();
    }
  }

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
    if (this._autoPause && this._hasMaximizedWindow) return true;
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

  _targetDpr() {
    const nativeDpr = window.devicePixelRatio || 1;
    if (this._quality === 'auto') {
      return clamp(Math.min(nativeDpr, this._autoDpr), 0.65, 2.0);
    }
    const spec = QUALITY_SPECS[this._quality] || QUALITY_SPECS.balanced;
    return Math.min(nativeDpr, spec.dprCap);
  }

  _handleResize() {
    if (!this._host || !this._glCanvas) return;
    const rect = this._host.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));
    const dpr = this._targetDpr();

    this._width = w;
    this._height = h;
    this._renderScale = dpr;

    const targetW = Math.max(1, Math.round(w * dpr));
    const targetH = Math.max(1, Math.round(h * dpr));
    if (this._glCanvas.width !== targetW || this._glCanvas.height !== targetH) {
      this._glCanvas.width = targetW;
      this._glCanvas.height = targetH;
      if (this._gl && !this._glLost) {
        this._gl.viewport(0, 0, targetW, targetH);
      }
    }

    if (this._mode === 'live' && this._shouldPause()) {
      this._renderShaderFrame(this._elapsed);
    }
  }

  _handlePointerMove(e) {
    if (this._mode !== 'live' && !(this._mode === 'photo' && this._livingMotionEnabled)) return;
    if (!this._width || !this._height) return;
    this._pointerX = clamp(e.clientX / this._width, 0, 1);
    this._pointerY = clamp(e.clientY / this._height, 0, 1);
  }

  _handlePointerDown(e) {
    if (this._mode !== 'live' || this._shouldPause()) return;
    const target = e.target;
    if (target && target.closest && target.closest('.vault-window, .vault-dock, .vault-topbar, .vts-statusbar, .vts-dock, .vts-sheet, .vts-homebar')) {
      return;
    }
    if (!this._width || !this._height) return;
    const nx = clamp(e.clientX / this._width, 0, 1);
    const ny = clamp(1.0 - e.clientY / this._height, 0, 1);
    this._ripples.push({ x: nx, y: ny, age: 0, strength: 1.0 });
    if (this._ripples.length > MAX_RIPPLES) this._ripples.shift();
  }

  _syncLoop() {
    if (this._mode === 'video') {
      this._stopLoop();
      this._syncVideoPlayback();
      return;
    }

    if (this._mode === 'photo') {
      if (!this._livingMotionEnabled || this._shouldPause()) {
        this._stopLoop();
        if (this._livingEl && (!this._livingMotionEnabled || this._reducedMotion)) {
          this._livingEl.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
        }
        return;
      }
      if (!this._raf) {
        this._lastNow = performance.now();
        this._lastDraw = 0;
        this._raf = requestAnimationFrame(this._tick);
      }
      return;
    }

    if (this._mode !== 'live' || !this._sceneId || !this._gl || this._glLost) {
      this._stopLoop();
      return;
    }

    if (this._shouldPause()) {
      this._stopLoop();
      if (!this._staticRendered) {
        this._renderShaderFrame(this._elapsed);
        this._staticRendered = true;
      }
      return;
    }

    this._staticRendered = false;
    if (!this._raf) {
      this._lastNow = performance.now();
      this._lastDraw = 0;
      this._raf = requestAnimationFrame(this._tick);
    }
  }

  _stopLoop() {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = 0;
    }
  }

  _updateAutoDpr(frameMs) {
    if (this._quality !== 'auto') return;
    this._frameTimes.push(frameMs);
    if (this._frameTimes.length < 45) return;
    let sum = 0;
    for (let i = 0; i < this._frameTimes.length; i++) sum += this._frameTimes[i];
    const avg = sum / this._frameTimes.length;
    this._frameTimes.length = 0;

    const nativeCap = Math.min(window.devicePixelRatio || 1, 1.85);
    let next = this._autoDpr;
    if (avg > 29 && next > 0.68) {
      next = Math.max(0.65, +(next - 0.15).toFixed(2));
    } else if (avg < 13.5 && next < nativeCap - 0.05) {
      next = Math.min(nativeCap, +(next + 0.10).toFixed(2));
    }
    if (Math.abs(next - this._autoDpr) >= 0.04) {
      this._autoDpr = next;
      this._handleResize();
    }
  }

  _frame(now) {
    this._raf = 0;
    if (this._shouldPause()) return;

    const spec = QUALITY_SPECS[this._quality] || QUALITY_SPECS.auto;
    const sinceLast = now - this._lastDraw;
    if (this._lastDraw && sinceLast < spec.minFrameMs) {
      this._raf = requestAnimationFrame(this._tick);
      return;
    }

    const rawDt = Math.min(0.08, Math.max(0.001, (now - this._lastNow) / 1000));
    this._lastNow = now;
    this._lastDraw = now;
    // Sample live real-FFT audio reactivity when enabled & real audio is flowing
    if (this._audioReactEnabled && !this._reducedMotion) {
      const af = musicEngine.getAudioReactivityFrame();
      const s = this._audioIntensity;
      const isReal = Boolean(af.realFft && af.active);
      this._audioFrame = {
        bass: isReal ? af.bass * s : 0,
        mid: isReal ? af.mid * s : 0,
        treble: isReal ? af.treble * s : 0,
        beatPulse: isReal ? af.beatPulse * s : 0,
        beatHit: Boolean(isReal && af.beatHit),
        active: isReal
      };
      if (this._mode === 'live' && this._audioFrame.beatHit && this._audioFrame.bass > 0.20 && (now - this._lastAudioRippleAt) > 320) {
        this._lastAudioRippleAt = now;
        this._ripples.push({
          x: 0.36 + Math.random() * 0.28,
          y: 0.34 + Math.random() * 0.30,
          age: 0,
          strength: clamp(0.32 + this._audioFrame.beatPulse * 0.48, 0.22, 0.80)
        });
        if (this._ripples.length > MAX_RIPPLES) this._ripples.shift();
      }
    } else {
      this._audioFrame = { bass: 0, mid: 0, treble: 0, beatPulse: 0, beatHit: false, active: false };
    }

    const audioSpeedBoost = this._audioFrame.active
      ? (1 + this._audioFrame.bass * 0.6 + this._audioFrame.beatPulse * 0.5)
      : 1;
    this._elapsed += rawDt * this._speed * audioSpeedBoost;

    // Smoothly damp pointer/touch drift
    const damp = 1 - Math.exp(-rawDt * 4.5);
    this._smoothX += (this._pointerX - this._smoothX) * damp;
    this._smoothY += (this._pointerY - this._smoothY) * damp;

    if (this._mode === 'photo') {
      this._renderLivingPhotoFrame(this._elapsed);
      this._raf = requestAnimationFrame(this._tick);
      return;
    }

    if (this._mode !== 'live' || !this._gl || this._glLost) return;

    for (let i = this._ripples.length - 1; i >= 0; i--) {
      this._ripples[i].age += rawDt;
      if (this._ripples[i].age > 2.4) this._ripples.splice(i, 1);
    }

    const t0 = performance.now();
    this._renderShaderFrame(this._elapsed);
    const drawMs = performance.now() - t0;
    this._updateAutoDpr(Math.max(drawMs, sinceLast));

    this._raf = requestAnimationFrame(this._tick);
  }

  _renderLivingPhotoFrame(t) {
    if (!this._livingEl || !this._livingActive) return;
    const px = (0.5 - this._smoothX) * 18;
    const py = (0.5 - this._smoothY) * 12;
    const breathX = Math.sin(t * 0.18) * 4.5;
    const breathY = Math.cos(t * 0.14) * 3.0;
    const audioZoom = this._audioFrame.active
      ? (this._audioFrame.bass * 0.016 + this._audioFrame.beatPulse * 0.014)
      : 0;
    const scale = 1.032 + Math.sin(t * 0.11) * 0.014 + audioZoom;
    this._livingEl.style.transform = `translate3d(${(px + breathX).toFixed(2)}px, ${(py + breathY).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
  }

  _renderShaderFrame(t) {
    const gl = this._gl;
    if (!gl || this._glLost || !this._sceneId) return;
    const entry = this._getProgram(this._sceneId);
    if (!entry) return;

    const { program, locs } = entry;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this._quadBuf);
    if (locs.pos >= 0) {
      gl.enableVertexAttribArray(locs.pos);
      gl.vertexAttribPointer(locs.pos, 2, gl.FLOAT, false, 0, 0);
    }

    const nowDate = new Date();
    const hourFloat = nowDate.getHours() + nowDate.getMinutes() / 60 + nowDate.getSeconds() / 3600;

    if (locs.res) gl.uniform2f(locs.res, this._glCanvas.width, this._glCanvas.height);
    if (locs.time) gl.uniform1f(locs.time, t);
    if (locs.mouse) gl.uniform2f(locs.mouse, this._smoothX, this._smoothY);
    if (locs.accent) gl.uniform3f(locs.accent, this._accent[0], this._accent[1], this._accent[2]);
    if (locs.tint) gl.uniform1f(locs.tint, this._matchAccent ? 1.0 : 0.0);
    if (locs.hour) gl.uniform1f(locs.hour, hourFloat);
    if (locs.intensity) gl.uniform1f(locs.intensity, 1.0 + (this._audioFrame.bass * 0.18 + this._audioFrame.beatPulse * 0.22));
    if (locs.audio) {
      gl.uniform4f(
        locs.audio,
        this._audioFrame.bass || 0,
        this._audioFrame.mid || 0,
        this._audioFrame.treble || 0,
        this._audioFrame.beatPulse || 0
      );
    }

    if (locs.ripples) {
      this._rippleUniformData.fill(0);
      for (let i = 0; i < Math.min(MAX_RIPPLES, this._ripples.length); i++) {
        const rp = this._ripples[i];
        this._rippleUniformData[i * 4]     = rp.x;
        this._rippleUniformData[i * 4 + 1] = rp.y;
        this._rippleUniformData[i * 4 + 2] = rp.age;
        this._rippleUniformData[i * 4 + 3] = rp.strength;
      }
      gl.uniform4fv(locs.ripples, this._rippleUniformData);
    }

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // ==========================================================================
  //  ON-DEMAND SINGLE-CONTEXT LIVE THUMBNAIL PREVIEWER (Settings Gallery)
  //  Zero WebGL contexts or shader compilations on Settings open — live tiles
  //  render their crisp CSS gradient immediately and animate ONLY the single
  //  tile the user hovers or focuses, reusing one tiny offscreen GL context.
  // ==========================================================================
  _ensurePreviewGl() {
    if (this._previewGl && this._previewGlCanvas) return this._previewGl;
    const offscreen = document.createElement('canvas');
    offscreen.width = 192;
    offscreen.height = 120;
    let gl = null;
    try {
      gl = offscreen.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'low-power',
        preserveDrawingBuffer: true
      }) || offscreen.getContext('experimental-webgl', { alpha: false, depth: false, preserveDrawingBuffer: true });
    } catch {
      gl = null;
    }
    if (!gl) return null;

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.viewport(0, 0, offscreen.width, offscreen.height);

    this._previewGlCanvas = offscreen;
    this._previewGl = gl;
    this._previewQuadBuf = quad;
    if (!this._previewRippleZeros) {
      this._previewRippleZeros = new Float32Array(MAX_RIPPLES * 4);
    }
    return gl;
  }

  _stopPreviewLoop() {
    if (this._previewRaf) {
      cancelAnimationFrame(this._previewRaf);
      this._previewRaf = 0;
    }
    this._activePreviewTile = null;
  }

  attachPreviewTiles(containerEl) {
    this._unbindPreviewListeners();
    this._stopPreviewLoop();
    if (!containerEl) return;

    const canvases = Array.from(containerEl.querySelectorAll('canvas.vset-wp-live-canvas[data-live-scene]'));
    if (canvases.length === 0) return;

    const tileMap = new Map();
    for (const canvas of canvases) {
      const tileEl = canvas.closest('.vset-wp-tile');
      const sceneId = resolveLiveSceneId(canvas.dataset.liveScene);
      if (!tileEl || !sceneId) continue;
      tileMap.set(tileEl, { canvas, ctx: null, sceneId, initialized: false });
    }
    if (tileMap.size === 0) return;

    const startTile = (tileEl) => {
      const tile = tileMap.get(tileEl);
      if (!tile || !tile.canvas.isConnected) return;
      if (this._activePreviewTile === tile && this._previewRaf) return;
      this._stopPreviewLoop();

      if (!tile.initialized) {
        tile.canvas.width = 192;
        tile.canvas.height = 120;
        tile.ctx = tile.canvas.getContext('2d');
        tile.initialized = true;
      }
      if (!tile.ctx) return;

      const gl = this._ensurePreviewGl();
      if (!gl) return;

      this._activePreviewTile = tile;
      this._previewStartTime = performance.now();
      this._previewLastDraw = 0;

      // Paint first frame immediately on hover and reveal canvas smoothly
      this._paintSinglePreviewTile(tile, 3.2);
      tile.canvas.classList.add('is-live-ready');

      if (this._reducedMotion) return;

      const loop = (now) => {
        if (!this._previewGl || this._activePreviewTile !== tile || !tile.canvas.isConnected) {
          this._previewRaf = 0;
          return;
        }
        if (!document.hidden && now - this._previewLastDraw >= 55) {
          this._previewLastDraw = now;
          const t = 3.2 + (now - this._previewStartTime) / 1000;
          this._paintSinglePreviewTile(tile, t);
        }
        this._previewRaf = requestAnimationFrame(loop);
      };
      this._previewRaf = requestAnimationFrame(loop);
    };

    const stopTile = (tileEl) => {
      const tile = tileMap.get(tileEl);
      if (tile && this._activePreviewTile === tile) {
        this._stopPreviewLoop();
      }
    };

    const onEnter = (e) => {
      const tileEl = e.target?.closest?.('.vset-wp-tile');
      if (tileEl && tileMap.has(tileEl)) startTile(tileEl);
    };
    const onLeave = (e) => {
      const tileEl = e.target?.closest?.('.vset-wp-tile');
      if (tileEl && tileMap.has(tileEl)) stopTile(tileEl);
    };

    containerEl.addEventListener('pointerover', onEnter);
    containerEl.addEventListener('pointerout', onLeave);
    containerEl.addEventListener('focusin', onEnter);
    containerEl.addEventListener('focusout', onLeave);

    this._previewContainer = containerEl;
    this._previewListeners = { onEnter, onLeave };
  }

  _unbindPreviewListeners() {
    if (this._previewContainer && this._previewListeners) {
      const { onEnter, onLeave } = this._previewListeners;
      this._previewContainer.removeEventListener('pointerover', onEnter);
      this._previewContainer.removeEventListener('pointerout', onLeave);
      this._previewContainer.removeEventListener('focusin', onEnter);
      this._previewContainer.removeEventListener('focusout', onLeave);
    }
    this._previewContainer = null;
    this._previewListeners = null;
  }

  _paintSinglePreviewTile(tile, t) {
    const gl = this._previewGl;
    if (!gl || !tile || !tile.sceneId || !tile.ctx) return;

    let entry = this._previewPrograms.get(tile.sceneId);
    if (!entry) {
      const src = LIVE_SHADERS[tile.sceneId];
      if (!src) return;
      entry = compileShaderProgram(gl, src);
      if (!entry) return;
      this._previewPrograms.set(tile.sceneId, entry);
    }

    const { program, locs } = entry;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this._previewQuadBuf);
    if (locs.pos >= 0) {
      gl.enableVertexAttribArray(locs.pos);
      gl.vertexAttribPointer(locs.pos, 2, gl.FLOAT, false, 0, 0);
    }

    const nowDate = new Date();
    const hourFloat = nowDate.getHours() + nowDate.getMinutes() / 60;

    if (locs.res) gl.uniform2f(locs.res, this._previewGlCanvas.width, this._previewGlCanvas.height);
    if (locs.time) gl.uniform1f(locs.time, t);
    if (locs.mouse) gl.uniform2f(locs.mouse, 0.5, 0.5);
    if (locs.accent) gl.uniform3f(locs.accent, this._accent[0], this._accent[1], this._accent[2]);
    if (locs.tint) gl.uniform1f(locs.tint, this._matchAccent ? 0.7 : 0.0);
    if (locs.hour) gl.uniform1f(locs.hour, hourFloat);
    if (locs.intensity) gl.uniform1f(locs.intensity, 1.0);
    if (locs.ripples) gl.uniform4fv(locs.ripples, this._previewRippleZeros);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    tile.ctx.drawImage(this._previewGlCanvas, 0, 0);
  }

  detachPreviewTiles() {
    this._unbindPreviewListeners();
    this._stopPreviewLoop();
    if (this._previewObserver) {
      this._previewObserver.disconnect();
      this._previewObserver = null;
    }
    if (this._previewGl) {
      for (const entry of this._previewPrograms.values()) {
        try { this._previewGl.deleteProgram(entry.program); } catch { /* noop */ }
      }
      if (this._previewQuadBuf) {
        try { this._previewGl.deleteBuffer(this._previewQuadBuf); } catch { /* noop */ }
      }
      try {
        this._previewGl.getExtension('WEBGL_lose_context')?.loseContext();
      } catch { /* noop */ }
    }
    this._previewPrograms.clear();
    this._previewVisibleSet.clear();
    this._previewTiles = [];
    this._previewGl = null;
    this._previewQuadBuf = null;
    this._previewGlCanvas = null;
  }

  destroy() {
    this._stopLoop();
    this.detachPreviewTiles();
    this._teardownVideo();
    if (this._glCanvas) {
      this._glCanvas.removeEventListener('webglcontextlost', this._onContextLost);
      this._glCanvas.removeEventListener('webglcontextrestored', this._onContextRestored);
    }
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibility);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerdown', this._onPointerDown);
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
    if (this._gl) {
      for (const entry of this._programs.values()) {
        try { this._gl.deleteProgram(entry.program); } catch { /* noop */ }
      }
      if (this._quadBuf) {
        try { this._gl.deleteBuffer(this._quadBuf); } catch { /* noop */ }
      }
    }
    this._programs.clear();
    if (this._layer) {
      this._layer.remove();
      this._layer = null;
    }
    this._glCanvas = null;
    this._gl = null;
    this._quadBuf = null;
    this._livingEl = null;
    this._host = null;
  }
}

const liveWallpaperEngine = new LiveWallpaperEngine();
export default liveWallpaperEngine;
