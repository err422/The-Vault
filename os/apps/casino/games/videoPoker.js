/**
 * @fileoverview Video Poker (Jacks or Better 9/6) — Luxury bar-top arcade cabinet
 * with illuminated gold paytable ladder, bespoke SVG linen playing cards with 3D
 * flip redraws, and bold gold-stamped HOLD badges.
 * @module os/apps/casino/games/videoPoker
 */

import casinoService, { formatChips } from '../../../services/CasinoService.js';
import soundEngine from '../../../core/SoundEngine.js';
import {
  createShuffledDeck,
  renderPlayingCard,
  createBetConsole,
  createResultBanner,
} from '../shared/betControls.js';
import { burstConfetti, burstSparkles } from '../shared/casinoFx.js';

const PAYTABLE = [
  { id: 'royal',      name: 'Royal Flush',     mult: 250 },
  { id: 'st-flush',   name: 'Straight Flush',  mult: 50 },
  { id: 'four',       name: 'Four of a Kind',  mult: 25 },
  { id: 'full-house', name: 'Full House',      mult: 9 },
  { id: 'flush',      name: 'Flush',           mult: 6 },
  { id: 'straight',   name: 'Straight',        mult: 4 },
  { id: 'three',      name: 'Three of a Kind', mult: 3 },
  { id: 'two-pair',   name: 'Two Pair',        mult: 2 },
  { id: 'jacks',      name: 'Jacks or Better', mult: 1 },
];

function rankVal(card) {
  return card.rank === 'A' ? 14 : card.rankNum;
}

function evaluatePokerHand(cards) {
  if (cards.length !== 5) return null;
  const vals = cards.map(rankVal).sort((a, b) => a - b);
  const suits = cards.map((c) => c.suit);
  const isFlush = suits.every((s) => s === suits[0]);

  const uniqueVals = [...new Set(vals)];
  const isWheel = uniqueVals.length === 5 && uniqueVals.join(',') === '2,3,4,5,14';
  const isNormalStraight = uniqueVals.length === 5 && (uniqueVals[4] - uniqueVals[0] === 4);
  const isStraight = isWheel || isNormalStraight;

  const counts = new Map();
  for (const v of vals) counts.set(v, (counts.get(v) || 0) + 1);
  const freq = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);

  if (isFlush && isNormalStraight && uniqueVals[0] === 10) return PAYTABLE[0];
  if (isFlush && isStraight) return PAYTABLE[1];
  if (freq[0][1] === 4) return PAYTABLE[2];
  if (freq[0][1] === 3 && freq[1][1] === 2) return PAYTABLE[3];
  if (isFlush) return PAYTABLE[4];
  if (isStraight) return PAYTABLE[5];
  if (freq[0][1] === 3) return PAYTABLE[6];
  if (freq[0][1] === 2 && freq[1][1] === 2) return PAYTABLE[7];
  if (freq[0][1] === 2 && freq[0][0] >= 11) return PAYTABLE[8];
  return null;
}

export function mountVideoPoker(container, { onShareWin }) {
  let deck = [];
  let hand = [];
  let held = [false, false, false, false, false];
  let animatedSlots = new Set();
  let phase = 'idle'; // idle | hold | done
  let activeWager = 0;
  let winningRankId = null;

  container.innerHTML = '';
  const layout = document.createElement('div');
  layout.className = 'oc-game-split';

  const stage = document.createElement('div');
  stage.className = 'oc-vp-cabinet';

  const marquee = document.createElement('div');
  marquee.className = 'oc-vp-marquee';
  marquee.innerHTML = `
    <span class="oc-serif-sub oc-gold-text">JACKS OR BETTER · 9/6 BAR-TOP</span>
    <span class="oc-vp-marquee-tag tabular-nums" data-vp-live-hand>ROYAL PAYS 250×</span>
  `;
  const liveHandBadge = marquee.querySelector('[data-vp-live-hand]');

  const payGrid = document.createElement('div');
  payGrid.className = 'oc-vp-paytable tabular-nums';

  const cardsRow = document.createElement('div');
  cardsRow.className = 'oc-vp-cards';

  const drawBtn = document.createElement('button');
  drawBtn.type = 'button';
  drawBtn.className = 'oc-btn-gold oc-vp-draw-btn';
  drawBtn.textContent = 'Draw Replacements';
  drawBtn.style.display = 'none';

  const hintEl = document.createElement('div');
  hintEl.className = 'oc-muted-label oc-vp-hint';
  hintEl.textContent = 'Deal 5 cards, tap cards to lock HOLD stamps, then press Draw.';

  const banner = createResultBanner(onShareWin);
  stage.append(marquee, payGrid, cardsRow, drawBtn, hintEl, banner.el);

  const side = document.createElement('div');
  side.className = 'oc-game-side';

  const betConsole = createBetConsole({
    initialBet: 50,
    allowAuto: false,
    actionLabel: 'Deal 5 Cards',
    getLocked: () => phase === 'hold',
    onAction: (wager) => dealHand(wager),
    onChange: () => render(),
  });

  const note = document.createElement('div');
  note.className = 'oc-side-note';
  note.innerHTML = `
    <div class="oc-side-note-title">9/6 Bar-Top Paytable</div>
    <p>Any pair of Jacks, Queens, Kings, or Aces returns your wager. Hold strong draws to chase Straight Flushes and the 250× Royal Flush.</p>
  `;

  side.append(betConsole.el, note);
  layout.append(stage, side);
  container.appendChild(layout);

  function render() {
    const refStake = phase === 'hold' || phase === 'done' ? (activeWager || betConsole.getBet()) : betConsole.getBet();

    payGrid.replaceChildren();
    for (const row of PAYTABLE) {
      const item = document.createElement('div');
      item.className = `oc-vp-pay-row${winningRankId === row.id ? ' is-hit' : ''}`;
      const payChips = Math.round(Math.max(10, refStake) * row.mult);
      item.innerHTML = `
        <span class="oc-vp-pay-name">${row.name}</span>
        <span class="oc-vp-pay-mult">${row.mult}×</span>
        <span class="oc-vp-pay-vc">${payChips.toLocaleString()}</span>
      `;
      payGrid.appendChild(item);
    }

    const activeMatch = PAYTABLE.find((r) => r.id === winningRankId);
    liveHandBadge.textContent = activeMatch
      ? `${activeMatch.name.toUpperCase()} · ${activeMatch.mult}×`
      : 'ROYAL PAYS 250×';
    liveHandBadge.classList.toggle('is-lit', Boolean(activeMatch));

    cardsRow.replaceChildren();
    if (!hand.length) {
      for (let i = 0; i < 5; i++) {
        cardsRow.appendChild(renderPlayingCard(null, { hidden: true }));
      }
    } else {
      hand.forEach((c, idx) => {
        const shouldFlip = animatedSlots.has(idx);
        const cardEl = renderPlayingCard(c, {
          held: held[idx],
          flipReveal: shouldFlip,
          onClick: phase === 'hold' ? () => {
            held[idx] = !held[idx];
            try { soundEngine.playCasinoChip(idx); } catch {}
            animatedSlots.clear();
            render();
          } : null,
        });
        if (shouldFlip) {
          cardEl.style.setProperty('--deal-delay', `${idx * 110}ms`);
          cardEl.style.animationDelay = `${idx * 110}ms`;
        }
        cardsRow.appendChild(cardEl);
      });
    }

    drawBtn.style.display = phase === 'hold' ? '' : 'none';
    const heldCount = held.filter(Boolean).length;
    hintEl.textContent = phase === 'hold'
      ? (heldCount > 0 ? `${heldCount} card${heldCount > 1 ? 's' : ''} HELD — tap Draw Replacements to deal ${5 - heldCount}.` : 'Tap any card to stamp HOLD, or draw all 5 new cards.')
      : 'Deal 5 cards, tap cards to lock HOLD stamps, then press Draw.';
    animatedSlots.clear();
    betConsole.syncUI();
  }

  function dealHand(wager) {
    if (phase === 'hold') return;
    const placed = casinoService.placeBet(wager);
    if (!placed.ok) {
      banner.show({ text: placed.error, tone: 'lose' });
      return;
    }
    activeWager = placed.wager;
    deck = createShuffledDeck(1);
    hand = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()];
    held = [false, false, false, false, false];
    animatedSlots = new Set([0, 1, 2, 3, 4]);
    winningRankId = evaluatePokerHand(hand)?.id || null;
    phase = 'hold';
    banner.clear();
    try { soundEngine.playCasinoCard(); } catch {}
    render();
  }

  function drawReplacements() {
    if (phase !== 'hold') return;
    animatedSlots = new Set();
    for (let i = 0; i < 5; i++) {
      if (!held[i]) {
        hand[i] = deck.pop();
        animatedSlots.add(i);
      }
    }
    try { soundEngine.playCasinoCard(); } catch {}

    const match = evaluatePokerHand(hand);
    winningRankId = match?.id || null;
    const payout = match ? Math.round(activeWager * match.mult) : 0;
    const record = casinoService.settleRound({
      game: 'video-poker',
      wager: activeWager,
      payout,
      isPush: payout === activeWager,
    });

    phase = 'done';
    render();

    if (match && record.net > 0) {
      if (match.mult >= 9) burstConfetti(stage, { count: 44 });
      else burstSparkles(cardsRow, { count: 14 });
      try { soundEngine.playCasinoWin(match.mult >= 25 ? 'jackpot' : match.mult >= 6 ? 'big' : 'small'); } catch {}
      banner.show({
        text: `${match.name} (${match.mult}×)! Won ${formatChips(payout)} (+${formatChips(record.net)})`,
        tone: 'win',
        record,
      });
    } else if (match) {
      try { soundEngine.playCasinoWin('small'); } catch {}
      banner.show({ text: `${match.name} — Even money (${formatChips(payout)} returned).`, tone: 'neutral' });
    } else {
      try { soundEngine.playCasinoLose(); } catch {}
      banner.show({ text: `No qualifying hand. -${formatChips(activeWager)}`, tone: 'lose' });
    }
  }

  drawBtn.addEventListener('click', drawReplacements);
  render();

  return () => {
    if (phase === 'hold' && activeWager > 0) {
      casinoService.refundBet(activeWager);
    }
    betConsole.destroy();
  };
}
