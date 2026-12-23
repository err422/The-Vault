/**
 * @fileoverview Obsidian Casino virtual-currency economy, VIP tier engine,
 * daily streak & bailout rewards, VIP Cosmetics Shop, CompactCodec Firebase RTDB sync,
 * Global Richest Leaderboard, VaultOS XP grant pipeline, and Vault Chat share helpers.
 *
 * Strictly 100% virtual currency ("Vault Chips / VC") — zero real-money value.
 * @module os/services/CasinoService
 */

import store from '../core/Store.js';
import soundEngine from '../core/SoundEngine.js';
import notificationManager from '../core/NotificationManager.js';
import {
  encodeCasinoState,
  decodeCasinoState,
  encodeCasinoLeaderboardEntry,
  decodeCasinoLeaderboardEntry,
} from '../core/CompactCodec.js';
import socialService from './SocialService.js';
import chatService, { PUBLIC_ROOM_ID } from './ChatService.js';

export const STARTING_CHIPS = 1000;
export const DAILY_REFILL_TARGET = 500;
export const HOURLY_BAILOUT_AMOUNT = 150;
export const HOURLY_BAILOUT_THRESHOLD = 150;
export const DAILY_REFILL_MS = 24 * 60 * 60 * 1000;
export const HOURLY_BAILOUT_MS = 60 * 60 * 1000;
export const FREE_SPIN_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export const DAILY_STREAK_REWARDS = [250, 400, 600, 900, 1300, 1800, 2500];

export const FREE_SPIN_WEDGES = [
  { label: '200 VC', value: 200, color: '#27293a', weight: 28 },
  { label: '350 VC', value: 350, color: '#1f2937', weight: 24 },
  { label: '500 VC', value: 500, color: '#3b2f13', weight: 18 },
  { label: '750 VC', value: 750, color: '#27293a', weight: 12 },
  { label: '1,200 VC', value: 1200, color: '#4c3810', weight: 9 },
  { label: '2,000 VC', value: 2000, color: '#1e3a34', weight: 5 },
  { label: '3,500 VC', value: 3500, color: '#5b3e0d', weight: 3 },
  { label: '7,500 VC', value: 7500, color: '#b48216', weight: 1 },
];

export const VIP_TIERS = [
  { id: 'bronze',   name: 'Bronze',   minWagered: 0,       maxBet: 500,    color: '#cd7f32', badge: 'I' },
  { id: 'silver',   name: 'Silver',   minWagered: 5000,    maxBet: 2500,   color: '#cbd5e1', badge: 'II' },
  { id: 'gold',     name: 'Gold',     minWagered: 25000,   maxBet: 10000,  color: '#f5c84c', badge: 'III' },
  { id: 'platinum', name: 'Platinum', minWagered: 100000,  maxBet: 40000,  color: '#7dd3fc', badge: 'IV' },
  { id: 'diamond',  name: 'Diamond',  minWagered: 350000,  maxBet: 100000, color: '#a78bfa', badge: 'V' },
  { id: 'obsidian', name: 'Obsidian', minWagered: 1000000, maxBet: 250000, color: '#fbbf24', badge: 'VI' },
];

/**
 * VIP Shop & Milestone Profile Cosmetics (also referenced by progressionAndCosmetics.js).
 * Players can unlock milestone items by reaching VIP ranks OR purchase VIP Shop items with VC.
 */
export const CASINO_SHOP_ITEMS = [
  { id: 'cas-name-gold',     kind: 'nameColor', cosmeticId: 'obsidian-gold',   name: 'Obsidian Gold Name',   price: 3500,   desc: 'Brushed 24k bullion shimmer on your display name.' },
  { id: 'cas-name-crimson',  kind: 'nameColor', cosmeticId: 'royal-crimson',   name: 'Royal Velvet Name',    price: 6500,   desc: 'Deep ruby-gold luxury lounge text finish.' },
  { id: 'cas-name-bullion',  kind: 'nameColor', cosmeticId: 'bullion-shimmer', name: 'Bullion Pulse Name',   price: 18000,  desc: 'Animated metallic gold sweep across your name.' },
  { id: 'cas-title-shark',   kind: 'title',     cosmeticId: 'card-shark',      name: 'Title: Card Shark',    price: 2500,   desc: 'Equip "Card Shark" under your Profile & Chat handle.' },
  { id: 'cas-title-whale',   kind: 'title',     cosmeticId: 'market-whale',    name: 'Title: Market Whale',  price: 12000,  desc: 'Show off Vault Exchange mastery with "Market Whale".' },
  { id: 'cas-title-roller',  kind: 'title',     cosmeticId: 'high-roller',     name: 'Title: High Roller',   price: 25000,  desc: 'Prestige title for Obsidian Casino veterans.' },
  { id: 'cas-tag-vip',       kind: 'tag',       cosmeticId: 'vip',             name: 'Tag: VIP',             price: 2000,   desc: 'Gold-rimmed VIP profile tag.' },
  { id: 'cas-tag-shark',     kind: 'tag',       cosmeticId: 'shark',           name: 'Tag: SHARK',           price: 4500,   desc: 'Emerald-gold SHARK tag for table grinders.' },
  { id: 'cas-tag-whale',     kind: 'tag',       cosmeticId: 'whale',           name: 'Tag: WHALE',           price: 15000,  desc: 'Obsidian WHALE tag for massive bankrolls.' },
  { id: 'cas-tag-bull',      kind: 'tag',       cosmeticId: 'bull',            name: 'Tag: BULL',            price: 6000,   desc: 'Market trader BULL tag.' },
  { id: 'cas-card-vault',    kind: 'cardEffect',cosmeticId: 'gold-vault',      name: 'Card: Gold Vault Rim', price: 9500,   desc: 'Luminous brushed-gold border on your profile card.' },
  { id: 'cas-card-velvet',   kind: 'cardEffect',cosmeticId: 'velvet-aura',     name: 'Card: Velvet Royale',  price: 22000,  desc: 'Obsidian gold & crimson shimmer aura on your card.' },
];

export const CASINO_MILESTONE_COSMETICS = [
  { id: 'ms-silver-tag',    vipId: 'silver',   kind: 'tag',        cosmeticId: 'vip',            label: 'Silver VIP unlocks VIP Tag' },
  { id: 'ms-gold-title',    vipId: 'gold',     kind: 'title',      cosmeticId: 'card-shark',     label: 'Gold VIP unlocks Card Shark Title' },
  { id: 'ms-plat-name',     vipId: 'platinum', kind: 'nameColor',  cosmeticId: 'obsidian-gold',  label: 'Platinum VIP unlocks Obsidian Gold Name' },
  { id: 'ms-diam-card',     vipId: 'diamond',  kind: 'cardEffect', cosmeticId: 'gold-vault',     label: 'Diamond VIP unlocks Gold Vault Card' },
  { id: 'ms-obs-title',     vipId: 'obsidian', kind: 'title',      cosmeticId: 'obsidian-vip',   label: 'Obsidian VIP unlocks Obsidian VIP Title' },
];

export const GAME_LABELS = {
  blackjack: 'Blackjack',
  roulette: 'Roulette',
  slots: 'Obsidian Slots',
  crash: 'Crash',
  mines: 'Mines',
  plinko: 'Plinko',
  'video-poker': 'Video Poker',
  'high-low': 'High-Low',
  dice: 'Dice',
  wheel: 'Prize Wheel',
  'coin-flip': 'Coin Flip',
  market: 'Vault Exchange',
  duel: '1v1 WebRTC Duel',
  daily: 'Daily Bonus',
};

const LOCAL_STORAGE_PREFIX = 'vaultos_obsidian_casino_v1:';
const UNLOCKED_COSMETICS_MIRROR_KEY = 'vaultos_casino_cosmetics_v1';

function getTodayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getYesterdayKey() {
  const d = new Date(Date.now() - 86400000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createDefaultState() {
  return {
    rev: Date.now(),
    balance: STARTING_CHIPS,
    totalWagered: 0,
    totalWon: 0,
    totalProfit: 0,
    biggestWin: 0,
    winStreak: 0,
    bestStreak: 0,
    gamesPlayed: 0,
    winsCount: 0,
    dailyStreak: 0,
    lastDailyDate: '',
    lastFreeSpinAt: 0,
    lastRefillAt: 0,
    lastBailoutAt: 0,
    duelWins: 0,
    portfolio: {},
    ownedShopItems: [],
    unlockedMilestones: [],
    gameBreakdown: {},
    history: [],
    pnlCurve: [0],
  };
}

export function formatChips(n) {
  const val = Math.round(Number(n) || 0);
  return `${val.toLocaleString()} VC`;
}

export function formatShortChips(n) {
  const val = Number(n) || 0;
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${sign}${(abs / 1_000).toFixed(1)}K`;
  return `${sign}${Math.round(abs).toLocaleString()}`;
}

export function getVipTierForWagered(totalWagered = 0) {
  const w = Math.max(0, Number(totalWagered) || 0);
  let current = VIP_TIERS[0];
  let next = VIP_TIERS[1] || null;
  for (let i = 0; i < VIP_TIERS.length; i++) {
    if (w >= VIP_TIERS[i].minWagered) {
      current = VIP_TIERS[i];
      next = VIP_TIERS[i + 1] || null;
    }
  }
  const progressPct = next
    ? Math.min(100, Math.round(((w - current.minWagered) / (next.minWagered - current.minWagered)) * 100))
    : 100;
  return { current, next, progressPct };
}

/**
 * Lightweight synchronous lookup used by progressionAndCosmetics.js so Profile
 * knows which Obsidian Casino cosmetics the player owns or unlocked via VIP rank.
 */
export function getUnlockedCasinoCosmeticIds() {
  try {
    const raw = JSON.parse(localStorage.getItem(UNLOCKED_COSMETICS_MIRROR_KEY) || '[]');
    return new Set(Array.isArray(raw) ? raw : []);
  } catch {
    return new Set();
  }
}

class CasinoService {
  constructor() {
    this._initialized = false;
    this._uid = null;
    this._state = createDefaultState();
    this._listeners = new Set();
    this._syncTimer = null;
    this._lbTimer = null;
    this._xpTimer = null;
    this._pendingXp = 0;
    this._leaderboard = [];
    this._leaderboardLoaded = false;
    this._leaderboardError = '';
    this._portfolioValuator = null;
  }

  init() {
    if (this._initialized) return;
    this._initialized = true;

    const handleSession = (session) => {
      const nextUid = session?.isLoggedIn && session?.uid ? session.uid : null;
      if (nextUid === this._uid && this._state) return;
      this._uid = nextUid;
      this._loadStateForUid(nextUid);
    };

    store.on('user:changed', handleSession);
    const cur = store.getState('session');
    this._uid = cur?.isLoggedIn && cur?.uid ? cur.uid : null;
    this._loadStateForUid(this._uid);
  }

  setPortfolioValuator(fn) {
    this._portfolioValuator = typeof fn === 'function' ? fn : null;
  }

  subscribe(fn) {
    this.init();
    this._listeners.add(fn);
    try { fn(this.getSnapshot()); } catch {}
    return () => this._listeners.delete(fn);
  }

  _notify() {
    this._syncCosmeticsMirror();
    const snap = this.getSnapshot();
    for (const fn of this._listeners) {
      try { fn(snap); } catch {}
    }
    store.emit('casino:changed', snap);
  }

  _storageKey(uid) {
    return `${LOCAL_STORAGE_PREFIX}${uid || '__guest__'}`;
  }

  _readLocal(uid) {
    try {
      const raw = localStorage.getItem(this._storageKey(uid));
      if (!raw) return null;
      return decodeCasinoState(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  _writeLocal(uid, state) {
    try {
      const compact = encodeCasinoState(state);
      localStorage.setItem(this._storageKey(uid), JSON.stringify(compact));
    } catch {}
  }

  _syncCosmeticsMirror() {
    try {
      const unlocked = new Set();
      const vipIdx = VIP_TIERS.findIndex((t) => t.id === this.getVipInfo().current.id);
      for (const ms of CASINO_MILESTONE_COSMETICS) {
        const reqIdx = VIP_TIERS.findIndex((t) => t.id === ms.vipId);
        if (vipIdx >= reqIdx) unlocked.add(`${ms.kind}:${ms.cosmeticId}`);
      }
      for (const shopId of this._state.ownedShopItems || []) {
        const item = CASINO_SHOP_ITEMS.find((i) => i.id === shopId);
        if (item) unlocked.add(`${item.kind}:${item.cosmeticId}`);
      }
      localStorage.setItem(UNLOCKED_COSMETICS_MIRROR_KEY, JSON.stringify([...unlocked]));
    } catch {}
  }

  async _loadStateForUid(uid) {
    const local = this._readLocal(uid);
    this._state = local ? { ...createDefaultState(), ...local } : createDefaultState();
    this._checkMilestones();
    this._notify();

    if (!uid || !window.database) return;

    try {
      // Probe tiny `_rev` timestamp first (matches VaultOS CompactCodec pattern)
      const revSnap = await Promise.race([
        window.database.ref(`users/${uid}/webos/cas/_rev`).once('value'),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 3000)),
      ]);
      const remoteRev = Number(revSnap.val()) || 0;
      if (local && remoteRev > 0 && remoteRev <= (Number(local.rev) || 0)) {
        // Local cache is already up to date (or newer)
        if ((Number(local.rev) || 0) > remoteRev) this._scheduleCloudPush();
        return;
      }

      const fullSnap = await window.database.ref(`users/${uid}/webos/cas`).once('value');
      const raw = fullSnap.val();
      if (raw && typeof raw === 'object') {
        const decoded = decodeCasinoState(raw);
        if (decoded && (Number(decoded.rev) || 0) >= (Number(local?.rev) || 0)) {
          this._state = { ...createDefaultState(), ...decoded };
          this._checkMilestones();
          this._writeLocal(uid, this._state);
          this._notify();
        }
      } else if (local) {
        this._scheduleCloudPush();
      }
    } catch {
      // Offline / school Wi-Fi hiccup -> local cache keeps working smoothly
    }
  }

  _persist() {
    this._state.rev = Date.now();
    this._writeLocal(this._uid, this._state);
    this._scheduleCloudPush();
    this._scheduleLeaderboardPush();
    this._notify();
  }

  _scheduleCloudPush() {
    if (!this._uid || !window.database) return;
    clearTimeout(this._syncTimer);
    this._syncTimer = setTimeout(() => {
      const uid = this._uid;
      if (!uid || !window.database) return;
      const compact = encodeCasinoState(this._state);
      window.database.ref(`users/${uid}/webos/cas`).set(compact).catch(() => {});
    }, 650);
  }

  _scheduleLeaderboardPush() {
    if (!this._uid || !window.database) return;
    clearTimeout(this._lbTimer);
    this._lbTimer = setTimeout(() => this.syncLeaderboardEntry().catch(() => {}), 2000);
  }

  async syncLeaderboardEntry() {
    if (!this._uid || !window.database) return;
    const social = socialService.getSnapshot();
    const prof = social.myProfile || {};
    if (prof.privacy?.showOnLeaderboard === false) return;
    const entry = encodeCasinoLeaderboardEntry({
      uid: this._uid,
      username: prof.username || store.getState('session.username') || 'player',
      displayName: prof.displayName || store.getState('session.displayName') || 'Player',
      avatar: prof.avatar || store.getState('session.avatar') || 'av_cipher',
      avatarFrame: prof.avatarFrame || 'none',
      nameColor: prof.nameColor || 'default',
      netWorth: this.getNetWorth(),
      vipId: this.getVipInfo().current.id,
      biggestWin: this._state.biggestWin,
      updatedAt: Date.now(),
    });
    try {
      await window.database.ref(`casino/lb/${this._uid}`).set(entry);
    } catch {
      // Silently ignore if casino/lb rules aren't deployed yet
    }
  }

  async fetchGlobalLeaderboard(limit = 35) {
    if (!window.database) {
      this._leaderboardError = 'Sign in with cloud sync to view global rankings.';
      return this._leaderboard;
    }
    try {
      const snap = await window.database
        .ref('casino/lb')
        .orderByChild('b')
        .limitToLast(limit)
        .once('value');
      const val = snap.val() || {};
      const rows = Object.values(val)
        .map((r) => decodeCasinoLeaderboardEntry(r))
        .filter((r) => r && r.uid)
        .sort((a, b) => b.netWorth - a.netWorth);
      this._leaderboard = rows;
      this._leaderboardLoaded = true;
      this._leaderboardError = '';
      this._notify();
      return rows;
    } catch {
      this._leaderboardError = 'Publish updated database.rules.json in Firebase Console to enable the Global Richest Leaderboard.';
      this._notify();
      return this._leaderboard;
    }
  }

  getPortfolioValue() {
    if (!this._portfolioValuator) return 0;
    try {
      return Math.max(0, Math.round(Number(this._portfolioValuator(this._state.portfolio || {})) || 0));
    } catch {
      return 0;
    }
  }

  getNetWorth() {
    return Math.max(0, Math.round(this._state.balance + this.getPortfolioValue()));
  }

  getVipInfo() {
    return getVipTierForWagered(this._state.totalWagered);
  }

  getMaxBet() {
    return this.getVipInfo().current.maxBet;
  }

  getSnapshot() {
    const vip = this.getVipInfo();
    const now = Date.now();
    const today = getTodayKey();
    const canClaimDaily = this._state.lastDailyDate !== today;
    const freeSpinRemainingMs = Math.max(0, (this._state.lastFreeSpinAt + FREE_SPIN_COOLDOWN_MS) - now);
    const refillRemainingMs = Math.max(0, (this._state.lastRefillAt + DAILY_REFILL_MS) - now);
    const bailoutRemainingMs = Math.max(0, (this._state.lastBailoutAt + HOURLY_BAILOUT_MS) - now);
    const netWorth = this.getNetWorth();

    return {
      isLoggedIn: Boolean(this._uid),
      uid: this._uid,
      balance: this._state.balance,
      portfolioValue: this.getPortfolioValue(),
      netWorth,
      totalWagered: this._state.totalWagered,
      totalWon: this._state.totalWon,
      totalProfit: this._state.totalProfit,
      biggestWin: this._state.biggestWin,
      winStreak: this._state.winStreak,
      bestStreak: this._state.bestStreak,
      gamesPlayed: this._state.gamesPlayed,
      winsCount: this._state.winsCount,
      duelWins: this._state.duelWins,
      dailyStreak: this._state.dailyStreak,
      canClaimDaily,
      nextDailyReward: DAILY_STREAK_REWARDS[Math.min(DAILY_STREAK_REWARDS.length - 1, this._computeNextStreakDay() - 1)],
      canFreeSpin: freeSpinRemainingMs === 0,
      freeSpinRemainingMs,
      canDailyRefill: refillRemainingMs === 0 && netWorth < DAILY_REFILL_TARGET,
      refillRemainingMs,
      canHourlyBailout: bailoutRemainingMs === 0 && this._state.balance < HOURLY_BAILOUT_THRESHOLD,
      bailoutRemainingMs,
      vip,
      maxBet: vip.current.maxBet,
      portfolio: { ...(this._state.portfolio || {}) },
      ownedShopItems: [...(this._state.ownedShopItems || [])],
      unlockedMilestones: [...(this._state.unlockedMilestones || [])],
      gameBreakdown: { ...(this._state.gameBreakdown || {}) },
      history: [...(this._state.history || [])],
      pnlCurve: [...(this._state.pnlCurve || [0])],
      leaderboard: [...this._leaderboard],
      leaderboardLoaded: this._leaderboardLoaded,
      leaderboardError: this._leaderboardError,
    };
  }

  _computeNextStreakDay() {
    const today = getTodayKey();
    const yest = getYesterdayKey();
    if (this._state.lastDailyDate === today) return Math.max(1, this._state.dailyStreak);
    if (this._state.lastDailyDate === yest) return Math.min(7, (this._state.dailyStreak % 7) + 1);
    return 1;
  }

  _checkMilestones() {
    const vipIdx = VIP_TIERS.findIndex((t) => t.id === this.getVipInfo().current.id);
    const unlocked = new Set(this._state.unlockedMilestones || []);
    let added = false;
    for (const ms of CASINO_MILESTONE_COSMETICS) {
      const reqIdx = VIP_TIERS.findIndex((t) => t.id === ms.vipId);
      if (vipIdx >= reqIdx && !unlocked.has(ms.id)) {
        unlocked.add(ms.id);
        added = true;
        notificationManager.notify({
          title: 'VIP Milestone Unlocked',
          message: `${ms.label}! Equip it anytime in Profile.`,
          type: 'success',
        });
      }
    }
    if (added) this._state.unlockedMilestones = [...unlocked];
  }

  _queueVaultXp(amount) {
    const gain = Math.max(0, Math.floor(Number(amount) || 0));
    if (!gain || !this._uid || !window.database) return;
    this._pendingXp = Math.min(250, this._pendingXp + gain);
    clearTimeout(this._xpTimer);
    this._xpTimer = setTimeout(() => this._flushVaultXp(), 3500);
  }

  async _flushVaultXp() {
    const grant = Math.min(180, Math.floor(this._pendingXp));
    if (!grant || !this._uid || !window.database) return;
    this._pendingXp = 0;
    try {
      const ref = window.database.ref(`profiles/${this._uid}/stats/xp`);
      await ref.transaction((cur) => Math.max(0, Math.floor(Number(cur) || 0)) + grant);
    } catch {
      // Safe no-op if user profile hasn't initialized yet
    }
  }

  /**
   * Escrow chips at the start of a round. Returns true if wager succeeded.
   */
  placeBet(amount) {
    const wager = Math.floor(Number(amount) || 0);
    const maxBet = this.getMaxBet();
    if (wager <= 0) return { ok: false, error: 'Enter a valid chip wager.' };
    if (wager > maxBet) return { ok: false, error: `Your ${this.getVipInfo().current.name} VIP table limit is ${formatChips(maxBet)}.` };
    if (wager > this._state.balance) return { ok: false, error: 'Not enough Vault Chips.' };

    this._state.balance -= wager;
    this._state.totalWagered += wager;
    this._persist();
    return { ok: true, wager };
  }

  /**
   * Refund an escrowed wager (e.g., cancelled duel or void round).
   */
  refundBet(amount) {
    const val = Math.max(0, Math.floor(Number(amount) || 0));
    if (!val) return;
    this._state.balance += val;
    this._state.totalWagered = Math.max(0, this._state.totalWagered - val);
    this._persist();
  }

  /**
   * Settle a completed round where `wager` was already deducted via `placeBet()`.
   * `payout` is total chips returned to the player (e.g., 2x bet on a win, 0 on loss, 1x on push).
   */
  settleRound({ game, wager, payout, isPush = false, duelWon = false } = {}) {
    const w = Math.max(0, Math.round(Number(wager) || 0));
    const p = Math.max(0, Math.round(Number(payout) || 0));
    const net = p - w;
    const mult = w > 0 ? Math.round((p / w) * 100) / 100 : 0;

    this._state.balance += p;
    this._state.gamesPlayed += 1;
    this._state.totalProfit += net;

    if (p > 0) this._state.totalWon += p;
    if (net > 0) {
      this._state.winsCount += 1;
      this._state.winStreak += 1;
      if (this._state.winStreak > this._state.bestStreak) {
        this._state.bestStreak = this._state.winStreak;
      }
      if (p > this._state.biggestWin) this._state.biggestWin = p;
      if (duelWon) this._state.duelWins += 1;
    } else if (!isPush && net < 0) {
      this._state.winStreak = 0;
    }

    const gb = this._state.gameBreakdown || {};
    const prev = gb[game] || { played: 0, net: 0 };
    gb[game] = { played: prev.played + 1, net: prev.net + net };
    this._state.gameBreakdown = gb;

    const record = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      game,
      wager: w,
      payout: p,
      net,
      mult,
      ts: Date.now(),
    };
    this._state.history = [record, ...(this._state.history || [])].slice(0, 50);

    const curve = Array.isArray(this._state.pnlCurve) ? [...this._state.pnlCurve] : [0];
    curve.push(this._state.totalProfit);
    this._state.pnlCurve = curve.slice(-45);

    // Award VaultOS XP (scales modestly with play & wins)
    const xpAward = net > 0 ? Math.min(24, 6 + Math.floor(Math.log10(Math.max(10, p)) * 4)) : 3;
    this._queueVaultXp(xpAward);

    this._checkMilestones();
    this._persist();
    return record;
  }

  /**
   * Apply a Vault Exchange stock buy or sell directly onto balance + portfolio.
   */
  executeStockTrade({ symbol, side, shares, price }) {
    const qty = Math.round(Number(shares) * 100) / 100;
    const px = Number(price) || 0;
    if (!symbol || qty <= 0.001 || px <= 0) {
      return { ok: false, error: 'Invalid trade order.' };
    }

    const pf = { ...(this._state.portfolio || {}) };
    const existing = pf[symbol] || { shares: 0, avgCost: 0 };

    if (side === 'buy') {
      const cost = Math.round(qty * px);
      if (cost <= 0) return { ok: false, error: 'Order too small.' };
      if (cost > this._state.balance) return { ok: false, error: 'Insufficient Vault Chips.' };

      const newShares = Math.round((existing.shares + qty) * 100) / 100;
      const newAvg = newShares > 0
        ? Math.round((((existing.shares * existing.avgCost) + cost) / newShares) * 100) / 100
        : px;

      this._state.balance -= cost;
      this._state.totalWagered += cost;
      pf[symbol] = { shares: newShares, avgCost: newAvg };
      this._state.portfolio = pf;
      this._queueVaultXp(5);
      this._checkMilestones();
      this._persist();
      try { soundEngine.playCasinoTrade(true); } catch {}
      return { ok: true, cost, shares: qty, position: pf[symbol] };
    }

    // Sell
    const sellQty = Math.min(existing.shares, qty);
    if (sellQty <= 0.001) return { ok: false, error: `No ${symbol} shares to sell.` };

    const proceeds = Math.round(sellQty * px);
    const costBasis = Math.round(sellQty * existing.avgCost);
    const realizedNet = proceeds - costBasis;
    const remShares = Math.round((existing.shares - sellQty) * 100) / 100;

    if (remShares <= 0.009) delete pf[symbol];
    else pf[symbol] = { shares: remShares, avgCost: existing.avgCost };

    this._state.portfolio = pf;
    this._state.balance += proceeds;
    this._state.totalProfit += realizedNet;
    if (proceeds > this._state.biggestWin && realizedNet > 0) this._state.biggestWin = realizedNet;

    const gb = this._state.gameBreakdown || {};
    const prev = gb.market || { played: 0, net: 0 };
    gb.market = { played: prev.played + 1, net: prev.net + realizedNet };
    this._state.gameBreakdown = gb;

    this._state.history = [{
      id: `${Date.now()}_mk`,
      game: 'market',
      wager: costBasis,
      payout: proceeds,
      net: realizedNet,
      mult: costBasis > 0 ? Math.round((proceeds / costBasis) * 100) / 100 : 1,
      ts: Date.now(),
    }, ...(this._state.history || [])].slice(0, 50);

    const curve = Array.isArray(this._state.pnlCurve) ? [...this._state.pnlCurve] : [0];
    curve.push(this._state.totalProfit);
    this._state.pnlCurve = curve.slice(-45);

    this._queueVaultXp(realizedNet > 0 ? 10 : 4);
    this._persist();
    try { soundEngine.playCasinoTrade(false); } catch {}
    return { ok: true, proceeds, realizedNet, shares: sellQty };
  }

  claimDailyStreak() {
    const today = getTodayKey();
    if (this._state.lastDailyDate === today) {
      return { ok: false, error: 'Already claimed today’s streak reward.' };
    }
    const day = this._computeNextStreakDay();
    const reward = DAILY_STREAK_REWARDS[Math.min(DAILY_STREAK_REWARDS.length - 1, day - 1)];
    this._state.dailyStreak = day;
    this._state.lastDailyDate = today;
    this._state.balance += reward;
    this._queueVaultXp(15);
    this._persist();
    try { soundEngine.playCasinoWin('big'); } catch {}
    return { ok: true, day, reward };
  }

  claimFreeSpin() {
    const now = Date.now();
    if (now < this._state.lastFreeSpinAt + FREE_SPIN_COOLDOWN_MS) {
      return { ok: false, error: 'Free Daily Spin is on cooldown.' };
    }
    const totalWeight = FREE_SPIN_WEDGES.reduce((s, w) => s + w.weight, 0);
    let r = Math.random() * totalWeight;
    let idx = 0;
    for (let i = 0; i < FREE_SPIN_WEDGES.length; i++) {
      r -= FREE_SPIN_WEDGES[i].weight;
      if (r <= 0) {
        idx = i;
        break;
      }
    }
    const wedge = FREE_SPIN_WEDGES[idx];
    this._state.lastFreeSpinAt = now;
    this._state.balance += wedge.value;
    this._queueVaultXp(12);
    this._persist();
    return { ok: true, index: idx, wedge };
  }

  claimDailyRefill() {
    const now = Date.now();
    if (now < this._state.lastRefillAt + DAILY_REFILL_MS) {
      return { ok: false, error: 'Daily refill already used in the last 24h.' };
    }
    const net = this.getNetWorth();
    if (net >= DAILY_REFILL_TARGET) {
      return { ok: false, error: `Refill is available when your net worth is below ${formatChips(DAILY_REFILL_TARGET)}.` };
    }
    const grant = Math.max(50, DAILY_REFILL_TARGET - net);
    this._state.lastRefillAt = now;
    this._state.balance += grant;
    this._persist();
    try { soundEngine.playCasinoWin('small'); } catch {}
    return { ok: true, grant };
  }

  claimHourlyBailout() {
    const now = Date.now();
    if (now < this._state.lastBailoutAt + HOURLY_BAILOUT_MS) {
      return { ok: false, error: 'Hourly bailout is recharging.' };
    }
    if (this._state.balance >= HOURLY_BAILOUT_THRESHOLD) {
      return { ok: false, error: `Available when chips drop under ${formatChips(HOURLY_BAILOUT_THRESHOLD)}.` };
    }
    this._state.lastBailoutAt = now;
    this._state.balance += HOURLY_BAILOUT_AMOUNT;
    this._persist();
    try { soundEngine.playCasinoChip(2); } catch {}
    return { ok: true, grant: HOURLY_BAILOUT_AMOUNT };
  }

  purchaseShopItem(itemId) {
    const item = CASINO_SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) return { ok: false, error: 'Item not found.' };
    if ((this._state.ownedShopItems || []).includes(item.id)) {
      return { ok: false, error: 'Already owned.' };
    }
    if (this._state.balance < item.price) {
      return { ok: false, error: `Need ${formatChips(item.price)} to unlock.` };
    }
    this._state.balance -= item.price;
    this._state.ownedShopItems = [...(this._state.ownedShopItems || []), item.id];
    this._persist();
    try { soundEngine.playCasinoWin('big'); } catch {}
    return { ok: true, item };
  }

  grantBonusChips(amount, reason = 'Reward') {
    this.init();
    const delta = Math.max(0, Math.round(Number(amount) || 0));
    if (!delta) return { ok: false, balance: this._state.balance };
    this._state.balance += delta;
    this._persist();
    return { ok: true, amount: delta, reason, balance: this._state.balance };
  }

  spendChips(amount, reason = 'Purchase') {
    this.init();
    const cost = Math.max(0, Math.round(Number(amount) || 0));
    if (!cost) return { ok: true, balance: this._state.balance };
    if (this._state.balance < cost) {
      return { ok: false, error: `Need ${formatChips(cost)} for ${reason}.`, balance: this._state.balance };
    }
    this._state.balance -= cost;
    this._persist();
    return { ok: true, cost, balance: this._state.balance };
  }

  async equipCosmeticItem(item) {
    if (!item) return { ok: false, error: 'Missing item.' };
    const snap = socialService.getSnapshot();
    if (!snap.isLoggedIn) {
      return { ok: false, error: 'Sign in to equip Profile cosmetics.' };
    }
    try {
      const patch = {};
      if (item.kind === 'nameColor') patch.nameColor = item.cosmeticId;
      else if (item.kind === 'title') patch.title = item.cosmeticId;
      else if (item.kind === 'cardEffect') patch.cardEffect = item.cosmeticId;
      else if (item.kind === 'tag') {
        const cur = Array.isArray(snap.myProfile?.tags) ? [...snap.myProfile.tags] : [];
        if (!cur.includes(item.cosmeticId)) {
          cur.unshift(item.cosmeticId);
        }
        patch.tags = cur.slice(0, 3);
      }
      await socialService.updateMyProfile(patch);
      notificationManager.notify({
        title: 'Cosmetic Equipped',
        message: `${item.name} is now live on your VaultOS Profile!`,
        type: 'success',
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message || 'Could not update profile.' };
    }
  }

  async shareWinToChat(roomId = PUBLIC_ROOM_ID, record, note = '') {
    if (!record) throw new Error('No win selected.');
    const gameLabel = GAME_LABELS[record.game] || record.game || 'Obsidian Casino';
    const card = {
      kind: 'casino-win',
      game: String(gameLabel).slice(0, 36),
      wager: Math.round(Number(record.wager) || 0),
      payout: Math.round(Number(record.payout ?? (record.wager + record.net)) || 0),
      net: Math.round(Number(record.net) || 0),
      mult: Number(record.mult) || 0,
      vip: this.getVipInfo().current.name,
    };
    const defaultText = note.trim() || `Just hit ${formatChips(card.payout)} (${card.mult}x) on ${gameLabel} in Obsidian Casino!`;
    return chatService.sendMessage(roomId, { text: defaultText, card });
  }

  async shareDuelInviteToChat(roomId = PUBLIC_ROOM_ID, { code, gameLabel, wager }) {
    const card = {
      kind: 'casino-duel',
      code: String(code || '').toUpperCase().slice(0, 12),
      game: String(gameLabel || '1v1 Duel').slice(0, 36),
      wager: Math.max(0, Math.round(Number(wager) || 0)),
    };
    return chatService.sendMessage(roomId, {
      text: `Challenging anyone to a ${formatChips(card.wager)} ${card.game} 1v1 duel!`,
      card,
    });
  }
}

const casinoService = new CasinoService();
export default casinoService;
