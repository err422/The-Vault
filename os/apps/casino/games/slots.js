/**
 * @fileoverview Obsidian Slots — Luxury 5x3 slot cabinet with custom SVG luxury
 * symbols, true 60fps requestAnimationFrame physical vertical reel-strip
 * rotation (with anticipation pullback, velocity-scaled motion blur, staggered
 * stops, and damped mechanical landing bounce), animated glowing SVG paylines,
 * counting-up payout ticker + gold particles, 2-scatter suspense slow-down
 * spin, and full-cabinet Big Win / Free Spins flash.
 * @module os/apps/casino/games/slots
 */

import casinoService, { formatChips } from '../../../services/CasinoService.js';
import soundEngine from '../../../core/SoundEngine.js';
import { createBetConsole, createResultBanner } from '../shared/betControls.js';
import { SLOT_SYMBOL_SVGS } from '../shared/luxurySvg.js';
import {
  animateCounter,
  burstConfetti,
  burstSparkles,
  isReducedMotion,
} from '../shared/casinoFx.js';

const SYMBOLS = [
  { id: 'crown',   label: 'Crown',    color: '#fbbf24', weight: 4,  p3: 10,  p4: 35,  p5: 120 },
  { id: 'wild',    label: 'Wild',     color: '#f59e0b', weight: 5,  p3: 12,  p4: 40,  p5: 150, wild: true },
  { id: 'diamond', label: 'Diamond',  color: '#7dd3fc', weight: 8,  p3: 5,   p4: 18,  p5: 55 },
  { id: 'seven',   label: 'Lucky 7',  color: '#f87171', weight: 10, p3: 4,   p4: 12,  p5: 36 },
  { id: 'bar',     label: '24k Bar',  color: '#e5c158', weight: 13, p3: 2.5, p4: 8,   p5: 22 },
  { id: 'spade',   label: 'Ruby',     color: '#fb7185', weight: 17, p3: 1.5, p4: 4.5, p5: 12 },
  { id: 'clover',  label: 'Clover',   color: '#34d399', weight: 20, p3: 1.0, p4: 3,   p5: 8 },
  { id: 'scatter', label: 'Scatter',  color: '#fde047', weight: 6,  scatter: true },
];

const TOTAL_WEIGHT = SYMBOLS.reduce((s, x) => s + x.weight, 0);

const PAYLINES = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
];

const PAYLINE_COLORS = ['#f5c84c', '#34d399', '#38bdf8', '#fb7185', '#a78bfa', '#fb923c', '#fde047', '#2dd4bf', '#f472b6'];

function pickSymbol() {
  let r = Math.random() * TOTAL_WEIGHT;
  for (const s of SYMBOLS) {
    r -= s.weight;
    if (r <= 0) return s;
  }
  return SYMBOLS[SYMBOLS.length - 1];
}

function generateGrid() {
  return Array.from({ length: 5 }, () => [pickSymbol(), pickSymbol(), pickSymbol()]);
}

function evaluateGrid(grid, wager) {
  let totalMult = 0;
  const winCells = new Set();
  const winLines = [];
  const winNotes = [];
  const lineBet = wager / PAYLINES.length;

  PAYLINES.forEach((line, li) => {
    const seq = line.map((row, col) => grid[col][row]);
    let target = null;
    for (const s of seq) {
      if (s.scatter) break;
      if (!s.wild) { target = s; break; }
    }
    if (!target) {
      target = SYMBOLS.find((s) => s.wild);
    }
    let count = 0;
    for (let c = 0; c < 5; c++) {
      const s = seq[c];
      if (s.scatter) break;
      if (s.id === target.id || s.wild) count += 1;
      else break;
    }
    if (count >= 3) {
      const mult = count === 3 ? target.p3 : count === 4 ? target.p4 : target.p5;
      totalMult += mult / PAYLINES.length;
      for (let c = 0; c < count; c++) winCells.add(`${c}:${line[c]}`);
      winLines.push({ lineIdx: li, rows: line, count, color: PAYLINE_COLORS[li % PAYLINE_COLORS.length] });
      winNotes.push(`L${li + 1} ${count}× ${target.label}`);
    }
  });

  let scatters = 0;
  for (let c = 0; c < 5; c++) {
    for (let r = 0; r < 3; r++) {
      if (grid[c][r].scatter) scatters += 1;
    }
  }
  const freeSpinsAwarded = scatters >= 5 ? 12 : scatters === 4 ? 8 : scatters === 3 ? 5 : 0;
  if (freeSpinsAwarded > 0) {
    for (let c = 0; c < 5; c++) {
      for (let r = 0; r < 3; r++) {
        if (grid[c][r].scatter) winCells.add(`${c}:${r}`);
      }
    }
  }

  const payout = Math.round(lineBet * totalMult * PAYLINES.length);
  return { payout, winCells, winLines, winNotes, freeSpinsAwarded };
}

function renderSymbolCellMarkup(sym) {
  const svg = SLOT_SYMBOL_SVGS[sym.id] || '';
  return `${svg}<span class="oc-slot-lbl">${sym.label}</span>`;
}

export function mountSlots(container, { onShareWin }) {
  let grid = generateGrid();
  let spinning = false;
  let freeSpins = 0;
  let freeSpinStake = 50;
  let destroyed = false;
  let cancelTicker = null;
  const activeRafs = new Set();
  const timers = new Set();

  container.innerHTML = '';
  const layout = document.createElement('div');
  layout.className = 'oc-game-split';

  const stage = document.createElement('div');
  stage.className = 'oc-slots-stage oc-slots-cabinet';

  const head = document.createElement('div');
  head.className = 'oc-slots-head';
  const title = document.createElement('div');
  title.className = 'oc-slots-title oc-serif-sub';
  title.textContent = 'OBSIDIAN ROYALE · 9 PAYLINES';
  const fsBadge = document.createElement('div');
  fsBadge.className = 'oc-slots-fs tabular-nums';
  head.append(title, fsBadge);

  // Payout Counting-Up Ticker Ribbon
  const tickerBar = document.createElement('div');
  tickerBar.className = 'oc-slots-ticker tabular-nums';
  tickerBar.innerHTML = `<span class="oc-slots-ticker-lbl">PAYOUT</span><strong class="oc-slots-ticker-val">0 VC</strong>`;
  const tickerLbl = tickerBar.querySelector('.oc-slots-ticker-lbl');
  const tickerVal = tickerBar.querySelector('.oc-slots-ticker-val');

  // 5-Reel Vertical Viewport + SVG Payline Overlay
  const reelViewport = document.createElement('div');
  reelViewport.className = 'oc-slots-viewport';

  const reelColsWrap = document.createElement('div');
  reelColsWrap.className = 'oc-slots-reels';

  const reelCols = [];
  for (let c = 0; c < 5; c++) {
    const col = document.createElement('div');
    col.className = 'oc-slot-reel-col';
    const strip = document.createElement('div');
    strip.className = 'oc-slot-reel-strip';
    col.appendChild(strip);
    reelColsWrap.appendChild(col);
    reelCols.push({ col, strip });
  }

  const paylineSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  paylineSvg.setAttribute('class', 'oc-slots-paylines-svg');
  paylineSvg.setAttribute('viewBox', '0 0 500 300');
  paylineSvg.setAttribute('preserveAspectRatio', 'none');

  reelViewport.append(reelColsWrap, paylineSvg);

  const payStrip = document.createElement('div');
  payStrip.className = 'oc-slots-paytable';
  payStrip.innerHTML = SYMBOLS.filter((s) => !s.scatter).slice(0, 6).map((s) =>
    `<div class="oc-pay-item"><span class="oc-pay-mini-svg">${SLOT_SYMBOL_SVGS[s.id]}</span><span class="tabular-nums">5× ${s.p5}×</span></div>`
  ).join('') + `<div class="oc-pay-item"><span class="oc-pay-mini-svg">${SLOT_SYMBOL_SVGS.scatter}</span><span>3+ Free Spins</span></div>`;

  const banner = createResultBanner(onShareWin);
  stage.append(head, tickerBar, reelViewport, payStrip, banner.el);

  const side = document.createElement('div');
  side.className = 'oc-game-side';

  const betConsole = createBetConsole({
    initialBet: 50,
    allowAuto: true,
    actionLabel: 'Spin Reels',
    getLocked: () => spinning,
    onAction: (wager) => spinOnce(wager, betConsole.isTurbo()),
    onAutoStep: (wager, turbo) => spinOnce(wager, turbo),
  });

  side.appendChild(betConsole.el);
  layout.append(stage, side);
  container.appendChild(layout);

  function getCellHeight(col) {
    const h = col.clientHeight;
    return h > 60 ? h / 3 : 86;
  }

  function renderStaticReel(colIdx, winCells = new Set()) {
    const { col, strip } = reelCols[colIdx];
    col.classList.remove('is-spinning', 'is-suspense', 'is-bounce');
    strip.style.filter = '';
    strip.style.transform = 'translate3d(0, 0px, 0)';
    strip.replaceChildren();
    const cellH = getCellHeight(col);
    for (let r = 0; r < 3; r++) {
      const sym = grid[colIdx][r];
      const cell = document.createElement('div');
      cell.className = `oc-slot-cell${winCells.has(`${colIdx}:${r}`) ? ' is-win' : ''}`;
      cell.style.height = `${cellH}px`;
      cell.innerHTML = renderSymbolCellMarkup(sym);
      strip.appendChild(cell);
    }
  }

  function renderAllStatic(winCells = new Set()) {
    for (let c = 0; c < 5; c++) renderStaticReel(c, winCells);
    fsBadge.textContent = freeSpins > 0
      ? `Free Spins: ${freeSpins} (${formatChips(freeSpinStake)})`
      : '3+ ★ unlocks Free Spins';
    betConsole.setActionLabel(freeSpins > 0 ? `Free Spin (${freeSpins})` : 'Spin Reels');
  }

  function drawPaylines(winLines) {
    paylineSvg.replaceChildren();
    if (!winLines || !winLines.length) return;
    winLines.forEach((wl, idx) => {
      const pts = wl.rows.map((r, c) => `${c * 100 + 50},${r * 100 + 50}`).join(' ');
      const glow = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      glow.setAttribute('points', pts);
      glow.setAttribute('fill', 'none');
      glow.setAttribute('stroke', wl.color);
      glow.setAttribute('stroke-width', '8');
      glow.setAttribute('stroke-linecap', 'round');
      glow.setAttribute('stroke-linejoin', 'round');
      glow.setAttribute('opacity', '0.32');

      const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      line.setAttribute('points', pts);
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', wl.color);
      line.setAttribute('stroke-width', '3.5');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('stroke-linejoin', 'round');
      line.setAttribute('class', 'oc-payline-stroke');
      line.style.animationDelay = `${idx * 140}ms`;

      paylineSvg.append(glow, line);
    });
  }

  /**
   * True 60fps physical vertical reel-strip spin driven by requestAnimationFrame:
   * - Builds a full physical vertical tape of symbols (final top 3 + long spinning filler + current bottom 3)
   * - Performs subtle upward mechanical anticipation kick-off
   * - Scrolls smoothly downward through all symbols with velocity-linked blur
   * - Overshoots & settles back to 0px with a crisp damped mechanical reel stop
   */
  function animateReelColumn(colIdx, finalSymbols, { startDelayMs = 0, durationMs, fillerCount, suspense = false }) {
    const { col, strip } = reelCols[colIdx];
    const cellH = getCellHeight(col);

    // Build vertical tape: top 3 = final landing symbols, middle = filler symbols, bottom 3 = current visible symbols
    const items = [];
    for (let r = 0; r < 3; r++) items.push(finalSymbols[r]);
    for (let k = 0; k < fillerCount; k++) items.push(pickSymbol());
    for (let r = 0; r < 3; r++) items.push(grid[colIdx][r]);

    strip.replaceChildren();
    for (const sym of items) {
      const cell = document.createElement('div');
      cell.className = 'oc-slot-cell';
      cell.style.height = `${cellH}px`;
      cell.innerHTML = renderSymbolCellMarkup(sym);
      strip.appendChild(cell);
    }

    const totalTravel = (items.length - 3) * cellH;
    const startY = -totalTravel;
    strip.style.transform = `translate3d(0, ${startY}px, 0)`;

    return new Promise((resolve) => {
      const launch = () => {
        if (destroyed) {
          resolve();
          return;
        }
        col.classList.add('is-spinning');
        col.classList.toggle('is-suspense', suspense);

        const t0 = performance.now();
        let prevY = startY;
        let lastRowCrossed = Math.floor(Math.abs(startY) / cellH);

        const step = (now) => {
          if (destroyed) {
            resolve();
            return;
          }
          const elapsed = now - t0;
          const p = Math.min(1, elapsed / durationMs);

          let y = 0;
          // Phase 1 (0..0.07): Subtle upward mechanical wind-up anticipation
          if (p < 0.07) {
            const up = p / 0.07;
            y = startY - Math.sin(up * Math.PI) * (cellH * 0.16);
          } else if (p < 0.90) {
            // Phase 2 (0.07..0.90): High-velocity physical downward drum roll + smooth deceleration
            const sp = (p - 0.07) / 0.83;
            // S-curve takeoff + long suspenseful cubic/quartic deceleration
            const ease = suspense
              ? 1 - Math.pow(1 - sp, 4.1)
              : (sp < 0.14
                ? 0.09 * Math.pow(sp / 0.14, 1.7)
                : 0.09 + 0.91 * (1 - Math.pow(1 - (sp - 0.14) / 0.86, 3.1)));
            // Slight intentional overshoot (+11px) as it enters Phase 3
            const overshootTarget = cellH * 0.14;
            y = startY + (totalTravel + overshootTarget) * ease;
          } else {
            // Phase 3 (0.90..1.0): Damped mechanical spring settle from +overshoot -> 0
            const bp = (p - 0.90) / 0.10;
            const overshoot = cellH * 0.14;
            y = overshoot * Math.cos(bp * Math.PI * 1.5) * (1 - bp);
          }

          const velPxPerFrame = Math.abs(y - prevY);
          prevY = y;

          // Subtle physical motion blur scaled directly to instantaneous reel speed
          const blurPx = Math.min(2.6, Math.max(0, (velPxPerFrame - 10) * 0.08));
          strip.style.filter = blurPx > 0.25 ? `blur(${blurPx.toFixed(2)}px)` : '';
          strip.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;

          // Subtle mechanical tick on suspense slow-down near the end
          if (suspense && p > 0.45 && p < 0.92) {
            const curRow = Math.floor(Math.abs(y) / cellH);
            if (curRow !== lastRowCrossed) {
              lastRowCrossed = curRow;
              try { soundEngine.playCasinoTick(colIdx + curRow); } catch {}
            }
          }

          if (p < 1) {
            const id = requestAnimationFrame(step);
            activeRafs.add(id);
          } else {
            grid[colIdx] = finalSymbols;
            renderStaticReel(colIdx);
            try { soundEngine.playCasinoReelStop(colIdx); } catch {}
            resolve();
          }
        };

        const id = requestAnimationFrame(step);
        activeRafs.add(id);
      };

      if (startDelayMs > 0) {
        const tid = setTimeout(() => {
          timers.delete(tid);
          launch();
        }, startDelayMs);
        timers.add(tid);
      } else {
        launch();
      }
    });
  }

  async function spinOnce(wager, turbo) {
    if (spinning) return { net: 0 };
    const usingFreeSpin = freeSpins > 0;
    let activeWager = wager;
    if (usingFreeSpin) {
      freeSpins -= 1;
      activeWager = freeSpinStake;
    } else {
      const placed = casinoService.placeBet(wager);
      if (!placed.ok) {
        banner.show({ text: placed.error, tone: 'lose' });
        return { net: 0 };
      }
      activeWager = placed.wager;
      freeSpinStake = activeWager;
    }

    spinning = true;
    cancelTicker?.();
    stage.classList.remove('is-big-win', 'is-free-spin-flash');
    drawPaylines([]);
    tickerLbl.textContent = usingFreeSpin ? 'FREE SPIN' : 'SPINNING REELS';
    tickerVal.textContent = '—';
    banner.clear();
    betConsole.syncUI();

    const finalGrid = generateGrid();
    const fast = turbo || isReducedMotion();

    // Detect if 2 scatter stars appear on earlier reels -> ignite dramatic Suspense Slow-Down!
    let landedScatters = 0;
    const promises = [];
    for (let c = 0; c < 5; c++) {
      const isSuspense = !fast && landedScatters >= 2;
      const startDelayMs = fast ? c * 35 : c * 110;
      const baseDur = fast ? (460 + c * 95) : (1550 + c * 460);
      const durationMs = isSuspense ? baseDur + 1350 : baseDur;
      const fillerCount = fast ? (12 + c * 2) : isSuspense ? (42 + c * 4) : (22 + c * 5);

      promises.push(animateReelColumn(c, finalGrid[c], {
        startDelayMs,
        durationMs,
        fillerCount,
        suspense: isSuspense,
      }));
      if (finalGrid[c].some((s) => s.scatter)) landedScatters += 1;
    }

    await Promise.all(promises);
    if (destroyed) return { net: 0 };

    const res = evaluateGrid(finalGrid, activeWager);
    if (res.freeSpinsAwarded > 0) freeSpins += res.freeSpinsAwarded;

    const record = casinoService.settleRound({
      game: 'slots',
      wager: usingFreeSpin ? 0 : activeWager,
      payout: res.payout,
      isPush: !usingFreeSpin && res.payout === activeWager,
    });

    spinning = false;
    renderAllStatic(res.winCells);
    drawPaylines(res.winLines);
    betConsole.syncUI();

    if (res.payout > 0 || res.freeSpinsAwarded > 0) {
      const isBig = res.payout >= activeWager * 4;
      const isJackpot = res.payout >= activeWager * 15;
      const tier = isJackpot ? 'jackpot' : isBig ? 'big' : 'small';
      try { soundEngine.playCasinoWin(tier); } catch {}

      tickerLbl.textContent = res.freeSpinsAwarded > 0
        ? `FREE SPINS +${res.freeSpinsAwarded}`
        : isJackpot ? 'OBSIDIAN JACKPOT' : isBig ? 'BIG WIN' : 'LINE WIN';
      cancelTicker = animateCounter(tickerVal, 0, res.payout, {
        duration: isBig ? 1350 : 820,
        format: (v) => `+${formatChips(v)}`,
      });

      if (isBig || res.freeSpinsAwarded > 0) {
        stage.classList.add(res.freeSpinsAwarded > 0 ? 'is-free-spin-flash' : 'is-big-win');
        burstConfetti(stage, { count: isJackpot ? 65 : 38 });
      } else {
        burstSparkles(reelViewport, { count: 14 });
      }

      const extra = res.freeSpinsAwarded > 0 ? ` + ${res.freeSpinsAwarded} Free Spins!` : '';
      banner.show({
        text: `Won ${formatChips(res.payout)} (${res.winNotes.slice(0, 2).join(' · ') || 'Bonus'})${extra}`,
        tone: 'win',
        record: res.payout > 0 ? record : null,
      });
    } else {
      tickerLbl.textContent = 'PAYOUT';
      tickerVal.textContent = '0 VC';
      try { soundEngine.playCasinoLose(); } catch {}
      banner.show({ text: usingFreeSpin ? 'Free Spin missed.' : `No paylines hit. -${formatChips(activeWager)}`, tone: 'lose' });
    }
    return { net: record.net };
  }

  renderAllStatic();

  return () => {
    destroyed = true;
    cancelTicker?.();
    for (const id of activeRafs) cancelAnimationFrame(id);
    activeRafs.clear();
    for (const id of timers) clearTimeout(id);
    timers.clear();
    betConsole.destroy();
  };
}
