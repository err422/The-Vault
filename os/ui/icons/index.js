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
import {
  LEGACY_APP_ICON_MAP,
  LEGACY_UI_ICON_MAP,
  LEGACY_AVATAR_MAP,
  AVATAR_CATALOG,
  AVATAR_IDS,
  AVATAR_FRAMES,
  normalizeAvatarId,
  normalizeAvatarFrame,
  wrapDarkGlassTile,
} from './legacyMaps.js';
import { APP_ICON_SPECS as APP_ICON_SPECS_CORE } from './appIconsCore.js';
import { APP_ICON_SPECS_EXTRA } from './appIconsExtra.js';
import {
  DYNAMIC_ICON_SPECS,
  registerDynamicAppIcon,
  unregisterDynamicAppIcon,
  buildDynamicTileMarkup,
  getCrownSvg,
  UI_ICON_PATHS,
  AVATAR_GEOMETRY,
} from './uiIconsAndAvatars.js';

const APP_ICON_SPECS = { ...APP_ICON_SPECS_CORE, ...APP_ICON_SPECS_EXTRA };

export {
  AVATAR_CATALOG,
  AVATAR_IDS,
  AVATAR_FRAMES,
  normalizeAvatarId,
  normalizeAvatarFrame,
  registerDynamicAppIcon,
  unregisterDynamicAppIcon,
  getCrownSvg,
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

