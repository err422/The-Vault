/**
 * @fileoverview WebRTC 1v1 P2P DataChannel manager for Vault Versus.
 * Uses compact Firebase RTDB signaling (`versus/rtc/$code`) for 6-character
 * room codes with automatic ICE exchange and clean teardown.
 * @module os/services/VersusPeerService
 */

import socialService from './SocialService.js';
import soundEngine from '../core/SoundEngine.js';

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function randomRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

class VersusPeerService {
  constructor() {
    this._pc = null;
    this._dc = null;
    this._rtdbSubs = [];
    this._stateListeners = new Set();
    this._msgListeners = new Set();
    this._resetState();
  }

  _resetState() {
    this._state = {
      status: 'idle', // idle | hosting | joining | connected | error
      role: null, // 'host' | 'guest' (host = Player 1, guest = Player 2)
      code: '',
      gameId: 'chess',
      peerName: '',
      myName: this._resolveMyName(),
      error: '',
    };
  }

  _resolveMyName() {
    try {
      const prof = socialService.getSnapshot()?.myProfile;
      if (prof?.displayName) return prof.displayName.slice(0, 24);
      if (prof?.username) return prof.username.slice(0, 24);
    } catch {}
    return 'Player';
  }

  _resolveUid() {
    return window.AuthCore?.currentUser?.uid || window.auth?.currentUser?.uid || null;
  }

  getSnapshot() {
    return { ...this._state };
  }

  subscribe(fn) {
    this._stateListeners.add(fn);
    try { fn(this.getSnapshot()); } catch {}
    return () => this._stateListeners.delete(fn);
  }

  onMessage(fn) {
    this._msgListeners.add(fn);
    return () => this._msgListeners.delete(fn);
  }

  _emitState() {
    const snap = this.getSnapshot();
    for (const fn of this._stateListeners) {
      try { fn(snap); } catch {}
    }
  }

  _emitMsg(msg) {
    for (const fn of this._msgListeners) {
      try { fn(msg); } catch {}
    }
  }

  _cleanupNetwork() {
    for (const s of this._rtdbSubs) {
      try { s.ref.off(s.event, s.fn); } catch {}
    }
    this._rtdbSubs = [];
    try { this._dc?.close(); } catch {}
    try { this._pc?.close(); } catch {}
    this._dc = null;
    this._pc = null;
  }

  leaveRoom() {
    const oldCode = this._state.code;
    const wasHost = this._state.role === 'host';
    this._cleanupNetwork();
    if (wasHost && oldCode && window.database) {
      window.database.ref(`versus/rtc/${oldCode}`).remove().catch(() => {});
    }
    this._resetState();
    this._emitState();
  }

  send(payload) {
    if (this._dc && this._dc.readyState === 'open') {
      try {
        this._dc.send(JSON.stringify(payload));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  _wireChannel(dc) {
    this._dc = dc;
    dc.onopen = () => {
      this._state.status = 'connected';
      this._state.error = '';
      this._state.myName = this._resolveMyName();
      this.send({ t: 'hello', name: this._state.myName, gameId: this._state.gameId });
      try { soundEngine.playUnlock(); } catch {}
      this._emitState();
    };
    dc.onclose = () => {
      if (this._state.status !== 'idle') {
        this._state.status = 'error';
        this._state.error = 'Opponent disconnected from the P2P room.';
        this._emitState();
      }
    };
    dc.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (!msg || typeof msg !== 'object') return;
        if (msg.t === 'hello') {
          this._state.peerName = String(msg.name || 'Opponent').slice(0, 24);
          this._emitState();
          return;
        }
        if (msg.t === 'switch-game' && typeof msg.gameId === 'string') {
          this._state.gameId = msg.gameId;
          this._emitState();
        }
        this._emitMsg(msg);
      } catch {}
    };
  }

  async hostRoom(gameId = 'chess') {
    this.leaveRoom();
    const db = window.database;
    const uid = this._resolveUid();
    if (!db || !uid) {
      this._state.status = 'error';
      this._state.error = 'Sign in with Firebase sync to host Online WebRTC rooms (or use Local Pass-and-Play!).';
      this._emitState();
      return { ok: false, error: this._state.error };
    }
    if (!window.RTCPeerConnection) {
      this._state.status = 'error';
      this._state.error = 'WebRTC is not supported in this browser.';
      this._emitState();
      return { ok: false, error: this._state.error };
    }

    const code = randomRoomCode();
    this._state.status = 'hosting';
    this._state.role = 'host';
    this._state.code = code;
    this._state.gameId = gameId;
    this._state.myName = this._resolveMyName();
    this._emitState();

    const pc = new window.RTCPeerConnection(ICE_CONFIG);
    this._pc = pc;
    const dc = pc.createDataChannel('vault-versus', { ordered: true });
    this._wireChannel(dc);

    const roomRef = db.ref(`versus/rtc/${code}`);
    pc.onicecandidate = (e) => {
      if (e.candidate) {
        roomRef.child('hc').push(e.candidate.toJSON()).catch(() => {});
      }
    };

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await roomRef.set({
        h: uid,
        hn: this._state.myName,
        g: gameId,
        o: { type: offer.type, sdp: offer.sdp },
        ts: Date.now(),
      });
      try { roomRef.onDisconnect().remove(); } catch {}

      const ansRef = roomRef.child('a');
      const onAns = async (s) => {
        const val = s.val();
        if (val && val.sdp && pc.signalingState === 'have-local-offer') {
          try { await pc.setRemoteDescription(new window.RTCSessionDescription(val)); } catch {}
        }
      };
      ansRef.on('value', onAns);
      this._rtdbSubs.push({ ref: ansRef, event: 'value', fn: onAns });

      const gcRef = roomRef.child('gc');
      const onGc = (s) => {
        const cand = s.val();
        if (cand) pc.addIceCandidate(new window.RTCIceCandidate(cand)).catch(() => {});
      };
      gcRef.on('child_added', onGc);
      this._rtdbSubs.push({ ref: gcRef, event: 'child_added', fn: onGc });

      return { ok: true, code };
    } catch {
      this.leaveRoom();
      this._state.status = 'error';
      this._state.error = 'Could not create online room. Check connection or try Local Pass-and-Play.';
      this._emitState();
      return { ok: false, error: this._state.error };
    }
  }

  async joinRoom(rawCode) {
    this.leaveRoom();
    const code = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) {
      this._state.status = 'error';
      this._state.error = 'Enter a valid 6-character room code.';
      this._emitState();
      return { ok: false, error: this._state.error };
    }

    const db = window.database;
    const uid = this._resolveUid();
    if (!db || !uid) {
      this._state.status = 'error';
      this._state.error = 'Sign in with Firebase sync to join Online WebRTC rooms.';
      this._emitState();
      return { ok: false, error: this._state.error };
    }
    if (!window.RTCPeerConnection) {
      this._state.status = 'error';
      this._state.error = 'WebRTC is not supported in this browser.';
      this._emitState();
      return { ok: false, error: this._state.error };
    }

    this._state.status = 'joining';
    this._state.role = 'guest';
    this._state.code = code;
    this._state.myName = this._resolveMyName();
    this._emitState();

    try {
      const roomRef = db.ref(`versus/rtc/${code}`);
      const snap = await roomRef.once('value');
      const room = snap.val();
      if (!room || !room.o?.sdp) {
        this._state.status = 'error';
        this._state.error = `Room "${code}" not found or expired.`;
        this._emitState();
        return { ok: false, error: this._state.error };
      }

      this._state.gameId = room.g || 'chess';
      this._state.peerName = room.hn || 'Host';
      this._emitState();

      const pc = new window.RTCPeerConnection(ICE_CONFIG);
      this._pc = pc;
      pc.ondatachannel = (ev) => this._wireChannel(ev.channel);
      pc.onicecandidate = (e) => {
        if (e.candidate) {
          roomRef.child('gc').push(e.candidate.toJSON()).catch(() => {});
        }
      };

      await pc.setRemoteDescription(new window.RTCSessionDescription(room.o));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await roomRef.child('a').set({ type: answer.type, sdp: answer.sdp });

      const hcRef = roomRef.child('hc');
      const onHc = (s) => {
        const cand = s.val();
        if (cand) pc.addIceCandidate(new window.RTCIceCandidate(cand)).catch(() => {});
      };
      hcRef.on('child_added', onHc);
      this._rtdbSubs.push({ ref: hcRef, event: 'child_added', fn: onHc });

      return { ok: true, code, gameId: this._state.gameId };
    } catch {
      this.leaveRoom();
      this._state.status = 'error';
      this._state.error = 'Failed to connect to room. Check code or try Local Pass-and-Play.';
      this._emitState();
      return { ok: false, error: this._state.error };
    }
  }
}

const versusPeerService = new VersusPeerService();
export default versusPeerService;
