/**
 * ============================================================================
 *  AmbientWallpaperEngine.js — Animated Desktop Ambient Scenes (Desktop Only)
 * ============================================================================
 *  Renders 5 lightweight hardware-friendly animated ambient scenes directly
 *  inside `.vault-desktop` (z-index: 1), strictly in Desktop mode:
 *   - aurora         : Flowing northern-lights ribbons tinted to active accent
 *   - rain           : Subtle nocturnal rain streaks + soft glass droplets
 *   - bokeh          : Soft out-of-focus drifting depth orbs
 *   - cyber-horizon  : Minimal vanishing-point perspective floor grid
 *   - matrix         : Understated obsidian vertical glyph rain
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

const VALID_SCENES = new Set(['none', 'aurora', 'rain', 'bokeh', 'cyber-horizon', 'matrix']);
const MATRIX_GLYPHS = '0123456789ABCDEFアイウエオカキクケコサシスセソタチツテトナニヌネノ';

function _hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16) || 139,
      g: parseInt(clean[1] + clean[1], 16) || 92,
      b: parseInt(clean[2] + clean[2], 16) || 246
    };
  }
  if (clean.length === 6) {
    return {
      r: parseInt(clean.slice(0, 2), 16) || 139,
      g: parseInt(clean.slice(2, 4), 16) || 92,
      b: parseInt(clean.slice(4, 6), 16) || 246
    };
  }
  return { r: 139, g: 92, b: 246 };
}

function _readAccentRgb() {
  const styles = getComputedStyle(document.documentElement);
  const rawRgb = styles.getPropertyValue('--vault-accent-rgb').trim();
  if (rawRgb) {
    const parts = rawRgb.split(',').map((n) => parseInt(n.trim(), 10));
    if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
      return { r: parts[0], g: parts[1], b: parts[2] };
    }
  }
  const hex = styles.getPropertyValue('--vault-accent-primary').trim() || '#8b5cf6';
  return _hexToRgb(hex);
}

function _isDesktopShell() {
  const mode = document.documentElement.dataset.shellMode;
  return mode !== 'phone' && mode !== 'tablet';
}

class AmbientWallpaperEngine {
  constructor() {
    this._canvas = null;
    this._ctx = null;
    this._host = null;
    this._raf = 0;
    this._lastTime = 0;
    this._elapsed = 0;
    this._width = 0;
    this._height = 0;
    this._dpr = 1;
    this._scene = 'none';
    this._intensity = 0.72;
    this._reducedMotion = false;
    this._theme = 'dark';
    this._accent = { r: 139, g: 92, b: 246 };

    // Per-scene particle pools
    this._rainDrops = [];
    this._bokehOrbs = [];
    this._matrixCols = [];
    this._matrixFontSize = 14;

    this._unsubs = [];
    this._onResize = this._handleResize.bind(this);
    this._onVisibility = this._syncLoop.bind(this);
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
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;display:block;';
    desktopRoot.insertBefore(canvas, desktopRoot.firstChild);

    this._canvas = canvas;
    this._ctx = canvas.getContext('2d', { alpha: true });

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

    this._handleResize();
    this._readFromSettings();
  }

  _readFromSettings() {
    const rawScene = settingsManager.get('ambientWallpaper') || 'none';
    const nextScene = VALID_SCENES.has(rawScene) ? rawScene : 'none';
    const nextIntensity = Math.max(0.25, Math.min(1, Number(settingsManager.get('ambientIntensity') ?? 0.72) || 0.72));
    const nextReduced = Boolean(settingsManager.get('reducedMotion')) || Boolean(settingsManager.get('potatoMode'));
    const nextTheme = settingsManager.get('theme') || 'dark';
    const sceneChanged = nextScene !== this._scene;

    this._scene = nextScene;
    this._intensity = nextIntensity;
    this._reducedMotion = nextReduced;
    this._theme = nextTheme;
    this._accent = _readAccentRgb();

    if (sceneChanged) {
      this._initSceneState();
    }

    this._syncLoop();
  }

  _handleResize() {
    if (!this._canvas || !this._host) return;
    const rect = this._host.getBoundingClientRect();
    this._width = Math.max(1, Math.round(rect.width || window.innerWidth));
    this._height = Math.max(1, Math.round(rect.height || window.innerHeight));
    // Cap DPR at 1.5 to stay silky on Chromebooks and Retina laptops
    this._dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this._canvas.width = Math.round(this._width * this._dpr);
    this._canvas.height = Math.round(this._height * this._dpr);
    if (this._ctx) {
      this._ctx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
    }
    this._initSceneState();
  }

  _initSceneState() {
    const w = Math.max(320, this._width || window.innerWidth);
    const h = Math.max(240, this._height || window.innerHeight);

    if (this._scene === 'rain') {
      const count = Math.min(110, Math.max(55, Math.round(w / 16)));
      this._rainDrops = Array.from({ length: count }, () => ({
        x: Math.random() * (w + 160) - 80,
        y: Math.random() * h,
        len: 16 + Math.random() * 32,
        speed: 260 + Math.random() * 340,
        alpha: 0.12 + Math.random() * 0.28,
        width: 0.7 + Math.random() * 0.9
      }));
    } else if (this._scene === 'bokeh') {
      const count = 22;
      this._bokehOrbs = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 42 + Math.random() * 115,
        vx: (Math.random() - 0.5) * 14,
        vy: -4 - Math.random() * 12,
        phase: Math.random() * Math.PI * 2,
        tint: i % 3 // 0: accent, 1: complementary, 2: soft neutral
      }));
    } else if (this._scene === 'matrix') {
      this._matrixFontSize = 14;
      const colStep = 22;
      const colCount = Math.ceil(w / colStep);
      this._matrixCols = Array.from({ length: colCount }, (_, idx) => ({
        x: idx * colStep + 6,
        y: Math.random() * h,
        speed: 44 + Math.random() * 88,
        trailLen: 8 + Math.floor(Math.random() * 12),
        seed: Math.floor(Math.random() * MATRIX_GLYPHS.length),
        timer: 0
      }));
    }
  }

  _shouldRun() {
    return (
      Boolean(this._canvas && this._ctx) &&
      this._scene !== 'none' &&
      !this._reducedMotion &&
      !document.hidden &&
      _isDesktopShell()
    );
  }

  _syncLoop() {
    if (!this._canvas || !this._ctx) return;

    if (!this._shouldRun()) {
      if (this._raf) {
        cancelAnimationFrame(this._raf);
        this._raf = 0;
      }
      this._ctx.clearRect(0, 0, this._width, this._height);
      this._canvas.style.opacity = '0';
      return;
    }

    this._canvas.style.opacity = '1';
    if (!this._raf) {
      this._lastTime = performance.now();
      this._raf = requestAnimationFrame(this._tick);
    }
  }

  _frame(now) {
    if (!this._shouldRun()) {
      this._raf = 0;
      return;
    }

    const rawDt = (now - this._lastTime) / 1000;
    // Cap frame rate gracefully to ~40fps for scenes that don't need 120Hz
    if (rawDt < 0.022) {
      this._raf = requestAnimationFrame(this._tick);
      return;
    }

    const dt = Math.min(0.08, Math.max(0.008, rawDt));
    this._lastTime = now;
    this._elapsed += dt;

    const ctx = this._ctx;
    ctx.clearRect(0, 0, this._width, this._height);

    switch (this._scene) {
      case 'aurora':
        this._drawAurora(ctx, this._elapsed);
        break;
      case 'rain':
        this._drawRain(ctx, dt);
        break;
      case 'bokeh':
        this._drawBokeh(ctx, dt, this._elapsed);
        break;
      case 'cyber-horizon':
        this._drawCyberHorizon(ctx, this._elapsed);
        break;
      case 'matrix':
        this._drawMatrix(ctx, dt);
        break;
      default:
        break;
    }

    this._raf = requestAnimationFrame(this._tick);
  }

  _drawAurora(ctx, t) {
    const w = this._width;
    const h = this._height;
    const { r, g, b } = this._accent;
    const isLight = this._theme === 'light';
    const power = this._intensity * (isLight ? 0.32 : 0.52);

    ctx.save();
    ctx.globalCompositeOperation = isLight ? 'multiply' : 'screen';

    const ribbons = [
      { yBase: h * 0.28, amp: 56, freq: 0.0022, speed: 0.32, spread: h * 0.34, color: [r, g, b], a: 0.56 * power },
      { yBase: h * 0.42, amp: 72, freq: 0.0017, speed: -0.24, spread: h * 0.38, color: [34, 211, 238], a: 0.42 * power },
      { yBase: h * 0.22, amp: 44, freq: 0.0029, speed: 0.19, spread: h * 0.28, color: [168, 85, 247], a: 0.38 * power }
    ];

    for (const band of ribbons) {
      const grad = ctx.createLinearGradient(0, band.yBase - band.spread, 0, band.yBase + band.spread);
      const [cr, cg, cb] = band.color;
      grad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, 0)`);
      grad.addColorStop(0.45, `rgba(${cr}, ${cg}, ${cb}, ${band.a.toFixed(3)})`);
      grad.addColorStop(0.7, `rgba(${cr}, ${cg}, ${cb}, ${(band.a * 0.45).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);

      ctx.beginPath();
      const step = Math.max(24, Math.round(w / 32));
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + step; x += step) {
        const wave1 = Math.sin(x * band.freq + t * band.speed) * band.amp;
        const wave2 = Math.cos(x * band.freq * 0.55 - t * band.speed * 0.7) * (band.amp * 0.45);
        ctx.lineTo(x, band.yBase + wave1 + wave2);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }

    ctx.restore();
  }

  _drawRain(ctx, dt) {
    const w = this._width;
    const h = this._height;
    const { r, g, b } = this._accent;
    const isLight = this._theme === 'light';
    const power = this._intensity;
    const windX = -32;

    // Soft glass atmospheric haze at top
    const mist = ctx.createLinearGradient(0, 0, 0, h);
    mist.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(0.08 * power).toFixed(3)})`);
    mist.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, w, h);

    ctx.lineCap = 'round';
    for (const d of this._rainDrops) {
      d.x += windX * dt;
      d.y += d.speed * dt;
      if (d.y - d.len > h) {
        d.y = -d.len - Math.random() * 60;
        d.x = Math.random() * (w + 140);
      }
      if (d.x < -80) d.x = w + 60;

      const dx = (windX / d.speed) * d.len;
      const strokeAlpha = d.alpha * power * (isLight ? 0.85 : 1);
      ctx.strokeStyle = isLight
        ? `rgba(71, 85, 105, ${strokeAlpha.toFixed(3)})`
        : `rgba(216, 226, 255, ${strokeAlpha.toFixed(3)})`;
      ctx.lineWidth = d.width;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + dx, d.y - d.len);
      ctx.stroke();
    }
  }

  _drawBokeh(ctx, dt, t) {
    const w = this._width;
    const h = this._height;
    const { r, g, b } = this._accent;
    const isLight = this._theme === 'light';
    const power = this._intensity * (isLight ? 0.36 : 0.56);

    ctx.save();
    ctx.globalCompositeOperation = isLight ? 'multiply' : 'lighter';

    for (const orb of this._bokehOrbs) {
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;

      if (orb.y + orb.r < -20) {
        orb.y = h + orb.r + 10;
        orb.x = Math.random() * w;
      }
      if (orb.x < -orb.r - 20) orb.x = w + orb.r;
      if (orb.x > w + orb.r + 20) orb.x = -orb.r;

      const pulse = 0.72 + 0.28 * Math.sin(t * 0.7 + orb.phase);
      const alpha = 0.22 * power * pulse;

      let cr = r;
      let cg = g;
      let cb = b;
      if (orb.tint === 1) {
        cr = Math.min(255, Math.round(r * 0.4 + 40));
        cg = Math.min(255, Math.round(g * 0.6 + 115));
        cb = Math.min(255, Math.round(b * 0.7 + 90));
      } else if (orb.tint === 2) {
        cr = isLight ? 120 : 228;
        cg = isLight ? 115 : 232;
        cb = isLight ? 165 : 252;
      }

      const grad = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.r);
      grad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${(alpha * 1.15).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(${cr}, ${cg}, ${cb}, ${(alpha * 0.4).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawCyberHorizon(ctx, t) {
    const w = this._width;
    const h = this._height;
    const { r, g, b } = this._accent;
    const isLight = this._theme === 'light';
    const power = this._intensity;
    const horizonY = Math.round(h * 0.56);
    const vanishX = w * 0.5;

    // Soft horizon glow band
    const glow = ctx.createRadialGradient(vanishX, horizonY, 4, vanishX, horizonY, Math.max(w * 0.42, 260));
    glow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(0.26 * power).toFixed(3)})`);
    glow.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${(0.08 * power).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, horizonY - 220, w, 340);

    // Horizon line
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.36 * power).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.stroke();

    // Perspective vertical rays
    const rayCount = 18;
    const spread = w * 1.45;
    ctx.strokeStyle = isLight
      ? `rgba(${r}, ${g}, ${b}, ${(0.18 * power).toFixed(3)})`
      : `rgba(${r}, ${g}, ${b}, ${(0.22 * power).toFixed(3)})`;
    ctx.lineWidth = 1;

    for (let i = -rayCount / 2; i <= rayCount / 2; i++) {
      const bottomX = vanishX + (i / (rayCount / 2)) * spread;
      ctx.beginPath();
      ctx.moveTo(vanishX + i * 10, horizonY);
      ctx.lineTo(bottomX, h + 10);
      ctx.stroke();
    }

    // Gliding horizontal depth lines
    const lineCount = 12;
    const speed = 0.24;
    const floorH = h - horizonY;
    for (let i = 0; i < lineCount; i++) {
      const progress = ((i / lineCount) + (t * speed)) % 1;
      const eased = progress * progress; // perspective foreshortening
      const y = horizonY + eased * floorH;
      const alpha = (0.06 + eased * 0.26) * power;
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  _drawMatrix(ctx, dt) {
    const h = this._height;
    const { r, g, b } = this._accent;
    const isLight = this._theme === 'light';
    const power = this._intensity * (isLight ? 0.45 : 0.65);
    const fs = this._matrixFontSize;

    ctx.font = `600 ${fs}px "JetBrains Mono", ui-monospace, SFMono-Regular, monospace`;
    ctx.textBaseline = 'top';

    for (const col of this._matrixCols) {
      col.y += col.speed * dt;
      col.timer += dt;
      if (col.timer > 0.16) {
        col.timer = 0;
        col.seed = (col.seed + 1) % MATRIX_GLYPHS.length;
      }
      if (col.y - col.trailLen * fs > h) {
        col.y = -Math.random() * 160;
      }

      for (let i = 0; i < col.trailLen; i++) {
        const gy = col.y - i * (fs + 2);
        if (gy < -fs || gy > h) continue;
        const fade = 1 - i / col.trailLen;
        const charIdx = (col.seed + i * 7) % MATRIX_GLYPHS.length;
        const ch = MATRIX_GLYPHS[charIdx];
        if (i === 0) {
          ctx.fillStyle = isLight
            ? `rgba(${r}, ${g}, ${b}, ${(0.42 * power).toFixed(3)})`
            : `rgba(235, 248, 255, ${(0.34 * power).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(fade * 0.24 * power).toFixed(3)})`;
        }
        ctx.fillText(ch, col.x, gy);
      }
    }
  }

  destroy() {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = 0;
    }
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibility);
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
    if (this._canvas) {
      this._canvas.remove();
      this._canvas = null;
    }
    this._ctx = null;
    this._host = null;
  }
}

const ambientWallpaperEngine = new AmbientWallpaperEngine();
export default ambientWallpaperEngine;
