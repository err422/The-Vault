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
}

export function attachRenderLoop(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(TargetClass.prototype, key, Object.getOwnPropertyDescriptor(_Mixin.prototype, key));
  }
}
