/**
 * @fileoverview Plinko — High-DPI 2D Canvas pegboard featuring luminous brass
 * pegs with expanding gold hit ripples, glowing comet motion trails behind
 * falling gold balls, elastic spring-bouncing multiplier buckets, and Auto-Bet.
 * @module os/apps/casino/games/plinko
 */

import casinoService, { formatChips } from '../../../services/CasinoService.js';
import soundEngine from '../../../core/SoundEngine.js';
import { createBetConsole, createResultBanner } from '../shared/betControls.js';

const TABLES = {
  8: {
    low:  [5.6, 2.1, 1.1, 1.0, 0.5, 1.0, 1.1, 2.1, 5.6],
    med:  [13,  3.0, 1.3, 0.7, 0.4, 0.7, 1.3, 3.0, 13],
    high: [29,  4.0, 1.5, 0.3, 0.2, 0.3, 1.5, 4.0, 29],
  },
  12: {
    low:  [10,  3.0, 1.6, 1.4, 1.1, 1.0, 0.5, 1.0, 1.1, 1.4, 1.6, 3.0, 10],
    med:  [33,  11,  4.0, 2.0, 1.1, 0.6, 0.3, 0.6, 1.1, 2.0, 4.0, 11,  33],
    high: [120, 24,  8.1, 2.0, 0.7, 0.2, 0.2, 0.2, 0.7, 2.0, 8.1, 24,  120],
  },
  16: {
    low:  [16,  9.0, 2.0, 1.4, 1.4, 1.2, 1.1, 1.0, 0.5, 1.0, 1.1, 1.2, 1.4, 1.4, 2.0, 9.0, 16],
    med:  [110, 41,  10,  5.0, 3.0, 1.5, 1.0, 0.5, 0.3, 0.5, 1.0, 1.5, 3.0, 5.0, 10,  41,  110],
    high: [420, 110, 26,  9.0, 4.0, 2.0, 0.2, 0.2, 0.2, 0.2, 0.2, 2.0, 4.0, 9.0, 26,  110, 420],
  },
};

function bucketPalette(m) {
  if (m >= 20) return { top: '#f59e0b', bot: '#92400e', text: '#fef9c3' };
  if (m >= 4)  return { top: '#d97706', bot: '#78350f', text: '#fef08a' };
  if (m >= 1.2) return { top: '#16a34a', bot: '#14532d', text: '#ecfdf5' };
  if (m >= 0.8) return { top: '#334155', bot: '#1e293b', text: '#f1f5f9' };
  return { top: '#991b1b', bot: '#450a0a', text: '#fecaca' };
}

export function mountPlinko(container, { onShareWin }) {
  let rows = 12;
  let risk = 'med';
  let balls = [];
  let pegRipples = []; // { x, y, at }
  let pegFlashes = new Map();
  let bucketSprings = new Map(); // idx -> { at }
  let rafId = 0;
  let destroyed = false;

  const W = 620;
  const H = 420;
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  container.innerHTML = '';
  const layout = document.createElement('div');
  layout.className = 'oc-game-split';

  const stage = document.createElement('div');
  stage.className = 'oc-plinko-stage';

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.className = 'oc-plinko-canvas';

  const banner = createResultBanner(onShareWin);
  stage.append(canvas, banner.el);

  const side = document.createElement('div');
  side.className = 'oc-game-side';

  const cfgCard = document.createElement('div');
  cfgCard.className = 'oc-side-note';
  cfgCard.innerHTML = `
    <div class="oc-side-note-title">Board Configuration</div>
    <div class="oc-plinko-cfg">
      <div class="oc-muted-label">Risk Level</div>
      <div class="oc-seg-row" data-risk-row>
        <button type="button" class="oc-btn-subtle" data-risk="low">Low</button>
        <button type="button" class="oc-btn-subtle is-active" data-risk="med">Medium</button>
        <button type="button" class="oc-btn-subtle" data-risk="high">High</button>
      </div>
      <div class="oc-muted-label">Rows</div>
      <div class="oc-seg-row" data-rows-row>
        <button type="button" class="oc-btn-subtle" data-rows="8">8</button>
        <button type="button" class="oc-btn-subtle is-active" data-rows="12">12</button>
        <button type="button" class="oc-btn-subtle" data-rows="16">16</button>
      </div>
    </div>
  `;

  cfgCard.querySelectorAll('[data-risk]').forEach((b) => {
    b.addEventListener('click', () => {
      if (balls.length) return;
      risk = b.dataset.risk;
      cfgCard.querySelectorAll('[data-risk]').forEach((x) => x.classList.toggle('is-active', x === b));
      try { soundEngine.playClick(); } catch {}
    });
  });
  cfgCard.querySelectorAll('[data-rows]').forEach((b) => {
    b.addEventListener('click', () => {
      if (balls.length) return;
      rows = Number(b.dataset.rows);
      cfgCard.querySelectorAll('[data-rows]').forEach((x) => x.classList.toggle('is-active', x === b));
      try { soundEngine.playClick(); } catch {}
    });
  });

  const betConsole = createBetConsole({
    initialBet: 25,
    allowAuto: true,
    actionLabel: 'Drop Gold Ball',
    getLocked: () => false,
    onAction: (wager) => dropBall(wager, betConsole.isTurbo()),
    onAutoStep: (wager, turbo) => dropBall(wager, turbo),
  });

  side.append(betConsole.el, cfgCard);
  layout.append(stage, side);
  container.appendChild(layout);

  function getGeometry() {
    const topY = 30;
    const bottomY = H - 52;
    const rowGap = (bottomY - topY) / rows;
    const maxCols = rows + 2;
    const colGap = Math.min(34, (W - 56) / maxCols);
    return { w: W, h: H, topY, bottomY, rowGap, colGap };
  }

  function pegPos(r, c, g) {
    const pegsInRow = r + 3;
    const rowWidth = (pegsInRow - 1) * g.colGap;
    const startX = (g.w - rowWidth) / 2;
    return { x: startX + c * g.colGap, y: g.topY + r * g.rowGap };
  }

  function dropBall(wager, turbo) {
    const placed = casinoService.placeBet(wager);
    if (!placed.ok) {
      banner.show({ text: placed.error, tone: 'lose' });
      return Promise.resolve({ net: 0 });
    }
    try { soundEngine.playCasinoChip(1); } catch {}

    const dirs = [];
    let bucketIdx = 0;
    for (let r = 0; r < rows; r++) {
      const goRight = Math.random() < 0.5 ? 1 : 0;
      dirs.push(goRight);
      bucketIdx += goRight;
    }

    const mult = TABLES[rows][risk][bucketIdx];

    return new Promise((resolve) => {
      const g = getGeometry();
      const waypoints = [{ x: g.w / 2 + (Math.random() - 0.5) * 6, y: 10 }];
      let pos = 0;
      for (let r = 0; r < rows; r++) {
        const p = pegPos(r, pos + 1, g);
        waypoints.push({ x: p.x, y: p.y - 4.5, pegKey: `${r}:${pos + 1}`, px: p.x, py: p.y, row: r });
        pos += dirs[r];
      }
      const bucketCount = rows + 1;
      const bWidth = (bucketCount - 1) * g.colGap;
      const bX = (g.w - bWidth) / 2 + bucketIdx * g.colGap;
      waypoints.push({ x: bX, y: g.bottomY + 14 });

      balls.push({
        wager: placed.wager,
        mult,
        bucketIdx,
        waypoints,
        trail: [],
        seg: 0,
        t: 0,
        speed: turbo ? 0.16 : 0.068,
        resolve,
      });
    });
  }

  function tick() {
    if (destroyed) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.scale(dpr, dpr);
      const g = getGeometry();
      const now = performance.now();
      ctx.clearRect(0, 0, g.w, g.h);

      // Subtle velvet board radial spotlight
      const bg = ctx.createRadialGradient(g.w / 2, g.h * 0.4, 24, g.w / 2, g.h * 0.5, g.w * 0.65);
      bg.addColorStop(0, '#141928');
      bg.addColorStop(1, '#08090f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, g.w, g.h);

      // Expanding golden hit ripples around struck pegs
      const liveRipples = [];
      for (const rp of pegRipples) {
        const age = (now - rp.at) / 580;
        if (age >= 1) continue;
        liveRipples.push(rp);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, 4 + age * 16, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(245, 200, 76, ${(1 - age) * 0.8})`;
        ctx.lineWidth = 2 * (1 - age * 0.6);
        ctx.stroke();
      }
      pegRipples = liveRipples;

      // Luminous Brushed-Brass Pegs
      for (let r = 0; r < rows; r++) {
        const count = r + 3;
        for (let c = 0; c < count; c++) {
          const p = pegPos(r, c, g);
          const flashAt = pegFlashes.get(`${r}:${c}`) || 0;
          const hot = now - flashAt < 280;
          const rad = hot ? 4.8 : 3.6;

          const pegGrad = ctx.createRadialGradient(p.x - 1, p.y - 1, 0.4, p.x, p.y, rad);
          if (hot) {
            pegGrad.addColorStop(0, '#ffffff');
            pegGrad.addColorStop(0.45, '#fef08a');
            pegGrad.addColorStop(1, '#d97706');
          } else {
            pegGrad.addColorStop(0, '#fae08c');
            pegGrad.addColorStop(0.55, '#c4962c');
            pegGrad.addColorStop(1, '#573c0c');
          }
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fillStyle = pegGrad;
          if (hot) {
            ctx.shadowColor = '#f5c84c';
            ctx.shadowBlur = 12;
          }
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }

      // Spring-Bouncing Multiplier Buckets
      const mults = TABLES[rows][risk];
      const bucketW = Math.max(22, g.colGap - 4);
      const totalW = (mults.length - 1) * g.colGap;
      const startX = (g.w - totalW) / 2;

      mults.forEach((m, i) => {
        const spring = bucketSprings.get(i);
        let bounceY = 0;
        let litAlpha = 0;
        if (spring) {
          const age = (now - spring.at) / 460;
          if (age < 1) {
            // Damped elastic bounce downward then rebound
            bounceY = Math.sin(age * Math.PI * 2.2) * Math.exp(-age * 3.5) * 9;
            litAlpha = 1 - age;
          } else {
            bucketSprings.delete(i);
          }
        }

        const bx = startX + i * g.colGap - bucketW / 2;
        const by = g.bottomY + 8 + bounceY;
        const pal = bucketPalette(m);
        const bGrad = ctx.createLinearGradient(0, by, 0, by + 30);
        bGrad.addColorStop(0, pal.top);
        bGrad.addColorStop(1, pal.bot);

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(bx, by, bucketW, 30, 6);
        ctx.fillStyle = bGrad;
        if (litAlpha > 0.05) {
          ctx.shadowColor = '#f5c84c';
          ctx.shadowBlur = 14 * litAlpha;
        }
        ctx.fill();
        ctx.strokeStyle = litAlpha > 0.05 ? '#fef08a' : 'rgba(245,200,76,0.28)';
        ctx.lineWidth = litAlpha > 0.05 ? 2 : 1;
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = pal.text;
        ctx.font = `800 ${rows === 16 ? 8.5 : 10}px "JetBrains Mono", ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${m}×`, startX + i * g.colGap, by + 15.5);
      });

      // Falling Gold Balls with Luminous Comet Trails
      const remaining = [];
      for (const b of balls) {
        b.t += b.speed;
        if (b.t >= 1) {
          b.t -= 1;
          b.seg += 1;
          const wp = b.waypoints[b.seg];
          if (wp?.pegKey) {
            pegFlashes.set(wp.pegKey, now);
            pegRipples.push({ x: wp.px, y: wp.py, at: now });
            try { soundEngine.playCasinoPeg(wp.row); } catch {}
          }
        }
        if (b.seg >= b.waypoints.length - 1) {
          bucketSprings.set(b.bucketIdx, { at: now });
          const payout = Math.round(b.wager * b.mult);
          const record = casinoService.settleRound({
            game: 'plinko',
            wager: b.wager,
            payout,
            isPush: payout === b.wager,
          });
          if (record.net > 0) {
            try { soundEngine.playCasinoWin(b.mult >= 15 ? 'jackpot' : b.mult >= 3 ? 'big' : 'small'); } catch {}
            banner.show({
              text: `Landed in ${b.mult}×! Won ${formatChips(payout)} (+${formatChips(record.net)})`,
              tone: 'win',
              record,
            });
          } else {
            banner.show({
              text: `Landed in ${b.mult}× (${formatChips(payout)} returned)`,
              tone: b.mult < 1 ? 'lose' : 'neutral',
            });
          }
          b.resolve({ net: record.net });
          continue;
        }

        const p0 = b.waypoints[b.seg];
        const p1 = b.waypoints[b.seg + 1];
        const t = b.t;
        const x = p0.x + (p1.x - p0.x) * t;
        const arcY = Math.sin(t * Math.PI) * -9.5;
        const y = p0.y + (p1.y - p0.y) * (t * t * 0.4 + t * 0.6) + arcY;

        b.trail.push({ x, y });
        if (b.trail.length > 10) b.trail.shift();

        // Draw glowing comet tail
        const ballR = rows === 16 ? 5.2 : 6.4;
        for (let k = 0; k < b.trail.length - 1; k++) {
          const frac = (k + 1) / b.trail.length;
          const pt = b.trail[k];
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, ballR * frac * 0.78, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(245, 200, 76, ${frac * 0.42})`;
          ctx.fill();
        }

        // Specular 24k gold sphere
        const sphere = ctx.createRadialGradient(x - 1.8, y - 1.8, 0.8, x, y, ballR);
        sphere.addColorStop(0, '#ffffff');
        sphere.addColorStop(0.45, '#fef08a');
        sphere.addColorStop(0.85, '#f59e0b');
        sphere.addColorStop(1, '#92400e');
        ctx.beginPath();
        ctx.arc(x, y, ballR, 0, Math.PI * 2);
        ctx.fillStyle = sphere;
        ctx.shadowColor = '#f5c84c';
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.shadowBlur = 0;

        remaining.push(b);
      }
      balls = remaining;
      ctx.restore();
    }
    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);

  return () => {
    destroyed = true;
    cancelAnimationFrame(rafId);
    for (const b of balls) {
      const payout = Math.round(b.wager * b.mult);
      casinoService.settleRound({ game: 'plinko', wager: b.wager, payout });
      b.resolve({ net: payout - b.wager });
    }
    balls = [];
    betConsole.destroy();
  };
}
