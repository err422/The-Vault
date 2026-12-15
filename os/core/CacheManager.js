/**
 * @fileoverview Strategic localStorage Cache Manager with Revision (`_rev`) Validation.
 *
 * Instead of hammering Firebase for the user's entire settings + profile tree every time
 * they reopen VaultOS, we cache compact (`CompactCodec`) snapshots locally for up to
 * 7 days and validate them against a single ~13-byte `users/{uid}/webos/_rev` timestamp.
 *
 * Same `_rev` -> instant <2ms local hydration, zero full cloud downloads.
 * Different `_rev` (e.g. you tweaked your wallpaper on your phone) -> refill from Firebase.
 * Offline -> serve local cache cleanly and pretend the school Wi-Fi isn't dead again.
 *
 * SECURITY RULE: Never store auth tokens, passwords, or private chat logs here.
 *
 * @module os/core/CacheManager
 */

import { CODEC_VERSION, encodeProfileCache, decodeProfileCache } from './CompactCodec.js';

const CACHE_SCHEMA_VERSION = 1;
const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days — settings barely change unless you touch another device
const PREFS_PREFIX = 'vaultos_cache_prefs_v1:';
const PROFILE_PREFIX = 'vaultos_cache_profile_v1:';

function safeGet(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function safeSet(key, obj) {
  try {
    localStorage.setItem(key, JSON.stringify(obj));
    return true;
  } catch {
    return false;
  }
}

function safeRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

function isEnvelopeFresh(env, uid, ttlMs = DEFAULT_TTL_MS) {
  if (!env || typeof env !== 'object') return false;
  if (env.s !== CACHE_SCHEMA_VERSION || env.cv !== CODEC_VERSION) return false;
  if (uid && env.uid !== uid) return false;
  if (typeof env.ts !== 'number' || Date.now() - env.ts > ttlMs) return false;
  return true;
}

export const CacheManager = {
  TTL_MS: DEFAULT_TTL_MS,
  SCHEMA_VERSION: CACHE_SCHEMA_VERSION,

  /** Read cached compact preferences envelope for `uid`. Returns `{ rev, ts, account, deviceProfiles, onboarding, meta, bytes }` or null. */
  readPrefs(uid, { allowExpired = false } = {}) {
    if (!uid) return null;
    const key = PREFS_PREFIX + uid;
    const raw = (() => {
      try { return localStorage.getItem(key); } catch { return null; }
    })();
    if (!raw) return null;
    let env;
    try { env = JSON.parse(raw); } catch {
      safeRemove(key);
      return null;
    }
    if (!allowExpired && !isEnvelopeFresh(env, uid)) return null;
    if (allowExpired && (env.s !== CACHE_SCHEMA_VERSION || env.cv !== CODEC_VERSION || env.uid !== uid)) {
      return null;
    }
    return {
      rev: Number(env.rev) || 0,
      ts: env.ts,
      account: env.acc || {},
      deviceProfiles: env.dp || { desktop: {}, mobile: {} },
      onboarding: env.ob || null,
      meta: env.meta || {},
      bytes: raw.length,
    };
  },

  /** Persist compact preferences envelope for `uid` alongside its `_rev` stamp. */
  writePrefs(uid, { rev = Date.now(), account = {}, deviceProfiles = {}, onboarding = null, meta = {} } = {}) {
    if (!uid) return false;
    return safeSet(PREFS_PREFIX + uid, {
      s: CACHE_SCHEMA_VERSION,
      cv: CODEC_VERSION,
      uid,
      rev: Number(rev) || Date.now(),
      ts: Date.now(),
      acc: account,
      dp: deviceProfiles,
      ob: onboarding,
      meta,
    });
  },

  /** Read cached compact profile for `uid`. */
  readProfile(uid, { allowExpired = false } = {}) {
    if (!uid) return null;
    const env = safeGet(PROFILE_PREFIX + uid);
    if (!env) return null;
    if (!allowExpired && !isEnvelopeFresh(env, uid)) return null;
    if (allowExpired && (env.s !== CACHE_SCHEMA_VERSION || env.cv !== CODEC_VERSION || env.uid !== uid)) {
      return null;
    }
    const decoded = decodeProfileCache(env.data);
    if (!decoded) return null;
    return { rev: Number(env.rev) || 0, ts: env.ts, profile: decoded };
  },

  /** Persist compact profile for `uid`. */
  writeProfile(uid, profile, rev = Date.now()) {
    if (!uid || !profile) return false;
    const encoded = encodeProfileCache(profile);
    if (!encoded) return false;
    return safeSet(PROFILE_PREFIX + uid, {
      s: CACHE_SCHEMA_VERSION,
      cv: CODEC_VERSION,
      uid,
      rev: Number(rev) || Date.now(),
      ts: Date.now(),
      data: encoded,
    });
  },

  /** Clear cached entries for a user (call on sign-out or explicit cache reset). */
  clearUser(uid) {
    if (!uid) return;
    safeRemove(PREFS_PREFIX + uid);
    safeRemove(PROFILE_PREFIX + uid);
  },

  /**
   * Audit localStorage availability, purge corrupt or outdated schema entries,
   * and report live byte usage for the Boot Screen diagnostic runner.
   */
  inspectHealth() {
    const result = {
      available: false,
      entries: 0,
      vaultCacheEntries: 0,
      purgedStale: 0,
      totalBytes: 0,
    };
    try {
      const probeKey = '__vault_ls_probe__';
      localStorage.setItem(probeKey, '1');
      localStorage.removeItem(probeKey);
      result.available = true;
    } catch {
      return result;
    }

    try {
      const toRemove = [];
      result.entries = localStorage.length;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        const val = localStorage.getItem(k) || '';
        result.totalBytes += k.length + val.length;

        if (k.startsWith(PREFS_PREFIX) || k.startsWith(PROFILE_PREFIX)) {
          result.vaultCacheEntries++;
          try {
            const parsed = JSON.parse(val);
            if (
              !parsed ||
              parsed.s !== CACHE_SCHEMA_VERSION ||
              parsed.cv !== CODEC_VERSION ||
              (typeof parsed.ts === 'number' && Date.now() - parsed.ts > DEFAULT_TTL_MS * 2)
            ) {
              toRemove.push(k);
            }
          } catch {
            toRemove.push(k);
          }
        }
      }
      for (const k of toRemove) {
        safeRemove(k);
        result.purgedStale++;
      }
    } catch {}

    return result;
  },
};

export default CacheManager;
