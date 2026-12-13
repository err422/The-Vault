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

export function attachPreviewTiles(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(TargetClass.prototype, key, Object.getOwnPropertyDescriptor(_Mixin.prototype, key));
  }
}
