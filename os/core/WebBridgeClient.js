/**
 * WebBridgeClient.js - HMAC-SHA256 challenge-response bridge over postMessage (`cp-reader`).
 * Shared by Vault Browser and WebAppHost so embedded frames can verify the parent
 * without maintaining a brittle hardcoded origin allowlist.
 * Handshake: hello -> challenge -> proof -> ready -> go / urlchange.
 */

import {
  BRIDGE_CHANNEL,
  BRIDGE_CONTEXT,
  BRIDGE_HANDSHAKE_KEY,
  resolveWebOrigin
} from './WebEndpoints.js';
import store from './Store.js';

const encoder = new TextEncoder();

// Pure-JS SHA-256 fallback because `crypto.subtle` straight up refuses to exist
// on non-HTTPS localhost, file://, or sandboxed about:blank frames.
// Do not touch the bit-twiddling below unless you enjoy debugging crypto at 1:37 AM.

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

function sha256Bytes(msgBytes) {
  const len = msgBytes.length;
  const bitLen = len * 8;
  const paddedLen = Math.ceil((len + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(msgBytes);
  buf[len] = 0x80;

  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

function hmacSha256Js(keyStr, msgStr) {
  let keyBytes = encoder.encode(keyStr);
  if (keyBytes.length > 64) {
    keyBytes = sha256Bytes(keyBytes);
  }
  const oPad = new Uint8Array(64);
  const iPad = new Uint8Array(64);
  oPad.fill(0x5c);
  iPad.fill(0x36);
  for (let i = 0; i < keyBytes.length; i++) {
    oPad[i] ^= keyBytes[i];
    iPad[i] ^= keyBytes[i];
  }
  const msgBytes = encoder.encode(msgStr);
  const inner = new Uint8Array(64 + msgBytes.length);
  inner.set(iPad, 0);
  inner.set(msgBytes, 64);
  const innerHash = sha256Bytes(inner);

  const outer = new Uint8Array(64 + 32);
  outer.set(oPad, 0);
  outer.set(innerHash, 64);
  return bytesToHex(sha256Bytes(outer));
}

function bytesToHex(bytes) {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function randomNonceHex(byteCount = 16) {
  const arr = new Uint8Array(byteCount);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < byteCount; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(arr);
}

export async function computeBridgeHmac(keyStr, message) {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.importKey === 'function') {
      const cryptoKey = await crypto.subtle.importKey(
        'raw',
        encoder.encode(keyStr),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      );
      const sig = await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(message));
      return bytesToHex(new Uint8Array(sig));
    }
  } catch {
    // Fall through to pure-JS HMAC when subtle crypto is unavailable.
  }
  return hmacSha256Js(keyStr, message);
}

function normalizeHttpUrl(raw) {
  try {
    const parsed = new URL(String(raw || ''));
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {
    // Invalid URL
  }
  return null;
}

export const COLD_START_WARMUP_MS = 950;
export const COLD_START_RETRY_MS = 2600;

const warmedOrigins = new Set();

/**
 * Determine how long to wait before issuing the first navigation command after
 * a compatibility bridge reports `ready`. Cold origins (e.g. fresh mobile SW)
 * need a brief settle window so libcurl.wasm finishes loading inside the worker.
 */
export function getColdStartGoDelay(origin, warmedSet = warmedOrigins) {
  return warmedSet.has(origin) ? 0 : COLD_START_WARMUP_MS;
}

/**
 * Create a self-contained authenticated bridge session for an iframe.
 * Automatically drives the HMAC-SHA256 challenge-response handshake, queues
 * navigation commands until ready, guards against cold-start WASM races, and
 * cleans up all timers/listeners on destroy().
 */
export function createBridgeSession({
  iframe,
  origin,
  instanceId = null,
  onReady,
  onUrlChange,
  onError,
  onKeyRelay,
  onDevToolsMessage
}) {
  const targetOrigin = resolveWebOrigin(origin);
  let destroyed = false;
  let ready = false;
  let challengeReceived = false;
  let urlChangeReceived = false;
  let queuedUrl = null;
  let queuedShortcuts = null;
  let clientNonce = randomNonceHex(16);
  let retryTimer = null;
  let warmupGoTimer = null;
  let coldRecoveryTimer = null;
  let retryCount = 0;
  const MAX_RETRIES = 20;

  const postToFrame = (payload) => {
    if (destroyed || !iframe || !iframe.contentWindow) return;
    try {
      store.emit('bridge:packet', {
        dir: 'out',
        origin: targetOrigin,
        step: payload?.step || 'unknown',
        summary: payload?.url || (payload?.code ? `eval(${String(payload.code).slice(0, 48)})` : ''),
        ts: Date.now()
      });
      iframe.contentWindow.postMessage(payload, targetOrigin);
    } catch {
      // Frame not yet navigated or detached.
    }
  };

  const stopRetries = () => {
    if (retryTimer) {
      clearInterval(retryTimer);
      retryTimer = null;
    }
  };

  const stopNavigationTimers = () => {
    if (warmupGoTimer) {
      clearTimeout(warmupGoTimer);
      warmupGoTimer = null;
    }
    if (coldRecoveryTimer) {
      clearTimeout(coldRecoveryTimer);
      coldRecoveryTimer = null;
    }
  };

  const dispatchGo = (nextUrl, { allowColdRetry = false } = {}) => {
    if (destroyed || !ready || !nextUrl) return;
    stopNavigationTimers();
    postToFrame({
      channel: BRIDGE_CHANNEL,
      step: 'go',
      url: nextUrl
    });
    if (allowColdRetry && !urlChangeReceived) {
      // If the proxy worker threw a cold-start 500 (e.g. libcurl wasm still loading),
      // Scramjet will not emit `urlchange`. One silent retry recovers automatically.
      coldRecoveryTimer = setTimeout(() => {
        coldRecoveryTimer = null;
        if (destroyed || !ready || urlChangeReceived) return;
        warmedOrigins.add(targetOrigin);
        postToFrame({
          channel: BRIDGE_CHANNEL,
          step: 'go',
          url: nextUrl
        });
      }, COLD_START_RETRY_MS);
    }
  };

  const sendHello = () => {
    if (destroyed || ready || challengeReceived) return;
    postToFrame({
      channel: BRIDGE_CHANNEL,
      step: 'hello',
      clientNonce
    });
  };

  const startHandshake = () => {
    if (destroyed) return;
    ready = false;
    challengeReceived = false;
    urlChangeReceived = false;
    clientNonce = randomNonceHex(16);
    retryCount = 0;
    stopRetries();
    stopNavigationTimers();
    sendHello();
    retryTimer = setInterval(() => {
      if (destroyed || ready || challengeReceived || retryCount >= MAX_RETRIES) {
        stopRetries();
        return;
      }
      retryCount += 1;
      sendHello();
    }, 350);
  };

  const onIframeLoad = () => {
    if (destroyed) return;
    startHandshake();
  };

  const onMessage = async (event) => {
    if (destroyed || !iframe || event.source !== iframe.contentWindow) return;
    if (event.origin !== targetOrigin) return;

    const data = event.data;
    if (!data || typeof data !== 'object' || data.channel !== BRIDGE_CHANNEL) return;

    store.emit('bridge:packet', {
      dir: 'in',
      origin: targetOrigin,
      step: String(data.step || 'unknown'),
      summary: data.url || data.key || data.level || data.message || '',
      ts: Date.now()
    });

    if (data.step === 'challenge') {
      if (
        typeof data.clientNonce !== 'string' ||
        data.clientNonce !== clientNonce ||
        typeof data.serverNonce !== 'string' ||
        typeof data.ts !== 'number'
      ) {
        return;
      }
      challengeReceived = true;
      stopRetries();

      const payload = `${clientNonce}:${data.serverNonce}:${data.ts}:${BRIDGE_CONTEXT}`;
      const hmac = await computeBridgeHmac(BRIDGE_HANDSHAKE_KEY, payload);
      if (destroyed) return;
      postToFrame({
        channel: BRIDGE_CHANNEL,
        step: 'proof',
        clientNonce,
        hmac
      });
      return;
    }

    if (data.step === 'ready') {
      ready = true;
      challengeReceived = true;
      stopRetries();
      if (Array.isArray(queuedShortcuts)) {
        postToFrame({
          channel: BRIDGE_CHANNEL,
          step: 'config-shortcuts',
          combos: queuedShortcuts
        });
      }
      if (queuedUrl) {
        const nextUrl = queuedUrl;
        queuedUrl = null;
        const delayMs = getColdStartGoDelay(targetOrigin);
        if (delayMs > 0) {
          stopNavigationTimers();
          warmupGoTimer = setTimeout(() => {
            warmupGoTimer = null;
            warmedOrigins.add(targetOrigin);
            dispatchGo(nextUrl, { allowColdRetry: true });
          }, delayMs);
        } else {
          dispatchGo(nextUrl, { allowColdRetry: false });
        }
      } else {
        warmedOrigins.add(targetOrigin);
      }
      if (typeof onReady === 'function') {
        onReady();
      }
      return;
    }

    if (data.step === 'urlchange' && typeof data.url === 'string') {
      urlChangeReceived = true;
      warmedOrigins.add(targetOrigin);
      if (coldRecoveryTimer) {
        clearTimeout(coldRecoveryTimer);
        coldRecoveryTimer = null;
      }
      if (typeof onUrlChange === 'function') {
        onUrlChange({
          url: data.url,
          title: typeof data.title === 'string' ? data.title : ''
        });
      }
      return;
    }

    if (data.step === 'keyrelay') {
      const relayPayload = { ...data, instanceId };
      if (typeof onKeyRelay === 'function') {
        onKeyRelay(relayPayload);
      }
      store.emit('bridge:keyrelay', relayPayload);
      return;
    }

    if (typeof data.step === 'string' && data.step.startsWith('devtools:')) {
      if (typeof onDevToolsMessage === 'function') {
        onDevToolsMessage(data);
      }
      return;
    }

    if (data.step === 'error') {
      stopNavigationTimers();
      if (typeof onError === 'function') {
        onError(typeof data.message === 'string' ? data.message : 'Unable to load content.');
      }
    }
  };

  iframe.addEventListener('load', onIframeLoad);
  window.addEventListener('message', onMessage);

  const unsubShortcuts = store.on('shortcuts:updated', ({ combos }) => {
    if (destroyed || !Array.isArray(combos)) return;
    queuedShortcuts = combos;
    if (ready) {
      postToFrame({
        channel: BRIDGE_CHANNEL,
        step: 'config-shortcuts',
        combos
      });
    }
  });

  return {
    origin: targetOrigin,
    isReady() {
      return ready;
    },
    hasChallenge() {
      return challengeReceived;
    },
    go(url) {
      const safeUrl = normalizeHttpUrl(url);
      if (!safeUrl || destroyed) return false;
      if (ready) {
        if (warmupGoTimer) {
          clearTimeout(warmupGoTimer);
          warmupGoTimer = null;
          warmupGoTimer = setTimeout(() => {
            warmupGoTimer = null;
            warmedOrigins.add(targetOrigin);
            dispatchGo(safeUrl, { allowColdRetry: true });
          }, getColdStartGoDelay(targetOrigin));
        } else {
          dispatchGo(safeUrl, { allowColdRetry: !urlChangeReceived });
        }
      } else {
        queuedUrl = safeUrl;
      }
      return true;
    },
    syncShortcuts(combos) {
      if (!Array.isArray(combos) || destroyed) return;
      queuedShortcuts = combos;
      if (ready) {
        postToFrame({
          channel: BRIDGE_CHANNEL,
          step: 'config-shortcuts',
          combos
        });
      }
    },
    sendDevTools(step, payload = {}) {
      if (destroyed || !ready || typeof step !== 'string') return false;
      postToFrame({
        channel: BRIDGE_CHANNEL,
        step,
        ...payload
      });
      return true;
    },
    reinitiate() {
      startHandshake();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopRetries();
      stopNavigationTimers();
      unsubShortcuts();
      iframe.removeEventListener('load', onIframeLoad);
      window.removeEventListener('message', onMessage);
      queuedUrl = null;
      queuedShortcuts = null;
    }
  };
}
