/**
 * @fileoverview Obsidian Casino — Main VaultOS application shell.
 * Luxury Obsidian Marble, Velvet Felt & 24k Gold desktop lounge + touch-first Phone
 * & iPadOS navigation hosting all 11 games, Vault Exchange wealth desk, WebRTC 1v1
 * duels, Daily Bonus Wheel popup, VIP Cosmetics Shop, P/L analytics, and Leaderboard.
 * Strictly 100% virtual currency (Vault Chips / VC).
 * @module os/apps/casino/index
 */

import casinoService, { formatChips, formatShortChips } from '../../services/CasinoService.js';
import casinoMarketService from '../../services/CasinoMarketService.js';
import soundEngine from '../../core/SoundEngine.js';
import { mountLobby, CASINO_CATALOG } from './views/lobbyAndRewards.js';
import { mountVipStatsHub } from './views/vipStatsLeaderboard.js';
import { openCasinoShareModal } from './views/shareModal.js';
import { openDailyWheelModal } from './views/dailyWheelModal.js';
import { animateCounter, flyChipDelta } from './shared/casinoFx.js';
import { mountBlackjack } from './games/blackjack.js';
import { mountRoulette } from './games/roulette.js';
import { mountSlots } from './games/slots.js';
import { mountCrash } from './games/crash.js';
import { mountMines } from './games/mines.js';
import { mountPlinko } from './games/plinko.js';
import { mountVideoPoker } from './games/videoPoker.js';
import { mountHighLow } from './games/highLow.js';
import { mountDice } from './games/dice.js';
import { mountPrizeWheel } from './games/prizeWheel.js';
import { mountCoinFlip } from './games/coinFlip.js';
import { mountStockMarket } from './games/stockMarket.js';
import { mountDuelArena } from './games/duelArena.js';
import { mountObsidianCrates } from './views/obsidianCrates.js';

const VIEW_TITLES = {
  lobby: 'Lounge Lobby',
  crates: 'Obsidian Crates & Trade-Ups',
  blackjack: 'Blackjack (21)',
  roulette: 'European Roulette',
  slots: 'Obsidian Slots',
  crash: 'Crash Rocket',
  mines: 'Mines Grid',
  plinko: 'Plinko',
  'video-poker': 'Video Poker',
  'high-low': 'High-Low Streak',
  dice: 'Custom Odds Dice',
  wheel: 'Big Spin Prize Wheel',
  'coin-flip': 'Coin Flip',
  market: 'Vault Exchange',
  duel: '1v1 WebRTC Arena',
  vip: 'VIP & Cosmetics Shop',
  stats: 'Stats & Bet Log',
  leaderboard: 'Global Richest',
};

const NAV_GROUPS = [
  {
    label: 'Lounge',
    items: [
      { id: 'lobby', name: 'Lobby & Rewards', glyph: '◈' },
      { id: 'crates', name: 'Obsidian Crates', glyph: '❖' },
      { id: 'market', name: 'Vault Exchange', glyph: '◬' },
      { id: 'duel', name: '1v1 WebRTC Duels', glyph: '⚔' },
    ],
  },
  {
    label: 'Flagship Tables',
    items: CASINO_CATALOG.filter((g) => g.group === 'core').map((g) => ({ id: g.id, name: g.name, glyph: g.glyph })),
  },
  {
    label: 'Quick-Play',
    items: CASINO_CATALOG.filter((g) => g.group === 'quick').map((g) => ({ id: g.id, name: g.name, glyph: g.glyph })),
  },
  {
    label: 'Club',
    items: [
      { id: 'vip', name: 'VIP & Shop', glyph: '♛' },
      { id: 'stats', name: 'Stats & Log', glyph: '▤' },
      { id: 'leaderboard', name: 'Richest', glyph: '★' },
    ],
  },
];

const ObsidianCasinoApp = {
  id: 'obsidian-casino',
  name: 'Obsidian Casino',
  icon: 'obsidian-casino',

  mount(containerEl, context = {}) {
    casinoService.init();
    casinoMarketService.init();

    const opts = context?.launchOptions || {};
    let activeView = opts.view || (opts.duelCode ? 'duel' : 'lobby');
    let pendingDuelCode = opts.duelCode || '';
    let activeCleanup = null;
    let lastShownBalance = casinoService.getSnapshot().balance;
    let cancelBalAnim = null;

    containerEl.replaceChildren();
    const shell = document.createElement('div');
    shell.className = 'oc-shell';

    // Desktop Sidebar Rail
    const sidebar = document.createElement('aside');
    sidebar.className = 'oc-sidebar';
    const brand = document.createElement('div');
    brand.className = 'oc-brand';
    brand.innerHTML = `<span class="oc-brand-mark">◈</span><span class="oc-brand-name oc-serif-title">Obsidian Casino</span>`;
    sidebar.appendChild(brand);

    const navList = document.createElement('nav');
    navList.className = 'oc-nav-list';
    const navBtns = new Map();

    for (const grp of NAV_GROUPS) {
      const gl = document.createElement('div');
      gl.className = 'oc-nav-group-lbl';
      gl.textContent = grp.label;
      navList.appendChild(gl);

      for (const item of grp.items) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'oc-nav-item';
        b.innerHTML = `<span class="oc-nav-glyph">${item.glyph}</span><span class="oc-nav-txt">${item.name}</span>`;
        b.addEventListener('click', () => {
          try { soundEngine.playClick(); } catch {}
          navigate(item.id);
        });
        navBtns.set(item.id, b);
        navList.appendChild(b);
      }
    }

    const playMoneyNote = document.createElement('div');
    playMoneyNote.className = 'oc-play-money-note';
    playMoneyNote.textContent = '100% Virtual Play Money · Vault Chips have no real-world value.';
    sidebar.append(navList, playMoneyNote);

    // Main Content Column
    const mainCol = document.createElement('div');
    mainCol.className = 'oc-main-col';

    // Compact Luxury Top Header Bar
    const topBar = document.createElement('header');
    topBar.className = 'oc-topbar';

    const topLeft = document.createElement('div');
    topLeft.className = 'oc-topbar-left';
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'oc-btn-subtle oc-back-btn';
    backBtn.textContent = '← Lobby';
    backBtn.addEventListener('click', () => {
      try { soundEngine.playClick(); } catch {}
      navigate('lobby');
    });
    const viewTitleEl = document.createElement('h2');
    viewTitleEl.className = 'oc-topbar-title oc-serif-title';
    topLeft.append(backBtn, viewTitleEl);

    const topRight = document.createElement('div');
    topRight.className = 'oc-topbar-right tabular-nums';

    const dailyWheelQuickBtn = document.createElement('button');
    dailyWheelQuickBtn.type = 'button';
    dailyWheelQuickBtn.className = 'oc-topbar-daily';
    dailyWheelQuickBtn.textContent = '✦ Daily Wheel';
    dailyWheelQuickBtn.addEventListener('click', () => {
      try { soundEngine.playClick(); } catch {}
      openDailyWheelModal(shell);
    });

    const vipText = document.createElement('button');
    vipText.type = 'button';
    vipText.className = 'oc-topbar-vip';
    vipText.addEventListener('click', () => navigate('vip'));

    const balanceBox = document.createElement('div');
    balanceBox.className = 'oc-balance-readout';
    const balMain = document.createElement('span');
    balMain.className = 'oc-bal-main';
    balMain.textContent = formatChips(lastShownBalance);
    const balSub = document.createElement('span');
    balSub.className = 'oc-bal-sub';
    balanceBox.append(balMain, balSub);

    topRight.append(dailyWheelQuickBtn, vipText, balanceBox);
    topBar.append(topLeft, topRight);

    // Active Stage Viewport
    const stageHost = document.createElement('main');
    stageHost.className = 'oc-stage-host';

    // Mobile Bottom Tab Bar (Thumb-zone ergonomic navigation)
    const mobileBar = document.createElement('nav');
    mobileBar.className = 'oc-mobile-bar';
    const mobTabs = [
      { id: 'lobby', label: 'Games', glyph: '◈' },
      { id: 'market', label: 'Market', glyph: '◬' },
      { id: 'duel', label: '1v1', glyph: '⚔' },
      { id: 'vip', label: 'VIP', glyph: '♛' },
    ];
    const mobBtns = new Map();
    for (const mt of mobTabs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'oc-mobile-tab';
      b.innerHTML = `<span class="oc-mob-glyph">${mt.glyph}</span><span class="oc-mob-lbl">${mt.label}</span>`;
      b.addEventListener('click', () => {
        try { soundEngine.playClick(); } catch {}
        navigate(mt.id);
      });
      mobBtns.set(mt.id, b);
      mobileBar.appendChild(b);
    }

    mainCol.append(topBar, stageHost, mobileBar);
    shell.append(sidebar, mainCol);
    containerEl.appendChild(shell);

    const onShareWin = (record) => {
      openCasinoShareModal(shell, { mode: 'win', record });
    };
    const onShareDuel = (duel) => {
      openCasinoShareModal(shell, { mode: 'duel', duel });
    };

    function updateHeader() {
      const snap = casinoService.getSnapshot();
      vipText.textContent = `${snap.vip.current.name} VIP`;
      vipText.style.color = snap.vip.current.color;

      dailyWheelQuickBtn.classList.toggle('is-ready', snap.canFreeSpin);
      dailyWheelQuickBtn.title = snap.canFreeSpin
        ? 'Your Free Daily Bonus Wheel spin is ready!'
        : 'View Daily Bonus Wheel countdown or take a practice spin';

      if (snap.balance !== lastShownBalance) {
        const diff = snap.balance - lastShownBalance;
        cancelBalAnim?.();
        cancelBalAnim = animateCounter(balMain, lastShownBalance, snap.balance, {
          duration: 420,
          format: (v) => formatChips(v),
        });
        if (Math.abs(diff) >= 1) {
          flyChipDelta(balanceBox, diff);
        }
        lastShownBalance = snap.balance;
      } else {
        balMain.textContent = formatChips(snap.balance);
      }

      if (snap.portfolioValue > 0) {
        balSub.textContent = `Net ${formatShortChips(snap.netWorth)}`;
        balSub.style.display = '';
      } else {
        balSub.textContent = '';
        balSub.style.display = 'none';
      }
    }

    function navigate(viewId) {
      activeView = viewId;
      if (activeCleanup) {
        try { activeCleanup(); } catch {}
        activeCleanup = null;
      }

      viewTitleEl.textContent = VIEW_TITLES[viewId] || 'Obsidian Casino';
      backBtn.style.display = viewId === 'lobby' ? 'none' : '';

      for (const [id, b] of navBtns.entries()) {
        b.classList.toggle('is-active', id === viewId);
      }

      const mobKey = (viewId === 'market' || viewId === 'duel')
        ? viewId
        : (viewId === 'vip' || viewId === 'stats' || viewId === 'leaderboard')
          ? 'vip'
          : 'lobby';
      for (const [id, b] of mobBtns.entries()) {
        b.classList.toggle('is-active', id === mobKey);
      }

      stageHost.scrollTop = 0;

      if (viewId === 'lobby') {
        activeCleanup = mountLobby(stageHost, { onSelectView: navigate });
      } else if (viewId === 'crates') {
        activeCleanup = mountObsidianCrates(stageHost);
      } else if (viewId === 'blackjack') {
        activeCleanup = mountBlackjack(stageHost, { onShareWin });
      } else if (viewId === 'roulette') {
        activeCleanup = mountRoulette(stageHost, { onShareWin });
      } else if (viewId === 'slots') {
        activeCleanup = mountSlots(stageHost, { onShareWin });
      } else if (viewId === 'crash') {
        activeCleanup = mountCrash(stageHost, { onShareWin });
      } else if (viewId === 'mines') {
        activeCleanup = mountMines(stageHost, { onShareWin });
      } else if (viewId === 'plinko') {
        activeCleanup = mountPlinko(stageHost, { onShareWin });
      } else if (viewId === 'video-poker') {
        activeCleanup = mountVideoPoker(stageHost, { onShareWin });
      } else if (viewId === 'high-low') {
        activeCleanup = mountHighLow(stageHost, { onShareWin });
      } else if (viewId === 'dice') {
        activeCleanup = mountDice(stageHost, { onShareWin });
      } else if (viewId === 'wheel') {
        activeCleanup = mountPrizeWheel(stageHost, { onShareWin });
      } else if (viewId === 'coin-flip') {
        activeCleanup = mountCoinFlip(stageHost, { onShareWin });
      } else if (viewId === 'market') {
        activeCleanup = mountStockMarket(stageHost);
      } else if (viewId === 'duel') {
        const codeToJoin = pendingDuelCode;
        pendingDuelCode = '';
        activeCleanup = mountDuelArena(stageHost, { initialCode: codeToJoin, onShareWin, onShareDuel });
      } else if (viewId === 'vip' || viewId === 'stats' || viewId === 'leaderboard') {
        activeCleanup = mountVipStatsHub(stageHost, { initialTab: viewId, onShareWin });
      }
    }

    const unsubCas = casinoService.subscribe(updateHeader);
    const unsubMkt = casinoMarketService.subscribe(updateHeader);

    // Support launching a duel invite into an already-open Obsidian Casino window
    const onExternalNavigate = (e) => {
      const detail = e.detail || {};
      if (detail.duelCode) {
        pendingDuelCode = detail.duelCode;
        navigate('duel');
      } else if (detail.view) {
        navigate(detail.view);
      }
    };
    window.addEventListener('vault:casino-navigate', onExternalNavigate);

    updateHeader();
    navigate(activeView);

    return () => {
      cancelBalAnim?.();
      window.removeEventListener('vault:casino-navigate', onExternalNavigate);
      unsubCas?.();
      unsubMkt?.();
      if (activeCleanup) {
        try { activeCleanup(); } catch {}
        activeCleanup = null;
      }
    };
  },
};

export default ObsidianCasinoApp;
