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

import { attachMediaSources } from './mediaSources.js';
import { attachRenderLoop } from './renderLoop.js';
import { attachPreviewTiles } from './previewTiles.js';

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

    const onWindowChange = () => this._checkMaximizedWindows();
    this._unsubs.push(Store.on('window:created', onWindowChange));
    this._unsubs.push(Store.on('window:closed', onWindowChange));
    this._unsubs.push(Store.on('window:stateChanged', onWindowChange));
    this._unsubs.push(Store.on('window:boundsChanged', onWindowChange));
    this._unsubs.push(Store.on('custom-wallpaper:changed', () => this._syncLoop()));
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
        powerPreference: 'low-power',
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

}

attachMediaSources(LiveWallpaperEngine);
attachRenderLoop(LiveWallpaperEngine);
attachPreviewTiles(LiveWallpaperEngine);


const liveWallpaperEngine = new LiveWallpaperEngine();
export default liveWallpaperEngine;

