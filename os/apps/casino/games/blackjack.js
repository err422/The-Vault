/**
 * @fileoverview Blackjack (21) — Curved emerald velvet felt casino table with
 * printed 3:2 gold arc markings, recessed brass bet ring with animated tossed
 * clay chip stacks, bespoke SVG linen cards with 3D flip reveal & fanned arc tilt,
 * Hit/Stand/Double/Split/Insurance, and Turbo mode.
 * @module os/apps/casino/games/blackjack
 */

import casinoService, { formatChips } from '../../../services/CasinoService.js';
import soundEngine from '../../../core/SoundEngine.js';
import {
  createShuffledDeck,
  renderPlayingCard,
  createBetConsole,
  createResultBanner,
} from '../shared/betControls.js';
import {
  createClayChipSVG,
  pickChipDenomForAmount,
  renderMiniChipStackHTML,
} from '../shared/luxurySvg.js';
import { burstSparkles, tossChipToTarget } from '../shared/casinoFx.js';

function handValue(cards) {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 'A') {
      aces += 1;
      total += 11;
    } else if (['K', 'Q', 'J'].includes(c.rank)) {
      total += 10;
    } else {
      total += Number(c.rank);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return { total, soft: aces > 0 };
}

function cardNumericValue(card) {
  if (!card) return 0;
  if (card.rank === 'A') return 11;
  if (['K', 'Q', 'J'].includes(card.rank)) return 10;
  return Number(card.rank);
}

export function mountBlackjack(container, { onShareWin }) {
  let shoe = createShuffledDeck(6);
  let phase = 'idle'; // idle | player | dealer | done
  let dealerCards = [];
  let hands = []; // [{ cards, wager, doubled, stood, busted, blackjack, outcome }]
  let activeIdx = 0;
  let insuranceBet = 0;
  let insuranceOffered = false;
  let justRevealedHole = false;
  let lastDealtKey = '';
  let destroyed = false;
  const timers = new Set();

  const wait = (ms) => new Promise((res) => {
    const id = setTimeout(() => { timers.delete(id); res(); }, ms);
    timers.add(id);
  });

  const draw = () => {
    if (shoe.length < 36) shoe = createShuffledDeck(6);
    try { soundEngine.playCasinoCard(); } catch {}
    return shoe.pop();
  };

  container.innerHTML = '';
  const layout = document.createElement('div');
  layout.className = 'oc-game-split';

  const stage = document.createElement('div');
  stage.className = 'oc-table-felt oc-bj-felt-arc';

  // Dealer Zone
  const dealerZone = document.createElement('div');
  dealerZone.className = 'oc-bj-zone';
  const dealerHead = document.createElement('div');
  dealerHead.className = 'oc-bj-zone-head';
  const dealerTitle = document.createElement('span');
  dealerTitle.className = 'oc-bj-label';
  dealerTitle.textContent = 'DEALER SHOE';
  const dealerScore = document.createElement('span');
  dealerScore.className = 'oc-score-readout tabular-nums';
  dealerHead.append(dealerTitle, dealerScore);
  const dealerRow = document.createElement('div');
  dealerRow.className = 'oc-card-row oc-card-fan-row';
  dealerZone.append(dealerHead, dealerRow);

  // Curved Casino Felt Arc SVG Inscription + Recessed Brass Bet Ring
  const feltCenter = document.createElement('div');
  feltCenter.className = 'oc-bj-arc-center';
  feltCenter.innerHTML = `
    <svg class="oc-bj-arc-svg" viewBox="0 0 560 92" aria-hidden="true">
      <defs>
        <path id="ocBjArcTop" d="M 38,16 Q 280,88 522,16" />
        <path id="ocBjArcBot" d="M 96,36 Q 280,96 464,36" />
      </defs>
      <path d="M 24,10 Q 280,88 536,10" fill="none" stroke="rgba(245,200,76,0.28)" stroke-width="1.3"/>
      <path d="M 54,28 Q 280,100 506,28" fill="none" stroke="rgba(245,200,76,0.16)" stroke-width="1"/>
      <text fill="rgba(245,200,76,0.68)" font-family="'Playfair Display', Georgia, serif" font-size="13.5" font-weight="700" letter-spacing="3.5">
        <textPath href="#ocBjArcTop" startOffset="50%" text-anchor="middle">BLACKJACK PAYS 3 TO 2 · DEALER STANDS ON ALL 17</textPath>
      </text>
      <text fill="rgba(245,200,76,0.42)" font-family="'DM Sans', system-ui, sans-serif" font-size="9.5" font-weight="700" letter-spacing="2.8">
        <textPath href="#ocBjArcBot" startOffset="50%" text-anchor="middle">INSURANCE PAYS 2 TO 1</textPath>
      </text>
    </svg>
    <div class="oc-bj-bet-ring" data-bet-ring>
      <div class="oc-bj-bet-ring-inner" data-bet-stack></div>
      <span class="oc-bj-bet-ring-lbl tabular-nums" data-bet-lbl>BET</span>
    </div>
  `;
  const betRingEl = feltCenter.querySelector('[data-bet-ring]');
  const betStackEl = feltCenter.querySelector('[data-bet-stack]');
  const betRingLbl = feltCenter.querySelector('[data-bet-lbl]');

  const playerZone = document.createElement('div');
  playerZone.className = 'oc-bj-hands';

  const actionBar = document.createElement('div');
  actionBar.className = 'oc-bj-actions';

  const banner = createResultBanner(onShareWin);

  stage.append(dealerZone, feltCenter, playerZone, actionBar, banner.el);

  const side = document.createElement('div');
  side.className = 'oc-game-side';

  const betConsole = createBetConsole({
    initialBet: 50,
    allowAuto: false,
    actionLabel: 'Deal Hand',
    getLocked: () => phase === 'player' || phase === 'dealer',
    onAction: (wager) => startRound(wager),
    onChange: () => syncBetRing(),
  });

  const rulesCard = document.createElement('div');
  rulesCard.className = 'oc-side-note';
  rulesCard.innerHTML = `
    <div class="oc-side-note-title">High-Roller Table Rules</div>
    <p>6-deck shoe · Blackjack pays 3:2 · Double on any first two cards · Split matching values once · Optional 2:1 Insurance vs Dealer Ace.</p>
  `;

  side.append(betConsole.el, rulesCard);
  layout.append(stage, side);
  container.appendChild(layout);

  function syncBetRing() {
    const activeTotal = hands.reduce((s, h) => s + h.wager, 0) + insuranceBet;
    const displayAmt = (phase === 'player' || phase === 'dealer') ? activeTotal : betConsole.getBet();
    betRingEl.classList.toggle('has-bet', displayAmt > 0);
    betRingEl.classList.toggle('is-live', phase === 'player' || phase === 'dealer');
    betStackEl.innerHTML = displayAmt > 0 ? renderMiniChipStackHTML(displayAmt) : '';
    betRingLbl.textContent = displayAmt > 0 ? formatChips(displayAmt) : 'PLACE BET';
  }

  function animateChipToss(amount) {
    const denom = pickChipDenomForAmount(amount);
    tossChipToTarget(betConsole.getChipTrayEl(), betRingEl, createClayChipSVG(denom));
  }

  function renderTable() {
    if (destroyed) return;
    syncBetRing();

    dealerRow.replaceChildren();
    const hideHole = phase === 'player';
    dealerCards.forEach((c, idx) => {
      const cardKey = `d:${idx}`;
      const isNew = lastDealtKey === cardKey;
      const isHoleReveal = justRevealedHole && idx === 1 && !hideHole;
      dealerRow.appendChild(renderPlayingCard(c, {
        hidden: hideHole && idx === 1,
        dealIn: isNew,
        flipReveal: isHoleReveal,
        fanIndex: idx,
        fanTotal: dealerCards.length,
      }));
    });
    if (!dealerCards.length) {
      dealerScore.textContent = '—';
    } else if (hideHole) {
      dealerScore.textContent = String(handValue([dealerCards[0]]).total);
    } else {
      const dv = handValue(dealerCards);
      dealerScore.textContent = dv.total > 21 ? `${dv.total} Bust` : String(dv.total);
    }

    playerZone.replaceChildren();
    if (!hands.length) {
      const empty = document.createElement('div');
      empty.className = 'oc-empty-hint';
      empty.textContent = 'Tap clay chips to stack your bet ring, then Deal Hand.';
      playerZone.appendChild(empty);
    } else {
      hands.forEach((h, i) => {
        const hv = handValue(h.cards);
        const box = document.createElement('div');
        box.className = `oc-bj-hand${phase === 'player' && i === activeIdx ? ' is-active' : ''}${h.outcome ? ` is-${h.outcome}` : ''}`;
        const hd = document.createElement('div');
        hd.className = 'oc-bj-zone-head';
        const lbl = document.createElement('span');
        lbl.className = 'oc-bj-label';
        lbl.textContent = hands.length > 1 ? `HAND ${i + 1} · ${formatChips(h.wager)}` : `YOUR HAND · ${formatChips(h.wager)}`;
        const sc = document.createElement('span');
        sc.className = 'oc-score-readout tabular-nums';
        sc.textContent = h.blackjack
          ? '21 Blackjack'
          : hv.total > 21
            ? `${hv.total} Bust`
            : hv.soft && hv.total < 21
              ? `${hv.total - 10}/${hv.total}`
              : String(hv.total);
        hd.append(lbl, sc);

        const row = document.createElement('div');
        row.className = 'oc-card-row oc-card-fan-row';
        h.cards.forEach((c, ci) => {
          const isNew = lastDealtKey === `p:${i}:${ci}`;
          row.appendChild(renderPlayingCard(c, {
            dealIn: isNew,
            fanIndex: ci,
            fanTotal: h.cards.length,
          }));
        });
        box.append(hd, row);
        playerZone.appendChild(box);
      });
    }

    // Action buttons
    actionBar.replaceChildren();
    if (phase === 'player' && hands[activeIdx]) {
      const h = hands[activeIdx];
      const snap = casinoService.getSnapshot();
      const canDouble = h.cards.length === 2 && snap.balance >= h.wager && (h.wager * 2) <= snap.maxBet;
      const canSplit = hands.length === 1 && h.cards.length === 2 && cardNumericValue(h.cards[0]) === cardNumericValue(h.cards[1]) && snap.balance >= h.wager;

      const mkBtn = (text, cls, fn, disabled = false) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = cls;
        b.textContent = text;
        b.disabled = disabled;
        b.addEventListener('click', fn);
        return b;
      };

      actionBar.append(
        mkBtn('Hit', 'oc-btn-gold', () => onHit()),
        mkBtn('Stand', 'oc-btn-outline', () => onStand()),
        mkBtn('Double', 'oc-btn-subtle', () => onDouble(), !canDouble),
        mkBtn('Split', 'oc-btn-subtle', () => onSplit(), !canSplit)
      );

      if (insuranceOffered && insuranceBet === 0 && h.cards.length === 2 && hands.length === 1) {
        const insCost = Math.floor(h.wager / 2);
        if (insCost > 0 && snap.balance >= insCost) {
          actionBar.appendChild(
            mkBtn(`Insurance (${formatChips(insCost)})`, 'oc-btn-subtle', () => onTakeInsurance(insCost))
          );
        }
      }
    }

    lastDealtKey = '';
    justRevealedHole = false;
    betConsole.syncUI();
  }

  async function startRound(wager) {
    const res = casinoService.placeBet(wager);
    if (!res.ok) {
      banner.show({ text: res.error, tone: 'lose' });
      return;
    }

    banner.clear();
    phase = 'player';
    dealerCards = [];
    insuranceBet = 0;
    insuranceOffered = false;
    activeIdx = 0;
    hands = [{ cards: [], wager: res.wager, doubled: false, stood: false, busted: false, blackjack: false, outcome: '' }];
    animateChipToss(res.wager);

    const delay = betConsole.isTurbo() ? 110 : 340;
    hands[0].cards.push(draw()); lastDealtKey = 'p:0:0'; renderTable(); await wait(delay);
    dealerCards.push(draw()); lastDealtKey = 'd:0'; renderTable(); await wait(delay);
    hands[0].cards.push(draw()); lastDealtKey = 'p:0:1'; renderTable(); await wait(delay);
    dealerCards.push(draw()); lastDealtKey = 'd:1'; renderTable();
    if (destroyed) return;

    const pv = handValue(hands[0].cards).total;
    const dv = handValue(dealerCards).total;
    if (dealerCards[0].rank === 'A' && pv !== 21) {
      insuranceOffered = true;
    }

    if (pv === 21) {
      hands[0].blackjack = true;
      await finishDealerTurn();
      return;
    }
    if (dv === 21 && !insuranceOffered) {
      await finishDealerTurn();
      return;
    }

    renderTable();
  }

  function onTakeInsurance(cost) {
    const res = casinoService.placeBet(cost);
    if (!res.ok) return;
    insuranceBet = res.wager;
    insuranceOffered = false;
    animateChipToss(cost);
    try { soundEngine.playCasinoChip(3); } catch {}
    if (handValue(dealerCards).total === 21) {
      finishDealerTurn();
      return;
    }
    banner.show({ text: `Insurance placed (${formatChips(insuranceBet)}). Dealer does not have Blackjack.`, tone: 'neutral' });
    renderTable();
  }

  async function onHit() {
    if (phase !== 'player') return;
    insuranceOffered = false;
    const h = hands[activeIdx];
    h.cards.push(draw());
    lastDealtKey = `p:${activeIdx}:${h.cards.length - 1}`;
    const v = handValue(h.cards).total;
    if (v > 21) {
      h.busted = true;
      try { soundEngine.playCasinoLose(); } catch {}
      advanceHandOrDealer();
    } else if (v === 21) {
      h.stood = true;
      advanceHandOrDealer();
    } else {
      renderTable();
    }
  }

  function onStand() {
    if (phase !== 'player') return;
    insuranceOffered = false;
    hands[activeIdx].stood = true;
    advanceHandOrDealer();
  }

  function onDouble() {
    if (phase !== 'player') return;
    insuranceOffered = false;
    const h = hands[activeIdx];
    const res = casinoService.placeBet(h.wager);
    if (!res.ok) return;
    h.wager += res.wager;
    h.doubled = true;
    animateChipToss(res.wager);
    h.cards.push(draw());
    lastDealtKey = `p:${activeIdx}:${h.cards.length - 1}`;
    if (handValue(h.cards).total > 21) h.busted = true;
    h.stood = true;
    advanceHandOrDealer();
  }

  async function onSplit() {
    if (phase !== 'player' || hands.length !== 1) return;
    insuranceOffered = false;
    const h = hands[0];
    const res = casinoService.placeBet(h.wager);
    if (!res.ok) return;
    animateChipToss(res.wager);
    const secondCard = h.cards.pop();
    const h2 = { cards: [secondCard], wager: res.wager, doubled: false, stood: false, busted: false, blackjack: false, outcome: '' };
    hands.push(h2);
    const delay = betConsole.isTurbo() ? 110 : 310;
    h.cards.push(draw()); lastDealtKey = 'p:0:1'; renderTable(); await wait(delay);
    h2.cards.push(draw()); lastDealtKey = 'p:1:1'; renderTable();
  }

  function advanceHandOrDealer() {
    if (activeIdx + 1 < hands.length) {
      activeIdx += 1;
      renderTable();
    } else {
      finishDealerTurn();
    }
  }

  async function finishDealerTurn() {
    phase = 'dealer';
    justRevealedHole = true;
    renderTable();

    const anyAlive = hands.some((h) => !h.busted);
    const delay = betConsole.isTurbo() ? 150 : 540;

    if (anyAlive) {
      await wait(betConsole.isTurbo() ? 120 : 420);
      while (handValue(dealerCards).total < 17) {
        if (destroyed) return;
        dealerCards.push(draw());
        lastDealtKey = `d:${dealerCards.length - 1}`;
        renderTable();
        await wait(delay);
      }
    }

    const dv = handValue(dealerCards).total;
    const dealerBJ = dealerCards.length === 2 && dv === 21;
    let totalWager = insuranceBet;
    let totalPayout = 0;

    if (insuranceBet > 0 && dealerBJ) {
      totalPayout += insuranceBet * 3;
    }

    let pushes = 0;
    for (const h of hands) {
      totalWager += h.wager;
      const pv = handValue(h.cards).total;
      if (h.busted) {
        h.outcome = 'lose';
      } else if (h.blackjack && !dealerBJ) {
        h.outcome = 'win';
        totalPayout += Math.round(h.wager * 2.5);
      } else if (dealerBJ && !h.blackjack) {
        h.outcome = 'lose';
      } else if (dv > 21 || pv > dv) {
        h.outcome = 'win';
        totalPayout += h.wager * 2;
      } else if (pv === dv) {
        h.outcome = 'push';
        totalPayout += h.wager;
        pushes += 1;
      } else {
        h.outcome = 'lose';
      }
    }

    const net = totalPayout - totalWager;
    const record = casinoService.settleRound({
      game: 'blackjack',
      wager: totalWager,
      payout: totalPayout,
      isPush: net === 0 && pushes > 0,
    });

    phase = 'done';
    renderTable();

    if (net > 0) {
      burstSparkles(betRingEl, { count: hands.some((h) => h.blackjack) ? 18 : 12 });
      try { soundEngine.playCasinoWin(hands.some((h) => h.blackjack) ? 'big' : 'small'); } catch {}
      banner.show({
        text: `${hands.some((h) => h.blackjack) ? 'Blackjack! ' : 'You Win! '}+${formatChips(net)} (Paid ${formatChips(totalPayout)})`,
        tone: 'win',
        record,
      });
    } else if (net === 0) {
      banner.show({ text: `Push — ${formatChips(totalPayout)} returned.`, tone: 'neutral' });
    } else {
      try { soundEngine.playCasinoLose(); } catch {}
      banner.show({ text: `Dealer wins (${dv > 21 ? 'Bust' : dv}). -${formatChips(Math.abs(net))}`, tone: 'lose' });
    }
  }

  renderTable();

  return () => {
    destroyed = true;
    for (const id of timers) clearTimeout(id);
    timers.clear();
    betConsole.destroy();
  };
}
