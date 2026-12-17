/**
 * @fileoverview Mines (5x5 Vault Grid Multiplier) — 3D beveled obsidian vault
 * tiles that flip open in perspective to reveal faceted SVG emerald gems or
 * sculpted brass naval mines, with gem sparkle bursts, expanding crimson bomb
 * ripple shockwave across neighboring tiles, and live next-tile profit bar.
 * @module os/apps/casino/games/mines
 */

import casinoService, { formatChips } from '../../../services/CasinoService.js';
import soundEngine from '../../../core/SoundEngine.js';
import { createBetConsole, createResultBanner } from '../shared/betControls.js';
import { MINE_GEM_SVG, MINE_BOMB_SVG } from '../shared/luxurySvg.js';
import { burstSparkles, shakeElement } from '../shared/casinoFx.js';

function calcMinesMultiplier(mines, safeRevealed) {
  if (safeRevealed <= 0) return 1;
  let prob = 1;
  for (let i = 0; i < safeRevealed; i++) {
    prob *= (25 - mines - i) / (25 - i);
  }
  const raw = 0.97 / Math.max(0.00001, prob);
  return Math.max(1.01, Math.floor(raw * 100) / 100);
}

export function mountMines(container, { onShareWin }) {
  let mineCount = 5;
  let playing = false;
  let activeWager = 0;
  let mineSet = new Set();
  let revealed = new Set();
  let explodedIdx = -1;

  container.innerHTML = '';
  const layout = document.createElement('div');
  layout.className = 'oc-game-split';

  const stage = document.createElement('div');
  stage.className = 'oc-mines-stage';

  // Live Next-Tile Multiplier & Profit Preview Bar
  const hud = document.createElement('div');
  hud.className = 'oc-mines-hud oc-mines-telemetry tabular-nums';
  const curEl = document.createElement('div');
  const nextEl = document.createElement('div');
  const profitEl = document.createElement('div');
  const leftEl = document.createElement('div');
  hud.append(curEl, nextEl, profitEl, leftEl);

  const gridEl = document.createElement('div');
  gridEl.className = 'oc-mines-grid';
  const tileBtns = [];
  for (let i = 0; i < 25; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'oc-mine-tile';
    btn.dataset.idx = String(i);
    btn.innerHTML = `
      <span class="oc-mine-tile-inner">
        <span class="oc-mine-face oc-mine-front"><span class="oc-mine-crest">◈</span></span>
        <span class="oc-mine-face oc-mine-back"></span>
      </span>
    `;
    btn.addEventListener('click', () => revealTile(i));
    tileBtns.push(btn);
    gridEl.appendChild(btn);
  }

  const midActions = document.createElement('div');
  midActions.className = 'oc-mines-actions';
  const cashoutBtn = document.createElement('button');
  cashoutBtn.type = 'button';
  cashoutBtn.className = 'oc-btn-gold';
  cashoutBtn.textContent = 'Cash Out';
  cashoutBtn.disabled = true;

  const randomBtn = document.createElement('button');
  randomBtn.type = 'button';
  randomBtn.className = 'oc-btn-subtle';
  randomBtn.textContent = 'Random Pick';
  randomBtn.disabled = true;

  midActions.append(cashoutBtn, randomBtn);

  const banner = createResultBanner(onShareWin);
  stage.append(hud, gridEl, midActions, banner.el);

  const side = document.createElement('div');
  side.className = 'oc-game-side';

  const minePicker = document.createElement('div');
  minePicker.className = 'oc-side-note';
  minePicker.innerHTML = `
    <div class="oc-side-note-title">Vault Mines <span class="tabular-nums" data-mc-val>5</span></div>
    <input type="range" min="1" max="24" value="5" class="oc-range" />
    <div class="oc-preset-row">
      <button type="button" class="oc-btn-subtle" data-mc="1">1</button>
      <button type="button" class="oc-btn-subtle" data-mc="3">3</button>
      <button type="button" class="oc-btn-subtle" data-mc="5">5</button>
      <button type="button" class="oc-btn-subtle" data-mc="10">10</button>
      <button type="button" class="oc-btn-subtle" data-mc="16">16</button>
    </div>
  `;
  const rangeEl = minePicker.querySelector('input');
  const valEl = minePicker.querySelector('[data-mc-val]');
  const setMines = (n) => {
    if (playing) return;
    mineCount = Math.max(1, Math.min(24, Math.floor(Number(n) || 5)));
    rangeEl.value = String(mineCount);
    valEl.textContent = String(mineCount);
    syncUI();
  };
  rangeEl.addEventListener('input', () => setMines(rangeEl.value));
  minePicker.querySelectorAll('[data-mc]').forEach((b) => {
    b.addEventListener('click', () => setMines(b.dataset.mc));
  });

  const betConsole = createBetConsole({
    initialBet: 50,
    allowAuto: false,
    actionLabel: 'Unlock Vault',
    getLocked: () => playing,
    onAction: (wager) => startRound(wager),
    onChange: () => syncUI(),
  });

  side.append(betConsole.el, minePicker);
  layout.append(stage, side);
  container.appendChild(layout);

  function triggerBombRipple(originIdx) {
    const ox = originIdx % 5;
    const oy = Math.floor(originIdx / 5);
    tileBtns.forEach((btn, i) => {
      const x = i % 5;
      const y = Math.floor(i / 5);
      const dist = Math.hypot(x - ox, y - oy);
      btn.style.setProperty('--ripple-delay', `${Math.round(dist * 75)}ms`);
      btn.classList.remove('is-shockwave');
      void btn.offsetWidth;
      btn.classList.add('is-shockwave');
    });
    shakeElement(gridEl, 'oc-fx-impact-shake');
  }

  function syncUI() {
    const safeTotal = 25 - mineCount;
    const curMult = calcMinesMultiplier(mineCount, revealed.size);
    const nextMult = revealed.size < safeTotal ? calcMinesMultiplier(mineCount, revealed.size + 1) : curMult;
    const refStake = playing ? activeWager : betConsole.getBet();
    const curVal = Math.round(refStake * curMult);
    const nextProfit = Math.max(0, Math.round(refStake * nextMult) - refStake);

    curEl.innerHTML = `<span class="oc-hud-k">CURRENT</span><strong>${curMult.toFixed(2)}×</strong>`;
    nextEl.innerHTML = `<span class="oc-hud-k">NEXT GEM</span><strong class="oc-gold-text">${nextMult.toFixed(2)}×</strong>`;
    profitEl.innerHTML = `<span class="oc-hud-k">NEXT PROFIT</span><strong class="is-up">+${formatChips(nextProfit)}</strong>`;
    leftEl.innerHTML = `<span class="oc-hud-k">GEMS FOUND</span><strong>${revealed.size}/${safeTotal}</strong>`;

    const showAll = !playing && mineSet.size > 0;
    tileBtns.forEach((btn, i) => {
      const isRev = revealed.has(i);
      const isMine = mineSet.has(i);
      const back = btn.querySelector('.oc-mine-back');

      btn.classList.remove('is-flipped', 'is-gem', 'is-boom', 'is-mine-reveal', 'is-safe-reveal');
      if (i === explodedIdx) {
        btn.classList.add('is-flipped', 'is-boom');
        back.innerHTML = MINE_BOMB_SVG;
      } else if (isRev) {
        btn.classList.add('is-flipped', 'is-gem');
        back.innerHTML = MINE_GEM_SVG;
      } else if (showAll && isMine) {
        btn.classList.add('is-flipped', 'is-mine-reveal');
        back.innerHTML = MINE_BOMB_SVG;
      } else if (showAll && !isMine) {
        btn.classList.add('is-flipped', 'is-safe-reveal');
        back.innerHTML = MINE_GEM_SVG;
      } else {
        back.innerHTML = '';
      }
      btn.disabled = !playing || isRev;
    });

    cashoutBtn.disabled = !playing || revealed.size === 0;
    cashoutBtn.textContent = playing && revealed.size > 0
      ? `Cash Out · ${formatChips(curVal)}`
      : 'Cash Out';
    randomBtn.disabled = !playing;
    rangeEl.disabled = playing;
    betConsole.syncUI();
  }

  function startRound(wager) {
    if (playing) return;
    const placed = casinoService.placeBet(wager);
    if (!placed.ok) {
      banner.show({ text: placed.error, tone: 'lose' });
      return;
    }
    activeWager = placed.wager;
    playing = true;
    revealed = new Set();
    explodedIdx = -1;
    mineSet = new Set();
    while (mineSet.size < mineCount) {
      mineSet.add(Math.floor(Math.random() * 25));
    }
    tileBtns.forEach((btn) => btn.classList.remove('is-shockwave'));
    banner.clear();
    try { soundEngine.playCasinoChip(2); } catch {}
    syncUI();
  }

  function revealTile(idx) {
    if (!playing || revealed.has(idx)) return;
    if (mineSet.has(idx)) {
      explodedIdx = idx;
      playing = false;
      try { soundEngine.playCasinoBoom(); } catch {}
      casinoService.settleRound({ game: 'mines', wager: activeWager, payout: 0 });
      banner.show({ text: `Vault mine detonated! Lost ${formatChips(activeWager)}.`, tone: 'lose' });
      syncUI();
      triggerBombRipple(idx);
      return;
    }

    revealed.add(idx);
    try { soundEngine.playCasinoPeg(revealed.size); } catch {}
    syncUI();
    burstSparkles(tileBtns[idx], { count: 10, colors: ['#34d399', '#a7f3d0', '#f5c84c'] });
    if (revealed.size >= 25 - mineCount) {
      cashOut();
    }
  }

  function cashOut() {
    if (!playing || revealed.size === 0) return;
    playing = false;
    const mult = calcMinesMultiplier(mineCount, revealed.size);
    const payout = Math.round(activeWager * mult);
    const record = casinoService.settleRound({ game: 'mines', wager: activeWager, payout });
    burstSparkles(cashoutBtn, { count: 16 });
    try { soundEngine.playCasinoWin(mult >= 6 ? 'jackpot' : mult >= 2.5 ? 'big' : 'small'); } catch {}
    banner.show({
      text: `Cashed out ${revealed.size} gems at ${mult.toFixed(2)}×! Won ${formatChips(payout)} (+${formatChips(record.net)})`,
      tone: 'win',
      record,
    });
    syncUI();
  }

  cashoutBtn.addEventListener('click', cashOut);
  randomBtn.addEventListener('click', () => {
    if (!playing) return;
    const unrevealed = [];
    for (let i = 0; i < 25; i++) {
      if (!revealed.has(i)) unrevealed.push(i);
    }
    if (unrevealed.length) {
      revealTile(unrevealed[Math.floor(Math.random() * unrevealed.length)]);
    }
  });

  syncUI();

  return () => {
    if (playing && activeWager > 0 && revealed.size === 0) {
      casinoService.refundBet(activeWager);
    }
    betConsole.destroy();
  };
}
