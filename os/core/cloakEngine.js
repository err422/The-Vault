/**
 * @fileoverview Canonical Tab Cloaking, Pre-Boot Privacy Config, Anti-Close,
 * and Multi-Method Cloaked Launch Engine (about:blank, Blob URL, Local HTML
 * Downloader, and Google Sites Mirror) for VaultOS.
 *
 * Intentionally dependency-free so it can run BEFORE heavy OS modules load
 * during the pre-boot gate, inside the Lock Screen, inside Settings/Control
 * Center, and in Node.js unit tests.
 *
 * @module os/core/cloakEngine
 */

export const PREBOOT_CLOAK_STORAGE_KEY = 'vaultos_preboot_cloak_v1';
export const DEFAULT_GOOGLE_SITES_URL = 'https://sites.google.com/view/classroom-project1/home';
export const DEFAULT_REDIRECT_URL = 'https://classroom.google.com';
export const NEUTRAL_GATE_TITLE = 'Home';
export const VAULT_DEFAULT_TITLE = 'The Vault';

function makeSvgFavicon(svgBody) {
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${svgBody}</svg>`)}`;
}

export const NEUTRAL_GATE_FAVICON = makeSvgFavicon(
  '<rect x="3" y="3" width="26" height="26" rx="6" fill="#1e293b" stroke="#64748b" stroke-width="1.6"/><path d="M10 12h12M10 16h12M10 20h7" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/>'
);

export const VAULT_DEFAULT_FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect x='1.5' y='1.5' width='45' height='45' rx='11.5' fill='%23130f22' stroke='%238b5cf6' stroke-width='2'/%3E%3Ccircle cx='24' cy='24' r='14' fill='none' stroke='%23c4b5fd' stroke-width='2.2'/%3E%3Ccircle cx='24' cy='24' r='9.5' fill='none' stroke='%23a78bfa' stroke-width='1.4' stroke-dasharray='2.4 2.9'/%3E%3Cpath d='M24 10v3M24 35v3M10 24h3M35 24h3M24 24l-5.2-5.2M24 24l6-3.2M24 24v7' stroke='%23f5f3ff' stroke-width='2.1' stroke-linecap='round'/%3E%3Ccircle cx='24' cy='24' r='3.2' fill='%238b5cf6' stroke='%23f5f3ff' stroke-width='1.5'/%3E%3C/svg%3E";

/**
 * 11 built-in school & Google disguise presets + Default (None) and Custom.
 */
export const CLOAK_PRESETS = [
  {
    id: 'none',
    name: 'Default (No Cloak)',
    shortName: 'Default',
    title: VAULT_DEFAULT_TITLE,
    icon: VAULT_DEFAULT_FAVICON,
    slug: 'workspace-home'
  },
  {
    id: 'docs',
    name: 'Google Docs',
    shortName: 'Docs',
    title: 'Untitled document - Google Docs',
    icon: makeSvgFavicon(
      '<rect x="4" y="2" width="24" height="28" rx="3" fill="#4285f4"/><path d="M9 11h14M9 16h14M9 21h9" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>'
    ),
    slug: 'google-docs'
  },
  {
    id: 'classroom',
    name: 'Google Classroom',
    shortName: 'Classroom',
    title: 'Home - Classroom',
    icon: makeSvgFavicon(
      '<rect x="2" y="4" width="28" height="24" rx="3" fill="#0f9d58"/><rect x="5" y="7" width="22" height="16" rx="1.5" fill="#137333"/><circle cx="16" cy="13" r="3" fill="#fbbc04"/><path d="M10.5 21c1-2.5 3-3.5 5.5-3.5s4.5 1 5.5 3.5" fill="#fff"/>'
    ),
    slug: 'google-classroom'
  },
  {
    id: 'drive',
    name: 'Google Drive',
    shortName: 'Drive',
    title: 'My Drive - Google Drive',
    icon: makeSvgFavicon(
      '<path d="M11 5h10l9 15.5-5 8.5H7L2 20.5 11 5z" fill="none"/><polygon points="11,5 21,5 30,20.5 20,20.5" fill="#fbbc04"/><polygon points="2,20.5 11,5 16,13.5 7,29" fill="#0f9d58"/><polygon points="7,29 12,20.5 30,20.5 25,29" fill="#4285f4"/>'
    ),
    slug: 'google-drive'
  },
  {
    id: 'slides',
    name: 'Google Slides',
    shortName: 'Slides',
    title: 'Untitled presentation - Google Slides',
    icon: makeSvgFavicon(
      '<rect x="4" y="2" width="24" height="28" rx="3" fill="#f4b400"/><rect x="8" y="10" width="16" height="11" rx="1.5" fill="#fff"/><rect x="10" y="12.5" width="12" height="6" rx="1" fill="#f4b400" opacity="0.35"/>'
    ),
    slug: 'google-slides'
  },
  {
    id: 'canvas',
    name: 'Canvas LMS',
    shortName: 'Canvas',
    title: 'Dashboard',
    icon: makeSvgFavicon(
      '<circle cx="16" cy="16" r="13" fill="#e13f2b"/><circle cx="16" cy="16" r="5" fill="#fff"/><circle cx="16" cy="6.5" r="1.8" fill="#fff"/><circle cx="16" cy="25.5" r="1.8" fill="#fff"/><circle cx="6.5" cy="16" r="1.8" fill="#fff"/><circle cx="25.5" cy="16" r="1.8" fill="#fff"/>'
    ),
    slug: 'canvas-dashboard'
  },
  {
    id: 'schoology',
    name: 'Schoology',
    shortName: 'Schoology',
    title: 'Home | Schoology',
    icon: makeSvgFavicon(
      '<circle cx="16" cy="16" r="13.5" fill="#0073b1"/><path d="M20.5 11.4c-.7-1.3-2.2-2.1-4.3-2.1-2.5 0-4.2 1.2-4.2 3 0 1.6 1.2 2.5 3.6 3l1.7.4c2.1.4 3.1 1.1 3.1 2.4 0 1.6-1.5 2.7-4 2.7-2.2 0-3.8-.8-4.6-2.3" fill="none" stroke="#fff" stroke-width="2.7" stroke-linecap="round"/>'
    ),
    slug: 'schoology-home'
  },
  {
    id: 'clever',
    name: 'Clever',
    shortName: 'Clever',
    title: 'Clever | Portal',
    icon: makeSvgFavicon(
      '<rect x="2" y="2" width="28" height="28" rx="6" fill="#2b6ef2"/><path d="M21.5 11.5a7.5 7.5 0 1 0 0 9" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/>'
    ),
    slug: 'clever-portal'
  },
  {
    id: 'khan',
    name: 'Khan Academy',
    shortName: 'Khan Academy',
    title: 'Dashboard | Khan Academy',
    icon: makeSvgFavicon(
      '<polygon points="16,2 28,9 28,23 16,30 4,23 4,9" fill="#14bf96"/><circle cx="16" cy="11.5" r="2.8" fill="#fff"/><path d="M10.5 16.5c1.5 3.2 3.5 5 5.5 6.5 2-1.5 4-3.3 5.5-6.5-2.2.8-4 1.2-5.5 1.2s-3.3-.4-5.5-1.2z" fill="#fff"/>'
    ),
    slug: 'khan-academy'
  },
  {
    id: 'gmail',
    name: 'Gmail',
    shortName: 'Gmail',
    title: 'Inbox - Gmail',
    icon: makeSvgFavicon(
      '<rect x="2" y="5" width="28" height="22" rx="3.5" fill="#fff" stroke="#e2e8f0" stroke-width="1.2"/><path d="M5 9.5l11 8 11-8" fill="none" stroke="#ea4335" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 9.5v14.5M27 9.5v14.5" stroke="#4285f4" stroke-width="2.6" stroke-linecap="round"/>'
    ),
    slug: 'gmail-inbox'
  },
  {
    id: 'calendar',
    name: 'Google Calendar',
    shortName: 'Calendar',
    title: 'Google Calendar',
    icon: makeSvgFavicon(
      '<rect x="3" y="4" width="26" height="24" rx="4" fill="#fff" stroke="#4285f4" stroke-width="2.4"/><rect x="3" y="4" width="26" height="7" rx="3" fill="#4285f4"/><text x="16" y="23" text-anchor="middle" font-family="Arial,sans-serif" font-size="11.5" font-weight="700" fill="#1a73e8">31</text>'
    ),
    slug: 'google-calendar'
  },
  {
    id: 'search',
    name: 'Google Search',
    shortName: 'Google',
    title: 'Google',
    icon: makeSvgFavicon(
      '<circle cx="16" cy="16" r="14" fill="#fff"/><path d="M24.2 16.2c0-.6-.1-1.2-.2-1.7H16v3.3h4.6c-.2 1.1-.8 2-1.8 2.6v2.2h2.9c1.7-1.6 2.5-3.9 2.5-6.4z" fill="#4285f4"/><path d="M16 24.5c2.3 0 4.2-.8 5.6-2.1l-2.9-2.2c-.8.5-1.7.8-2.7.8-2.1 0-3.9-1.4-4.5-3.3H8.5v2.2c1.4 2.8 4.3 4.6 7.5 4.6z" fill="#34a853"/><path d="M11.5 17.7c-.2-.5-.3-1.1-.3-1.7s.1-1.2.3-1.7v-2.2H8.5C7.8 13.3 7.5 14.6 7.5 16s.3 2.7 1 3.9l3-2.2z" fill="#fbbc05"/><path d="M16 11c1.2 0 2.3.4 3.2 1.2l2.4-2.4C20.2 8.4 18.3 7.5 16 7.5c-3.2 0-6.1 1.8-7.5 4.6l3 2.2c.6-1.9 2.4-3.3 4.5-3.3z" fill="#ea4335"/>'
    ),
    slug: 'google-search'
  },
  {
    id: 'custom',
    name: 'Custom Tab Style',
    shortName: 'Custom',
    title: '',
    icon: '',
    slug: 'study-notes'
  }
];

export const PANIC_DESTINATION_PRESETS = [
  { id: 'classroom', label: 'Google Classroom', url: 'https://classroom.google.com' },
  { id: 'docs', label: 'Google Docs', url: 'https://docs.google.com' },
  { id: 'canvas', label: 'Canvas LMS', url: 'https://canvas.instructure.com' },
  { id: 'drive', label: 'Google Drive', url: 'https://drive.google.com' }
];

export const REDIRECT_DESTINATION_PRESETS = [
  { id: 'classroom', label: 'Google Classroom', url: 'https://classroom.google.com' },
  { id: 'docs', label: 'Google Docs', url: 'https://docs.google.com' },
  { id: 'google', label: 'Google Search', url: 'https://www.google.com' }
];

export const DEFAULT_PREBOOT_CONFIG = {
  completed: false,
  presetId: 'classroom',
  customTitle: '',
  customIcon: '',
  resolvedTitle: 'Home - Classroom',
  resolvedIcon: CLOAK_PRESETS.find((p) => p.id === 'classroom').icon,
  aboutBlankMode: 'normal', // 'normal' | 'manual' | 'auto'
  aboutBlankRedirectUrl: DEFAULT_REDIRECT_URL,
  googleSitesUrl: DEFAULT_GOOGLE_SITES_URL,
  antiCloseEnabled: false,
  quickSwitchEnabled: false,
  quickSwitchCombo: 'Shift+Escape',
  quickSwitchUrl: DEFAULT_REDIRECT_URL,
  syncToAccount: false,
  updatedAt: 0
};

/**
 * Validate and normalize an external HTTP/HTTPS URL (supports bare domains like `classroom.google.com`).
 */
export function sanitizeExternalUrl(rawUrl, fallback = '') {
  if (typeof rawUrl !== 'string') return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallback;
  if (/[\r\n<>"'`]/.test(trimmed)) return fallback;
  if (/^(javascript|vbscript|data|file):/i.test(trimmed)) return fallback;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return fallback;
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return fallback;
    }
    return parsed.href;
  } catch {
    return fallback;
  }
}

/**
 * Resolves a custom favicon field that can be:
 *  - a safe `data:image/...` URI
 *  - a direct favicon/image URL (`.ico`, `.png`, `.svg`, `.webp`, `/favicon`)
 *  - a website URL or domain (e.g. `desmos.com`, `https://notion.so`) -> auto-resolves favicon URL
 */
export function resolveCustomFaviconInput(rawInput) {
  if (typeof rawInput !== 'string') return '';
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  if (/[\r\n<>"']/.test(trimmed)) return '';

  if (/^data:image\/(png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon|svg\+xml)/i.test(trimmed)) {
    if (/script|onload|onerror/i.test(trimmed)) return '';
    return trimmed;
  }

  const normalized = sanitizeExternalUrl(trimmed, '');
  if (!normalized) return '';

  try {
    const parsed = new URL(normalized);
    const lowerPath = parsed.pathname.toLowerCase();
    const isDirectImage =
      /\.(ico|png|svg|webp|jpg|jpeg|gif)$/i.test(lowerPath) ||
      lowerPath.includes('favicon') ||
      parsed.hostname === 'www.google.com' && lowerPath.startsWith('/s2/favicons');
    if (isDirectImage) return parsed.href;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsed.hostname)}&sz=64`;
  } catch {
    return '';
  }
}

export function getPresetById(presetId) {
  if (presetId === 'wikipedia') {
    return {
      id: 'wikipedia',
      name: 'Wikipedia',
      shortName: 'Wikipedia',
      title: 'Wikipedia, the free encyclopedia',
      icon: makeSvgFavicon(
        '<rect x="2" y="2" width="28" height="28" rx="6" fill="#ffffff" stroke="#d1d5db" stroke-width="1.5"/><text x="16" y="22" text-anchor="middle" font-family="Georgia,serif" font-size="18" font-weight="700" fill="#111827">W</text>'
      ),
      slug: 'wikipedia-article'
    };
  }
  return CLOAK_PRESETS.find((p) => p.id === presetId) || CLOAK_PRESETS[0];
}

export function resolveCloakIdentity(config = {}) {
  const presetId = typeof config.presetId === 'string'
    ? config.presetId
    : (typeof config.tabAppearancePreset === 'string' ? config.tabAppearancePreset : 'none');

  if (presetId === 'custom') {
    const rawTitle = config.customTitle ?? config.tabAppearanceTitle ?? '';
    const rawIcon = config.customIcon ?? config.tabAppearanceIcon ?? '';
    const title = String(rawTitle || '').trim().slice(0, 80) || NEUTRAL_GATE_TITLE;
    const icon = resolveCustomFaviconInput(String(rawIcon || '')) || NEUTRAL_GATE_FAVICON;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'workspace';
    return { presetId: 'custom', title, icon, slug };
  }

  const preset = getPresetById(presetId);
  return {
    presetId: preset.id,
    title: preset.title || VAULT_DEFAULT_TITLE,
    icon: preset.icon || VAULT_DEFAULT_FAVICON,
    slug: preset.slug || 'workspace'
  };
}

export function normalizePrebootConfig(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const validIds = new Set([...CLOAK_PRESETS.map((p) => p.id), 'wikipedia']);
  const presetId = validIds.has(src.presetId) ? src.presetId : 'none';
  const customTitle = String(src.customTitle ?? '').trim().slice(0, 80);
  const customIcon = String(src.customIcon ?? '').trim().slice(0, 512);
  const identity = resolveCloakIdentity({ presetId, customTitle, customIcon });
  const aboutBlankMode = ['normal', 'manual', 'auto'].includes(src.aboutBlankMode)
    ? src.aboutBlankMode
    : 'normal';

  return {
    completed: Boolean(src.completed),
    presetId: identity.presetId,
    customTitle,
    customIcon,
    resolvedTitle: identity.title,
    resolvedIcon: identity.icon,
    aboutBlankMode,
    aboutBlankRedirectUrl: sanitizeExternalUrl(src.aboutBlankRedirectUrl, DEFAULT_REDIRECT_URL),
    googleSitesUrl: sanitizeExternalUrl(src.googleSitesUrl, DEFAULT_GOOGLE_SITES_URL),
    antiCloseEnabled: Boolean(src.antiCloseEnabled),
    quickSwitchEnabled: Boolean(src.quickSwitchEnabled),
    quickSwitchCombo: typeof src.quickSwitchCombo === 'string' && src.quickSwitchCombo.trim()
      ? src.quickSwitchCombo.trim().slice(0, 40)
      : 'Shift+Escape',
    quickSwitchUrl: sanitizeExternalUrl(src.quickSwitchUrl, DEFAULT_REDIRECT_URL),
    syncToAccount: Boolean(src.syncToAccount),
    updatedAt: Number(src.updatedAt) || Date.now()
  };
}

export function readPrebootConfig() {
  try {
    const raw = localStorage.getItem(PREBOOT_CLOAK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return normalizePrebootConfig(parsed);
  } catch {
    return null;
  }
}

export function writePrebootConfig(patch) {
  const existing = readPrebootConfig() || { ...DEFAULT_PREBOOT_CONFIG };
  const next = normalizePrebootConfig({
    ...existing,
    ...patch,
    updatedAt: Date.now()
  });
  try {
    localStorage.setItem(PREBOOT_CLOAK_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function hasCompletedPrebootSetup() {
  const cfg = readPrebootConfig();
  return Boolean(cfg && cfg.completed);
}

/**
 * Maps a VaultOS SettingsManager object into a Pre-Boot config patch and writes it
 * so the synchronous <head> guard always stays in sync for zero-flash next visits.
 */
export function syncSettingsToPrebootStorage(settings = {}) {
  if (!settings || typeof settings !== 'object') return null;
  const existing = readPrebootConfig();
  return writePrebootConfig({
    completed: existing ? existing.completed : true,
    presetId: settings.tabAppearancePreset || 'none',
    customTitle: settings.tabAppearanceTitle || '',
    customIcon: settings.tabAppearanceIcon || '',
    aboutBlankMode: settings.aboutBlankMode || 'normal',
    aboutBlankRedirectUrl: settings.aboutBlankRedirectUrl || DEFAULT_REDIRECT_URL,
    googleSitesUrl: settings.googleSitesUrl || DEFAULT_GOOGLE_SITES_URL,
    antiCloseEnabled: Boolean(settings.antiCloseEnabled),
    quickSwitchEnabled: Boolean(settings.quickSwitchEnabled),
    quickSwitchCombo: settings.quickSwitchCombo || 'Shift+Escape',
    quickSwitchUrl: settings.quickSwitchUrl || DEFAULT_REDIRECT_URL,
    syncToAccount: Boolean(settings.cloakSyncToAccount)
  });
}

/**
 * Converts a Pre-Boot config into a SettingsManager patch object.
 */
export function prebootConfigToSettingsPatch(cfg) {
  const norm = normalizePrebootConfig(cfg);
  return {
    tabAppearancePreset: norm.presetId,
    tabAppearanceTitle: norm.customTitle,
    tabAppearanceIcon: norm.customIcon,
    aboutBlankMode: norm.aboutBlankMode,
    aboutBlankRedirectUrl: norm.aboutBlankRedirectUrl,
    googleSitesUrl: norm.googleSitesUrl,
    antiCloseEnabled: norm.antiCloseEnabled,
    quickSwitchEnabled: norm.quickSwitchEnabled,
    quickSwitchCombo: norm.quickSwitchCombo,
    quickSwitchUrl: norm.quickSwitchUrl,
    cloakSyncToAccount: norm.syncToAccount
  };
}

export function isInsideCloakedFrame() {
  if (typeof window === 'undefined') return false;
  try {
    if (window.self !== window.top) return true;
  } catch {
    return true;
  }
  try {
    if (window.location.protocol === 'blob:' || window.location.href === 'about:blank') return true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('cloaked') === '1') return true;
  } catch {}
  return false;
}

export function isSetupQueryForced() {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('setup') === '1' || params.get('cloak') === '1';
  } catch {
    return false;
  }
}

export function clearSetupQueryParam() {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    let changed = false;
    if (url.searchParams.has('setup')) {
      url.searchParams.delete('setup');
      changed = true;
    }
    if (url.searchParams.has('cloak')) {
      url.searchParams.delete('cloak');
      changed = true;
    }
    if (changed) {
      window.history.replaceState({}, '', url.toString());
    }
  } catch {}
}

export function isTouchPreferredDevice() {
  if (typeof window === 'undefined') return false;
  const w = window.innerWidth || 1280;
  const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '';
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const isIpad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1);
  const isMobileUa = /iPhone|iPod|Android|Mobile|Windows Phone/i.test(ua);
  return Boolean(isMobileUa || isIpad || (coarse && w <= 1180));
}

export function getCloakedTargetUrl(baseHref = '') {
  const raw = baseHref || (typeof window !== 'undefined' ? window.location.href : 'https://localhost/');
  try {
    const url = new URL(raw);
    url.searchParams.delete('setup');
    url.searchParams.delete('cloak');
    url.searchParams.set('cloaked', '1');
    return url.toString();
  } catch {
    return raw;
  }
}

export function applyTabCloakToDocument(config = {}) {
  if (typeof document === 'undefined') return;
  const identity = resolveCloakIdentity(config);
  document.title = identity.title;
  let link = document.querySelector('link[rel="icon"]') || document.querySelector('link[rel*="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  if (identity.icon) {
    link.setAttribute('href', identity.icon);
  }
  // If running inside our own same-origin about:blank wrapper, keep parent tab title & icon in sync!
  try {
    if (window.top && window.top !== window.self && window.top.document) {
      window.top.document.title = identity.title;
      const topLink = window.top.document.querySelector('link[rel*="icon"]');
      if (topLink && identity.icon) topLink.setAttribute('href', identity.icon);
    }
  } catch {}
}

let _antiCloseEnabled = false;
let _antiCloseBound = false;

function _onBeforeUnload(e) {
  if (!_antiCloseEnabled) return;
  e.preventDefault();
  e.returnValue = '';
  return '';
}

export function setAntiCloseProtection(enabled) {
  _antiCloseEnabled = Boolean(enabled);
  if (typeof window === 'undefined') return;
  if (_antiCloseEnabled && !_antiCloseBound) {
    window.addEventListener('beforeunload', _onBeforeUnload);
    _antiCloseBound = true;
  } else if (!_antiCloseEnabled && _antiCloseBound) {
    window.removeEventListener('beforeunload', _onBeforeUnload);
    _antiCloseBound = false;
  }
}

function escapeHtmlAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

/**
 * Generates a clean, self-contained HTML wrapper document used by:
 *   1. about:blank cloaked tabs
 *   2. Blob URL cloaked tabs
 *   3. Downloadable local `.html` launcher files (`file:///...`)
 */
export function buildCloakedWrapperHtml(options = {}) {
  const identity = resolveCloakIdentity(options);
  const targetUrl = sanitizeExternalUrl(options.targetUrl || getCloakedTargetUrl(), getCloakedTargetUrl());
  const antiClose = Boolean(options.antiCloseEnabled);
  const quickSwitchEnabled = Boolean(options.quickSwitchEnabled);
  const quickSwitchCombo = typeof options.quickSwitchCombo === 'string' && options.quickSwitchCombo.trim()
    ? options.quickSwitchCombo.trim()
    : 'Shift+Escape';
  const quickSwitchUrl = sanitizeExternalUrl(options.quickSwitchUrl, DEFAULT_REDIRECT_URL);
  const isLocalFile = Boolean(options.isLocalFile);

  const safeTitle = escapeHtmlAttr(identity.title);
  const safeIcon = escapeHtmlAttr(identity.icon);
  const safeTarget = escapeHtmlAttr(targetUrl);

  const antiCloseScript = antiClose
    ? `window.addEventListener('beforeunload',function(e){e.preventDefault();e.returnValue='';return '';});`
    : '';

  const panicScript = quickSwitchEnabled
    ? `(function(){var target=${safeJsonForScript(quickSwitchCombo.toLowerCase())};var dest=${safeJsonForScript(quickSwitchUrl)};window.addEventListener('keydown',function(e){var k=e.code==='Backquote'?'Backquote':(e.key===' '?'Space':e.key);if(!k||['Shift','Control','Alt','Meta'].indexOf(k)>=0)return;var p=[];if(e.ctrlKey)p.push('Ctrl');if(e.altKey)p.push('Alt');if(e.shiftKey)p.push('Shift');if(e.metaKey)p.push('Meta');p.push(k.length===1?k.toUpperCase():k);if(p.join('+').toLowerCase()===target){e.preventDefault();window.location.replace(dest);}},true);})();`
    : '';

  const offlineBanner = isLocalFile
    ? `<div id="offline-bar" style="display:none;position:fixed;inset:0;background:#0b0e14;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;align-items:center;justify-content:center;text-align:center;padding:24px;z-index:20;"><div><h2 style="margin:0 0 8px;font-size:18px;font-weight:600;">Connection Required</h2><p style="margin:0 0 16px;font-size:13px;color:#94a3b8;max-width:360px;">This local launcher loads your workspace directly over HTTPS. Reconnect to the internet and reload to continue.</p><button onclick="location.reload()" style="padding:8px 16px;border-radius:8px;border:1px solid rgba(255,255,255,0.16);background:#1e293b;color:#f8fafc;font-weight:600;cursor:pointer;">Retry</button></div></div><script>if(!navigator.onLine){document.getElementById('offline-bar').style.display='flex';}window.addEventListener('online',function(){document.getElementById('offline-bar').style.display='none';});</script>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0,viewport-fit=cover">
<title>${safeTitle}</title>
<link rel="icon" href="${safeIcon}">
<style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#090b10;}iframe{position:fixed;inset:0;width:100%;height:100%;border:0;background:#090b10;}</style>
</head>
<body>
<iframe src="${safeTarget}" allow="fullscreen; clipboard-read; clipboard-write; autoplay; gamepad; microphone; camera" allowfullscreen referrerpolicy="no-referrer"></iframe>
${offlineBanner}
<script>${antiCloseScript}${panicScript}</script>
</body>
</html>`;
}

export function launchAboutBlank(config = {}, { redirectOriginal = true } = {}) {
  if (typeof window === 'undefined') return { ok: false, blocked: true };
  const norm = normalizePrebootConfig(config);
  const html = buildCloakedWrapperHtml({
    ...norm,
    targetUrl: getCloakedTargetUrl(),
    isLocalFile: false
  });

  let win = null;
  try {
    win = window.open('about:blank', '_blank');
  } catch {
    return { ok: false, blocked: true };
  }

  if (!win || win.closed) {
    return { ok: false, blocked: true };
  }

  try {
    win.document.open();
    win.document.write(html);
    win.document.close();
  } catch {
    return { ok: false, blocked: true };
  }

  if (redirectOriginal) {
    const redirectUrl = sanitizeExternalUrl(norm.aboutBlankRedirectUrl, DEFAULT_REDIRECT_URL);
    setTimeout(() => {
      try {
        window.location.replace(redirectUrl);
      } catch {
        window.location.href = redirectUrl;
      }
    }, 120);
  }

  return { ok: true, method: 'about:blank' };
}

export function launchBlobTab(config = {}, { redirectOriginal = true } = {}) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined') {
    return { ok: false, blocked: true };
  }
  const norm = normalizePrebootConfig(config);
  const html = buildCloakedWrapperHtml({
    ...norm,
    targetUrl: getCloakedTargetUrl(),
    isLocalFile: false
  });

  let blobUrl = '';
  try {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    blobUrl = URL.createObjectURL(blob);
  } catch {
    return { ok: false, blocked: true };
  }

  let win = null;
  try {
    win = window.open(blobUrl, '_blank');
  } catch {
    URL.revokeObjectURL(blobUrl);
    return { ok: false, blocked: true };
  }

  if (!win || win.closed) {
    setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
    return { ok: false, blocked: true };
  }

  if (redirectOriginal) {
    const redirectUrl = sanitizeExternalUrl(norm.aboutBlankRedirectUrl, DEFAULT_REDIRECT_URL);
    setTimeout(() => {
      try {
        window.location.replace(redirectUrl);
      } catch {
        window.location.href = redirectUrl;
      }
    }, 240);
  }

  return { ok: true, method: 'blob' };
}

export function downloadLocalHtmlLauncher(config = {}) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') {
    return { ok: false, filename: '' };
  }
  const norm = normalizePrebootConfig(config);
  const identity = resolveCloakIdentity(norm);
  const filename = `${identity.slug || 'workspace'}.html`;
  const html = buildCloakedWrapperHtml({
    ...norm,
    targetUrl: getCloakedTargetUrl(),
    isLocalFile: true
  });

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { ok: true, filename };
}

export function openGoogleSitesMirror(config = {}, { newTab = true } = {}) {
  if (typeof window === 'undefined') return { ok: false, url: DEFAULT_GOOGLE_SITES_URL };
  const url = sanitizeExternalUrl(config?.googleSitesUrl, DEFAULT_GOOGLE_SITES_URL);
  if (newTab) {
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (!win) {
      window.location.href = url;
    }
  } else {
    window.location.href = url;
  }
  return { ok: true, url };
}

export function triggerPanicRedirect(url) {
  if (typeof window === 'undefined') return;
  const safe = sanitizeExternalUrl(url, DEFAULT_REDIRECT_URL);
  try {
    window.top.location.replace(safe);
  } catch {
    try {
      window.location.replace(safe);
    } catch {
      window.location.href = safe;
    }
  }
}

export function buildAboutBlankBookmarklet(config = {}) {
  const norm = normalizePrebootConfig(config);
  const identity = resolveCloakIdentity(norm);
  const targetUrl = sanitizeExternalUrl(config?.targetUrl || getCloakedTargetUrl(), getCloakedTargetUrl());
  const titleJson = JSON.stringify(identity.title || 'Home - Classroom');
  const iconJson = JSON.stringify(identity.icon || '');
  const urlJson = JSON.stringify(targetUrl);
  const code = `(function(){var w=window.open('about:blank','_blank');if(!w){alert('Allow popups to open the cloaked tab.');return;}var d=w.document;d.open();d.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>'+${titleJson}.replace(/</g,'&lt;')+'</title>'+(${iconJson}?'<link rel="icon" href="'+${iconJson}.replace(/"/g,'&quot;')+'">':'')+'<style>html,body,iframe{margin:0;padding:0;width:100%;height:100%;border:0;overflow:hidden;background:#0a0b10;display:block;}</style></head><body><iframe src="'+${urlJson}+'" allow="fullscreen;autoplay;clipboard-read;clipboard-write;gamepad" allowfullscreen></iframe></body></html>');d.close();})();`;
  return `javascript:${encodeURIComponent(code)}`;
}

export function openPrebootGateNow() {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('setup', '1');
    url.searchParams.delete('cloaked');
    window.location.href = url.toString();
  } catch {
    window.location.search = '?setup=1';
  }
}
