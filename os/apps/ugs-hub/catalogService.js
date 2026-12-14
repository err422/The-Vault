import { formatUgsTitle } from './titleFormatter.js';

export const UGS_CATALOG_URLS = [
  'https://cdn.jsdelivr.net/gh/bubbls/ugs-singlefile@main/games.js',
  'https://cdn.jsdelivr.net/gh/bubbls/ugs-singlefile@latest/game.js'
];
export const UGS_FILE_BASE = 'https://cdn.jsdelivr.net/gh/bubbls/ugs-singlefile/UGS-Files/';
export const UGS_DOC_URL = 'https://docs.google.com/document/d/1_FmH3BlSBQI7FGgAQL59-ZPe8eCxs35wel6JUyVaG8Q/';
export const UGS_DISCORD_URL = 'https://discord.gg/rmVsAqkpkA';
export const UGS_REPO_URL = 'https://github.com/bubbls/ugs-singlefile';

export const STORAGE_FAVS_KEY = 'vault_ugs_favorites_v1';
export const STORAGE_RECENT_KEY = 'vault_ugs_recent_v1';
export const SESSION_CATALOG_KEY = 'vault_ugs_catalog_cache_v1';
export const CATALOG_TTL_MS = 30 * 60 * 1000;
export const BATCH_SIZE = 84;
export const MAX_RECENT = 40;
export const BLANK_TARGET = ['about', 'blank'].join(':');

export const mountedCleanup = new WeakMap();
export const htmlCache = new Map();

export function readStoredIds(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string' && x.trim()) : [];
  } catch {
    return [];
  }
}

export function writeStoredIds(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {}
}

export function normalizeUgsFileName(raw) {
  const s = String(raw || '').trim();
  if (s.includes('.') && s.lastIndexOf('.') > 0) return s;
  return s + '.html';
}

export function getUgsFileUrl(raw) {
  return UGS_FILE_BASE + encodeURIComponent(normalizeUgsFileName(raw));
}

export function getLetterBucket(title) {
  const ch = String(title || '').trim().charAt(0).toUpperCase();
  return ch >= 'A' && ch <= 'Z' ? ch : '#';
}

export function hashHue(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 360;
}

export function getMonogram(title) {
  const words = String(title || '').replace(/[^a-zA-Z0-9\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return (words[0] || 'UG').slice(0, 2).toUpperCase();
}

export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function parseCatalogFromScriptText(scriptText) {
  // Safely extract `let files = [ ... ];` without executing third-party code.
  const startIdx = scriptText.indexOf('[');
  const endIdx = scriptText.indexOf('];');
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new Error('Could not locate UGS item list in catalog payload.');
  }
  const arraySlice = scriptText.slice(startIdx, endIdx + 1);
  // Extract quoted strings safely even if trailing commas exist in JS source.
  const entries = [];
  const seen = new Set();
  const strRegex = /"((?:\\.|[^"\\])*)"/g;
  let match;
  while ((match = strRegex.exec(arraySlice)) !== null) {
    let raw = match[1];
    try {
      raw = JSON.parse(`"${raw}"`);
    } catch {
      // keep raw string if escape decode fails
    }
    const trimmed = String(raw || '').trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    const title = formatUgsTitle(trimmed);
    entries.push({
      id: trimmed,
      title,
      letter: getLetterBucket(title),
      searchKey: `${title.toLowerCase()} ${trimmed.toLowerCase()}`,
      hue: hashHue(title)
    });
  }
  if (!entries.length) {
    throw new Error('UGS catalog was empty.');
  }
  entries.sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }));
  return entries;
}

let memoryCatalog = null;

export async function fetchUgsCatalog(forceRefresh = false) {
  if (!forceRefresh && Array.isArray(memoryCatalog) && memoryCatalog.length > 0) {
    return memoryCatalog;
  }

  if (!forceRefresh) {
    try {
      const rawCache = sessionStorage.getItem(SESSION_CATALOG_KEY);
      if (rawCache) {
        const parsed = JSON.parse(rawCache);
        if (parsed && Array.isArray(parsed.ids) && Date.now() - Number(parsed.ts || 0) < CATALOG_TTL_MS) {
          memoryCatalog = parsed.ids.map((id) => {
            const title = formatUgsTitle(id);
            return {
              id,
              title,
              letter: getLetterBucket(title),
              searchKey: `${title.toLowerCase()} ${id.toLowerCase()}`,
              hue: hashHue(title)
            };
          });
          memoryCatalog.sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }));
          return memoryCatalog;
        }
      }
    } catch {}
  }

  let lastErr = null;
  for (const url of UGS_CATALOG_URLS) {
    try {
      const res = await fetch(url, { cache: forceRefresh ? 'no-cache' : 'default' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const catalog = parseCatalogFromScriptText(text);
      memoryCatalog = catalog;
      try {
        sessionStorage.setItem(SESSION_CATALOG_KEY, JSON.stringify({
          ts: Date.now(),
          ids: catalog.map((item) => item.id)
        }));
      } catch {}
      return catalog;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Failed to load the UGS catalog from jsDelivr.');
}

const UGS_HTML_CACHE_NAME = 'vaultos-ugs-html-v1';
const UGS_MAX_DISK_CACHE = 10;
const UGS_PERF_BOOST_KEY = 'vaultos_ugs_perf_boost_v1';

export function loadUgsPerfBoost() {
  try {
    const raw = localStorage.getItem(UGS_PERF_BOOST_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function saveUgsPerfBoost(enabled) {
  try {
    localStorage.setItem(UGS_PERF_BOOST_KEY, enabled ? '1' : '0');
  } catch {}
}

export async function fetchGameHtml(gameId, { bypassCache = false } = {}) {
  const fileUrl = getUgsFileUrl(gameId);
  if (!bypassCache && htmlCache.has(gameId)) {
    return htmlCache.get(gameId);
  }

  // Check persistent Cache API so repeat launches skip multi-MB jsDelivr downloads
  if (!bypassCache && typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(UGS_HTML_CACHE_NAME);
      const cached = await cache.match(fileUrl);
      if (cached) {
        const html = await cached.text();
        if (html && html.length >= 40) {
          if (htmlCache.size >= 4) {
            const oldestKey = htmlCache.keys().next().value;
            htmlCache.delete(oldestKey);
          }
          htmlCache.set(gameId, html);
          return html;
        }
      }
    } catch {}
  }

  const res = await fetch(fileUrl, { cache: bypassCache ? 'no-cache' : 'default' });
  if (!res.ok) {
    throw new Error(`Could not download applet file (HTTP ${res.status}).`);
  }
  const html = await res.text();
  if (!html || html.length < 40) {
    throw new Error('Downloaded applet file was empty.');
  }

  // Persist to Cache API (bounded to latest 10 games)
  if (typeof caches !== 'undefined') {
    caches.open(UGS_HTML_CACHE_NAME).then(async (cache) => {
      try {
        await cache.put(fileUrl, new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
        const keys = await cache.keys();
        if (keys.length > UGS_MAX_DISK_CACHE) {
          const evict = keys.slice(0, keys.length - UGS_MAX_DISK_CACHE);
          await Promise.allSettled(evict.map((k) => cache.delete(k)));
        }
      } catch {}
    }).catch(() => {});
  }

  // Keep memory footprint bounded to last 4 played single-file games
  if (htmlCache.size >= 4) {
    const oldestKey = htmlCache.keys().next().value;
    htmlCache.delete(oldestKey);
  }
  htmlCache.set(gameId, html);
  return html;
}

// Prepend a safe in-memory Storage polyfill + optional Perf Boost runtime
// (DPR cap to 1x on Retina displays, WebGL high-performance + antialias off hint,
// and background rAF auto-pause when the UGS window is minimized/hidden).
export function wrapHtmlForSandboxedFrame(rawHtml, { perfBoost = true } = {}) {
  const boostBlock = perfBoost
    ? `try{if((window.devicePixelRatio||1)>1.15){Object.defineProperty(window,'devicePixelRatio',{get:function(){return 1;},configurable:true});}}catch(_){}try{var _origGetCtx=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,attrs){if(type==='webgl'||type==='webgl2'||type==='experimental-webgl'){var next=Object.assign({},attrs||{},{powerPreference:'high-performance',antialias:false});return _origGetCtx.call(this,type,next)||_origGetCtx.call(this,type,attrs);}return _origGetCtx.call(this,type,attrs);};}catch(_){}`
    : '';
  const pauseBlock = `try{var _paused=false,_q=[],_raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=function(cb){if(_paused){_q.push(cb);return 0;}return _raf(cb);};window.addEventListener('message',function(ev){if(!ev||!ev.data||ev.data.type!=='vault:ugs-pause')return;var next=Boolean(ev.data.paused);if(next===_paused)return;_paused=next;if(!_paused&&_q.length){var batch=_q.splice(0,_q.length);for(var i=0;i<batch.length;i++){_raf(batch[i]);}}});}catch(_){}`;
  const storageShim = `<script>(function(){function makeMemStorage(){var d=Object.create(null);return{getItem:function(k){return Object.prototype.hasOwnProperty.call(d,String(k))?d[String(k)]:null;},setItem:function(k,v){d[String(k)]=String(v);},removeItem:function(k){delete d[String(k)];},clear:function(){d=Object.create(null);},key:function(i){return Object.keys(d)[i]||null;},get length(){return Object.keys(d).length;}};}try{void window.localStorage;}catch(e){try{Object.defineProperty(window,'localStorage',{value:makeMemStorage(),configurable:true});}catch(_){}}try{void window.sessionStorage;}catch(e){try{Object.defineProperty(window,'sessionStorage',{value:makeMemStorage(),configurable:true});}catch(_){}}${boostBlock}${pauseBlock}})();<\/script>`;
  if (/<head[^>]*>/i.test(rawHtml)) {
    return rawHtml.replace(/<head[^>]*>/i, (m) => `${m}\n${storageShim}`);
  }
  return `${storageShim}\n${rawHtml}`;
}

// ---------------------------------------------------------------------------
// 3. Styles (VaultOS Obsidian aesthetic, crisp 1px borders, tabular counts)
// ---------------------------------------------------------------------------

