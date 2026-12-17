/**
 * @fileoverview Shared Obsidian Casino UI primitives: custom SVG clay-edge chips,
 * quick bet console (1/2, 2x, Max, Clear, Turbo, Auto-Bet), bespoke SVG playing card
 * renderer with 3D flip/deal/fan animations, and win-banner with Vault Chat Share.
 * @module os/apps/casino/shared/betControls
 */

import casinoService, { formatChips } from '../../../services/CasinoService.js';
import soundEngine from '../../../core/SoundEngine.js';
import { createCardFrontSVG, createCardBackSVG, createClayChipSVG } from './luxurySvg.js';
import { shakeElement, showCasinoToast } from './casinoFx.js';

export const CHIP_DENOMS = [
  { value: 10,   label: '10',  cls: 'oc-chip-10' },
  { value: 25,   label: '25',  cls: 'oc-chip-25' },
  { value: 100,  label: '100', cls: 'oc-chip-100' },
  { value: 500,  label: '500', cls: 'oc-chip-500' },
  { value: 1000, label: '1K',  cls: 'oc-chip-1k' },
  { value: 5000, label: '5K',  cls: 'oc-chip-5k' },
];

export const SUITS = [
  { key: 'S', sym: '♠', red: false },
  { key: 'H', sym: '♥', red: true },
  { key: 'D', sym: '♦', red: true },
  { key: 'C', sym: '♣', red: false },
];

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function createShuffledDeck(numDecks = 1) {
  const deck = [];
  for (let d = 0; d < numDecks; d++) {
    for (const s of SUITS) {
      for (let i = 0; i < RANKS.length; i++) {
        deck.push({
          rank: RANKS[i],
          rankNum: i + 1, // A=1, ..., K=13
          suit: s.key,
          sym: s.sym,
          red: s.red,
        });
      }
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

/**
 * Renders a high-craft SVG linen playing card with optional 3D flip reveal,
 * sliding deal entrance, fanned arc tilt, showcase size, and metallic HOLD stamp.
 */
export function renderPlayingCard(card, {
  hidden = false,
  held = false,
  compact = false,
  showcase = false,
  dealIn = false,
  flipReveal = false,
  fanIndex = null,
  fanTotal = 1,
  onClick = null,
} = {}) {
  const el = document.createElement(onClick ? 'button' : 'div');
  if (onClick) el.type = 'button';

  const classes = ['oc-card'];
  if (hidden) classes.push('is-hidden');
  if (card?.red && !hidden) classes.push('is-red');
  if (held) classes.push('is-held');
  if (compact) classes.push('is-compact');
  if (showcase) classes.push('is-showcase');
  if (dealIn) classes.push('is-deal-in');
  if (flipReveal) classes.push('is-flip-reveal');
  if (onClick) classes.push('is-interactive');
  el.className = classes.join(' ');

  if (fanIndex !== null && fanTotal > 1) {
    const mid = (fanTotal - 1) / 2;
    const offset = fanIndex - mid;
    const deg = Math.max(-12, Math.min(12, offset * 4.2));
    const liftY = Math.abs(offset) * Math.abs(offset) * 2.2;
    el.style.setProperty('--fan-rot', `${deg}deg`);
    el.style.setProperty('--fan-y', `${liftY}px`);
    el.classList.add('is-fanned');
  }

  const frontHtml = card ? createCardFrontSVG(card) : createCardBackSVG();
  const backHtml = createCardBackSVG();

  el.innerHTML = `
    <div class="oc-card-inner">
      <div class="oc-card-face oc-card-face-front">${frontHtml}</div>
      <div class="oc-card-face oc-card-face-back">${backHtml}</div>
    </div>
    ${held ? '<div class="oc-card-hold-stamp">HOLD</div>' : ''}
  `;

  if (onClick) el.addEventListener('click', onClick);
  return el;
}

/**
 * Reusable Obsidian & Gold Bet Console with:
 * - Custom SVG clay-edge casino chips (adds to bet on click with tactile bounce)
 * - Editable wager input + Quick buttons (Clear, 1/2, 2x, Max)
 * - Turbo speed toggle + Optional Auto-Bet drawer
 * - Zero Silent Clicks feedback (inline shake & toast when bet exceeds limit/balance)
 */
export function createBetConsole({
  initialBet = 50,
  allowAuto = true,
  actionLabel = 'Place Bet',
  onAction = null,
  onChange = null,
  onAutoStep = null,
  getLocked = () => false,
} = {}) {
  const state = {
    bet: Math.max(10, Math.floor(initialBet)),
    turbo: false,
    autoRunning: false,
    autoCount: 10,
    autoRemaining: 0,
    autoStopProfit: 0,
    autoStopLoss: 0,
    autoSessionNet: 0,
    autoTimer: null,
    selectedChip: 50,
  };

  const root = document.createElement('div');
  root.className = 'oc-bet-console';

  const headerRow = document.createElement('div');
  headerRow.className = 'oc-bet-header';
  const betLabel = document.createElement('span');
  betLabel.className = 'oc-muted-label';
  betLabel.textContent = 'Wager Amount';
  const limitLabel = document.createElement('span');
  limitLabel.className = 'oc-muted-label tabular-nums';
  headerRow.append(betLabel, limitLabel);

  const inputRow = document.createElement('div');
  inputRow.className = 'oc-bet-input-row';
  const input = document.createElement('input');
  input.type = 'number';
  input.min = '1';
  input.step = '10';
  input.className = 'oc-bet-input tabular-nums';
  input.value = String(state.bet);
  input.setAttribute('aria-label', 'Wager amount in Vault Chips');

  const quickWrap = document.createElement('div');
  quickWrap.className = 'oc-bet-quick-btns';

  const mkQuick = (lbl, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'oc-btn-subtle';
    b.textContent = lbl;
    b.addEventListener('click', () => {
      if (getLocked() || state.autoRunning) {
        shakeElement(b);
        return;
      }
      try { soundEngine.playCasinoChip(1); } catch {}
      fn();
      syncUI();
      onChange?.(state.bet);
    });
    return b;
  };

  const clampBet = (val) => {
    const snap = casinoService.getSnapshot();
    const cap = Math.max(1, Math.min(snap.balance, snap.maxBet));
    if (snap.balance <= 0) return 0;
    return Math.max(1, Math.min(cap, Math.floor(Number(val) || 0)));
  };

  quickWrap.append(
    mkQuick('Clear', () => { state.bet = 0; }),
    mkQuick('½', () => { state.bet = Math.max(1, Math.floor(state.bet / 2)); }),
    mkQuick('2×', () => { state.bet = clampBet(Math.max(10, state.bet) * 2); }),
    mkQuick('Max', () => {
      const snap = casinoService.getSnapshot();
      state.bet = Math.max(0, Math.min(snap.balance, snap.maxBet));
    })
  );
  inputRow.append(input, quickWrap);

  input.addEventListener('input', () => {
    if (getLocked() || state.autoRunning) return;
    const raw = Math.max(0, Math.floor(Number(input.value) || 0));
    state.bet = raw;
    onChange?.(state.bet);
  });

  // Tap-to-stack SVG clay-edge casino chips
  const chipTray = document.createElement('div');
  chipTray.className = 'oc-chip-tray';
  const chipButtons = new Map();
  CHIP_DENOMS.forEach((chip, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `oc-chip oc-clay-chip ${chip.cls}`;
    btn.title = `Add +${chip.value.toLocaleString()} VC`;
    btn.innerHTML = createClayChipSVG(chip.value);
    btn.addEventListener('click', () => {
      if (getLocked() || state.autoRunning) {
        shakeElement(btn);
        return;
      }
      const snap = casinoService.getSnapshot();
      const cap = Math.min(snap.balance, snap.maxBet);
      if (cap <= 0) {
        shakeElement(btn);
        showCasinoToast(root, 'Out of Vault Chips! Claim a Free Refill in Lobby.', 'lose');
        return;
      }
      if (state.bet >= cap) {
        shakeElement(btn);
        showCasinoToast(root, `At max wager (${formatChips(cap)}).`, 'gold');
        return;
      }
      try { soundEngine.playCasinoChip(idx); } catch {}
      state.bet = Math.min(cap, state.bet + chip.value);
      state.selectedChip = chip.value;
      btn.classList.remove('is-popped');
      void btn.offsetWidth;
      btn.classList.add('is-popped');
      syncUI();
      onChange?.(state.bet);
    });
    chipButtons.set(chip.value, btn);
    chipTray.appendChild(btn);
  });

  // Action + Turbo row
  const actionRow = document.createElement('div');
  actionRow.className = 'oc-bet-action-row';

  const mainBtn = document.createElement('button');
  mainBtn.type = 'button';
  mainBtn.className = 'oc-btn-gold oc-btn-main';
  mainBtn.textContent = actionLabel;
  mainBtn.addEventListener('click', () => {
    if (state.autoRunning) {
      stopAuto();
      return;
    }
    if (getLocked()) {
      shakeElement(mainBtn);
      return;
    }
    if (state.bet <= 0) {
      shakeElement(inputRow);
      showCasinoToast(root, 'Tap a chip to set your wager first.', 'lose');
      return;
    }
    onAction?.(state.bet);
  });

  const turboBtn = document.createElement('button');
  turboBtn.type = 'button';
  turboBtn.className = 'oc-btn-subtle oc-btn-turbo';
  turboBtn.textContent = 'Turbo: Off';
  turboBtn.addEventListener('click', () => {
    state.turbo = !state.turbo;
    try { soundEngine.playToggle(state.turbo); } catch {}
    syncUI();
  });

  actionRow.append(mainBtn, turboBtn);
  root.append(headerRow, inputRow, chipTray, actionRow);

  // Optional Auto-Bet drawer
  let autoToggleBtn = null;
  let autoPanel = null;
  let autoStatusEl = null;
  if (allowAuto && onAutoStep) {
    const autoRow = document.createElement('div');
    autoRow.className = 'oc-auto-bar';

    autoToggleBtn = document.createElement('button');
    autoToggleBtn.type = 'button';
    autoToggleBtn.className = 'oc-btn-subtle oc-auto-toggle';
    autoToggleBtn.textContent = 'Auto-Bet';

    autoStatusEl = document.createElement('span');
    autoStatusEl.className = 'oc-muted-label tabular-nums';
    autoRow.append(autoToggleBtn, autoStatusEl);

    autoPanel = document.createElement('div');
    autoPanel.className = 'oc-auto-panel is-collapsed';
    autoPanel.innerHTML = `
      <div class="oc-auto-grid">
        <label class="oc-auto-field">
          <span>Rounds</span>
          <input type="number" class="oc-mini-input tabular-nums" data-auto="rounds" min="1" max="200" value="10" />
        </label>
        <label class="oc-auto-field">
          <span>Stop Profit</span>
          <input type="number" class="oc-mini-input tabular-nums" data-auto="profit" min="0" placeholder="Off" value="0" />
        </label>
        <label class="oc-auto-field">
          <span>Stop Loss</span>
          <input type="number" class="oc-mini-input tabular-nums" data-auto="loss" min="0" placeholder="Off" value="0" />
        </label>
      </div>
      <button type="button" class="oc-btn-outline oc-auto-start">Start Auto-Bet</button>
    `;

    autoToggleBtn.addEventListener('click', () => {
      autoPanel.classList.toggle('is-collapsed');
      try { soundEngine.playClick(); } catch {}
    });

    const startBtn = autoPanel.querySelector('.oc-auto-start');
    startBtn.addEventListener('click', () => {
      if (state.autoRunning) {
        stopAuto();
      } else {
        const rounds = Math.max(1, Math.min(200, Math.floor(Number(autoPanel.querySelector('[data-auto="rounds"]').value) || 10)));
        const stopProfit = Math.max(0, Math.floor(Number(autoPanel.querySelector('[data-auto="profit"]').value) || 0));
        const stopLoss = Math.max(0, Math.floor(Number(autoPanel.querySelector('[data-auto="loss"]').value) || 0));
        startAuto({ rounds, stopProfit, stopLoss });
      }
    });

    root.append(autoRow, autoPanel);
  }

  function startAuto({ rounds, stopProfit, stopLoss }) {
    if (state.autoRunning || getLocked()) return;
    if (state.bet <= 0) {
      shakeElement(inputRow);
      showCasinoToast(root, 'Set a valid wager before starting Auto-Bet.', 'lose');
      return;
    }
    state.autoRunning = true;
    state.autoRemaining = rounds;
    state.autoStopProfit = stopProfit;
    state.autoStopLoss = stopLoss;
    state.autoSessionNet = 0;
    syncUI();
    runAutoTick();
  }

  async function runAutoTick() {
    if (!state.autoRunning) return;
    const snap = casinoService.getSnapshot();
    if (state.autoRemaining <= 0 || state.bet <= 0 || state.bet > snap.balance || state.bet > snap.maxBet) {
      stopAuto();
      return;
    }
    state.autoRemaining -= 1;
    syncUI();
    try {
      const res = await onAutoStep(state.bet, state.turbo);
      if (!state.autoRunning) return;
      const net = Number(res?.net) || 0;
      state.autoSessionNet += net;
      if (state.autoStopProfit > 0 && state.autoSessionNet >= state.autoStopProfit) {
        stopAuto();
        return;
      }
      if (state.autoStopLoss > 0 && -state.autoSessionNet >= state.autoStopLoss) {
        stopAuto();
        return;
      }
      if (state.autoRemaining <= 0) {
        stopAuto();
        return;
      }
      const delay = state.turbo ? 160 : 520;
      state.autoTimer = setTimeout(runAutoTick, delay);
    } catch {
      stopAuto();
    }
  }

  function stopAuto() {
    state.autoRunning = false;
    clearTimeout(state.autoTimer);
    state.autoTimer = null;
    syncUI();
  }

  function syncUI() {
    const snap = casinoService.getSnapshot();
    const locked = getLocked();
    limitLabel.textContent = `Limit ${formatChips(snap.maxBet)}`;
    if (document.activeElement !== input) {
      input.value = String(state.bet);
    }
    input.disabled = locked || state.autoRunning;
    turboBtn.textContent = state.turbo ? 'Turbo: On' : 'Turbo: Off';
    turboBtn.classList.toggle('is-active', state.turbo);

    if (state.autoRunning) {
      mainBtn.textContent = `Stop Auto (${state.autoRemaining})`;
      mainBtn.classList.add('is-danger');
      mainBtn.disabled = false;
    } else {
      mainBtn.textContent = actionLabel;
      mainBtn.classList.remove('is-danger');
      mainBtn.disabled = locked;
    }

    if (autoPanel) {
      const startBtn = autoPanel.querySelector('.oc-auto-start');
      if (startBtn) startBtn.textContent = state.autoRunning ? 'Stop Auto-Bet' : 'Start Auto-Bet';
      if (autoStatusEl) {
        autoStatusEl.textContent = state.autoRunning
          ? `${state.autoRemaining} left · Net ${state.autoSessionNet >= 0 ? '+' : ''}${state.autoSessionNet.toLocaleString()} VC`
          : '';
      }
    }
  }

  const unsub = casinoService.subscribe(syncUI);
  syncUI();

  return {
    el: root,
    getBet: () => state.bet,
    setBet: (v) => { state.bet = Math.max(0, Math.floor(Number(v) || 0)); syncUI(); },
    getSelectedChip: () => state.selectedChip,
    getChipTrayEl: () => chipTray,
    isTurbo: () => state.turbo,
    isAutoRunning: () => state.autoRunning,
    setActionLabel: (lbl) => { actionLabel = lbl; syncUI(); },
    stopAuto,
    syncUI,
    destroy: () => {
      stopAuto();
      unsub?.();
    },
  };
}

/**
 * Shared round result ribbon with optional "Share to Chat" button for wins.
 */
export function createResultBanner(onShareWin) {
  const el = document.createElement('div');
  el.className = 'oc-result-banner is-empty';

  const msgEl = document.createElement('div');
  msgEl.className = 'oc-result-text';

  const shareBtn = document.createElement('button');
  shareBtn.type = 'button';
  shareBtn.className = 'oc-btn-subtle oc-share-win-btn';
  shareBtn.textContent = 'Share to Chat';
  shareBtn.style.display = 'none';

  let lastRecord = null;
  shareBtn.addEventListener('click', () => {
    if (lastRecord && onShareWin) onShareWin(lastRecord);
  });

  el.append(msgEl, shareBtn);

  return {
    el,
    show({ text, tone = 'neutral', record = null }) {
      el.className = `oc-result-banner is-${tone}`;
      msgEl.textContent = text;
      lastRecord = record && record.net > 0 ? record : null;
      shareBtn.style.display = lastRecord && onShareWin ? '' : 'none';
    },
    clear() {
      el.className = 'oc-result-banner is-empty';
      msgEl.textContent = '';
      lastRecord = null;
      shareBtn.style.display = 'none';
    },
  };
}
