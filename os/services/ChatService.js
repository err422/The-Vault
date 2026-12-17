/**
 * ChatService.js - Realtime Firebase RTDB chat engine for Vault Chat.
 * Handles the Public Lounge (guests read-only, slur filter, mention-only pings) and
 * private group chats / DMs (member-only, iMessage-style Force Notify through DND),
 * plus Tapbacks, reply quotes, 2.5s rate limiting, and 70-message auto-pruning.
 */

import store from '../core/Store.js';
import settingsManager from '../core/SettingsManager.js';
import notificationManager from '../core/NotificationManager.js';
import soundEngine from '../core/SoundEngine.js';
import socialService from './SocialService.js';

export const PUBLIC_ROOM_ID = 'public_lounge';
export const MAX_ROOM_MESSAGES = 70;
export const MAX_MESSAGE_LEN = 400;
export const RATE_LIMIT_MS = 2500;
export const TAPBACK_EMOJIS = ['❤️', '😂', '🔥', '👍', '💀', '👑'];

const MUTED_ROOMS_KEY = 'vault_chat_muted_rooms_v1';

// Slur-only filter for Public Lounge (private group chats are unfiltered).
// Base64-encoded so the repo isn't full of raw slurs if someone peeks at GitHub.
const SLUR_TOKENS_B64 = [
  'bmlnZ2Vy', 'bmlnZ2E=', 'ZmFnZ290', 'ZmFnZw==', 'cmV0YXJk', 'a2lrZQ==', 'Y2hpbms=', 'd2V0YmFjaw==', 'c3BpYw==', 'dHJhbm55'
];
const SLUR_WORDS = SLUR_TOKENS_B64.map((b) => {
  try { return atob(b); } catch { return ''; }
}).filter(Boolean);

export function containsPublicSlur(text) {
  const normalized = String(text || '')
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/@/g, 'a')
    .replace(/[^a-z\s]/g, '');
  const squashed = normalized.replace(/(.)\1{2,}/g, '$1$1');
  for (const w of SLUR_WORDS) {
    if (normalized.includes(w) || squashed.includes(w)) return true;
  }
  return false;
}

function loadMutedRooms() {
  try {
    const raw = JSON.parse(localStorage.getItem(MUTED_ROOMS_KEY) || '[]');
    return new Set(Array.isArray(raw) ? raw : []);
  } catch {
    return new Set();
  }
}

function saveMutedRooms(set) {
  try {
    localStorage.setItem(MUTED_ROOMS_KEY, JSON.stringify([...set]));
  } catch {}
}

class ChatService {
  constructor() {
    this._initialized = false;
    this._listeners = new Set();
    this._uid = null;
    this._lastSentAt = 0;
    this._activeRoomId = PUBLIC_ROOM_ID;
    this._chatWindowOpen = false;
    this._mutedRooms = loadMutedRooms();

    this._publicMsgs = [];
    this._publicPinned = null;
    this._myMute = null;
    this._privateRooms = new Map(); // roomId -> { id, meta, members, messages, unread }
    this._roomSubs = new Map();
    this._rootSubs = [];
    this._seenMsgIds = new Set();
    this._hydratedRooms = new Set();
    this._publicUnread = 0;
  }

  init() {
    if (this._initialized) return;
    this._initialized = true;

    this._attachPublicListeners();

    const syncSession = () => {
      const snap = socialService.getSnapshot();
      const nextUid = snap.isLoggedIn ? snap.uid : null;
      if (nextUid !== this._uid) {
        this._detachUserListeners();
        this._uid = nextUid;
        if (nextUid) this._attachUserListeners(nextUid);
        this._notify();
      }
    };

    socialService.subscribe(syncSession);
    syncSession();
  }

  subscribe(fn) {
    this.init();
    this._listeners.add(fn);
    try { fn(this.getSnapshot()); } catch {}
    return () => this._listeners.delete(fn);
  }

  setWindowContext({ open, activeRoomId }) {
    if (typeof open === 'boolean') this._chatWindowOpen = open;
    if (typeof activeRoomId === 'string') {
      this._activeRoomId = activeRoomId;
      this.markRoomRead(activeRoomId);
    }
    this._notify();
  }

  markRoomRead(roomId) {
    if (roomId === PUBLIC_ROOM_ID) {
      this._publicUnread = 0;
    } else {
      const r = this._privateRooms.get(roomId);
      if (r) r.unread = 0;
    }
    this._emitUnreadBadge();
  }

  isRoomMuted(roomId) {
    return this._mutedRooms.has(roomId);
  }

  toggleRoomMute(roomId) {
    if (this._mutedRooms.has(roomId)) this._mutedRooms.delete(roomId);
    else this._mutedRooms.add(roomId);
    saveMutedRooms(this._mutedRooms);
    this._notify();
  }

  getMyMuteStatus() {
    if (!this._myMute) return null;
    const until = Number(this._myMute.until) || 0;
    if (until > 0 && until < Date.now()) return null;
    return this._myMute;
  }

  getRateLimitRemainingMs() {
    return Math.max(0, RATE_LIMIT_MS - (Date.now() - this._lastSentAt));
  }

  getTotalUnread() {
    let total = this._publicUnread;
    for (const r of this._privateRooms.values()) total += r.unread || 0;
    return total;
  }

  _emitUnreadBadge() {
    store.emit('chat:unreadChanged', { count: this.getTotalUnread() });
  }

  getSnapshot() {
    const privateList = [...this._privateRooms.values()]
      .map((r) => {
        const lastMsg = r.messages[r.messages.length - 1] || null;
        return {
          id: r.id,
          name: r.meta?.name || '',
          createdBy: r.meta?.createdBy || '',
          memberUids: Object.keys(r.members || {}).filter((k) => r.members[k] === true),
          memberNames: r.meta?.memberNames || {},
          messages: r.messages,
          lastMessage: lastMsg,
          lastActivityAt: lastMsg?.createdAt || r.meta?.createdAt || 0,
          unread: r.unread || 0,
          muted: this._mutedRooms.has(r.id),
        };
      })
      .sort((a, b) => b.lastActivityAt - a.lastActivityAt);

    return {
      isLoggedIn: Boolean(this._uid),
      uid: this._uid,
      publicMessages: this._publicMsgs,
      publicPinned: this._publicPinned,
      publicUnread: this._publicUnread,
      publicMuted: this._mutedRooms.has(PUBLIC_ROOM_ID),
      privateRooms: privateList,
      myMute: this.getMyMuteStatus(),
      totalUnread: this.getTotalUnread(),
    };
  }

  _notify() {
    const snap = this.getSnapshot();
    for (const fn of this._listeners) {
      try { fn(snap); } catch {}
    }
    this._emitUnreadBadge();
  }

  _attachPublicListeners() {
    if (!window.database) return;
    const db = window.database;

    const msgRef = db.ref('chat/public/messages').orderByChild('createdAt').limitToLast(MAX_ROOM_MESSAGES);
    msgRef.on('value', (snap) => {
      const list = [];
      snap.forEach((child) => {
        const m = child.val();
        if (m && m.id && m.createdAt) list.push(m);
      });
      list.sort((a, b) => (Number(a.createdAt) - Number(b.createdAt)) || String(a.id).localeCompare(String(b.id)));

      const wasHydrated = this._hydratedRooms.has(PUBLIC_ROOM_ID);
      if (!wasHydrated) {
        for (const m of list) this._seenMsgIds.add(m.id);
        this._hydratedRooms.add(PUBLIC_ROOM_ID);
      } else {
        for (const m of list) {
          if (!this._seenMsgIds.has(m.id)) {
            this._seenMsgIds.add(m.id);
            this._handleIncomingNotification(PUBLIC_ROOM_ID, 'Public Lounge', m);
          }
        }
      }
      this._publicMsgs = list;
      this._notify();
    }, () => {});

    const pinRef = db.ref('chat/public/pinned');
    pinRef.on('value', (snap) => {
      this._publicPinned = snap.val() || null;
      this._notify();
    }, () => {});
  }

  _attachUserListeners(uid) {
    if (!window.database || !uid) return;
    const db = window.database;

    const muteRef = db.ref(`chatMutes/${uid}`);
    const onMute = (snap) => {
      this._myMute = snap.val() || null;
      this._notify();
    };
    muteRef.on('value', onMute, () => {});
    this._rootSubs.push({ ref: muteRef, event: 'value', fn: onMute });

    const roomsRef = db.ref(`chat/userRooms/${uid}`);
    const onRooms = (snap) => {
      const map = snap.val() || {};
      const activeIds = new Set(Object.keys(map).filter((id) => map[id] === true));

      for (const existingId of [...this._roomSubs.keys()]) {
        if (!activeIds.has(existingId)) {
          this._detachPrivateRoom(existingId);
        }
      }
      for (const roomId of activeIds) {
        if (!this._roomSubs.has(roomId)) {
          this._attachPrivateRoom(roomId);
        }
      }
      this._notify();
    };
    roomsRef.on('value', onRooms, () => {});
    this._rootSubs.push({ ref: roomsRef, event: 'value', fn: onRooms });
  }

  _detachUserListeners() {
    for (const s of this._rootSubs) {
      try { s.ref.off(s.event, s.fn); } catch {}
    }
    this._rootSubs = [];
    for (const id of [...this._roomSubs.keys()]) {
      this._detachPrivateRoom(id);
    }
    this._privateRooms.clear();
    this._myMute = null;
  }

  _attachPrivateRoom(roomId) {
    if (!window.database) return;
    const db = window.database;
    this._privateRooms.set(roomId, { id: roomId, meta: {}, members: {}, messages: [], unread: 0 });
    const subs = [];

    const metaRef = db.ref(`chat/rooms/${roomId}/meta`);
    const onMeta = (snap) => {
      const r = this._privateRooms.get(roomId);
      if (r) {
        r.meta = snap.val() || {};
        this._notify();
      }
    };
    metaRef.on('value', onMeta, () => {});
    subs.push({ ref: metaRef, event: 'value', fn: onMeta });

    const memRef = db.ref(`chat/rooms/${roomId}/members`);
    const onMem = (snap) => {
      const r = this._privateRooms.get(roomId);
      if (r) {
        r.members = snap.val() || {};
        this._notify();
      }
    };
    memRef.on('value', onMem, () => {});
    subs.push({ ref: memRef, event: 'value', fn: onMem });

    const msgRef = db.ref(`chat/rooms/${roomId}/messages`).orderByChild('createdAt').limitToLast(MAX_ROOM_MESSAGES);
    const onMsg = (snap) => {
      const r = this._privateRooms.get(roomId);
      if (!r) return;
      const list = [];
      snap.forEach((child) => {
        const m = child.val();
        if (m && m.id && m.createdAt) list.push(m);
      });
      list.sort((a, b) => (Number(a.createdAt) - Number(b.createdAt)) || String(a.id).localeCompare(String(b.id)));

      const wasHydrated = this._hydratedRooms.has(roomId);
      if (!wasHydrated) {
        for (const m of list) this._seenMsgIds.add(m.id);
        this._hydratedRooms.add(roomId);
      } else {
        const roomLabel = r.meta?.name || 'Private Chat';
        for (const m of list) {
          if (!this._seenMsgIds.has(m.id)) {
            this._seenMsgIds.add(m.id);
            this._handleIncomingNotification(roomId, roomLabel, m);
          }
        }
      }
      r.messages = list;
      this._notify();
    };
    msgRef.on('value', onMsg, () => {});
    subs.push({ ref: msgRef, event: 'value', fn: onMsg });

    this._roomSubs.set(roomId, subs);
  }

  _detachPrivateRoom(roomId) {
    const subs = this._roomSubs.get(roomId);
    if (subs) {
      for (const s of subs) {
        try { s.ref.off(s.event, s.fn); } catch {}
      }
      this._roomSubs.delete(roomId);
    }
    this._privateRooms.delete(roomId);
    this._hydratedRooms.delete(roomId);
  }

  _handleIncomingNotification(roomId, roomLabel, msg) {
    if (!this._uid || msg.uid === this._uid) return;
    const isViewing = this._chatWindowOpen && this._activeRoomId === roomId;
    if (isViewing && !document.hidden) return;

    const myUsername = (socialService.getSnapshot().myProfile?.username || '').toLowerCase();
    const isMention = Boolean(
      myUsername && (
        String(msg.text || '').toLowerCase().includes(`@${myUsername}`) ||
        msg.replyTo?.uid === this._uid
      )
    );
    const isPublic = roomId === PUBLIC_ROOM_ID;
    const isForce = Boolean(!isPublic && msg.forceNotify);

    // Increment unread count
    if (isPublic) {
      if (isMention) this._publicUnread += 1;
    } else {
      const r = this._privateRooms.get(roomId);
      if (r) r.unread = (r.unread || 0) + 1;
    }

    // Notification rules:
    // - Public Lounge: ONLY @mentions & replies notify.
    // - Private groups/DMs: ALL messages notify by default.
    // - Respect DND & per-room mute UNLESS forceNotify is set on a private message!
    if (isPublic && !isMention) return;
    const dnd = Boolean(settingsManager.get('dndEnabled'));
    const muted = this._mutedRooms.has(roomId);
    if ((dnd || muted) && !isForce) return;

    const preview = msg.card
      ? (msg.card.kind === 'wallpaper'
        ? `Shared wallpaper "${msg.card.name || 'Custom'}"`
        : msg.card.kind === 'casino-win'
          ? `Won ${Number(msg.card.payout || 0).toLocaleString()} VC on ${msg.card.game || 'Obsidian Casino'}`
          : msg.card.kind === 'casino-duel'
            ? `1v1 ${msg.card.game || 'Duel'} invite (${Number(msg.card.wager || 0).toLocaleString()} VC · ${msg.card.code || ''})`
            : `Invited you to ${msg.card.title || 'a game'}`)
      : String(msg.text || '').slice(0, 90);

    if (isForce) {
      try { soundEngine.playNotify?.(); } catch {}
    }

    notificationManager.notify({
      title: isForce
        ? `⚡ ${msg.displayName || msg.username} (Notify Anyway)`
        : (isPublic ? `@${msg.username} mentioned you in Public Lounge` : `${msg.displayName || msg.username} · ${roomLabel}`),
      message: preview,
      type: isForce ? 'warning' : 'info',
      forceToast: isForce,
    });
  }

  /** Send a text message (with optional replyTo, card, or private forceNotify). */
  async sendMessage(roomId, { text = '', replyTo = null, card = null, forceNotify = false } = {}) {
    if (!this._uid || !window.database) {
      throw new Error('Sign in to send messages.');
    }
    const cleanText = String(text || '').trim().slice(0, MAX_MESSAGE_LEN);
    if (!cleanText && !card) return null;

    const isPublic = roomId === PUBLIC_ROOM_ID;
    if (isPublic) {
      const mute = this.getMyMuteStatus();
      if (mute) {
        const untilText = mute.until === 0 ? 'permanently' : `until ${new Date(mute.until).toLocaleTimeString()}`;
        throw new Error(`You are muted in Public Lounge (${untilText}).`);
      }
      if (cleanText && containsPublicSlur(cleanText)) {
        throw new Error('Message blocked: slurs are not allowed in Public Lounge.');
      }
    }

    const rem = this.getRateLimitRemainingMs();
    if (rem > 0) {
      throw new Error(`Slow down — wait ${(rem / 1000).toFixed(1)}s before sending.`);
    }

    const now = Date.now();
    this._lastSentAt = now;

    // Best-effort server rate-limit stamp
    window.database.ref(`chatRateLimit/${this._uid}`).set(now).catch(() => {});

    const snap = socialService.getSnapshot();
    const p = snap.myProfile || {};
    const path = isPublic ? 'chat/public/messages' : `chat/rooms/${roomId}/messages`;
    const newRef = window.database.ref(path).push();
    const msgId = newRef.key;

    const payload = {
      id: msgId,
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
      xp: Math.max(0, Number(p.stats?.xp) || 0),
      rebirths: Math.max(0, Number(p.stats?.rebirths) || 0),
      weeklySeconds: Math.max(0, Number(p.stats?.weeklySeconds) || 0),
      totalSeconds: Math.max(0, Number(p.stats?.totalSeconds) || 0),
      currentStreak: Math.max(0, Number(p.stats?.currentStreak) || 0),
      isVaultPlus: Boolean(snap.myVaultPlus),
      isAdmin: Boolean(snap.myIsAdmin),
      profileVisibility: p.privacy?.profileVisibility || 'friends',
      text: cleanText,
      createdAt: window.firebase?.database?.ServerValue?.TIMESTAMP || now,
    };

    if (replyTo && replyTo.id) {
      payload.replyTo = {
        id: replyTo.id,
        uid: replyTo.uid || '',
        username: String(replyTo.username || '').slice(0, 30),
        displayName: String(replyTo.displayName || replyTo.username || '').slice(0, 40),
        text: String(replyTo.text || '').slice(0, 90),
      };
    }
    if (card && typeof card === 'object') {
      payload.card = card;
    }
    if (!isPublic && forceNotify) {
      payload.forceNotify = true;
    }

    await newRef.set(payload);

    // Auto-prune room to latest 70 messages
    this._pruneRoom(roomId).catch(() => {});
    return payload;
  }

  async _pruneRoom(roomId) {
    if (!window.database) return;
    const path = roomId === PUBLIC_ROOM_ID ? 'chat/public/messages' : `chat/rooms/${roomId}/messages`;
    const snap = await window.database.ref(path).orderByChild('createdAt').once('value');
    const val = snap.val();
    if (!val) return;
    const sorted = Object.values(val)
      .filter((m) => m && m.id && m.createdAt)
      .sort((a, b) => (Number(a.createdAt) - Number(b.createdAt)) || String(a.id).localeCompare(String(b.id)));
    if (sorted.length <= MAX_ROOM_MESSAGES) return;
    const toRemove = sorted.slice(0, sorted.length - MAX_ROOM_MESSAGES);
    await Promise.allSettled(
      toRemove.map((m) => window.database.ref(`${path}/${m.id}`).remove())
    );
  }

  async toggleReaction(roomId, msgId, emoji) {
    if (!this._uid || !window.database || !TAPBACK_EMOJIS.includes(emoji)) return;
    const path = roomId === PUBLIC_ROOM_ID
      ? `chat/public/messages/${msgId}/reactions/${emoji}/${this._uid}`
      : `chat/rooms/${roomId}/messages/${msgId}/reactions/${emoji}/${this._uid}`;
    const ref = window.database.ref(path);
    const snap = await ref.once('value');
    if (snap.exists()) await ref.remove();
    else await ref.set(true);
  }

  async deleteMessage(roomId, msgId) {
    if (!this._uid || !window.database) return;
    const path = roomId === PUBLIC_ROOM_ID
      ? `chat/public/messages/${msgId}`
      : `chat/rooms/${roomId}/messages/${msgId}`;
    await window.database.ref(path).remove();
  }

  /** Create a new Private Group Chat or 1-on-1 DM. */
  async createPrivateRoom({ name = '', members = [] }) {
    if (!this._uid || !window.database) throw new Error('Sign in to create a chat.');
    const myProfile = socialService.getSnapshot().myProfile;
    const roomRef = window.database.ref('chat/rooms').push();
    const roomId = roomRef.key;

    const memberMap = { [this._uid]: true };
    const memberNames = { [this._uid]: myProfile?.displayName || myProfile?.username || 'You' };
    for (const m of members) {
      if (m && m.uid && m.uid !== this._uid) {
        memberMap[m.uid] = true;
        memberNames[m.uid] = m.displayName || m.username || 'User';
      }
    }
    const otherNames = Object.entries(memberNames)
      .filter(([id]) => id !== this._uid)
      .map(([, n]) => n);
    const resolvedName = String(name || '').trim().slice(0, 40)
      || (otherNames.length === 1 ? otherNames[0] : otherNames.slice(0, 3).join(', '))
      || 'New Group';

    await roomRef.set({
      meta: {
        name: resolvedName,
        createdBy: this._uid,
        createdAt: Date.now(),
        memberNames,
      },
      members: memberMap,
    });

    // Register room under each member's userRooms index
    await Promise.allSettled(
      Object.keys(memberMap).map((uid) =>
        window.database.ref(`chat/userRooms/${uid}/${roomId}`).set(true)
      )
    );

    return roomId;
  }

  async addMemberToRoom(roomId, userObj) {
    if (!this._uid || !window.database || !userObj?.uid) return;
    await window.database.ref(`chat/rooms/${roomId}/members/${userObj.uid}`).set(true);
    await window.database.ref(`chat/rooms/${roomId}/meta/memberNames/${userObj.uid}`).set(userObj.displayName || userObj.username || 'User');
    await window.database.ref(`chat/userRooms/${userObj.uid}/${roomId}`).set(true);
  }

  async leavePrivateRoom(roomId) {
    if (!this._uid || !window.database) return;
    await window.database.ref(`chat/userRooms/${this._uid}/${roomId}`).remove();
    await window.database.ref(`chat/rooms/${roomId}/members/${this._uid}`).remove().catch(() => {});
  }

  /** Admin-only: mute a user in Public Lounge (durationMs = 0 for permanent). */
  async adminMuteUser(targetUid, durationMs) {
    if (!socialService.getSnapshot().myIsAdmin || !window.database || !targetUid) {
      throw new Error('Admin permissions required.');
    }
    const by = socialService.getSnapshot().myProfile?.username || 'admin';
    const until = durationMs > 0 ? Date.now() + durationMs : 0;
    await window.database.ref(`chatMutes/${targetUid}`).set({
      until,
      by,
      createdAt: Date.now(),
    });
  }

  async adminUnmuteUser(targetUid) {
    if (!socialService.getSnapshot().myIsAdmin || !window.database || !targetUid) return;
    await window.database.ref(`chatMutes/${targetUid}`).remove();
  }

  async adminSetPinned(text) {
    if (!socialService.getSnapshot().myIsAdmin || !window.database) return;
    const clean = String(text || '').trim().slice(0, 280);
    if (!clean) {
      await window.database.ref('chat/public/pinned').remove();
    } else {
      await window.database.ref('chat/public/pinned').set({
        text: clean,
        by: socialService.getSnapshot().myProfile?.username || 'admin',
        updatedAt: Date.now(),
      });
    }
  }
}

const chatService = new ChatService();
export default chatService;
