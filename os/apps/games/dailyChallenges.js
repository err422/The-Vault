/**
 * @fileoverview Deterministic Activity Hub Daily Challenges engine.
 * Generates 3 daily quests per local calendar day, tracks consecutive-day streak
 * multipliers (1.0x -> 2.5x), and grants Vault Chips + free Obsidian Crate Keys.
 * @module os/apps/games/dailyChallenges
 */

import casinoService from '../../services/CasinoService.js';
import vaultLockerService from '../../core/cosmeticsCatalog.js';
import soundEngine from '../../core/SoundEngine.js';

export const DAILY_CHALLENGES_STORAGE_KEY = 'vaultos_daily_challenges_v1';

export function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(date = new Date()) {
  const prev = new Date(date.getTime());
  prev.setDate(prev.getDate() - 1);
  return getLocalDateKey(prev);
}

/**
 * Deterministic 32-bit FNV-1a hash for daily seeding.
 */
export function hashDaySeed(dateKey) {
  let h = 2166136261;
  const s = String(dateKey || '2026-01-01');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Streak multiplier scales from 1.0x up to 2.5x (+0.25x per streak day).
 */
export function getStreakMultiplier(streak = 0) {
  const safe = Math.max(0, Math.floor(Number(streak) || 0));
  return Math.min(2.5, 1 + Math.max(0, safe - 1) * 0.25);
}

export function pickFeaturedGame(catalog, dateKey = getLocalDateKey()) {
  if (!Array.isArray(catalog) || catalog.length === 0) return null;
  const seed = hashDaySeed(dateKey);
  return catalog[seed % catalog.length] || catalog[0];
}

function defaultStorage() {
  return {
    getItem(k) {
      try {
        return typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null;
      } catch {
        return null;
      }
    },
    setItem(k, v) {
      try {
        if (typeof localStorage !== 'undefined') localStorage.setItem(k, v);
      } catch {}
    },
  };
}

function buildDayState(dateKey, prevState = null, yesterdayKey = '') {
  const prevStreak = Number(prevState?.streak) || 0;
  const prevCompleted = Boolean(prevState?.dayCompleted);
  const prevDate = String(prevState?.dateKey || '');

  let nextStreak = 0;
  if (prevDate === dateKey) {
    nextStreak = prevStreak;
  } else if (prevDate === yesterdayKey && prevCompleted) {
    nextStreak = prevStreak;
  } else {
    nextStreak = 0;
  }

  return {
    dateKey,
    streak: nextStreak,
    dayCompleted: false,
    featuredKey: '',
    featuredTitle: '',
    featuredPlayed: false,
    uniqueGamesPlayed: [],
    playSeconds: 0,
    claimed: {
      featured: false,
      explorer: false,
      session: false,
    },
    collapsed: Boolean(prevState?.collapsed),
  };
}

export function createDailyChallengeEngine({
  storage = defaultStorage(),
  getDate = () => new Date(),
  grantChips = (amt, reason) => casinoService.grantBonusChips(amt, reason),
  grantKeys = (count) => vaultLockerService.grantKeys(count),
  onClaimSound = () => {
    try { soundEngine.playCasinoWin('small'); } catch {}
  },
} = {}) {
  const listeners = new Set();
  let state = null;

  function loadOrRollover() {
    const now = getDate();
    const today = getLocalDateKey(now);
    const yesterday = getYesterdayDateKey(now);

    if (state && state.dateKey === today) return state;

    let parsed = null;
    try {
      const raw = storage.getItem(DAILY_CHALLENGES_STORAGE_KEY);
      if (raw) parsed = JSON.parse(raw);
    } catch {}

    if (parsed && parsed.dateKey === today) {
      state = {
        ...buildDayState(today, parsed, yesterday),
        ...parsed,
        uniqueGamesPlayed: Array.isArray(parsed.uniqueGamesPlayed) ? parsed.uniqueGamesPlayed : [],
        claimed: {
          featured: Boolean(parsed.claimed?.featured),
          explorer: Boolean(parsed.claimed?.explorer),
          session: Boolean(parsed.claimed?.session),
        },
      };
    } else {
      state = buildDayState(today, parsed, yesterday);
      persist();
    }
    return state;
  }

  function persist() {
    if (!state) return;
    storage.setItem(DAILY_CHALLENGES_STORAGE_KEY, JSON.stringify(state));
  }

  function emit() {
    const snap = getSnapshot();
    for (const fn of listeners) {
      try { fn(snap); } catch {}
    }
  }

  function getChallenges(st) {
    const displayStreak = st.dayCompleted ? st.streak : st.streak + 1;
    const mult = getStreakMultiplier(displayStreak);
    const featuredLabel = st.featuredTitle
      ? `Play "${st.featuredTitle}"`
      : 'Launch Today\'s Featured Pick';

    return [
      {
        id: 'featured',
        title: 'Featured Spotlight',
        desc: featuredLabel,
        progress: st.featuredPlayed ? 1 : 0,
        target: 1,
        unit: 'launch',
        done: st.featuredPlayed,
        claimed: Boolean(st.claimed.featured),
        baseChips: 150,
        chips: Math.round(150 * mult),
        keys: 1,
        featuredKey: st.featuredKey,
      },
      {
        id: 'explorer',
        title: 'Arcade Explorer',
        desc: 'Open 2 different games today',
        progress: Math.min(2, st.uniqueGamesPlayed.length),
        target: 2,
        unit: 'games',
        done: st.uniqueGamesPlayed.length >= 2,
        claimed: Boolean(st.claimed.explorer),
        baseChips: 250,
        chips: Math.round(250 * mult),
        keys: 0,
      },
      {
        id: 'session',
        title: 'Focus Session',
        desc: 'Play for 2 minutes in Activity Hub',
        progress: Math.min(120, Math.floor(st.playSeconds)),
        target: 120,
        unit: 'sec',
        done: st.playSeconds >= 120,
        claimed: Boolean(st.claimed.session),
        baseChips: 350,
        chips: Math.round(350 * mult),
        keys: 1,
      },
    ];
  }

  function getSnapshot() {
    const st = loadOrRollover();
    const challenges = getChallenges(st);
    const activeStreak = st.dayCompleted ? st.streak : st.streak;
    const nextMultiplier = getStreakMultiplier(st.dayCompleted ? st.streak : st.streak + 1);
    const claimableCount = challenges.filter((c) => c.done && !c.claimed).length;
    const completedCount = challenges.filter((c) => c.claimed).length;

    return {
      dateKey: st.dateKey,
      streak: activeStreak,
      multiplier: nextMultiplier,
      dayCompleted: st.dayCompleted,
      collapsed: st.collapsed,
      featuredKey: st.featuredKey,
      featuredTitle: st.featuredTitle,
      challenges,
      claimableCount,
      completedCount,
    };
  }

  function bindCatalog(catalog) {
    const st = loadOrRollover();
    const pick = pickFeaturedGame(catalog, st.dateKey);
    if (!pick) return;
    if (st.featuredKey !== pick.key || st.featuredTitle !== pick.title) {
      st.featuredKey = pick.key;
      st.featuredTitle = pick.title;
      if (st.uniqueGamesPlayed.includes(pick.key)) {
        st.featuredPlayed = true;
      }
      persist();
      emit();
    }
  }

  function recordGameLaunch(gameKey) {
    if (!gameKey) return;
    const st = loadOrRollover();
    let changed = false;

    if (!st.uniqueGamesPlayed.includes(gameKey)) {
      st.uniqueGamesPlayed.push(gameKey);
      changed = true;
    }

    if (!st.featuredPlayed && (!st.featuredKey || st.featuredKey === gameKey)) {
      st.featuredPlayed = true;
      changed = true;
    }

    if (changed) {
      persist();
      emit();
    }
  }

  function recordPlaySeconds(seconds = 10) {
    const add = Math.max(0, Number(seconds) || 0);
    if (!add) return;
    const st = loadOrRollover();
    if (st.playSeconds >= 120 && st.claimed.session) return;
    const prev = st.playSeconds;
    st.playSeconds = Math.min(3600, st.playSeconds + add);
    if (st.playSeconds !== prev) {
      persist();
      emit();
    }
  }

  function claimChallenge(challengeId) {
    const st = loadOrRollover();
    const list = getChallenges(st);
    const target = list.find((c) => c.id === challengeId);
    if (!target || !target.done || target.claimed) {
      return { ok: false, error: 'Challenge is not ready to claim.' };
    }

    st.claimed[challengeId] = true;

    const allClaimedNow = list.every((c) => c.id === challengeId || c.claimed);
    let streakIncremented = false;
    if (allClaimedNow && !st.dayCompleted) {
      st.dayCompleted = true;
      st.streak = (Number(st.streak) || 0) + 1;
      streakIncremented = true;
    }

    persist();

    try {
      if (target.chips > 0) grantChips(target.chips, `daily-${challengeId}`);
    } catch {}
    try {
      if (target.keys > 0) grantKeys(target.keys);
    } catch {}
    onClaimSound();
    emit();

    return {
      ok: true,
      chips: target.chips,
      keys: target.keys,
      streak: st.streak,
      streakIncremented,
    };
  }

  function toggleCollapsed() {
    const st = loadOrRollover();
    st.collapsed = !st.collapsed;
    persist();
    emit();
  }

  function subscribe(fn) {
    listeners.add(fn);
    try { fn(getSnapshot()); } catch {}
    return () => listeners.delete(fn);
  }

  return {
    getSnapshot,
    bindCatalog,
    recordGameLaunch,
    recordPlaySeconds,
    claimChallenge,
    toggleCollapsed,
    subscribe,
  };
}

const dailyChallenges = createDailyChallengeEngine();
export default dailyChallenges;
