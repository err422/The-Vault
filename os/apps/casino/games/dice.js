/**
 * @fileoverview Custom Odds Dice — 3D tumbling obsidian-and-gold pipped cube
 * centerpiece paired with a glowing precision Roll-Over / Roll-Under slider
 * (2..98), animated target pin, live win chance & payout math, Turbo & Auto-Bet.
 * @module os/apps/casino/games/dice
 */

import casinoService, { formatChips } from '../../../services/CasinoService.js';
import soundEngine from '../../../core/SoundEngine.js';
import { createBetConsole, createResultBanner } from '../shared/betControls.js';
import { burstSparkles, isReducedMotion, shakeElement } from '../shared/casinoFx.js';

// Exact 3D cube euler orientations to show face 1..6 cleanly forward
const DIE_FACE_ANGLES = {
  1: { x: 0,    y: 0 },
  2: { x: -90,  y: 0 },
  3: { x: 0,    y: -90 },
  4: { x: 0,    y: 90 },
  5: { x: 90,   y: 0 },
  6: { x: 180,  y: 0 },
};

const PIP_GRID = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function buildDieFaceHTML(n, cls) {
  const pips = PIP_GRID[n];
  let cells = '';
  for (let i = 0; i < 9; i++) {
    cells += `<span class="oc-die-cell${pips.includes(i) ? ' has-pip' : ''}"></span>`;
  }
  return `<div class="oc-die-face ${cls}">${cells}</div>`;
}

export function mountDice(container, { onShareWin }) {
  let mode = 'over'; // over | under
  let target = 50;
  let lastRoll = null;
  let lastWon = false;
  let rolling = false;
  let destroyed = false;
  let rotX = -22;
  let rotY = 28;
  const recent = [];

  container.innerHTML = '';
  const layout = document.createElement('div');
  layout.className = 'oc-game-split';

  const stage = document.createElement('div');
  stage.className = 'oc-dice-stage';

  const recentRow = document.createElement('div');
  recentRow.className = 'oc-crash-hist';

  // 3D Tumbling Obsidian & Gold Die + Precision Readout Showcase
  const centerpiece = document.createElement('div');
  centerpiece.className = 'oc-dice-centerpiece';

  const dieScene = document.createElement('div');
  dieScene.className = 'oc-die-scene';
  const dieCube = document.createElement('div');
  dieCube.className = 'oc-die-cube';
  dieCube.innerHTML = [
    buildDieFaceHTML(1, 'is-f1'),
    buildDieFaceHTML(2, 'is-f2'),
    buildDieFaceHTML(3, 'is-f3'),
    buildDieFaceHTML(4, 'is-f4'),
    buildDieFaceHTML(5, 'is-f5'),
    buildDieFaceHTML(6, 'is-f6'),
  ].join('');
  dieCube.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
  const dieShadow = document.createElement('div');
  dieShadow.className = 'oc-die-shadow';
  dieScene.append(dieCube, dieShadow);

  const readoutCol = document.createElement('div');
  readoutCol.className = 'oc-dice-readout-col';
  const readoutTag = document.createElement('div');
  readoutTag.className = 'oc-muted-label';
  readoutTag.textContent = 'PRECISION ROLL';
  const bigNum = document.createElement('div');
  bigNum.className = 'oc-dice-big tabular-nums';
  bigNum.textContent = '50.00';
  readoutCol.append(readoutTag, bigNum);

  centerpiece.append(dieScene, readoutCol);

  // Glowing Precision Roll Slider
  const trackWrap = document.createElement('div');
  trackWrap.className = 'oc-dice-track-wrap';
  const scaleRow = document.createElement('div');
  scaleRow.className = 'oc-dice-scale tabular-nums';
  scaleRow.innerHTML = '<span>0</span><span>25</span><span>50</span><span>75</span><span>100</span>';

  const trackBar = document.createElement('div');
  trackBar.className = 'oc-dice-track';
  const fillEl = document.createElement('div');
  fillEl.className = 'oc-dice-fill';
  const markerEl = document.createElement('div');
  markerEl.className = 'oc-dice-marker tabular-nums';
  markerEl.style.display = 'none';
  trackBar.append(fillEl, markerEl);

  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '2';
  slider.max = '98';
  slider.step = '1';
  slider.value = String(target);
  slider.className = 'oc-dice-slider';
  trackWrap.append(scaleRow, trackBar, slider);

  const metrics = document.createElement('div');
  metrics.className = 'oc-dice-metrics tabular-nums';
  const mMult = document.createElement('div');
  const mChance = document.createElement('div');
  const mModeBtn = document.createElement('button');
  mModeBtn.type = 'button';
  mModeBtn.className = 'oc-btn-subtle';
  metrics.append(mMult, mChance, mModeBtn);

  const banner = createResultBanner(onShareWin);
  stage.append(recentRow, centerpiece, trackWrap, metrics, banner.el);

  const side = document.createElement('div');
  side.className = 'oc-game-side';

  const betConsole = createBetConsole({
    initialBet: 50,
    allowAuto: true,
    actionLabel: 'Roll Dice',
    getLocked: () => rolling,
    onAction: (wager) => rollOnce(wager, betConsole.isTurbo()),
    onAutoStep: (wager, turbo) => rollOnce(wager, turbo),
  });

  side.appendChild(betConsole.el);
  layout.append(stage, side);
  container.appendChild(layout);

  function getChanceAndMult() {
    const chance = mode === 'over' ? (100 - target) : target;
    const clamped = Math.max(2, Math.min(98, chance));
    const mult = Math.floor((98 / clamped) * 100) / 100;
    return { chance: clamped, mult };
  }

  function syncUI() {
    const { chance, mult } = getChanceAndMult();
    mMult.innerHTML = `<span class="oc-muted-label">Multiplier</span><strong class="oc-gold-text">${mult.toFixed(2)}×</strong>`;
    mChance.innerHTML = `<span class="oc-muted-label">Win Chance</span><strong>${chance.toFixed(0)}%</strong>`;
    mModeBtn.textContent = mode === 'over' ? `Roll Over ${target} ⇄` : `Roll Under ${target} ⇄`;

    if (mode === 'over') {
      fillEl.style.left = `${target}%`;
      fillEl.style.width = `${100 - target}%`;
    } else {
      fillEl.style.left = '0%';
      fillEl.style.width = `${target}%`;
    }

    if (lastRoll !== null) {
      markerEl.style.display = '';
      markerEl.style.left = `${lastRoll}%`;
      markerEl.textContent = lastRoll.toFixed(1);
      markerEl.className = `oc-dice-marker tabular-nums ${lastWon ? 'is-win' : 'is-lose'}`;
      bigNum.textContent = lastRoll.toFixed(2);
      bigNum.className = `oc-dice-big tabular-nums ${lastWon ? 'is-win' : 'is-lose'}`;
    }

    recentRow.replaceChildren();
    if (!recent.length) {
      const s = document.createElement('span');
      s.className = 'oc-muted-label';
      s.textContent = 'Drag the gold precision slider to tune odds & multiplier';
      recentRow.appendChild(s);
    } else {
      for (const r of recent.slice(0, 12)) {
        const b = document.createElement('span');
        b.className = `oc-crash-tag tabular-nums ${r.won ? 'is-green' : 'is-red'}`;
        b.textContent = r.val.toFixed(2);
        recentRow.appendChild(b);
      }
    }
  }

  async function rollOnce(wager, turbo) {
    if (rolling) return { net: 0 };
    const placed = casinoService.placeBet(wager);
    if (!placed.ok) {
      banner.show({ text: placed.error, tone: 'lose' });
      return { net: 0 };
    }

    rolling = true;
    betConsole.syncUI();
    const { mult } = getChanceAndMult();

    const roll = Math.floor(Math.random() * 10000) / 100;
    const dieFace = Math.min(6, Math.max(1, Math.floor((roll / 100) * 6) + 1));
    const faceTarget = DIE_FACE_ANGLES[dieFace];
    const fast = turbo || isReducedMotion();
    const spinsX = (fast ? 1 : 2) * 360;
    const spinsY = (fast ? 1 : 3) * 360;

    // Accumulate forward rotation so the 3D cube ALWAYS visibly tumbles
    const baseRotX = Math.floor(rotX / 360) * 360;
    const baseRotY = Math.floor(rotY / 360) * 360;
    rotX = baseRotX + spinsX + faceTarget.x + (Math.random() - 0.5) * 8;
    rotY = baseRotY + spinsY + faceTarget.y + (Math.random() - 0.5) * 8;

    const animDur = fast ? 360 : 1150;
    dieCube.style.transition = `transform ${animDur}ms cubic-bezier(0.18, 0.86, 0.24, 1.02)`;
    dieScene.classList.add('is-tumbling');
    dieCube.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;

    const ticks = fast ? 3 : 10;
    for (let i = 0; i < ticks; i++) {
      if (destroyed) return { net: 0 };
      bigNum.textContent = (Math.random() * 100).toFixed(2);
      try { soundEngine.playCasinoTick(i); } catch {}
      await new Promise((r) => setTimeout(r, Math.round(animDur / ticks)));
    }
    if (destroyed) return { net: 0 };
    dieScene.classList.remove('is-tumbling');

    const won = mode === 'over' ? roll > target : roll < target;
    lastRoll = roll;
    lastWon = won;
    recent.unshift({ val: roll, won });
    if (recent.length > 14) recent.pop();

    const payout = won ? Math.round(placed.wager * mult) : 0;
    const record = casinoService.settleRound({ game: 'dice', wager: placed.wager, payout });
    rolling = false;
    syncUI();
    betConsole.syncUI();

    if (won) {
      burstSparkles(dieScene, { count: 14 });
      try { soundEngine.playCasinoWin(mult >= 10 ? 'jackpot' : mult >= 3 ? 'big' : 'small'); } catch {}
      banner.show({
        text: `Rolled ${roll.toFixed(2)} (${mult.toFixed(2)}×)! Won ${formatChips(payout)} (+${formatChips(record.net)})`,
        tone: 'win',
        record,
      });
    } else {
      shakeElement(dieScene);
      try { soundEngine.playCasinoLose(); } catch {}
      banner.show({ text: `Rolled ${roll.toFixed(2)} — Missed. -${formatChips(placed.wager)}`, tone: 'lose' });
    }
    return { net: record.net };
  }

  slider.addEventListener('input', () => {
    target = Number(slider.value);
    syncUI();
  });
  mModeBtn.addEventListener('click', () => {
    mode = mode === 'over' ? 'under' : 'over';
    try { soundEngine.playClick(); } catch {}
    syncUI();
  });

  syncUI();

  return () => {
    destroyed = true;
    betConsole.destroy();
  };
}
