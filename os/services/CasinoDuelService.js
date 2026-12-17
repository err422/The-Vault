/**
 * @fileoverview WebRTC 1v1 Friend Duel engine (`RTCPeerConnection` + `RTCDataChannel`)
 * using compact Firebase RTDB signaling (`casino/rtc/$code`) + SHA-256 commit-reveal
 * fairness verification over the P2P channel.
 * @module os/services/CasinoDuelService
 */

import casinoService from './CasinoService.js';
import socialService from './SocialService.js';
import soundEngine from '../core/SoundEngine.js';

export const DUEL_GAMES = [
  { id: 'dice',      name: 'Dice High-Roll',  desc: 'Each peer rolls 1–100 via verified P2P commit-reveal. Highest wins the pot.' },
  { id: 'coin-flip', name: 'Coin Flip Clash', desc: 'Host calls Heads, Guest calls Tails. Winner takes 2× stake.' },
  { id: 'high-low',  name: 'High Card Draw',  desc: 'Both peers draw from a shared verified deck. Highest card takes the pot.' },
  { id: 'blackjack', name: 'Blackjack Showdown', desc: 'Instant 2-card natural showdown with automatic hit-to-17 tiebreaker.' },
];

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function randomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

function randomHex(bytes = 16) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(str) {
  const buf = new TextEncoder().encode(str);
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

function hashToUnit(hex, offset = 0) {
  const slice = hex.slice(offset, offset + 8) || '00000000';
  return parseInt(slice, 16) / 0xffffffff;
}

function resolveDuelOutcome(gameId, combinedHex) {
  if (gameId === 'coin-flip') {
    const heads = hashToUnit(combinedHex, 0) < 0.5;
    return {
      winner: heads ? 'host' : 'guest',
      summary: heads ? 'Coin landed HEADS — Host wins!' : 'Coin landed TAILS — Guest wins!',
      hostDetail: 'Heads',
      guestDetail: 'Tails',
    };
  }
  if (gameId === 'high-low') {
    const ranks = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
    const suits = ['♠','♥','♦','♣'];
    const hIdx = Math.floor(hashToUnit(combinedHex, 0) * 52);
    let gIdx = Math.floor(hashToUnit(combinedHex, 8) * 52);
    if (gIdx === hIdx) gIdx = (gIdx + 1) % 52;
    const hRank = hIdx % 13;
    const gRank = gIdx % 13;
    const hCard = `${ranks[hRank]}${suits[Math.floor(hIdx / 13)]}`;
    const gCard = `${ranks[gRank]}${suits[Math.floor(gIdx / 13)]}`;
    const winner = hRank > gRank ? 'host' : gRank > hRank ? 'guest' : 'push';
    return {
      winner,
      summary: winner === 'push' ? `Tie (${hCard} vs ${gCard}) — Wagers refunded!` : `${winner === 'host' ? 'Host' : 'Guest'} wins (${hCard} vs ${gCard})!`,
      hostDetail: hCard,
      guestDetail: gCard,
    };
  }
  if (gameId === 'blackjack') {
    const drawHand = (off) => {
      const vals = [2,3,4,5,6,7,8,9,10,10,10,10,11];
      let total = vals[Math.floor(hashToUnit(combinedHex, off) * 13)] + vals[Math.floor(hashToUnit(combinedHex, off + 4) * 13)];
      let step = 8;
      while (total < 17 && step < 20) {
        total += vals[Math.floor(hashToUnit(combinedHex, off + step) * 13)];
        step += 4;
      }
      if (total > 21) total = 0; // bust
      return total;
    };
    const hScore = drawHand(0);
    const gScore = drawHand(24);
    const winner = hScore > gScore ? 'host' : gScore > hScore ? 'guest' : 'push';
    return {
      winner,
      summary: winner === 'push'
        ? `Push (${hScore || 'Bust'} vs ${gScore || 'Bust'}) — Refunded.`
        : `${winner === 'host' ? 'Host' : 'Guest'} wins (${hScore || 'Bust'} vs ${gScore || 'Bust'})!`,
      hostDetail: hScore ? String(hScore) : 'Bust',
      guestDetail: gScore ? String(gScore) : 'Bust',
    };
  }
  // Default: Dice High-Roll
  const hRoll = Math.floor(hashToUnit(combinedHex, 0) * 100) + 1;
  const gRoll = Math.floor(hashToUnit(combinedHex, 8) * 100) + 1;
  const winner = hRoll > gRoll ? 'host' : gRoll > hRoll ? 'guest' : 'push';
  return {
    winner,
    summary: winner === 'push' ? `Tied at ${hRoll}! Wagers refunded.` : `${winner === 'host' ? 'Host' : 'Guest'} rolled higher (${hRoll} vs ${gRoll})!`,
    hostDetail: `Roll ${hRoll}`,
    guestDetail: `Roll ${gRoll}`,
  };
}

class CasinoDuelService {
  constructor() {
    this._pc = null;
    this._dc = null;
    this._listeners = new Set();
    this._rtdbSubs = [];
    this._resetState();
  }

  _resetState() {
    this._state = {
      status: 'idle', // idle | hosting | joining | connected | playing | resolved | error
      role: null, // host | guest
      code: '',
      gameId: 'dice',
      wager: 100,
      peerName: '',
      myReady: false,
      peerReady: false,
      escrowed: false,
      mySeed: '',
      myHash: '',
      peerHash: '',
      peerSeed: '',
      result: null,
      fairProof: '',
      error: '',
      usingManualSignaling: false,
    };
  }

  subscribe(fn) {
    this._listeners.add(fn);
    try { fn(this.getSnapshot()); } catch {}
    return () => this._listeners.delete(fn);
  }

  getSnapshot() {
    return { ...this._state };
  }

  _emit() {
    const snap = this.getSnapshot();
    for (const fn of this._listeners) {
      try { fn(snap); } catch {}
    }
  }

  _myName() {
    const prof = socialService.getSnapshot().myProfile;
    return prof?.displayName || prof?.username || 'Player';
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
    if (this._state.escrowed && !this._state.result) {
      casinoService.refundBet(this._state.wager);
    }
    const oldCode = this._state.code;
    const wasHost = this._state.role === 'host';
    this._cleanupNetwork();
    if (wasHost && oldCode && window.database) {
      window.database.ref(`casino/rtc/${oldCode}`).remove().catch(() => {});
    }
    this._resetState();
    this._emit();
  }

  _wireChannel(dc) {
    this._dc = dc;
    dc.onopen = () => {
      this._state.status = 'connected';
      this._state.error = '';
      this._send({ t: 'hello', name: this._myName() });
      try { soundEngine.playUnlock(); } catch {}
      this._emit();
    };
    dc.onclose = () => {
      if (this._state.escrowed && !this._state.result) {
        casinoService.refundBet(this._state.wager);
        this._state.escrowed = false;
      }
      if (this._state.status !== 'idle') {
        this._state.status = 'error';
        this._state.error = 'Peer disconnected. Any locked wager was refunded.';
        this._emit();
      }
    };
    dc.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        this._handlePeerMessage(msg);
      } catch {}
    };
  }

  _send(obj) {
    if (this._dc && this._dc.readyState === 'open') {
      try { this._dc.send(JSON.stringify(obj)); } catch {}
    }
  }

  async createRoom({ gameId = 'dice', wager = 100 }) {
    this.leaveRoom();
    const snap = casinoService.getSnapshot();
    const cleanWager = Math.max(10, Math.min(snap.maxBet, Math.floor(Number(wager) || 100)));
    if (cleanWager > snap.balance) {
      this._state.status = 'error';
      this._state.error = 'Not enough Vault Chips for this duel stake.';
      this._emit();
      return { ok: false, error: this._state.error };
    }

    const code = randomCode();
    this._state.status = 'hosting';
    this._state.role = 'host';
    this._state.code = code;
    this._state.gameId = gameId;
    this._state.wager = cleanWager;
    this._emit();

    const PeerConn = window.RTCPeerConnection;
    if (!PeerConn) {
      this._state.status = 'error';
      this._state.error = 'WebRTC is not supported in this browser.';
      this._emit();
      return { ok: false, error: this._state.error };
    }
    const pc = new PeerConn(ICE_CONFIG);
    this._pc = pc;
    const dc = pc.createDataChannel('obsidian-duel', { ordered: true });
    this._wireChannel(dc);

    const db = window.database;
    if (!db || !snap.uid) {
      this._state.status = 'error';
      this._state.error = 'Sign in with Firebase sync to host WebRTC friend duels.';
      this._emit();
      return { ok: false, error: this._state.error };
    }

    const roomRef = db.ref(`casino/rtc/${code}`);
    pc.onicecandidate = (e) => {
      if (e.candidate) {
        roomRef.child('hc').push(e.candidate.toJSON()).catch(() => {});
      }
    };

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await roomRef.set({
        h: snap.uid,
        hn: this._myName().slice(0, 32),
        g: gameId,
        w: cleanWager,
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
      this._state.error = 'Could not create signaling room. Publish updated database.rules.json to enable WebRTC signaling.';
      this._emit();
      return { ok: false, error: this._state.error };
    }
  }

  async joinRoom(rawCode) {
    this.leaveRoom();
    const code = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) {
      this._state.status = 'error';
      this._state.error = 'Enter a valid 6-character duel code.';
      this._emit();
      return { ok: false, error: this._state.error };
    }

    const db = window.database;
    const snap = casinoService.getSnapshot();
    if (!db || !snap.uid) {
      this._state.status = 'error';
      this._state.error = 'Sign in to join WebRTC friend duels.';
      this._emit();
      return { ok: false, error: this._state.error };
    }

    this._state.status = 'joining';
    this._state.role = 'guest';
    this._state.code = code;
    this._emit();

    try {
      const roomRef = db.ref(`casino/rtc/${code}`);
      const roomSnap = await roomRef.once('value');
      const room = roomSnap.val();
      if (!room || !room.o?.sdp) {
        this._state.status = 'error';
        this._state.error = `Duel room "${code}" not found or expired.`;
        this._emit();
        return { ok: false, error: this._state.error };
      }

      if (room.w > snap.balance || room.w > snap.maxBet) {
        this._state.status = 'error';
        this._state.error = `This duel requires ${room.w.toLocaleString()} VC (exceeds your balance or VIP limit).`;
        this._emit();
        return { ok: false, error: this._state.error };
      }

      this._state.gameId = room.g || 'dice';
      this._state.wager = Number(room.w) || 100;
      this._state.peerName = room.hn || 'Host';
      this._emit();

      const PeerConn = window.RTCPeerConnection;
      if (!PeerConn) {
        this._state.status = 'error';
        this._state.error = 'WebRTC is not supported in this browser.';
        this._emit();
        return { ok: false, error: this._state.error };
      }
      const pc = new PeerConn(ICE_CONFIG);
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

      return { ok: true, code };
    } catch {
      this.leaveRoom();
      this._state.status = 'error';
      this._state.error = 'Failed to connect to duel room. Check code or Firebase rules.';
      this._emit();
      return { ok: false, error: this._state.error };
    }
  }

  async lockWagerAndReady() {
    if (this._state.status !== 'connected' && this._state.status !== 'resolved') return;
    if (this._state.myReady) return;

    const placed = casinoService.placeBet(this._state.wager);
    if (!placed.ok) {
      this._state.error = placed.error;
      this._emit();
      return;
    }

    const seed = randomHex(16);
    const hash = await sha256Hex(seed);
    this._state.escrowed = true;
    this._state.myReady = true;
    this._state.mySeed = seed;
    this._state.myHash = hash;
    this._state.result = null;
    this._state.fairProof = '';
    this._state.status = 'playing';
    this._send({ t: 'commit', hash });
    this._emit();
    this._checkBothCommitted();
  }

  _checkBothCommitted() {
    if (this._state.myReady && this._state.peerReady && this._state.mySeed) {
      this._send({ t: 'reveal', seed: this._state.mySeed });
      this._tryResolve();
    }
  }

  async _handlePeerMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'hello') {
      this._state.peerName = String(msg.name || 'Friend').slice(0, 32);
      this._emit();
      return;
    }
    if (msg.t === 'commit' && typeof msg.hash === 'string') {
      this._state.peerReady = true;
      this._state.peerHash = msg.hash;
      this._emit();
      this._checkBothCommitted();
      return;
    }
    if (msg.t === 'reveal' && typeof msg.seed === 'string') {
      // Verify peer didn't tamper with their committed seed
      const checkHash = await sha256Hex(msg.seed);
      if (this._state.peerHash && checkHash !== this._state.peerHash) {
        if (this._state.escrowed) {
          casinoService.refundBet(this._state.wager);
          this._state.escrowed = false;
        }
        this._state.status = 'error';
        this._state.error = 'Commit-reveal hash mismatch! Round voided and wager refunded.';
        this._emit();
        return;
      }
      this._state.peerSeed = msg.seed;
      this._tryResolve();
      return;
    }
    if (msg.t === 'rematch') {
      this._state.peerReady = false;
      this._state.peerHash = '';
      this._state.peerSeed = '';
      this._state.result = null;
      this._state.status = 'connected';
      this._emit();
    }
  }

  async _tryResolve() {
    if (!this._state.mySeed || !this._state.peerSeed || this._state.result) return;
    const hostSeed = this._state.role === 'host' ? this._state.mySeed : this._state.peerSeed;
    const guestSeed = this._state.role === 'guest' ? this._state.mySeed : this._state.peerSeed;
    const combined = await sha256Hex(`${hostSeed}:${guestSeed}:${this._state.code}`);

    const outcome = resolveDuelOutcome(this._state.gameId, combined);
    const iAmHost = this._state.role === 'host';
    const iWon = (iAmHost && outcome.winner === 'host') || (!iAmHost && outcome.winner === 'guest');
    const isPush = outcome.winner === 'push';
    const payout = isPush ? this._state.wager : iWon ? this._state.wager * 2 : 0;

    const record = casinoService.settleRound({
      game: 'duel',
      wager: this._state.wager,
      payout,
      isPush,
      duelWon: iWon,
    });

    this._state.escrowed = false;
    this._state.myReady = false;
    this._state.peerReady = false;
    this._state.mySeed = '';
    this._state.peerSeed = '';
    this._state.myHash = '';
    this._state.peerHash = '';
    this._state.status = 'resolved';
    this._state.fairProof = combined.slice(0, 16);
    this._state.result = { ...outcome, iWon, isPush, payout, record };

    try {
      if (iWon) soundEngine.playCasinoWin('big');
      else if (!isPush) soundEngine.playCasinoLose();
    } catch {}

    this._emit();
  }

  requestRematch() {
    this._state.result = null;
    this._state.status = 'connected';
    this._send({ t: 'rematch' });
    this._emit();
  }
}

const casinoDuelService = new CasinoDuelService();
export default casinoDuelService;
