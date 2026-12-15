import { AVATAR_IDS } from '../../ui/IconRegistry.js';

export const AVATARS = AVATAR_IDS;

export const BANNERS = [
  { id: 'nebula',   name: 'Obsidian Violet', css: 'radial-gradient(circle at 18% 20%, rgba(139, 92, 246, 0.34), transparent 52%), linear-gradient(135deg, #161326 0%, #241942 48%, #0f111a 100%)' },
  { id: 'slate',    name: 'Carbon Slate',    css: 'radial-gradient(circle at 80% 15%, rgba(148, 163, 184, 0.18), transparent 48%), linear-gradient(135deg, #13151b 0%, #1e222b 52%, #0c0e13 100%)' },
  { id: 'midnight', name: 'Midnight Cobalt', css: 'radial-gradient(circle at 22% 24%, rgba(59, 130, 246, 0.32), transparent 52%), linear-gradient(135deg, #0d1324 0%, #172a54 50%, #0b101d 100%)' },
  { id: 'aurora',   name: 'Aurora Emerald',  css: 'radial-gradient(circle at 78% 22%, rgba(16, 185, 129, 0.28), transparent 50%), linear-gradient(135deg, #091d1c 0%, #0d3b38 50%, #0d1628 100%)' },
  { id: 'ember',    name: 'Ember Copper',    css: 'radial-gradient(circle at 24% 20%, rgba(249, 115, 22, 0.28), transparent 52%), linear-gradient(135deg, #1d120e 0%, #431d12 50%, #120d0d 100%)' },
  { id: 'crimson',  name: 'Velvet Crimson',  css: 'radial-gradient(circle at 75% 24%, rgba(244, 63, 94, 0.28), transparent 52%), linear-gradient(135deg, #1d0c16 0%, #4a1228 50%, #140e1f 100%)' },
  { id: 'cyber',    name: 'Glacier Cyan',    css: 'radial-gradient(circle at 20% 25%, rgba(6, 182, 212, 0.30), transparent 52%), linear-gradient(135deg, #091a22 0%, #0f3a4a 50%, #12172a 100%)' },
  { id: 'gold',     name: 'Brushed Amber',   css: 'radial-gradient(circle at 76% 20%, rgba(245, 158, 11, 0.26), transparent 52%), linear-gradient(135deg, #191612 0%, #3d2810 52%, #11100e 100%)' }
];

const svgDataUri = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}")`;

export const BANNER_PATTERNS = [
  {
    id: 'pat_grid',
    name: 'Tactical Grid',
    css: `${svgDataUri('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><path d="M32 0H0v32" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1"/><circle cx="0" cy="0" r="1.3" fill="rgba(255,255,255,0.16)"/></svg>')} 0 0 / 32px 32px repeat, radial-gradient(circle at 22% 18%, rgba(148,163,184,0.22), transparent 55%), linear-gradient(135deg, #12141c 0%, #1a1e29 55%, #0c0e14 100%)`
  },
  {
    id: 'pat_topo',
    name: 'Topographic',
    css: `${svgDataUri('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><path d="M-10 30 Q 30 5 60 30 T 130 30 M-10 60 Q 30 35 60 60 T 130 60 M-10 90 Q 30 65 60 90 T 130 90 M-10 120 Q 30 95 60 120 T 130 120" fill="none" stroke="rgba(255,255,255,0.085)" stroke-width="1.1"/></svg>')} 0 0 / 120px 120px repeat, radial-gradient(circle at 80% 20%, rgba(99,102,241,0.26), transparent 55%), linear-gradient(135deg, #101222 0%, #1b1d36 52%, #0c0e18 100%)`
  },
  {
    id: 'pat_prism',
    name: 'Obsidian Prism',
    css: `${svgDataUri('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><path d="M0 64 L32 0 L64 64 Z" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.075)" stroke-width="0.9"/></svg>')} 0 0 / 64px 64px repeat, radial-gradient(circle at 24% 25%, rgba(139,92,246,0.26), transparent 55%), linear-gradient(135deg, #13111f 0%, #211b36 52%, #0d0d14 100%)`
  },
  {
    id: 'pat_mesh',
    name: 'Isometric Mesh',
    css: `${svgDataUri('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="28" viewBox="0 0 48 28"><path d="M24 0 L48 14 L24 28 L0 14 Z" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="0.9"/></svg>')} 0 0 / 48px 28px repeat, radial-gradient(circle at 78% 18%, rgba(56,189,248,0.24), transparent 55%), linear-gradient(135deg, #0d1420 0%, #15253a 52%, #0a0f18 100%)`
  },
  {
    id: 'pat_circuit',
    name: 'Circuit Trace',
    css: `${svgDataUri('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><path d="M10 0 V24 L26 40 H54 M80 56 H58 L44 70 V80" fill="none" stroke="rgba(255,255,255,0.085)" stroke-width="1.1"/><circle cx="54" cy="40" r="2.2" fill="rgba(16,185,129,0.35)"/><circle cx="10" cy="24" r="1.8" fill="rgba(255,255,255,0.2)"/></svg>')} 0 0 / 80px 80px repeat, radial-gradient(circle at 20% 24%, rgba(16,185,129,0.22), transparent 52%), linear-gradient(135deg, #0b1919 0%, #122b2b 52%, #0a1014 100%)`
  },
  {
    id: 'pat_horizon',
    name: 'Horizon Louver',
    css: `repeating-linear-gradient(180deg, rgba(255,255,255,0.055) 0px, rgba(255,255,255,0.055) 1px, transparent 1px, transparent 10px), radial-gradient(circle at 75% 22%, rgba(245,158,11,0.24), transparent 54%), linear-gradient(135deg, #171310 0%, #2c2017 52%, #0e0d0c 100%)`
  }
];

export const ALL_BANNER_PRESETS = [...BANNERS, ...BANNER_PATTERNS];

export const ACCENT_COLORS = [
  { id: 'violet',  name: 'Vault Violet',  hex: '#8b5cf6' },
  { id: 'cyan',    name: 'Electric Cyan', hex: '#06b6d4' },
  { id: 'emerald', name: 'Emerald',       hex: '#10b981' },
  { id: 'amber',   name: 'Solar Amber',   hex: '#f59e0b' },
  { id: 'rose',    name: 'Neon Rose',     hex: '#f43f5e' },
  { id: 'indigo',  name: 'Royal Indigo',  hex: '#6366f1' }
];

export const DEFAULT_PRIVACY = Object.freeze({
  profileVisibility: 'friends', // 'friends' | 'public'
  showNowPlaying: 'friends',    // 'friends' | 'everyone' | 'hidden'
  allowJoin: true,
  showSites: true,
  showOnLeaderboard: true
});

export const PRESENCE_STALE_MS = 120_000;
export const NUDGE_COOLDOWN_MS = 15_000;
export const NUDGE_TTL_MS = 24 * 60 * 60 * 1000;
export const SENT_REQUESTS_STORAGE_PREFIX = 'vault_sent_requests_v1_';

const VALID_BANNER_IDS = new Set(ALL_BANNER_PRESETS.map(b => b.id));
const PATTERN_BANNER_IDS = new Set(BANNER_PATTERNS.map(b => b.id));
export const VALID_ACCENTS = new Set(ACCENT_COLORS.map(c => c.hex.toLowerCase()));

export function normalizeBannerValue(raw) {
  if (typeof raw !== 'string') return 'nebula';
  const trimmed = raw.trim();
  if (!trimmed) return 'nebula';
  if (VALID_BANNER_IDS.has(trimmed)) return trimmed;
  if (trimmed.startsWith('url:')) {
    const candidate = trimmed.slice(4).trim();
    if (isSafeHttpUrl(candidate) && candidate.length <= 2040) {
      return `url:${candidate}`;
    }
  }
  return 'nebula';
}

export function parseBanner(raw) {
  const normalized = normalizeBannerValue(raw);
  if (normalized.startsWith('url:')) {
    return {
      kind: 'image',
      id: normalized,
      css: BANNERS[1].css,
      imageUrl: normalized.slice(4)
    };
  }
  const found = ALL_BANNER_PRESETS.find(b => b.id === normalized) || BANNERS[0];
  return {
    kind: PATTERN_BANNER_IDS.has(found.id) ? 'pattern' : 'gradient',
    id: found.id,
    css: found.css,
    imageUrl: ''
  };
}

export function getBannerCss(bannerId) {
  return parseBanner(bannerId).css;
}

export function applyBannerToElement(containerEl, bannerValue, options = {}) {
  if (!containerEl) return;
  const parsed = parseBanner(bannerValue);
  containerEl.style.background = parsed.css;
  const existingImg = containerEl.querySelector(':scope > img.vp-banner-img');
  if (parsed.kind === 'image' && parsed.imageUrl) {
    const img = existingImg || document.createElement('img');
    img.className = 'vp-banner-img absolute inset-0 w-full h-full object-cover block pointer-events-none';
    img.alt = 'Profile cover banner';
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    img.onerror = () => {
      img.remove();
      options.onImageError?.();
    };
    img.onload = () => {
      options.onImageLoad?.();
    };
    if (img.src !== parsed.imageUrl) img.src = parsed.imageUrl;
    if (!existingImg) containerEl.prepend(img);
  } else if (existingImg) {
    existingImg.remove();
  }
}

export function isSafeHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeFirebaseKey(raw) {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 56);
  return cleaned || 'item';
}

export function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(date = new Date()) {
  const prev = new Date(date.getTime());
  prev.setDate(prev.getDate() - 1);
  return getLocalDateKey(prev);
}

/**
 * Returns ISO-8601 week key (Monday start), e.g. '2026-W49'.
 */
export function getCurrentWeekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getCurrentWeekRangeLabel(date = new Date()) {
  const local = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = local.getDay() || 7; // Mon=1 .. Sun=7
  const mon = new Date(local);
  mon.setDate(local.getDate() - (day - 1));
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  const fmt = (dt) => dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${fmt(mon)} – ${fmt(sun)}`;
}

export function formatDuration(totalSeconds) {
  const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (sec === 0) return '0m';
  if (sec < 60) return `${sec}s`;
  const totalMins = Math.floor(sec / 60);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

export function formatElapsed(startedAt) {
  if (!startedAt || typeof startedAt !== 'number') return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  if (diffSec < 60) return '<1m';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

export function formatRelativeTime(timestamp) {
  if (!timestamp || typeof timestamp !== 'number') return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days < 30) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function isPresenceOnline(presence) {
  if (!presence || typeof presence !== 'object') return false;
  if (typeof presence.lastSeen !== 'number') return false;
  return (Date.now() - presence.lastSeen) <= PRESENCE_STALE_MS;
}

