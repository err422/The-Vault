/**
 * unifiedCatalog.js - Merges and deduplicates the UGS standalone HTML5 archive and
 * the Zen.ggs catalog into a single fast A–Z library with per-game provider selection.
 */

import { formatUgsTitle } from '../ugs-hub/titleFormatter.js';
import {
  STORAGE_FAVS_KEY as LEGACY_UGS_FAVS_KEY,
  STORAGE_RECENT_KEY as LEGACY_UGS_RECENT_KEY,
  readStoredIds,
  getLetterBucket,
  hashHue,
  getMonogram,
} from '../ugs-hub/catalogService.js';
import {
  STORAGE_FAVS_KEY as LEGACY_ZEN_FAVS_KEY,
  STORAGE_RECENT_KEY as LEGACY_ZEN_RECENT_KEY,
  readStoredList,
} from './storage.js';

export const UNIFIED_FAVS_KEY = 'vault_activity_favorites_v2';
export const UNIFIED_RECENT_KEY = 'vault_activity_recent_v2';
export const DEFAULT_PROVIDER_KEY = 'vault_activity_default_provider_v1';
export const PER_GAME_PROVIDERS_KEY = 'vault_activity_game_providers_v1';
export const MAX_RECENT_ITEMS = 40;
export const MAX_FAVORITE_ITEMS = 80;

/**
 * Produce a canonical deduplication key so identical games across UGS and Zen.ggs
 * collapse into one catalog card (e.g. "1v1.LOL" & "1v1 LOL", "Papa's Pizzeria" & "Papas Pizzeria").
 */
export function normalizeGameKey(rawTitle) {
  let s = String(rawTitle || '').toLowerCase().trim();
  if (!s) return '';
  s = s.replace(/&/g, ' and ');
  s = s.replace(/['’`]/g, '');
  s = s.replace(/[^a-z0-9]+/g, ' ').trim();
  // Strip common archive suffixes so duplicates don't slip through
  s = s.replace(/\b(unblocked|html5|online|web|game|games)\b$/g, '').trim();
  // Normalize trailing Roman numerals 2..6 to digits
  s = s
    .replace(/\bii$/g, '2')
    .replace(/\biii$/g, '3')
    .replace(/\biv$/g, '4')
    .replace(/\bv$/g, '5')
    .replace(/\bvi$/g, '6');
  const compact = s.replace(/\s+/g, '');
  return compact || String(rawTitle || '').toLowerCase().trim();
}

function scoreDisplayTitle(title) {
  const s = String(title || '').trim();
  if (!s) return 0;
  let score = 0;
  // Prefer titles with natural casing (both upper & lower) over ALL CAPS or all lower
  if (/[A-Z]/.test(s) && /[a-z]/.test(s)) score += 3;
  // Prefer titles with apostrophes/punctuation like "Papa's Pizzeria" or "1v1.LOL"
  if (/['’.:!-]/.test(s)) score += 2;
  // Prefer spaced multi-word titles
  if (/\s/.test(s)) score += 1;
  return score;
}

function pickBestTitle(ugsTitle, zenTitle) {
  if (!ugsTitle) return zenTitle || 'Untitled';
  if (!zenTitle) return ugsTitle;
  // Zen.ggs titles are curated human strings; prefer Zen unless UGS clearly looks cleaner
  return scoreDisplayTitle(zenTitle) >= scoreDisplayTitle(ugsTitle) ? zenTitle : ugsTitle;
}

/**
 * Merge UGS items (`[{ id, title, letter, searchKey, hue }]`) and Zen.ggs items
 * (`[{ title, lower }]`) into a single deduplicated, alphabetically sorted array.
 */
export function mergeUnifiedCatalog(ugsItems = [], zenItems = []) {
  const byKey = new Map();

  for (const u of ugsItems) {
    if (!u || !u.title) continue;
    const key = normalizeGameKey(u.title);
    if (!key) continue;
    let entry = byKey.get(key);
    if (!entry) {
      entry = {
        key,
        title: u.title,
        ugs: { id: u.id, title: u.title },
        zen: null,
        searchTokens: new Set([u.title.toLowerCase(), String(u.id || '').toLowerCase(), key]),
      };
      byKey.set(key, entry);
    } else if (!entry.ugs) {
      entry.ugs = { id: u.id, title: u.title };
      entry.searchTokens.add(u.title.toLowerCase());
      entry.searchTokens.add(String(u.id || '').toLowerCase());
    }
  }

  for (const z of zenItems) {
    const rawTitle = String(z?.title || '').trim();
    if (!rawTitle) continue;
    const key = normalizeGameKey(rawTitle);
    if (!key) continue;
    const rawUrl = typeof z?.url === 'string' ? z.url.trim() : '';
    let entry = byKey.get(key);
    if (!entry) {
      entry = {
        key,
        title: rawTitle,
        ugs: null,
        zen: { title: rawTitle, lower: rawTitle.toLocaleLowerCase(), url: rawUrl },
        searchTokens: new Set([rawTitle.toLowerCase(), key]),
      };
      byKey.set(key, entry);
    } else if (!entry.zen) {
      entry.zen = { title: rawTitle, lower: rawTitle.toLocaleLowerCase(), url: rawUrl };
      entry.title = pickBestTitle(entry.ugs?.title, rawTitle);
      entry.searchTokens.add(rawTitle.toLowerCase());
    } else if (!entry.zen.url && rawUrl) {
      entry.zen.url = rawUrl;
    }
  }

  const merged = [];
  for (const entry of byKey.values()) {
    const providerCount = (entry.ugs ? 1 : 0) + (entry.zen ? 1 : 0);
    merged.push({
      key: entry.key,
      title: entry.title,
      letter: getLetterBucket(entry.title),
      hue: hashHue(entry.title),
      monogram: getMonogram(entry.title),
      searchKey: Array.from(entry.searchTokens).join(' '),
      ugs: entry.ugs,
      zen: entry.zen,
      providerCount,
    });
  }

  merged.sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }));
  return merged;
}

export function loadDefaultProvider() {
  try {
    const val = localStorage.getItem(DEFAULT_PROVIDER_KEY);
    return val === 'zen' ? 'zen' : 'ugs';
  } catch {
    return 'ugs';
  }
}

export function saveDefaultProvider(provider) {
  try {
    localStorage.setItem(DEFAULT_PROVIDER_KEY, provider === 'zen' ? 'zen' : 'ugs');
  } catch {}
}

export function loadPerGameProviders() {
  try {
    const raw = JSON.parse(localStorage.getItem(PER_GAME_PROVIDERS_KEY) || '{}');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return Object.create(null);
    const out = Object.create(null);
    for (const [k, v] of Object.entries(raw)) {
      if (v === 'ugs' || v === 'zen') out[k] = v;
    }
    return out;
  } catch {
    return Object.create(null);
  }
}

export function savePerGameProviders(map) {
  try {
    localStorage.setItem(PER_GAME_PROVIDERS_KEY, JSON.stringify(map || {}));
  } catch {}
}

export function resolveItemProvider(item, defaultProvider = 'ugs', perGameMap = null) {
  if (!item) return 'ugs';
  if (item.ugs && !item.zen) return 'ugs';
  if (item.zen && !item.ugs) return 'zen';
  const override = perGameMap?.[item.key];
  if (override === 'ugs' && item.ugs) return 'ugs';
  if (override === 'zen' && item.zen) return 'zen';
  return defaultProvider === 'zen' ? 'zen' : 'ugs';
}

export function loadMigratedFavorites() {
  const keys = new Set();
  // Unified v2 keys
  for (const k of readStoredIds(UNIFIED_FAVS_KEY)) {
    keys.add(k);
  }
  // Legacy UGS Hub IDs (e.g. "clslope")
  for (const id of readStoredIds(LEGACY_UGS_FAVS_KEY)) {
    const key = normalizeGameKey(formatUgsTitle(id));
    if (key) keys.add(key);
  }
  // Legacy Activity Hub Zen.ggs objects (`{ title, url }`)
  for (const obj of readStoredList(LEGACY_ZEN_FAVS_KEY)) {
    const key = normalizeGameKey(obj.title);
    if (key) keys.add(key);
  }
  return Array.from(keys).slice(0, MAX_FAVORITE_ITEMS);
}

export function loadMigratedRecents() {
  const seen = new Set();
  const out = [];
  const pushKey = (k) => {
    if (!k || seen.has(k)) return;
    seen.add(k);
    out.push(k);
  };
  for (const k of readStoredIds(UNIFIED_RECENT_KEY)) pushKey(k);
  for (const id of readStoredIds(LEGACY_UGS_RECENT_KEY)) pushKey(normalizeGameKey(formatUgsTitle(id)));
  for (const obj of readStoredList(LEGACY_ZEN_RECENT_KEY)) pushKey(normalizeGameKey(obj.title));
  return out.slice(0, MAX_RECENT_ITEMS);
}

export function saveUnifiedList(storageKey, keys) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(Array.from(keys || [])));
  } catch {}
}
