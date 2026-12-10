/**
 * ============================================================================
 *  StudyShareService.js — Lightweight 24-Hour Ephemeral Share Codes
 * ============================================================================
 *  Generates short 6-character share codes for VaultCards flashcard decks and
 *  Vault Notes stored under `/studyShares/$code` in Firebase Realtime Database.
 *
 *  Storage Hygiene:
 *   - Strict 24-hour TTL (`expiresAt = createdAt + 86_400_000`)
 *   - Payload cap (<= 46 KB serialized JSON) enforced both client-side and
 *     in `database.rules.json`
 *   - Lazy expiration on lookup: expired codes are rejected and deleted
 *   - Opportunistic cleanup: publishing a new share code sweeps up to 15
 *     expired entries (`expiresAt < now`) so Firebase stays lightweight.
 * ============================================================================
 */

const SHARE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_PAYLOAD_CHARS = 46000;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LOCAL_FALLBACK_KEY = 'vault_local_study_shares_v1';

function generateCode(len = 6) {
  let out = '';
  const bytes = new Uint8Array(len);
  if (window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
    for (let i = 0; i < len; i++) {
      out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
  } else {
    for (let i = 0; i < len; i++) {
      out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
  }
  return out;
}

export function normalizeShareCode(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

function getCurrentUserMeta() {
  try {
    const user = window.firebase?.auth?.()?.currentUser;
    const authorName =
      window.AuthCore?.currentUsername ||
      user?.displayName ||
      user?.email?.split('@')[0] ||
      'Student';
    return { uid: user?.uid || null, authorName: String(authorName).slice(0, 32) };
  } catch {
    return { uid: null, authorName: 'Student' };
  }
}

function readLocalShares() {
  try {
    const raw = localStorage.getItem(LOCAL_FALLBACK_KEY);
    const map = raw ? JSON.parse(raw) : {};
    const now = Date.now();
    let changed = false;
    for (const [k, v] of Object.entries(map)) {
      if (!v || (v.expiresAt || 0) <= now) {
        delete map[k];
        changed = true;
      }
    }
    if (changed) localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(map));
    return map;
  } catch {
    return {};
  }
}

function writeLocalShare(code, record) {
  try {
    const map = readLocalShares();
    map[code] = record;
    localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(map));
  } catch {}
}

/**
 * Opportunistically removes up to 15 expired share records from RTDB so
 * `/studyShares` never grows unboundedly.
 */
async function pruneExpiredCloudShares() {
  if (!window.database) return;
  const { uid } = getCurrentUserMeta();
  if (!uid) return;
  try {
    const now = Date.now();
    const snap = await window.database
      .ref('studyShares')
      .orderByChild('expiresAt')
      .endAt(now)
      .limitToFirst(15)
      .once('value');
    const expired = snap?.val?.();
    if (!expired || typeof expired !== 'object') return;
    const removals = {};
    for (const key of Object.keys(expired)) {
      removals[key] = null;
    }
    if (Object.keys(removals).length > 0) {
      await window.database.ref('studyShares').update(removals);
    }
  } catch {
    // Non-fatal: index or network may be unavailable
  }
}

/**
 * Publish a flashcard deck or note and return a 6-character code valid for 24h.
 * @param {'deck'|'note'} type
 * @param {string} title
 * @param {object} dataObj
 */
export async function createStudyShare(type, title, dataObj) {
  if (!['deck', 'note'].includes(type)) {
    throw new Error('Unsupported share type.');
  }
  const cleanTitle = String(title || 'Shared Study Pack').trim().slice(0, 80) || 'Shared Study Pack';
  const payload = JSON.stringify(dataObj);
  if (payload.length > MAX_PAYLOAD_CHARS) {
    throw new Error('This item is too large for a quick share code (limit 46 KB). Try splitting it into smaller decks or notes.');
  }

  const now = Date.now();
  const expiresAt = now + SHARE_TTL_MS;
  const { uid, authorName } = getCurrentUserMeta();
  const code = generateCode(6);

  const record = {
    code,
    type,
    title: cleanTitle,
    authorName,
    authorUid: uid || 'guest',
    payload,
    createdAt: now,
    expiresAt
  };

  if (uid && window.database) {
    try {
      await window.database.ref(`studyShares/${code}`).set(record);
      // Fire-and-forget cleanup of old expired codes
      pruneExpiredCloudShares();
      return { code, expiresAt, cloud: true };
    } catch (err) {
      console.warn('[StudyShareService] Cloud share failed, falling back to local:', err?.message || err);
    }
  }

  // Local device fallback when signed out or offline
  writeLocalShare(code, record);
  return { code, expiresAt, cloud: false };
}

/**
 * Fetch and validate a 24-hour share code.
 * Automatically deletes expired codes if encountered.
 * @param {string} rawCode
 * @param {'deck'|'note'} [expectedType]
 */
export async function fetchStudyShare(rawCode, expectedType) {
  const code = normalizeShareCode(rawCode);
  if (code.length < 4) {
    throw new Error('Enter a valid 6-character share code.');
  }

  let record = null;
  let fromCloud = false;

  if (window.database) {
    try {
      const snap = await window.database.ref(`studyShares/${code}`).once('value');
      const val = snap?.val?.();
      if (val && typeof val === 'object') {
        record = val;
        fromCloud = true;
      }
    } catch {
      // Ignore and check local fallback
    }
  }

  if (!record) {
    const localMap = readLocalShares();
    if (localMap[code]) record = localMap[code];
  }

  if (!record) {
    throw new Error('Share code not found or already expired.');
  }

  if ((Number(record.expiresAt) || 0) <= Date.now()) {
    if (fromCloud && window.database) {
      window.database.ref(`studyShares/${code}`).remove().catch(() => {});
    }
    throw new Error('This share code expired after 24 hours and has been cleared.');
  }

  if (expectedType && record.type !== expectedType) {
    throw new Error(
      record.type === 'deck'
        ? 'That code is a VaultCards flashcard deck — import it inside VaultCards.'
        : 'That code is a Vault Note — import it inside Vault Notes.'
    );
  }

  let parsedPayload;
  try {
    parsedPayload = JSON.parse(record.payload);
  } catch {
    throw new Error('Shared study data was corrupted.');
  }

  return {
    code,
    type: record.type,
    title: record.title || 'Shared Study Item',
    authorName: record.authorName || 'Student',
    createdAt: record.createdAt,
    expiresAt: record.expiresAt,
    data: parsedPayload,
    cloud: fromCloud
  };
}

export function formatRemainingShareTime(expiresAt) {
  const ms = Math.max(0, (Number(expiresAt) || 0) - Date.now());
  const hrs = Math.floor(ms / 3600000);
  const mins = Math.floor((ms % 3600000) / 60000);
  if (hrs >= 1) return `${hrs}h ${mins}m left`;
  return `${Math.max(1, mins)}m left`;
}
