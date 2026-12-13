/** Pure sanitization, color math, and key-combo formatting utilities for SettingsManager. */

export function sanitizeWallpaperUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/["'()\\\r\n<>]/.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.href;
  } catch {
    return '';
  }
}

export function isVideoWallpaperUrl(rawUrl) {
  const safe = sanitizeWallpaperUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.hash && parsed.hash.toLowerCase() === '#video') return true;
    return /\.(mp4|webm|ogv|mov|m4v)$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function sanitizeHttpUrl(rawUrl, fallback = '') {
  if (typeof rawUrl !== 'string') return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallback;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return fallback;
    return parsed.href;
  } catch {
    return fallback;
  }
}

export function sanitizeHexColor(rawHex, fallback = '#8b5cf6') {
  if (typeof rawHex !== 'string') return fallback;
  const clean = rawHex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    const [r, g, b] = clean.slice(1).split('');
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

export function hexToRgb(hex) {
  const safe = sanitizeHexColor(hex, '#8b5cf6').slice(1);
  return {
    r: parseInt(safe.slice(0, 2), 16),
    g: parseInt(safe.slice(2, 4), 16),
    b: parseInt(safe.slice(4, 6), 16)
  };
}

export function mixHex(hex, targetHex, weight) {
  const a = hexToRgb(hex);
  const b = hexToRgb(targetHex);
  const r = Math.round(a.r + (b.r - a.r) * weight);
  const g = Math.round(a.g + (b.g - a.g) * weight);
  const bl = Math.round(a.b + (b.b - a.b) * weight);
  return `#${[r, g, bl].map((n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0')).join('')}`;
}

export function formatComboLabel(combo) {
  if (!combo) return 'Not set';
  return String(combo)
    .replace('Backquote', '` (Backtick)')
    .replace('Escape', 'Esc');
}

export function eventToKeyCombo(e) {
  const key = e.code === 'Backquote' ? 'Backquote' : (e.key === ' ' ? 'Space' : e.key);
  if (!key || ['Shift', 'Control', 'Alt', 'Meta'].includes(key)) return null;
  const parts = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  if (e.metaKey) parts.push('Meta');
  parts.push(key.length === 1 ? key.toUpperCase() : key);
  return parts.join('+');
}

