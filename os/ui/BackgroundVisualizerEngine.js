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

import Store from '../core/Store.js';
import settingsManager from '../core/SettingsManager.js';
import musicEngine from '../core/MusicEngine.js';

export const BG_VISUALIZER_STYLES = [
  {
    id: 'bars',
    name: 'Horizon Bars',
    shortName: 'Bars',
    subtitle: 'Mirrored spectrum bars with peak-hold along the lower edge'
  },
  {
    id: 'halo',
    name: 'Orbital Halo',
    shortName: 'Halo',
    subtitle: 'Centered luminous frequency ring with bass bloom'
  },
  {
    id: 'ribbons',
    name: 'Silk Ribbons',
    shortName: 'Ribbons',
    subtitle: 'Three layered acoustic silk waveforms flowing across the backdrop'
  },
  {
    id: 'aurora',
    name: 'Aurora Particles',
    shortName: 'Aurora',
    subtitle: 'Beat-reactive atmospheric aurora plumes and drifting embers'
  }
];

export const BG_VISUALIZER_COLOR_MODES = [
  { id: 'accent', label: 'Accent Match' },
  { id: 'album',  label: 'Album Glow' },
  { id: 'mono',   label: 'Obsidian Mono' },
  { id: 'prism',  label: 'Prism Spectrum' }
];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16)
    ];
  }
  return null;
}

function readAccentRgb255() {
  try {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--vault-accent-rgb').trim();
    if (raw) {
      const parts = raw.split(',').map((n) => parseInt(n.trim(), 10));
      if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
        return parts;
      }
    }
  } catch {}
  return [139, 92, 246];
}

function shiftHueRgb(rgb, shiftDeg) {
  const r = rgb[0] / 255;
  const g = rgb[1] / 255;
  const b = rgb[2] / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      default: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }

  const nh = ((h * 360 + shiftDeg) % 360 + 360) % 360 / 360;
  const ns = clamp(s * 1.05, 0.25, 0.92);
  const nl = clamp(l, 0.48, 0.72);

  const hue2rgb = (p, q, t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = nl < 0.5 ? nl * (1 + ns) : nl + ns - nl * ns;
  const p = 2 * nl - q;
  return [
    Math.round(hue2rgb(p, q, nh + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, nh) * 255),
    Math.round(hue2rgb(p, q, nh - 1 / 3) * 255)
  ];
}

function hslToRgb255(hDeg, sPct, lPct) {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const s = sPct / 100;
  const l = lPct / 100;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [
    Math.round(hue2rgb(h + 1 / 3) * 255),
    Math.round(hue2rgb(h) * 255),
    Math.round(hue2rgb(h - 1 / 3) * 255)
  ];
}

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

  _drawHorizonBars(ctx, w, h, frame, palette, scale, dt) {
    const isPhone = w < 640;
    const halfCount = isPhone ? 24 : 44;
    const totalBars = halfCount * 2;
    const bottomSafe = isPhone ? 22 : 16;
    const maxBarH = Math.min(h * 0.44, 380) * (0.65 + scale * 0.58);
    const spanW = Math.min(w * 0.92, 1380);
    const startX = (w - spanW) * 0.5;
    const step = spanW / totalBars;
    const barW = Math.max(2.5, Math.min(11, step * 0.56));
    const baseY = h - bottomSafe;

    // Smooth elliptical horizon glow hugging the bars (scales cleanly with quiet-to-loud bass & beats)
    const [pr, pg, pb] = palette.primary;
    const [sr, sg, sb] = palette.secondary;
    const glowAlpha = clamp((0.02 + frame.bass * 0.28 + frame.beatPulse * 0.22) * scale, 0, 0.46);
    if (glowAlpha > 0.008) {
      const glowRx = Math.max(spanW * 0.56, w * 0.42);
      const glowRy = Math.max(maxBarH * (0.72 + frame.bass * 0.42 + frame.beatPulse * 0.28), 110);

      ctx.save();
      ctx.translate(w * 0.5, baseY);
      ctx.scale(1, glowRy / glowRx);
      const horizonGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, glowRx);
      horizonGrad.addColorStop(0, `rgba(${pr},${pg},${pb},${glowAlpha.toFixed(3)})`);
      horizonGrad.addColorStop(0.45, `rgba(${sr},${sg},${sb},${(glowAlpha * 0.40).toFixed(3)})`);
      horizonGrad.addColorStop(0.78, `rgba(${sr},${sg},${sb},${(glowAlpha * 0.07).toFixed(3)})`);
      horizonGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = horizonGrad;
      ctx.beginPath();
      ctx.arc(0, 0, glowRx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Sample mirrored logarithmic frequency bins (sub-bass kicks at center, vocals mid, hi-hats outward)
    const freqLen = frame.freq.length;
    for (let i = 0; i < halfCount; i++) {
      const t = i / Math.max(1, halfCount - 1);
      const bin = clamp(Math.floor(1 + Math.pow(t, 1.72) * (freqLen * 0.72)), 1, freqLen - 1);
      // Average immediate neighbor bin for cleaner bar coherence without muddying transients
      const raw = ((frame.freq[bin] || 0) * 0.75 + (frame.freq[Math.min(freqLen - 1, bin + 1)] || 0) * 0.25) / 255;
      const bassKickBoost = t < 0.24 ? (1 + frame.beatPulse * (0.38 * (1 - t / 0.24))) : 1;
      const target = Math.min(maxBarH, Math.pow(raw, 1.24) * maxBarH * bassKickBoost * (0.98 - t * 0.16));

      const prev = this._barHeights[i];
      // Snappy fast attack on kicks, crisp responsive falloff between beats
      const next = prev + (target - prev) * (target > prev ? 0.78 : Math.min(1, dt * 13.5));
      this._barHeights[i] = next;

      if (next > this._barPeaks[i]) {
        this._barPeaks[i] = next;
      } else {
        this._barPeaks[i] = Math.max(0, this._barPeaks[i] - dt * maxBarH * 0.58);
      }

      const bh = Math.max(1.5, next);
      const peakH = this._barPeaks[i];

      const colRgb = palette.prism
        ? hslToRgb255((this._phase * 28 + t * 210) % 360, 84, 65)
        : [
            Math.round(pr + (sr - pr) * t),
            Math.round(pg + (sg - pg) * t),
            Math.round(pb + (sb - pb) * t)
          ];

      const alpha = clamp((0.12 + raw * 0.76 + (t < 0.25 ? frame.beatPulse * 0.16 : 0)) * scale, 0.03, 0.92);
      const barGrad = ctx.createLinearGradient(0, baseY - bh, 0, baseY);
      barGrad.addColorStop(0, `rgba(${colRgb[0]},${colRgb[1]},${colRgb[2]},${alpha.toFixed(3)})`);
      barGrad.addColorStop(1, `rgba(${colRgb[0]},${colRgb[1]},${colRgb[2]},${(alpha * 0.12).toFixed(3)})`);

      const rightIdx = halfCount + i;
      const leftIdx = halfCount - 1 - i;

      for (const idx of [leftIdx, rightIdx]) {
        const x = startX + idx * step + (step - barW) * 0.5;
        const y = baseY - bh;
        ctx.fillStyle = barGrad;
        this._fillRoundedBar(ctx, x, y, barW, bh, barW * 0.5);

        // Crisp floating peak-hold studio cap that flashes slightly brighter on beats
        if (peakH > 6) {
          const capAlpha = clamp((alpha * 0.82 + frame.beatPulse * 0.22), 0.04, 0.90);
          ctx.fillStyle = `rgba(255,255,255,${(capAlpha * 0.82).toFixed(3)})`;
          ctx.fillRect(x, baseY - peakH - 3, barW, 2);
        }
      }
    }
  }

  _fillRoundedBar(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
  }

  // ── 2. Radial Orbital Halo ────────────────────────────────────────────

  _drawOrbitalHalo(ctx, w, h, frame, palette, scale, dt) {
    const cx = w * 0.5;
    const cy = h * 0.48;
    const minDim = Math.min(w, h);
    const baseRadius = clamp(minDim * 0.20, 90, 215);
    const beatExpand = (frame.bass * 30 + frame.beatPulse * 34) * scale;
    const radius = baseRadius + beatExpand;
    const [pr, pg, pb] = palette.primary;
    const [sr, sg, sb] = palette.secondary;
    const [gr, gg, gb] = palette.glow;

    // Center atmospheric bloom (tight & calm on quiet passages, expands on drops)
    const auraA = clamp((0.02 + frame.bass * 0.26 + frame.beatPulse * 0.24) * scale, 0, 0.46);
    if (auraA > 0.008) {
      const aura = ctx.createRadialGradient(cx, cy, radius * 0.35, cx, cy, radius * 2.15);
      aura.addColorStop(0, `rgba(${pr},${pg},${pb},${auraA.toFixed(3)})`);
      aura.addColorStop(0.5, `rgba(${sr},${sg},${sb},${(auraA * 0.36).toFixed(3)})`);
      aura.addColorStop(0.8, `rgba(${sr},${sg},${sb},${(auraA * 0.06).toFixed(3)})`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 2.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle precision inner orbit guide ring
    ctx.strokeStyle = `rgba(${pr},${pg},${pb},${clamp((0.12 + frame.overall * 0.24 + frame.beatPulse * 0.18) * scale, 0.04, 0.48).toFixed(3)})`;
    ctx.lineWidth = 1.25 + frame.beatPulse * 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 6, 0, Math.PI * 2);
    ctx.stroke();

    // Counter-rotating harmonic arc driven by real mid/treble energy
    const rot = this._phase * 0.28;
    ctx.strokeStyle = `rgba(${gr},${gg},${gb},${clamp((0.08 + frame.mid * 0.42 + frame.beatPulse * 0.16) * scale, 0.03, 0.62).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 16, -rot, -rot + Math.PI * (0.25 + frame.mid * 0.85));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 16, -rot + Math.PI, -rot + Math.PI * (1.25 + frame.treble * 0.85));
    ctx.stroke();

    // 96 radial frequency spokes mirrored symmetrically around the circle
    const count = 96;
    const freqLen = frame.freq.length;
    const maxLen = clamp(minDim * 0.17, 54, 150) * (0.65 + scale * 0.58);

    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const mirrorIdx = i < count / 2 ? i : count - 1 - i;
      const t = mirrorIdx / (count / 2 - 1);
      const bin = clamp(Math.floor(1 + Math.pow(t, 1.65) * (freqLen * 0.68)), 1, freqLen - 1);
      const raw = (frame.freq[bin] || 0) / 255;
      const target = Math.pow(raw, 1.22) * maxLen * (t < 0.25 ? (1 + frame.beatPulse * 0.3) : 1);

      const prev = this._haloBins[i];
      const next = prev + (target - prev) * (target > prev ? 0.74 : Math.min(1, dt * 12.5));
      this._haloBins[i] = next;

      const angle = (i / count) * Math.PI * 2 - Math.PI * 0.5 + rot * 0.35;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const innerR = radius - Math.min(12, next * 0.18);
      const outerR = radius + 2 + next;

      const colRgb = palette.prism
        ? hslToRgb255((this._phase * 30 + (i / count) * 360) % 360, 84, 65)
        : [
            Math.round(pr + (sr - pr) * t),
            Math.round(pg + (sg - pg) * t),
            Math.round(pb + (sb - pb) * t)
          ];

      const alpha = clamp((0.12 + raw * 0.78) * scale, 0.03, 0.90);
      ctx.strokeStyle = `rgba(${colRgb[0]},${colRgb[1]},${colRgb[2]},${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(1.8, (minDim / 540) * 2.4);
      ctx.beginPath();
      ctx.moveTo(cx + cosA * innerR, cy + sinA * innerR);
      ctx.lineTo(cx + cosA * outerR, cy + sinA * outerR);
      ctx.stroke();
    }
  }

  // ── 3. Liquid Silk Ribbons ────────────────────────────────────────────

  _drawSilkRibbons(ctx, w, h, frame, palette, scale) {
    const [pr, pg, pb] = palette.primary;
    const [sr, sg, sb] = palette.secondary;
    const [gr, gg, gb] = palette.glow;
    const waveLen = frame.wave.length;

    // Quiet sections flatten into sleek calm threads; beats & loud drops drive tall waves
    const layers = [
      {
        yFrac: 0.63,
        amp: (4 + frame.bass * 168 + frame.beatPulse * 88) * scale,
        speed: 0.85,
        freqMul: 1.4,
        rgb: palette.prism ? hslToRgb255(this._phase * 25, 84, 64) : [pr, pg, pb],
        alpha: clamp((0.05 + frame.bass * 0.44 + frame.beatPulse * 0.16) * scale, 0.02, 0.58),
        lineW: 1.8 + frame.beatPulse * 1.4
      },
      {
        yFrac: 0.55,
        amp: (3 + frame.mid * 135 + frame.beatPulse * 42) * scale,
        speed: -1.15,
        freqMul: 2.1,
        rgb: palette.prism ? hslToRgb255(this._phase * 25 + 115, 82, 64) : [sr, sg, sb],
        alpha: clamp((0.04 + frame.mid * 0.38) * scale, 0.02, 0.50),
        lineW: 1.6 + frame.mid * 0.8
      },
      {
        yFrac: 0.47,
        amp: (2 + frame.treble * 110 + frame.mid * 30) * scale,
        speed: 1.55,
        freqMul: 3.0,
        rgb: palette.prism ? hslToRgb255(this._phase * 25 + 225, 86, 68) : [gr, gg, gb],
        alpha: clamp((0.03 + frame.treble * 0.36) * scale, 0.02, 0.46),
        lineW: 1.3 + frame.treble * 0.8
      }
    ];

    ctx.globalCompositeOperation = 'screen';
    const segments = 56;

    for (let l = 0; l < layers.length; l++) {
      const cfg = layers[l];
      const baseY = h * cfg.yFrac;
      const pts = [];

      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        const x = u * w;
        const wIdx = clamp(Math.floor(u * (waveLen - 1)), 0, waveLen - 1);
        const waveSample = ((frame.wave[wIdx] || 128) - 128) / 128;
        const edgeFade = Math.sin(u * Math.PI);
        const carrier = Math.sin(u * Math.PI * cfg.freqMul + this._phase * cfg.speed + l * 1.9);
        const y = baseY + (waveSample * 1.35 + carrier * 0.28) * cfg.amp * (0.22 + edgeFade * 0.78);
        pts.push({ x, y });
      }

      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) * 0.5;
        const my = (pts[i].y + pts[i + 1].y) * 0.5;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);

      const strokeColor = `rgba(${cfg.rgb[0]},${cfg.rgb[1]},${cfg.rgb[2]},${clamp(cfg.alpha * 1.75, 0.05, 0.90).toFixed(3)})`;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = cfg.lineW;
      ctx.stroke();

      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();

      const fillGrad = ctx.createLinearGradient(0, baseY - Math.max(16, cfg.amp), 0, h);
      fillGrad.addColorStop(0, `rgba(${cfg.rgb[0]},${cfg.rgb[1]},${cfg.rgb[2]},${(cfg.alpha * 0.62).toFixed(3)})`);
      fillGrad.addColorStop(0.55, `rgba(${cfg.rgb[0]},${cfg.rgb[1]},${cfg.rgb[2]},${(cfg.alpha * 0.14).toFixed(3)})`);
      fillGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fillGrad;
      ctx.fill();
    }
  }

  // ── 4. Bass Aurora & Particles ────────────────────────────────────────

  _drawAuroraParticles(ctx, w, h, frame, palette, scale, dt) {
    const [pr, pg, pb] = palette.primary;
    const [sr, sg, sb] = palette.secondary;
    const [gr, gg, gb] = palette.glow;

    ctx.globalCompositeOperation = 'screen';

    // 4 volumetric vertical aurora plumes pulsing strictly with real band energy & kicks
    const plumeBands = [
      { xFrac: 0.18, energy: frame.bass, rgb: [pr, pg, pb], widthFrac: 0.34 },
      { xFrac: 0.44, energy: frame.mid, rgb: [sr, sg, sb], widthFrac: 0.38 },
      { xFrac: 0.68, energy: frame.bass * 0.65 + frame.treble * 0.35, rgb: [gr, gg, gb], widthFrac: 0.35 },
      { xFrac: 0.86, energy: frame.treble, rgb: [pr, pg, pb], widthFrac: 0.28 }
    ];

    for (let i = 0; i < plumeBands.length; i++) {
      const p = plumeBands[i];
      const a = clamp((0.015 + p.energy * 0.30 + frame.beatPulse * 0.18) * scale, 0, 0.44);
      if (a <= 0.008) continue;
      const sway = Math.sin(this._phase * (0.45 + i * 0.12) + i * 1.7) * w * 0.04;
      const px = w * p.xFrac + sway;
      const py = h * (0.76 - p.energy * 0.26 - frame.beatPulse * 0.06);
      const rad = Math.max(w, h) * p.widthFrac * (0.58 + p.energy * 0.52 + frame.beatPulse * 0.28);
      const col = palette.prism
        ? hslToRgb255((this._phase * 22 + i * 78) % 360, 82, 62)
        : p.rgb;

      const grad = ctx.createRadialGradient(px, py, 0, px, py, rad);
      grad.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${a.toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(${col[0]},${col[1]},${col[2]},${(a * 0.32).toFixed(3)})`);
      grad.addColorStop(0.78, `rgba(${col[0]},${col[1]},${col[2]},${(a * 0.06).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // Drifting bokeh embers: calm in quiet passages, visibly surge & bloom on real kicks
    const speedBoost = 0.25 + frame.overall * 4.2 + frame.beatPulse * 7.0;
    const sizeBoost = 0.72 + frame.bass * 1.15 + frame.beatPulse * 1.35;

    for (let i = 0; i < this._particles.length; i++) {
      const pt = this._particles[i];
      pt.x += pt.vx * dt * speedBoost * pt.depth;
      pt.y += pt.vy * dt * speedBoost * pt.depth;
      pt.twinkle += dt * (0.8 + frame.treble * 5.2);

      if (pt.y < -0.06) {
        pt.y = 1.06;
        pt.x = Math.random();
      }
      if (pt.x < -0.05) pt.x = 1.05;
      if (pt.x > 1.05) pt.x = -0.05;

      const px = pt.x * w;
      const py = pt.y * h;
      const r = pt.size * pt.depth * sizeBoost;
      const tw = 0.55 + 0.45 * Math.sin(pt.twinkle);
      const alpha = clamp((0.06 + frame.overall * 0.55 + frame.beatPulse * 0.35) * tw * pt.depth * scale, 0.015, 0.88);

      const col = palette.prism
        ? hslToRgb255((this._phase * 28 + pt.hueOff + i * 7) % 360, 86, 68)
        : (i % 3 === 0 ? [gr, gg, gb] : (i % 2 === 0 ? [sr, sg, sb] : [pr, pg, pb]));

      const pGrad = ctx.createRadialGradient(px, py, 0, px, py, r * 3.2);
      pGrad.addColorStop(0, `rgba(255,255,255,${(alpha * 0.92).toFixed(3)})`);
      pGrad.addColorStop(0.32, `rgba(${col[0]},${col[1]},${col[2]},${(alpha * 0.74).toFixed(3)})`);
      pGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(px, py, r * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

const backgroundVisualizerEngine = new BackgroundVisualizerEngine();
if (typeof window !== 'undefined') {
  window.VaultBackgroundVisualizer = backgroundVisualizerEngine;
}
export default backgroundVisualizerEngine;
