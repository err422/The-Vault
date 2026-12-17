/**
 * @fileoverview Big Spin Prize Wheel — Luxury studio show wheel powered by the
 * Studio Wheel Physics Engine (alternating warm LED rim chase bulbs, metallic
 * gold pegs, spring-flexing brass top flapper, and gold confetti bursts) with
 * Classic / Gold / Obsidian Extreme volatility tiers and Auto-Spin.
 * @module os/apps/casino/games/prizeWheel
 */

import casinoService, { formatChips } from '../../../services/CasinoService.js';
import soundEngine from '../../../core/SoundEngine.js';
import { createBetConsole, createResultBanner } from '../shared/betControls.js';
import { createStudioWheel } from '../shared/studioWheel.js';
import { burstConfetti } from '../shared/casinoFx.js';

const WHEEL_MODES = {
  classic: [
    { label: '0×',   mult: 0,   color: '#1b1d2b' },
    { label: '1.5×', mult: 1.5, color: '#14532d' },
    { label: '0×',   mult: 0,   color: '#1b1d2b' },
    { label: '2×',   mult: 2,   color: '#1e3a5f' },
    { label: '0.5×', mult: 0.5, color: '#3b1d2a' },
    { label: '3×',   mult: 3,   color: '#713f12' },
    { label: '0×',   mult: 0,   color: '#1b1d2b' },
    { label: '1.5×', mult: 1.5, color: '#14532d' },
    { label: '0.5×', mult: 0.5, color: '#3b1d2a' },
    { label: '5×',   mult: 5,   color: '#b45309', highlight: true },
  ],
  gold: [
    { label: '0×',   mult: 0,   color: '#161822' },
    { label: '0×',   mult: 0,   color: '#1f2233' },
    { label: '2×',   mult: 2,   color: '#1e3a5f' },
    { label: '0×',   mult: 0,   color: '#161822' },
    { label: '4×',   mult: 4,   color: '#713f12' },
    { label: '0×',   mult: 0,   color: '#1f2233' },
    { label: '1.5×', mult: 1.5, color: '#14532d' },
    { label: '0×',   mult: 0,   color: '#161822' },
    { label: '10×',  mult: 10,  color: '#b45309', highlight: true },
    { label: '0×',   mult: 0,   color: '#1f2233' },
    { label: '3×',   mult: 3,   color: '#4c1d95' },
    { label: '0×',   mult: 0,   color: '#161822' },
  ],
  extreme: [
    { label: '0×',   mult: 0,   color: '#141620' },
    { label: '0×',   mult: 0,   color: '#1d1f2d' },
    { label: '0×',   mult: 0,   color: '#141620' },
    { label: '0×',   mult: 0,   color: '#1d1f2d' },
    { label: '0×',   mult: 0,   color: '#141620' },
    { label: '3×',   mult: 3,   color: '#1e3a5f' },
    { label: '0×',   mult: 0,   color: '#1d1f2d' },
    { label: '0×',   mult: 0,   color: '#141620' },
    { label: '0×',   mult: 0,   color: '#1d1f2d' },
    { label: '0×',   mult: 0,   color: '#141620' },
    { label: '0×',   mult: 0,   color: '#1d1f2d' },
    { label: '25×',  mult: 25,  color: '#d97706', highlight: true },
  ],
};

export function mountPrizeWheel(container, { onShareWin }) {
  let mode = 'classic';
  let spinning = false;
  let destroyed = false;

  container.innerHTML = '';
  const layout = document.createElement('div');
  layout.className = 'oc-game-split';

  const stage = document.createElement('div');
  stage.className = 'oc-wheel-stage';

  const wrap = document.createElement('div');
  wrap.className = 'oc-wheel-canvas-wrap';
  const canvas = document.createElement('canvas');
  canvas.className = 'oc-studio-wheel-canvas';
  wrap.appendChild(canvas);

  const banner = createResultBanner(onShareWin);
  stage.append(wrap, banner.el);

  const side = document.createElement('div');
  side.className = 'oc-game-side';

  const modeCard = document.createElement('div');
  modeCard.className = 'oc-side-note';
  modeCard.innerHTML = `
    <div class="oc-side-note-title">Studio Wheel Volatility</div>
    <div class="oc-seg-row">
      <button type="button" class="oc-btn-subtle is-active" data-wm="classic">Classic (5×)</button>
      <button type="button" class="oc-btn-subtle" data-wm="gold">Gold (10×)</button>
      <button type="button" class="oc-btn-subtle" data-wm="extreme">Obsidian (25×)</button>
    </div>
  `;

  const wheelSize = Math.min(350, Math.max(270, Math.floor(Math.min(window.innerWidth - 64, 350))));
  const studioWheel = createStudioWheel(canvas, {
    segments: WHEEL_MODES[mode],
    size: wheelSize,
    hubLabel: '✦',
  });

  modeCard.querySelectorAll('[data-wm]').forEach((b) => {
    b.addEventListener('click', () => {
      if (spinning) return;
      mode = b.dataset.wm;
      modeCard.querySelectorAll('[data-wm]').forEach((x) => x.classList.toggle('is-active', x === b));
      try { soundEngine.playClick(); } catch {}
      studioWheel.setSegments(WHEEL_MODES[mode]);
    });
  });

  const betConsole = createBetConsole({
    initialBet: 50,
    allowAuto: true,
    actionLabel: 'Spin Studio Wheel',
    getLocked: () => spinning,
    onAction: (wager) => spinOnce(wager, betConsole.isTurbo()),
    onAutoStep: (wager, turbo) => spinOnce(wager, turbo),
  });

  side.append(betConsole.el, modeCard);
  layout.append(stage, side);
  container.appendChild(layout);

  async function spinOnce(wager, turbo) {
    if (spinning) return { net: 0 };
    const placed = casinoService.placeBet(wager);
    if (!placed.ok) {
      banner.show({ text: placed.error, tone: 'lose' });
      return { net: 0 };
    }

    spinning = true;
    banner.clear();
    betConsole.syncUI();

    const segs = WHEEL_MODES[mode];
    const winIdx = Math.floor(Math.random() * segs.length);
    await studioWheel.spinTo(winIdx, {
      duration: turbo ? 1300 : 5000,
      spins: turbo ? 3 : 6,
    });
    if (destroyed) return { net: 0 };

    spinning = false;
    const seg = segs[winIdx];
    const payout = Math.round(placed.wager * seg.mult);
    const record = casinoService.settleRound({ game: 'wheel', wager: placed.wager, payout });
    betConsole.syncUI();

    if (record.net > 0) {
      burstConfetti(stage, { count: seg.mult >= 10 ? 60 : 34 });
      try { soundEngine.playCasinoWin(seg.mult >= 10 ? 'jackpot' : seg.mult >= 3 ? 'big' : 'small'); } catch {}
      banner.show({
        text: `Studio Wheel landed on ${seg.label}! Won ${formatChips(payout)} (+${formatChips(record.net)})`,
        tone: 'win',
        record,
      });
    } else {
      try { soundEngine.playCasinoLose(); } catch {}
      banner.show({
        text: seg.mult > 0 ? `Landed on ${seg.label} (${formatChips(payout)} returned).` : `Landed on 0×. -${formatChips(placed.wager)}`,
        tone: 'lose',
      });
    }
    return { net: record.net };
  }

  return () => {
    destroyed = true;
    studioWheel.destroy();
    betConsole.destroy();
  };
}
