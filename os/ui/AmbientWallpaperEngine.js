/**
 * ============================================================================
 *  AmbientWallpaperEngine.js — GPU-Accelerated Desktop Ambient Overlays
 * ============================================================================
 *  Upgrades all 5 desktop ambient overlay scenes from 2D canvas shapes to
 *  transparent-alpha WebGL GLSL shaders layered cleanly over any photo or
 *  gradient wallpaper (z-index: 1, strictly in Desktop mode):
 *   - aurora         : Volumetric additive northern-lights ribbons
 *   - rain           : Subtle refractive rain streaks & glass trails
 *   - bokeh          : Creamy optical lens out-of-focus depth orbs
 *   - cyber-horizon  : Anti-aliased glowing perspective horizon grid
 *   - matrix         : Understated luminous obsidian glyph streams
 *
 *  Auto-pauses when:
 *   - scene === 'none'
 *   - reducedMotion === true (or Potato Mode)
 *   - document.hidden === true
 *   - shell mode is 'phone' or 'tablet'
 * ============================================================================
 */

import Store from '../core/Store.js';
import settingsManager from '../core/SettingsManager.js';
import { AMBIENT_SHADERS, compileShaderProgram } from './WallpaperShaders.js';

const VALID_SCENES = new Set(['none', 'aurora', 'rain', 'bokeh', 'cyber-horizon', 'matrix']);

function _readAccentRgb() {
  const styles = getComputedStyle(document.documentElement);
  const rawRgb = styles.getPropertyValue('--vault-accent-rgb').trim();
  if (rawRgb) {
    const parts = rawRgb.split(',').map((n) => parseInt(n.trim(), 10));
    if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
      return [parts[0] / 255, parts[1] / 255, parts[2] / 255];
    }
  }
  return [139 / 255, 92 / 255, 246 / 255];
}

function _isDesktopShell() {
  const mode = document.documentElement.dataset.shellMode;
  return mode !== 'phone' && mode !== 'tablet';
}

class AmbientWallpaperEngine {
  constructor() {
    this._canvas = null;
    this._gl = null;
    this._quadBuf = null;
    this._programs = new Map();
    this._glLost = false;
    this._glUnavailable = false;
    this._host = null;

    this._raf = 0;
    this._lastTime = 0;
    this._lastDraw = 0;
    this._elapsed = 0;
    this._width = 0;
    this._height = 0;
    this._dpr = 1;

    this._scene = 'none';
    this._intensity = 0.72;
    this._reducedMotion = false;
    this._accent = [139 / 255, 92 / 255, 246 / 255];

    this._unsubs = [];
    this._onResize = this._handleResize.bind(this);
    this._onVisibility = this._syncLoop.bind(this);
    this._onContextLost = this._handleContextLost.bind(this);
    this._onContextRestored = this._handleContextRestored.bind(this);
    this._tick = this._frame.bind(this);
  }

  mount(desktopRoot) {
    if (!desktopRoot) return;
    if (this._canvas && this._canvas.isConnected && this._host === desktopRoot) {
      this._readFromSettings();
      return;
    }

    this.destroy();
    this._host = desktopRoot;

    const canvas = document.createElement('canvas');
    canvas.className = 'vault-ambient-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;display:none;opacity:0;transition:opacity 200ms ease;';
    desktopRoot.insertBefore(canvas, desktopRoot.firstChild);

    this._canvas = canvas;
    canvas.addEventListener('webglcontextlost', this._onContextLost, false);
    canvas.addEventListener('webglcontextrestored', this._onContextRestored, false);

    window.addEventListener('resize', this._onResize, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibility);

    this._unsubs.push(Store.on('settings:changed', ({ key }) => {
      if (
        key === null ||
        key === 'ambientWallpaper' ||
        key === 'ambientIntensity' ||
        key === 'reducedMotion' ||
        key === 'potatoMode' ||
        key === 'accent' ||
        key === 'customAccentHex' ||
        key === 'theme'
      ) {
        this._readFromSettings();
      }
    }));

    this._unsubs.push(Store.on('shell:modeChanged', () => {
      this._syncLoop();
    }));
    const onWinChange = () => this._syncLoop();
    this._unsubs.push(Store.on('window:stateChanged', onWinChange));
    this._unsubs.push(Store.on('window:created', onWinChange));
    this._unsubs.push(Store.on('window:closed', onWinChange));
    this._unsubs.push(Store.on('window:stateChanged', () => {
      this._syncLoop();
    }));
    this._unsubs.push(Store.on('window:closed', () => {
      this._syncLoop();
    }));

    this._handleResize();
    this._readFromSettings();
  }

  _initWebGL() {
    if (this._gl || this._glUnavailable || !this._canvas) return Boolean(this._gl);
    try {
      const gl = this._canvas.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'low-power'
      }) || this._canvas.getContext('experimental-webgl', { alpha: true, depth: false });

      if (!gl) {
        this._glUnavailable = true;
        return false;
      }

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

      gl.clearColor(0, 0, 0, 0);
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
    const src = AMBIENT_SHADERS[sceneId];
    if (!src) return null;
    const compiled = compileShaderProgram(this._gl, src);
    if (compiled) this._programs.set(sceneId, compiled);
    return compiled;
  }

  _handleContextLost(e) {
    e.preventDefault();
    this._glLost = true;
    this._stopLoop();
    if (this._canvas) this._canvas.style.opacity = '0';
  }

  _handleContextRestored() {
    this._glLost = false;
    this._gl = null;
    this._quadBuf = null;
    this._programs.clear();
    if (this._scene !== 'none' && this._initWebGL()) {
      this._handleResize();
      this._syncLoop();
    }
  }

  _readFromSettings() {
    const rawScene = settingsManager.get('ambientWallpaper') || 'none';
    const nextScene = VALID_SCENES.has(rawScene) ? rawScene : 'none';
    const nextIntensity = Math.max(0.25, Math.min(1, Number(settingsManager.get('ambientIntensity') ?? 0.72) || 0.72));
    const nextReduced = Boolean(settingsManager.get('reducedMotion')) || Boolean(settingsManager.get('potatoMode'));

    this._scene = nextScene;
    this._intensity = nextIntensity;
    this._reducedMotion = nextReduced;
    this._accent = _readAccentRgb();

    this._syncLoop();
  }

  _handleResize() {
    if (!this._canvas || !this._host) return;
    const rect = this._host.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.35);

    this._width = w;
    this._height = h;
    this._dpr = dpr;

    const tw = Math.max(1, Math.round(w * dpr));
    const th = Math.max(1, Math.round(h * dpr));
    if (this._canvas.width !== tw || this._canvas.height !== th) {
      this._canvas.width = tw;
      this._canvas.height = th;
      if (this._gl && !this._glLost) {
        this._gl.viewport(0, 0, tw, th);
      }
    }
  }

  _shouldRun() {
    return (
      this._scene !== 'none' &&
      !this._reducedMotion &&
      !document.hidden &&
      !document.body.classList.contains('os-window-maximized') &&
      _isDesktopShell() &&
      Boolean(this._canvas) &&
      !this._glLost
    );
  }

  _syncLoop() {
    if (!this._canvas) return;
    const active = this._scene !== 'none' && _isDesktopShell() && !this._reducedMotion;

    if (!active) {
      this._stopLoop();
      this._canvas.style.opacity = '0';
      this._canvas.style.display = 'none';
      if (this._gl && !this._glLost) {
        this._gl.clear(this._gl.COLOR_BUFFER_BIT);
      }
      return;
    }

    if (!this._initWebGL()) {
      this._canvas.style.display = 'none';
      return;
    }

    this._handleResize();
    this._canvas.style.display = 'block';
    requestAnimationFrame(() => {
      if (this._canvas && this._scene !== 'none') {
        this._canvas.style.opacity = '1';
      }
    });

    if (!this._shouldRun()) {
      this._stopLoop();
      return;
    }

    if (!this._raf) {
      this._lastTime = performance.now();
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

  _frame(now) {
    this._raf = 0;
    if (!this._shouldRun() || !this._gl) return;

    // Gentle ~40 FPS cap for background ambient overlay efficiency
    if (this._lastDraw && now - this._lastDraw < 24) {
      this._raf = requestAnimationFrame(this._tick);
      return;
    }

    const dt = Math.min(0.08, Math.max(0.001, (now - this._lastTime) / 1000));
    this._lastTime = now;
    this._lastDraw = now;
    this._elapsed += dt;

    const entry = this._getProgram(this._scene);
    if (entry) {
      const gl = this._gl;
      const { program, locs } = entry;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._quadBuf);
      if (locs.pos >= 0) {
        gl.enableVertexAttribArray(locs.pos);
        gl.vertexAttribPointer(locs.pos, 2, gl.FLOAT, false, 0, 0);
      }
      if (locs.res) gl.uniform2f(locs.res, this._canvas.width, this._canvas.height);
      if (locs.time) gl.uniform1f(locs.time, this._elapsed);
      if (locs.mouse) gl.uniform2f(locs.mouse, 0.5, 0.5);
      if (locs.accent) gl.uniform3f(locs.accent, this._accent[0], this._accent[1], this._accent[2]);
      if (locs.tint) gl.uniform1f(locs.tint, 1.0);
      if (locs.hour) gl.uniform1f(locs.hour, 0.0);
      if (locs.intensity) gl.uniform1f(locs.intensity, this._intensity);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    this._raf = requestAnimationFrame(this._tick);
  }

  destroy() {
    this._stopLoop();
    if (this._canvas) {
      this._canvas.removeEventListener('webglcontextlost', this._onContextLost);
      this._canvas.removeEventListener('webglcontextrestored', this._onContextRestored);
    }
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibility);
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
    if (this._canvas) {
      this._canvas.remove();
      this._canvas = null;
    }
    this._gl = null;
    this._quadBuf = null;
    this._host = null;
  }
}

const ambientWallpaperEngine = new AmbientWallpaperEngine();
export default ambientWallpaperEngine;
