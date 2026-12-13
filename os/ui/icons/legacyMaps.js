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
} from '../AvatarEngine.js';

let _svgUid = 0;

export function uid(prefix) {
  _svgUid += 1;
  return `${prefix}_${_svgUid}`;
}

// ── Legacy emoji normalization maps (unicode escapes for zero raw emojis) ─
export const LEGACY_APP_ICON_MAP = {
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

export const LEGACY_UI_ICON_MAP = {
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

export const LEGACY_AVATAR_MAP = {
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
export function wrapDarkGlassTile(size, accentPrimary, accentGlow, innerContent, extraClass = '') {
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
