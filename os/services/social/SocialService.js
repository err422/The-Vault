/**
 * SocialService.js - Real-time Firebase state hub for profiles, mutual friends,
 * incoming requests, live presence, and waves/invites.
 * Hydrates your own profile from CacheManager first so the top bar doesn't flash default grey
 * while Firebase takes its sweet time waking up.
 */
import store from '../../core/Store.js';
import notificationManager from '../../core/NotificationManager.js';
import AppRegistry from '../../core/AppRegistry.js';
import cacheManager from '../../core/CacheManager.js';
import { normalizeAvatarId, normalizeAvatarFrame } from '../../ui/IconRegistry.js';
import {
  AVATARS,
  BANNERS,
  BANNER_PATTERNS,
  ALL_BANNER_PRESETS,
  ACCENT_COLORS,
  DEFAULT_PRIVACY,
  PRESENCE_STALE_MS,
  NUDGE_TTL_MS,
  SENT_REQUESTS_STORAGE_PREFIX,
  normalizeBannerValue,
  parseBanner,
  getBannerCss,
  applyBannerToElement,
  isSafeHttpUrl,
  sanitizeFirebaseKey,
  getLocalDateKey,
  getYesterdayDateKey,
  getCurrentWeekKey,
  getCurrentWeekRangeLabel,
  formatDuration,
  formatElapsed,
  formatRelativeTime,
  isPresenceOnline
} from './profilePresets.js';
import { normalizeProfile, computeBadges } from './profileNormalization.js';
import { attachFriendsAndNudges } from './friendsAndNudges.js';
export * from './progressionAndCosmetics.js';

export {
  AVATARS,
  BANNERS,
  BANNER_PATTERNS,
  ALL_BANNER_PRESETS,
  ACCENT_COLORS,
  DEFAULT_PRIVACY,
  PRESENCE_STALE_MS,
  normalizeBannerValue,
  parseBanner,
  getBannerCss,
  applyBannerToElement,
  isSafeHttpUrl,
  sanitizeFirebaseKey,
  getLocalDateKey,
  getYesterdayDateKey,
  getCurrentWeekKey,
  getCurrentWeekRangeLabel,
  formatDuration,
  formatElapsed,
  formatRelativeTime,
  isPresenceOnline,
  normalizeProfile,
  computeBadges
};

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
      myIsAdmin: false,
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
      myIsAdmin: Boolean(this.state.myIsAdmin),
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

    // Hydrate from local compact cache first so TopMenuBar / Profile don't flash default grey
    // while Firebase is still waking up on school Wi-Fi.
    const cachedProf = cacheManager.readProfile(nextUid);
    const initialProfile = cachedProf?.profile
      ? normalizeProfile(cachedProf.profile, nextUid, nextUsername || 'user')
      : normalizeProfile(null, nextUid, nextUsername || 'user');

    this.state = {
      ready: Boolean(cachedProf?.profile),
      isLoggedIn: true,
      uid: nextUid,
      myProfile: initialProfile,
      myVaultPlus: false,
      myIsAdmin: false,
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
        cacheManager.writeProfile(uid, norm, norm.updatedAt || Date.now());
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

    // 2. Own verified Vault+ Crown leaf & Admin leaf
    this._addRootSub(db.ref(`users/${uid}/membership/active`), 'value', (snap) => {
      this.state.myVaultPlus = snap.val() === true;
      this._notify();
    });
    this._addRootSub(db.ref(`users/${uid}/admin`), 'value', (snap) => {
      this.state.myIsAdmin = snap.val() === true;
      this._notify();
      this.syncMyLeaderboardEntry?.().catch(() => {});
    });

    // Sync public weekly leaderboard entry & check previous week's auto-claim rewards
    window.setTimeout(() => {
      if (this._uid !== uid) return;
      this.syncMyLeaderboardEntry?.().catch(() => {});
      this.checkAndClaimWeeklyRewards?.().catch(() => {});
    }, 1500);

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
        message: `Join "${nudge.title || 'App'}" now — click to open in Browser.`,
        type: 'success',
        duration: 7500,
        action: () => {
          this.joinActivityUrl(nudge.url, nudge.title || 'App', 'game');
          this.dismissNudge(nudge.id);
        }
      });
    } else {
      notificationManager.notify({
        title: `@${nudge.fromUsername} waved at you!`,
        message: 'Click to open Friends & Live Activity.',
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
}

attachFriendsAndNudges(SocialService);

const socialService = new SocialService();
export default socialService;
