/**
 * ============================================================================
 *  MusicLibraryDB.js — Persistent IndexedDB Audio Store for Vault Music
 * ============================================================================
 *  Stores user-uploaded local audio files (MP3, WAV, OGG, FLAC, M4A, AAC)
 *  locally in browser IndexedDB (`vault_music_library_v1`) so uploaded tracks
 *  survive reloads without hitting localStorage's 5 MB quota.
 * ============================================================================
 */

const DB_NAME = 'vault_music_library_v1';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';

const ACCEPTED_EXT_RE = /\.(mp3|wav|ogg|flac|m4a|aac|opus|webm)$/i;
const MAX_FILE_BYTES = 120 * 1024 * 1024; // 120 MB soft guard per file

function _openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('addedAt', 'addedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open local music database.'));
  });
}

function _parseTitleAndArtist(filename) {
  const base = String(filename || 'Untitled Track')
    .replace(ACCEPTED_EXT_RE, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Support common "Artist - Track Title" naming
  const parts = base.split(/\s+[-–—]\s+/);
  if (parts.length >= 2 && parts[0].length <= 42) {
    return {
      artist: parts[0].trim() || 'Local Audio',
      title: parts.slice(1).join(' - ').trim() || base
    };
  }
  return {
    title: base || 'Untitled Track',
    artist: 'Local Audio'
  };
}

function _probeAudioDuration(blob) {
  return new Promise((resolve) => {
    let settled = false;
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    const done = (dur) => {
      if (settled) return;
      settled = true;
      try {
        audio.removeAttribute('src');
        audio.load();
      } catch {}
      try { URL.revokeObjectURL(url); } catch {}
      resolve(Number.isFinite(dur) && dur > 0 ? Math.round(dur) : 0);
    };

    const timer = setTimeout(() => done(0), 3200);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      clearTimeout(timer);
      done(audio.duration);
    };
    audio.onerror = () => {
      clearTimeout(timer);
      done(0);
    };
    audio.src = url;
  });
}

const ACCENT_CYCLE = ['#8b5cf6', '#38bdf8', '#f59e0b', '#ec4899', '#10b981', '#6366f1'];

class MusicLibraryDB {
  constructor() {
    this._dbPromise = null;
    this._objectUrls = new Map(); // id -> blobUrl
  }

  _getDb() {
    if (!this._dbPromise) {
      this._dbPromise = _openDb().catch((err) => {
        this._dbPromise = null;
        throw err;
      });
    }
    return this._dbPromise;
  }

  isSupportedFile(file) {
    if (!file) return false;
    if (typeof file.type === 'string' && file.type.startsWith('audio/')) return true;
    return ACCEPTED_EXT_RE.test(String(file.name || ''));
  }

  async listTracks() {
    try {
      const db = await this._getDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => {
          const rows = Array.isArray(req.result) ? req.result : [];
          rows.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
          resolve(rows.map((r) => ({
            id: r.id,
            source: 'local',
            title: r.title || 'Untitled Track',
            artist: r.artist || 'Local Audio',
            duration: Number(r.duration) || 0,
            sizeBytes: Number(r.sizeBytes) || 0,
            mimeType: r.mimeType || 'audio/mpeg',
            formatLabel: r.formatLabel || 'AUDIO',
            accent: r.accent || '#8b5cf6',
            artwork: '',
            addedAt: r.addedAt || Date.now(),
            isLive: false
          })));
        };
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn('[MusicLibraryDB] Could not list local tracks:', err);
      return [];
    }
  }

  async addFiles(fileList) {
    const files = Array.from(fileList || []);
    const added = [];
    const errors = [];

    if (!files.length) return { added, errors };

    let db;
    try {
      db = await this._getDb();
    } catch (err) {
      return { added, errors: [err.message || 'Local storage unavailable.'] };
    }

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!this.isSupportedFile(file)) {
        errors.push(`${file?.name || 'File'} is not a supported audio format (MP3, WAV, OGG, FLAC).`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        errors.push(`${file.name} exceeds the 120 MB per-track browser limit.`);
        continue;
      }

      try {
        const { title, artist } = _parseTitleAndArtist(file.name);
        const duration = await _probeAudioDuration(file);
        const extMatch = String(file.name || '').match(ACCEPTED_EXT_RE);
        const formatLabel = extMatch ? extMatch[1].toUpperCase() : 'AUDIO';
        const id = `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
        const accent = ACCENT_CYCLE[(title.length + i) % ACCENT_CYCLE.length];

        const record = {
          id,
          title: title.slice(0, 96),
          artist: artist.slice(0, 64),
          duration,
          sizeBytes: file.size,
          mimeType: file.type || 'audio/mpeg',
          formatLabel,
          accent,
          addedAt: Date.now(),
          blob: file
        };

        await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(record);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });

        added.push({
          id: record.id,
          source: 'local',
          title: record.title,
          artist: record.artist,
          duration: record.duration,
          sizeBytes: record.sizeBytes,
          mimeType: record.mimeType,
          formatLabel: record.formatLabel,
          accent: record.accent,
          artwork: '',
          addedAt: record.addedAt,
          isLive: false
        });
      } catch (err) {
        errors.push(`Could not import ${file.name}: ${err.message || 'Storage error'}`);
      }
    }

    return { added, errors };
  }

  async getTrackObjectUrl(trackId) {
    if (!trackId) return null;
    if (this._objectUrls.has(trackId)) {
      return this._objectUrls.get(trackId);
    }

    try {
      const db = await this._getDb();
      const record = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(trackId);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });

      if (!record || !record.blob) return null;
      const url = URL.createObjectURL(record.blob);
      this._objectUrls.set(trackId, url);
      return url;
    } catch (err) {
      console.warn('[MusicLibraryDB] Could not load blob for track:', trackId, err);
      return null;
    }
  }

  async deleteTrack(trackId) {
    if (!trackId) return false;
    if (this._objectUrls.has(trackId)) {
      try { URL.revokeObjectURL(this._objectUrls.get(trackId)); } catch {}
      this._objectUrls.delete(trackId);
    }

    try {
      const db = await this._getDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(trackId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return true;
    } catch (err) {
      console.warn('[MusicLibraryDB] Delete failed:', err);
      return false;
    }
  }
}

const musicLibraryDB = new MusicLibraryDB();
export default musicLibraryDB;
