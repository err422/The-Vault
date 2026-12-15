/**
 * @fileoverview Active Playtime, Most-Visited Site & Real-Time Presence Tracker
 * for The Vault WebOS.
 *
 * Counts active focused time ONLY while the page is visible, the Browser window
 * is focused, and the user is active (pausing automatically after 90 seconds of
 * inactivity). Flushes batched increments to `/profiles/$uid/stats` every 30s
 * and manages `/presence/$uid` with automatic `onDisconnect().remove()`.
 *
 * @module os/services/ActivityTracker
 */

import store from '../core/Store.js';
import ticker from '../core/Ticker.js';
import windowManager from '../core/WindowManager.js';
import socialService, {
  getCurrentWeekKey,
  getLocalDateKey,
  getYesterdayDateKey,
  isSafeHttpUrl,
  sanitizeFirebaseKey
} from './SocialService.js';

const IDLE_TIMEOUT_MS = 90_000;
const FLUSH_INTERVAL_MS = 30_000;
const PRESENCE_HEARTBEAT_MS = 45_000;
const MAX_TRACKED_ITEMS = 60;
const LOCAL_STATS_KEY = 'vault_local_activity_v1';

function createEmptyStats() {
  return {
    totalSeconds: 0,
    weeklySeconds: 0,
    weekKey: getCurrentWeekKey(),
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: '',
    games: {},
    sites: {}
  };
}

function loadLocalStats() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LOCAL_STATS_KEY) || 'null');
    if (parsed && typeof parsed === 'object') {
      const currentWeek = getCurrentWeekKey();
      return {
        totalSeconds: Math.max(0, Number(parsed.totalSeconds) || 0),
        weeklySeconds: parsed.weekKey === currentWeek ? Math.max(0, Number(parsed.weeklySeconds) || 0) : 0,
        weekKey: currentWeek,
        currentStreak: Math.max(0, Number(parsed.currentStreak) || 0),
        longestStreak: Math.max(0, Number(parsed.longestStreak) || 0),
        lastActiveDate: typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : '',
        games: parsed.games && typeof parsed.games === 'object' ? parsed.games : {},
        sites: parsed.sites && typeof parsed.sites === 'object' ? parsed.sites : {}
      };
    }
  } catch (_) {}
  return createEmptyStats();
}

function saveLocalStats(stats) {
  try {
    localStorage.setItem(LOCAL_STATS_KEY, JSON.stringify(stats));
  } catch (_) {}
}

function extractHost(url) {
  try {
    return new URL(url).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return '';
  }
}

function pruneMap(mapObj) {
  const entries = Object.entries(mapObj || {});
  if (entries.length <= MAX_TRACKED_ITEMS) return mapObj || {};
  entries.sort((a, b) => (Number(b[1]?.seconds) || 0) - (Number(a[1]?.seconds) || 0));
  return Object.fromEntries(entries.slice(0, MAX_TRACKED_ITEMS));
}

class ActivityTracker {
  constructor() {
    this._initialized = false;
    this._uid = null;
    this._presenceRef = null;
    this._windowActivities = new Map(); // windowId -> activity descriptor
    this._knownGameHosts = new Set();
    this._knownGameUrls = new Map(); // normalized href -> catalog title

    this._lastInteractionAt = Date.now();
    this._isIdle = false;
    this._activeActivity = null; // currently focused activity
    this._pendingDeltas = new Map(); // `${type}:${key}` -> { type, key, title, host, url, seconds, sessions }
    this._sessionSeenKeys = new Set();
    this._localStats = loadLocalStats();

    this._tickTimer = null;
    this._flushTimer = null;
    this._heartbeatTimer = null;
    this._lastPresenceSignature = '';
    this._listeners = new Set();
  }

  init() {
    if (this._initialized) return;
    this._initialized = true;

    this._loadGameCatalog();

    // User interaction sensors (throttled via timestamp write)
    const markActive = () => {
      const wasIdle = this._isIdle;
      this._lastInteractionAt = Date.now();
      this._isIdle = false;
      if (wasIdle) this._notify();
    };
    for (const evt of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'focus']) {
      window.addEventListener(evt, markActive, { passive: true });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.flushNow();
      } else {
        this._lastInteractionAt = Date.now();
        this._isIdle = false;
        this.syncPresenceNow(true);
      }
      this._notify();
    });

    window.addEventListener('blur', () => {
      // If blur moved focus into an iframe inside our own page, keep active;
      // otherwise flush pending seconds immediately.
      setTimeout(() => {
        if (!document.hasFocus()) {
          this.flushNow();
          this._notify();
        }
      }, 50);
    });

    window.addEventListener('pagehide', () => {
      this.flushNow();
    });

    // OS Window focus, minimize & close listeners
    store.on('window:focused', () => {
      this._recomputeActiveActivity();
    });
    store.on('window:minimized', () => {
      this._recomputeActiveActivity();
    });
    store.on('window:closed', (payload) => {
      const id = payload?.instanceId || payload?.id;
      if (id) this.clearWindowActivity(id);
    });

    // Session & privacy hooks
    store.on('user:changed', (session) => {
      this._handleSessionChange(session);
    });
    store.on('social:privacy-updated', () => {
      this.syncPresenceNow(true);
    });
    store.on('social:stats-cleared', () => {
      this._localStats = createEmptyStats();
      this._pendingDeltas.clear();
      this._sessionSeenKeys.clear();
      saveLocalStats(this._localStats);
      this._notify();
    });

    const currentSession = store.getState('session');
    if (currentSession) {
      this._handleSessionChange(currentSession);
    }

    // 1-second active accumulation loop (shared ticker pauses when tab is hidden)
    this._tickTimer = ticker.onSecond(() => this._tick());
    // 30-second batched cloud flush
    this._flushTimer = setInterval(() => this.flushNow(), FLUSH_INTERVAL_MS);
    // 45-second presence heartbeat
    this._heartbeatTimer = setInterval(() => this.syncPresenceNow(false), PRESENCE_HEARTBEAT_MS);
  }

  subscribe(listener) {
    this._listeners.add(listener);
    try { listener(this.getStatusSnapshot()); } catch (_) {}
    return () => this._listeners.delete(listener);
  }

  getStatusSnapshot() {
    return {
      activeActivity: this._activeActivity ? { ...this._activeActivity } : null,
      isCounting: this._isCountingActive(),
      isIdle: this._isIdle,
      localStats: this._localStats
    };
  }

  getCurrentActivity() {
    return this._activeActivity ? { ...this._activeActivity } : null;
  }

  getLocalStats() {
    return this._localStats;
  }

  _notify() {
    const snap = this.getStatusSnapshot();
    for (const fn of this._listeners) {
      try { fn(snap); } catch (_) {}
    }
    store.emit('activity:changed', snap);
  }

  async _loadGameCatalog() {
    try {
      const res = await fetch('Data/games.json');
      if (!res.ok) return;
      const list = await res.json();
      if (!Array.isArray(list)) return;
      for (const item of list) {
        if (!item || typeof item.url !== 'string') continue;
        try {
          const parsed = new URL(item.url, window.location.origin);
          if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            this._knownGameUrls.set(parsed.href.toLowerCase(), String(item.title || 'Game').trim());
            const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
            if (host && host !== window.location.hostname.toLowerCase()) {
              this._knownGameHosts.add(host);
            }
          }
        } catch (_) {}
      }
    } catch (_) {}
  }

  _classifyActivity(url, title, explicitSource) {
    const safeUrl = url.trim();
    const host = extractHost(safeUrl);
    const catalogTitle = this._knownGameUrls.get(safeUrl.toLowerCase());
    const isGame = explicitSource === 'game' || !!catalogTitle || (host && this._knownGameHosts.has(host));
    const type = isGame ? 'game' : 'site';
    const resolvedTitle = (catalogTitle || (typeof title === 'string' && title.trim()) || host || 'Website')
      .replace(/\s+/g, ' ')
      .slice(0, 80);

    const key = type === 'game'
      ? sanitizeFirebaseKey(resolvedTitle)
      : sanitizeFirebaseKey(host || resolvedTitle);

    return {
      type,
      key,
      title: resolvedTitle,
      host: host || resolvedTitle,
      url: safeUrl
    };
  }

  /**
   * Called by BrowserApp whenever a Browser window's active tab changes or navigates.
   */
  setWindowActivity(windowId, info) {
    if (!windowId) return;
    this._lastInteractionAt = Date.now();
    this._isIdle = false;

    const targetWin = windowManager.getWindow?.(windowId);
    if (targetWin?.incognito || !info || !isSafeHttpUrl(info.url)) {
      this._windowActivities.delete(windowId);
      this._recomputeActiveActivity();
      return;
    }

    const classified = this._classifyActivity(info.url, info.title, info.source);
    const existing = this._windowActivities.get(windowId);
    const sameItem = existing && existing.type === classified.type && existing.key === classified.key;

    this._windowActivities.set(windowId, {
      ...classified,
      startedAt: sameItem ? existing.startedAt : Date.now()
    });

    this._recomputeActiveActivity();
  }

  clearWindowActivity(windowId) {
    if (!windowId) return;
    const had = this._windowActivities.delete(windowId);
    if (had) {
      this.flushNow();
      this._recomputeActiveActivity();
    }
  }

  _recomputeActiveActivity() {
    const focusedWin = windowManager.getFocusedWindow?.();
    let next = null;

    if (focusedWin && focusedWin.state !== 'minimized' && focusedWin.incognito) {
      next = null;
    } else if (focusedWin && focusedWin.state !== 'minimized' && this._windowActivities.has(focusedWin.instanceId)) {
      next = this._windowActivities.get(focusedWin.instanceId);
    } else if (this._windowActivities.size > 0) {
      // Fallback: if user clicked Profile & Friends to invite someone while a game window is still open,
      // keep showing the most recently opened non-minimized browser activity for presence/invites,
      // while playtime ticking strictly checks focused Browser window.
      const wins = windowManager.getAllWindows?.() || [];
      const openBrowserWins = wins
        .filter(w => w.state !== 'minimized' && !w.incognito && this._windowActivities.has(w.instanceId))
        .sort((a, b) => (b.zIndex || 0) - (a.zIndex || 0));
      if (openBrowserWins.length > 0) {
        next = this._windowActivities.get(openBrowserWins[0].instanceId);
      }
    }

    const prevKey = this._activeActivity ? `${this._activeActivity.type}:${this._activeActivity.key}` : '';
    const nextKey = next ? `${next.type}:${next.key}` : '';

    if (prevKey !== nextKey) {
      if (prevKey) this.flushNow();
      this._activeActivity = next;
      if (next) {
        const compositeKey = `${next.type}:${next.key}`;
        if (!this._sessionSeenKeys.has(compositeKey)) {
          this._sessionSeenKeys.add(compositeKey);
          this._recordSessionBump(next);
        }
      }
      this.syncPresenceNow(true);
      this._notify();
    } else if (next && this._activeActivity && next.title !== this._activeActivity.title) {
      this._activeActivity = next;
      this.syncPresenceNow(true);
      this._notify();
    }
  }

  _isFocusedBrowserActivity() {
    const focusedWin = windowManager.getFocusedWindow?.();
    return !!(focusedWin && focusedWin.state !== 'minimized' && this._windowActivities.has(focusedWin.instanceId));
  }

  _isCountingActive() {
    if (!this._activeActivity) return false;
    if (document.visibilityState !== 'visible') return false;
    if (!document.hasFocus()) return false;
    if (!this._isFocusedBrowserActivity()) return false;

    // When focus is inside a game/site iframe, parent window won't receive keyboard/mouse events;
    // visibility + document.hasFocus() accurately reflect active engagement.
    const inIframe = document.activeElement && document.activeElement.tagName === 'IFRAME';
    if (!inIframe && (Date.now() - this._lastInteractionAt) > IDLE_TIMEOUT_MS) {
      return false;
    }
    return true;
  }

  _recordSessionBump(act) {
    const composite = `${act.type}:${act.key}`;
    const existing = this._pendingDeltas.get(composite) || {
      type: act.type,
      key: act.key,
      title: act.title,
      host: act.host,
      url: act.url,
      seconds: 0,
      sessions: 0
    };
    existing.sessions += 1;
    existing.title = act.title;
    existing.url = act.url;
    this._pendingDeltas.set(composite, existing);
  }

  _tick() {
    const inIframe = document.activeElement && document.activeElement.tagName === 'IFRAME';
    const idleNow = !inIframe && (Date.now() - this._lastInteractionAt) > IDLE_TIMEOUT_MS;
    if (idleNow !== this._isIdle) {
      this._isIdle = idleNow;
      this._notify();
    }

    if (!this._isCountingActive()) return;
    const act = this._activeActivity;
    if (!act) return;

    const composite = `${act.type}:${act.key}`;
    const delta = this._pendingDeltas.get(composite) || {
      type: act.type,
      key: act.key,
      title: act.title,
      host: act.host,
      url: act.url,
      seconds: 0,
      sessions: 0
    };
    delta.seconds += 1;
    delta.title = act.title;
    delta.url = act.url;
    this._pendingDeltas.set(composite, delta);

    // Update local stats immediately for responsive UI (and guest mode)
    this._applyDeltaToStatsObject(this._localStats, delta, true);
    if (delta.seconds % 5 === 0) {
      saveLocalStats(this._localStats);
      this._notify();
    }
  }

  _applyDeltaToStatsObject(statsObj, delta, singleSecondTick = false) {
    const incSec = singleSecondTick ? 1 : Math.max(0, Math.floor(delta.seconds || 0));
    const incSess = singleSecondTick ? 0 : Math.max(0, Math.floor(delta.sessions || 0));
    const currentWeek = getCurrentWeekKey();
    const today = getLocalDateKey();
    const yesterday = getYesterdayDateKey();

    if (statsObj.weekKey !== currentWeek) {
      statsObj.weekKey = currentWeek;
      statsObj.weeklySeconds = 0;
    }

    statsObj.totalSeconds = Math.max(0, Number(statsObj.totalSeconds) || 0) + incSec;
    statsObj.weeklySeconds = Math.max(0, Number(statsObj.weeklySeconds) || 0) + incSec;

    if (incSec > 0 && statsObj.lastActiveDate !== today) {
      if (statsObj.lastActiveDate === yesterday) {
        statsObj.currentStreak = Math.max(1, (Number(statsObj.currentStreak) || 0) + 1);
      } else {
        statsObj.currentStreak = 1;
      }
      statsObj.longestStreak = Math.max(Number(statsObj.longestStreak) || 0, statsObj.currentStreak);
      statsObj.lastActiveDate = today;
    }

    if (delta.type === 'game') {
      if (!statsObj.games || typeof statsObj.games !== 'object') statsObj.games = {};
      const prev = statsObj.games[delta.key] || {
        title: delta.title,
        url: delta.url,
        seconds: 0,
        sessions: 0,
        lastPlayedAt: 0
      };
      statsObj.games[delta.key] = {
        title: delta.title,
        url: delta.url,
        seconds: (Number(prev.seconds) || 0) + incSec,
        sessions: (Number(prev.sessions) || 0) + incSess,
        lastPlayedAt: Date.now()
      };
      statsObj.games = pruneMap(statsObj.games);
    } else {
      if (!statsObj.sites || typeof statsObj.sites !== 'object') statsObj.sites = {};
      const prev = statsObj.sites[delta.key] || {
        title: delta.title,
        host: delta.host,
        url: delta.url,
        seconds: 0,
        visits: 0,
        lastVisitedAt: 0
      };
      statsObj.sites[delta.key] = {
        title: delta.title,
        host: delta.host,
        url: delta.url,
        seconds: (Number(prev.seconds) || 0) + incSec,
        visits: (Number(prev.visits) || 0) + incSess,
        lastVisitedAt: Date.now()
      };
      statsObj.sites = pruneMap(statsObj.sites);
    }
  }

  async flushNow() {
    saveLocalStats(this._localStats);
    if (!this._uid || !window.database || this._pendingDeltas.size === 0) return;

    const batch = Array.from(this._pendingDeltas.values()).filter(d => d.seconds > 0 || d.sessions > 0);
    if (!batch.length) return;
    this._pendingDeltas.clear();

    const statsRef = window.database.ref(`profiles/${this._uid}/stats`);
    try {
      await statsRef.transaction((current) => {
        const next = current && typeof current === 'object'
          ? {
              totalSeconds: Math.max(0, Number(current.totalSeconds) || 0),
              weeklySeconds: Math.max(0, Number(current.weeklySeconds) || 0),
              weekKey: typeof current.weekKey === 'string' ? current.weekKey : getCurrentWeekKey(),
              xp: Math.max(0, Math.floor(Number(current.xp) || 0)),
              rebirths: Math.max(0, Math.floor(Number(current.rebirths) || 0)),
              currentStreak: Math.max(0, Number(current.currentStreak) || 0),
              longestStreak: Math.max(0, Number(current.longestStreak) || 0),
              lastActiveDate: typeof current.lastActiveDate === 'string' ? current.lastActiveDate : '',
              games: current.games && typeof current.games === 'object' ? { ...current.games } : {},
              sites: current.sites && typeof current.sites === 'object' ? { ...current.sites } : {}
            }
          : { ...createEmptyStats(), xp: 0, rebirths: 0 };

        let batchSeconds = 0;
        for (const delta of batch) {
          batchSeconds += Math.max(0, Math.round(delta.seconds || 0));
          this._applyDeltaToStatsObject(next, delta, false);
        }
        // Award XP: 1 XP per 15s active * streak bonus (+10%/day up to +50%), capped per flush
        if (batchSeconds > 0) {
          const streakMult = 1 + Math.min(0.5, Math.max(0, (next.currentStreak || 0) - 1) * 0.1);
          const xpGain = Math.min(120, Math.max(1, Math.round((batchSeconds / 15) * streakMult)));
          next.xp = (Number(next.xp) || 0) + xpGain;
        }
        return next;
      });
      socialService.syncMyLeaderboardEntry?.().catch(() => {});
    } catch (err) {
      // Restore deltas on transient failure so seconds aren't lost
      for (const delta of batch) {
        const composite = `${delta.type}:${delta.key}`;
        const cur = this._pendingDeltas.get(composite);
        if (cur) {
          cur.seconds += delta.seconds;
          cur.sessions += delta.sessions;
        } else {
          this._pendingDeltas.set(composite, delta);
        }
      }
      console.warn('[ActivityTracker] Stats flush deferred:', err?.message || err);
    }
  }

  _handleSessionChange(session) {
    const nextUid = session?.isLoggedIn && session?.uid ? session.uid : null;
    if (nextUid === this._uid) return;

    // Cleanly remove previous user's presence before switching
    if (this._presenceRef) {
      this._presenceRef.remove().catch(() => {});
      this._presenceRef = null;
    }

    this._uid = nextUid;
    this._lastPresenceSignature = '';

    if (nextUid && window.database) {
      this._presenceRef = window.database.ref(`presence/${nextUid}`);
      try {
        this._presenceRef.onDisconnect().remove();
      } catch (_) {}
      this.syncPresenceNow(true);
    }
  }

  /**
   * Publishes or clears `/presence/$uid` according to current activity and privacy settings.
   */
  syncPresenceNow(force = false) {
    if (!this._uid || !window.database || !this._presenceRef) return;
    if (document.visibilityState === 'hidden' && !force) return;

    const profile = socialService.state?.myProfile;
    const privacy = profile?.privacy;
    if (privacy && privacy.showNowPlaying === 'hidden') {
      if (this._lastPresenceSignature !== 'hidden' || force) {
        this._lastPresenceSignature = 'hidden';
        this._presenceRef.remove().catch(() => {});
      }
      return;
    }

    const act = this._activeActivity;
    const allowJoin = privacy ? privacy.allowJoin !== false : true;
    const payload = act
      ? {
          state: act.type === 'game' ? 'playing' : 'browsing',
          type: act.type,
          title: act.title.slice(0, 80),
          startedAt: act.startedAt || Date.now(),
          lastSeen: Date.now()
        }
      : {
          state: 'online',
          type: 'idle',
          title: 'Exploring The Vault',
          startedAt: Date.now(),
          lastSeen: Date.now()
        };

    if (act && allowJoin && isSafeHttpUrl(act.url)) {
      payload.url = act.url;
    }

    const sig = `${payload.state}|${payload.title}|${payload.url || ''}`;
    if (!force && sig === this._lastPresenceSignature) {
      // Lightweight heartbeat timestamp update
      this._presenceRef.update({ lastSeen: Date.now() }).catch(() => {});
      return;
    }

    this._lastPresenceSignature = sig;
    try {
      this._presenceRef.onDisconnect().remove();
    } catch (_) {}
    this._presenceRef.set(payload).catch((err) => {
      console.warn('[ActivityTracker] Presence update failed:', err?.message || err);
    });
  }
}

const activityTracker = new ActivityTracker();
export default activityTracker;
