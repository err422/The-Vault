/**
 * @fileoverview Mesh Gradient, Plasma, Lava Lamp & Hypno Rings base engine
 * for VaultOS Wallpaper Studio.
 * @module os/ui/wallpapers/studio/engines/meshEngine
 */

import { hexToRgb } from '../recipe.js';

export function createMeshEngine(hostEl, initialRecipe) {
  const canvas = document.createElement('canvas');
  canvas.className = 'w-full h-full block';
  hostEl.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  let w = 1;
  let h = 1;
  let t = 0;
  let px = 0.5;
  let py = 0.5;
  let sx = 0.5;
  let sy = 0.5;

  const blobs = Array.from({ length: 6 }, (_, i) => ({
    ax: 0.25 + (i % 3) * 0.25,
    ay: 0.28 + Math.floor(i / 3) * 0.44,
    fx: 0.4 + i * 0.17,
    fy: 0.35 + i * 0.13,
    phase: i * 1.15,
    r: 0.34 + (i % 3) * 0.08,
    colorIdx: i % 3,
  }));

  return {
    resize(width, height, dpr) {
      // Half-res canvas is silky smooth for soft gradients and ultra-fast
      const scale = Math.min(1, dpr * 0.65);
      w = Math.max(1, Math.round(width * scale));
      h = Math.max(1, Math.round(height * scale));
      canvas.width = w;
      canvas.height = h;
    },

    onPointerMove(nx, ny) {
      px = nx;
      py = ny;
    },

    onPointerDown(nx, ny) {
      px = nx;
      py = ny;
      t += 0.35;
    },

    step(dt, recipe, audio) {
      if (!ctx) return;
      const bass = recipe.audio.enabled && audio?.active ? audio.bass * recipe.audio.sensitivity : 0;
      const speed = recipe.motion.speed * (1 + bass * 0.85);
      const intensity = recipe.motion.intensity;
      const scale = recipe.motion.scale;
      t += dt * speed;
      sx += (px - sx) * Math.min(1, dt * 4);
      sy += (py - sy) * Math.min(1, dt * 4);

      const palette = [
        hexToRgb(recipe.colors.c1),
        hexToRgb(recipe.colors.c2),
        hexToRgb(recipe.colors.c3),
      ];

      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = recipe.colors.bg;
      ctx.fillRect(0, 0, w, h);

      const style = recipe.meshStyle || 'blobs';
      const maxDim = Math.max(w, h);

      if (style === 'rings') {
        const cx = w * (0.5 + (sx - 0.5) * 0.18);
        const cy = h * (0.5 + (sy - 0.5) * 0.18);
        ctx.globalCompositeOperation = 'lighter';
        const ringCount = 12;
        for (let i = 0; i < ringCount; i++) {
          const prog = ((i / ringCount) + t * 0.09) % 1;
          const rad = prog * maxDim * 0.85 * scale * (1 + bass * 0.18);
          const [r, g, b] = palette[i % 3];
          const alpha = Math.sin(prog * Math.PI) * 0.38 * intensity;
          ctx.strokeStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
          ctx.lineWidth = Math.max(2, (1 - prog) * 28 * scale);
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
        return;
      }

      ctx.globalCompositeOperation = style === 'lava' ? 'screen' : 'lighter';
      for (let i = 0; i < blobs.length; i++) {
        const b = blobs[i];
        let bx;
        let by;
        if (style === 'plasma') {
          bx = w * (0.5 + Math.sin(t * b.fx + b.phase) * 0.42 + (sx - 0.5) * 0.16);
          by = h * (0.5 + Math.cos(t * b.fy * 1.3 + b.phase) * 0.42 + (sy - 0.5) * 0.16);
        } else if (style === 'lava') {
          bx = w * (b.ax + Math.sin(t * 0.5 + b.phase) * 0.14 + (sx - 0.5) * 0.08);
          by = h * ((b.ay + t * 0.06 * (i % 2 ? 1 : -1) + 10) % 1.2 - 0.1);
        } else {
          bx = w * (b.ax + Math.sin(t * b.fx + b.phase) * 0.22 + (sx - 0.5) * 0.14);
          by = h * (b.ay + Math.cos(t * b.fy + b.phase) * 0.22 + (sy - 0.5) * 0.14);
        }

        const rad = maxDim * b.r * scale * (style === 'lava' ? 0.65 : 1) * (1 + bass * 0.22);
        const [r, g, bl] = palette[b.colorIdx];
        const alpha = Math.min(0.85, (style === 'plasma' ? 0.42 : 0.48) * intensity);

        const grad = ctx.createRadialGradient(bx, by, 0, bx, by, rad);
        grad.addColorStop(0, `rgba(${r},${g},${bl},${alpha.toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(${r},${g},${bl},${(alpha * 0.38).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r},${g},${bl},0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(bx, by, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    },

    destroy() {
      canvas.remove();
    },
  };
}
