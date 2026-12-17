/**
 * @fileoverview Obsidian Casino Lounge Lobby, 7-Day Escalating Streak,
 * Daily Bonus Wheel Popup Trigger, Bankruptcy Safety Net, Vault Exchange & Duel
 * Spotlights, and Bespoke SVG Preview Cards for all 11 casino games.
 * @module os/apps/casino/views/lobbyAndRewards
 */

import casinoService, {
  formatChips,
  DAILY_STREAK_REWARDS,
  HOURLY_BAILOUT_AMOUNT,
  DAILY_REFILL_TARGET,
} from '../../../services/CasinoService.js';
import casinoMarketService from '../../../services/CasinoMarketService.js';
import soundEngine from '../../../core/SoundEngine.js';
import { GAME_PREVIEW_SVGS } from '../shared/luxurySvg.js';
import {
  burstSparkles,
  flyChipDelta,
  shakeElement,
  showCasinoToast,
} from '../shared/casinoFx.js';
import { openDailyWheelModal } from './dailyWheelModal.js';

export const CASINO_CATALOG = [
  { id: 'blackjack',   group: 'core',  name: 'Blackjack (21)',    sub: '3:2 Payout · Split & Double',   glyph: '♠', accent: '#f5c84c' },
  { id: 'roulette',    group: 'core',  name: 'European Roulette', sub: '35:1 Straight · Live Wheel',    glyph: '◎', accent: '#ef4444' },
  { id: 'slots',       group: 'core',  name: 'Obsidian Slots',    sub: '5 Reels · 9 Lines · Free Spins', glyph: '♛', accent: '#fbbf24' },
  { id: 'crash',       group: 'core',  name: 'Crash Rocket',      sub: 'Up to 100× · Auto-Cashout',     glyph: '↗', accent: '#34d399' },
  { id: 'mines',       group: 'core',  name: 'Mines Grid',        sub: '5×5 Vault · Custom Risk',       glyph: '◆', accent: '#38bdf8' },
  { id: 'plinko',      group: 'core',  name: 'Plinko',            sub: 'Physics Pegs · Up to 420×',     glyph: '▾', accent: '#a78bfa' },
  { id: 'video-poker', group: 'quick', name: 'Video Poker',       sub: 'Jacks or Better · 250× Royal',  glyph: '♣', accent: '#e2e8f0' },
  { id: 'high-low',    group: 'quick', name: 'High-Low Streak',   sub: 'Live Odds · Compounding Pot',   glyph: '⇅', accent: '#f59e0b' },
  { id: 'dice',        group: 'quick', name: 'Custom Odds Dice',  sub: '3D Dice · 2–98 Odds Slider',    glyph: '⚅', accent: '#34d399' },
  { id: 'wheel',       group: 'quick', name: 'Big Spin Wheel',    sub: 'Studio LED Wheel · Up to 25×',  glyph: '✦', accent: '#fbbf24' },
  { id: 'coin-flip',   group: 'quick', name: 'Coin Flip',         sub: '3D Physics Toss · Streak Pot',  glyph: '◉', accent: '#eab308' },
];

function fmtCountdown(ms) {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${Math.max(1, m)}m`;
}

function createMiniSparklineSVG(series, up) {
  if (!series || series.length < 2) return '';
  const vals = series.map((p) => p.close);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = Math.max(0.01, max - min);
  const pts = vals.map((v, i) => {
    const x = (i / (vals.length - 1)) * 46;
    const y = 14 - ((v - min) / span) * 12;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  const stroke = up ? '#34d399' : '#f87171';
  return `<svg class="oc-mini-spark" viewBox="0 0 46 16" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export function mountLobby(container, { onSelectView }) {
  container.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'oc-lobby';
  container.appendChild(root);

  function render() {
    const snap = casinoService.getSnapshot();
    const mkt = casinoMarketService.getSnapshot();
    root.replaceChildren();

    // Luxury Lounge Welcome Banner with VIP Progress
    const hero = document.createElement('div');
    hero.className = 'oc-lounge-hero';
    const nextVipText = snap.vip.next
      ? `${snap.vip.progressPct}% to ${snap.vip.next.name} VIP · Limit ${formatChips(snap.maxBet)}`
      : `Max Obsidian VIP · Table Limit ${formatChips(snap.maxBet)}`;
    hero.innerHTML = `
      <div class="oc-lounge-hero-left">
        <div class="oc-lounge-kicker">PRIVATE HIGH-ROLLER SUITE · 100% VIRTUAL CHIPS</div>
        <h1 class="oc-serif-title oc-lounge-title">Obsidian Casino</h1>
        <div class="oc-lounge-vip-row">
          <span class="oc-lounge-vip-rank" style="color:${snap.vip.current.color}">♛ ${snap.vip.current.name} Tier ${snap.vip.current.badge}</span>
          <span class="oc-muted-label tabular-nums">${nextVipText}</span>
        </div>
        <div class="oc-vip-meter"><span style="width:${snap.vip.progressPct}%;background:${snap.vip.current.color}"></span></div>
      </div>
      <div class="oc-lounge-hero-stats tabular-nums">
        <div class="oc-hero-stat"><span>Bankroll</span><strong>${formatChips(snap.balance)}</strong></div>
        <div class="oc-hero-stat"><span>Net Worth</span><strong>${formatChips(snap.netWorth)}</strong></div>
        <div class="oc-hero-stat"><span>Biggest Win</span><strong>${formatChips(snap.biggestWin)}</strong></div>
      </div>
    `;
    root.appendChild(hero);

    // Bankruptcy / Low-Chip Safety Net Banner
    if (snap.canDailyRefill || snap.canHourlyBailout || snap.balance < 150) {
      const safety = document.createElement('div');
      safety.className = 'oc-safety-bar';
      const info = document.createElement('div');
      info.innerHTML = `
        <strong>Low Bankroll Safety Net</strong>
        <span class="oc-muted-label">Virtual chips never run out for good — claim a free refill or hourly bailout.</span>
      `;
      const btns = document.createElement('div');
      btns.className = 'oc-safety-btns';

      const refillBtn = document.createElement('button');
      refillBtn.type = 'button';
      refillBtn.className = 'oc-btn-gold';
      refillBtn.textContent = snap.canDailyRefill
        ? `Free Daily Refill (to ${DAILY_REFILL_TARGET} VC)`
        : snap.refillRemainingMs > 0
          ? `Refill in ${fmtCountdown(snap.refillRemainingMs)}`
          : `Refill (< ${DAILY_REFILL_TARGET} VC)`;
      refillBtn.classList.toggle('is-muted', !snap.canDailyRefill);
      refillBtn.addEventListener('click', () => {
        const res = casinoService.claimDailyRefill();
        if (res.ok) {
          burstSparkles(refillBtn);
          flyChipDelta(refillBtn, res.grant, { tone: 'win' });
          showCasinoToast(root, `Bankroll refilled: +${formatChips(res.grant)}!`, 'win');
        } else {
          shakeElement(refillBtn);
          showCasinoToast(root, res.error || 'Refill not ready yet.', 'gold');
        }
        render();
      });

      const bailBtn = document.createElement('button');
      bailBtn.type = 'button';
      bailBtn.className = 'oc-btn-outline';
      bailBtn.textContent = snap.canHourlyBailout
        ? `Hourly Bailout (+${HOURLY_BAILOUT_AMOUNT} VC)`
        : snap.bailoutRemainingMs > 0
          ? `Bailout in ${fmtCountdown(snap.bailoutRemainingMs)}`
          : `Bailout (< 150 VC)`;
      bailBtn.classList.toggle('is-muted', !snap.canHourlyBailout);
      bailBtn.addEventListener('click', () => {
        const res = casinoService.claimHourlyBailout();
        if (res.ok) {
          burstSparkles(bailBtn);
          flyChipDelta(bailBtn, res.grant, { tone: 'win' });
          showCasinoToast(root, `Hourly bailout claimed: +${formatChips(res.grant)}!`, 'win');
        } else {
          shakeElement(bailBtn);
          showCasinoToast(root, res.error || 'Bailout recharging.', 'gold');
        }
        render();
      });

      btns.append(refillBtn, bailBtn);
      safety.append(info, btns);
      root.appendChild(safety);
    }

    // Daily Login Streak + Free Daily Spin Modal Launcher Row
    const rewardsGrid = document.createElement('div');
    rewardsGrid.className = 'oc-rewards-grid';

    const streakCard = document.createElement('div');
    streakCard.className = 'oc-panel-card';
    const nextDayIdx = snap.canClaimDaily ? Math.min(7, (snap.dailyStreak % 7) + 1) : Math.max(1, snap.dailyStreak);

    const daysHtml = DAILY_STREAK_REWARDS.map((amt, i) => {
      const dayNum = i + 1;
      const done = dayNum < nextDayIdx || (!snap.canClaimDaily && dayNum <= snap.dailyStreak);
      const active = snap.canClaimDaily && dayNum === nextDayIdx;
      return `<div class="oc-streak-day${done ? ' is-done' : ''}${active ? ' is-next' : ''} tabular-nums"><span>D${dayNum}</span><strong>${amt >= 1000 ? `${(amt / 1000).toFixed(1)}K` : amt}</strong></div>`;
    }).join('');

    streakCard.innerHTML = `
      <div class="oc-card-head-row">
        <div>
          <div class="oc-section-heading oc-serif-sub">7-Day Lounge Streak</div>
          <div class="oc-muted-label">Escalating daily Vault Chips · Current streak: ${snap.dailyStreak}d</div>
        </div>
        <button type="button" class="oc-btn-gold${!snap.canClaimDaily ? ' is-claimed' : ''}" data-claim-daily>
          ${snap.canClaimDaily ? `Claim +${formatChips(snap.nextDailyReward)}` : 'Claimed Today ✓'}
        </button>
      </div>
      <div class="oc-streak-strip">${daysHtml}</div>
    `;
    const claimDailyBtn = streakCard.querySelector('[data-claim-daily]');
    claimDailyBtn.addEventListener('click', () => {
      const res = casinoService.claimDailyStreak();
      if (res.ok) {
        burstSparkles(claimDailyBtn);
        flyChipDelta(claimDailyBtn, res.reward, { tone: 'win' });
        showCasinoToast(root, `Day ${res.day} Streak Bonus: +${formatChips(res.reward)}!`, 'win');
        render();
      } else {
        shakeElement(claimDailyBtn);
        showCasinoToast(root, 'Already claimed today! Come back tomorrow to keep your streak.', 'gold');
      }
    });

    const spinCard = document.createElement('div');
    spinCard.className = `oc-panel-card oc-daily-spin-card${snap.canFreeSpin ? ' is-ready' : ''}`;
    spinCard.innerHTML = `
      <div class="oc-daily-wheel-cta-row">
        <div class="oc-daily-wheel-thumb" aria-hidden="true">
          ${GAME_PREVIEW_SVGS.wheel}
        </div>
        <div class="oc-daily-wheel-copy">
          <div class="oc-section-heading oc-serif-sub">Free Daily Bonus Wheel</div>
          <div class="oc-muted-label">Spin the LED Studio Wheel for 200 VC up to 7,500 VC every 24 hours.</div>
          <div class="oc-daily-wheel-btn-row">
            <button type="button" class="${snap.canFreeSpin ? 'oc-btn-gold' : 'oc-btn-outline'}" data-open-wheel>
              ${snap.canFreeSpin ? 'Spin Daily Wheel ✦' : `Next Free Spin: ${fmtCountdown(snap.freeSpinRemainingMs)}`}
            </button>
          </div>
        </div>
      </div>
    `;
    spinCard.querySelector('[data-open-wheel]').addEventListener('click', () => {
      try { soundEngine.playClick(); } catch {}
      openDailyWheelModal(root, { onClaimed: () => render() });
    });

    rewardsGrid.append(streakCard, spinCard);
    root.appendChild(rewardsGrid);

    // Featured Spotlight: Vault Exchange + WebRTC 1v1 Duels
    const spotlightRow = document.createElement('div');
    spotlightRow.className = 'oc-spotlight-grid';

    const topMovers = [...mkt.quotes].sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct)).slice(0, 3);
    const mktCard = document.createElement('button');
    mktCard.type = 'button';
    mktCard.className = 'oc-spotlight-card';
    mktCard.innerHTML = `
      <div class="oc-spotlight-top">
        <span class="oc-spotlight-title oc-serif-sub">Vault Exchange · Live Wealth Desk</span>
        <span class="oc-gold-text">Open Desk →</span>
      </div>
      <div class="oc-muted-label">Autonomous market waves + live Firebase player order impact, sparklines &amp; portfolio donut.</div>
      <div class="oc-spotlight-tickers tabular-nums">
        ${topMovers.map((q) => {
          const spark = createMiniSparklineSVG(casinoMarketService.getSeries(q.symbol, 16, 1), q.changePct >= 0);
          return `<span class="oc-spot-chip"><strong>${q.symbol}</strong> ${spark} <span>${q.price.toFixed(1)}</span> <em class="${q.changePct >= 0 ? 'is-up' : 'is-down'}">${q.changePct >= 0 ? '+' : ''}${q.changePct.toFixed(1)}%</em></span>`;
        }).join('')}
      </div>
    `;
    mktCard.addEventListener('click', () => { try { soundEngine.playClick(); } catch {} onSelectView('market'); });

    const duelCard = document.createElement('button');
    duelCard.type = 'button';
    duelCard.className = 'oc-spotlight-card';
    duelCard.innerHTML = `
      <div class="oc-spotlight-top">
        <span class="oc-spotlight-title oc-serif-sub">1v1 WebRTC Friend Duels</span>
        <span class="oc-gold-text">Enter Arena →</span>
      </div>
      <div class="oc-muted-label">Direct P2P matches with SHA-256 commit-reveal fairness and Vault Chat challenge invites.</div>
      <div class="oc-spotlight-tickers">
        <span>Dice High-Roll · Coin Flip · High Card · Blackjack · ${snap.duelWins} Wins</span>
      </div>
    `;
    duelCard.addEventListener('click', () => { try { soundEngine.playClick(); } catch {} onSelectView('duel'); });

    spotlightRow.append(mktCard, duelCard);
    root.appendChild(spotlightRow);

    // Flagship Tables (6) & Quick-Play Lounge (5) with bespoke SVG scene previews
    root.appendChild(renderSection('Flagship Tables', CASINO_CATALOG.filter((g) => g.group === 'core'), onSelectView));
    root.appendChild(renderSection('Quick-Play Lounge', CASINO_CATALOG.filter((g) => g.group === 'quick'), onSelectView));
  }

  const unsubCas = casinoService.subscribe(render);
  const unsubMkt = casinoMarketService.subscribe(render);

  return () => {
    unsubCas?.();
    unsubMkt?.();
  };
}

function renderSection(heading, items, onSelectView) {
  const sec = document.createElement('section');
  sec.className = 'oc-lobby-sec';
  const h = document.createElement('h3');
  h.className = 'oc-section-heading oc-serif-sub';
  h.textContent = heading;
  const grid = document.createElement('div');
  grid.className = 'oc-game-grid';

  for (const g of items) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'oc-game-card';
    const preview = GAME_PREVIEW_SVGS[g.id] || `<div class="oc-game-card-glyph" style="color:${g.accent}">${g.glyph}</div>`;
    card.innerHTML = `
      <div class="oc-game-card-art">${preview}</div>
      <div class="oc-game-card-meta">
        <strong>${g.name}</strong>
        <span>${g.sub}</span>
      </div>
    `;
    card.addEventListener('click', () => {
      try { soundEngine.playClick(); } catch {}
      onSelectView(g.id);
    });
    grid.appendChild(card);
  }

  sec.append(h, grid);
  return sec;
}
