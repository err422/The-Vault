/**
 * ============================================================================
 *  BackgroundVisualizerEngine.js — OS-Wide Audio-Reactive Wallpaper Overlay
 * ============================================================================
 *  Renders 4 studio-grade transparent audio visualizer styles cleanly layered
 *  over ANY VaultOS wallpaper (photos, gradients, custom video, or WebGL live
 *  shaders) and strictly behind icons, widgets, windows, and touch home tiles:
 *
 *   1. bars    — Horizon Spectrum Bars (mirrored bottom studio bars + peak-hold)
 *   2. halo    — Radial Orbital Halo (centered circular spectrum + beat aura)
 *   3. ribbons — Liquid Silk Ribbons (3-band flowing acoustic wave curtains)
 *   4. aurora  — Bass Aurora & Particles (beat-blooming plumes + drifting embers)
 *
 *  Zero-idle design:
 *   - Smoothly decays visuals to zero over ~450ms when music pauses, then stops
 *     requestAnimationFrame completely (0% idle CPU/GPU).
 *   - Respects Reduced Motion, Potato Mode, hidden tabs, and maximized windows.
 * ============================================================================
 */

import Store from '../../../core/Store.js';
import settingsManager from '../../../core/SettingsManager.js';
import musicEngine from '../../../core/MusicEngine.js';

import {
  BG_VISUALIZER_STYLES,
  BG_VISUALIZER_COLOR_MODES,
  clamp,
  hexToRgb,
  readAccentRgb255,
  shiftHueRgb,
  hslToRgb255,
} from './palettes.js';

import { attachVisualizerRenderers } from './renderers.js';

export { BG_VISUALIZER_STYLES, BG_VISUALIZER_COLOR_MODES };

class BackgroundVisualizerEngine {
  constructor() {
    this._host = null;
    this._canvas = null;
    this._ctx = null;

    this._width = 0;
    this._height = 0;
    this._dpr = 1;

    this._enabled = false;
    this._style = 'bars';
    this._intensity = 0.7;
    this._colorMode = 'accent';
    this._autoPause = true;
    this._reducedMotion = false;
    this._hasMaximizedWindow = false;
    this._accentRgb = [139, 92, 246];

    this._freqBuf = new Uint8Array(256);
    this._waveBuf = new Uint8Array(256);
    this._barHeights = new Float32Array(72);
    this._barPeaks = new Float32Array(72);
    this._haloBins = new Float32Array(96);
    this._particles = [];

    this._raf = 0;
    this._lastNow = 0;
    this._phase = 0;
    this._fadeAlpha = 0;
    this._idleFrames = 0;
    this._isAudioActive = false;
    this._previewUntil = 0;

    this._unsubs = [];
    this._onResize = this._handleResize.bind(this);
    this._onVisibility = this._syncLoop.bind(this);
    this._tick = this._frame.bind(this);
  }

  mount(desktopRoot) {
    if (!desktopRoot) return;
    if (this._canvas && this._canvas.isConnected && this._host === desktopRoot) {
      this._readSettings();
      return;
    }

    this.destroy();
    this._host = desktopRoot;

    const canvas = document.createElement('canvas');
    canvas.className = 'vault-bg-visualizer-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = [
      'position:absolute',
      'inset:0',
      'width:100%',
      'height:100%',
      'pointer-events:none',
      'z-index:2',
      'display:none',
      'opacity:0',
      'transition:opacity 240ms cubic-bezier(0.16, 1, 0.3, 1)'
    ].join(';');

    // Insert cleanly behind desktop icons (.vault-desktop-icons has z-index: 3)
    const iconsEl = desktopRoot.querySelector('.vault-desktop-icons');
    if (iconsEl) {
      desktopRoot.insertBefore(canvas, iconsEl);
    } else {
      desktopRoot.appendChild(canvas);
    }

    this._canvas = canvas;
    this._ctx = canvas.getContext('2d', { alpha: true });

    this._initParticles();
    this._handleResize();

    window.addEventListener('resize', this._onResize, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibility);

    this._unsubs.push(Store.on('settings:changed', ({ key }) => {
      if (
        key === null ||
        key === 'bgVisualizerEnabled' ||
        key === 'bgVisualizerStyle' ||
        key === 'bgVisualizerIntensity' ||
        key === 'bgVisualizerColorMode' ||
        key === 'liveWallpaperAutoPause' ||
        key === 'reducedMotion' ||
        key === 'potatoMode' ||
        key === 'accent' ||
        key === 'customAccentHex' ||
        key === 'theme'
      ) {
        this._readSettings();
      }
    }));

    this._unsubs.push(Store.subscribe('windows', () => this._checkMaximizedWindows()));
    this._unsubs.push(Store.on('touch:layoutChanged', (detail) => this._checkMaximizedWindows(detail)));
    this._unsubs.push(Store.on('shell:modeChanged', () => {
      this._checkMaximizedWindows();
      this._handleResize();
    }));

    this._unsubs.push(musicEngine.subscribe((st) => {
      const active = Boolean(st.fftAvailable);
      this._isAudioActive = active;
      if (active) this._idleFrames = 0;
      this._syncLoop();
    }));

    this._checkMaximizedWindows();
    this._readSettings();
  }

  destroy() {
    this._stopLoop();
    for (const unsub of this._unsubs) {
      try { unsub(); } catch {}
    }
    this._unsubs = [];
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibility);
    if (this._canvas && this._canvas.parentNode) {
      this._canvas.parentNode.removeChild(this._canvas);
    }
    this._canvas = null;
    this._ctx = null;
    this._host = null;
  }

  _initParticles() {
    this._particles = [];
    for (let i = 0; i < 64; i++) {
      this._particles.push({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.014,
        vy: -(0.008 + Math.random() * 0.022),
        size: 1.2 + Math.random() * 3.4,
        depth: 0.35 + Math.random() * 0.65,
        hueOff: (Math.random() - 0.5) * 48,
        twinkle: Math.random() * Math.PI * 2
      });
    }
  }

  _readSettings() {
    const s = settingsManager.getAll();
    this._enabled = Boolean(s.bgVisualizerEnabled);
    this._style = ['bars', 'halo', 'ribbons', 'aurora'].includes(s.bgVisualizerStyle) ? s.bgVisualizerStyle : 'bars';
    this._intensity = clamp((Number(s.bgVisualizerIntensity ?? 70) || 70) / 100, 0.2, 1.0);
    this._colorMode = ['accent', 'album', 'mono', 'prism'].includes(s.bgVisualizerColorMode) ? s.bgVisualizerColorMode : 'accent';
    this._autoPause = s.liveWallpaperAutoPause !== false;
    this._reducedMotion = Boolean(s.reducedMotion || s.potatoMode)
      || Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    this._accentRgb = readAccentRgb255();

    if (this._canvas) {
      if (this._enabled && !this._reducedMotion) {
        this._canvas.style.display = 'block';
        this._canvas.style.opacity = '1';
      } else {
        this._canvas.style.opacity = '0';
        this._canvas.style.display = 'none';
      }
    }

    this._idleFrames = 0;
    this._syncLoop();
  }

  _checkMaximizedWindows(detail = null) {
    const shell = document.documentElement.dataset.shellMode;
    if (shell === 'phone' || shell === 'tablet') {
      if (detail && typeof detail.homeActive === 'boolean') {
        this._hasMaximizedWindow = !detail.homeActive;
      } else {
        const homeEl = document.querySelector('.vts-home');
        this._hasMaximizedWindow = Boolean(homeEl && homeEl.classList.contains('is-hidden'));
      }
      this._syncLoop();
      return;
    }
    const wins = Store.getState('windows');
    const winList = wins instanceof Map
      ? Array.from(wins.values())
      : (wins && typeof wins === 'object' ? Object.values(wins) : []);
    this._hasMaximizedWindow = winList.some((w) => w && w.state === 'maximized' && !w.minimized);
    this._syncLoop();
  }

  _shouldPause() {
    if (!this._enabled || this._reducedMotion) return true;
    if (document.hidden) return true;
    if (this._autoPause && this._hasMaximizedWindow) return true;
    return false;
  }

  _handleResize() {
    if (!this._canvas) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const isCoarse = window.matchMedia?.('(pointer: coarse)')?.matches;
    const dprCap = isCoarse ? 1.25 : 1.75;
    this._dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    this._width = w;
    this._height = h;
    this._canvas.width = Math.max(1, Math.round(w * this._dpr));
    this._canvas.height = Math.max(1, Math.round(h * this._dpr));
    if (this._ctx) {
      this._ctx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
    }
  }

  _syncLoop() {
    if (this._shouldPause()) {
      this._stopLoop();
      if (this._ctx && (!this._enabled || this._reducedMotion)) {
        this._ctx.clearRect(0, 0, this._width, this._height);
      }
      return;
    }

    if (!this._isAudioActive && this._fadeAlpha <= 0.005) {
      this._stopLoop();
      if (this._ctx) this._ctx.clearRect(0, 0, this._width, this._height);
      return;
    }

    if (!this._raf) {
      this._lastNow = performance.now();
      this._raf = requestAnimationFrame(this._tick);
    }
  }

  _stopLoop() {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = 0;
    }
  }

  _resolvePalette(frame) {
    if (this._colorMode === 'mono') {
      return {
        primary: [232, 234, 246],
        secondary: [152, 160, 186],
        glow: [255, 255, 255],
        prism: false
      };
    }
    if (this._colorMode === 'prism') {
      return {
        primary: hslToRgb255((this._phase * 22) % 360, 82, 64),
        secondary: hslToRgb255((this._phase * 22 + 110) % 360, 84, 62),
        glow: hslToRgb255((this._phase * 22 + 210) % 360, 86, 68),
        prism: true
      };
    }
    if (this._colorMode === 'album' && frame.trackAccent) {
      const rgb = hexToRgb(frame.trackAccent);
      if (rgb) {
        return {
          primary: rgb,
          secondary: shiftHueRgb(rgb, 36),
          glow: shiftHueRgb(rgb, -28),
          prism: false
        };
      }
    }
    // Default: Accent Match
    const base = this._accentRgb;
    return {
      primary: base,
      secondary: shiftHueRgb(base, 34),
      glow: shiftHueRgb(base, -26),
      prism: false
    };
  }

  _frame(now) {
    this._raf = 0;
    if (this._shouldPause()) return;

    const dt = clamp((now - this._lastNow) / 1000, 0.001, 0.06);
    this._lastNow = now;

    const frame = musicEngine.getAudioReactivityFrame(this._freqBuf, this._waveBuf);
    const active = Boolean(frame.realFft && frame.active);

    // Smooth fade-in and crisp fade-out to zero when paused or unsynced
    if (active) {
      this._fadeAlpha = Math.min(1, this._fadeAlpha + dt * 6.5);
      this._idleFrames = 0;
    } else {
      this._fadeAlpha = Math.max(0, this._fadeAlpha - dt * 2.8);
      this._idleFrames += 1;
    }

    // Advance phase strictly proportional to real live energy + beat hits
    this._phase += dt * (0.18 + frame.overall * 2.1 + frame.beatPulse * 1.4);

    const ctx = this._ctx;
    const w = this._width;
    const h = this._height;
    if (!ctx || !w || !h) return;

    ctx.clearRect(0, 0, w, h);

    if (this._fadeAlpha <= 0.004 && !active) {
      // Zero-cost sleep once decay finishes
      this._barHeights.fill(0);
      this._barPeaks.fill(0);
      this._haloBins.fill(0);
      return;
    }

    const palette = this._resolvePalette(frame);
    const alphaScale = this._fadeAlpha * this._intensity;

    ctx.save();
    if (this._style === 'bars') {
      this._drawHorizonBars(ctx, w, h, frame, palette, alphaScale, dt);
    } else if (this._style === 'halo') {
      this._drawOrbitalHalo(ctx, w, h, frame, palette, alphaScale, dt);
    } else if (this._style === 'ribbons') {
      this._drawSilkRibbons(ctx, w, h, frame, palette, alphaScale);
    } else {
      this._drawAuroraParticles(ctx, w, h, frame, palette, alphaScale, dt);
    }
    ctx.restore();

    this._raf = requestAnimationFrame(this._tick);
  }

  // ── 1. Horizon Spectrum Bars ──────────────────────────────────────────

}

attachVisualizerRenderers(BackgroundVisualizerEngine);


const backgroundVisualizerEngine = new BackgroundVisualizerEngine();
if (typeof window !== 'undefined') {
  window.VaultBackgroundVisualizer = backgroundVisualizerEngine;
}
export default backgroundVisualizerEngine;

