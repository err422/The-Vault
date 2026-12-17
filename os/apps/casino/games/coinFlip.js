/**
 * @fileoverview Coin Flip (Double or Nothing) — Dedicated high-DPI 2D Canvas
 * 3D-Projected Physics Coin Toss engine featuring a real parabolic vertical
 * launch arc, rapid multi-rotation spin with dynamic milled edge thickness,
 * sweeping metallic specular light glint, damped metallic landing bounce, and
 * custom engraved artwork: 24k Gold Obsidian Vault emblem (Heads) vs.
 * Brushed Platinum Royal Crown (Tails).
 * @module os/apps/casino/games/coinFlip
 */

import casinoService, { formatChips } from '../../../services/CasinoService.js';
import soundEngine from '../../../core/SoundEngine.js';
import { createBetConsole, createResultBanner } from '../shared/betControls.js';
import { burstSparkles, isReducedMotion } from '../shared/casinoFx.js';

/**
 * Pre-renders ultra-crisp 256x256 engraved face textures for Heads (24k Gold Vault)
 * and Tails (Brushed Platinum Royal Crown) so 60fps 3D projection is razor sharp.
 */
function buildEngravedCoinTexture(face) {
  const S = 256;
  const off = document.createElement('canvas');
  off.width = S;
  off.height = S;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const cx = S / 2;
  const cy = S / 2;
  const r = S * 0.47;
  const isGold = face === 'heads';

  // Metallic radial coin body
  const baseGrad = ctx.createRadialGradient(cx - 34, cy - 38, 12, cx, cy, r);
  if (isGold) {
    baseGrad.addColorStop(0, '#fef3c7');
    baseGrad.addColorStop(0.35, '#f5c84c');
    baseGrad.addColorStop(0.75, '#b88318');
    baseGrad.addColorStop(1, '#6e4908');
  } else {
    baseGrad.addColorStop(0, '#ffffff');
    baseGrad.addColorStop(0.35, '#cbd5e1');
    baseGrad.addColorStop(0.75, '#64748b');
    baseGrad.addColorStop(1, '#334155');
  }

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = baseGrad;
  ctx.fill();

  // Outer raised lip & recessed inner dish
  ctx.lineWidth = 8;
  ctx.strokeStyle = isGold ? '#fef08a' : '#f1f5f9';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r - 12, 0, Math.PI * 2);
  ctx.strokeStyle = isGold ? 'rgba(92,58,6,0.65)' : 'rgba(15,23,42,0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Beaded mint border (36 tiny milled beads)
  const beadR = r - 18;
  ctx.fillStyle = isGold ? '#fef9c3' : '#f8fafc';
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * beadR, cy + Math.sin(a) * beadR, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dark enameled center medallion
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
  const medGrad = ctx.createRadialGradient(cx - 12, cy - 12, 6, cx, cy, r * 0.62);
  if (isGold) {
    medGrad.addColorStop(0, '#231c0d');
    medGrad.addColorStop(1, '#0b0c12');
  } else {
    medGrad.addColorStop(0, '#1e2538');
    medGrad.addColorStop(1, '#0a0d16');
  }
  ctx.fillStyle = medGrad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = isGold ? '#f5c84c' : '#e2e8f0';
  ctx.stroke();

  if (isGold) {
    // Engraved Obsidian Vault Emblem (Nested Diamond + Vault Dial)
    ctx.save();
    ctx.translate(cx, cy - 8);
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(34, 0);
    ctx.lineTo(0, 40);
    ctx.lineTo(-34, 0);
    ctx.closePath();
    ctx.fillStyle = 'rgba(245, 200, 76, 0.16)';
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#f5c84c';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.lineTo(21, 0);
    ctx.lineTo(0, 25);
    ctx.lineTo(-21, 0);
    ctx.closePath();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#fef08a';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#f5c84c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0e14';
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#fef08a';
    ctx.font = '800 17px "Playfair Display", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VAULT · HEADS', cx, cy + 54);
  } else {
    // Engraved Royal Sovereign Crown (Platinum Silver)
    ctx.save();
    ctx.translate(cx, cy - 8);
    ctx.beginPath();
    ctx.moveTo(-36, 20);
    ctx.lineTo(-42, -16);
    ctx.lineTo(-18, 2);
    ctx.lineTo(0, -28);
    ctx.lineTo(18, 2);
    ctx.lineTo(42, -16);
    ctx.lineTo(36, 20);
    ctx.closePath();
    const crGrad = ctx.createLinearGradient(0, -28, 0, 24);
    crGrad.addColorStop(0, '#ffffff');
    crGrad.addColorStop(0.6, '#cbd5e1');
    crGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = crGrad;
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Crown headband + jewels
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-35, 20, 70, 11, 4);
    ctx.fill();
    ctx.stroke();

    [[-42, -19], [0, -32], [42, -19]].forEach(([px, py]) => {
      ctx.beginPath();
      ctx.arc(px, py, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    });
    ctx.restore();

    ctx.fillStyle = '#f1f5f9';
    ctx.font = '800 17px "Playfair Display", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CROWN · TAILS', cx, cy + 54);
  }

  return off;
}

export function mountCoinFlip(container, { onShareWin }) {
  let pick = 'heads';
  let flipping = false;
  let rideActive = false;
  let rideWager = 0;
  let rideStreak = 0;
  let rideMult = 1;
  let destroyed = false;
  let rafId = 0;

  // Coin 3D physical state
  let currentFace = 'heads';
  let pitchRad = 0; // 0 = heads up, PI = tails up
  let yawTilt = 0;
  let heightPx = 0; // 0 = resting on velvet mat

  const headsTex = buildEngravedCoinTexture('heads');
  const tailsTex = buildEngravedCoinTexture('tails');

  const W = 380;
  const H = 260;
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  container.innerHTML = '';
  const layout = document.createElement('div');
  layout.className = 'oc-game-split';

  const stage = document.createElement('div');
  stage.className = 'oc-coin-stage';

  const hud = document.createElement('div');
  hud.className = 'oc-mines-hud tabular-nums';
  const streakEl = document.createElement('div');
  const multEl = document.createElement('div');
  const potEl = document.createElement('div');
  hud.append(streakEl, multEl, potEl);

  const coinWrap = document.createElement('div');
  coinWrap.className = 'oc-coin-canvas-wrap';
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.className = 'oc-coin-canvas';
  coinWrap.appendChild(canvas);

  const pickRow = document.createElement('div');
  pickRow.className = 'oc-coin-pick-row';
  const headsBtn = document.createElement('button');
  headsBtn.type = 'button';
  headsBtn.className = 'oc-btn-gold';
  headsBtn.textContent = '◈ Heads · 24k Vault';
  const tailsBtn = document.createElement('button');
  tailsBtn.type = 'button';
  tailsBtn.className = 'oc-btn-outline';
  tailsBtn.textContent = '♛ Tails · Platinum Crown';
  pickRow.append(headsBtn, tailsBtn);

  const rideRow = document.createElement('div');
  rideRow.className = 'oc-coin-ride-row';
  const rideBtn = document.createElement('button');
  rideBtn.type = 'button';
  rideBtn.className = 'oc-btn-gold';
  rideBtn.textContent = 'Double or Nothing (Flip Again)';
  const cashBtn = document.createElement('button');
  cashBtn.type = 'button';
  cashBtn.className = 'oc-btn-outline';
  cashBtn.textContent = 'Cash Out Pot';
  rideRow.append(rideBtn, cashBtn);
  rideRow.style.display = 'none';

  const banner = createResultBanner(onShareWin);
  stage.append(hud, coinWrap, pickRow, rideRow, banner.el);

  const side = document.createElement('div');
  side.className = 'oc-game-side';

  const betConsole = createBetConsole({
    initialBet: 50,
    allowAuto: false,
    actionLabel: 'Toss Coin (1.96×)',
    getLocked: () => flipping || rideActive,
    onAction: (wager) => startFlip(wager),
  });

  const note = document.createElement('div');
  note.className = 'oc-side-note';
  note.innerHTML = `
    <div class="oc-side-note-title">Double or Nothing Streak</div>
    <p>Each winning toss multiplies your pot by 1.96×. Cash out after any win, or Let It Ride to chain up to 10 consecutive flips.</p>
  `;

  side.append(betConsole.el, note);
  layout.append(stage, side);
  container.appendChild(layout);

  function drawCoinFrame() {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);

    const cx = W / 2;
    const floorY = H * 0.72;
    const baseR = 64;
    const coinY = floorY - 22 - heightPx;

    // 1. Subtle velvet spotlight pad & dynamic floor shadow that shrinks/softens as coin rises
    const liftNorm = Math.min(1, heightPx / 120);
    const shadowRx = baseR * (1.02 - liftNorm * 0.42);
    const shadowRy = 14 * (1 - liftNorm * 0.35);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, floorY + 26, shadowRx, shadowRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.58 - liftNorm * 0.34})`;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 12 + liftNorm * 14;
    ctx.fill();
    ctx.restore();

    // 2. 3D Projected Coin Disc with Milled Edge Thickness
    const cosP = Math.cos(pitchRad);
    const sinP = Math.sin(pitchRad);
    const scaleY = Math.abs(cosP);
    const showingHeads = cosP >= 0;
    const tex = showingHeads ? headsTex : tailsTex;
    // Slight dynamic zoom while airborne for genuine depth
    const perspectiveScale = 1 + liftNorm * 0.14;
    const drawR = baseR * perspectiveScale;
    const thicknessPx = 11 * perspectiveScale * Math.abs(sinP);

    ctx.save();
    ctx.translate(cx, coinY);
    ctx.rotate(yawTilt);

    // Draw stacked milled metallic rim slices behind the visible face
    const rimSteps = Math.max(1, Math.round(thicknessPx));
    const rimDir = sinP >= 0 ? 1 : -1;
    for (let s = rimSteps; s >= 1; s--) {
      const sy = rimDir * s;
      ctx.save();
      ctx.translate(0, sy);
      ctx.scale(1, Math.max(0.05, scaleY));
      ctx.beginPath();
      ctx.arc(0, 0, drawR, 0, Math.PI * 2);
      const isHighlightRidge = s % 2 === 0;
      ctx.fillStyle = showingHeads
        ? (isHighlightRidge ? '#d4a233' : '#78500c')
        : (isHighlightRidge ? '#94a3b8' : '#334155');
      ctx.fill();
      ctx.restore();
    }

    // Milled edge knurling glint along the exposed side wall
    if (thicknessPx > 2.2) {
      ctx.save();
      ctx.fillStyle = showingHeads ? 'rgba(254, 240, 138, 0.38)' : 'rgba(248, 250, 252, 0.32)';
      for (let k = -5; k <= 5; k++) {
        const kx = (k / 6) * drawR * 0.88;
        ctx.fillRect(kx - 1, rimDir > 0 ? 0 : -thicknessPx, 2, thicknessPx);
      }
      ctx.restore();
    }

    // Visible engraved coin face
    ctx.save();
    ctx.scale(1, Math.max(0.05, scaleY));
    ctx.beginPath();
    ctx.arc(0, 0, drawR, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(tex, -drawR, -drawR, drawR * 2, drawR * 2);

    // Sweeping Metallic Specular Sheen synced to spin angle
    const sheenPos = Math.sin(pitchRad * 1.5) * drawR * 1.35;
    const sheen = ctx.createLinearGradient(sheenPos - 36, -drawR, sheenPos + 36, drawR);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, `rgba(255,255,255,${0.22 + Math.abs(sinP) * 0.34})`);
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-drawR, -drawR, drawR * 2, drawR * 2);
    ctx.restore();

    ctx.restore();
    ctx.restore();
  }

  function syncUI() {
    headsBtn.className = pick === 'heads' ? 'oc-btn-gold' : 'oc-btn-outline';
    tailsBtn.className = pick === 'tails' ? 'oc-btn-gold' : 'oc-btn-outline';
    streakEl.innerHTML = `<span class="oc-hud-k">STREAK</span><strong>${rideStreak}</strong>`;
    multEl.innerHTML = `<span class="oc-hud-k">MULTIPLIER</span><strong class="oc-gold-text">${rideMult.toFixed(2)}×</strong>`;
    potEl.innerHTML = `<span class="oc-hud-k">ACTIVE POT</span><strong>${formatChips(rideActive ? Math.round(rideWager * rideMult) : 0)}</strong>`;
    rideRow.style.display = rideActive && !flipping ? 'flex' : 'none';
    rideBtn.disabled = flipping || rideStreak >= 10;
    cashBtn.disabled = flipping;
    cashBtn.textContent = `Cash Out · ${formatChips(Math.round(rideWager * rideMult))}`;
    betConsole.syncUI();
  }

  function runFlipAnimation(isContinuation) {
    flipping = true;
    banner.clear();
    syncUI();

    const outcome = Math.random() < 0.5 ? 'heads' : 'tails';
    const fast = betConsole.isTurbo() || isReducedMotion();
    const duration = fast ? 720 : 2150;
    const startPitch = currentFace === 'heads' ? 0 : Math.PI;
    // Always do an even/odd number of half-turns so cos(endPitch) matches exact outcome!
    const halfTurns = (fast ? 6 : 12) + ((outcome === currentFace) ? 0 : 1);
    const endPitch = startPitch + halfTurns * Math.PI;
    const peakHeight = fast ? 68 : 126;
    const t0 = performance.now();
    let bouncedOnce = false;

    try { soundEngine.playCasinoChip(isContinuation ? 4 : 2); } catch {}

    const step = (now) => {
      if (destroyed) return;
      const p = Math.min(1, (now - t0) / duration);

      // Phase 1 (0..0.72): Parabolic gravity launch arc + smooth readable spin
      // Phase 2 (0.72..1.0): Weighty damped metallic landing bounce + gentle pitch settle
      if (p < 0.72) {
        const fp = p / 0.72;
        heightPx = peakHeight * 4 * fp * (1 - fp);
        const spinEase = 1 - Math.pow(1 - fp, 2.0);
        pitchRad = startPitch + (endPitch - startPitch) * spinEase;
        yawTilt = Math.sin(fp * Math.PI * 2) * 0.13;
      } else {
        if (!bouncedOnce) {
          bouncedOnce = true;
          try { soundEngine.playCasinoChip(5); } catch {}
        }
        const bp = (p - 0.72) / 0.28;
        heightPx = Math.abs(Math.sin(bp * Math.PI * 2)) * (1 - bp) * 22;
        pitchRad = endPitch + Math.sin(bp * Math.PI * 2.5) * (1 - bp) * 0.26;
        yawTilt = Math.sin(bp * Math.PI * 2) * (1 - bp) * 0.07;
      }

      drawCoinFrame();

      if (p < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentFace = outcome;
        pitchRad = outcome === 'heads' ? 0 : Math.PI;
        heightPx = 0;
        yawTilt = 0;
        drawCoinFrame();
        finishFlip(outcome);
      }
    };

    rafId = requestAnimationFrame(step);
  }

  function finishFlip(outcome) {
    flipping = false;
    const won = outcome === pick;
    if (won) {
      rideStreak += 1;
      rideMult = Math.floor(Math.pow(1.96, rideStreak) * 100) / 100;
      rideActive = true;
      burstSparkles(coinWrap, { count: 16 });
      try { soundEngine.playCasinoWin(rideStreak >= 4 ? 'jackpot' : rideStreak >= 2 ? 'big' : 'small'); } catch {}
      banner.show({
        text: `Landed ${outcome.toUpperCase()}! Streak ${rideStreak} (${rideMult.toFixed(2)}× · ${formatChips(Math.round(rideWager * rideMult))}) — Cash Out or Let It Ride!`,
        tone: 'win',
      });
    } else {
      rideActive = false;
      rideStreak = 0;
      rideMult = 1;
      try { soundEngine.playCasinoLose(); } catch {}
      casinoService.settleRound({ game: 'coin-flip', wager: rideWager, payout: 0 });
      banner.show({ text: `Landed ${outcome.toUpperCase()}! Lost ${formatChips(rideWager)}.`, tone: 'lose' });
    }
    syncUI();
  }

  function startFlip(wager) {
    if (flipping || rideActive) return;
    const placed = casinoService.placeBet(wager);
    if (!placed.ok) {
      banner.show({ text: placed.error, tone: 'lose' });
      return;
    }
    rideWager = placed.wager;
    rideStreak = 0;
    rideMult = 1;
    runFlipAnimation(false);
  }

  function cashOut() {
    if (!rideActive || flipping) return;
    rideActive = false;
    const payout = Math.round(rideWager * rideMult);
    const record = casinoService.settleRound({ game: 'coin-flip', wager: rideWager, payout });
    const endedStreak = rideStreak;
    const endedMult = rideMult;
    rideStreak = 0;
    rideMult = 1;
    burstSparkles(coinWrap, { count: 20 });
    try { soundEngine.playCasinoWin(endedMult >= 6 ? 'jackpot' : 'big'); } catch {}
    banner.show({
      text: `Cashed out ${endedStreak}× streak (${endedMult.toFixed(2)}×)! Won ${formatChips(payout)} (+${formatChips(record.net)})`,
      tone: 'win',
      record,
    });
    syncUI();
  }

  headsBtn.addEventListener('click', () => {
    if (flipping) return;
    pick = 'heads';
    try { soundEngine.playClick(); } catch {}
    if (!rideActive) { currentFace = 'heads'; pitchRad = 0; drawCoinFrame(); }
    syncUI();
  });
  tailsBtn.addEventListener('click', () => {
    if (flipping) return;
    pick = 'tails';
    try { soundEngine.playClick(); } catch {}
    if (!rideActive) { currentFace = 'tails'; pitchRad = Math.PI; drawCoinFrame(); }
    syncUI();
  });
  rideBtn.addEventListener('click', () => { if (rideActive && !flipping) runFlipAnimation(true); });
  cashBtn.addEventListener('click', cashOut);

  drawCoinFrame();
  syncUI();

  return () => {
    destroyed = true;
    cancelAnimationFrame(rafId);
    if (rideActive && rideWager > 0) {
      casinoService.settleRound({ game: 'coin-flip', wager: rideWager, payout: Math.round(rideWager * rideMult) });
    }
    betConsole.destroy();
  };
}
