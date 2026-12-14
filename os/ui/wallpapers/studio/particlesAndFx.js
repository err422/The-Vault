/**
 * @fileoverview Layer 3 (Particles) & Layer 4 (Click & Cursor FX) 2D Canvas renderer
 * for VaultOS Wallpaper Studio. Zero dependencies, audio-reactive, pointer-interactive.
 * @module os/ui/wallpapers/studio/particlesAndFx
 */

import { hexToRgb } from './recipe.js';

const MATRIX_CHARS = '01アイウエオカキクケコサシスセソタチツテトナニヌネノVAULT';

function pickColor(colors) {
  const arr = [colors.c1, colors.c2, colors.c3];
  return arr[Math.floor(Math.random() * arr.length)];
}

export class ParticlesAndFxLayer {
  constructor(canvas) {
    this._canvas = canvas;
    this._ctx = canvas.getContext('2d');
    this._w = 1;
    this._h = 1;
    this._dpr = 1;

    this._particles = [];
    this._matrixCols = [];
    this._bursts = [];
    this._rings = [];
    this._bolts = [];
    this._glyphs = [];
    this._trail = [];

    this._px = -999;
    this._py = -999;
    this._lastTrailX = -999;
    this._lastTrailY = -999;
    this._mode = 'none';
    this._density = 0;
  }

  resize(w, h, dpr = 1) {
    this._w = Math.max(1, w);
    this._h = Math.max(1, h);
    this._dpr = Math.min(2, Math.max(0.5, dpr));
    this._canvas.width = Math.round(this._w * this._dpr);
    this._canvas.height = Math.round(this._h * this._dpr);
    if (this._ctx) {
      this._ctx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
    }
    this._rebuildMatrix();
  }

  _rebuildMatrix() {
    const step = 20;
    const cols = Math.ceil(this._w / step);
    this._matrixCols = Array.from({ length: cols }, () => ({
      y: Math.random() * this._h,
      speed: 65 + Math.random() * 140,
      char: MATRIX_CHARS[Math.floor(Math.random() * MATRIX_CHARS.length)],
      timer: 0,
    }));
  }

  _ensureParticles(recipe) {
    const mode = recipe.particles.mode;
    const target = mode === 'none' || mode === 'matrix' ? 0 : recipe.particles.density;
    if (mode !== this._mode) {
      this._mode = mode;
      this._particles = [];
      if (mode === 'matrix') this._rebuildMatrix();
    }
    while (this._particles.length < target) {
      this._particles.push(this._spawnParticle(mode, recipe.colors, true));
    }
    if (this._particles.length > target) {
      this._particles.length = target;
    }
    this._density = target;
  }

  _spawnParticle(mode, colors, randomY = false) {
    const w = this._w;
    const h = this._h;
    const hex = pickColor(colors);
    if (mode === 'embers') {
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : h + 12,
        vx: (Math.random() - 0.5) * 26,
        vy: -(35 + Math.random() * 75),
        r: 1.3 + Math.random() * 2.4,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 2,
        color: hex,
        alpha: 0.45 + Math.random() * 0.55,
      };
    }
    if (mode === 'bokeh') {
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 18,
        vy: (Math.random() - 0.5) * 18,
        r: 16 + Math.random() * 38,
        phase: Math.random() * Math.PI * 2,
        rot: 0,
        vrot: 0,
        color: hex,
        alpha: 0.08 + Math.random() * 0.16,
      };
    }
    if (mode === 'shards') {
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 44,
        vy: (Math.random() - 0.5) * 44,
        r: 4 + Math.random() * 7,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 2.2,
        color: hex,
        alpha: 0.4 + Math.random() * 0.5,
      };
    }
    // constellations | fireflies
    const spd = mode === 'fireflies' ? 24 : 38;
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * spd,
      vy: (Math.random() - 0.5) * spd,
      r: mode === 'fireflies' ? 1.8 + Math.random() * 2.8 : 1.5 + Math.random() * 2.1,
      phase: Math.random() * Math.PI * 2,
      rot: 0,
      vrot: 0,
      color: hex,
      alpha: 0.45 + Math.random() * 0.5,
    };
  }

  onPointerMove(x, y, recipe) {
    this._px = x;
    this._py = y;
    const mode = recipe.fx.cursor;
    const strength = recipe.fx.strength;
    if (mode === 'ribbon') {
      this._trail.push({ x, y, life: 1.0, color: recipe.colors.c2 });
      if (this._trail.length > 36) this._trail.shift();
    } else if (mode === 'stardust') {
      const dx = x - this._lastTrailX;
      const dy = y - this._lastTrailY;
      if (dx * dx + dy * dy > 36) {
        this._lastTrailX = x;
        this._lastTrailY = y;
        const count = Math.max(1, Math.round(2 * strength));
        for (let i = 0; i < count; i++) {
          this._bursts.push({
            x: x + (Math.random() - 0.5) * 8,
            y: y + (Math.random() - 0.5) * 8,
            vx: (Math.random() - 0.5) * 42,
            vy: (Math.random() - 0.5) * 42 - 10,
            r: 1.2 + Math.random() * 2.2,
            life: 1.0,
            decay: 1.5 + Math.random() * 0.9,
            gravity: 12,
            color: pickColor(recipe.colors),
          });
        }
        if (this._bursts.length > 260) this._bursts.splice(0, this._bursts.length - 260);
      }
    }
  }

  onPointerDown(x, y, recipe) {
    const mode = recipe.fx.click;
    if (mode === 'none') return;
    const strength = recipe.fx.strength;
    const colors = recipe.colors;

    if (mode === 'shockwave') {
      const palette = [colors.c1, colors.c2, colors.c3];
      for (let i = 0; i < 3; i++) {
        this._rings.push({
          x,
          y,
          r: 4 + i * 6,
          maxR: (125 + i * 42) * strength,
          life: 1.0,
          delay: i * 0.055,
          color: palette[i % palette.length],
          lineWidth: 2.6 - i * 0.55,
        });
      }
      // Push nearby particles outward
      for (const p of this._particles) {
        const dx = p.x - x;
        const dy = p.y - y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 220 * strength) {
          const push = (1 - dist / (220 * strength)) * 180 * strength;
          p.vx += (dx / dist) * push;
          p.vy += (dy / dist) * push;
        }
      }
    } else if (mode === 'fireworks') {
      const count = Math.round(28 * strength);
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.22;
        const spd = (80 + Math.random() * 190) * strength;
        this._bursts.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 1.8 + Math.random() * 2.6,
          life: 1.0,
          decay: 1.15 + Math.random() * 0.55,
          gravity: 190,
          color: pickColor(colors),
        });
      }
    } else if (mode === 'splash') {
      const count = Math.round(20 * strength);
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (45 + Math.random() * 165) * strength;
        this._bursts.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 4 + Math.random() * 7.5,
          life: 1.0,
          decay: 1.35 + Math.random() * 0.6,
          gravity: 40,
          color: pickColor(colors),
          soft: true,
        });
      }
      this._rings.push({
        x,
        y,
        r: 8,
        maxR: 95 * strength,
        life: 0.85,
        delay: 0,
        color: colors.c2,
        lineWidth: 2,
      });
    } else if (mode === 'lightning') {
      const branches = Math.max(3, Math.round(5 * strength));
      for (let b = 0; b < branches; b++) {
        const pts = [{ x, y }];
        let cx = x;
        let cy = y;
        let ang = Math.random() * Math.PI * 2;
        const segs = 7 + Math.floor(Math.random() * 5);
        for (let s = 0; s < segs; s++) {
          ang += (Math.random() - 0.5) * 1.15;
          const len = (18 + Math.random() * 26) * strength;
          cx += Math.cos(ang) * len;
          cy += Math.sin(ang) * len;
          pts.push({ x: cx, y: cy });
        }
        this._bolts.push({ pts, life: 1.0, color: b % 2 === 0 ? colors.c2 : colors.c1 });
      }
    } else if (mode === 'glyphs') {
      const tokens = recipe.fx.glyphs.split(/\s+/).filter(Boolean);
      const pool = tokens.length ? tokens : ['✦', '★', '⚡', '◆'];
      const count = Math.round(8 * strength);
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.1;
        const spd = (55 + Math.random() * 115) * strength;
        this._glyphs.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          rot: (Math.random() - 0.5) * 0.6,
          vrot: (Math.random() - 0.5) * 2.5,
          size: 14 + Math.random() * 14,
          text: pool[Math.floor(Math.random() * pool.length)],
          life: 1.0,
          color: pickColor(colors),
        });
      }
    }
  }

  hasActiveFx(recipe) {
    return (
      recipe.particles.mode !== 'none' ||
      recipe.fx.cursor !== 'none' ||
      this._bursts.length > 0 ||
      this._rings.length > 0 ||
      this._bolts.length > 0 ||
      this._glyphs.length > 0 ||
      this._trail.length > 0
    );
  }

  step(dt, recipe, audio) {
    const ctx = this._ctx;
    if (!ctx) return;
    this._ensureParticles(recipe);

    const w = this._w;
    const h = this._h;
    ctx.clearRect(0, 0, w, h);

    const audioBoost = recipe.audio.enabled && audio?.active
      ? 1 + audio.bass * 1.4 * recipe.audio.sensitivity
      : 1;
    const pMode = recipe.particles.mode;
    const pSpeed = recipe.particles.speed * audioBoost;
    const pSize = recipe.particles.size;
    const pAlpha = recipe.particles.opacity;
    const cursorMode = recipe.fx.cursor;
    const fxStrength = recipe.fx.strength;

    // ── Cursor Spotlight Glow ──
    if (cursorMode === 'spotlight' && this._px > -500) {
      const [r, g, b] = hexToRgb(recipe.colors.c1);
      const rad = 190 * fxStrength * (audioBoost > 1 ? 1 + (audioBoost - 1) * 0.25 : 1);
      const grad = ctx.createRadialGradient(this._px, this._py, 0, this._px, this._py, rad);
      grad.addColorStop(0, `rgba(${r},${g},${b},0.22)`);
      grad.addColorStop(0.5, `rgba(${r},${g},${b},0.07)`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(this._px, this._py, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // ── Matrix Rain ──
    if (pMode === 'matrix') {
      ctx.font = `600 ${Math.round(13 * pSize)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const [r1, g1, b1] = hexToRgb(recipe.colors.c1);
      const [r2, g2, b2] = hexToRgb(recipe.colors.c2);
      const stepX = 20;
      const activeRatio = Math.min(1, recipe.particles.density / 110);
      for (let i = 0; i < this._matrixCols.length; i++) {
        if ((i * 37) % 100 > activeRatio * 100) continue;
        const col = this._matrixCols[i];
        col.y += col.speed * pSpeed * dt;
        col.timer += dt;
        if (col.timer > 0.12) {
          col.timer = 0;
          col.char = MATRIX_CHARS[Math.floor(Math.random() * MATRIX_CHARS.length)];
        }
        if (col.y > h + 140) col.y = -20 - Math.random() * 140;
        const x = i * stepX;
        // Draw short luminous tail
        for (let t = 0; t < 7; t++) {
          const ty = col.y - t * 15 * pSize;
          if (ty < -20 || ty > h + 20) continue;
          const a = (1 - t / 7) * pAlpha;
          ctx.fillStyle = t === 0
            ? `rgba(${r2},${g2},${b2},${Math.min(1, a * 1.25)})`
            : `rgba(${r1},${g1},${b1},${a * 0.72})`;
          const ch = MATRIX_CHARS[(i + t + Math.floor(col.y / 24)) % MATRIX_CHARS.length];
          ctx.fillText(ch, x, ty);
        }
      }
    }

    // ── Standard Particles ──
    if (this._particles.length > 0) {
      const forceSign = cursorMode === 'repel' ? 1 : cursorMode === 'attract' ? -1 : 0;
      const forceRadius = 175 * fxStrength;

      for (let i = 0; i < this._particles.length; i++) {
        const p = this._particles[i];
        p.phase += dt * (pMode === 'fireflies' ? 2.4 : 1.4);

        if (forceSign !== 0 && this._px > -500) {
          const dx = p.x - this._px;
          const dy = p.y - this._py;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist < forceRadius) {
            const f = (1 - dist / forceRadius) * 260 * fxStrength * dt * forceSign;
            p.vx += (dx / dist) * f;
            p.vy += (dy / dist) * f;
          }
        }

        // Gentle velocity damping back to ambient drift
        p.vx *= Math.pow(0.92, dt);
        if (pMode !== 'embers') p.vy *= Math.pow(0.92, dt);

        p.x += (p.vx + (pMode === 'embers' ? Math.sin(p.phase) * 16 : 0)) * pSpeed * dt;
        p.y += p.vy * pSpeed * dt;
        p.rot += p.vrot * dt;

        // Wrap around edges
        if (pMode === 'embers') {
          if (p.y < -16) {
            p.y = h + 12;
            p.x = Math.random() * w;
          }
          if (p.x < -16) p.x = w + 12;
          else if (p.x > w + 16) p.x = -12;
        } else {
          const pad = p.r + 12;
          if (p.x < -pad) p.x = w + pad;
          else if (p.x > w + pad) p.x = -pad;
          if (p.y < -pad) p.y = h + pad;
          else if (p.y > h + pad) p.y = -pad;
        }

        const [r, g, b] = hexToRgb(p.color);
        const pulse = pMode === 'fireflies' ? 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(p.phase)) : 1;
        const alpha = p.alpha * pAlpha * pulse;
        const rad = p.r * pSize * (audioBoost > 1 ? 1 + (audioBoost - 1) * 0.2 : 1);

        if (pMode === 'bokeh') {
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
          grad.addColorStop(0, `rgba(${r},${g},${b},${alpha})`);
          grad.addColorStop(0.6, `rgba(${r},${g},${b},${alpha * 0.4})`);
          grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fill();
        } else if (pMode === 'shards') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.strokeStyle = `rgba(${r},${g},${b},${alpha})`;
          ctx.fillStyle = `rgba(${r},${g},${b},${alpha * 0.22})`;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(0, -rad);
          ctx.lineTo(rad * 0.85, rad * 0.65);
          ctx.lineTo(-rad * 0.85, rad * 0.65);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Constellation links
      if (pMode === 'constellations') {
        const linkDist = 128;
        const linkDistSq = linkDist * linkDist;
        const [lr, lg, lb] = hexToRgb(recipe.colors.c2);
        ctx.lineWidth = 1;
        for (let i = 0; i < this._particles.length; i++) {
          const a = this._particles[i];
          for (let j = i + 1; j < this._particles.length; j++) {
            const b = this._particles[j];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < linkDistSq) {
              const t = 1 - Math.sqrt(d2) / linkDist;
              ctx.strokeStyle = `rgba(${lr},${lg},${lb},${t * 0.34 * pAlpha})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
          if (this._px > -500) {
            const dx = a.x - this._px;
            const dy = a.y - this._py;
            const d2 = dx * dx + dy * dy;
            if (d2 < linkDistSq * 1.65) {
              const t = 1 - Math.sqrt(d2) / (linkDist * 1.28);
              ctx.strokeStyle = `rgba(${lr},${lg},${lb},${t * 0.58 * pAlpha})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(this._px, this._py);
              ctx.stroke();
            }
          }
        }
      }
    }

    // ── Cursor Ribbon Trail ──
    if (this._trail.length > 1) {
      const [r, g, b] = hexToRgb(recipe.colors.c2);
      for (let i = this._trail.length - 1; i >= 0; i--) {
        this._trail[i].life -= dt * 2.8;
        if (this._trail[i].life <= 0) this._trail.splice(i, 1);
      }
      ctx.lineCap = 'round';
      for (let i = 1; i < this._trail.length; i++) {
        const prev = this._trail[i - 1];
        const curr = this._trail[i];
        ctx.strokeStyle = `rgba(${r},${g},${b},${curr.life * 0.65})`;
        ctx.lineWidth = Math.max(0.8, curr.life * 5.5 * fxStrength);
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.stroke();
      }
    }

    // ── Shockwave Rings ──
    for (let i = this._rings.length - 1; i >= 0; i--) {
      const ring = this._rings[i];
      if (ring.delay > 0) {
        ring.delay -= dt;
        continue;
      }
      ring.life -= dt * 1.65;
      if (ring.life <= 0) {
        this._rings.splice(i, 1);
        continue;
      }
      const progress = 1 - ring.life;
      const eased = 1 - Math.pow(1 - progress, 3);
      const rad = ring.r + (ring.maxR - ring.r) * eased;
      const [r, g, b] = hexToRgb(ring.color);
      ctx.strokeStyle = `rgba(${r},${g},${b},${ring.life * 0.85})`;
      ctx.lineWidth = Math.max(0.6, ring.lineWidth * ring.life);
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    // ── Bursts (Fireworks / Splash / Stardust) ──
    for (let i = this._bursts.length - 1; i >= 0; i--) {
      const pt = this._bursts[i];
      pt.life -= dt * pt.decay;
      if (pt.life <= 0) {
        this._bursts.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.vx *= Math.pow(0.25, dt);
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      const [r, g, b] = hexToRgb(pt.color);
      const rad = Math.max(0.5, pt.r * (pt.soft ? 0.5 + (1 - pt.life) * 0.9 : pt.life));
      ctx.fillStyle = `rgba(${r},${g},${b},${pt.life * (pt.soft ? 0.45 : 0.9)})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // ── Lightning Bolts ──
    for (let i = this._bolts.length - 1; i >= 0; i--) {
      const bolt = this._bolts[i];
      bolt.life -= dt * 3.6;
      if (bolt.life <= 0) {
        this._bolts.splice(i, 1);
        continue;
      }
      const [r, g, b] = hexToRgb(bolt.color);
      ctx.strokeStyle = `rgba(${r},${g},${b},${bolt.life})`;
      ctx.lineWidth = 2.2 * bolt.life;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      bolt.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${bolt.life * 0.75})`;
      ctx.lineWidth = 0.85 * bolt.life;
      ctx.stroke();
    }

    // ── Floating Glyphs ──
    for (let i = this._glyphs.length - 1; i >= 0; i--) {
      const g = this._glyphs[i];
      g.life -= dt * 1.15;
      if (g.life <= 0) {
        this._glyphs.splice(i, 1);
        continue;
      }
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.vy += 45 * dt;
      g.rot += g.vrot * dt;
      const [r, gr, b] = hexToRgb(g.color);
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.rot);
      ctx.font = `700 ${Math.round(g.size)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(${r},${gr},${b},${g.life})`;
      ctx.fillText(g.text, 0, 0);
      ctx.restore();
    }
  }
}
