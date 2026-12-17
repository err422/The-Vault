/**
 * @fileoverview High-Low Card Streak — Oversized bespoke SVG showcase card on a
 * lit emerald velvet pedestal with arc deal-and-flip transitions, live Higher vs
 * Lower probability & payout percentage bars, and compounding streak cashouts.
 * @module os/apps/casino/games/highLow
 */

import casinoService, { formatChips } from '../../../services/CasinoService.js';
import soundEngine from '../../../core/SoundEngine.js';
import {
  createShuffledDeck,
  renderPlayingCard,
  createBetConsole,
  createResultBanner,
} from '../shared/betControls.js';
import { burstSparkles, shakeElement } from '../shared/casinoFx.js';

function calcOdds(rankNum) {
  const higherCount = Math.max(0, 13 - rankNum);
  const lowerCount = Math.max(0, rankNum - 1);
  const higherProb = higherCount / 13;
  const lowerProb = lowerCount / 13;
  const sameProb = 1 / 13;
  const mult = (p) => (p > 0 ? Math.max(1.04, Math.floor((0.96 / p) * 100) / 100) : 0);
  return {
    higherProb,
    lowerProb,
    sameProb,
    higherMult: mult(higherProb),
    lowerMult: mult(lowerProb),
    sameMult: mult(sameProb),
  };
}

export function mountHighLow(container, { onShareWin }) {
  let deck = createShuffledDeck(4);
  let active = false;
  let wager = 0;
  let multiplier = 1;
  let streak = 0;
  let currentCard = null;
  let trail = [];
  let animateNextCard = false;

  const drawCard = () => {
    if (deck.length < 20) deck = createShuffledDeck(4);
    try { soundEngine.playCasinoCard(); } catch {}
    return deck.pop();
  };

  container.innerHTML = '';
  const layout = document.createElement('div');
  layout.className = 'oc-game-split';

  const stage = document.createElement('div');
  stage.className = 'oc-table-felt oc-hl-stage';

  const hud = document.createElement('div');
  hud.className = 'oc-mines-hud tabular-nums';
  const multEl = document.createElement('div');
  const streakEl = document.createElement('div');
  const potEl = document.createElement('div');
  hud.append(multEl, streakEl, potEl);

  // Illuminated Velvet Showcase Pedestal
  const pedestal = document.createElement('div');
  pedestal.className = 'oc-hl-pedestal';
  const pedestalRing = document.createElement('div');
  pedestalRing.className = 'oc-hl-pedestal-ring';
  const cardDisplay = document.createElement('div');
  cardDisplay.className = 'oc-hl-stage-center';
  pedestal.append(pedestalRing, cardDisplay);

  // Live Probability & Payout Comparison Bars
  const oddsBarWrap = document.createElement('div');
  oddsBarWrap.className = 'oc-hl-odds-bars tabular-nums';

  const controls = document.createElement('div');
  controls.className = 'oc-hl-controls';
  const hiBtn = document.createElement('button');
  hiBtn.type = 'button';
  hiBtn.className = 'oc-btn-gold';
  const sameBtn = document.createElement('button');
  sameBtn.type = 'button';
  sameBtn.className = 'oc-btn-subtle';
  const loBtn = document.createElement('button');
  loBtn.type = 'button';
  loBtn.className = 'oc-btn-outline';
  const cashBtn = document.createElement('button');
  cashBtn.type = 'button';
  cashBtn.className = 'oc-btn-gold';
  controls.append(hiBtn, sameBtn, loBtn, cashBtn);

  const trailEl = document.createElement('div');
  trailEl.className = 'oc-hl-trail';

  const banner = createResultBanner(onShareWin);
  stage.append(hud, pedestal, oddsBarWrap, controls, trailEl, banner.el);

  const side = document.createElement('div');
  side.className = 'oc-game-side';

  const betConsole = createBetConsole({
    initialBet: 50,
    allowAuto: false,
    actionLabel: 'Start Streak',
    getLocked: () => active,
    onAction: (amt) => startGame(amt),
  });

  const note = document.createElement('div');
  note.className = 'oc-side-note';
  note.innerHTML = `
    <div class="oc-side-note-title">Velvet Pedestal Rules</div>
    <p>Ace is low (1) and King is high (13). Live odds bars update on every card — stack wins to compound your multiplier and cash out anytime after 1+ hit.</p>
  `;

  side.append(betConsole.el, note);
  layout.append(stage, side);
  container.appendChild(layout);

  function render() {
    multEl.innerHTML = `<span class="oc-hud-k">MULTIPLIER</span><strong>${multiplier.toFixed(2)}×</strong>`;
    streakEl.innerHTML = `<span class="oc-hud-k">STREAK</span><strong>${streak}</strong>`;
    potEl.innerHTML = `<span class="oc-hud-k">ACTIVE POT</span><strong>${formatChips(Math.round(wager * multiplier))}</strong>`;

    cardDisplay.replaceChildren();
    cardDisplay.appendChild(renderPlayingCard(currentCard, {
      hidden: !currentCard,
      showcase: true,
      dealIn: animateNextCard,
      flipReveal: animateNextCard,
    }));
    animateNextCard = false;

    const odds = currentCard ? calcOdds(currentCard.rankNum) : null;
    const hiPct = odds ? Math.round(odds.higherProb * 1000) / 10 : 50;
    const loPct = odds ? Math.round(odds.lowerProb * 1000) / 10 : 50;

    oddsBarWrap.innerHTML = `
      <div class="oc-hl-odd-item is-hi">
        <div class="oc-hl-odd-head">
          <span>HIGHER ↑</span>
          <strong>${odds && odds.higherMult > 0 ? `${hiPct.toFixed(1)}% · ${odds.higherMult}×` : 'Impossible'}</strong>
        </div>
        <div class="oc-hl-odd-track"><span style="width:${odds ? hiPct : 0}%"></span></div>
      </div>
      <div class="oc-hl-odd-item is-lo">
        <div class="oc-hl-odd-head">
          <span>LOWER ↓</span>
          <strong>${odds && odds.lowerMult > 0 ? `${loPct.toFixed(1)}% · ${odds.lowerMult}×` : 'Impossible'}</strong>
        </div>
        <div class="oc-hl-odd-track"><span style="width:${odds ? loPct : 0}%"></span></div>
      </div>
    `;

    hiBtn.disabled = !active || !odds || odds.higherMult <= 0;
    loBtn.disabled = !active || !odds || odds.lowerMult <= 0;
    sameBtn.disabled = !active || !odds;
    cashBtn.disabled = !active || streak === 0;

    hiBtn.textContent = odds && odds.higherMult > 0 ? `Higher ↑ (${odds.higherMult}×)` : 'Higher ↑ (—)';
    loBtn.textContent = odds && odds.lowerMult > 0 ? `Lower ↓ (${odds.lowerMult}×)` : 'Lower ↓ (—)';
    sameBtn.textContent = odds ? `Same (${odds.sameMult}×)` : 'Same';
    cashBtn.textContent = streak > 0 ? `Cash Out · ${formatChips(Math.round(wager * multiplier))}` : 'Cash Out';

    trailEl.replaceChildren();
    for (const c of trail.slice(-7)) {
      trailEl.appendChild(renderPlayingCard(c, { compact: true }));
    }
    betConsole.syncUI();
  }

  function startGame(amt) {
    if (active) return;
    const placed = casinoService.placeBet(amt);
    if (!placed.ok) {
      banner.show({ text: placed.error, tone: 'lose' });
      return;
    }
    wager = placed.wager;
    active = true;
    multiplier = 1;
    streak = 0;
    currentCard = drawCard();
    animateNextCard = true;
    trail = [currentCard];
    banner.clear();
    render();
  }

  function guess(choice) {
    if (!active || !currentCard) return;
    const odds = calcOdds(currentCard.rankNum);
    const next = drawCard();
    let won = false;
    let stepMult = 1;

    if (choice === 'hi') {
      won = next.rankNum > currentCard.rankNum;
      stepMult = odds.higherMult;
    } else if (choice === 'lo') {
      won = next.rankNum < currentCard.rankNum;
      stepMult = odds.lowerMult;
    } else {
      won = next.rankNum === currentCard.rankNum;
      stepMult = odds.sameMult;
    }

    currentCard = next;
    animateNextCard = true;
    trail.push(next);

    if (won) {
      streak += 1;
      multiplier = Math.floor(multiplier * stepMult * 100) / 100;
      burstSparkles(pedestal, { count: 12 });
      try { soundEngine.playCasinoWin('small'); } catch {}
      banner.show({ text: `Correct! ${next.rank}${next.sym} · Pot is now ${formatChips(Math.round(wager * multiplier))} (${multiplier.toFixed(2)}×)`, tone: 'win' });
    } else {
      active = false;
      shakeElement(pedestal);
      try { soundEngine.playCasinoLose(); } catch {}
      casinoService.settleRound({ game: 'high-low', wager, payout: 0 });
      banner.show({ text: `Missed on ${next.rank}${next.sym}! Lost ${formatChips(wager)}.`, tone: 'lose' });
    }
    render();
  }

  function cashOut() {
    if (!active || streak === 0) return;
    active = false;
    const payout = Math.round(wager * multiplier);
    const record = casinoService.settleRound({ game: 'high-low', wager, payout });
    burstSparkles(pedestal, { count: 18 });
    try { soundEngine.playCasinoWin(multiplier >= 5 ? 'jackpot' : multiplier >= 2.5 ? 'big' : 'small'); } catch {}
    banner.show({
      text: `Cashed out a ${streak}-card streak at ${multiplier.toFixed(2)}×! Won ${formatChips(payout)} (+${formatChips(record.net)})`,
      tone: 'win',
      record,
    });
    render();
  }

  hiBtn.addEventListener('click', () => guess('hi'));
  loBtn.addEventListener('click', () => guess('lo'));
  sameBtn.addEventListener('click', () => guess('same'));
  cashBtn.addEventListener('click', cashOut);
  render();

  return () => {
    if (active && streak === 0 && wager > 0) casinoService.refundBet(wager);
    betConsole.destroy();
  };
}
