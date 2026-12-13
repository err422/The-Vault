/**
 * @fileoverview Central Custom Vector Icon & Geometric Avatar Registry
 * for The Vault WebOS.
 *
 * Provides:
 * - 15 bespoke layered dark-glass squircle app & brand SVG icons (48x48 tile + 16px crisp glyph variants)
 * - 16 bespoke geometric vector profile avatars (with automatic legacy emoji normalization)
 * - Brushed-gold three-point Vault+ Crown vector emblem
 * - 50+ crisp monochrome UI stroke icons (24x24, 1.75px rounded strokes, currentColor)
 * - Safe DOM node helpers (zero raw user string interpolation)
 *
 * @module os/ui/IconRegistry
 */

import {
  AVATAR_CATALOG as ENGINE_AVATAR_CATALOG,
  AVATAR_IDS as ENGINE_AVATAR_IDS,
  AVATAR_FRAMES as ENGINE_AVATAR_FRAMES,
  normalizeAvatarValue,
  normalizeAvatarFrame as engineNormalizeAvatarFrame,
  getAvatarMarkup,
  createAvatarNode
} from './AvatarEngine.js';

let _svgUid = 0;
function uid(prefix) {
  _svgUid += 1;
  return `${prefix}_${_svgUid}`;
}

// ── Legacy emoji normalization maps (unicode escapes for zero raw emojis) ─
const LEGACY_APP_ICON_MAP = {
  '\u{1F52E}': 'vault-logo',
  '\u{1F310}': 'browser',
  '\u{1F3AE}': 'games',
  '\u{1F3E0}': 'vault-hub',
  '\u{1F464}': 'profile',
  '\u{1F4C1}': 'file-explorer',
  '\u{1F4BB}': 'terminal',
  '\u{1F4DD}': 'notes',
  '\u2699\uFE0F': 'settings',
  '\u2699': 'settings',
  '\u{1F6CD}\uFE0F': 'app-store',
  '\u{1F6CD}': 'app-store',
  '\u{1F9EE}': 'calculator',
  '\u{1F4CA}': 'system-monitor',
  '\u2728': 'about',
  '\u{1F451}': 'vault-plus-admin'
};

const LEGACY_UI_ICON_MAP = {
  '\u{1F517}': 'link',
  '\u{1F4C4}': 'file-text',
  '\u{1F4C2}': 'folder-open',
  '\u{1F5A5}\uFE0F': 'monitor',
  '\u{1F5A5}': 'monitor',
  '\u{1F4E5}': 'download',
  '\u{1F5BC}\uFE0F': 'image',
  '\u{1F5BC}': 'image',
  '\u{1F5D1}\uFE0F': 'trash',
  '\u{1F5D1}': 'trash',
  '\u270F\uFE0F': 'edit',
  '\u270F': 'edit',
  '\u2B06\uFE0F': 'upload',
  '\u2B06': 'upload',
  '\u{1F504}': 'refresh',
  '\u{1F4D0}': 'layout',
  '\u2139\uFE0F': 'info',
  '\u2139': 'info',
  '\u{1F4CC}': 'pin',
  '\u2197\uFE0F': 'external',
  '\u2197': 'external',
  '\u{1F514}': 'bell',
  '\u{1F39B}\uFE0F': 'sliders',
  '\u{1F39B}': 'sliders',
  '\u{1F50D}': 'search',
  '\u{1F512}': 'lock',
  '\u{1F513}': 'unlock',
  '\u{1F6E1}\uFE0F': 'shield',
  '\u{1F6E1}': 'shield',
  '\u26A1': 'bolt',
  '\u{1F319}': 'moon',
  '\u2600\uFE0F': 'sun',
  '\u2600': 'sun',
  '\u{1F3A8}': 'palette',
  '\u{1F3C6}': 'trophy',
  '\u{1F525}': 'flame',
  '\u{1F465}': 'users',
  '\u{1F44B}': 'wave',
  '\u2709\uFE0F': 'mail',
  '\u2709': 'mail',
  '\u{1F4E6}': 'package',
  '\u2705': 'check-circle',
  '\u26A0\uFE0F': 'alert-triangle',
  '\u26A0': 'alert-triangle',
  '\u274C': 'x-circle',
  '\u2753': 'help-circle',
  '\u{1F5D6}': 'maximize'
};

const LEGACY_AVATAR_MAP = {
  '\u{1F9D1}\u200D\u{1F4BB}': 'av_cipher',
  '\u{1F47E}': 'av_vortex',
  '\u{1F98A}': 'av_apex',
  '\u{1F431}': 'av_prism',
  '\u{1F438}': 'av_hex',
  '\u{1F43C}': 'av_halo',
  '\u{1F680}': 'av_orbit',
  '\u{1F319}': 'av_crescent',
  '\u26A1': 'av_pulse',
  '\u{1F3AE}': 'av_grid',
  '\u{1F409}': 'av_crest',
  '\u{1F3A7}': 'av_echo',
  '\u{1F6F0}\uFE0F': 'av_beacon',
  '\u{1F6F0}': 'av_beacon',
  '\u{1F9E0}': 'av_nova',
  '\u{1F525}': 'av_flux',
  '\u{1F31F}': 'av_zenith',
  '\u{1F408}': 'av_prism',
  '\u{1F30C}': 'av_orbit'
};

export const AVATAR_CATALOG = ENGINE_AVATAR_CATALOG;
export const AVATAR_IDS = ENGINE_AVATAR_IDS;
export const AVATAR_FRAMES = ENGINE_AVATAR_FRAMES;

export function normalizeAvatarId(raw) {
  if (typeof raw !== 'string') return 'av_cipher';
  const trimmed = raw.trim();
  if (LEGACY_AVATAR_MAP[trimmed]) return LEGACY_AVATAR_MAP[trimmed];
  return normalizeAvatarValue(trimmed);
}

export function normalizeAvatarFrame(raw) {
  return engineNormalizeAvatarFrame(raw);
}

// ── Shared Layered Dark-Glass Squircle Frame Builder ─────────────────
function wrapDarkGlassTile(size, accentPrimary, accentGlow, innerContent, extraClass = '') {
  const bgId = uid('vbg');
  const glowId = uid('vglow');
  const rimId = uid('vrim');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="${size}" height="${size}" class="vault-svg-icon vault-app-tile ${extraClass}" aria-hidden="true" focusable="false" style="display:block;flex-shrink:0;">
    <defs>
      <linearGradient id="${bgId}" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#1e1733"/>
        <stop offset="55%" stop-color="#130f22"/>
        <stop offset="100%" stop-color="#090711"/>
      </linearGradient>
      <radialGradient id="${glowId}" cx="24%" cy="18%" r="78%">
        <stop offset="0%" stop-color="${accentGlow}" stop-opacity="0.42"/>
        <stop offset="60%" stop-color="${accentPrimary}" stop-opacity="0.1"/>
        <stop offset="100%" stop-color="${accentPrimary}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${rimId}" x1="0" y1="0" x2="0" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.28"/>
        <stop offset="40%" stop-color="#ffffff" stop-opacity="0.09"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0.03"/>
      </linearGradient>
    </defs>
    <rect x="1.5" y="1.5" width="45" height="45" rx="11.5" fill="url(#${bgId})"/>
    <rect x="1.5" y="1.5" width="45" height="45" rx="11.5" fill="url(#${glowId})"/>
    <rect x="2" y="2" width="44" height="44" rx="11" fill="none" stroke="url(#${rimId})" stroke-width="1"/>
    ${innerContent}
  </svg>`;
}

// ── 15 Bespoke App & Brand Icons ─────────────────────────────────────
const APP_ICON_SPECS = {
  // 1. The Vault OS Logo: Abstract bank vault dial with concentric notches
  'vault-logo': {
    accent: '#8b5cf6',
    glow: '#a855f7',
    tile: () => {
      const g = uid('vdial');
      return `
        <defs>
          <linearGradient id="${g}" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f5f3ff"/>
            <stop offset="100%" stop-color="#a78bfa"/>
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="14.5" fill="none" stroke="url(#${g})" stroke-width="2" opacity="0.92"/>
        <circle cx="24" cy="24" r="10.2" fill="none" stroke="#c4b5fd" stroke-width="1.2" stroke-dasharray="2.4 2.95" opacity="0.85"/>
        <path d="M24 9.5v3M24 35.5v3M9.5 24h3M35.5 24h3" stroke="#ede9fe" stroke-width="2" stroke-linecap="round"/>
        <path d="M24 24l-5.5-5.5M24 24l6.2-3.4M24 24v7.2" stroke="url(#${g})" stroke-width="2" stroke-linecap="round"/>
        <circle cx="24" cy="24" r="3.2" fill="#8b5cf6" stroke="#f5f3ff" stroke-width="1.6"/>
      `;
    },
    glyph: () => `
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <circle cx="12" cy="12" r="5.6" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="1.8 2.2" opacity="0.8"/>
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
      <path d="M12 12l-3.3-3.2M12 12l3.8-2M12 12v4.2" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/>
      <circle cx="12" cy="12" r="1.8" fill="currentColor"/>
    `
  },

  // 2. Vault Browser: Sleek orbital compass rose with accent ring
  'browser': {
    accent: '#06b6d4',
    glow: '#38bdf8',
    tile: () => {
      const g = uid('vbrw');
      return `
        <defs>
          <linearGradient id="${g}" x1="11" y1="10" x2="37" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#e0f2fe"/>
            <stop offset="55%" stop-color="#38bdf8"/>
            <stop offset="100%" stop-color="#818cf8"/>
          </linearGradient>
        </defs>
        <path d="M24 8.5L36 13v9.2c0 7.6-5.1 13.7-12 16.3-6.9-2.6-12-8.7-12-16.3V13L24 8.5Z" fill="rgba(56,189,248,0.1)" stroke="url(#${g})" stroke-width="1.8" stroke-linejoin="round"/>
        <ellipse cx="24" cy="23.5" rx="13.5" ry="5.4" transform="rotate(-24 24 23.5)" fill="none" stroke="#7dd3fc" stroke-width="1.25" opacity="0.65"/>
        <polygon points="24,14.5 26.8,21.2 31.8,23.5 26.8,25.8 24,32.5 21.2,25.8 16.2,23.5 21.2,21.2" fill="url(#${g})"/>
        <circle cx="24" cy="23.5" r="2.1" fill="#0b0814"/>
      `;
    },
    glyph: () => `
      <path d="M12 3l7.5 2.8v5.5c0 4.8-3.1 8.6-7.5 10.2C7.6 19.9 4.5 16.1 4.5 11.3V5.8L12 3z" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/>
      <polygon points="12,7.2 13.7,10.6 17,12 13.7,13.4 12,16.8 10.3,13.4 7,12 10.3,10.6" fill="currentColor"/>
    `
  },

  // 3. Activity Hub: Modular layered interactive canvas tiles in violet-pink
  'games': {
    accent: '#a855f7',
    glow: '#ec4899',
    tile: () => {
      const g = uid('vact');
      return `
        <defs>
          <linearGradient id="${g}" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f5f3ff"/>
            <stop offset="52%" stop-color="#c084fc"/>
            <stop offset="100%" stop-color="#f472b6"/>
          </linearGradient>
        </defs>
        <rect x="11" y="11" width="11.5" height="11.5" rx="3.2" fill="rgba(168,85,247,0.22)" stroke="url(#${g})" stroke-width="1.85"/>
        <rect x="25.5" y="11" width="11.5" height="11.5" rx="3.2" fill="rgba(236,72,153,0.18)" stroke="url(#${g})" stroke-width="1.85"/>
        <rect x="11" y="25.5" width="11.5" height="11.5" rx="3.2" fill="rgba(236,72,153,0.18)" stroke="url(#${g})" stroke-width="1.85"/>
        <polygon points="28.2,27.2 35.8,31.25 28.2,35.3" fill="url(#${g})"/>
      `;
    },
    glyph: () => `
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.7"/>
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.7"/>
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.7"/>
      <polygon points="14.5,14 20,17 14.5,20" fill="currentColor"/>
    `
  },

  // 4. Vault Hub: Modular bento grid of glowing vault tiles
  'vault-hub': {
    accent: '#8b5cf6',
    glow: '#7c3aed',
    tile: () => {
      const g1 = uid('vhub1');
      const g2 = uid('vhub2');
      return `
        <defs>
          <linearGradient id="${g1}" x1="10" y1="10" x2="26" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#c4b5fd"/>
            <stop offset="100%" stop-color="#7c3aed"/>
          </linearGradient>
          <linearGradient id="${g2}" x1="22" y1="22" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#e9d5ff"/>
            <stop offset="100%" stop-color="#a855f7"/>
          </linearGradient>
        </defs>
        <rect x="10" y="10" width="16.5" height="12.5" rx="3.2" fill="url(#${g1})" opacity="0.95"/>
        <rect x="29" y="10" width="9" height="12.5" rx="3.2" fill="rgba(196,181,253,0.18)" stroke="#c4b5fd" stroke-width="1.5"/>
        <rect x="10" y="25.5" width="9" height="12.5" rx="3.2" fill="rgba(196,181,253,0.18)" stroke="#c4b5fd" stroke-width="1.5"/>
        <rect x="21.5" y="25.5" width="16.5" height="12.5" rx="3.2" fill="url(#${g2})" opacity="0.92"/>
      `;
    },
    glyph: () => `
      <rect x="3" y="3" width="10" height="7.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <rect x="15.5" y="3" width="5.5" height="7.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <rect x="3" y="13.5" width="5.5" height="7.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <rect x="11" y="13.5" width="10" height="7.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.75"/>
    `
  },

  // 5. Profile & Friends: Two overlapping minimalist user silhouettes with active status ring
  'profile': {
    accent: '#8b5cf6',
    glow: '#10b981',
    tile: () => {
      const g = uid('vprf');
      return `
        <defs>
          <linearGradient id="${g}" x1="12" y1="12" x2="34" y2="37" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f5f3ff"/>
            <stop offset="100%" stop-color="#a78bfa"/>
          </linearGradient>
        </defs>
        <circle cx="30.5" cy="17.5" r="4.2" fill="rgba(196,181,253,0.22)" stroke="#a78bfa" stroke-width="1.6"/>
        <path d="M27.5 34h10c0-4.4-2.8-7.4-6.8-7.4-1.3 0-2.5.3-3.5.9" fill="none" stroke="#a78bfa" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="19.5" cy="18.2" r="5" fill="rgba(139,92,246,0.24)" stroke="url(#${g})" stroke-width="1.9"/>
        <path d="M10.5 35.5c.3-5.2 4-8.5 9-8.5s8.7 3.3 9 8.5" fill="rgba(139,92,246,0.18)" stroke="url(#${g})" stroke-width="1.9" stroke-linecap="round"/>
        <circle cx="35.5" cy="12.5" r="3.4" fill="#10b981" stroke="#0d0a18" stroke-width="1.8"/>
      `;
    },
    glyph: () => `
      <circle cx="9.5" cy="8.5" r="3.2" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <path d="M3.5 19.5c.4-3.6 2.8-5.8 6-5.8s5.6 2.2 6 5.8" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
      <circle cx="16.5" cy="9.5" r="2.4" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
      <path d="M16.5 14.2c2.1.4 3.7 2.1 4 4.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.75"/>
    `
  },

  // 6. File Explorer: Layered sleek tabbed folder with subtle depth highlight
  'file-explorer': {
    accent: '#3b82f6',
    glow: '#60a5fa',
    tile: () => {
      const g = uid('vfld');
      return `
        <defs>
          <linearGradient id="${g}" x1="10" y1="15" x2="38" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#93c5fd"/>
            <stop offset="100%" stop-color="#3b82f6"/>
          </linearGradient>
        </defs>
        <path d="M10 14.5c0-1.9 1.5-3.5 3.5-3.5h7.2l2.8 3.2h11c1.9 0 3.5 1.5 3.5 3.5v4.3H10v-7.5z" fill="rgba(96,165,250,0.28)" stroke="#93c5fd" stroke-width="1.5" stroke-linejoin="round"/>
        <rect x="9.5" y="18.2" width="29" height="18.3" rx="3.8" fill="rgba(59,130,246,0.22)" stroke="url(#${g})" stroke-width="1.9"/>
        <line x1="14" y1="22.4" x2="34" y2="22.4" stroke="#dbeafe" stroke-width="1.3" stroke-linecap="round" opacity="0.65"/>
      `;
    },
    glyph: () => `
      <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h4.4l2 2.4h6.6A2.5 2.5 0 0 1 21 9.9v7.6A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-10z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>
      <line x1="3" y1="10.2" x2="21" y2="10.2" stroke="currentColor" stroke-width="1.4" opacity="0.65"/>
    `
  },

  // 7. Terminal: Rounded dark terminal frame with chevron and underscore cursor
  'terminal': {
    accent: '#10b981',
    glow: '#34d399',
    tile: () => `
      <rect x="9.5" y="11" width="29" height="26" rx="4.8" fill="rgba(16,185,129,0.1)" stroke="#6ee7b7" stroke-width="1.8"/>
      <line x1="9.5" y1="17.5" x2="38.5" y2="17.5" stroke="#6ee7b7" stroke-width="1.2" opacity="0.45"/>
      <circle cx="13.5" cy="14.3" r="1.1" fill="#6ee7b7" opacity="0.8"/>
      <circle cx="17" cy="14.3" r="1.1" fill="#6ee7b7" opacity="0.5"/>
      <path d="M15 23l4.6 4-4.6 4" fill="none" stroke="#34d399" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="22.5" y1="31" x2="31" y2="31" stroke="#ecfdf5" stroke-width="2.2" stroke-linecap="round"/>
    `,
    glyph: () => `
      <rect x="3" y="4.5" width="18" height="15" rx="2.8" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <path d="M7.2 10l3.2 2.5-3.2 2.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="12.5" y1="15" x2="16.8" y2="15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    `
  },

  // 8. Notes: Folded-corner document sheet with crisp ruled lines
  'notes': {
    accent: '#f59e0b',
    glow: '#fbbf24',
    tile: () => `
      <path d="M13 10.5h14.5L35 18v19.5a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2v-25a2 2 0 0 1 2-2z" fill="rgba(245,158,11,0.12)" stroke="#fcd34d" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M27.5 10.5V18H35" fill="none" stroke="#fcd34d" stroke-width="1.8" stroke-linejoin="round"/>
      <line x1="15.5" y1="22.5" x2="30.5" y2="22.5" stroke="#fef3c7" stroke-width="1.8" stroke-linecap="round"/>
      <line x1="15.5" y1="27.5" x2="30.5" y2="27.5" stroke="#fde68a" stroke-width="1.8" stroke-linecap="round" opacity="0.82"/>
      <line x1="15.5" y1="32.5" x2="25" y2="32.5" stroke="#fcd34d" stroke-width="1.8" stroke-linecap="round" opacity="0.65"/>
    `,
    glyph: () => `
      <path d="M6 3.5h8.2L18.5 8v12.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 6 3.5z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>
      <path d="M14 3.5V8h4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
      <line x1="8" y1="12" x2="15.5" y2="12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
      <line x1="8" y1="15.8" x2="13.2" y2="15.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    `
  },

  // 9. Settings: Precision machined gear with inner ring cutout
  'settings': {
    accent: '#94a3b8',
    glow: '#a78bfa',
    tile: () => {
      const g = uid('vset');
      return `
        <defs>
          <linearGradient id="${g}" x1="12" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f8fafc"/>
            <stop offset="100%" stop-color="#94a3b8"/>
          </linearGradient>
        </defs>
        <path d="M21.4 9.6h5.2l.9 3.2c1 .3 2 .7 2.9 1.2l2.9-1.6 3.7 3.7-1.6 2.9c.5.9.9 1.9 1.2 2.9l3.2.9v5.2l-3.2.9c-.3 1-.7 2-1.2 2.9l1.6 2.9-3.7 3.7-2.9-1.6c-.9.5-1.9.9-2.9 1.2l-.9 3.2h-5.2l-.9-3.2c-1-.3-2-.7-2.9-1.2l-2.9 1.6-3.7-3.7 1.6-2.9c-.5-.9-.9-1.9-1.2-2.9l-3.2-.9v-5.2l3.2-.9c.3-1 .7-2 1.2-2.9l-1.6-2.9 3.7-3.7 2.9 1.6c.9-.5 1.9-.9 2.9-1.2l.9-3.2z" fill="rgba(148,163,184,0.16)" stroke="url(#${g})" stroke-width="1.7" stroke-linejoin="round"/>
        <circle cx="24" cy="24" r="6.2" fill="#0d0a18" stroke="#c4b5fd" stroke-width="1.8"/>
        <circle cx="24" cy="24" r="2.2" fill="#e2e8f0"/>
      `;
    },
    glyph: () => `
      <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
    `
  },

  // 10. App Store: Minimalist geometric shopping bag with A-frame app prism
  'app-store': {
    accent: '#6366f1',
    glow: '#38bdf8',
    tile: () => {
      const g = uid('vast');
      return `
        <defs>
          <linearGradient id="${g}" x1="12" y1="12" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#e0e7ff"/>
            <stop offset="100%" stop-color="#818cf8"/>
          </linearGradient>
        </defs>
        <path d="M18.5 16v-2.2a5.5 5.5 0 0 1 11 0V16" fill="none" stroke="#c7d2fe" stroke-width="1.9" stroke-linecap="round"/>
        <path d="M11.5 16h25l-1.8 20.2a2.5 2.5 0 0 1-2.5 2.3H15.8a2.5 2.5 0 0 1-2.5-2.3L11.5 16z" fill="rgba(99,102,241,0.16)" stroke="url(#${g})" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M24 21.2l-5.2 10.6M24 21.2l5.2 10.6M20.3 29.2h7.4" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    },
    glyph: () => `
      <path d="M8.5 8V6.8a3.5 3.5 0 0 1 7 0V8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M4.5 8h15l-1 11.2a1.8 1.8 0 0 1-1.8 1.6H7.3a1.8 1.8 0 0 1-1.8-1.6L4.5 8z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>
      <path d="M12 11.2L9.2 17M12 11.2L14.8 17M10 15.6h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    `
  },

  // 11. Calculator: Four-quadrant operator grid (+, -, x, =)
  'calculator': {
    accent: '#f59e0b',
    glow: '#a855f7',
    tile: () => `
      <rect x="10" y="10" width="12.5" height="12.5" rx="3" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.16)" stroke-width="1.2"/>
      <rect x="25.5" y="10" width="12.5" height="12.5" rx="3" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.16)" stroke-width="1.2"/>
      <rect x="10" y="25.5" width="12.5" height="12.5" rx="3" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.16)" stroke-width="1.2"/>
      <rect x="25.5" y="25.5" width="12.5" height="12.5" rx="3" fill="#f59e0b"/>
      <path d="M16.25 13.4v5.7M13.4 16.25h5.7" stroke="#f8fafc" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M28.9 16.25h5.7" stroke="#f8fafc" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M13.9 29.4l4.7 4.7M18.6 29.4l-4.7 4.7" stroke="#f8fafc" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M28.9 30.2h5.7M28.9 33.4h5.7" stroke="#0b0814" stroke-width="2" stroke-linecap="round"/>
    `,
    glyph: () => `
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <line x1="12" y1="3.5" x2="12" y2="20.5" stroke="currentColor" stroke-width="1.2" opacity="0.45"/>
      <line x1="3.5" y1="12" x2="20.5" y2="12" stroke="currentColor" stroke-width="1.2" opacity="0.45"/>
      <path d="M7.8 6.3v3M6.3 7.8h3M14.8 7.8h3M6.6 15l2.4 2.4M9 15l-2.4 2.4M14.8 15.4h3M14.8 17.4h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
    `
  },

  // 11b. VaultMath Studio: Luminous coordinate axes, smooth sine curve, and crisp integral accent
  'vault-math': {
    accent: '#38bdf8',
    glow: '#818cf8',
    tile: () => `
      <rect x="9.5" y="9.5" width="29" height="29" rx="6" fill="rgba(56,189,248,0.08)" stroke="rgba(129,140,248,0.34)" stroke-width="1.2"/>
      <line x1="13" y1="24" x2="35" y2="24" stroke="rgba(248,250,252,0.28)" stroke-width="1.1"/>
      <line x1="24" y1="13" x2="24" y2="35" stroke="rgba(248,250,252,0.28)" stroke-width="1.1"/>
      <path d="M12.5 29.5 C16.5 14, 20.5 14, 24 24 C27.5 34, 31.5 34, 35.5 18.5" fill="none" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="18.2" cy="18.2" r="2.3" fill="#f472b6" stroke="#0b0f17" stroke-width="1"/>
      <circle cx="29.8" cy="29.8" r="2.3" fill="#fbbf24" stroke="#0b0f17" stroke-width="1"/>
    `,
    glyph: () => `
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <line x1="5.5" y1="12" x2="18.5" y2="12" stroke="currentColor" stroke-width="1" opacity="0.4"/>
      <line x1="12" y1="5.5" x2="12" y2="18.5" stroke="currentColor" stroke-width="1" opacity="0.4"/>
      <path d="M5.5 15.2 C8 7, 10 7, 12 12 C14 17, 16 17, 18.5 8.8" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
    `
  },

  // 12. System Monitor: Crisp live EKG heartbeat pulse wave inside dark monitor frame
  'system-monitor': {
    accent: '#10b981',
    glow: '#06b6d4',
    tile: () => `
      <rect x="9" y="11" width="30" height="21.5" rx="3.8" fill="rgba(16,185,129,0.1)" stroke="#94a3b8" stroke-width="1.75"/>
      <path d="M18.5 37h11M24 32.5V37" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M11.8 22.5h5.6l2.4-6.2 3.2 11.4 2.8-7.4 1.9 2.2h8.5" fill="none" stroke="#34d399" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    glyph: () => `
      <rect x="3" y="4.5" width="18" height="12.5" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <path d="M8.5 20.5h7M12 17v3.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
      <path d="M5.2 11h3l1.6-3.4 2.1 6.4 1.8-4.2 1.2 1.2h3.9" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
    `
  },

  // 13. About & What's New: Clean geometric information emblem with concentric aura ring
  'about': {
    accent: '#8b5cf6',
    glow: '#c084fc',
    tile: () => `
      <circle cx="24" cy="24" r="15" fill="none" stroke="#a855f7" stroke-width="1.15" opacity="0.38"/>
      <circle cx="24" cy="24" r="10.8" fill="rgba(139,92,246,0.16)" stroke="#d8b4fe" stroke-width="1.8"/>
      <circle cx="24" cy="18.2" r="1.6" fill="#f5f3ff"/>
      <line x1="24" y1="22.4" x2="24" y2="30.2" stroke="#f5f3ff" stroke-width="2.3" stroke-linecap="round"/>
    `,
    glyph: () => `
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <circle cx="12" cy="8.2" r="1.1" fill="currentColor"/>
      <line x1="12" y1="11.2" x2="12" y2="16.2" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    `
  },

  // 14. Vault+ Admin: Sharp geometric three-point crown in brushed gold vector
  'vault-plus-admin': {
    accent: '#f59e0b',
    glow: '#fbbf24',
    tile: () => {
      const g = uid('vcrn');
      return `
        <defs>
          <linearGradient id="${g}" x1="11" y1="13" x2="37" y2="35" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="50%" stop-color="#f59e0b"/>
            <stop offset="100%" stop-color="#b45309"/>
          </linearGradient>
        </defs>
        <path d="M11 32.5L13.6 17l6.8 6.4L24 14l3.6 9.4 6.8-6.4L37 32.5H11z" fill="url(#${g})" stroke="#fef3c7" stroke-width="1.3" stroke-linejoin="round"/>
        <rect x="11.5" y="34.5" width="25" height="2.4" rx="1.2" fill="#fbbf24"/>
      `;
    },
    glyph: () => `
      <path d="M3.5 17.5L5.4 7.5l4.4 4.2L12 5.5l2.2 6.2 4.4-4.2 1.9 10H3.5z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>
      <line x1="4" y1="20" x2="20" y2="20" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
    `
  },

  // 14b. Vault Debug Console: Precision obsidian telemetry radar & terminal chevron
  'vault-debug': {
    accent: '#22d3ee',
    glow: '#8b5cf6',
    tile: () => `
      <rect x="9.5" y="10.5" width="29" height="27" rx="6" fill="rgba(12,14,22,0.88)" stroke="#38bdf8" stroke-width="1.5"/>
      <line x1="9.5" y1="17" x2="38.5" y2="17" stroke="rgba(167,139,250,0.45)" stroke-width="1.2"/>
      <path d="M15 23.2l4 3.2-4 3.2" fill="none" stroke="#a78bfa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M22 29.5h4.5l2-4.8 2.2 6.6 1.8-3.6h2.2" fill="none" stroke="#22d3ee" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    glyph: () => `
      <rect x="3" y="4" width="18" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <path d="M7 10.5l2.6 2-2.6 2" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M11.5 14.5h2.2l1.2-3 1.4 4.2 1-2.2h1.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    `
  },

  // 15. Focus Pomodoro: Warm amber/emerald hourglass & precision focus ring
  'focus-pomodoro': {
    accent: '#f59e0b',
    glow: '#10b981',
    tile: () => {
      const g = uid('vpomo');
      return `
        <defs>
          <linearGradient id="${g}" x1="12" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fde68a"/>
            <stop offset="55%" stop-color="#f59e0b"/>
            <stop offset="100%" stop-color="#10b981"/>
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="14" fill="rgba(245,158,11,0.10)" stroke="rgba(255,255,255,0.16)" stroke-width="1.6"/>
        <path d="M24 10a14 14 0 1 1-11.2 22.4" fill="none" stroke="url(#${g})" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M24 15.5v8.5l5.5 3.4" fill="none" stroke="#fef3c7" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="24" cy="24" r="2.2" fill="#f59e0b"/>
      `;
    },
    glyph: () => `
      <circle cx="12" cy="12.5" r="8" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <path d="M12 8.5v4.2l3 1.8" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M9.5 2.5h5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
    `
  },

  // 16. Pixel Canvas: Crisp layered pixel mosaic & studio stylus
  'pixel-canvas': {
    accent: '#ec4899',
    glow: '#8b5cf6',
    tile: () => `
      <rect x="10" y="10" width="8.5" height="8.5" rx="2" fill="#f472b6"/>
      <rect x="19.75" y="10" width="8.5" height="8.5" rx="2" fill="#a855f7"/>
      <rect x="29.5" y="10" width="8.5" height="8.5" rx="2" fill="rgba(56,189,248,0.28)" stroke="#38bdf8" stroke-width="1.2"/>
      <rect x="10" y="19.75" width="8.5" height="8.5" rx="2" fill="#38bdf8"/>
      <rect x="19.75" y="19.75" width="8.5" height="8.5" rx="2" fill="#fde047"/>
      <rect x="29.5" y="19.75" width="8.5" height="8.5" rx="2" fill="#ec4899" opacity="0.88"/>
      <rect x="10" y="29.5" width="8.5" height="8.5" rx="2" fill="rgba(168,85,247,0.22)" stroke="#c084fc" stroke-width="1.2"/>
      <rect x="19.75" y="29.5" width="8.5" height="8.5" rx="2" fill="#34d399"/>
      <rect x="29.5" y="29.5" width="8.5" height="8.5" rx="2" fill="#818cf8"/>
    `,
    glyph: () => `
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" fill="currentColor" opacity="0.85"/>
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" fill="currentColor" opacity="0.85"/>
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.6"/>
    `
  },

  // 17. Synth & Soundboard: Tactile pad matrix + luminous audio wave
  'synth-soundboard': {
    accent: '#06b6d4',
    glow: '#a855f7',
    tile: () => `
      <rect x="10" y="11" width="7.8" height="7.8" rx="2.2" fill="#22d3ee"/>
      <rect x="20.1" y="11" width="7.8" height="7.8" rx="2.2" fill="rgba(255,255,255,0.12)" stroke="#67e8f9" stroke-width="1.2"/>
      <rect x="30.2" y="11" width="7.8" height="7.8" rx="2.2" fill="#a855f7"/>
      <rect x="10" y="21.1" width="7.8" height="7.8" rx="2.2" fill="rgba(255,255,255,0.10)" stroke="#c084fc" stroke-width="1.2"/>
      <rect x="20.1" y="21.1" width="7.8" height="7.8" rx="2.2" fill="#f472b6"/>
      <rect x="30.2" y="21.1" width="7.8" height="7.8" rx="2.2" fill="rgba(255,255,255,0.12)" stroke="#38bdf8" stroke-width="1.2"/>
      <path d="M11 35h5l2.5-3.2 3.2 5.4 3.1-5.8 2.8 4.4 2.4-2.2H37" fill="none" stroke="#67e8f9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    glyph: () => `
      <rect x="3.5" y="4" width="6.5" height="6.5" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <rect x="14" y="4" width="6.5" height="6.5" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <path d="M3.5 17h3.5l2-3 2.5 5 2.5-5 2 3H20.5" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
    `
  },

  // 18. Quick Tasks Kanban: Three precision columns with completion check
  'quick-tasks': {
    accent: '#10b981',
    glow: '#38bdf8',
    tile: () => `
      <rect x="9.5" y="11" width="8" height="26" rx="2.5" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)" stroke-width="1.3"/>
      <rect x="20" y="11" width="8" height="20" rx="2.5" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="1.5"/>
      <rect x="30.5" y="11" width="8" height="14" rx="2.5" fill="rgba(16,185,129,0.26)" stroke="#34d399" stroke-width="1.5"/>
      <path d="M31.2 32.2l2.3 2.3 4.8-5" fill="none" stroke="#34d399" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    glyph: () => `
      <rect x="3.5" y="4.5" width="4.5" height="15" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <rect x="9.75" y="4.5" width="4.5" height="11" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <rect x="16" y="4.5" width="4.5" height="8" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.6"/>
    `
  },

  // 19. Curated Web App Icons
  'web-youtube': {
    accent: '#ef4444',
    glow: '#f87171',
    tile: () => `
      <rect x="9" y="14" width="30" height="20" rx="5.5" fill="rgba(239,68,68,0.26)" stroke="#f87171" stroke-width="1.8"/>
      <polygon points="21,19.2 30.2,24 21,28.8" fill="#fef2f2"/>
    `,
    glyph: () => `<rect x="3" y="6" width="18" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="1.75"/><polygon points="10,9.2 15.5,12 10,14.8" fill="currentColor"/>`
  },
  'web-spotify': {
    accent: '#22c55e',
    glow: '#4ade80',
    tile: () => `
      <circle cx="24" cy="24" r="13.5" fill="rgba(34,197,94,0.2)" stroke="#4ade80" stroke-width="1.8"/>
      <path d="M16.5 19.5c4.8-1.4 10.6-1.1 15 1.3" fill="none" stroke="#dcfce7" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M18 24.4c3.9-1.1 8.5-.8 12.1 1.1" fill="none" stroke="#bbf7d0" stroke-width="2" stroke-linecap="round"/>
      <path d="M19.5 29c3-.8 6.5-.5 9.2.9" fill="none" stroke="#86efac" stroke-width="1.8" stroke-linecap="round"/>
    `,
    glyph: () => `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 9.8c2.6-.7 5.8-.5 8.2.8M8.8 12.6c2.1-.5 4.7-.4 6.6.7M9.7 15.3c1.6-.4 3.5-.3 5 .5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`
  },
  'web-discord': {
    accent: '#5865f2',
    glow: '#818cf8',
    tile: () => `
      <path d="M15.2 14.5c2.2-1 4.6-1.5 6.8-1.6l.8 1.6c2.2 0 4.4 0 6.4 0l.8-1.6c2.2.1 4.6.6 6.8 1.6 2.6 4 3.5 8.2 3.2 12.8-2.4 1.8-5 3-7.8 3.7l-1.4-2.1c1-.4 2-.9 2.9-1.5M14.3 27.4c.9.6 1.9 1.1 2.9 1.5l-1.4 2.1c-2.8-.7-5.4-1.9-7.8-3.7-.3-4.6.6-8.8 3.2-12.8" fill="rgba(88,101,242,0.22)" stroke="#a5b4fc" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="19.5" cy="23.2" r="2.1" fill="#e0e7ff"/>
      <circle cx="28.5" cy="23.2" r="2.1" fill="#e0e7ff"/>
    `,
    glyph: () => `<rect x="4" y="6.5" width="16" height="11" rx="4" fill="none" stroke="currentColor" stroke-width="1.75"/><circle cx="9.5" cy="12" r="1.2" fill="currentColor"/><circle cx="14.5" cy="12" r="1.2" fill="currentColor"/>`
  },
  'web-docs': {
    accent: '#3b82f6',
    glow: '#60a5fa',
    tile: () => `
      <path d="M14 10h13l7 7v20a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V12a2 2 0 0 1 2-2z" fill="rgba(59,130,246,0.2)" stroke="#93c5fd" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M27 10v7h7" fill="none" stroke="#93c5fd" stroke-width="1.8" stroke-linejoin="round"/>
      <line x1="16.5" y1="22.5" x2="29.5" y2="22.5" stroke="#eff6ff" stroke-width="1.9" stroke-linecap="round"/>
      <line x1="16.5" y1="27.2" x2="29.5" y2="27.2" stroke="#bfdbfe" stroke-width="1.9" stroke-linecap="round"/>
      <line x1="16.5" y1="31.9" x2="24.5" y2="31.9" stroke="#93c5fd" stroke-width="1.9" stroke-linecap="round"/>
    `,
    glyph: () => `<path d="M6 3.5h8l4.5 4.5v12.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 6 3.5z" fill="none" stroke="currentColor" stroke-width="1.75"/><line x1="8" y1="12" x2="15.5" y2="12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><line x1="8" y1="16" x2="13.5" y2="16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`
  },
  'web-photopea': {
    accent: '#14b8a6',
    glow: '#2dd4bf',
    tile: () => `
      <rect x="10.5" y="10.5" width="27" height="27" rx="6" fill="rgba(20,184,166,0.2)" stroke="#5eead4" stroke-width="1.8"/>
      <path d="M18.5 31.5V16.5h6.2a4.6 4.6 0 0 1 0 9.2h-6.2" fill="none" stroke="#f0fdfa" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    glyph: () => `<rect x="4" y="4" width="16" height="16" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9 16V8h3.5a2.5 2.5 0 0 1 0 5H9" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`
  },
  'web-desmos': {
    accent: '#22c55e',
    glow: '#38bdf8',
    tile: () => `
      <rect x="10" y="10" width="28" height="28" rx="5.5" fill="rgba(34,197,94,0.14)" stroke="#4ade80" stroke-width="1.6"/>
      <path d="M13 31C18 14 23 14 26 24s6 10 9-9" fill="none" stroke="#86efac" stroke-width="2.3" stroke-linecap="round"/>
    `,
    glyph: () => `<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6.5 16c2.5-8 5-8 6.5-3s3 5 4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`
  },
  'web-wikipedia': {
    accent: '#94a3b8',
    glow: '#e2e8f0',
    tile: () => `
      <circle cx="24" cy="24" r="13.5" fill="rgba(148,163,184,0.16)" stroke="#cbd5e1" stroke-width="1.7"/>
      <path d="M14.5 18.5l4 11.5 3.5-8.5 3.5 8.5 4-11.5" fill="none" stroke="#f8fafc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    glyph: () => `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M7.5 9.2l2 5.8 2.5-4.4 2.5 4.4 2-5.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`
  },
  'web-codepen': {
    accent: '#f59e0b',
    glow: '#fbbf24',
    tile: () => `
      <polygon points="24,10 36,18 36,30 24,38 12,30 12,18" fill="rgba(245,158,11,0.14)" stroke="#fde68a" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M12 18l12 8 12-8M12 30l12-8 12 8M24 10v8M24 30v8" fill="none" stroke="#fbbf24" stroke-width="1.5" stroke-linejoin="round"/>
    `,
    glyph: () => `<polygon points="12,3 20,8.5 20,15.5 12,21 4,15.5 4,8.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M4 8.5l8 5.5 8-5.5M4 15.5l8-5.5 8 5.5" fill="none" stroke="currentColor" stroke-width="1.3"/>`
  },
  'web-twitch': {
    accent: '#9146ff',
    glow: '#c084fc',
    tile: () => `
      <path d="M12 11h24v16.5l-5.5 5.5h-5.2L21 37v-4h-9V11z" fill="rgba(145,70,255,0.22)" stroke="#d8b4fe" stroke-width="1.8" stroke-linejoin="round"/>
      <line x1="21.5" y1="17" x2="21.5" y2="23.5" stroke="#faf5ff" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="28.5" y1="17" x2="28.5" y2="23.5" stroke="#faf5ff" stroke-width="2.2" stroke-linecap="round"/>
    `,
    glyph: () => `<path d="M5 4h14v10l-3.5 3.5h-3L9.5 20v-2.5H5V4z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><line x1="10.5" y1="8" x2="10.5" y2="12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><line x1="14.5" y1="8" x2="14.5" y2="12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`
  },
  'web-notion': {
    accent: '#e2e8f0',
    glow: '#94a3b8',
    tile: () => `
      <rect x="11.5" y="10.5" width="25" height="27" rx="4.5" fill="rgba(226,232,240,0.12)" stroke="#e2e8f0" stroke-width="1.8"/>
      <path d="M18 30V18l12 12V18" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    glyph: () => `<rect x="4.5" y="4" width="15" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8.5 15.5v-7l7 7v-7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`
  },

  // 20. Vault Music: Obsidian glass studio disc & luminous crimson-violet acoustic wave
  'music': {
    accent: '#f43f5e',
    glow: '#a855f7',
    tile: () => {
      const g = uid('vmus');
      return `
        <defs>
          <linearGradient id="${g}" x1="11" y1="10" x2="37" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fda4af"/>
            <stop offset="52%" stop-color="#f43f5e"/>
            <stop offset="100%" stop-color="#a855f7"/>
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="14.2" fill="rgba(244,63,94,0.12)" stroke="url(#${g})" stroke-width="1.65"/>
        <path d="M21 28.5V15.8l12-2.6v12.4" fill="none" stroke="#fff1f2" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="17.8" cy="29.4" r="3.4" fill="url(#${g})" stroke="#fff1f2" stroke-width="1.4"/>
        <circle cx="29.8" cy="26.8" r="3.4" fill="url(#${g})" stroke="#fff1f2" stroke-width="1.4"/>
      `;
    },
    glyph: () => `
      <path d="M9 18V5l12-2v13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="6" cy="18" r="3" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <circle cx="18" cy="16" r="3" fill="none" stroke="currentColor" stroke-width="1.75"/>
    `
  },

  // 21. UGS Hub: Emerald-cyan isometric standalone archive vault
  'ugs-hub': {
    accent: '#10b981',
    glow: '#06b6d4',
    tile: () => {
      const g = uid('vugs');
      return `
        <defs>
          <linearGradient id="${g}" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#a7f3d0"/>
            <stop offset="52%" stop-color="#10b981"/>
            <stop offset="100%" stop-color="#06b6d4"/>
          </linearGradient>
        </defs>
        <path d="M12.5 15.5L24 9.5l11.5 6v17L24 38.5l-11.5-6v-17Z" fill="rgba(16,185,129,0.14)" stroke="url(#${g})" stroke-width="1.85" stroke-linejoin="round"/>
        <path d="M12.5 15.5L24 21.5l11.5-6M24 21.5v17" fill="none" stroke="url(#${g})" stroke-width="1.5" stroke-linejoin="round" opacity="0.72"/>
        <polygon points="21.2,23.2 29.2,27.5 21.2,31.8" fill="#ecfdf5"/>
      `;
    },
    glyph: () => `
      <path d="M4.5 7.5L12 3.5l7.5 4v9L12 20.5l-7.5-4v-9Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M4.5 7.5L12 11.5l7.5-4M12 11.5v9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" opacity="0.75"/>
      <polygon points="10.2,13 15,15.5 10.2,18" fill="currentColor"/>
    `
  },

  // 22. VaultCards: Layered luminous flashcards with spaced-repetition mastery arc
  'vault-cards': {
    accent: '#8b5cf6',
    glow: '#38bdf8',
    tile: () => {
      const g = uid('vcrd');
      return `
        <defs>
          <linearGradient id="${g}" x1="10" y1="12" x2="38" y2="37" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f5f3ff"/>
            <stop offset="55%" stop-color="#a78bfa"/>
            <stop offset="100%" stop-color="#38bdf8"/>
          </linearGradient>
        </defs>
        <rect x="13" y="10.5" width="24" height="17" rx="3.4" transform="rotate(-7 25 19)" fill="rgba(56,189,248,0.14)" stroke="#7dd3fc" stroke-width="1.4" opacity="0.72"/>
        <rect x="10.5" y="16.5" width="27" height="19.5" rx="3.8" fill="rgba(139,92,246,0.22)" stroke="url(#${g})" stroke-width="1.85"/>
        <line x1="15.5" y1="23.2" x2="29.5" y2="23.2" stroke="#f5f3ff" stroke-width="1.9" stroke-linecap="round"/>
        <line x1="15.5" y1="28.2" x2="24.5" y2="28.2" stroke="#c4b5fd" stroke-width="1.7" stroke-linecap="round"/>
        <path d="M30 29.8l2 2 4-4.2" fill="none" stroke="#34d399" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    },
    glyph: () => `
      <rect x="3.5" y="7.5" width="17" height="12.5" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/>
      <path d="M6.5 7.5V5.8A1.8 1.8 0 0 1 8.3 4h9.4a1.8 1.8 0 0 1 1.8 1.8v1.7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
      <line x1="7.5" y1="12.2" x2="14.5" y2="12.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
      <line x1="7.5" y1="15.6" x2="12" y2="15.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
    `
  },

  // 23. GradeLab: Precision GPA bar chart & upward target curve
  'grade-lab': {
    accent: '#10b981',
    glow: '#34d399',
    tile: () => {
      const g = uid('vgrd');
      return `
        <defs>
          <linearGradient id="${g}" x1="10" y1="12" x2="38" y2="37" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#d1fae5"/>
            <stop offset="55%" stop-color="#34d399"/>
            <stop offset="100%" stop-color="#0ea5e9"/>
          </linearGradient>
        </defs>
        <rect x="11" y="26.5" width="5.5" height="10" rx="1.8" fill="rgba(52,211,153,0.28)" stroke="#6ee7b7" stroke-width="1.5"/>
        <rect x="20.2" y="21.5" width="5.5" height="15" rx="1.8" fill="rgba(52,211,153,0.34)" stroke="#34d399" stroke-width="1.5"/>
        <rect x="29.5" y="15.5" width="5.5" height="21" rx="1.8" fill="rgba(14,165,233,0.32)" stroke="url(#${g})" stroke-width="1.7"/>
        <path d="M12.5 21.5L22.5 16l11.5-5.5" fill="none" stroke="#ecfdf5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="34" cy="10.5" r="2.2" fill="#34d399" stroke="#ecfdf5" stroke-width="1.2"/>
      `;
    },
    glyph: () => `
      <rect x="4" y="13.5" width="3.8" height="6.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.65"/>
      <rect x="10.1" y="10" width="3.8" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.65"/>
      <rect x="16.2" y="6.5" width="3.8" height="13.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.65"/>
      <path d="M4.5 9.5L11.5 6.5l8-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    `
  },

  // 24. ScienceLab: Glowing Erlenmeyer flask & orbital atom ring
  'science-lab': {
    accent: '#06b6d4',
    glow: '#a855f7',
    tile: () => {
      const g = uid('vsci');
      return `
        <defs>
          <linearGradient id="${g}" x1="12" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#cffafe"/>
            <stop offset="55%" stop-color="#22d3ee"/>
            <stop offset="100%" stop-color="#c084fc"/>
          </linearGradient>
        </defs>
        <path d="M19.5 10.5h9M21 10.5v7.5l-8 14.5a3.2 3.2 0 0 0 2.8 4.8h16.4a3.2 3.2 0 0 0 2.8-4.8L27 18v-7.5" fill="rgba(6,182,212,0.14)" stroke="url(#${g})" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M15.8 29h16.4l2.4 4.2a2.2 2.2 0 0 1-1.9 3.3H15.3a2.2 2.2 0 0 1-1.9-3.3L15.8 29z" fill="rgba(34,211,238,0.34)"/>
        <circle cx="21.5" cy="31.5" r="1.4" fill="#ecfeff"/>
        <circle cx="26.5" cy="27.2" r="1.2" fill="#e9d5ff"/>
        <circle cx="24" cy="22.8" r="1.1" fill="#67e8f9"/>
      `;
    },
    glyph: () => `
      <path d="M9.5 3.5h5M10.5 3.5v4.8L5.6 17a2.2 2.2 0 0 0 1.9 3.3h9a2.2 2.2 0 0 0 1.9-3.3l-4.9-8.7V3.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="7.8" y1="14.5" x2="16.2" y2="14.5" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
    `
  },

  // 25. EssayForge: Crisp fountain nib & citation manuscript page
  'essay-forge': {
    accent: '#f59e0b',
    glow: '#fb7185',
    tile: () => {
      const g = uid('vesy');
      return `
        <defs>
          <linearGradient id="${g}" x1="11" y1="10" x2="37" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fef3c7"/>
            <stop offset="55%" stop-color="#fbbf24"/>
            <stop offset="100%" stop-color="#fb7185"/>
          </linearGradient>
        </defs>
        <rect x="11" y="10.5" width="21" height="27" rx="3.2" fill="rgba(245,158,11,0.14)" stroke="url(#${g})" stroke-width="1.75"/>
        <line x1="15.5" y1="17" x2="27.5" y2="17" stroke="#fef3c7" stroke-width="1.8" stroke-linecap="round"/>
        <line x1="15.5" y1="22" x2="26" y2="22" stroke="#fde68a" stroke-width="1.6" stroke-linecap="round"/>
        <line x1="15.5" y1="27" x2="23" y2="27" stroke="#fcd34d" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M35.5 14.5l3 3-11 11-4.5 1.5 1.5-4.5 11-11z" fill="rgba(251,113,133,0.3)" stroke="#fda4af" stroke-width="1.65" stroke-linejoin="round"/>
      `;
    },
    glyph: () => `
      <path d="M5 4h10.5l4 4v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 20V5.5A1.5 1.5 0 0 1 5 4z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
      <line x1="7" y1="11" x2="15" y2="11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
      <line x1="7" y1="14.8" x2="13.5" y2="14.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    `
  },

  // 26. BitLab: Binary microchip & logic gate traces
  'bit-lab': {
    accent: '#3b82f6',
    glow: '#22d3ee',
    tile: () => {
      const g = uid('vbit');
      return `
        <defs>
          <linearGradient id="${g}" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#dbeafe"/>
            <stop offset="55%" stop-color="#60a5fa"/>
            <stop offset="100%" stop-color="#22d3ee"/>
          </linearGradient>
        </defs>
        <rect x="14" y="14" width="20" height="20" rx="3.8" fill="rgba(59,130,246,0.2)" stroke="url(#${g})" stroke-width="1.85"/>
        <path d="M19 10v4M24 10v4M29 10v4M19 34v4M24 34v4M29 34v4M10 19h4M10 24h4M10 29h4M34 19h4M34 24h4M34 29h4" stroke="#93c5fd" stroke-width="1.6" stroke-linecap="round"/>
        <text x="18.2" y="23.2" fill="#eff6ff" font-family="monospace" font-size="6.8" font-weight="700">10</text>
        <text x="18.2" y="30.2" fill="#67e8f9" font-family="monospace" font-size="6.8" font-weight="700">01</text>
      `;
    },
    glyph: () => `
      <rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <path d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="12" cy="12" r="1.6" fill="currentColor"/>
    `
  }
};

// Dynamic icon registry for user-created Custom Web Apps & Installed Games
const DYNAMIC_ICON_SPECS = new Map();

function sanitizeSafeHex(raw, fallback = '#8b5cf6') {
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

function buildDynamicTileMarkup(spec, size, variant, className) {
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
const UI_ICON_PATHS = {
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
  'discord': `<path fill="currentColor" stroke="none" d="M19.27 5.33C17.94 4.71 16.5 4.26 15 4a.09.09 0 0 0-.07.03c-.18.33-.39.76-.53 1.09a16.09 16.09 0 0 0-4.8 0c-.14-.34-.35-.76-.54-1.09-.01-.02-.04-.03-.07-.03-1.5.26-2.93.71-4.27 1.33-.01 0-.02.01-.03.02-2.72 4.07-3.47 8.03-3.1 11.95 0 .02.01.04.03.05 1.8 1.32 3.53 2.12 5.24 2.65.03.01.06 0 .07-.02.4-.55.76-1.13 1.07-1.74.02-.04 0-.08-.04-.09-.57-.22-1.11-.48-1.64-.78-.04-.02-.04-.08-.01-.11.11-.08.22-.17.33-.25.02-.02.05-.02.07-.01 3.44 1.57 7.15 1.57 10.55 0 .02-.01.05-.01.07.01.11.09.22.17.33.26.04.03.04.09-.01.11-.52.31-1.07.56-1.64.78-.04.01-.05.06-.04.09.32.61.68 1.19 1.07 1.74.03.01.06.02.09.01 1.72-.53 3.45-1.33 5.25-2.65.02-.01.03-.03.03-.05.44-4.53-.73-8.46-3.1-11.95-.01-.01-.02-.02-.04-.02zM8.52 14.91c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12 0 1.17-.84 2.12-1.89 2.12zm6.97 0c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12 0 1.17-.83 2.12-1.89 2.12z"/>`
};

// ── 16 Custom Geometric Vector Avatars ───────────────────────────────
const AVATAR_GEOMETRY = {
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

export function getAppIconSvg(appIdOrLegacy, { size = 40, variant = 'tile', className = '' } = {}) {
  const key = LEGACY_APP_ICON_MAP[appIdOrLegacy] || String(appIdOrLegacy || '').trim();
  const spec = APP_ICON_SPECS[key];
  if (spec) {
    if (variant === 'glyph') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" class="vault-svg-icon vault-app-glyph ${className}" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${spec.glyph()}</svg>`;
    }
    return wrapDarkGlassTile(size, spec.accent, spec.glow, spec.tile(), className);
  }
  const dyn = DYNAMIC_ICON_SPECS.get(key);
  if (dyn) {
    return buildDynamicTileMarkup(dyn, size, variant, className);
  }
  return getUiIconSvg(LEGACY_UI_ICON_MAP[appIdOrLegacy] || key || 'package', { size, className });
}

export function getUiIconSvg(nameOrLegacy, { size = 16, strokeWidth = 1.75, color = 'currentColor', className = '' } = {}) {
  const key = LEGACY_UI_ICON_MAP[nameOrLegacy] || String(nameOrLegacy || '').trim();
  if (key === 'crown-gold') return getCrownSvg({ size, className });
  const body = UI_ICON_PATHS[key] || UI_ICON_PATHS['package'];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" class="vault-svg-icon ${className}" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${body}</svg>`;
}

export function getAvatarSvg(rawId, opts = {}) {
  const id = normalizeAvatarId(rawId);
  return getAvatarMarkup(id, opts);
}

export function getCategoryIconKey(category, itemType = 'game') {
  const cat = String(category || '').toLowerCase().trim();
  if (cat === 'fps') return 'crosshair';
  if (cat === 'simulation') return 'cube';
  if (cat === 'idle') return 'clock';
  if (cat === 'puzzle') return 'puzzle';
  if (cat === 'utility' || cat === 'utilities') return 'compass';
  if (cat === 'education') return 'book';
  if (cat === 'games' || itemType === 'game') return 'gamepad';
  return 'globe';
}

export function createSvgEl(svgMarkup) {
  const tpl = document.createElement('template');
  tpl.innerHTML = svgMarkup.trim();
  return tpl.content.firstElementChild;
}

export function createAppIconEl(appId, opts = {}) {
  return createSvgEl(getAppIconSvg(appId, opts));
}

export function createUiIconEl(name, opts = {}) {
  return createSvgEl(getUiIconSvg(name, opts));
}

export function createAvatarEl(avatarId, opts = {}) {
  return createAvatarNode(normalizeAvatarId(avatarId), opts);
}

export function createCrownEl(opts = {}) {
  return createSvgEl(getCrownSvg(opts));
}

/**
 * Universal renderer: accepts an app ID, UI icon name, or legacy emoji,
 * and mounts a crisp SVG node into containerEl.
 */
export function renderIconInto(containerEl, iconKey, { size = 18, variant = 'tile', color = 'currentColor' } = {}) {
  if (!containerEl) return null;
  containerEl.replaceChildren();
  const str = String(iconKey || '').trim();
  const appKey = LEGACY_APP_ICON_MAP[str] || str;
  const dyn = DYNAMIC_ICON_SPECS.get(appKey);
  if (dyn && dyn.faviconUrl && variant === 'tile') {
    const wrap = document.createElement('div');
    wrap.style.cssText = `position:relative;width:${size}px;height:${size}px;border-radius:${Math.round(size * 0.24)}px;overflow:hidden;display:flex;align-items:center;justify-content:center;background:linear-gradient(145deg,#1e1733,#0a0814);border:1px solid rgba(255,255,255,0.16);box-shadow:inset 0 1px 0 rgba(255,255,255,0.14);flex-shrink:0;`;
    const fallbackSvg = createSvgEl(buildDynamicTileMarkup(dyn, size, 'tile', ''));
    const img = document.createElement('img');
    img.src = dyn.faviconUrl;
    img.alt = dyn.label || appKey;
    img.referrerPolicy = 'no-referrer';
    img.style.cssText = `width:${Math.round(size * 0.62)}px;height:${Math.round(size * 0.62)}px;object-fit:contain;border-radius:${Math.round(size * 0.12)}px;display:block;`;
    img.addEventListener('error', () => {
      wrap.replaceWith(fallbackSvg);
    });
    wrap.appendChild(img);
    containerEl.appendChild(wrap);
    return wrap;
  }
  const svgEl = (APP_ICON_SPECS[appKey] || dyn)
    ? createAppIconEl(appKey, { size, variant })
    : createUiIconEl(LEGACY_UI_ICON_MAP[str] || str || 'package', { size, color });
  containerEl.appendChild(svgEl);
  return svgEl;
}

export function isAppIconKey(key) {
  const mapped = LEGACY_APP_ICON_MAP[key] || key;
  return Object.prototype.hasOwnProperty.call(APP_ICON_SPECS, mapped) || DYNAMIC_ICON_SPECS.has(mapped);
}

const IconRegistry = {
  AVATAR_CATALOG,
  AVATAR_IDS,
  AVATAR_FRAMES,
  normalizeAvatarId,
  normalizeAvatarFrame,
  getAppIconSvg,
  getUiIconSvg,
  getAvatarSvg,
  getAvatarMarkup,
  getCrownSvg,
  getCategoryIconKey,
  createSvgEl,
  createAppIconEl,
  createUiIconEl,
  createAvatarEl,
  createCrownEl,
  renderIconInto,
  isAppIconKey,
  registerDynamicAppIcon,
  unregisterDynamicAppIcon
};

if (typeof window !== 'undefined') {
  window.VaultIcons = IconRegistry;
}

export default IconRegistry;
