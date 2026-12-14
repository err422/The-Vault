import { wrapDarkGlassTile, uid } from './legacyMaps.js';

export const DYNAMIC_ICON_SPECS = new Map();

export function sanitizeSafeHex(raw, fallback = '#8b5cf6') {
  if (typeof raw !== 'string') return fallback;
  const s = raw.trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
}

export function registerDynamicAppIcon(appId, config = {}) {
  if (!appId) return;
  DYNAMIC_ICON_SPECS.set(String(appId), {
    accent: sanitizeSafeHex(config.accent, '#8b5cf6'),
    glyph: String(config.glyph || 'globe'),
    faviconUrl: typeof config.faviconUrl === 'string' && /^https?:\/\//i.test(config.faviconUrl) ? config.faviconUrl : '',
    label: String(config.label || '').trim()
  });
}

export function unregisterDynamicAppIcon(appId) {
  DYNAMIC_ICON_SPECS.delete(String(appId));
}

export function buildDynamicTileMarkup(spec, size, variant, className) {
  const glyphKey = UI_ICON_PATHS[spec.glyph] ? spec.glyph : 'globe';
  const body = UI_ICON_PATHS[glyphKey];
  if (variant === 'glyph') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="vault-svg-icon vault-app-glyph ${className}" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${body}</svg>`;
  }
  const inner = `<g transform="translate(11.5 11.5) scale(1.04)" fill="none" stroke="#f8fafc" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
  return wrapDarkGlassTile(size, spec.accent, spec.accent, inner, className);
}

// ── Brushed Gold Three-Point Vault+ Crown Badge ──────────────────────
export function getCrownSvg({ size = 13, className = '' } = {}) {
  const g = uid('vgld');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" class="vault-svg-icon vault-crown-svg ${className}" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
    <defs>
      <linearGradient id="${g}" x1="3" y1="5" x2="21" y2="20" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef08a"/>
        <stop offset="52%" stop-color="#f59e0b"/>
        <stop offset="100%" stop-color="#b45309"/>
      </linearGradient>
    </defs>
    <path d="M3 17.5L5.2 7.2l4.5 4.4L12 5l2.3 6.6 4.5-4.4L21 17.5H3z" fill="url(#${g})" stroke="#fef9c3" stroke-width="0.9" stroke-linejoin="round"/>
    <rect x="3.5" y="19.2" width="17" height="1.9" rx="0.95" fill="#fbbf24"/>
  </svg>`;
}

// ── 50+ Crisp Monochrome UI Stroke Icons (24x24, currentColor) ───────
export const UI_ICON_PATHS = {
  'vault-dial': `
    <circle cx="12" cy="12" r="9"/>
    <circle cx="12" cy="12" r="5.5" stroke-dasharray="1.8 2.2" opacity="0.8"/>
    <path d="M12 3v2M12 19v2M3 12h2M19 12h2"/>
    <path d="M12 12l-3.2-3.2M12 12l3.8-2M12 12v4"/>
    <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>
  `,
  'bell': `<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>`,
  'sliders': `<line x1="4" y1="6" x2="20" y2="6"/><circle cx="9" cy="6" r="2" fill="currentColor"/><line x1="4" y1="12" x2="20" y2="12"/><circle cx="15" cy="12" r="2" fill="currentColor"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="11" cy="18" r="2" fill="currentColor"/>`,
  'search': `<circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/>`,
  'shield': `<path d="M12 3l7 3v5.5c0 4.8-3 8.5-7 10-4-1.5-7-5.2-7-10V6l7-3z"/>`,
  'shield-check': `<path d="M12 3l7 3v5.5c0 4.8-3 8.5-7 10-4-1.5-7-5.2-7-10V6l7-3z"/><path d="M9 12.2l2 2 4-4.2"/>`,
  'bolt': `<polygon points="13 2 4.5 13.5 11.5 13.5 10.5 22 19.5 10.5 12.5 10.5 13 2"/>`,
  'home': `<path d="M3 10.5L12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.5 20v-6h5v6"/>`,
  'globe': `<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><line x1="3.5" y1="9" x2="20.5" y2="9"/><line x1="3.5" y1="15" x2="20.5" y2="15"/>`,
  'gamepad': `<path d="M6.8 7h10.4c2 0 3.5 1.4 4 3.5l.8 4.4c.3 1.7-.9 3.1-2.4 3.1-.9 0-1.7-.5-2.3-1.3l-1.2-1.5c-.4-.5-1-.7-1.6-.7h-5c-.6 0-1.2.2-1.6.7l-1.2 1.5C6.1 17.5 5.3 18 4.4 18c-1.5 0-2.7-1.4-2.4-3.1l.8-4.4C3.3 8.4 4.8 7 6.8 7z"/><path d="M8.5 10.2v3.6M6.7 12h3.6"/><circle cx="15.5" cy="11.2" r="0.9" fill="currentColor" stroke="none"/><circle cx="17.2" cy="12.9" r="0.9" fill="currentColor" stroke="none"/>`,
  'pin': `<path d="M12 17v5"/><path d="M9 4h6l-1 5.5 3 2.5v1.5H7V12l3-2.5L9 4z"/>`,
  'external': `<path d="M14 5h5v5"/><path d="M10 14L19 5"/><path d="M19 13v5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18V7.5A1.5 1.5 0 0 1 6.5 6H11"/>`,
  'folder': `<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h4.4l2 2.4h6.6A2.5 2.5 0 0 1 21 9.9v7.6A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-10z"/>`,
  'folder-open': `<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h4.2l2 2.4h6.8A2 2 0 0 1 20.5 9.4V11"/><path d="M3 11h18l-1.8 7.5a2 2 0 0 1-1.95 1.5H5.5A2.5 2.5 0 0 1 3 17.5V11z"/>`,
  'file': `<path d="M6 3.5h8l4.5 4.5v12.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 6 3.5z"/><path d="M14 3.5V8h4.5"/>`,
  'file-text': `<path d="M6 3.5h8l4.5 4.5v12.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 6 3.5z"/><path d="M14 3.5V8h4.5"/><line x1="8" y1="12.5" x2="15.5" y2="12.5"/><line x1="8" y1="16" x2="13.5" y2="16"/>`,
  'image': `<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="9.5" r="1.4"/><path d="M20.5 16l-5-5-4.5 4.5-2.5-2.5L3.5 18"/>`,
  'download': `<path d="M12 4v11"/><path d="M7.5 11.5L12 16l4.5-4.5"/><path d="M4 19.5h16"/>`,
  'upload': `<path d="M12 16V5"/><path d="M7.5 9.5L12 5l4.5 4.5"/><path d="M4 19.5h16"/>`,
  'trash': `<path d="M4.5 6.5h15"/><path d="M9.5 4h5"/><path d="M6.5 6.5l1 13a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-13"/><line x1="10" y1="10.5" x2="10" y2="17"/><line x1="14" y1="10.5" x2="14" y2="17"/>`,
  'edit': `<path d="M15.5 4.5l4 4L9 19H5v-4L15.5 4.5z"/>`,
  'refresh': `<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/>`,
  'plus': `<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>`,
  'close': `<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>`,
  'check': `<path d="M5 12.5l4.5 4.5L19 7.5"/>`,
  'check-circle': `<circle cx="12" cy="12" r="9"/><path d="M8.5 12.2l2.4 2.4 4.8-5"/>`,
  'info': `<circle cx="12" cy="12" r="9"/><line x1="12" y1="11" x2="12" y2="16.2"/><circle cx="12" cy="8" r="1" fill="currentColor" stroke="none"/>`,
  'alert-triangle': `<path d="M12 3.5L2.8 19.5h18.4L12 3.5z"/><line x1="12" y1="10" x2="12" y2="14.5"/><circle cx="12" cy="17.2" r="0.9" fill="currentColor" stroke="none"/>`,
  'x-circle': `<circle cx="12" cy="12" r="9"/><line x1="9" y1="9" x2="15" y2="15"/><line x1="15" y1="9" x2="9" y2="15"/>`,
  'help-circle': `<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .8c0 1.8-2.5 2.2-2.5 3.6"/><circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none"/>`,
  'sun': `<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M18.4 5.6l-1.5 1.5M7.1 16.9l-1.5 1.5"/>`,
  'moon': `<path d="M19.5 14.2A7.8 7.8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z"/>`,
  'monitor': `<rect x="3" y="4.5" width="18" height="12.5" rx="2"/><line x1="8.5" y1="20.5" x2="15.5" y2="20.5"/><line x1="12" y1="17" x2="12" y2="20.5"/>`,
  'palette': `<path d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5h-.8a1.8 1.8 0 0 1-1.3-3l.4-.4A2 2 0 0 1 13.2 12h4.8A3 3 0 0 0 21 9a6 6 0 0 0-9-6z"/><circle cx="7.5" cy="10.5" r="1" fill="currentColor" stroke="none"/><circle cx="10.5" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="7.5" r="1" fill="currentColor" stroke="none"/>`,
  'lock': `<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>`,
  'unlock': `<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.6"/>`,
  'link': `<path d="M10 13.5a4.2 4.2 0 0 0 6 0l2.5-2.5a4.2 4.2 0 0 0-6-6L11 6.5"/><path d="M14 10.5a4.2 4.2 0 0 0-6 0L5.5 13a4.2 4.2 0 0 0 6 6L13 17.5"/>`,
  'user': `<circle cx="12" cy="8.2" r="3.6"/><path d="M5 20c.5-3.8 3.2-6 7-6s6.5 2.2 7 6"/>`,
  'users': `<circle cx="9.5" cy="8.5" r="3.2"/><path d="M3.5 19.5c.4-3.6 2.8-5.8 6-5.8s5.6 2.2 6 5.8"/><circle cx="16.8" cy="9.5" r="2.3"/><path d="M16.8 14.2c2.1.4 3.4 2.1 3.7 4.8"/>`,
  'trophy': `<path d="M7 4.5h10v5a5 5 0 0 1-10 0v-5z"/><path d="M7 6.5H4.5a1.5 1.5 0 0 0-1.5 1.5v1a3 3 0 0 0 3 3h1"/><path d="M17 6.5h2.5A1.5 1.5 0 0 1 21 8v1a3 3 0 0 1-3 3h-1"/><line x1="12" y1="14.5" x2="12" y2="19"/><line x1="8" y1="19.5" x2="16" y2="19.5"/>`,
  'flame': `<path d="M12.2 3.2c.4 2.7-1.6 4.4-2.8 5.9-1.1 1.4-1.9 2.7-1.9 4.5a4.5 4.5 0 1 0 9 0c0-3.2-2.2-5.6-4.3-10.4z"/>`,
  'clock': `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>`,
  'compass': `<circle cx="12" cy="12" r="9"/><polygon points="15.8 8.2 13.6 13.6 8.2 15.8 10.4 10.4 15.8 8.2"/>`,
  'target': `<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>`,
  'rocket': `<path d="M14.5 4.5c2.8-.6 5 0 5 0s.6 2.2 0 5c-.8 3.2-3.5 6.2-6.8 7.8L8.5 13c1.6-3.3 4.6-6 6-8.5z"/><path d="M8.5 13L5 14l-1 4 4-1 1-3.5"/><circle cx="14.5" cy="9.5" r="1.3"/>`,
  'wave': `<path d="M6.5 12.5L4.8 9.2a1.4 1.4 0 0 1 2.4-1.3l1.6 2.6"/><path d="M8.8 10.5V5.8a1.4 1.4 0 0 1 2.8 0v4.4"/><path d="M11.6 10.2V5a1.4 1.4 0 0 1 2.8 0v5.2"/><path d="M14.4 10.2V6.8a1.4 1.4 0 0 1 2.8 0v6.2a6 6 0 0 1-6 6H10a5.2 5.2 0 0 1-4.5-2.6l-1.7-3.1"/>`,
  'mail': `<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4.5 7l7.5 5.5L19.5 7"/>`,
  'package': `<path d="M12 3L20 7.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M4 7.5L12 12l8-4.5"/><line x1="12" y1="12" x2="12" y2="21"/>`,
  'layout': `<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><line x1="3.5" y1="9.5" x2="20.5" y2="9.5"/><line x1="9.5" y1="9.5" x2="9.5" y2="20.5"/>`,
  'maximize': `<rect x="4" y="4" width="16" height="16" rx="2"/><line x1="4" y1="8.5" x2="20" y2="8.5"/>`,
  'swap': `<path d="M7 7h11l-3-3"/><path d="M17 17H6l3 3"/>`,
  'play': `<polygon points="7.5 5 19 12 7.5 19 7.5 5"/>`,
  'video': `<rect x="3" y="6" width="13.5" height="12" rx="2"/><polygon points="16.5 10.2 21 7.5 21 16.5 16.5 13.8 16.5 10.2"/>`,
  'book': `<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 22V5.5z"/><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5A2.5 2.5 0 0 1 20 22V5.5z"/>`,
  'message': `<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-5 4V6z"/>`,
  'code': `<path d="M8.5 8L4 12l4.5 4"/><path d="M15.5 8L20 12l-4.5 4"/><line x1="13.5" y1="6" x2="10.5" y2="18"/>`,
  'crosshair': `<circle cx="12" cy="12" r="7"/><line x1="12" y1="3" x2="12" y2="7"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="3" y1="12" x2="7" y2="12"/><line x1="17" y1="12" x2="21" y2="12"/>`,
  'cube': `<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>`,
  'puzzle': `<path d="M10 4.5a2 2 0 1 1 4 0h3.5A1.5 1.5 0 0 1 19 6v4a2 2 0 1 1 0 4v4a1.5 1.5 0 0 1-1.5 1.5H14a2 2 0 1 0-4 0H6.5A1.5 1.5 0 0 1 5 18v-4a2 2 0 1 0 0-4V6a1.5 1.5 0 0 1 1.5-1.5H10z"/>`,
  'star': `<polygon points="12 3.2 14.7 8.8 20.8 9.6 16.4 13.9 17.5 20 12 17.1 6.5 20 7.6 13.9 3.2 9.6 9.3 8.8 12 3.2"/>`,
  'star-filled': `<polygon points="12 3.2 14.7 8.8 20.8 9.6 16.4 13.9 17.5 20 12 17.1 6.5 20 7.6 13.9 3.2 9.6 9.3 8.8 12 3.2" fill="currentColor"/>`,
  'crown': `<path d="M3.5 17.5L5.4 7.5l4.4 4.2L12 5.5l2.2 6.2 4.4-4.2 1.9 10H3.5z"/><line x1="4" y1="20" x2="20" y2="20"/>`,
  'terminal': `<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M7.2 10l3.2 2.5-3.2 2.5"/><line x1="12.5" y1="15" x2="16.8" y2="15"/>`,
  'settings': `<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>`,
  'activity': `<path d="M3 12h4l2.2-6 3.6 12 2.4-6H21"/>`,
  'sparkles': `<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/>`,
  'calendar': `<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><line x1="3.5" y1="10" x2="20.5" y2="10"/><line x1="8" y1="3" x2="8" y2="6.5"/><line x1="16" y1="3" x2="16" y2="6.5"/>`,
  'award': `<circle cx="12" cy="9" r="5.2"/><path d="M8.8 13.4L7.5 21l4.5-2.3L16.5 21l-1.3-7.6"/>`,
  'handshake': `<path d="M7.5 11.5l3 3a2.1 2.1 0 0 0 3 0l4-4"/><path d="M3 10.5l4.5-4.5 4.5 3 4.5-3L21 10.5l-4.5 5.5"/>`,
  'volume': `<polygon points="11 5 6 9 2.5 9 2.5 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.8a8.5 8.5 0 0 1 0 12.4"/>`,
  'volume-x': `<polygon points="11 5 6 9 2.5 9 2.5 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>`,
  'bell-off': `<path d="M13.73 21a2 2 0 0 1-3.46 0"/><path d="M18.63 13A17.89 17.89 0 0 1 18 8a6 6 0 0 0-9.33-5"/><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"/><line x1="2" y1="2" x2="22" y2="22"/>`,
  'eye': `<path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>`,
  'eye-off': `<path d="M17.94 17.94A10.1 10.1 0 0 1 12 19c-6.2 0-10-7-10-7a18.4 18.4 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.1 9.1 0 0 1 12 5c6.2 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19"/><line x1="2" y1="2" x2="22" y2="22"/>`,
  'incognito': `<path d="M3 11h18"/><path d="M6.5 11l1.4-4.7a1.5 1.5 0 0 1 1.4-1.1h5.4a1.5 1.5 0 0 1 1.4 1.1L17.5 11"/><circle cx="8" cy="16.2" r="2.7"/><circle cx="16" cy="16.2" r="2.7"/><path d="M10.7 16.2h2.6"/>`,
  'keyboard': `<rect x="2.5" y="5.5" width="19" height="13" rx="2"/><line x1="6" y1="9.5" x2="6.01" y2="9.5"/><line x1="10" y1="9.5" x2="10.01" y2="9.5"/><line x1="14" y1="9.5" x2="14.01" y2="9.5"/><line x1="18" y1="9.5" x2="18.01" y2="9.5"/><line x1="7" y1="14.5" x2="17" y2="14.5"/>`,
  'music': `<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>`,
  'headphones': `<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>`,
  'grid': `<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>`,
  'layers': `<polygon points="12 2.5 2 7.5 12 12.5 22 7.5 12 2.5"/><polyline points="2 12.5 12 17.5 22 12.5"/><polyline points="2 17.5 12 22.5 22 17.5"/>`,
  'arrow-left': `<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>`,
  'check-square': `<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>`,
  'brush': `<path d="M18.37 2.63L14 7l-1.59-1.59a2 2 0 0 0-2.82 0L8 7l9 9 1.59-1.59a2 2 0 0 0 0-2.82L17 10l4.37-4.37a2.12 2.12 0 1 0-3-3Z"/><path d="M9 8c-2 3-4 3.5-7 4l8 10c2-1 6-5 6-7"/>`,
  'plus-circle': `<circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>`,
  'pause': `<rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/>`,
  'skip-back': `<polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/>`,
  'skip-forward': `<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/>`,
  'shuffle': `<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>`,
  'repeat': `<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>`,
  'radio': `<circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/>`,
  'heart': `<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>`,
  'heart-filled': `<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" fill="currentColor"/>`,
  'list-music': `<path d="M21 15V6"/><path d="M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/><path d="M12 12H3"/><path d="M16 6H3"/><path d="M12 18H3"/>`,
  'disc': `<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="2.8"/>`,
  'waveform': `<line x1="4" y1="10" x2="4" y2="14"/><line x1="8" y1="6" x2="8" y2="18"/><line x1="12" y1="3" x2="12" y2="21"/><line x1="16" y1="7" x2="16" y2="17"/><line x1="20" y1="10" x2="20" y2="14"/>`,
  'cloud-rain': `<path d="M16 13v8"/><path d="M8 13v8"/><path d="M12 15v8"/><path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25"/>`,
  'minimize-2': `<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/>`,
  'maximize-2': `<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>`,
  'graduation-cap': `<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1.8 2.7 3 6 3s6-1.2 6-3v-5"/><path d="M22 10v6"/>`,
  'discord': `<path fill="currentColor" stroke="none" d="M19.27 5.33C17.94 4.71 16.5 4.26 15 4a.09.09 0 0 0-.07.03c-.18.33-.39.76-.53 1.09a16.09 16.09 0 0 0-4.8 0c-.14-.34-.35-.76-.54-1.09-.01-.02-.04-.03-.07-.03-1.5.26-2.93.71-4.27 1.33-.01 0-.02.01-.03.02-2.72 4.07-3.47 8.03-3.1 11.95 0 .02.01.04.03.05 1.8 1.32 3.53 2.12 5.24 2.65.03.01.06 0 .07-.02.4-.55.76-1.13 1.07-1.74.02-.04 0-.08-.04-.09-.57-.22-1.11-.48-1.64-.78-.04-.02-.04-.08-.01-.11.11-.08.22-.17.33-.25.02-.02.05-.02.07-.01 3.44 1.57 7.15 1.57 10.55 0 .02-.01.05-.01.07.01.11.09.22.17.33.26.04.03.04.09-.01.11-.52.31-1.07.56-1.64.78-.04.01-.05.06-.04.09.32.61.68 1.19 1.07 1.74.03.01.06.02.09.01 1.72-.53 3.45-1.33 5.25-2.65.02-.01.03-.03.03-.05.44-4.53-.73-8.46-3.1-11.95-.01-.01-.02-.02-.04-.02zM8.52 14.91c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12 0 1.17-.84 2.12-1.89 2.12zm6.97 0c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12 0 1.17-.83 2.12-1.89 2.12z"/>`,
  'snowflake': `<line x1="12" y1="2.5" x2="12" y2="21.5"/><line x1="3.8" y1="7.2" x2="20.2" y2="16.8"/><line x1="20.2" y1="7.2" x2="3.8" y2="16.8"/><path d="M9.5 4.8L12 7.2l2.5-2.4"/><path d="M9.5 19.2L12 16.8l2.5 2.4"/><path d="M5.2 10.6L7.9 9.6 7 6.8"/><path d="M18.8 13.4L16.1 14.4l.9 2.8"/><path d="M17 6.8l-.9 2.8 2.7 1"/><path d="M7 17.2l.9-2.8-2.7-1"/>`,
  'tree-pine': `<path d="M12 3l-5 6.5h3L6 15h3.5L5 20h14l-4.5-5H18l-4-5.5h3L12 3z"/><line x1="12" y1="20" x2="12" y2="22"/>`,
  'gift': `<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V12"/><line x1="12" y1="8" x2="12" y2="21.5"/><path d="M12 8H8.5a2.2 2.2 0 1 1 0-4.4C10.8 3.6 12 8 12 8z"/><path d="M12 8h3.5a2.2 2.2 0 1 0 0-4.4C13.2 3.6 12 8 12 8z"/>`,
  'message-circle': `<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>`,
  'smile': `<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5s1.3 2 3.5 2 3.5-2 3.5-2"/><line x1="9" y1="9.5" x2="9.01" y2="9.5"/><line x1="15" y1="9.5" x2="15.01" y2="9.5"/>`,
  'zap': `<polygon points="13 2 4.5 13.5 11.5 13.5 10.5 22 19.5 10.5 12.5 10.5 13 2"/>`,
  'arrow-up': `<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>`,
  'arrow-up-right': `<line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>`,
  'x': `<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>`,
  'reply': `<polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>`
};

// ── 16 Custom Geometric Vector Avatars ───────────────────────────────
export const AVATAR_GEOMETRY = {
  'av_cipher':   (c1, c2) => `<rect x="11" y="11" width="18" height="18" rx="4" fill="none" stroke="${c2}" stroke-width="1.8"/><path d="M15.5 16.5l4.5 3.5-4.5 3.5M21.5 23.5h3.5" fill="none" stroke="${c1}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  'av_orbit':    (c1, c2) => `<ellipse cx="20" cy="20" rx="12" ry="5.5" transform="rotate(-30 20 20)" fill="none" stroke="${c2}" stroke-width="1.7"/><circle cx="20" cy="20" r="4.2" fill="${c1}"/><circle cx="29.5" cy="14.5" r="2" fill="${c2}"/>`,
  'av_prism':    (c1, c2) => `<polygon points="20,7.5 31.5,28.5 8.5,28.5" fill="none" stroke="${c2}" stroke-width="1.9" stroke-linejoin="round"/><polygon points="20,14.5 25.5,25.2 14.5,25.2" fill="${c1}" opacity="0.85"/>`,
  'av_hex':      (c1, c2) => `<polygon points="20,7.5 30.8,13.8 30.8,26.2 20,32.5 9.2,26.2 9.2,13.8" fill="none" stroke="${c2}" stroke-width="1.8" stroke-linejoin="round"/><polygon points="20,13.2 25.8,16.6 25.8,23.4 20,26.8 14.2,23.4 14.2,16.6" fill="${c1}" opacity="0.82"/>`,
  'av_vortex':   (c1, c2) => `<circle cx="20" cy="20" r="11.2" fill="none" stroke="${c2}" stroke-width="1.6" stroke-dasharray="12 6"/><circle cx="20" cy="20" r="7" fill="none" stroke="${c1}" stroke-width="2" stroke-dasharray="9 5"/><circle cx="20" cy="20" r="2.6" fill="${c2}"/>`,
  'av_beacon':   (c1, c2) => `<path d="M12.5 28.5L20 11l7.5 17.5" fill="none" stroke="${c2}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M15.5 23h9" stroke="${c1}" stroke-width="1.9" stroke-linecap="round"/><circle cx="20" cy="11" r="2.6" fill="${c1}"/>`,
  'av_nova':     (c1, c2) => `<polygon points="20,7.5 23.2,16.8 32.5,20 23.2,23.2 20,32.5 16.8,23.2 7.5,20 16.8,16.8" fill="${c1}" stroke="${c2}" stroke-width="1.3" stroke-linejoin="round"/>`,
  'av_pulse':    (c1, c2) => `<path d="M8 21h5.5l2.8-8.5 3.8 14 3.2-9 2 3.5H32" fill="none" stroke="${c2}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="20" cy="20" r="12" fill="none" stroke="${c1}" stroke-width="1.2" opacity="0.5"/>`,
  'av_apex':     (c1, c2) => `<path d="M9.5 28L20 10l10.5 18" fill="none" stroke="${c2}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 28l6-10 6 10" fill="none" stroke="${c1}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  'av_crescent': (c1, c2) => `<path d="M27.8 23.2A9.2 9.2 0 0 1 16.8 12.2a9.6 9.6 0 1 0 11 11z" fill="${c1}" stroke="${c2}" stroke-width="1.4" stroke-linejoin="round"/>`,
  'av_halo':     (c1, c2) => `<circle cx="20" cy="20" r="10.5" fill="none" stroke="${c2}" stroke-width="2"/><circle cx="20" cy="20" r="5" fill="${c1}" opacity="0.88"/>`,
  'av_grid':     (c1, c2) => `<rect x="10.5" y="10.5" width="7.8" height="7.8" rx="2" fill="${c1}"/><rect x="21.7" y="10.5" width="7.8" height="7.8" rx="2" fill="none" stroke="${c2}" stroke-width="1.7"/><rect x="10.5" y="21.7" width="7.8" height="7.8" rx="2" fill="none" stroke="${c2}" stroke-width="1.7"/><rect x="21.7" y="21.7" width="7.8" height="7.8" rx="2" fill="${c2}" opacity="0.85"/>`,
  'av_echo':     (c1, c2) => `<path d="M13 14.5a8.5 8.5 0 0 0 0 11M27 14.5a8.5 8.5 0 0 1 0 11" fill="none" stroke="${c2}" stroke-width="1.8" stroke-linecap="round"/><path d="M16.5 16.8a5 5 0 0 0 0 6.4M23.5 16.8a5 5 0 0 1 0 6.4" fill="none" stroke="${c1}" stroke-width="1.9" stroke-linecap="round"/><circle cx="20" cy="20" r="2.1" fill="${c2}"/>`,
  'av_crest':    (c1, c2) => `<path d="M20 8l9.5 4.2v6.6c0 5.8-4 10.2-9.5 12.2-5.5-2-9.5-6.4-9.5-12.2v-6.6L20 8z" fill="none" stroke="${c2}" stroke-width="1.8" stroke-linejoin="round"/><path d="M20 13.2v12.2M15.2 18.2h9.6" stroke="${c1}" stroke-width="2" stroke-linecap="round"/>`,
  'av_flux':     (c1, c2) => `<path d="M10.5 15c3.5-4.5 6.5-4.5 9.5 0s6 4.5 9.5 0" fill="none" stroke="${c2}" stroke-width="2.1" stroke-linecap="round"/><path d="M10.5 25c3.5-4.5 6.5-4.5 9.5 0s6 4.5 9.5 0" fill="none" stroke="${c1}" stroke-width="2.1" stroke-linecap="round"/>`,
  'av_zenith':   (c1, c2) => `<polygon points="20,8 29,20 20,32 11,20" fill="none" stroke="${c2}" stroke-width="1.9" stroke-linejoin="round"/><polygon points="20,14 24.5,20 20,26 15.5,20" fill="${c1}"/>`
};

