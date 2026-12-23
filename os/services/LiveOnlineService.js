/**
 * @fileoverview LiveOnlineService.js — Anonymous real-time online session counter.
 *
 * Strictly privacy-preserving:
 * - Stores ONLY a random ephemeral tab session token mapped to a timestamp.
 * - Zero usernames, zero UIDs, zero emails, zero user lists.
 * - Works identically for guests and signed-in accounts.
 *
 * Transport priority:
 * 1. Firebase Realtime Database (`siteStats/online/$sessionId`) for true global
 *    real-time counts across all deployments & mirrors.
 * 2. Automatic same-origin `/api/live-online` heartbeat fallback whenever RTDB rules
 *    haven't published `siteStats/online` yet (e.g. dev/self-hosted Node servers).
 * 3. Honest local floor (`1 online` while browser is online) if running statically
 *    before RTDB rules are published, switching to `null` (Offline) when offline.
 *
 * @module os/services/LiveOnlineService
 */

import store from '../core/Store.js';

export const LIVE_ONLINE_PATH = 'siteStats/online';
export const LIVE_ONLINE_HEARTBEAT_MS = 60_000;
export const LIVE_ONLINE_API_POLL_MS = 20_000;
export const LIVE_ONLINE_TTL_MS = 180_000;
export const LIVE_ONLINE_PRUNE_INTERVAL_MS = 30_000;
export const LIVE_ONLINE_MIN_TIMESTAMP = 1_700_000_000_000;
export const LIVE_ONLINE_SESSION_REGEX = /^[a-zA-Z0-9_-]{8,40}$/;

const SESSION_STORAGE_KEY = 'vaultos_live_anon_sid_v1';
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/**
 * Generates an anonymous, non-identifying random session token valid under
 * `database.rules.json` (`^[a-zA-Z0-9_-]{8,40}$`).
 */
export function generateAnonymousSessionId() {
  const len = 18;
  let out = 'v_';
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(len);
    cryptoObj.getRandomValues(bytes);
    for (let i = 0; i < len; i++) {
      out += ALPHABET[bytes[i] % ALPHABET.length];
    }
    return out;
  }
  for (let i = 0; i < len; i++) {
    out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return out;
}

/**
 * Pure helper that counts currently active anonymous sessions from a raw
 * `siteStats/online` map, ignoring malformed or stale entries past `ttlMs`.
 *
 * Never returns session IDs or any user-identifying metadata.
 */
export function countActiveOnlineSessions(
  sessionsMap,
  nowMs = Date.now(),
  { ttlMs = LIVE_ONLINE_TTL_MS, ownSessionId = null, isConnected = false } = {}
) {
  let count = 0;
  let sawSelf = false;
  const maxFutureSkew = 120_000;

  if (sessionsMap && typeof sessionsMap === 'object') {
    for (const [sid, rawVal] of Object.entries(sessionsMap)) {
      const ts = typeof rawVal === 'number'
        ? rawVal
        : (rawVal && typeof rawVal === 'object' && typeof rawVal.t === 'number' ? rawVal.t : NaN);

      if (!Number.isFinite(ts) || ts < LIVE_ONLINE_MIN_TIMESTAMP) continue;
      if (nowMs - ts > ttlMs) continue;
      if (ts - nowMs > maxFutureSkew) continue;

      count += 1;
      if (ownSessionId && sid === ownSessionId) {
        sawSelf = true;
      }
    }
  }

  if (isConnected && ownSessionId && !sawSelf && count === 0) {
    return 1;
  }

  return count;
}

/**
 * Pure helper that resolves the displayed online count across transport tiers:
 * RTDB global count -> same-origin server API count -> local self floor (1) when online -> null when offline.
 */
export function resolveDisplayedOnlineCount({ rtdbCount = null, apiCount = null, isOnline = true } = {}) {
  if (!isOnline) return null;
  if (typeof rtdbCount === 'number' && Number.isFinite(rtdbCount) && rtdbCount > 0) {
    return Math.floor(rtdbCount);
  }
  if (typeof apiCount === 'number' && Number.isFinite(apiCount) && apiCount > 0) {
    return Math.floor(apiCount);
  }
  return 1;
}

/**
 * Formats an integer online count number (e.g., "14", "1,250", "12.5k").
 */
export function formatOnlineNumber(count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n >= 10_000) {
    return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return n.toLocaleString('en-US');
}

/**
 * Formats an integer online count into a crisp compact label (e.g., "14 online").
 */
export function formatOnlineCount(count) {
  return `${formatOnlineNumber(count)} online`;
}

function getOrCreateTabSessionId() {
  try {
    const existing = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && LIVE_ONLINE_SESSION_REGEX.test(existing)) {
      return existing;
    }
    const created = generateAnonymousSessionId();
    sessionStorage.setItem(SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return generateAnonymousSessionId();
  }
}

class LiveOnlineService {
  constructor() {
    this._initialized = false;
    this._sessionId = null;
    this._connected = false;
    this._ready = false;
    this._permissionDenied = false;
    this._writeBlocked = false;
    this._serverTimeOffset = 0;
    this._rawSessions = null;
    this._rtdbCount = null;
    this._apiCount = null;
    this._apiAvailable = null; // null = untried, true = working, false = unavailable
    this._source = 'local';
    this._count = typeof navigator !== 'undefined' && navigator.onLine === false ? null : 1;

    this._listeners = new Set();
    this._db = null;
    this._connectedRef = null;
    this._connectedHandler = null;
    this._offsetRef = null;
    this._offsetHandler = null;
    this._onlineRef = null;
    this._onlineHandler = null;
    this._sessionRef = null;

    this._heartbeatTimer = null;
    this._pruneTimer = null;
    this._apiPollTimer = null;
    this._boundVisibility = null;
    this._boundPageHide = null;
    this._boundOffline = null;
    this._boundOnline = null;
    this._loggedRuleNotice = false;
  }

  init() {
    if (this._initialized || typeof window === 'undefined') return;
    this._initialized = true;
    this._sessionId = getOrCreateTabSessionId();

    this._boundVisibility = () => {
      if (document.visibilityState === 'visible') {
        this._writeHeartbeat();
        if (this._shouldUseApiFallback()) {
          this._pingApiHeartbeat();
        }
        this._recomputeAndEmit();
      }
    };
    this._boundPageHide = () => {
      this._removeOwnSession();
      this._sendApiLeave();
    };
    this._boundOffline = () => {
      this._connected = false;
      this._recomputeAndEmit();
    };
    this._boundOnline = () => {
      if (this._db) {
        this._writeHeartbeat();
      } else {
        this._attachDatabase();
      }
      if (this._shouldUseApiFallback()) {
        this._pingApiHeartbeat();
      }
      this._recomputeAndEmit();
    };

    document.addEventListener('visibilitychange', this._boundVisibility);
    window.addEventListener('pagehide', this._boundPageHide);
    window.addEventListener('beforeunload', this._boundPageHide);
    window.addEventListener('offline', this._boundOffline);
    window.addEventListener('online', this._boundOnline);

    this._attachDatabase();

    // If Firebase initializes slightly later (e.g. during early Lock Screen mount), retry briefly.
    if (!this._db) {
      let attempts = 0;
      const retryTimer = window.setInterval(() => {
        attempts += 1;
        if (this._db || !this._initialized || attempts > 20) {
          window.clearInterval(retryTimer);
          if (!this._db && this._initialized) {
            this._startApiFallback();
          }
          return;
        }
        this._attachDatabase();
      }, 400);
    }

    this._heartbeatTimer = window.setInterval(() => {
      if (this._connected && document.visibilityState !== 'hidden') {
        this._writeHeartbeat();
      }
    }, LIVE_ONLINE_HEARTBEAT_MS);

    this._pruneTimer = window.setInterval(() => {
      if (this._rawSessions !== null) {
        this._recomputeAndEmit();
      }
    }, LIVE_ONLINE_PRUNE_INTERVAL_MS);

    this._recomputeAndEmit();
  }

  _shouldUseApiFallback() {
    return (this._permissionDenied || !this._db) && this._apiAvailable !== false;
  }

  _startApiFallback() {
    if (this._apiPollTimer || this._apiAvailable === false || typeof fetch !== 'function') return;
    this._pingApiHeartbeat();
    this._apiPollTimer = window.setInterval(() => {
      if (!this._shouldUseApiFallback()) {
        window.clearInterval(this._apiPollTimer);
        this._apiPollTimer = null;
        return;
      }
      if (navigator.onLine !== false && document.visibilityState !== 'hidden') {
        this._pingApiHeartbeat();
      }
    }, LIVE_ONLINE_API_POLL_MS);
  }

  async _pingApiHeartbeat() {
    if (this._apiAvailable === false || navigator.onLine === false || !this._sessionId) return;
    try {
      const res = await fetch(`/api/live-online?sid=${encodeURIComponent(this._sessionId)}`, {
        method: 'POST',
        cache: 'no-store'
      });
      if (!res.ok) {
        if (res.status === 404 || res.status === 405) {
          this._apiAvailable = false;
        }
        return;
      }
      const data = await res.json();
      if (data && data.ok === true && typeof data.count === 'number') {
        this._apiAvailable = true;
        this._apiCount = Math.max(1, Math.floor(data.count));
        this._ready = true;
        this._recomputeAndEmit();
      }
    } catch {
      /* Static host or offline — keep graceful local floor */
    }
  }

  _sendApiLeave() {
    if (this._apiAvailable !== true || !this._sessionId) return;
    const url = `/api/live-online/leave?sid=${encodeURIComponent(this._sessionId)}`;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        navigator.sendBeacon(url);
      } else if (typeof fetch === 'function') {
        fetch(url, { method: 'POST', keepalive: true }).catch(() => {});
      }
    } catch {
      /* ignore */
    }
  }

  _attachDatabase() {
    const db = typeof window !== 'undefined' ? window.database : null;
    if (!db || this._db) return;
    this._db = db;
    this._sessionRef = db.ref(`${LIVE_ONLINE_PATH}/${this._sessionId}`);

    // Track server clock skew so stale-TTL comparisons match ServerValue.TIMESTAMP accurately
    this._offsetRef = db.ref('.info/serverTimeOffset');
    this._offsetHandler = (snap) => {
      const val = Number(snap.val());
      this._serverTimeOffset = Number.isFinite(val) ? val : 0;
    };
    this._offsetRef.on('value', this._offsetHandler, () => {});

    // Watch live online session map (anonymous timestamps only)
    this._onlineRef = db.ref(LIVE_ONLINE_PATH);
    this._onlineHandler = (snap) => {
      this._permissionDenied = false;
      this._ready = true;
      this._rawSessions = snap.val() || {};
      this._recomputeAndEmit();
    };
    this._onlineRef.on('value', this._onlineHandler, (err) => {
      this._permissionDenied = true;
      this._ready = true;
      this._rawSessions = null;
      this._rtdbCount = null;
      if (!this._loggedRuleNotice) {
        this._loggedRuleNotice = true;
        console.info(
          '[LiveOnlineService] Firebase siteStats/online not yet published (using server fallback):',
          err?.code || err?.message || 'permission_denied'
        );
      }
      this._startApiFallback();
      this._recomputeAndEmit();
    });

    // Manage ephemeral presence lifecycle via .info/connected + onDisconnect
    this._connectedRef = db.ref('.info/connected');
    this._connectedHandler = (snap) => {
      const isConn = snap.val() === true && navigator.onLine !== false;
      this._connected = isConn;
      if (isConn && !this._writeBlocked && !this._permissionDenied) {
        this._registerPresence();
      }
      this._recomputeAndEmit();
    };
    this._connectedRef.on('value', this._connectedHandler, () => {});
  }

  _getServerTimestampPayload() {
    return window.firebase?.database?.ServerValue?.TIMESTAMP ?? Date.now();
  }

  _registerPresence() {
    if (!this._sessionRef || this._writeBlocked || this._permissionDenied) return;
    try {
      this._sessionRef
        .onDisconnect()
        .remove()
        .then(() => this._writeHeartbeat())
        .catch(() => {
          this._writeHeartbeat();
        });
    } catch {
      this._writeHeartbeat();
    }
  }

  _writeHeartbeat() {
    if (!this._sessionRef || !this._connected || this._writeBlocked || this._permissionDenied) return;
    try {
      this._sessionRef.set(this._getServerTimestampPayload()).catch((err) => {
        const msg = String(err?.code || err?.message || '').toLowerCase();
        if (msg.includes('permission')) {
          this._writeBlocked = true;
          this._permissionDenied = true;
          this._startApiFallback();
          this._recomputeAndEmit();
        }
      });
    } catch {
      /* ignore transient offline error */
    }
  }

  _removeOwnSession() {
    if (!this._sessionRef || this._writeBlocked || this._permissionDenied) return;
    try {
      this._sessionRef.remove().catch(() => {});
    } catch {
      /* ignore */
    }
  }

  _recomputeAndEmit() {
    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;

    if (!isOnline) {
      this._rtdbCount = null;
      this._count = null;
      this._source = 'offline';
      this._emit();
      return;
    }

    if (!this._permissionDenied && (this._rawSessions !== null || this._connected)) {
      const nowMs = Date.now() + this._serverTimeOffset;
      const computed = countActiveOnlineSessions(this._rawSessions, nowMs, {
        ttlMs: LIVE_ONLINE_TTL_MS,
        ownSessionId: this._writeBlocked ? null : this._sessionId,
        isConnected: this._connected && !this._writeBlocked
      });
      this._rtdbCount = computed > 0 ? computed : null;
    } else {
      this._rtdbCount = null;
    }

    const nextCount = resolveDisplayedOnlineCount({
      rtdbCount: this._rtdbCount,
      apiCount: this._apiCount,
      isOnline
    });

    this._source = this._rtdbCount !== null
      ? 'firebase'
      : (this._apiCount !== null ? 'server' : 'local');
    this._count = nextCount;
    this._emit();
  }

  getSnapshot() {
    return {
      count: this._count,
      connected: this._connected || this._apiAvailable === true,
      ready: this._ready,
      source: this._source,
      permissionDenied: this._permissionDenied
    };
  }

  subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    this._listeners.add(listener);
    try {
      listener(this.getSnapshot());
    } catch (err) {
      console.warn('[LiveOnlineService] subscriber error:', err);
    }
    return () => this._listeners.delete(listener);
  }

  _emit() {
    const snap = this.getSnapshot();
    for (const fn of this._listeners) {
      try {
        fn(snap);
      } catch (err) {
        console.warn('[LiveOnlineService] listener error:', err);
      }
    }
    store.emit('presence:onlineCount', snap);
  }

  destroy() {
    if (!this._initialized) return;
    this._initialized = false;
    this._removeOwnSession();
    this._sendApiLeave();

    if (this._connectedRef && this._connectedHandler) {
      try { this._connectedRef.off('value', this._connectedHandler); } catch {}
    }
    if (this._offsetRef && this._offsetHandler) {
      try { this._offsetRef.off('value', this._offsetHandler); } catch {}
    }
    if (this._onlineRef && this._onlineHandler) {
      try { this._onlineRef.off('value', this._onlineHandler); } catch {}
    }
    window.clearInterval(this._heartbeatTimer);
    window.clearInterval(this._pruneTimer);
    window.clearInterval(this._apiPollTimer);
    this._apiPollTimer = null;

    if (this._boundVisibility) document.removeEventListener('visibilitychange', this._boundVisibility);
    if (this._boundPageHide) {
      window.removeEventListener('pagehide', this._boundPageHide);
      window.removeEventListener('beforeunload', this._boundPageHide);
    }
    if (this._boundOffline) window.removeEventListener('offline', this._boundOffline);
    if (this._boundOnline) window.removeEventListener('online', this._boundOnline);

    this._db = null;
    this._sessionRef = null;
    this._connectedRef = null;
    this._offsetRef = null;
    this._onlineRef = null;
  }
}

const liveOnlineService = new LiveOnlineService();

if (typeof window !== 'undefined') {
  window.VaultLiveOnline = {
    init: () => liveOnlineService.init(),
    getSnapshot: () => liveOnlineService.getSnapshot(),
    subscribe: (fn) => liveOnlineService.subscribe(fn)
  };
}

export default liveOnlineService;
