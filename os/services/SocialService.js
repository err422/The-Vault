/**
 * @fileoverview Social, Profiles, Mutual Friends, Weekly Leaderboard, and Nudge Service
 * for The Vault WebOS.
 *
 * Manages:
 * - Shareable user profiles under `/profiles/$uid` (strictly isolated from private `/users/$uid` emails)
 * - Unforgeable verified Vault+ Crown status read from `/users/$uid/membership/active`
 * - Mutual friend requests (`/friendRequests/$to/$from`) & server-enforced mutual `/friends` edges
 * - Real-time friend `/presence/$uid` subscriptions (Now Playing + one-click Join URL validation)
 * - Lightweight Wave & Invite-to-Play nudges (`/nudges/$recipientUid/$nudgeId`) with 15s cooldown
 * - Deterministic playtime/streak/milestone badge engine & ISO weekly friends leaderboard
 *
 * @module os/services/SocialService
 */

import store from '../core/Store.js';
import notificationManager from '../core/NotificationManager.js';
import AppRegistry from '../core/AppRegistry.js';
import { AVATAR_IDS, normalizeAvatarId, normalizeAvatarFrame } from '../ui/IconRegistry.js';

export const AVATARS = AVATAR_IDS;

export const BANNERS = [
  { id: 'nebula',   name: 'Obsidian Violet', css: 'radial-gradient(circle at 18% 20%, rgba(139, 92, 246, 0.34), transparent 52%), linear-gradient(135deg, #161326 0%, #241942 48%, #0f111a 100%)' },
  { id: 'slate',    name: 'Carbon Slate',    css: 'radial-gradient(circle at 80% 15%, rgba(148, 163, 184, 0.18), transparent 48%), linear-gradient(135deg, #13151b 0%, #1e222b 52%, #0c0e13 100%)' },
  { id: 'midnight', name: 'Midnight Cobalt', css: 'radial-gradient(circle at 22% 24%, rgba(59, 130, 246, 0.32), transparent 52%), linear-gradient(135deg, #0d1324 0%, #172a54 50%, #0b101d 100%)' },
  { id: 'aurora',   name: 'Aurora Emerald',  css: 'radial-gradient(circle at 78% 22%, rgba(16, 185, 129, 0.28), transparent 50%), linear-gradient(135deg, #091d1c 0%, #0d3b38 50%, #0d1628 100%)' },
  { id: 'ember',    name: 'Ember Copper',    css: 'radial-gradient(circle at 24% 20%, rgba(249, 115, 22, 0.28), transparent 52%), linear-gradient(135deg, #1d120e 0%, #431d12 50%, #120d0d 100%)' },
  { id: 'crimson',  name: 'Velvet Crimson',  css: 'radial-gradient(circle at 75% 24%, rgba(244, 63, 94, 0.28), transparent 52%), linear-gradient(135deg, #1d0c16 0%, #4a1228 50%, #140e1f 100%)' },
  { id: 'cyber',    name: 'Glacier Cyan',    css: 'radial-gradient(circle at 20% 25%, rgba(6, 182, 212, 0.30), transparent 52%), linear-gradient(135deg, #091a22 0%, #0f3a4a 50%, #12172a 100%)' },
  { id: 'gold',     name: 'Brushed Amber',   css: 'radial-gradient(circle at 76% 20%, rgba(245, 158, 11, 0.26), transparent 52%), linear-gradient(135deg, #191612 0%, #3d2810 52%, #11100e 100%)' }
];

const svgDataUri = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}")`;

export const BANNER_PATTERNS = [
  {
    id: 'pat_grid',
    name: 'Tactical Grid',
    css: `${svgDataUri('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><path d="M32 0H0v32" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1"/><circle cx="0" cy="0" r="1.3" fill="rgba(255,255,255,0.16)"/></svg>')} 0 0 / 32px 32px repeat, radial-gradient(circle at 22% 18%, rgba(148,163,184,0.22), transparent 55%), linear-gradient(135deg, #12141c 0%, #1a1e29 55%, #0c0e14 100%)`
  },
  {
    id: 'pat_topo',
    name: 'Topographic',
    css: `${svgDataUri('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><path d="M-10 30 Q 30 5 60 30 T 130 30 M-10 60 Q 30 35 60 60 T 130 60 M-10 90 Q 30 65 60 90 T 130 90 M-10 120 Q 30 95 60 120 T 130 120" fill="none" stroke="rgba(255,255,255,0.085)" stroke-width="1.1"/></svg>')} 0 0 / 120px 120px repeat, radial-gradient(circle at 80% 20%, rgba(99,102,241,0.26), transparent 55%), linear-gradient(135deg, #101222 0%, #1b1d36 52%, #0c0e18 100%)`
  },
  {
    id: 'pat_prism',
    name: 'Obsidian Prism',
    css: `${svgDataUri('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><path d="M0 64 L32 0 L64 64 Z" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.075)" stroke-width="0.9"/></svg>')} 0 0 / 64px 64px repeat, radial-gradient(circle at 24% 25%, rgba(139,92,246,0.26), transparent 55%), linear-gradient(135deg, #13111f 0%, #211b36 52%, #0d0d14 100%)`
  },
  {
    id: 'pat_mesh',
    name: 'Isometric Mesh',
    css: `${svgDataUri('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="28" viewBox="0 0 48 28"><path d="M24 0 L48 14 L24 28 L0 14 Z" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="0.9"/></svg>')} 0 0 / 48px 28px repeat, radial-gradient(circle at 78% 18%, rgba(56,189,248,0.24), transparent 55%), linear-gradient(135deg, #0d1420 0%, #15253a 52%, #0a0f18 100%)`
  },
  {
    id: 'pat_circuit',
    name: 'Circuit Trace',
    css: `${svgDataUri('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><path d="M10 0 V24 L26 40 H54 M80 56 H58 L44 70 V80" fill="none" stroke="rgba(255,255,255,0.085)" stroke-width="1.1"/><circle cx="54" cy="40" r="2.2" fill="rgba(16,185,129,0.35)"/><circle cx="10" cy="24" r="1.8" fill="rgba(255,255,255,0.2)"/></svg>')} 0 0 / 80px 80px repeat, radial-gradient(circle at 20% 24%, rgba(16,185,129,0.22), transparent 52%), linear-gradient(135deg, #0b1919 0%, #122b2b 52%, #0a1014 100%)`
  },
  {
    id: 'pat_horizon',
    name: 'Horizon Louver',
    css: `repeating-linear-gradient(180deg, rgba(255,255,255,0.055) 0px, rgba(255,255,255,0.055) 1px, transparent 1px, transparent 10px), radial-gradient(circle at 75% 22%, rgba(245,158,11,0.24), transparent 54%), linear-gradient(135deg, #171310 0%, #2c2017 52%, #0e0d0c 100%)`
  }
];

export const ALL_BANNER_PRESETS = [...BANNERS, ...BANNER_PATTERNS];

export const ACCENT_COLORS = [
  { id: 'violet',  name: 'Vault Violet',  hex: '#8b5cf6' },
  { id: 'cyan',    name: 'Electric Cyan', hex: '#06b6d4' },
  { id: 'emerald', name: 'Emerald',       hex: '#10b981' },
  { id: 'amber',   name: 'Solar Amber',   hex: '#f59e0b' },
  { id: 'rose',    name: 'Neon Rose',     hex: '#f43f5e' },
  { id: 'indigo',  name: 'Royal Indigo',  hex: '#6366f1' }
];

export const DEFAULT_PRIVACY = Object.freeze({
  profileVisibility: 'friends', // 'friends' | 'public'
  showNowPlaying: 'friends',    // 'friends' | 'everyone' | 'hidden'
  allowJoin: true,
  showSites: true
});

export const PRESENCE_STALE_MS = 120_000;
const NUDGE_COOLDOWN_MS = 15_000;
const NUDGE_TTL_MS = 24 * 60 * 60 * 1000;
const SENT_REQUESTS_STORAGE_PREFIX = 'vault_sent_requests_v1_';

const VALID_BANNER_IDS = new Set(ALL_BANNER_PRESETS.map(b => b.id));
const PATTERN_BANNER_IDS = new Set(BANNER_PATTERNS.map(b => b.id));
const VALID_ACCENTS = new Set(ACCENT_COLORS.map(c => c.hex.toLowerCase()));

export function normalizeBannerValue(raw) {
  if (typeof raw !== 'string') return 'nebula';
  const trimmed = raw.trim();
  if (!trimmed) return 'nebula';
  if (VALID_BANNER_IDS.has(trimmed)) return trimmed;
  if (trimmed.startsWith('url:')) {
    const candidate = trimmed.slice(4).trim();
    if (isSafeHttpUrl(candidate) && candidate.length <= 2040) {
      return `url:${candidate}`;
    }
  }
  return 'nebula';
}

export function parseBanner(raw) {
  const normalized = normalizeBannerValue(raw);
  if (normalized.startsWith('url:')) {
    return {
      kind: 'image',
      id: normalized,
      css: BANNERS[1].css,
      imageUrl: normalized.slice(4)
    };
  }
  const found = ALL_BANNER_PRESETS.find(b => b.id === normalized) || BANNERS[0];
  return {
    kind: PATTERN_BANNER_IDS.has(found.id) ? 'pattern' : 'gradient',
    id: found.id,
    css: found.css,
    imageUrl: ''
  };
}

export function getBannerCss(bannerId) {
  return parseBanner(bannerId).css;
}

export function applyBannerToElement(containerEl, bannerValue, options = {}) {
  if (!containerEl) return;
  const parsed = parseBanner(bannerValue);
  containerEl.style.background = parsed.css;
  const existingImg = containerEl.querySelector(':scope > img.vp-banner-img');
  if (parsed.kind === 'image' && parsed.imageUrl) {
    const img = existingImg || document.createElement('img');
    img.className = 'vp-banner-img';
    img.alt = 'Profile cover banner';
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    img.onerror = () => {
      img.remove();
      options.onImageError?.();
    };
    img.onload = () => {
      options.onImageLoad?.();
    };
    if (img.src !== parsed.imageUrl) img.src = parsed.imageUrl;
    if (!existingImg) containerEl.prepend(img);
  } else if (existingImg) {
    existingImg.remove();
  }
}

export function isSafeHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeFirebaseKey(raw) {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 56);
  return cleaned || 'item';
}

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
 * Returns ISO-8601 week key (Monday start), e.g. '2026-W49'.
 */
export function getCurrentWeekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getCurrentWeekRangeLabel(date = new Date()) {
  const local = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = local.getDay() || 7; // Mon=1 .. Sun=7
  const mon = new Date(local);
  mon.setDate(local.getDate() - (day - 1));
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  const fmt = (dt) => dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${fmt(mon)} – ${fmt(sun)}`;
}

export function formatDuration(totalSeconds) {
  const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (sec === 0) return '0m';
  if (sec < 60) return `${sec}s`;
  const totalMins = Math.floor(sec / 60);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

export function formatElapsed(startedAt) {
  if (!startedAt || typeof startedAt !== 'number') return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  if (diffSec < 60) return '<1m';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

export function formatRelativeTime(timestamp) {
  if (!timestamp || typeof timestamp !== 'number') return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days < 30) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function isPresenceOnline(presence) {
  if (!presence || typeof presence !== 'object') return false;
  if (typeof presence.lastSeen !== 'number') return false;
  return (Date.now() - presence.lastSeen) <= PRESENCE_STALE_MS;
}

export function normalizeProfile(raw, uid, fallbackUsername = '') {
  const data = raw && typeof raw === 'object' ? raw : {};
  const priv = data.privacy && typeof data.privacy === 'object' ? data.privacy : {};
  const stats = data.stats && typeof data.stats === 'object' ? data.stats : {};
  const pinnedRaw = Array.isArray(data.pinnedItems)
    ? data.pinnedItems
    : (data.pinnedItems && typeof data.pinnedItems === 'object' ? Object.values(data.pinnedItems) : []);

  const pinnedItems = pinnedRaw
    .filter(item => item && typeof item === 'object' && typeof item.title === 'string' && isSafeHttpUrl(item.url))
    .slice(0, 3)
    .map(item => ({
      key: sanitizeFirebaseKey(item.key || item.title),
      title: String(item.title).trim().slice(0, 80),
      url: String(item.url).trim(),
      type: item.type === 'site' ? 'site' : 'game'
    }));

  const currentWeek = getCurrentWeekKey();
  const weeklySeconds = stats.weekKey === currentWeek ? Math.max(0, Number(stats.weeklySeconds) || 0) : 0;

  return {
    uid,
    username: (typeof data.username === 'string' && data.username.trim())
      ? data.username.trim().slice(0, 30)
      : (fallbackUsername || 'user'),
    displayName: (typeof data.displayName === 'string' && data.displayName.trim())
      ? data.displayName.trim().slice(0, 40)
      : ((typeof data.username === 'string' && data.username.trim()) || fallbackUsername || 'Vault User'),
    avatar: normalizeAvatarId(data.avatar),
    avatarFrame: normalizeAvatarFrame(data.avatarFrame),
    banner: normalizeBannerValue(data.banner),
    accentColor: (typeof data.accentColor === 'string' && VALID_ACCENTS.has(data.accentColor.toLowerCase()))
      ? data.accentColor.toLowerCase()
      : '#8b5cf6',
    bio: typeof data.bio === 'string' ? data.bio.slice(0, 160) : '',
    customStatus: typeof data.customStatus === 'string' ? data.customStatus.slice(0, 60) : '',
    privacy: {
      profileVisibility: priv.profileVisibility === 'public' ? 'public' : 'friends',
      showNowPlaying: ['friends', 'everyone', 'hidden'].includes(priv.showNowPlaying) ? priv.showNowPlaying : 'friends',
      allowJoin: typeof priv.allowJoin === 'boolean' ? priv.allowJoin : true,
      showSites: typeof priv.showSites === 'boolean' ? priv.showSites : true
    },
    pinnedItems,
    stats: {
      totalSeconds: Math.max(0, Number(stats.totalSeconds) || 0),
      weeklySeconds,
      weekKey: typeof stats.weekKey === 'string' ? stats.weekKey : currentWeek,
      currentStreak: Math.max(0, Number(stats.currentStreak) || 0),
      longestStreak: Math.max(0, Number(stats.longestStreak) || 0),
      lastActiveDate: typeof stats.lastActiveDate === 'string' ? stats.lastActiveDate : '',
      games: stats.games && typeof stats.games === 'object' ? stats.games : {},
      sites: stats.sites && typeof stats.sites === 'object' ? stats.sites : {}
    },
    updatedAt: Number(data.updatedAt) || 0
  };
}

/**
 * Deterministic badge & milestone computation derived strictly from tracked stats,
 * friend count, and verified Vault+ membership status.
 */
export function computeBadges(profile, friendsCount = 0, isVaultPlus = false) {
  const stats = profile?.stats || {};
  const totalSec = Math.max(0, Number(stats.totalSeconds) || 0);
  const longestStreak = Math.max(0, Number(stats.longestStreak) || 0);
  const currentStreak = Math.max(0, Number(stats.currentStreak) || 0);
  const bestStreak = Math.max(longestStreak, currentStreak);
  const gamesCount = Object.keys(stats.games || {}).length;
  const sitesCount = Object.keys(stats.sites || {}).length;
  const uniqueCount = gamesCount + sitesCount;

  const pct = (val, target) => Math.min(100, Math.round((val / target) * 100));

  return [
    {
      id: 'first-session',
      name: 'First Steps',
      icon: 'rocket',
      description: 'Log 5 minutes of active time in The Vault',
      earned: totalSec >= 300,
      progressPct: pct(totalSec, 300),
      progressText: totalSec >= 300 ? 'Unlocked' : `${formatDuration(totalSec)} / 5m`
    },
    {
      id: 'hour-club',
      name: 'Hour Club',
      icon: 'clock',
      description: 'Reach 1 hour of total active playtime',
      earned: totalSec >= 3600,
      progressPct: pct(totalSec, 3600),
      progressText: totalSec >= 3600 ? 'Unlocked' : `${formatDuration(totalSec)} / 1h`
    },
    {
      id: 'dedicated-10h',
      name: 'Dedicated Player',
      icon: 'target',
      description: 'Reach 10 hours of active playtime',
      earned: totalSec >= 36000,
      progressPct: pct(totalSec, 36000),
      progressText: totalSec >= 36000 ? 'Unlocked' : `${formatDuration(totalSec)} / 10h`
    },
    {
      id: 'legend-50h',
      name: 'Vault Legend',
      icon: 'trophy',
      description: 'Log 50 hours of active playtime',
      earned: totalSec >= 180000,
      progressPct: pct(totalSec, 180000),
      progressText: totalSec >= 180000 ? 'Unlocked' : `${formatDuration(totalSec)} / 50h`
    },
    {
      id: 'streak-3',
      name: 'On a Roll',
      icon: 'flame',
      description: 'Keep a 3-day active streak',
      earned: bestStreak >= 3,
      progressPct: pct(bestStreak, 3),
      progressText: bestStreak >= 3 ? `Best: ${bestStreak}d` : `${bestStreak} / 3 days`
    },
    {
      id: 'streak-7',
      name: 'Weekly Flame',
      icon: 'bolt',
      description: 'Maintain a 7-day active streak',
      earned: bestStreak >= 7,
      progressPct: pct(bestStreak, 7),
      progressText: bestStreak >= 7 ? `Best: ${bestStreak}d` : `${bestStreak} / 7 days`
    },
    {
      id: 'explorer-5',
      name: 'Explorer',
      icon: 'compass',
      description: 'Play or visit 5 unique games & sites',
      earned: uniqueCount >= 5,
      progressPct: pct(uniqueCount, 5),
      progressText: uniqueCount >= 5 ? `${uniqueCount} explored` : `${uniqueCount} / 5 titles`
    },
    {
      id: 'squad-up',
      name: 'Squad Up',
      icon: 'handshake',
      description: 'Connect with 3 mutual friends',
      earned: friendsCount >= 3,
      progressPct: pct(friendsCount, 3),
      progressText: friendsCount >= 3 ? `${friendsCount} friends` : `${friendsCount} / 3 friends`
    },
    {
      id: 'vault-plus',
      name: 'Vault+ Crown',
      icon: 'crown-gold',
      description: 'Verified Vault+ supporter badge',
      earned: !!isVaultPlus,
      progressPct: isVaultPlus ? 100 : 0,
      progressText: isVaultPlus ? 'Verified Active' : 'Vault+ Exclusive',
      isGold: true
    }
  ];
}

class SocialService {
  constructor() {
    this._initialized = false;
    this._uid = null;
    this._username = null;
    this._listeners = new Set();

    // Active Firebase ref subscriptions for clean teardown
    this._rootSubs = [];
    this._friendSubs = new Map(); // friendUid -> Array<{ ref, event, fn }>
    this._nudgeInitialLoaded = false;
    this._knownNudgeIds = new Set();
    this._nudgeCooldowns = new Map(); // friendUid -> timestamp ms

    this.state = {
      ready: false,
      isLoggedIn: false,
      uid: null,
      myProfile: null,
      myVaultPlus: false,
      friends: {},         // { [uid]: { uid, profile, presence, isVaultPlus } }
      incomingRequests: [], // [{ fromUid, fromUsername, fromAvatar, createdAt }]
      sentRequests: [],     // [{ toUid, toUsername, createdAt }]
      nudges: []            // [{ id, type, fromUid, fromUsername, fromAvatar, title, url, createdAt }]
    };

    // Refresh presence online/offline staleness every 30s for UI consumers
    this._staleInterval = null;
  }

  init() {
    if (this._initialized) return;
    this._initialized = true;

    store.on('user:changed', (session) => {
      this._onSessionChange(session);
    });

    const currentSession = store.getState('session');
    if (currentSession) {
      this._onSessionChange(currentSession);
    }

    this._staleInterval = setInterval(() => {
      if (this._uid) this._notify();
    }, 30_000);
  }

  subscribe(listener) {
    this._listeners.add(listener);
    try { listener(this.getSnapshot()); } catch (err) { console.warn('[SocialService] listener error:', err); }
    return () => this._listeners.delete(listener);
  }

  getSnapshot() {
    const friendsList = Object.values(this.state.friends).map(entry => {
      const online = isPresenceOnline(entry.presence);
      const presence = online ? entry.presence : null;
      return {
        uid: entry.uid,
        profile: entry.profile,
        presence,
        online,
        isVaultPlus: !!entry.isVaultPlus
      };
    });

    // Sort: Playing/Browsing first, then Online idle, then Offline alphabetically
    friendsList.sort((a, b) => {
      const score = (f) => {
        if (f.online && f.presence?.state === 'playing') return 3;
        if (f.online && f.presence?.state === 'browsing') return 2;
        if (f.online) return 1;
        return 0;
      };
      const diff = score(b) - score(a);
      if (diff !== 0) return diff;
      const nameA = (a.profile?.username || '').toLowerCase();
      const nameB = (b.profile?.username || '').toLowerCase();
      return nameA.localeCompare(nameB);
    });

    const onlineFriends = friendsList.filter(f => f.online);
    const activePlayingCount = onlineFriends.filter(f => f.presence?.state === 'playing' || f.presence?.state === 'browsing').length;
    const unreadCount = this.state.incomingRequests.length + this.state.nudges.length;

    return {
      ready: this.state.ready,
      isLoggedIn: this.state.isLoggedIn,
      uid: this.state.uid,
      myProfile: this.state.myProfile,
      myVaultPlus: this.state.myVaultPlus,
      friends: this.state.friends,
      friendsList,
      onlineFriends,
      onlineFriendsCount: onlineFriends.length,
      activePlayingCount,
      incomingRequests: [...this.state.incomingRequests],
      sentRequests: [...this.state.sentRequests],
      nudges: [...this.state.nudges],
      unreadCount
    };
  }

  _notify() {
    const snap = this.getSnapshot();
    for (const fn of this._listeners) {
      try { fn(snap); } catch (err) { console.warn('[SocialService] subscriber error:', err); }
    }
    store.emit('social:changed', snap);
  }

  _detachAll() {
    for (const sub of this._rootSubs) {
      try { sub.ref.off(sub.event, sub.fn); } catch (_) {}
    }
    this._rootSubs = [];
    for (const uid of [...this._friendSubs.keys()]) {
      this._detachFriend(uid);
    }
    this._nudgeInitialLoaded = false;
    this._knownNudgeIds.clear();
  }

  _addRootSub(ref, event, fn, onError) {
    ref.on(event, fn, onError || (() => {}));
    this._rootSubs.push({ ref, event, fn });
  }

  _detachFriend(friendUid) {
    const subs = this._friendSubs.get(friendUid);
    if (subs) {
      for (const s of subs) {
        try { s.ref.off(s.event, s.fn); } catch (_) {}
      }
      this._friendSubs.delete(friendUid);
    }
    delete this.state.friends[friendUid];
  }

  _attachFriend(friendUid) {
    if (!window.database || !friendUid || this._friendSubs.has(friendUid)) return;
    const db = window.database;
    this.state.friends[friendUid] = {
      uid: friendUid,
      profile: normalizeProfile(null, friendUid, 'friend'),
      presence: null,
      isVaultPlus: false
    };

    const subs = [];
    const bind = (path, handler) => {
      const ref = db.ref(path);
      const fn = (snap) => {
        if (!this.state.friends[friendUid]) return;
        handler(snap.val());
        this._notify();
      };
      ref.on('value', fn, () => {});
      subs.push({ ref, event: 'value', fn });
    };

    bind(`profiles/${friendUid}`, (val) => {
      if (val) {
        this.state.friends[friendUid].profile = normalizeProfile(val, friendUid, val.username || 'friend');
      }
    });

    bind(`presence/${friendUid}`, (val) => {
      this.state.friends[friendUid].presence = val && typeof val === 'object' ? val : null;
    });

    bind(`users/${friendUid}/membership/active`, (val) => {
      this.state.friends[friendUid].isVaultPlus = val === true;
    });

    this._friendSubs.set(friendUid, subs);
  }

  async _onSessionChange(session) {
    const nextUid = session?.isLoggedIn && session?.uid ? session.uid : null;
    const nextUsername = session?.username || session?.displayName || null;

    // Handle username change while staying logged into the same account
    if (nextUid && nextUid === this._uid) {
      if (nextUsername && nextUsername !== this._username) {
        this._username = nextUsername;
        this._syncUsernameToProfile(nextUid, nextUsername);
      }
      return;
    }

    this._detachAll();
    this._uid = nextUid;
    this._username = nextUsername;

    if (!nextUid || !window.database) {
      this.state = {
        ready: true,
        isLoggedIn: false,
        uid: null,
        myProfile: null,
        myVaultPlus: false,
        friends: {},
        incomingRequests: [],
        sentRequests: [],
        nudges: []
      };
      this._notify();
      return;
    }

    this.state = {
      ready: false,
      isLoggedIn: true,
      uid: nextUid,
      myProfile: normalizeProfile(null, nextUid, nextUsername || 'user'),
      myVaultPlus: false,
      friends: {},
      incomingRequests: [],
      sentRequests: [],
      nudges: []
    };
    this._notify();

    await this.ensureMyProfile(nextUid, nextUsername, session?.displayName);
    this._attachUserListeners(nextUid);
    this._reconcileSentRequests(nextUid);
  }

  async _syncUsernameToProfile(uid, username) {
    if (!window.database || !uid || !username) return;
    const clean = String(username).trim().slice(0, 30);
    if (clean.length < 2) return;
    try {
      await window.database.ref(`profiles/${uid}`).update({
        username: clean,
        updatedAt: Date.now()
      });
    } catch (err) {
      console.warn('[SocialService] Could not sync username to profile:', err);
    }
  }

  async ensureMyProfile(uid, username, displayName) {
    if (!window.database || !uid) return;
    const db = window.database;
    const cleanUsername = (String(username || displayName || 'vaultuser').trim() || 'vaultuser').slice(0, 30);
    const validUsername = cleanUsername.length >= 2 ? cleanUsername : `${cleanUsername}_v`;
    const validDisplay = (String(displayName || validUsername).trim() || validUsername).slice(0, 40);

    try {
      const snap = await db.ref(`profiles/${uid}`).once('value');
      const existing = snap.val();
      if (!existing) {
        const initialProfile = {
          username: validUsername,
          displayName: validDisplay,
          avatar: 'av_cipher',
          banner: 'nebula',
          accentColor: '#8b5cf6',
          bio: '',
          customStatus: '',
          privacy: { ...DEFAULT_PRIVACY },
          stats: {
            totalSeconds: 0,
            weeklySeconds: 0,
            weekKey: getCurrentWeekKey(),
            currentStreak: 0,
            longestStreak: 0,
            lastActiveDate: ''
          },
          updatedAt: Date.now()
        };
        await db.ref(`profiles/${uid}`).set(initialProfile);
        this.state.myProfile = normalizeProfile(initialProfile, uid, validUsername);
      } else {
        this.state.myProfile = normalizeProfile(existing, uid, validUsername);
        if (existing.username !== validUsername) {
          await db.ref(`profiles/${uid}`).update({
            username: validUsername,
            updatedAt: Date.now()
          });
        }
      }
    } catch (err) {
      console.warn('[SocialService] ensureMyProfile error:', err);
    } finally {
      this.state.ready = true;
      this._notify();
    }
  }

  _attachUserListeners(uid) {
    const db = window.database;
    if (!db) return;

    // 1. Own profile (merged with webos rich avatar fallback if live RTDB rules cap profile.avatar)
    this._addRootSub(db.ref(`profiles/${uid}`), 'value', (snap) => {
      const val = snap.val();
      if (val) {
        const norm = normalizeProfile(val, uid, this._username || 'user');
        const sessionAv = store.getState('session.avatar');
        const sessionFr = store.getState('session.avatarFrame');
        const sessionBanner = store.getState('session.banner');
        if (norm.avatar.startsWith('av_') && typeof sessionAv === 'string' && (sessionAv.startsWith('emb:') || sessionAv.startsWith('url:') || sessionAv.startsWith('mono:'))) {
          norm.avatar = normalizeAvatarId(sessionAv);
        } else {
          store.setState('session.avatar', norm.avatar);
        }
        if (norm.avatarFrame === 'none' && sessionFr && sessionFr !== 'none') {
          norm.avatarFrame = normalizeAvatarFrame(sessionFr);
        } else {
          store.setState('session.avatarFrame', norm.avatarFrame);
        }
        if (!norm.banner.startsWith('url:') && typeof sessionBanner === 'string' && sessionBanner.startsWith('url:')) {
          norm.banner = normalizeBannerValue(sessionBanner);
        } else {
          store.setState('session.banner', norm.banner);
        }
        this.state.myProfile = norm;
        this.state.ready = true;
        this._syncRememberedAvatar(norm);
        this._notify();
      }
    });

    // Hydrate mirrored custom banner URL if stored under users/$uid/webos
    this._addRootSub(db.ref(`users/${uid}/webos/banner`), 'value', (snap) => {
      const mirrored = snap.val();
      if (typeof mirrored === 'string' && mirrored.startsWith('url:')) {
        const clean = normalizeBannerValue(mirrored);
        store.setState('session.banner', clean);
        if (this.state.myProfile && !this.state.myProfile.banner.startsWith('url:')) {
          this.state.myProfile = { ...this.state.myProfile, banner: clean };
          this._notify();
        }
      }
    });

    // 2. Own verified Vault+ Crown leaf
    this._addRootSub(db.ref(`users/${uid}/membership/active`), 'value', (snap) => {
      this.state.myVaultPlus = snap.val() === true;
      this._notify();
    });

    // 3. Mutual friends list
    this._addRootSub(db.ref(`friends/${uid}`), 'value', (snap) => {
      const val = snap.val() || {};
      const nextUids = new Set(Object.keys(val).filter(k => val[k] === true));

      for (const existingUid of [...this._friendSubs.keys()]) {
        if (!nextUids.has(existingUid)) {
          this._detachFriend(existingUid);
        }
      }
      for (const friendUid of nextUids) {
        if (!this._friendSubs.has(friendUid)) {
          this._attachFriend(friendUid);
        }
      }

      // Prune accepted friends from cached sentRequests
      if (this.state.sentRequests.length) {
        const filtered = this.state.sentRequests.filter(r => !nextUids.has(r.toUid));
        if (filtered.length !== this.state.sentRequests.length) {
          this.state.sentRequests = filtered;
          this._saveSentRequestsCache(uid, filtered);
        }
      }

      this._notify();
    });

    // 4. Incoming friend requests
    this._addRootSub(db.ref(`friendRequests/${uid}`), 'value', (snap) => {
      const val = snap.val() || {};
      const list = Object.entries(val)
        .filter(([, item]) => item && typeof item === 'object')
        .map(([senderUid, item]) => ({
          fromUid: senderUid,
          fromUsername: String(item.fromUsername || 'user').slice(0, 30),
          fromAvatar: normalizeAvatarId(item.fromAvatar),
          createdAt: Number(item.createdAt) || Date.now()
        }))
        .sort((a, b) => b.createdAt - a.createdAt);

      const prevCount = this.state.incomingRequests.length;
      this.state.incomingRequests = list;
      if (list.length > prevCount && this._nudgeInitialLoaded) {
        const newest = list[0];
        notificationManager.notify({
          title: 'New Friend Request',
          message: `@${newest.fromUsername} wants to be friends. Click to review.`,
          type: 'info',
          duration: 6000,
          action: () => AppRegistry.launch('profile', { tab: 'friends' })
        });
      }
      this._notify();
    });

    // 5. Real-time Nudges (Waves & Invites)
    this._addRootSub(db.ref(`nudges/${uid}`), 'value', (snap) => {
      const val = snap.val() || {};
      const now = Date.now();
      const fresh = [];

      for (const [id, item] of Object.entries(val)) {
        if (!item || typeof item !== 'object') continue;
        const createdAt = Number(item.createdAt) || 0;
        if (now - createdAt > NUDGE_TTL_MS) {
          // Prune expired nudges (>24h)
          db.ref(`nudges/${uid}/${id}`).remove().catch(() => {});
          continue;
        }
        const normalized = {
          id,
          type: item.type === 'invite' ? 'invite' : 'wave',
          fromUid: String(item.fromUid || ''),
          fromUsername: String(item.fromUsername || 'friend').slice(0, 30),
          fromAvatar: normalizeAvatarId(item.fromAvatar),
          title: typeof item.title === 'string' ? item.title.slice(0, 100) : '',
          url: isSafeHttpUrl(item.url) ? String(item.url).trim() : '',
          createdAt
        };
        fresh.push(normalized);

        if (this._nudgeInitialLoaded && !this._knownNudgeIds.has(id)) {
          this._surfaceNudgeToast(normalized);
        }
        this._knownNudgeIds.add(id);
      }

      fresh.sort((a, b) => b.createdAt - a.createdAt);
      this.state.nudges = fresh;
      this._nudgeInitialLoaded = true;
      this._notify();
    });
  }

  _surfaceNudgeToast(nudge) {
    if (nudge.type === 'invite' && nudge.url) {
      notificationManager.notify({
        title: `Invite from @${nudge.fromUsername}`,
        message: `Join "${nudge.title || 'Game'}" now — click to open in Browser.`,
        type: 'success',
        duration: 7500,
        action: () => {
          this.joinActivityUrl(nudge.url, nudge.title || 'Game', 'game');
          this.dismissNudge(nudge.id);
        }
      });
    } else {
      notificationManager.notify({
        title: `@${nudge.fromUsername} waved at you!`,
        message: 'Click to open Friends & Now Playing.',
        type: 'info',
        duration: 5000,
        action: () => AppRegistry.launch('profile', { tab: 'friends' })
      });
    }
  }

  _loadSentRequestsCache(uid) {
    try {
      const raw = JSON.parse(localStorage.getItem(SENT_REQUESTS_STORAGE_PREFIX + uid) || '[]');
      return Array.isArray(raw) ? raw.filter(r => r && typeof r.toUid === 'string') : [];
    } catch {
      return [];
    }
  }

  _saveSentRequestsCache(uid, list) {
    try {
      localStorage.setItem(SENT_REQUESTS_STORAGE_PREFIX + uid, JSON.stringify(list.slice(0, 40)));
    } catch (_) {}
  }

  async _reconcileSentRequests(uid) {
    if (!window.database || !uid) return;
    const cached = this._loadSentRequestsCache(uid);
    if (!cached.length) return;
    const verified = [];
    for (const item of cached) {
      try {
        const snap = await window.database.ref(`friendRequests/${item.toUid}/${uid}`).once('value');
        if (snap.exists()) verified.push(item);
      } catch (_) {}
    }
    this.state.sentRequests = verified;
    this._saveSentRequestsCache(uid, verified);
    this._notify();
  }

  /**
   * Safely opens a friend's Join URL or pinned favorite in Vault Browser.
   */
  joinActivityUrl(url, title = 'Game', source = 'game') {
    if (!isSafeHttpUrl(url)) {
      notificationManager.notify({
        title: 'Cannot Join',
        message: 'This activity does not have a valid web address.',
        type: 'warning'
      });
      return false;
    }
    const cleanTitle = String(title || 'Activity').trim().slice(0, 120) || 'Activity';
    AppRegistry.launch('browser', { url: url.trim(), title: cleanTitle, source });
    return true;
  }

  /**
   * Updates editable profile customization & privacy fields under `/profiles/$uid`.
   */
  async updateMyProfile(patch) {
    if (!this._uid || !window.database) {
      throw new Error('Sign in to customize your profile.');
    }
    const current = this.state.myProfile || normalizeProfile(null, this._uid, this._username || 'user');
    const updates = { updatedAt: Date.now() };

    if (typeof patch.displayName === 'string') {
      const clean = patch.displayName.trim().slice(0, 40);
      if (clean.length >= 1) updates.displayName = clean;
    }
    if (typeof patch.avatar === 'string' && patch.avatar.trim()) {
      updates.avatar = normalizeAvatarId(patch.avatar);
    }
    if (typeof patch.avatarFrame === 'string') {
      updates.avatarFrame = normalizeAvatarFrame(patch.avatarFrame);
    }
    if (typeof patch.banner === 'string' && patch.banner.trim()) {
      updates.banner = normalizeBannerValue(patch.banner);
    }
    if (typeof patch.accentColor === 'string' && VALID_ACCENTS.has(patch.accentColor.toLowerCase())) {
      updates.accentColor = patch.accentColor.toLowerCase();
    }
    if (typeof patch.bio === 'string') {
      updates.bio = patch.bio.trim().slice(0, 160);
    }
    if (typeof patch.customStatus === 'string') {
      updates.customStatus = patch.customStatus.trim().slice(0, 60);
    }
    if (patch.privacy && typeof patch.privacy === 'object') {
      updates.privacy = {
        profileVisibility: patch.privacy.profileVisibility === 'public' ? 'public' : 'friends',
        showNowPlaying: ['friends', 'everyone', 'hidden'].includes(patch.privacy.showNowPlaying)
          ? patch.privacy.showNowPlaying
          : current.privacy.showNowPlaying,
        allowJoin: typeof patch.privacy.allowJoin === 'boolean' ? patch.privacy.allowJoin : current.privacy.allowJoin,
        showSites: typeof patch.privacy.showSites === 'boolean' ? patch.privacy.showSites : current.privacy.showSites
      };
    }
    if (Array.isArray(patch.pinnedItems)) {
      const cleanedPins = patch.pinnedItems
        .filter(item => item && typeof item.title === 'string' && isSafeHttpUrl(item.url))
        .slice(0, 3)
        .map(item => ({
          key: sanitizeFirebaseKey(item.key || item.title),
          title: String(item.title).trim().slice(0, 80),
          url: String(item.url).trim(),
          type: item.type === 'site' ? 'site' : 'game'
        }));
      updates.pinnedItems = cleanedPins.length > 0 ? cleanedPins : null;
    }

    // Mirror rich avatar, frame, and banner into users/$uid/webos so Lock Screen, Settings & Profile always sync
    const webosMirror = {};
    if (updates.avatar) webosMirror.avatar = updates.avatar;
    if (updates.avatarFrame !== undefined) webosMirror.avatarFrame = updates.avatarFrame;
    if (updates.banner !== undefined) webosMirror.banner = updates.banner;
    if (updates.displayName) webosMirror.displayName = updates.displayName;
    if (Object.keys(webosMirror).length > 0) {
      window.database.ref(`users/${this._uid}/webos`).update(webosMirror).catch(() => {});
    }

    try {
      await window.database.ref(`profiles/${this._uid}`).update(updates);
    } catch (err) {
      // Graceful fallback if deployed RTDB rules haven't been updated past legacy string length caps yet
      const isPerm = String(err?.code || err?.message || '').toLowerCase().includes('permission');
      if (isPerm && (updates.avatar || updates.avatarFrame !== undefined || (updates.banner && updates.banner.length > 32))) {
        const legacySafe = { ...updates };
        if (legacySafe.avatar && legacySafe.avatar.length > 12) {
          legacySafe.avatar = 'av_wolf';
        }
        if (legacySafe.banner && legacySafe.banner.length > 32) {
          legacySafe.banner = 'nebula';
        }
        delete legacySafe.avatarFrame;
        await window.database.ref(`profiles/${this._uid}`).update(legacySafe);
      } else {
        throw err;
      }
    }

    // Update live reactive session state & local remembered lock-screen profile immediately
    const nextAvatar = updates.avatar || current.avatar;
    const nextFrame = updates.avatarFrame !== undefined ? updates.avatarFrame : current.avatarFrame;
    const nextBanner = updates.banner !== undefined ? updates.banner : current.banner;
    store.setState('session.avatar', nextAvatar);
    store.setState('session.avatarFrame', nextFrame);
    store.setState('session.banner', nextBanner);
    if (updates.displayName) store.setState('session.displayName', updates.displayName);

    if (this.state.myProfile) {
      this.state.myProfile = {
        ...this.state.myProfile,
        ...updates,
        avatar: nextAvatar,
        avatarFrame: nextFrame,
        banner: nextBanner
      };
      this._syncRememberedAvatar(this.state.myProfile);
      this._notify();
    }

    store.emit('social:privacy-updated', updates.privacy || current.privacy);
    store.emit('session:avatar-updated', { avatar: nextAvatar, avatarFrame: nextFrame });
    return true;
  }

  _syncRememberedAvatar(profile) {
    try {
      const raw = localStorage.getItem('vaultos_last_profile_v1');
      const prev = raw ? JSON.parse(raw) : {};
      localStorage.setItem('vaultos_last_profile_v1', JSON.stringify({
        ...prev,
        displayName: profile.displayName || prev.displayName || 'Vault User',
        username: profile.username || prev.username || '',
        avatar: profile.avatar || 'av_cipher',
        avatarFrame: profile.avatarFrame || 'none',
        updatedAt: Date.now()
      }));
    } catch {}
  }

  /**
   * Quick toggle for Appear Offline / Online from the Top Bar popover.
   */
  async setAppearOffline(hidden) {
    if (!this._uid || !window.database) return false;
    const current = this.state.myProfile?.privacy || DEFAULT_PRIVACY;
    const nextShow = hidden ? 'hidden' : 'friends';
    await this.updateMyProfile({
      privacy: { ...current, showNowPlaying: nextShow }
    });
    return true;
  }

  /**
   * Looks up a user by exact `@username` handle via `/usernames/<handle>`.
   * Never touches `/users/$uid/email`.
   */
  async lookupUserByUsername(rawHandle) {
    if (!window.database) throw new Error('Database not connected.');
    const handle = String(rawHandle || '').trim().replace(/^@+/, '').toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(handle)) {
      throw new Error('Enter a valid username (3–20 letters, numbers, or underscores).');
    }

    const uidSnap = await window.database.ref(`usernames/${handle}`).once('value');
    const uid = uidSnap.val();
    if (!uid || typeof uid !== 'string') {
      throw new Error(`No user found with @${handle}.`);
    }

    return this.fetchUserProfile(uid, handle);
  }

  /**
   * Fetches any accessible profile + verified Vault+ status + optional presence.
   */
  async fetchUserProfile(uid, fallbackUsername = '') {
    if (!window.database || !uid) throw new Error('Invalid user.');
    const db = window.database;
    let profile = null;
    let visibilityBlocked = false;
    let isVaultPlus = false;
    let presence = null;

    try {
      const pSnap = await db.ref(`profiles/${uid}`).once('value');
      if (pSnap.exists()) {
        profile = normalizeProfile(pSnap.val(), uid, fallbackUsername);
      } else {
        profile = normalizeProfile(null, uid, fallbackUsername || 'user');
      }
    } catch (err) {
      if (err && (err.code === 'PERMISSION_DENIED' || /permission_denied/i.test(String(err.message)))) {
        visibilityBlocked = true;
      } else {
        throw err;
      }
    }

    try {
      const mSnap = await db.ref(`users/${uid}/membership/active`).once('value');
      isVaultPlus = mSnap.val() === true;
    } catch (_) {}

    try {
      const prSnap = await db.ref(`presence/${uid}`).once('value');
      const prVal = prSnap.val();
      if (isPresenceOnline(prVal)) presence = prVal;
    } catch (_) {}

    return {
      uid,
      username: profile?.username || fallbackUsername || 'user',
      profile,
      isVaultPlus,
      presence,
      online: !!presence,
      visibilityBlocked,
      isFriend: !!this.state.friends[uid],
      isSelf: uid === this._uid
    };
  }

  async sendFriendRequestByUsername(rawHandle) {
    if (!this._uid || !window.database) throw new Error('Sign in to add friends.');
    const handle = String(rawHandle || '').trim().replace(/^@+/, '').toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(handle)) {
      throw new Error('Enter a valid username (3–20 letters, numbers, or underscores).');
    }

    const uidSnap = await window.database.ref(`usernames/${handle}`).once('value');
    const targetUid = uidSnap.val();
    if (!targetUid || typeof targetUid !== 'string') {
      throw new Error(`Could not find @${handle}.`);
    }
    return this.sendFriendRequestToUid(targetUid, handle);
  }

  async sendFriendRequestToUid(targetUid, targetUsername = 'user') {
    if (!this._uid || !window.database) throw new Error('Sign in to add friends.');
    if (targetUid === this._uid) throw new Error('You cannot add yourself as a friend.');
    if (this.state.friends[targetUid]) throw new Error(`You are already friends with @${targetUsername}.`);

    // If they already sent us a request, accept it immediately!
    const incoming = this.state.incomingRequests.find(r => r.fromUid === targetUid);
    if (incoming) {
      await this.acceptFriendRequest(targetUid);
      return { status: 'accepted', username: incoming.fromUsername };
    }

    const myProfile = this.state.myProfile;
    const payload = {
      fromUid: this._uid,
      fromUsername: (myProfile?.username || this._username || 'user').slice(0, 30),
      fromAvatar: normalizeAvatarId(myProfile?.avatar),
      createdAt: Date.now()
    };

    await window.database.ref(`friendRequests/${targetUid}/${this._uid}`).set(payload);

    const nextSent = [
      { toUid: targetUid, toUsername: String(targetUsername).slice(0, 30), createdAt: payload.createdAt },
      ...this.state.sentRequests.filter(r => r.toUid !== targetUid)
    ];
    this.state.sentRequests = nextSent;
    this._saveSentRequestsCache(this._uid, nextSent);
    this._notify();
    return { status: 'sent', username: targetUsername };
  }

  async cancelFriendRequest(targetUid) {
    if (!this._uid || !window.database || !targetUid) return;
    await window.database.ref(`friendRequests/${targetUid}/${this._uid}`).remove();
    this.state.sentRequests = this.state.sentRequests.filter(r => r.toUid !== targetUid);
    this._saveSentRequestsCache(this._uid, this.state.sentRequests);
    this._notify();
  }

  /**
   * Atomically creates both mutual friend edges and deletes the pending request.
   * Server-side RTDB rules validate that the pending request exists before allowing both edges.
   */
  async acceptFriendRequest(senderUid) {
    if (!this._uid || !window.database || !senderUid) return;
    const myUid = this._uid;
    await window.database.ref().update({
      [`friends/${myUid}/${senderUid}`]: true,
      [`friends/${senderUid}/${myUid}`]: true,
      [`friendRequests/${myUid}/${senderUid}`]: null
    });
  }

  async declineFriendRequest(senderUid) {
    if (!this._uid || !window.database || !senderUid) return;
    await window.database.ref(`friendRequests/${this._uid}/${senderUid}`).remove();
  }

  async removeFriend(friendUid) {
    if (!this._uid || !window.database || !friendUid) return;
    const myUid = this._uid;
    await window.database.ref().update({
      [`friends/${myUid}/${friendUid}`]: null,
      [`friends/${friendUid}/${myUid}`]: null
    });
  }

  getNudgeCooldownRemaining(friendUid) {
    const last = this._nudgeCooldowns.get(friendUid) || 0;
    const rem = NUDGE_COOLDOWN_MS - (Date.now() - last);
    return rem > 0 ? Math.ceil(rem / 1000) : 0;
  }

  async sendWave(friendUid) {
    return this._sendNudge(friendUid, { type: 'wave' });
  }

  async sendInvite(friendUid, activity) {
    if (!activity || !isSafeHttpUrl(activity.url)) {
      throw new Error('Open a game or site in Vault Browser first to send an invite.');
    }
    return this._sendNudge(friendUid, {
      type: 'invite',
      title: String(activity.title || 'Game').trim().slice(0, 100),
      url: activity.url.trim()
    });
  }

  async _sendNudge(friendUid, opts) {
    if (!this._uid || !window.database) throw new Error('Sign in to send nudges.');
    if (!this.state.friends[friendUid]) throw new Error('You can only nudge mutual friends.');

    const rem = this.getNudgeCooldownRemaining(friendUid);
    if (rem > 0) {
      throw new Error(`Wait ${rem}s before nudging this friend again.`);
    }

    const nudgeId = `n_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const myProfile = this.state.myProfile;
    const payload = {
      id: nudgeId,
      type: opts.type === 'invite' ? 'invite' : 'wave',
      fromUid: this._uid,
      fromUsername: (myProfile?.username || this._username || 'user').slice(0, 30),
      fromAvatar: normalizeAvatarId(myProfile?.avatar),
      createdAt: Date.now()
    };
    if (opts.type === 'invite') {
      payload.title = opts.title || 'Game';
      payload.url = opts.url;
    }

    await window.database.ref(`nudges/${friendUid}/${nudgeId}`).set(payload);
    this._nudgeCooldowns.set(friendUid, Date.now());
    this._notify();
    return true;
  }

  async dismissNudge(nudgeId) {
    if (!this._uid || !window.database || !nudgeId) return;
    await window.database.ref(`nudges/${this._uid}/${nudgeId}`).remove();
  }

  /**
   * Builds the current ISO week leaderboard combining the current user and all mutual friends.
   */
  getWeeklyLeaderboard() {
    const currentWeek = getCurrentWeekKey();
    const rows = [];

    const addRow = (uid, profile, isVaultPlus, presence, isSelf) => {
      if (!profile) return;
      const stats = profile.stats || {};
      const weeklySeconds = stats.weekKey === currentWeek ? Math.max(0, Number(stats.weeklySeconds) || 0) : 0;
      const gamesArr = Object.values(stats.games || {}).sort((a, b) => (b.seconds || 0) - (a.seconds || 0));
      const sitesArr = Object.values(stats.sites || {}).sort((a, b) => (b.seconds || 0) - (a.seconds || 0));
      const topItem = gamesArr[0]?.title || sitesArr[0]?.title || '—';

      rows.push({
        uid,
        username: profile.username,
        displayName: profile.displayName,
        avatar: profile.avatar,
        avatarFrame: profile.avatarFrame || 'none',
        accentColor: profile.accentColor,
        isVaultPlus: !!isVaultPlus,
        isSelf,
        weeklySeconds,
        totalSeconds: Math.max(0, Number(stats.totalSeconds) || 0),
        currentStreak: Math.max(0, Number(stats.currentStreak) || 0),
        topItem,
        online: isPresenceOnline(presence),
        presence: isPresenceOnline(presence) ? presence : null
      });
    };

    if (this._uid && this.state.myProfile) {
      addRow(this._uid, this.state.myProfile, this.state.myVaultPlus, null, true);
    }

    for (const entry of Object.values(this.state.friends)) {
      addRow(entry.uid, entry.profile, entry.isVaultPlus, entry.presence, false);
    }

    rows.sort((a, b) => {
      if (b.weeklySeconds !== a.weeklySeconds) return b.weeklySeconds - a.weeklySeconds;
      if (b.totalSeconds !== a.totalSeconds) return b.totalSeconds - a.totalSeconds;
      return a.username.localeCompare(b.username);
    });

    return {
      weekKey: currentWeek,
      weekRangeLabel: getCurrentWeekRangeLabel(),
      rows: rows.map((row, idx) => ({ ...row, rank: idx + 1 }))
    };
  }

  /**
   * Clears tracked playtime & site statistics for the signed-in user.
   */
  async clearTrackedStats() {
    if (!this._uid || !window.database) return;
    await window.database.ref(`profiles/${this._uid}/stats`).set({
      totalSeconds: 0,
      weeklySeconds: 0,
      weekKey: getCurrentWeekKey(),
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: ''
    });
    store.emit('social:stats-cleared');
  }
}

const socialService = new SocialService();
export default socialService;
