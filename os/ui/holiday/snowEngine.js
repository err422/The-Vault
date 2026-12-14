/**
 * ============================================================================
 *  snowEngine.js — Depth-layered Canvas Snowfall for VaultOS Holiday Edition
 * ============================================================================
 *  Renders 3 depth layers of drifting snowflakes (distant mist, soft mid-layer,
 *  and rare crystalline foreground flakes) with smooth mouse-breeze physics,
 *  flurry bursts, 30 FPS idle cap, and automatic pause when hidden or maximized.
 * ============================================================================
 */

import { isSnowActive } from '../../core/HolidayManager.js';

export function createSnowEngine({ desktopRoot }) {
  const canvas = document.createElement('canvas');
  canvas.id = 'vault-holiday-snow';
  canvas.className = 'vault-holiday-snow-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  desktopRoot.appendChild(canvas);

  let flakes = [];
  let rafId = 0;
  let lastFrame = 0;
  let mouseWind = 0;
  let targetWind = 0;
  let flurryBoost = 0;
  let snowW = window.innerWidth;
  let snowH = window.innerHeight;

  function createFlake(randomY = false, burst = false) {
    const w = snowW || window.innerWidth;
    const h = snowH || window.innerHeight;
    // 3 cozy depth layers: 0 = distant mist, 1 = mid soft flake, 2 = rare crystalline foreground
    const roll = Math.random();
    const layer = roll < 0.52 ? 0 : roll < 0.88 ? 1 : 2;
    const radius =
      layer === 0 ? 0.9 + Math.random() * 1.0 :
      layer === 1 ? 1.7 + Math.random() * 1.4 :
      2.6 + Math.random() * 1.6;
    const speedY =
      layer === 0 ? 12 + Math.random() * 10 :
      layer === 1 ? 22 + Math.random() * 16 :
      32 + Math.random() * 20;
    const alpha =
      layer === 0 ? 0.24 + Math.random() * 0.22 :
      layer === 1 ? 0.42 + Math.random() * 0.26 :
      0.58 + Math.random() * 0.24;

    return {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : -12 - Math.random() * 40,
      r: radius,
      vy: speedY * (burst ? 1.35 : 1),
      vx: (Math.random() - 0.5) * (layer === 0 ? 6 : 12),
      phase: Math.random() * Math.PI * 2,
      swayAmp: layer === 0 ? 6 : layer === 1 ? 13 : 20,
      swayFreq: 0.45 + Math.random() * 0.55,
      alpha,
      crystal: layer === 2 && Math.random() < 0.55,
      rot: Math.random() * Math.PI,
      rotSpeed: (Math.random() - 0.5) * 0.45,
      transient: burst
    };
  }

  function ensureFlakePool() {
    const area = (snowW || window.innerWidth) * (snowH || window.innerHeight);
    const targetCount = Math.max(48, Math.min(115, Math.round(area / 19000)));
    const persistent = flakes.filter((f) => !f.transient);
    if (persistent.length < targetCount) {
      const needed = targetCount - persistent.length;
      for (let i = 0; i < needed; i++) {
        flakes.push(createFlake(true, false));
      }
    } else if (persistent.length > targetCount + 16) {
      let trimmed = 0;
      const maxTrim = persistent.length - targetCount;
      flakes = flakes.filter((f) => {
        if (!f.transient && trimmed < maxTrim) {
          trimmed++;
          return false;
        }
        return true;
      });
    }
  }

  function resize() {
    if (!canvas.isConnected || !desktopRoot) return;
    const rect = desktopRoot.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || window.innerWidth));
    const h = Math.max(240, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    snowW = w;
    snowH = h;
    ensureFlakePool();
  }

  function setPointerX(clientX) {
    const w = window.innerWidth || 1;
    const norm = (clientX / w) * 2 - 1;
    targetWind = norm * 1.15;
  }

  function spawnFlurry(intensity = 1) {
    if (!isSnowActive()) return;
    flurryBoost = Math.min(2.2, flurryBoost + 0.9 * intensity);
    const extra = Math.min(48, Math.round(24 * intensity));
    for (let i = 0; i < extra; i++) {
      flakes.push(createFlake(false, true));
    }
    if (flakes.length > 200) {
      flakes = flakes.slice(-200);
    }
  }

  function stop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    canvas.classList.remove('is-running');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function start() {
    if (rafId) return;
    resize();
    canvas.classList.add('is-running');
    lastFrame = performance.now();

    const step = (now) => {
      const isLocked = document.body.classList.contains('auth-gated');
      const isCovered = !isLocked && (
        document.body.classList.contains('os-window-maximized') ||
        document.body.classList.contains('vault-touch-app-active')
      );
      if (
        !isSnowActive() ||
        document.hidden ||
        isCovered ||
        !ctx ||
        !canvas.isConnected
      ) {
        stop();
        return;
      }

      // Cap ambient snow at ~30 FPS to halve idle paint/CPU cost.
      const elapsedMs = now - lastFrame;
      if (elapsedMs < 32) {
        rafId = requestAnimationFrame(step);
        return;
      }

      const dt = Math.min(0.06, Math.max(0.001, elapsedMs / 1000));
      lastFrame = now;

      const w = snowW || window.innerWidth;
      const h = snowH || window.innerHeight;

      mouseWind += (targetWind - mouseWind) * Math.min(1, dt * 2.2);
      flurryBoost = Math.max(0, flurryBoost - dt * 0.55);

      ctx.clearRect(0, 0, w, h);

      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      const flakeColor = isLight ? '100, 116, 139' : '240, 248, 255';

      for (let i = flakes.length - 1; i >= 0; i--) {
        const f = flakes[i];
        f.phase += f.swayFreq * dt;
        const speedMult = 1 + flurryBoost * 0.45;
        f.y += f.vy * speedMult * dt;
        f.x += (f.vx + Math.sin(f.phase) * f.swayAmp + mouseWind * (f.r * 9)) * dt;
        f.rot += f.rotSpeed * dt;

        if (f.y > h + 14) {
          if (f.transient) {
            flakes.splice(i, 1);
            continue;
          }
          f.y = -10;
          f.x = Math.random() * w;
        }
        if (f.x < -18) f.x = w + 14;
        else if (f.x > w + 18) f.x = -14;

        ctx.save();
        ctx.globalAlpha = isLight ? f.alpha * 0.65 : f.alpha;

        if (f.crystal) {
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.strokeStyle = `rgba(${flakeColor}, 0.92)`;
          ctx.lineWidth = 0.85;
          const arm = f.r * 1.45;
          for (let a = 0; a < 3; a++) {
            ctx.beginPath();
            ctx.moveTo(-arm, 0);
            ctx.lineTo(arm, 0);
            ctx.stroke();
            ctx.rotate(Math.PI / 3);
          }
        } else {
          ctx.fillStyle = `rgb(${flakeColor})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
  }

  function destroy() {
    stop();
    canvas.remove();
    flakes = [];
  }

  return {
    start,
    stop,
    resize,
    setPointerX,
    spawnFlurry,
    destroy
  };
}
