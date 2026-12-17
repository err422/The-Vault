/**
 * @fileoverview Studio Show Prize Wheel Physics Engine (2D High-DPI Canvas).
 * Used by BOTH the Lobby Daily Bonus Wheel modal popup and Big Spin Prize Wheel game.
 * Features:
 * - Alternating warm LED rim chase bulbs (idle glow, spin chase, win celebration strobe)
 * - Metallic gold rim pegs with radial velvet wedge gradients
 * - Spring-flexing brass top pointer flapper that physically kicks on each peg pass
 * - Deterministic exact-wedge physics settle + peg-tick sound hooks
 * @module os/apps/casino/shared/studioWheel
 */

import soundEngine from '../../../core/SoundEngine.js';
import { isReducedMotion } from './casinoFx.js';

export function createStudioWheel(canvas, {
  segments = [],
  size = 340,
  hubLabel = '◈',
  onPegPass = null,
} = {}) {
  let segs = segments;
  let angle = -Math.PI / 2;
  let spinning = false;
  let celebrateUntil = 0;
  let winningIdx = -1;
  let flapperAngle = 0;
  let flapperVel = 0;
  let rafId = 0;
  let destroyed = false;
  let ledPhase = 0;

  // High-DPI crisp canvas scaling
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;

  function setSegments(nextSegments) {
    segs = nextSegments || [];
    winningIdx = -1;
    draw(performance.now());
  }

  function draw(now = performance.now()) {
    const ctx = canvas.getContext('2d');
    if (!ctx || !segs.length) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2 + 8; // Room at top for brass flapper housing
    const outerRimR = size * 0.445;
    const wheelR = outerRimR - 14;
    const hubR = Math.max(24, size * 0.088);
    const slice = (Math.PI * 2) / segs.length;
    const celebrating = now < celebrateUntil;

    // 1. Outer drop shadow + brushed brass studio housing
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, outerRimR + 4, 0, Math.PI * 2);
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    const rimGrad = ctx.createLinearGradient(cx - outerRimR, cy - outerRimR, cx + outerRimR, cy + outerRimR);
    rimGrad.addColorStop(0, '#443311');
    rimGrad.addColorStop(0.28, '#f5d26a');
    rimGrad.addColorStop(0.52, '#8a6214');
    rimGrad.addColorStop(0.78, '#fae08c');
    rimGrad.addColorStop(1, '#3b2b0d');
    ctx.fillStyle = rimGrad;
    ctx.fill();
    ctx.restore();

    // Dark recessed LED bezel track
    ctx.beginPath();
    ctx.arc(cx, cy, outerRimR - 1.5, 0, Math.PI * 2);
    ctx.fillStyle = '#0e0f17';
    ctx.fill();

    // 2. 24 Alternating Warm LED Rim Chase Bulbs
    const bulbCount = 24;
    const bulbR = outerRimR - 7.5;
    const chaseStep = Math.floor(ledPhase);
    for (let i = 0; i < bulbCount; i++) {
      const a = (i / bulbCount) * Math.PI * 2 - Math.PI / 2;
      const bx = cx + Math.cos(a) * bulbR;
      const by = cy + Math.sin(a) * bulbR;
      const isLit = celebrating
        ? ((i + Math.floor(now / 120)) % 2 === 0)
        : spinning
          ? ((i + chaseStep) % 3 === 0)
          : ((i + Math.floor(now / 520)) % 2 === 0);

      ctx.beginPath();
      ctx.arc(bx, by, isLit ? 3.2 : 2.3, 0, Math.PI * 2);
      if (isLit) {
        ctx.fillStyle = celebrating ? '#fef08a' : '#fde047';
        ctx.shadowColor = '#f5c84c';
        ctx.shadowBlur = 8;
      } else {
        ctx.fillStyle = '#3b321d';
        ctx.shadowBlur = 0;
      }
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // 3. Wheel Wedges with Velvet Radial Lighting
    segs.forEach((seg, i) => {
      const a0 = angle + i * slice;
      const a1 = a0 + slice;
      const isWinner = celebrating && i === winningIdx;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, wheelR, a0, a1);
      ctx.closePath();

      const mid = (a0 + a1) / 2;
      const wGrad = ctx.createRadialGradient(cx, cy, hubR * 0.6, cx, cy, wheelR);
      wGrad.addColorStop(0, '#0c0e16');
      wGrad.addColorStop(0.32, seg.color || '#1c2030');
      wGrad.addColorStop(1, isWinner ? '#f5c84c' : (seg.color || '#1c2030'));
      ctx.fillStyle = wGrad;
      ctx.fill();

      // Brushed gold wedge divider
      ctx.strokeStyle = isWinner ? '#fef08a' : 'rgba(245, 200, 76, 0.5)';
      ctx.lineWidth = isWinner ? 2.4 : 1.1;
      ctx.stroke();

      // Label
      ctx.save();
      ctx.translate(cx + Math.cos(mid) * (wheelR * 0.67), cy + Math.sin(mid) * (wheelR * 0.67));
      ctx.rotate(mid + Math.PI / 2);
      const isHighlight = isWinner || seg.highlight || (seg.mult >= 5) || (seg.value >= 2000);
      ctx.fillStyle = isWinner ? '#11121a' : isHighlight ? '#fef08a' : (seg.mult === 0 ? 'rgba(255,255,255,0.48)' : '#f8fafc');
      const fontSize = segs.length >= 12 ? 11.5 : 13;
      ctx.font = `800 ${fontSize}px 'JetBrains Mono', ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(seg.label || ''), 0, 0);
      ctx.restore();
    });

    // Inner bevel shadow ring
    ctx.beginPath();
    ctx.arc(cx, cy, wheelR, 0, Math.PI * 2);
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 4. Metallic Gold Rim Pegs (one on every wedge boundary)
    const pegTrackR = wheelR - 3;
    for (let i = 0; i < segs.length; i++) {
      const a = angle + i * slice;
      const px = cx + Math.cos(a) * pegTrackR;
      const py = cy + Math.sin(a) * pegTrackR;
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      const pg = ctx.createRadialGradient(px - 1, py - 1, 0.5, px, py, 3.6);
      pg.addColorStop(0, '#ffffff');
      pg.addColorStop(0.5, '#f5c84c');
      pg.addColorStop(1, '#78500c');
      ctx.fillStyle = pg;
      ctx.fill();
    }

    // 5. Center Obsidian & 24k Gold Hub Cap
    ctx.beginPath();
    ctx.arc(cx, cy, hubR + 3, 0, Math.PI * 2);
    ctx.fillStyle = rimGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, hubR, 0, Math.PI * 2);
    const hubGrad = ctx.createRadialGradient(cx - 5, cy - 6, 2, cx, cy, hubR);
    hubGrad.addColorStop(0, '#222638');
    hubGrad.addColorStop(1, '#090a10');
    ctx.fillStyle = hubGrad;
    ctx.fill();

    ctx.fillStyle = '#f5c84c';
    ctx.font = `700 ${Math.round(hubR * 0.64)}px 'Playfair Display', Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hubLabel, cx, cy + 1);

    // 6. Spring-Flexing Brass Top Pointer Flapper (12 o'clock)
    const pivotX = cx;
    const pivotY = cy - outerRimR + 4;
    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(flapperAngle);
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;

    ctx.beginPath();
    ctx.moveTo(-10, -4);
    ctx.lineTo(10, -4);
    ctx.lineTo(0, 26);
    ctx.closePath();
    const flGrad = ctx.createLinearGradient(-10, -4, 10, 26);
    flGrad.addColorStop(0, '#fef08a');
    flGrad.addColorStop(0.45, '#f5c84c');
    flGrad.addColorStop(1, '#9a6b12');
    ctx.fillStyle = flGrad;
    ctx.fill();
    ctx.strokeStyle = '#3b2808';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Brass rivet pin
    ctx.beginPath();
    ctx.arc(0, -1, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#181a24';
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  // Gentle ambient idle loop for LED bulbs & celebration shimmer
  function idleLoop(now) {
    if (destroyed) return;
    if (!spinning) {
      // Relax flapper spring if non-zero
      if (Math.abs(flapperAngle) > 0.002 || Math.abs(flapperVel) > 0.002) {
        flapperVel += -flapperAngle * 0.28;
        flapperVel *= 0.72;
        flapperAngle += flapperVel;
      } else {
        flapperAngle = 0;
        flapperVel = 0;
      }
      draw(now);
    }
    if (!isReducedMotion()) {
      rafId = requestAnimationFrame(idleLoop);
    }
  }
  draw(performance.now());
  if (!isReducedMotion()) {
    rafId = requestAnimationFrame(idleLoop);
  }

  function spinTo(targetIdx, { duration = 5200, spins = 6 } = {}) {
    if (spinning || !segs.length) return Promise.resolve();
    spinning = true;
    winningIdx = targetIdx;
    celebrateUntil = 0;

    const slice = (Math.PI * 2) / segs.length;
    // Slight natural random offset within the winning wedge (never too close to a peg!)
    const jitter = (Math.random() - 0.5) * slice * 0.48;
    const targetMod = (-Math.PI / 2) - (targetIdx + 0.5) * slice + jitter;
    const startAngle = angle;
    const deltaMod = ((targetMod - startAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const actualSpins = isReducedMotion() ? 2 : spins;
    const actualDur = isReducedMotion() ? Math.min(850, duration) : duration;
    const endAngle = startAngle + actualSpins * Math.PI * 2 + deltaMod;

    const t0 = performance.now();
    let lastPegIdx = Math.floor((angle + Math.PI / 2) / slice);

    return new Promise((resolve) => {
      const step = (now) => {
        if (destroyed) {
          spinning = false;
          resolve();
          return;
        }
        const p = Math.min(1, (now - t0) / actualDur);
        // Smooth quartic-quintic blend for thrilling slow peg-by-peg crawl at the end
        const ease = 1 - Math.pow(1 - p, 4.15);
        const prevAngle = angle;
        angle = startAngle + (endAngle - startAngle) * ease;
        const angVel = Math.abs(angle - prevAngle);
        ledPhase += 0.25 + angVel * 1.4;

        // Detect peg crossing 12 o'clock (-PI/2)
        const curPegIdx = Math.floor((angle + Math.PI / 2) / slice);
        if (curPegIdx !== lastPegIdx) {
          lastPegIdx = curPegIdx;
          // Kick the brass flapper left with intensity proportional to speed
          flapperVel = Math.max(-0.55, -0.22 - Math.min(0.32, angVel * 2.2));
          if (p < 0.985) {
            try { soundEngine.playCasinoTick(curPegIdx); } catch {}
            onPegPass?.(curPegIdx);
          }
        }

        // Spring physics for the top flapper
        flapperVel += -flapperAngle * 0.34;
        flapperVel *= 0.72;
        flapperAngle = Math.max(-0.68, Math.min(0.45, flapperAngle + flapperVel));

        draw(now);

        if (p < 1) {
          requestAnimationFrame(step);
        } else {
          spinning = false;
          celebrateUntil = performance.now() + 2600;
          draw(performance.now());
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }

  return {
    setSegments,
    spinTo,
    redraw: () => draw(performance.now()),
    isSpinning: () => spinning,
    destroy: () => {
      destroyed = true;
      cancelAnimationFrame(rafId);
    },
  };
}
