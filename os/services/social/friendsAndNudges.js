import store from '../../core/Store.js';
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

export function attachFriendsAndNudges(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    const desc = Object.getOwnPropertyDescriptor(_Mixin.prototype, key);
    if (desc) Object.defineProperty(TargetClass.prototype, key, desc);
  }
}
