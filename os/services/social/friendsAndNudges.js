/**
 * friendsAndNudges.js - Mixin attached to SocialService for profile updates, friend requests,
 * nudges/invites, public leaderboard sync, and weekly reward auto-claiming.
 * Keep the Firebase permission fallbacks intact; RTDB rules have bitten us here more than once.
 */
import store from '../../core/Store.js';
import notificationManager from '../../core/NotificationManager.js';
import { normalizeAvatarId, normalizeAvatarFrame } from '../../ui/IconRegistry.js';
import {
  DEFAULT_PRIVACY,
  NUDGE_COOLDOWN_MS,
  VALID_ACCENTS,
  normalizeBannerValue,
  isSafeHttpUrl,
  sanitizeFirebaseKey,
  getCurrentWeekKey,
  getCurrentWeekRangeLabel,
  isPresenceOnline
} from './profilePresets.js';
import { normalizeProfile } from './profileNormalization.js';
import {
  LEVEL_50_TOTAL_XP,
  WEEKLY_RANK_REWARDS,
  getPreviousWeekKey,
  NAME_STYLES,
  PROFILE_TITLES,
  PROFILE_TAGS,
  CARD_EFFECTS,
  isCosmeticUnlocked,
} from './progressionAndCosmetics.js';

class _Mixin {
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
    const isAdmin = Boolean(this.state.myIsAdmin);
    if (typeof patch.nameColor === 'string') {
      const styleObj = NAME_STYLES.find((s) => s.id === patch.nameColor);
      if (styleObj && isCosmeticUnlocked(styleObj, current, isAdmin)) {
        updates.nameColor = styleObj.id;
      }
    }
    if (typeof patch.title === 'string') {
      const titleObj = PROFILE_TITLES.find((t) => t.id === patch.title);
      if (titleObj && isCosmeticUnlocked(titleObj, current, isAdmin)) {
        updates.title = titleObj.id;
      }
    }
    if (Array.isArray(patch.tags)) {
      const cleanTags = patch.tags
        .map((id) => PROFILE_TAGS.find((t) => t.id === id))
        .filter((t) => t && isCosmeticUnlocked(t, current, isAdmin))
        .map((t) => t.id)
        .slice(0, 3);
      updates.tags = cleanTags.length > 0 ? cleanTags : null;
    }
    if (typeof patch.crewTag === 'string') {
      updates.crewTag = patch.crewTag.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4);
    }
    if (typeof patch.cardEffect === 'string') {
      const fxObj = CARD_EFFECTS.find((c) => c.id === patch.cardEffect);
      if (fxObj && isCosmeticUnlocked(fxObj, current, isAdmin)) {
        updates.cardEffect = fxObj.id;
      }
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
        showSites: typeof patch.privacy.showSites === 'boolean' ? patch.privacy.showSites : current.privacy.showSites,
        showOnLeaderboard: typeof patch.privacy.showOnLeaderboard === 'boolean'
          ? patch.privacy.showOnLeaderboard
          : (current.privacy.showOnLeaderboard !== false)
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
    // Also bump `_rev` so other devices know to pull fresh identity/cosmetics on next boot.
    const webosMirror = { _rev: Date.now() };
    if (updates.avatar) webosMirror.avatar = updates.avatar;
    if (updates.avatarFrame !== undefined) webosMirror.avatarFrame = updates.avatarFrame;
    if (updates.banner !== undefined) webosMirror.banner = updates.banner;
    if (updates.displayName) webosMirror.displayName = updates.displayName;
    window.database.ref(`users/${this._uid}/webos`).update(webosMirror).catch(() => {});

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
      this.syncMyLeaderboardEntry(this.state.myProfile).catch(() => {});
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
        banner: profile.banner || 'nebula',
        accentColor: profile.accentColor,
        nameColor: profile.nameColor || 'default',
        title: profile.title || 'none',
        tags: Array.isArray(profile.tags) ? profile.tags : [],
        crewTag: profile.crewTag || '',
        cardEffect: profile.cardEffect || 'none',
        xp: Math.max(0, Number(stats.xp) || 0),
        rebirths: Math.max(0, Number(stats.rebirths) || 0),
        rewards: profile.rewards || { champWins: 0, top5Finishes: 0, top10Finishes: 0, lastReigningWeek: '' },
        profileVisibility: profile.privacy?.profileVisibility || 'friends',
        isVaultPlus: !!isVaultPlus,
        isAdmin: isSelf ? Boolean(this.state.myIsAdmin) : false,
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
   * Syncs (or removes) the signed-in user's slim public entry on /leaderboard/weekly/$weekKey/$uid.
   */
  async syncMyLeaderboardEntry(profileOverride = null) {
    if (!this._uid || !window.database) return;
    const p = profileOverride || this.state.myProfile;
    if (!p) return;
    const weekKey = getCurrentWeekKey();
    const ref = window.database.ref(`leaderboard/weekly/${weekKey}/${this._uid}`);

    if (p.privacy?.showOnLeaderboard === false) {
      await ref.remove().catch(() => {});
      return;
    }

    const stats = p.stats || {};
    const weeklySeconds = stats.weekKey === weekKey ? Math.min(604800, Math.max(0, Number(stats.weeklySeconds) || 0)) : 0;
    const gamesArr = Object.values(stats.games || {}).sort((a, b) => (b.seconds || 0) - (a.seconds || 0));
    const sitesArr = Object.values(stats.sites || {}).sort((a, b) => (b.seconds || 0) - (a.seconds || 0));
    const topItem = (gamesArr[0]?.title || sitesArr[0]?.title || '—').slice(0, 60);
    const rewards = p.rewards || {};

    await ref.set({
      uid: this._uid,
      username: p.username || 'user',
      displayName: p.displayName || p.username || 'Vault User',
      avatar: p.avatar || 'av_cipher',
      avatarFrame: p.avatarFrame || 'none',
      banner: p.banner || 'nebula',
      accentColor: p.accentColor || '#8b5cf6',
      nameColor: p.nameColor || 'default',
      title: p.title || 'none',
      tags: Array.isArray(p.tags) ? p.tags.slice(0, 3) : [],
      crewTag: p.crewTag || '',
      cardEffect: p.cardEffect || 'none',
      weeklySeconds,
      totalSeconds: Math.max(0, Number(stats.totalSeconds) || 0),
      currentStreak: Math.max(0, Number(stats.currentStreak) || 0),
      xp: Math.max(0, Math.floor(Number(stats.xp) || 0)),
      rebirths: Math.max(0, Math.floor(Number(stats.rebirths) || 0)),
      champWins: Math.max(0, Math.floor(Number(rewards.champWins) || 0)),
      top5Finishes: Math.max(0, Math.floor(Number(rewards.top5Finishes) || 0)),
      top10Finishes: Math.max(0, Math.floor(Number(rewards.top10Finishes) || 0)),
      lastReigningWeek: rewards.lastReigningWeek || '',
      isVaultPlus: Boolean(this.state.myVaultPlus),
      isAdmin: Boolean(this.state.myIsAdmin),
      profileVisibility: p.privacy?.profileVisibility || 'friends',
      topItem,
      updatedAt: Date.now()
    }).catch(() => {});
  }

  /**
   * Fetches the site-wide weekly leaderboard: Top 10 + 11th row for self if outside Top 10,
   * plus previous week's Reigning Champion UID.
   */
  async fetchGlobalWeeklyLeaderboard() {
    const currentWeek = getCurrentWeekKey();
    const prevWeek = getPreviousWeekKey();
    const fallback = {
      weekKey: currentWeek,
      prevWeekKey: prevWeek,
      weekRangeLabel: getCurrentWeekRangeLabel(),
      top10: [],
      selfRow: null,
      reigningChampUid: null,
      totalPlayers: 0,
      optedIn: this.state.myProfile?.privacy?.showOnLeaderboard !== false,
    };
    if (!window.database || !this._uid) return fallback;

    try {
      const [curSnap, prevSnap] = await Promise.all([
        window.database.ref(`leaderboard/weekly/${currentWeek}`).orderByChild('weeklySeconds').once('value'),
        window.database.ref(`leaderboard/weekly/${prevWeek}`).orderByChild('weeklySeconds').limitToLast(1).once('value').catch(() => null),
      ]);

      let reigningChampUid = null;
      if (prevSnap && prevSnap.exists()) {
        const prevVal = prevSnap.val() || {};
        const topPrev = Object.values(prevVal).sort((a, b) => (b.weeklySeconds || 0) - (a.weeklySeconds || 0))[0];
        if (topPrev && (topPrev.weeklySeconds || 0) > 0) reigningChampUid = topPrev.uid;
      }

      const rawMap = curSnap.val() || {};
      const all = Object.values(rawMap)
        .filter((e) => e && typeof e === 'object' && e.uid)
        .map((e) => {
          const isSelf = e.uid === this._uid;
          const friendEntry = this.state.friends?.[e.uid];
          const presence = friendEntry?.presence;
          return {
            uid: e.uid,
            username: String(e.username || 'user'),
            displayName: String(e.displayName || e.username || 'Vault User'),
            avatar: e.avatar || 'av_cipher',
            avatarFrame: e.avatarFrame || 'none',
            banner: e.banner || 'nebula',
            accentColor: e.accentColor || '#8b5cf6',
            nameColor: e.nameColor || 'default',
            title: e.title || 'none',
            tags: Array.isArray(e.tags) ? e.tags : (e.tags && typeof e.tags === 'object' ? Object.values(e.tags) : []),
            crewTag: String(e.crewTag || ''),
            cardEffect: e.cardEffect || 'none',
            weeklySeconds: Math.max(0, Number(e.weeklySeconds) || 0),
            totalSeconds: Math.max(0, Number(e.totalSeconds) || 0),
            currentStreak: Math.max(0, Number(e.currentStreak) || 0),
            xp: Math.max(0, Number(e.xp) || 0),
            rebirths: Math.max(0, Number(e.rebirths) || 0),
            rewards: {
              champWins: Math.max(0, Number(e.champWins) || 0),
              top5Finishes: Math.max(0, Number(e.top5Finishes) || 0),
              top10Finishes: Math.max(0, Number(e.top10Finishes) || 0),
              lastReigningWeek: e.lastReigningWeek || '',
            },
            isVaultPlus: Boolean(e.isVaultPlus),
            isAdmin: Boolean(e.isAdmin),
            isReigningChamp: Boolean(reigningChampUid && e.uid === reigningChampUid),
            profileVisibility: e.profileVisibility || 'friends',
            topItem: e.topItem || '—',
            isSelf,
            isFriend: Boolean(friendEntry),
            online: isSelf ? true : isPresenceOnline(presence),
            presence: isPresenceOnline(presence) ? presence : null,
          };
        });

      all.sort((a, b) => {
        if (b.weeklySeconds !== a.weeklySeconds) return b.weeklySeconds - a.weeklySeconds;
        if (b.totalSeconds !== a.totalSeconds) return b.totalSeconds - a.totalSeconds;
        return a.username.localeCompare(b.username);
      });

      const ranked = all.map((row, idx) => ({ ...row, rank: idx + 1 }));
      this._cachedGlobalBoard = ranked;

      const top10 = ranked.slice(0, 10);
      const selfRow = ranked.find((r) => r.isSelf) || null;

      return {
        ...fallback,
        top10,
        selfRow,
        reigningChampUid,
        totalPlayers: ranked.length,
      };
    } catch (err) {
      console.warn('[SocialService] Global leaderboard fetch failed:', err?.message || err);
      return fallback;
    }
  }

  /**
   * Admin-only one-click backfill: populates /leaderboard/weekly/$currentWeek
   * from all existing opted-in /profiles accounts so the Top 10 isn't empty
   * before other users log in again.
   */
  async adminBackfillGlobalLeaderboard() {
    if (!this._uid || !window.database || !this.state.myIsAdmin) {
      throw new Error('Admin permissions required.');
    }
    const weekKey = getCurrentWeekKey();

    // Try reading /profiles directly; if /profiles root .read isn't published yet,
    // fall back to /usernames -> per-uid /profiles/$uid reads (which admins can always read).
    let profiles = null;
    try {
      const profilesSnap = await window.database.ref('profiles').once('value');
      profiles = profilesSnap.val() || {};
    } catch {
      const usernamesSnap = await window.database.ref('usernames').once('value');
      const unameMap = usernamesSnap.val() || {};
      const uids = [...new Set(Object.values(unameMap).filter((v) => typeof v === 'string'))];
      profiles = {};
      const results = await Promise.allSettled(
        uids.map((uid) => window.database.ref(`profiles/${uid}`).once('value').then((s) => [uid, s.val()]))
      );
      for (const r of results) {
        if (r.status === 'fulfilled' && r.value[1]) {
          profiles[r.value[0]] = r.value[1];
        }
      }
    }

    const usersSnap = await window.database.ref('users').once('value').catch(() => null);
    const users = usersSnap?.val() || {};
    const entries = [];

    for (const [uid, raw] of Object.entries(profiles)) {
      if (!raw || typeof raw !== 'object') continue;
      if (raw.privacy && raw.privacy.showOnLeaderboard === false) continue;
      const p = normalizeProfile(raw, uid, raw.username || 'user');
      const stats = p.stats || {};
      const weeklySeconds = stats.weekKey === weekKey
        ? Math.min(604800, Math.max(0, Math.floor(Number(stats.weeklySeconds) || 0)))
        : 0;
      const gamesArr = Object.values(stats.games || {}).sort((a, b) => (b.seconds || 0) - (a.seconds || 0));
      const sitesArr = Object.values(stats.sites || {}).sort((a, b) => (b.seconds || 0) - (a.seconds || 0));
      const topItem = (gamesArr[0]?.title || sitesArr[0]?.title || '—').slice(0, 60);
      const rewards = p.rewards || {};
      const userRec = users[uid] || {};

      entries.push([uid, {
        uid,
        username: String(p.username || 'user').trim().slice(0, 30) || 'user',
        displayName: String(p.displayName || p.username || 'Vault User').trim().slice(0, 40) || 'Vault User',
        avatar: p.avatar || 'av_cipher',
        avatarFrame: p.avatarFrame || 'none',
        banner: p.banner || 'nebula',
        accentColor: p.accentColor || '#8b5cf6',
        nameColor: p.nameColor || 'default',
        title: p.title || 'none',
        tags: Array.isArray(p.tags) ? p.tags.slice(0, 3) : [],
        crewTag: p.crewTag || '',
        cardEffect: p.cardEffect || 'none',
        weeklySeconds,
        totalSeconds: Math.max(0, Math.floor(Number(stats.totalSeconds) || 0)),
        currentStreak: Math.max(0, Math.floor(Number(stats.currentStreak) || 0)),
        xp: Math.max(0, Math.floor(Number(stats.xp) || 0)),
        rebirths: Math.max(0, Math.floor(Number(stats.rebirths) || 0)),
        champWins: Math.max(0, Math.floor(Number(rewards.champWins) || 0)),
        top5Finishes: Math.max(0, Math.floor(Number(rewards.top5Finishes) || 0)),
        top10Finishes: Math.max(0, Math.floor(Number(rewards.top10Finishes) || 0)),
        lastReigningWeek: rewards.lastReigningWeek || '',
        isVaultPlus: Boolean(userRec.membership?.active === true),
        isAdmin: Boolean(userRec.admin === true),
        profileVisibility: p.privacy?.profileVisibility || 'friends',
        topItem,
        updatedAt: Date.now(),
      }]);
    }

    // Write each user's row independently so one odd legacy row never blocks the rest
    const writes = await Promise.allSettled(
      entries.map(([uid, payload]) =>
        window.database.ref(`leaderboard/weekly/${weekKey}/${uid}`).set(payload)
      )
    );
    const okCount = writes.filter((w) => w.status === 'fulfilled').length;
    if (okCount === 0 && writes.length > 0) {
      const firstErr = writes.find((w) => w.status === 'rejected')?.reason;
      throw firstErr || new Error('Permission denied writing leaderboard entries.');
    }
    return okCount;
  }

  /**
   * Auto-claims previous week's Top 5 / Top 10 rewards on Monday rollover.
   */
  async checkAndClaimWeeklyRewards() {
    if (!this._uid || !window.database || !this.state.myProfile) return null;
    const prevWeek = getPreviousWeekKey();
    const curRewards = this.state.myProfile.rewards || {};
    if (curRewards.claimedWeeks && curRewards.claimedWeeks[prevWeek]) return null;

    try {
      const snap = await window.database.ref(`leaderboard/weekly/${prevWeek}`).orderByChild('weeklySeconds').once('value');
      const rawMap = snap.val();
      if (!rawMap) return null;

      const sorted = Object.values(rawMap)
        .filter((e) => e && e.uid && (Number(e.weeklySeconds) || 0) > 0)
        .sort((a, b) => (b.weeklySeconds || 0) - (a.weeklySeconds || 0));

      const myIndex = sorted.findIndex((e) => e.uid === this._uid);
      if (myIndex < 0 || myIndex >= 10) return null;

      const rank = myIndex + 1;
      const rewardDef = WEEKLY_RANK_REWARDS[rank];
      if (!rewardDef) return null;

      const nextRewards = {
        champWins: (curRewards.champWins || 0) + (rank === 1 ? 1 : 0),
        top5Finishes: (curRewards.top5Finishes || 0) + (rank <= 5 ? 1 : 0),
        top10Finishes: (curRewards.top10Finishes || 0) + 1,
        lastReigningWeek: rank === 1 ? getCurrentWeekKey() : (curRewards.lastReigningWeek || ''),
      };

      await window.database.ref(`profiles/${this._uid}/rewards`).update({
        ...nextRewards,
        [`claimedWeeks/${prevWeek}`]: rank,
      });

      // Award tiered Bonus XP cleanly via transaction
      await window.database.ref(`profiles/${this._uid}/stats/xp`).transaction((cur) => {
        return Math.max(0, Math.floor(Number(cur) || 0)) + rewardDef.bonusXp;
      });

      notificationManager.notify({
        title: `Weekly Reward Claimed (#${rank})`,
        message: `${rewardDef.label}! Earned +${rewardDef.bonusXp} XP and upgraded permanent cosmetics.`,
        type: 'success',
        duration: 6500,
      });

      return { rank, ...rewardDef };
    } catch (err) {
      console.warn('[SocialService] Weekly reward claim skipped:', err?.message || err);
      return null;
    }
  }

  /**
   * Performs a Level 50 Rebirth: resets XP to 0, increments rebirths by +1,
   * unlocking Rebirth-tier cosmetics. Enforced by Firebase RTDB rules.
   */
  async performRebirth() {
    if (!this._uid || !window.database || !this.state.myProfile) {
      throw new Error('Sign in to Rebirth.');
    }
    const stats = this.state.myProfile.stats || {};
    if ((Number(stats.xp) || 0) < LEVEL_50_TOTAL_XP) {
      throw new Error('Reach Level 50 first to Rebirth.');
    }

    let newRebirths = 0;
    await window.database.ref(`profiles/${this._uid}/stats`).transaction((current) => {
      if (!current || typeof current !== 'object') return current;
      const curXp = Math.max(0, Math.floor(Number(current.xp) || 0));
      if (curXp < LEVEL_50_TOTAL_XP) return; // abort
      newRebirths = Math.min(99, Math.max(0, Math.floor(Number(current.rebirths) || 0)) + 1);
      return {
        ...current,
        xp: 0,
        rebirths: newRebirths,
      };
    });

    if (newRebirths > 0) {
      await this.syncMyLeaderboardEntry().catch(() => {});
      notificationManager.notify({
        title: `Rebirth ★${newRebirths} Unlocked!`,
        message: 'Your level reset to Lv. 1 and new Rebirth cosmetics are now unlocked in Customize.',
        type: 'success',
        duration: 6500,
      });
    }
    return newRebirths;
  }

  /**
   * Live prefix search for @usernames across /usernames + cached friends & global leaderboard.
   */
  async searchUsersByPrefix(rawQuery) {
    const q = String(rawQuery || '').replace(/^@+/, '').trim().toLowerCase();
    if (!q) return [];

    const byUid = new Map();
    const addCandidate = (item) => {
      if (!item || !item.uid) return;
      const existing = byUid.get(item.uid);
      byUid.set(item.uid, existing ? { ...existing, ...item } : item);
    };

    // 1. Instant local matches from friends + cached global leaderboard
    for (const f of Object.values(this.state.friends || {})) {
      const u = (f.profile?.username || '').toLowerCase();
      const d = (f.profile?.displayName || '').toLowerCase();
      if (u.includes(q) || d.includes(q)) {
        addCandidate({
          uid: f.uid,
          username: f.profile.username,
          displayName: f.profile.displayName,
          avatar: f.profile.avatar,
          nameColor: f.profile.nameColor,
          tags: f.profile.tags,
          isFriend: true,
        });
      }
    }
    for (const row of (this._cachedGlobalBoard || [])) {
      const u = (row.username || '').toLowerCase();
      const d = (row.displayName || '').toLowerCase();
      if (u.includes(q) || d.includes(q)) {
        addCandidate({
          uid: row.uid,
          username: row.username,
          displayName: row.displayName,
          avatar: row.avatar,
          nameColor: row.nameColor,
          tags: row.tags,
          isAdmin: row.isAdmin,
          isFriend: Boolean(this.state.friends?.[row.uid]),
        });
      }
    }

    // 2. Live Firebase RTDB prefix search on /usernames
    if (window.database && this._uid) {
      try {
        const snap = await window.database
          .ref('usernames')
          .orderByKey()
          .startAt(q)
          .endAt(`${q}\uf8ff`)
          .limitToFirst(8)
          .once('value');
        const map = snap.val() || {};
        for (const [uname, uid] of Object.entries(map)) {
          if (typeof uid === 'string') {
            addCandidate({
              uid,
              username: uname,
              displayName: byUid.get(uid)?.displayName || uname,
              avatar: byUid.get(uid)?.avatar || 'av_cipher',
              isFriend: Boolean(this.state.friends?.[uid]),
            });
          }
        }
      } catch {}
    }

    return [...byUid.values()]
      .sort((a, b) => {
        const aStarts = a.username.toLowerCase().startsWith(q) ? 0 : 1;
        const bStarts = b.username.toLowerCase().startsWith(q) ? 0 : 1;
        if (aStarts !== bStarts) return aStarts - bStarts;
        return a.username.localeCompare(b.username);
      })
      .slice(0, 8);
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

export function attachFriendsAndNudges(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    const desc = Object.getOwnPropertyDescriptor(_Mixin.prototype, key);
    if (desc) Object.defineProperty(TargetClass.prototype, key, desc);
  }
}
