/**
 * @fileoverview European Roulette — High-craft 2D High-DPI Canvas wheel with
 * polished mahogany outer rim, metallic diamond deflectors, brushed metallic
 * pocket frets, rotating brass turret cone, and radial-decay + pocket-bounce
 * ivory ball physics, paired with an emerald velvet felt table with covered-cell
 * hover glow and miniature stacked SVG clay casino chips.
 * @module os/apps/casino/games/roulette
 */

import casinoService, { formatChips } from '../../../services/CasinoService.js';
import soundEngine from '../../../core/SoundEngine.js';
import { CHIP_DENOMS, createResultBanner } from '../shared/betControls.js';
import { createClayChipSVG, renderMiniChipStackHTML } from '../shared/luxurySvg.js';
import { burstSparkles, isReducedMotion, shakeElement } from '../shared/casinoFx.js';

const WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
  5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];
const RED_SET = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);

function pocketColor(n) {
  if (n === 0) return '#0f7a49';
  return RED_SET.has(n) ? '#a61b1b' : '#12141e';
}

function evaluateBet(betKey, winningNum) {
  if (betKey.startsWith('n:')) {
    return Number(betKey.slice(2)) === winningNum ? 36 : 0;
  }
  if (winningNum === 0) return 0;
  if (betKey === 'red') return RED_SET.has(winningNum) ? 2 : 0;
  if (betKey === 'black') return !RED_SET.has(winningNum) ? 2 : 0;
  if (betKey === 'even') return winningNum % 2 === 0 ? 2 : 0;
  if (betKey === 'odd') return winningNum % 2 === 1 ? 2 : 0;
  if (betKey === 'low') return winningNum >= 1 && winningNum <= 18 ? 2 : 0;
  if (betKey === 'high') return winningNum >= 19 && winningNum <= 36 ? 2 : 0;
  if (betKey === 'd1') return winningNum <= 12 ? 3 : 0;
  if (betKey === 'd2') return winningNum >= 13 && winningNum <= 24 ? 3 : 0;
  if (betKey === 'd3') return winningNum >= 25 ? 3 : 0;
  if (betKey === 'c1') return winningNum % 3 === 1 ? 3 : 0;
  if (betKey === 'c2') return winningNum % 3 === 2 ? 3 : 0;
  if (betKey === 'c3') return winningNum % 3 === 0 ? 3 : 0;
  return 0;
}

function getCoveredNumbers(betKey) {
  const covered = new Set();
  for (let n = 0; n <= 36; n++) {
    if (evaluateBet(betKey, n) > 0) covered.add(n);
  }
  return covered;
}

export function mountRoulette(container, { onShareWin }) {
  let selectedChip = 25;
  let bets = new Map();
  let lastBets = new Map();
  let betStack = [];
  let spinning = false;
  let turbo = false;
  let wheelAngle = 0;
  let ballAngle = -Math.PI / 2;
  let ballRadius = 0.87;
  let lastResult = null;
  let recentNums = [];
  let rafId = 0;
  let destroyed = false;

  const WHEEL_SIZE = 280;
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  container.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'oc-rl-layout';

  // Top Wheel + History + Controls strip
  const topSection = document.createElement('div');
  topSection.className = 'oc-rl-top';

  const wheelBox = document.createElement('div');
  wheelBox.className = 'oc-rl-wheel-box';
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(WHEEL_SIZE * dpr);
  canvas.height = Math.round(WHEEL_SIZE * dpr);
  canvas.style.width = `${WHEEL_SIZE}px`;
  canvas.style.height = `${WHEEL_SIZE}px`;
  canvas.className = 'oc-rl-canvas';
  const resultPill = document.createElement('div');
  resultPill.className = 'oc-rl-result-badge tabular-nums';
  resultPill.textContent = 'Place Bets';
  wheelBox.append(canvas, resultPill);

  const controlCol = document.createElement('div');
  controlCol.className = 'oc-rl-ctrl-col';

  const recentRow = document.createElement('div');
  recentRow.className = 'oc-rl-history';

  const chipRow = document.createElement('div');
  chipRow.className = 'oc-chip-tray';
  const chipButtons = [];
  CHIP_DENOMS.forEach((chip, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `oc-chip oc-clay-chip ${chip.cls}${chip.value === selectedChip ? ' is-selected' : ''}`;
    b.title = `Select ${chip.value} VC chip`;
    b.innerHTML = createClayChipSVG(chip.value);
    b.addEventListener('click', () => {
      selectedChip = chip.value;
      try { soundEngine.playCasinoChip(idx); } catch {}
      chipButtons.forEach((btn, j) => btn.classList.toggle('is-selected', CHIP_DENOMS[j].value === selectedChip));
    });
    chipButtons.push(b);
    chipRow.appendChild(b);
  });

  const actionRow = document.createElement('div');
  actionRow.className = 'oc-rl-actions';
  const totalBetEl = document.createElement('div');
  totalBetEl.className = 'oc-rl-total tabular-nums';
  const spinBtn = document.createElement('button');
  spinBtn.type = 'button';
  spinBtn.className = 'oc-btn-gold';
  spinBtn.textContent = 'Spin Wheel';
  const rebetBtn = document.createElement('button');
  rebetBtn.type = 'button';
  rebetBtn.className = 'oc-btn-subtle';
  rebetBtn.textContent = 'Rebet';
  const doubleBtn = document.createElement('button');
  doubleBtn.type = 'button';
  doubleBtn.className = 'oc-btn-subtle';
  doubleBtn.textContent = '2×';
  const undoBtn = document.createElement('button');
  undoBtn.type = 'button';
  undoBtn.className = 'oc-btn-subtle';
  undoBtn.textContent = 'Undo';
  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'oc-btn-subtle';
  clearBtn.textContent = 'Clear';
  const turboBtn = document.createElement('button');
  turboBtn.type = 'button';
  turboBtn.className = 'oc-btn-subtle';
  turboBtn.textContent = 'Turbo: Off';

  actionRow.append(spinBtn, rebetBtn, doubleBtn, undoBtn, clearBtn, turboBtn);

  const banner = createResultBanner(onShareWin);
  controlCol.append(recentRow, totalBetEl, chipRow, actionRow, banner.el);
  topSection.append(wheelBox, controlCol);

  // Authentic Emerald Velvet Felt Board
  const boardWrap = document.createElement('div');
  boardWrap.className = 'oc-rl-board-wrap';
  const board = document.createElement('div');
  board.className = 'oc-rl-board';

  const cellMap = new Map();
  function setHoverCoverage(betKey) {
    const cov = betKey ? getCoveredNumbers(betKey) : null;
    for (const [k, cell] of cellMap.entries()) {
      if (k.startsWith('n:')) {
        const num = Number(k.slice(2));
        cell.classList.toggle('is-hover-covered', Boolean(cov && cov.has(num)));
      }
    }
  }

  const makeCell = (key, label, cls) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `oc-rl-cell ${cls}`;
    b.dataset.bet = key;
    b.innerHTML = `<span class="oc-rl-num">${label}</span><span class="oc-rl-chip-slot"></span>`;
    b.addEventListener('click', () => addChipTo(key, b));
    b.addEventListener('pointerenter', () => setHoverCoverage(key));
    b.addEventListener('pointerleave', () => setHoverCoverage(null));
    cellMap.set(key, b);
    return b;
  };

  const mainGrid = document.createElement('div');
  mainGrid.className = 'oc-rl-main-grid';
  mainGrid.appendChild(makeCell('n:0', '0', 'is-zero'));

  const numGrid = document.createElement('div');
  numGrid.className = 'oc-rl-num-grid';
  for (let row = 3; row >= 1; row--) {
    for (let col = 0; col < 12; col++) {
      const n = col * 3 + row;
      numGrid.appendChild(makeCell(`n:${n}`, String(n), RED_SET.has(n) ? 'is-red' : 'is-black'));
    }
  }
  mainGrid.appendChild(numGrid);

  const colGrid = document.createElement('div');
  colGrid.className = 'oc-rl-col-grid';
  colGrid.append(
    makeCell('c3', '2:1', 'is-outside'),
    makeCell('c2', '2:1', 'is-outside'),
    makeCell('c1', '2:1', 'is-outside')
  );
  mainGrid.appendChild(colGrid);

  const dozenRow = document.createElement('div');
  dozenRow.className = 'oc-rl-outside-3';
  dozenRow.append(
    makeCell('d1', '1st 12', 'is-outside'),
    makeCell('d2', '2nd 12', 'is-outside'),
    makeCell('d3', '3rd 12', 'is-outside')
  );

  const evenRow = document.createElement('div');
  evenRow.className = 'oc-rl-outside-6';
  evenRow.append(
    makeCell('low', '1–18', 'is-outside'),
    makeCell('even', 'EVEN', 'is-outside'),
    makeCell('red', 'RED', 'is-red'),
    makeCell('black', 'BLACK', 'is-black'),
    makeCell('odd', 'ODD', 'is-outside'),
    makeCell('high', '19–36', 'is-outside')
  );

  board.append(mainGrid, dozenRow, evenRow);
  boardWrap.appendChild(board);
  root.append(topSection, boardWrap);
  container.appendChild(root);

  function getTotalBet() {
    let s = 0;
    for (const v of bets.values()) s += v;
    return s;
  }

  function addChipTo(key, cellEl) {
    if (spinning) return;
    const snap = casinoService.getSnapshot();
    const currentTotal = getTotalBet();
    const headroom = Math.min(snap.balance, snap.maxBet) - currentTotal;
    if (headroom <= 0) {
      shakeElement(cellEl);
      banner.show({ text: 'Reached your balance or VIP table limit.', tone: 'lose' });
      return;
    }
    const add = Math.min(selectedChip, headroom);
    bets.set(key, (bets.get(key) || 0) + add);
    betStack.push({ key, amount: add });
    try { soundEngine.playCasinoChip(betStack.length); } catch {}
    syncBoard();
  }

  function syncBoard() {
    const total = getTotalBet();
    totalBetEl.textContent = `Table Stake: ${formatChips(total)}`;
    for (const [key, cell] of cellMap.entries()) {
      const amt = bets.get(key) || 0;
      const slot = cell.querySelector('.oc-rl-chip-slot');
      if (amt > 0) {
        cell.classList.add('has-chip');
        slot.innerHTML = renderMiniChipStackHTML(amt);
      } else {
        cell.classList.remove('has-chip');
        slot.innerHTML = '';
      }
      cell.classList.toggle('is-winner', lastResult !== null && key === `n:${lastResult}`);
    }
    recentRow.replaceChildren();
    if (!recentNums.length) {
      const h = document.createElement('span');
      h.className = 'oc-muted-label';
      h.textContent = 'Hover any bet to highlight covered numbers · Recent spins appear here';
      recentRow.appendChild(h);
    } else {
      for (const n of recentNums.slice(0, 12)) {
        const b = document.createElement('span');
        b.className = `oc-rl-hist-num tabular-nums ${n === 0 ? 'is-zero' : RED_SET.has(n) ? 'is-red' : 'is-black'}`;
        b.textContent = String(n);
        recentRow.appendChild(b);
      }
    }
    spinBtn.disabled = spinning || total <= 0;
    rebetBtn.disabled = spinning || lastBets.size === 0;
    doubleBtn.disabled = spinning || total <= 0;
    undoBtn.disabled = spinning || betStack.length === 0;
    clearBtn.disabled = spinning || total <= 0;
    turboBtn.textContent = turbo ? 'Turbo: On' : 'Turbo: Off';
    turboBtn.classList.toggle('is-active', turbo);
  }

  function drawWheel() {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    const size = WHEEL_SIZE;
    const cx = size / 2;
    const cy = size / 2;
    const bowlR = size * 0.47;
    const trackInnerR = size * 0.385;
    const pocketOuterR = size * 0.375;
    const pocketInnerR = size * 0.235;
    const coneR = size * 0.225;
    const slice = (Math.PI * 2) / WHEEL_ORDER.length;

    ctx.clearRect(0, 0, size, size);

    // 1. Polished Mahogany Wood Outer Rim & Bowl
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 5;
    const woodGrad = ctx.createRadialGradient(cx - 24, cy - 28, bowlR * 0.55, cx, cy, bowlR);
    woodGrad.addColorStop(0, '#6e3b1e');
    woodGrad.addColorStop(0.55, '#47210f');
    woodGrad.addColorStop(0.88, '#2b1207');
    woodGrad.addColorStop(1, '#1a0a03');
    ctx.beginPath();
    ctx.arc(cx, cy, bowlR, 0, Math.PI * 2);
    ctx.fillStyle = woodGrad;
    ctx.fill();
    ctx.restore();

    // Brushed outer 24k brass trim
    ctx.beginPath();
    ctx.arc(cx, cy, bowlR, 0, Math.PI * 2);
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Slanted ball track apron
    const trackGrad = ctx.createRadialGradient(cx, cy, trackInnerR, cx, cy, bowlR - 5);
    trackGrad.addColorStop(0, '#1e0e06');
    trackGrad.addColorStop(0.65, '#3b1c0d');
    trackGrad.addColorStop(1, '#5a2d15');
    ctx.beginPath();
    ctx.arc(cx, cy, bowlR - 6, 0, Math.PI * 2);
    ctx.fillStyle = trackGrad;
    ctx.fill();

    // 8 Brushed Metallic Diamond Deflectors on the wood track
    const defR = (bowlR - 6 + trackInnerR) / 2;
    for (let d = 0; d < 8; d++) {
      const a = (d / 8) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * defR, cy + Math.sin(a) * defR);
      ctx.rotate(a + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -3.5);
      ctx.lineTo(6.5, 0);
      ctx.lineTo(0, 3.5);
      ctx.lineTo(-6.5, 0);
      ctx.closePath();
      ctx.fillStyle = d % 2 === 0 ? '#f5d47a' : '#cbd5e1';
      ctx.fill();
      ctx.strokeStyle = '#3b2808';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.restore();
    }

    // 2. Rotating Rotor: 37 Beveled Pockets + Metallic Frets
    for (let i = 0; i < WHEEL_ORDER.length; i++) {
      const num = WHEEL_ORDER[i];
      const a0 = wheelAngle + i * slice;
      const a1 = a0 + slice;
      const isWinningPocket = !spinning && lastResult === num;

      // Outer number ring + inner pocket cavity
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, pocketOuterR, a0, a1);
      ctx.closePath();
      ctx.fillStyle = pocketColor(num);
      ctx.fill();

      if (isWinningPocket) {
        ctx.fillStyle = 'rgba(245, 200, 76, 0.28)';
        ctx.fill();
      }

      // Metallic fret wall separating pockets
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0) * pocketInnerR, cy + Math.sin(a0) * pocketInnerR);
      ctx.lineTo(cx + Math.cos(a0) * pocketOuterR, cy + Math.sin(a0) * pocketOuterR);
      ctx.strokeStyle = 'rgba(235, 208, 128, 0.75)';
      ctx.lineWidth = 1.05;
      ctx.stroke();

      // Number label on outer band
      const mid = (a0 + a1) / 2;
      ctx.save();
      ctx.translate(cx + Math.cos(mid) * (pocketOuterR - 11), cy + Math.sin(mid) * (pocketOuterR - 11));
      ctx.rotate(mid + Math.PI / 2);
      ctx.fillStyle = isWinningPocket ? '#fef08a' : '#f8fafc';
      ctx.font = '800 8px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), 0, 0);
      ctx.restore();
    }

    // Gold separator ring between numbers & pocket wells
    ctx.beginPath();
    ctx.arc(cx, cy, pocketOuterR - 20, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(245, 200, 76, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, pocketOuterR, 0, Math.PI * 2);
    ctx.strokeStyle = '#e5be4b';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 3. Inner Conical Brass & Obsidian Hub + Rotating Turret
    const coneGrad = ctx.createRadialGradient(cx - 10, cy - 10, 4, cx, cy, coneR);
    coneGrad.addColorStop(0, '#36270e');
    coneGrad.addColorStop(0.55, '#131520');
    coneGrad.addColorStop(1, '#090a10');
    ctx.beginPath();
    ctx.arc(cx, cy, coneR, 0, Math.PI * 2);
    ctx.fillStyle = coneGrad;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#d4af37';
    ctx.stroke();

    // 4-Arm Ornate Brass Turret
    for (let k = 0; k < 4; k++) {
      const a = wheelAngle + (k * Math.PI) / 2;
      const ex = cx + Math.cos(a) * (coneR - 8);
      const ey = cy + Math.sin(a) * (coneR - 8);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = '#e5be4b';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Brass finial ball at end of each arm
      ctx.beginPath();
      ctx.arc(ex, ey, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = '#fef08a';
      ctx.fill();
    }

    // Center brass spindle dome
    const domeGrad = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 12);
    domeGrad.addColorStop(0, '#fef9c3');
    domeGrad.addColorStop(0.55, '#d4a233');
    domeGrad.addColorStop(1, '#614209');
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fillStyle = domeGrad;
    ctx.fill();

    // 4. Ivory Roulette Ball with Realistic Specular Highlight & Drop Shadow
    const bx = cx + Math.cos(ballAngle) * (bowlR * ballRadius);
    const by = cy + Math.sin(ballAngle) * (bowlR * ballRadius);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetX = 1.5;
    ctx.shadowOffsetY = 2;
    const ballGrad = ctx.createRadialGradient(bx - 1.8, by - 1.8, 0.8, bx, by, 5.2);
    ballGrad.addColorStop(0, '#ffffff');
    ballGrad.addColorStop(0.65, '#f1f5f9');
    ballGrad.addColorStop(1, '#94a3b8');
    ctx.beginPath();
    ctx.arc(bx, by, 5.1, 0, Math.PI * 2);
    ctx.fillStyle = ballGrad;
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function spin() {
    if (spinning) return;
    const total = getTotalBet();
    if (total <= 0) return;
    const placed = casinoService.placeBet(total);
    if (!placed.ok) {
      banner.show({ text: placed.error, tone: 'lose' });
      return;
    }

    spinning = true;
    lastBets = new Map(bets);
    banner.clear();
    syncBoard();

    const winIndex = Math.floor(Math.random() * WHEEL_ORDER.length);
    const winNum = WHEEL_ORDER[winIndex];
    const slice = (Math.PI * 2) / WHEEL_ORDER.length;

    const startWheel = wheelAngle;
    const startBall = ballAngle;
    const fast = turbo || isReducedMotion();
    const duration = fast ? 1400 : 5400;
    const targetWheel = startWheel + Math.PI * (fast ? 2.5 : 5.8);
    // Final resting angle of the winning pocket well
    const pocketFinalAngle = targetWheel + (winIndex + 0.5) * slice;
    const targetBall = pocketFinalAngle - Math.PI * (fast ? 4 : 11);
    const t0 = performance.now();
    let lastTickStep = -1;

    const frame = (now) => {
      if (destroyed) return;
      const p = Math.min(1, (now - t0) / duration);
      const wheelEase = 1 - Math.pow(1 - p, 2.9);
      const ballEase = 1 - Math.pow(1 - p, 3.85);
      wheelAngle = startWheel + (targetWheel - startWheel) * wheelEase;
      ballAngle = startBall + (targetBall - startBall) * ballEase;

      // Realistic radial-decay + pocket-bounce trajectory
      if (p < 0.58) {
        ballRadius = 0.88;
      } else if (p < 0.85) {
        const dp = (p - 0.58) / 0.27;
        const drop = 0.88 - dp * 0.30;
        const deflectBounce = Math.abs(Math.sin(dp * Math.PI * 2.5)) * 0.045 * (1 - dp);
        ballRadius = drop + deflectBounce;
      } else {
        // Settle & micro-bounce inside the pocket fret cavity
        const sp = (p - 0.85) / 0.15;
        const settleBounce = Math.abs(Math.sin(sp * Math.PI * 2)) * 0.025 * (1 - sp);
        ballRadius = 0.575 + settleBounce;
      }

      const step = Math.floor(Math.abs(ballAngle - wheelAngle) / (slice * 1.2));
      if (step !== lastTickStep && p < 0.94) {
        lastTickStep = step;
        try { soundEngine.playCasinoTick(step); } catch {}
      }

      drawWheel();

      if (p < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        // Lock cleanly at pocket center
        ballRadius = 0.575;
        ballAngle = wheelAngle + (winIndex + 0.5) * slice;
        resolveSpin(winNum, placed.wager);
        drawWheel();
      }
    };
    rafId = requestAnimationFrame(frame);
  }

  function resolveSpin(winNum, totalWager) {
    spinning = false;
    lastResult = winNum;
    recentNums.unshift(winNum);
    recentNums = recentNums.slice(0, 14);

    let totalPayout = 0;
    for (const [key, amt] of bets.entries()) {
      const mult = evaluateBet(key, winNum);
      if (mult > 0) totalPayout += amt * mult;
    }

    const net = totalPayout - totalWager;
    const record = casinoService.settleRound({
      game: 'roulette',
      wager: totalWager,
      payout: totalPayout,
    });

    const colorLabel = winNum === 0 ? 'Green' : RED_SET.has(winNum) ? 'Red' : 'Black';
    resultPill.textContent = `${winNum} · ${colorLabel}`;
    resultPill.dataset.tone = colorLabel.toLowerCase();

    if (net > 0) {
      burstSparkles(resultPill, { count: 16 });
      try { soundEngine.playCasinoWin(totalPayout >= totalWager * 8 ? 'jackpot' : totalPayout >= totalWager * 3 ? 'big' : 'small'); } catch {}
      banner.show({
        text: `Landed on ${winNum} ${colorLabel}! Won ${formatChips(totalPayout)} (+${formatChips(net)})`,
        tone: 'win',
        record,
      });
    } else if (totalPayout > 0) {
      banner.show({ text: `Landed on ${winNum} ${colorLabel}. Returned ${formatChips(totalPayout)} (${net} VC)`, tone: 'neutral' });
    } else {
      try { soundEngine.playCasinoLose(); } catch {}
      banner.show({ text: `Landed on ${winNum} ${colorLabel}. -${formatChips(totalWager)}`, tone: 'lose' });
    }
    syncBoard();
  }

  spinBtn.addEventListener('click', spin);
  clearBtn.addEventListener('click', () => {
    if (spinning) return;
    bets.clear();
    betStack = [];
    syncBoard();
  });
  undoBtn.addEventListener('click', () => {
    if (spinning || !betStack.length) return;
    const last = betStack.pop();
    const rem = (bets.get(last.key) || 0) - last.amount;
    if (rem <= 0) bets.delete(last.key);
    else bets.set(last.key, rem);
    syncBoard();
  });
  rebetBtn.addEventListener('click', () => {
    if (spinning || !lastBets.size) return;
    const snap = casinoService.getSnapshot();
    let needed = 0;
    for (const v of lastBets.values()) needed += v;
    if (needed > snap.balance || needed > snap.maxBet) {
      banner.show({ text: 'Not enough chips or exceeds VIP limit for Rebet.', tone: 'lose' });
      return;
    }
    bets = new Map(lastBets);
    betStack = [...bets.entries()].map(([key, amount]) => ({ key, amount }));
    try { soundEngine.playCasinoChip(2); } catch {}
    syncBoard();
  });
  doubleBtn.addEventListener('click', () => {
    if (spinning) return;
    const snap = casinoService.getSnapshot();
    const total = getTotalBet();
    if (total * 2 > snap.balance || total * 2 > snap.maxBet) {
      banner.show({ text: 'Doubling exceeds balance or VIP table limit.', tone: 'lose' });
      return;
    }
    for (const [k, v] of bets.entries()) bets.set(k, v * 2);
    try { soundEngine.playCasinoChip(4); } catch {}
    syncBoard();
  });
  turboBtn.addEventListener('click', () => {
    turbo = !turbo;
    try { soundEngine.playToggle(turbo); } catch {}
    syncBoard();
  });

  drawWheel();
  syncBoard();

  return () => {
    destroyed = true;
    cancelAnimationFrame(rafId);
  };
}
