/**
 * @fileoverview Crash (Multiplier Rocket) — Deep parallax starfield & altitude
 * grid canvas, custom pitched rocket ship with dynamic plasma thruster, parabolic
 * trail shifting gold -> emerald -> blazing plasma, live Cash-Out marker pinned
 * directly onto the flight curve, and shockwave explosion + particles + shake.
 * @module os/apps/casino/games/crash
 */

import casinoService, { formatChips } from '../../../services/CasinoService.js';
import soundEngine from '../../../core/SoundEngine.js';
import { createBetConsole, createResultBanner } from '../shared/betControls.js';
import { isReducedMotion, shakeElement } from '../shared/casinoFx.js';

function sampleCrashPoint() {
  const r = Math.random();
  if (r < 0.03) return 1.00;
  const raw = 0.97 / (1 - r);
  return Math.min(100, Math.max(1.01, Math.floor(raw * 100) / 100));
}

function getStageColors(mult, isCrash) {
  if (isCrash) return { stroke: '#ef4444', glow: '#f87171', fillTop: 'rgba(239,68,68,0.28)' };
  if (mult >= 5) return { stroke: '#c084fc', glow: '#f5c84c', fillTop: 'rgba(192,132,252,0.30)' };
  if (mult >= 2) return { stroke: '#34d399', glow: '#6ee7b7', fillTop: 'rgba(52,211,153,0.26)' };
  return { stroke: '#f5c84c', glow: '#fef08a', fillTop: 'rgba(245,200,76,0.26)' };
}

export function mountCrash(container, { onShareWin }) {
  let state = 'idle'; // idle | flying | crashed
  let currentMult = 1.0;
  let crashPoint = 1.0;
  let activeWager = 0;
  let cashedOut = false;
  let cashedMult = 0;
  let cashedSec = 0;
  let cashedPayout = 0;
  let autoCashout = 2.0;
  let startTime = 0;
  let crashTime = 0;
  let lastElapsedSec = 0;
  let rafId = 0;
  let destroyed = false;
  let lastTickMult = 1.0;
  const history = [];
  let explosionParticles = [];

  // Deterministic parallax starfield
  const stars = Array.from({ length: 54 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.7 + Math.random() * 1.5,
    speed: 0.03 + Math.random() * 0.08,
    alpha: 0.25 + Math.random() * 0.65,
  }));

  const W = 640;
  const H = 320;
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  container.innerHTML = '';
  const layout = document.createElement('div');
  layout.className = 'oc-game-split';

  const stage = document.createElement('div');
  stage.className = 'oc-crash-stage';

  const histStrip = document.createElement('div');
  histStrip.className = 'oc-crash-hist';

  const canvasWrap = document.createElement('div');
  canvasWrap.className = 'oc-crash-canvas-wrap';
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.className = 'oc-crash-canvas';

  const overlay = document.createElement('div');
  overlay.className = 'oc-crash-overlay';
  const multReadout = document.createElement('div');
  multReadout.className = 'oc-crash-mult tabular-nums';
  multReadout.textContent = '1.00×';
  const subReadout = document.createElement('div');
  subReadout.className = 'oc-crash-sub';
  subReadout.textContent = 'Place a wager to launch';
  overlay.append(multReadout, subReadout);
  canvasWrap.append(canvas, overlay);

  const cashoutBtn = document.createElement('button');
  cashoutBtn.type = 'button';
  cashoutBtn.className = 'oc-btn-gold oc-crash-cashout';
  cashoutBtn.textContent = 'Cash Out';
  cashoutBtn.disabled = true;

  const banner = createResultBanner(onShareWin);
  stage.append(histStrip, canvasWrap, cashoutBtn, banner.el);

  const side = document.createElement('div');
  side.className = 'oc-game-side';

  const autoCashBox = document.createElement('div');
  autoCashBox.className = 'oc-side-note';
  autoCashBox.innerHTML = `
    <div class="oc-side-note-title">Auto-Cashout Target (×)</div>
    <div class="oc-crash-auto-row">
      <input type="number" class="oc-mini-input tabular-nums" min="0" max="100" step="0.1" value="2.0" />
      <span class="oc-muted-label">0 = manual only</span>
    </div>
  `;
  const autoInput = autoCashBox.querySelector('input');
  autoInput.addEventListener('input', () => {
    autoCashout = Math.max(0, Math.min(100, Number(autoInput.value) || 0));
  });

  const betConsole = createBetConsole({
    initialBet: 50,
    allowAuto: false,
    actionLabel: 'Launch Rocket',
    getLocked: () => state === 'flying',
    onAction: (wager) => launchRound(wager),
  });

  side.append(betConsole.el, autoCashBox);
  layout.append(stage, side);
  container.appendChild(layout);

  function renderHistory() {
    histStrip.replaceChildren();
    if (!history.length) {
      const sp = document.createElement('span');
      sp.className = 'oc-muted-label';
      sp.textContent = 'Previous crash points appear here';
      histStrip.appendChild(sp);
      return;
    }
    for (const m of history.slice(0, 12)) {
      const el = document.createElement('span');
      el.className = `oc-crash-tag tabular-nums ${m >= 5 ? 'is-gold' : m >= 2 ? 'is-green' : 'is-red'}`;
      el.textContent = `${m.toFixed(2)}×`;
      histStrip.appendChild(el);
    }
  }

  function drawRocket(ctx, x, y, angleRad, mult, now) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angleRad);

    // Thruster plasma plume
    const flicker = 1 + Math.sin(now * 0.045) * 0.25;
    const flameLen = (16 + Math.min(20, mult * 2.4)) * flicker;
    const flameGrad = ctx.createLinearGradient(-10, 0, -10 - flameLen, 0);
    flameGrad.addColorStop(0, '#ffffff');
    flameGrad.addColorStop(0.35, mult >= 5 ? '#c084fc' : mult >= 2 ? '#34d399' : '#f5c84c');
    flameGrad.addColorStop(1, 'rgba(249,115,22,0)');

    ctx.beginPath();
    ctx.moveTo(-10, -4.5);
    ctx.lineTo(-10 - flameLen, 0);
    ctx.lineTo(-10, 4.5);
    ctx.closePath();
    ctx.fillStyle = flameGrad;
    ctx.fill();

    // Swept obsidian & gold fins
    ctx.fillStyle = '#c89b32';
    ctx.beginPath();
    ctx.moveTo(-4, -5);
    ctx.lineTo(-13, -12);
    ctx.lineTo(-10, -4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-4, 5);
    ctx.lineTo(-13, 12);
    ctx.lineTo(-10, 4);
    ctx.closePath();
    ctx.fill();

    // Fuselage body
    const bodyGrad = ctx.createLinearGradient(0, -7, 0, 7);
    bodyGrad.addColorStop(0, '#fef9c3');
    bodyGrad.addColorStop(0.45, '#f5c84c');
    bodyGrad.addColorStop(1, '#855810');
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.quadraticCurveTo(10, -7.5, -10, -6);
    ctx.lineTo(-11, 6);
    ctx.quadraticCurveTo(10, 7.5, 18, 0);
    ctx.closePath();
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = '#3b2808';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Cockpit window
    ctx.beginPath();
    ctx.arc(4, 0, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();
  }

  function drawScene(elapsedSec, now = performance.now()) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);

    // 1. Deep Starfield Backdrop
    const bgGrad = ctx.createRadialGradient(W * 0.72, H * 0.25, 20, W * 0.5, H * 0.5, W * 0.8);
    bgGrad.addColorStop(0, '#161b2e');
    bgGrad.addColorStop(0.6, '#0b0d16');
    bgGrad.addColorStop(1, '#06070c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const drift = state === 'flying' ? elapsedSec : lastElapsedSec;
    for (const s of stars) {
      const sx = ((s.x - drift * s.speed) % 1 + 1) % 1 * W;
      const sy = ((s.y + drift * s.speed * 0.35) % 1 + 1) % 1 * H;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(248, 250, 252, ${s.alpha})`;
      ctx.fill();
    }

    const padL = 44;
    const padR = 26;
    const padT = 26;
    const padB = 28;
    const maxSec = Math.max(6, elapsedSec * 1.16);
    const maxM = Math.max(2.5, currentMult * 1.18);
    const speedRate = betConsole.isTurbo() ? 0.14 : 0.085;

    const toX = (s) => padL + (s / maxSec) * (W - padL - padR);
    const toY = (m) => (H - padB) - ((m - 1) / (maxM - 1)) * (H - padT - padB);

    // 2. Altitude Grid Lines & Multiplier Axis Labels
    ctx.strokeStyle = 'rgba(245, 200, 76, 0.08)';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.42)';
    ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const mVal = 1 + ((maxM - 1) * i) / 4;
      const y = toY(mVal);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.fillText(`${mVal.toFixed(1)}×`, padL - 7, y);
    }

    if (elapsedSec <= 0) {
      // Idle rocket sitting ready on launchpad
      drawRocket(ctx, toX(0) + 12, toY(1) - 6, -0.45, 1, now);
      ctx.restore();
      return;
    }

    const isCrash = state === 'crashed';
    const pal = getStageColors(currentMult, isCrash);

    // 3. Parabolic Area Fill & Multi-Stage Luminous Curve
    const steps = 64;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const s = (elapsedSec * i) / steps;
      const m = Math.min(currentMult, Math.exp(speedRate * s));
      pts.push({ x: toX(s), y: toY(m) });
    }
    const tip = pts[pts.length - 1];
    const prev = pts[Math.max(0, pts.length - 3)];
    const heading = Math.atan2(tip.y - prev.y, Math.max(1, tip.x - prev.x));

    const areaGrad = ctx.createLinearGradient(0, padT, 0, H - padB);
    areaGrad.addColorStop(0, pal.fillTop);
    areaGrad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.lineTo(tip.x, H - padB);
    ctx.lineTo(pts[0].x, H - padB);
    ctx.closePath();
    ctx.fillStyle = areaGrad;
    ctx.fill();

    // Curve gradient along trajectory
    const lineGrad = ctx.createLinearGradient(pts[0].x, pts[0].y, tip.x, tip.y);
    if (isCrash) {
      lineGrad.addColorStop(0, '#f97316');
      lineGrad.addColorStop(1, '#ef4444');
    } else if (currentMult >= 5) {
      lineGrad.addColorStop(0, '#f5c84c');
      lineGrad.addColorStop(0.5, '#34d399');
      lineGrad.addColorStop(1, '#c084fc');
    } else if (currentMult >= 2) {
      lineGrad.addColorStop(0, '#f5c84c');
      lineGrad.addColorStop(1, '#34d399');
    } else {
      lineGrad.addColorStop(0, '#d4a233');
      lineGrad.addColorStop(1, '#fef08a');
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.restore();

    // 4. Pinned Live Cash-Out Marker Directly on the Curve
    if (cashedOut && cashedSec > 0) {
      const cx = toX(cashedSec);
      const cy = toY(cashedMult);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = '#34d399';
      ctx.shadowColor = '#34d399';
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.shadowBlur = 0;

      const label = `CASHED ${cashedMult.toFixed(2)}× · +${formatChips(cashedPayout)}`;
      ctx.font = '700 10.5px "JetBrains Mono", ui-monospace, monospace';
      const tw = ctx.measureText(label).width + 16;
      const bx = Math.min(W - padR - tw, Math.max(padL, cx - tw / 2));
      const by = Math.max(padT + 4, cy - 30);
      ctx.fillStyle = 'rgba(6, 40, 28, 0.92)';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#a7f3d0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + tw / 2, by + 10.5);
      ctx.restore();
    }

    // 5. Rocket Ship OR Shockwave Explosion
    if (!isCrash) {
      drawRocket(ctx, tip.x, tip.y, heading, currentMult, now);
    } else {
      const age = Math.min(1, (now - crashTime) / 900);
      // Expanding crimson/gold shockwave ring
      const ringR = 10 + age * 78;
      ctx.save();
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(248, 113, 113, ${(1 - age) * 0.9})`;
      ctx.lineWidth = 4 * (1 - age * 0.7);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(tip.x, tip.y, ringR * 0.55, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(245, 200, 76, ${(1 - age) * 0.75})`;
      ctx.lineWidth = 2.5 * (1 - age * 0.6);
      ctx.stroke();

      // Flying debris particles
      for (const p of explosionParticles) {
        const px = tip.x + p.vx * age * 90;
        const py = tip.y + p.vy * age * 90 + age * age * 36;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.8, p.r * (1 - age * 0.7)), 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, 1 - age);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  function launchRound(wager) {
    if (state === 'flying') return;
    const placed = casinoService.placeBet(wager);
    if (!placed.ok) {
      banner.show({ text: placed.error, tone: 'lose' });
      return;
    }

    activeWager = placed.wager;
    crashPoint = sampleCrashPoint();
    currentMult = 1.0;
    lastTickMult = 1.0;
    cashedOut = false;
    cashedMult = 0;
    cashedSec = 0;
    cashedPayout = 0;
    state = 'flying';
    startTime = performance.now();
    banner.clear();
    cashoutBtn.disabled = false;
    betConsole.syncUI();

    const speedRate = betConsole.isTurbo() ? 0.14 : 0.085;

    const loop = (now) => {
      if (destroyed) return;
      const elapsedSec = (now - startTime) / 1000;
      lastElapsedSec = elapsedSec;
      const m = Math.floor(Math.exp(speedRate * elapsedSec) * 100) / 100;

      if (!cashedOut && autoCashout >= 1.05 && m >= autoCashout && autoCashout < crashPoint) {
        currentMult = autoCashout;
        performCashout(elapsedSec);
      }

      if (m >= crashPoint) {
        currentMult = crashPoint;
        state = 'crashed';
        crashTime = now;
        explosionParticles = Array.from({ length: 28 }, () => {
          const a = Math.random() * Math.PI * 2;
          const sp = 0.4 + Math.random() * 1.1;
          return {
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            r: 2 + Math.random() * 3.5,
            color: ['#ef4444', '#f97316', '#f5c84c', '#fef08a'][Math.floor(Math.random() * 4)],
          };
        });
        finishCrash();
        animateExplosion(elapsedSec);
        return;
      }

      currentMult = m;
      if (m - lastTickMult >= 0.25) {
        lastTickMult = m;
        try { soundEngine.playCasinoTick(Math.floor(m * 2)); } catch {}
      }

      multReadout.textContent = `${currentMult.toFixed(2)}×`;
      const tierCls = currentMult >= 5 ? 'is-plasma' : currentMult >= 2 ? 'is-emerald' : 'is-flying';
      multReadout.className = `oc-crash-mult tabular-nums ${cashedOut ? 'is-win' : tierCls}`;
      if (cashedOut) {
        subReadout.textContent = `Cashed out at ${cashedMult.toFixed(2)}× · Watching flight...`;
      } else {
        const liveVal = Math.round(activeWager * currentMult);
        subReadout.textContent = `Live payout: ${formatChips(liveVal)}`;
        cashoutBtn.textContent = `Cash Out · ${formatChips(liveVal)}`;
      }

      drawScene(elapsedSec, now);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
  }

  function animateExplosion(finalElapsedSec) {
    if (isReducedMotion()) {
      drawScene(finalElapsedSec, crashTime + 450);
      return;
    }
    const boomFrame = (now) => {
      if (destroyed || state !== 'crashed') return;
      drawScene(finalElapsedSec, now);
      if (now - crashTime < 920) {
        rafId = requestAnimationFrame(boomFrame);
      }
    };
    rafId = requestAnimationFrame(boomFrame);
  }

  function performCashout(elapsedSec = lastElapsedSec) {
    if (state !== 'flying' || cashedOut) return;
    cashedOut = true;
    cashedMult = currentMult;
    cashedSec = elapsedSec;
    cashoutBtn.disabled = true;
    const payout = Math.round(activeWager * cashedMult);
    cashedPayout = payout;
    const record = casinoService.settleRound({
      game: 'crash',
      wager: activeWager,
      payout,
    });
    try { soundEngine.playCasinoWin(cashedMult >= 5 ? 'jackpot' : cashedMult >= 2.5 ? 'big' : 'small'); } catch {}
    banner.show({
      text: `Cashed out at ${cashedMult.toFixed(2)}×! Won ${formatChips(payout)} (+${formatChips(record.net)})`,
      tone: 'win',
      record,
    });
  }

  function finishCrash() {
    history.unshift(crashPoint);
    if (history.length > 15) history.pop();
    renderHistory();

    cashoutBtn.disabled = true;
    cashoutBtn.textContent = 'Cash Out';
    multReadout.textContent = `${crashPoint.toFixed(2)}×`;
    multReadout.className = 'oc-crash-mult tabular-nums is-crash';
    subReadout.textContent = `Crashed at ${crashPoint.toFixed(2)}×`;
    shakeElement(canvasWrap, 'oc-fx-impact-shake');
    try { soundEngine.playCasinoBoom(); } catch {}

    if (!cashedOut) {
      casinoService.settleRound({
        game: 'crash',
        wager: activeWager,
        payout: 0,
      });
      banner.show({ text: `Rocket crashed at ${crashPoint.toFixed(2)}×! -${formatChips(activeWager)}`, tone: 'lose' });
    }
    betConsole.syncUI();
  }

  cashoutBtn.addEventListener('click', () => performCashout());
  renderHistory();
  drawScene(0);

  return () => {
    destroyed = true;
    cancelAnimationFrame(rafId);
    if (state === 'flying' && !cashedOut && activeWager > 0) {
      casinoService.refundBet(activeWager);
    }
    betConsole.destroy();
  };
}
