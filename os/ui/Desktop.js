/**
 * ============================================================================
 *  Desktop.js — Main Desktop Surface (Real Icon Sizing + Freeform / Grid)
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  Before today, "Desktop Icon Size" and "Snap Icons to Grid" in Settings
 *  were literally decorative museum pieces. Now:
 *   - Switching Small / Medium / Large immediately resizes tiles, artwork,
 *     labels, and grid cell math.
 *   - Turning Snap Icons to Grid OFF lets you drop icons anywhere to the exact
 *     pixel, and "Tidy Up Icons" (Settings or right-click) snaps the chaos
 *     back into neat columns.
 * ============================================================================
 */

import Store from '../core/Store.js';
import settingsManager from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import AppRegistry from '../core/AppRegistry.js';
import appPackageManager from '../core/AppPackageManager.js';
import virtualFS from '../core/VirtualFS.js';
import { showContextMenu } from './ContextMenu.js';
import { maybeTriggerChaos } from '../core/VaultChaos.js';
import { renderIconInto, isAppIconKey, getCrownSvg, getUiIconSvg } from './IconRegistry.js';
import ambientWallpaperEngine from './AmbientWallpaperEngine.js';
import liveWallpaperEngine from './LiveWallpaperEngine.js';
import backgroundVisualizerEngine from './BackgroundVisualizerEngine.js';
import desktopWidgets from './DesktopWidgets.js';
import { getLoadingQuip } from './LoadingQuips.js';
import {
  GRID_PAD_X,
  GRID_PAD_Y,
  registerDesktopGridSurface,
  getDesktopSizeSpec,
  getGridMetrics,
  cellRectToPixels,
  clampArea,
  setIconRects,
  isWidgetOccupiedAt,
  doesPixelBoxHitWidget
} from './DesktopGrid.js';

const DEFAULT_ICONS = [
  { appId: 'file-explorer', label: 'File Explorer', icon: 'file-explorer' },
  { appId: 'browser',       label: 'Browser',       icon: 'browser' },
  { appId: 'music',         label: 'Vault Music',   icon: 'music' },
  { appId: 'games',         label: 'Activity Hub',  icon: 'games' },
  { appId: 'ugs-hub',       label: 'UGS Hub',       icon: 'ugs-hub' },
  { appId: 'terminal',      label: 'Terminal',      icon: 'terminal' },
  { appId: 'notes',         label: 'Notes',         icon: 'notes' },
  { appId: 'vault-math',    label: 'VaultMath',     icon: 'vault-math' },
  { appId: 'settings',      label: 'Settings',      icon: 'settings' },
  { appId: 'vault-hub',     label: 'Vault Hub',     icon: 'vault-hub' },
  { appId: 'profile',       label: 'Profile',       icon: 'profile' }
];

function _getSizeSpec() {
  return getDesktopSizeSpec();
}

const SHORTCUT_STORAGE_KEY = 'vaultos_custom_shortcuts';
function _loadCustomShortcuts() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SHORTCUT_STORAGE_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) =>
      item && typeof item.id === 'string' &&
      typeof item.label === 'string' && item.label.trim() &&
      typeof item.url === 'string' && /^https?:\/\//i.test(item.url) &&
      item.appId === 'browser'
    );
  } catch (err) {
    console.warn('[Desktop] Failed to read website shortcuts:', err);
    return [];
  }
}
let customShortcuts = _loadCustomShortcuts();
const DEFAULT_ICONS_BY_ID = new Map(DEFAULT_ICONS.map((item) => [item.appId, item]));
const DEFAULT_DESKTOP_APP_IDS = DEFAULT_ICONS.map((item) => item.appId);
const STUDY_HIDDEN_APP_IDS = new Set(['games', 'ugs-hub']);

function _getVisibleDesktopIcons() {
  const configured = settingsManager.get('desktopApps');
  const ids = Array.isArray(configured) ? configured : DEFAULT_DESKTOP_APP_IDS;
  const studyMode = Boolean(settingsManager.get('studyMode'));
  const seen = new Set();
  const visible = [];
  for (const appId of ids) {
    if (!appId || seen.has(appId)) continue;
    if (studyMode && STUDY_HIDDEN_APP_IDS.has(appId)) continue;
    seen.add(appId);
    const manifest = AppRegistry.getApp(appId);
    if (!manifest) continue; // Uninstalled apps are hidden immediately
    if (manifest.hidden && !(appId === 'vault-debug' && settingsManager.get('showDebugAppOnDesktop'))) continue;
    const fallback = DEFAULT_ICONS_BY_ID.get(appId);
    visible.push({
      appId,
      label: fallback?.label || manifest.name || appId,
      icon: manifest.icon || fallback?.icon || appId
    });
  }
  if (settingsManager.get('showDebugAppOnDesktop') && !seen.has('vault-debug')) {
    const debugManifest = AppRegistry.getApp('vault-debug');
    if (debugManifest) {
      visible.push({
        appId: 'vault-debug',
        label: 'Debug Console',
        icon: debugManifest.icon || 'vault-debug'
      });
    }
  }
  return visible;
}

function _saveCustomShortcuts() {
  try {
    localStorage.setItem(SHORTCUT_STORAGE_KEY, JSON.stringify(customShortcuts));
    window.dispatchEvent(new CustomEvent('vaultos:shortcuts-changed'));
    return true;
  } catch (err) {
    console.warn('[Desktop] Failed to save website shortcuts:', err);
    return false;
  }
}

function _addCustomShortcut(label, url) {
  const cleanLabel = label.trim().slice(0, 60);
  let parsed;
  try { parsed = new URL(url); } catch { parsed = null; }
  if (!cleanLabel || !parsed || !['http:', 'https:'].includes(parsed.protocol)) {
    return 'Enter a name and a valid HTTP or HTTPS website URL.';
  }
  const normalizedUrl = parsed.href;
  if (customShortcuts.some((item) => item.url === normalizedUrl && item.label.toLowerCase() === cleanLabel.toLowerCase())) {
    return 'That shortcut already exists on your desktop.';
  }
  const shortcut = {
    id: 'shortcut-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2)),
    appId: 'browser',
    label: cleanLabel,
    icon: 'link',
    url: normalizedUrl
  };
  customShortcuts.push(shortcut);
  if (!_saveCustomShortcuts()) {
    customShortcuts.pop();
    return 'Could not save the shortcut. Browser storage may be unavailable or full.';
  }
  _iconPositions[_iconKey(shortcut)] = _findNearestFreeCell(0, 0);
  _renderIcons();
  _saveLayout();
  return '';
}

function _removeCustomShortcut(id) {
  const index = customShortcuts.findIndex((item) => item.id === id);
  if (index < 0) return;
  const removed = customShortcuts.splice(index, 1)[0];
  try {
    if (!_saveCustomShortcuts()) {
      customShortcuts.splice(index, 0, removed);
      return;
    }
  } catch {
    customShortcuts.splice(index, 0, removed);
    return;
  }
  delete _iconPositions[_iconKey(removed)];
  _renderIcons();
  _saveLayout();
}

function _launchDesktopShortcut(def) {
  soundEngine.playClick();
  maybeTriggerChaos();
  if (def.vfsPath) {
    if (def.type === 'dir') AppRegistry.launch('file-explorer', { path: def.vfsPath });
    else AppRegistry.launch('notes', { filePath: def.vfsPath });
  } else if (def.url) {
    AppRegistry.launch(def.appId, { url: def.url, title: def.label });
  } else {
    AppRegistry.launch(def.appId);
  }
}

function _iconKey(def) {
  return def.id || def.vfsPath || def.appId;
}

const LAYOUT_STORAGE_KEY = 'vaultos_desktop_layout_v1';
const DRAG_THRESHOLD = 5;

let _root = null;
let _iconGrid = null;
let _dropGhost = null;
let _greetingEl = null;
let _greetingTitleEl = null;
let _greetingSubEl = null;
let _desktopQuip = '';
let _desktopQuipFadeTimer = null;
let _selectedIcon = null;
let _iconPositions = Object.create(null);
let _iconElements = new Map();
let _resizeObserver = null;
let _resizeHandler = null;

const DEFAULT_GREETING_SUBTITLE = 'Focus on what matters today.';

function _resolveGreetingTitle() {
  const custom = String(settingsManager.get('desktopGreetingTitle') || '').trim();
  if (custom) return custom;
  const h = new Date().getHours();
  const base = h < 5 ? 'Late night focus' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 21 ? 'Good evening' : 'Good night';
  const username = window.AuthCore?.currentUsername;
  return username ? `${base}, ${username}` : base;
}

function _isDynamicDesktopQuipActive() {
  const sub = String(settingsManager.get('desktopGreetingSubtitle') || '').trim();
  return !sub || sub === DEFAULT_GREETING_SUBTITLE;
}

function _shuffleDesktopQuip() {
  if (!_greetingSubEl || !_isDynamicDesktopQuipActive()) return;
  clearTimeout(_desktopQuipFadeTimer);
  _greetingSubEl.style.opacity = '0';
  _desktopQuipFadeTimer = setTimeout(() => {
    _desktopQuip = getLoadingQuip('desktop', _desktopQuip);
    if (_greetingSubEl) {
      _greetingSubEl.textContent = _desktopQuip;
      _greetingSubEl.style.opacity = '';
    }
  }, 135);
}

function _syncGreetingHeader({ resetQuip = false } = {}) {
  if (!_greetingEl || !_greetingTitleEl || !_greetingSubEl) return;
  const enabled = Boolean(settingsManager.get('desktopGreetingEnabled'));
  const align = settingsManager.get('desktopGreetingAlign') === 'center' ? 'center' : 'left';
  _greetingEl.classList.toggle('is-hidden', !enabled);
  _greetingEl.classList.toggle('vault-desktop-greeting--center', align === 'center');
  _greetingEl.classList.toggle('vault-desktop-greeting--left', align !== 'center');
  _greetingTitleEl.textContent = _resolveGreetingTitle();

  const customSub = String(settingsManager.get('desktopGreetingSubtitle') || '').trim();
  const useQuip = !customSub || customSub === DEFAULT_GREETING_SUBTITLE;
  if (useQuip) {
    if (!_desktopQuip || resetQuip) {
      _desktopQuip = getLoadingQuip('desktop');
    }
    _greetingSubEl.textContent = _desktopQuip;
    _greetingSubEl.style.display = '';
    _greetingSubEl.classList.add('is-shuffler');
    _greetingSubEl.title = 'Click for a fresh quote';
    _greetingSubEl.setAttribute('role', 'button');
    _greetingSubEl.setAttribute('tabindex', '0');
  } else {
    _greetingSubEl.textContent = customSub;
    _greetingSubEl.style.display = '';
    _greetingSubEl.classList.remove('is-shuffler');
    _greetingSubEl.removeAttribute('title');
    _greetingSubEl.removeAttribute('role');
    _greetingSubEl.removeAttribute('tabindex');
  }
}

function _createGreetingHeader() {
  _greetingEl = document.createElement('header');
  _greetingEl.className = 'vault-desktop-greeting vault-desktop-greeting--left is-hidden';
  _greetingEl.setAttribute('aria-label', 'Desktop greeting');
  _greetingTitleEl = document.createElement('h1');
  _greetingTitleEl.className = 'vault-desktop-greeting__title';
  _greetingSubEl = document.createElement('p');
  _greetingSubEl.className = 'vault-desktop-greeting__subtitle';
  _greetingSubEl.addEventListener('click', (e) => {
    if (!_isDynamicDesktopQuipActive()) return;
    e.stopPropagation();
    soundEngine.playClick();
    _shuffleDesktopQuip();
  });
  _greetingSubEl.addEventListener('keydown', (e) => {
    if (!_isDynamicDesktopQuipActive()) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      soundEngine.playClick();
      _shuffleDesktopQuip();
    }
  });
  _greetingEl.append(_greetingTitleEl, _greetingSubEl);
  _syncGreetingHeader();
  return _greetingEl;
}

function _injectStyles() {
  if (document.getElementById('vault-desktop-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-desktop-styles';
  s.textContent = `
    .vault-desktop {
      position: fixed;
      inset: 0;
      overflow: hidden;
      z-index: 0;
      background-color: #06060b;
      background-image: var(--vault-wallpaper, linear-gradient(135deg, #090910 0%, #181628 50%, #07070c 100%));
      background-size: cover;
      background-position: center;
      background-repeat: no-repeat;
    }
    .vault-desktop--dither::before {
      content: '';
      position: absolute;
      inset: 0;
      z-index: 0;
      pointer-events: none;
      opacity: 0.032;
      mix-blend-mode: soft-light;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
    }
    .vault-desktop::after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
      background: rgba(0, 0, 0, var(--vault-wallpaper-dim, 0));
      transition: background 140ms ease;
    }
    .vault-desktop-icons {
      position: absolute;
      inset: var(--vault-menubar-height, 32px) 0 var(--vault-taskbar-height, 14px) 0;
      z-index: 3;
      overflow: hidden;
    }
    .vault-desktop-icon {
      position: absolute;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      box-sizing: border-box;
      border-radius: 10px;
      border: 1.5px solid transparent;
      cursor: grab;
      user-select: none;
      -webkit-user-select: none;
      touch-action: none;
      transition: left 150ms cubic-bezier(0.2, 1, 0.3, 1),
                  top 150ms cubic-bezier(0.2, 1, 0.3, 1),
                  background 150ms, border-color 150ms, box-shadow 150ms;
    }
    .vault-desktop-icon:hover { background: var(--vault-accent-soft, rgba(139, 92, 246, 0.14)); }
    .vault-desktop-icon.selected {
      background: var(--vault-accent-soft, rgba(139, 92, 246, 0.22));
      border-color: var(--vault-accent-border, rgba(139, 92, 246, 0.52));
    }
    .vault-desktop-icon.dragging {
      cursor: grabbing;
      z-index: 50;
      opacity: 0.94;
      transform: scale(1.04);
      background: var(--vault-accent-soft, rgba(139, 92, 246, 0.26));
      border-color: var(--vault-accent-primary, #8b5cf6);
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
      transition: background 150ms, border-color 150ms, box-shadow 150ms, transform 150ms;
    }
    .vault-desktop-icon__glyph {
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 14px;
      filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.4));
      pointer-events: none;
    }
    .vault-desktop-icon__glyph--surface {
      border-radius: 14px;
      background: linear-gradient(155deg, rgba(36, 30, 56, 0.94), rgba(16, 14, 26, 0.96));
      border: 1px solid rgba(255, 255, 255, 0.16);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 6px 14px rgba(0, 0, 0, 0.4);
      color: var(--vault-accent-secondary, #c4b5fd);
    }
    .vault-desktop-icon__label {
      color: #f4f4f7;
      text-align: center;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8);
      pointer-events: none;
      font-family: var(--vault-font-sans, system-ui, sans-serif);
      font-weight: 500;
    }
    [data-theme="light"] .vault-desktop-icon__label {
      color: #161622;
      text-shadow: 0 1px 3px rgba(255, 255, 255, 0.9);
    }
    .vault-plus-promo {
      position: absolute;
      right: 22px;
      bottom: 84px;
      z-index: 25;
      display: flex;
      flex-direction: column;
      gap: 8px;
      width: min(310px, calc(100% - 32px));
      box-sizing: border-box;
      padding: 15px 16px;
      border: 1px solid var(--vault-accent-border, rgba(168, 85, 247, 0.45));
      border-radius: 14px;
      background: var(--vault-popover-bg, rgba(18, 16, 28, 0.94));
      color: var(--vault-text-primary, #f4f4f7);
      text-align: left;
      font: inherit;
      box-shadow: var(--vault-shadow-lg, 0 14px 38px rgba(0, 0, 0, 0.42));
      backdrop-filter: var(--vault-glass-blur, blur(16px));
      -webkit-backdrop-filter: var(--vault-glass-blur, blur(16px));
      cursor: pointer;
      transition: transform 150ms ease, border-color 150ms ease;
    }
    .vault-plus-promo:hover { transform: translateY(-2px); border-color: var(--vault-accent-primary, #8b5cf6); }
    .vault-plus-promo__top {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
      color: var(--vault-accent-secondary, #a78bfa);
    }
    .vault-plus-promo__title { font-size: 16px; line-height: 1.2; font-weight: 700; }
    .vault-plus-promo__description { color: var(--vault-text-secondary, #b5b5c4); font-size: 11.5px; line-height: 1.45; }
    .vault-plus-promo__cta {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      margin-top: 2px; padding: 8px 10px; border-radius: 8px;
      background: var(--vault-accent-gradient, linear-gradient(110deg, #7c3aed, #8b5cf6));
      color: #fff; font-size: 11.5px; font-weight: 700;
    }
  `;
  document.head.appendChild(s);
}

function _createVaultPlusPromo() {
  const promo = document.createElement('button');
  promo.type = 'button';
  promo.className = 'vault-plus-promo';
  const syncPromoVisibility = () => {
    promo.style.display = window.VaultAds?.canShowAds?.() === true ? 'flex' : 'none';
  };
  syncPromoVisibility();
  window.addEventListener('vaultMembershipChanged', syncPromoVisibility);
  promo.setAttribute('aria-label', 'Learn about Vault+ and browse ad-free');
  promo.innerHTML = `
    <span class="vault-plus-promo__top">
      <span style="display:inline-flex;align-items:center;gap:6px;">${getCrownSvg({ size: 13 })}<span>THE WEB VAULT</span></span>
      <span>VAULT+</span>
    </span>
    <span class="vault-plus-promo__title">Tired of ads?</span>
    <span class="vault-plus-promo__description">Support The Web Vault and enjoy an ad-free experience with Vault+.</span>
    <span class="vault-plus-promo__cta">
      <span>Explore Vault+ membership</span>
      <span aria-hidden="true" style="display:inline-flex;align-items:center;">${getUiIconSvg('arrow-up-right', { size: 14 })}</span>
    </span>
  `;
  promo.addEventListener('click', (event) => {
    event.stopPropagation();
    AppRegistry.launch('browser', {
      url: 'https://buymeacoffee.com/thevault_/membership',
      title: 'Vault+ Membership'
    });
  });
  promo.addEventListener('contextmenu', (event) => event.stopPropagation());
  return promo;
}

function _getMaxCols() {
  return getGridMetrics(_iconGrid).maxCols;
}

function _getMaxRows() {
  return getGridMetrics(_iconGrid).maxRows;
}

function _clampCell(col, row) {
  return clampArea(col, row, 1, 1, getGridMetrics(_iconGrid));
}

function _isCellOccupied(col, row, ignoreKey = null) {
  if (isWidgetOccupiedAt(col, row, 1, 1)) return true;
  return Object.entries(_iconPositions).some(
    ([id, pos]) => id !== ignoreKey && pos && !pos.free && pos.col === col && pos.row === row
  );
}

function _findNearestFreeCell(targetCol, targetRow, ignoreKey = null) {
  const target = _clampCell(targetCol, targetRow);
  if (!_isCellOccupied(target.col, target.row, ignoreKey)) return target;

  const maxCols = _getMaxCols();
  const maxRows = _getMaxRows();
  const maxRadius = Math.max(maxCols, maxRows);

  for (let radius = 1; radius <= maxRadius; radius++) {
    const candidates = [];
    for (let dc = -radius; dc <= radius; dc++) {
      for (let dr = -radius; dr <= radius; dr++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== radius) continue;
        const col = target.col + dc;
        const row = target.row + dr;
        if (col < 0 || col >= maxCols || row < 0 || row >= maxRows) continue;
        candidates.push({ col, row, distance: (col - target.col) ** 2 + (row - target.row) ** 2 });
      }
    }
    candidates.sort((a, b) => a.distance - b.distance || a.row - b.row || a.col - b.col);
    const free = candidates.find(({ col, row }) => !_isCellOccupied(col, row, ignoreKey));
    if (free) return { col: free.col, row: free.row };
  }
  return target;
}

function _gridToPixels(col, row) {
  const px = cellRectToPixels(col, row, 1, 1, getGridMetrics(_iconGrid));
  return { x: px.x, y: px.y };
}

function _positionToPixels(pos) {
  const metrics = getGridMetrics(_iconGrid);
  const spec = metrics.spec;
  const maxX = Math.max(0, metrics.width - spec.iconW);
  const maxY = Math.max(0, metrics.height - spec.iconH);
  if (pos && pos.free && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
    return {
      x: Math.max(0, Math.min(maxX, Math.round(pos.x))),
      y: Math.max(0, Math.min(maxY, Math.round(pos.y)))
    };
  }
  return _gridToPixels(pos?.col ?? 0, pos?.row ?? 0);
}

function _syncIconOccupancy() {
  setIconRects(_iconPositions);
}

function _saveLayout() {
  _syncIconOccupancy();
  try {
    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(_iconPositions));
  } catch (err) {
    console.warn('[Desktop] Failed to save icon layout:', err);
  }
}

function _showDropGhost(col, row) {
  if (!_dropGhost) return;
  const px = cellRectToPixels(col, row, 1, 1, getGridMetrics(_iconGrid));
  _dropGhost.style.left = `${px.x}px`;
  _dropGhost.style.top = `${px.y}px`;
  _dropGhost.style.width = `${px.w}px`;
  _dropGhost.style.height = `${px.h}px`;
  _dropGhost.classList.add('is-visible');
}

function _hideDropGhost() {
  _dropGhost?.classList.remove('is-visible');
}

function _relocateConflictingIcons() {
  if (!_iconGrid) return;
  const metrics = getGridMetrics(_iconGrid);
  const spec = metrics.spec;
  let changed = false;

  for (const [key, pos] of Object.entries(_iconPositions)) {
    if (!pos) continue;
    let conflicts = false;
    if (pos.free && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
      const clamped = _positionToPixels(pos);
      conflicts = doesPixelBoxHitWidget(clamped.x, clamped.y, spec.iconW, spec.iconH, metrics);
    } else {
      const col = Number.isFinite(pos.col) ? pos.col : 0;
      const row = Number.isFinite(pos.row) ? pos.row : 0;
      conflicts = isWidgetOccupiedAt(col, row, 1, 1);
    }

    if (conflicts) {
      const next = _findNearestFreeCell(pos.col ?? 0, pos.row ?? 0, key);
      _iconPositions[key] = next;
      const el = _iconElements.get(key);
      if (el) {
        const px = _gridToPixels(next.col, next.row);
        el.style.left = `${px.x}px`;
        el.style.top = `${px.y}px`;
      }
      changed = true;
    }
  }

  _syncIconOccupancy();
  if (changed) {
    _saveLayout();
  }
}

function _loadLayout() {
  let saved = {};
  try {
    const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) saved = parsed;
    }
  } catch {}

  const snapOn = settingsManager.get('snapToGrid') !== false;
  const metrics = getGridMetrics(_iconGrid);
  const spec = metrics.spec;
  _iconPositions = Object.create(null);
  const maxRows = metrics.maxRows;

  [..._getVisibleDesktopIcons(), ...customShortcuts].forEach((def, index) => {
    const key = _iconKey(def);
    const existing = saved[key];
    if (!snapOn && existing && existing.free && Number.isFinite(existing.x) && Number.isFinite(existing.y)) {
      const clamped = _positionToPixels(existing);
      if (!doesPixelBoxHitWidget(clamped.x, clamped.y, spec.iconW, spec.iconH, metrics)) {
        _iconPositions[key] = { free: true, x: clamped.x, y: clamped.y, col: existing.col ?? 0, row: existing.row ?? 0 };
        return;
      }
    }
    if (existing && Number.isFinite(existing.col) && Number.isFinite(existing.row) && existing.col >= 0 && existing.row >= 0) {
      const cell = _clampCell(existing.col, existing.row);
      if (!_isCellOccupied(cell.col, cell.row)) {
        _iconPositions[key] = cell;
        return;
      }
    }
    const defaultCol = Math.floor(index / maxRows);
    const defaultRow = index % maxRows;
    _iconPositions[key] = _findNearestFreeCell(defaultCol, defaultRow);
  });

  _syncIconOccupancy();
}

function _reflowLayout() {
  if (!_iconGrid) return;
  const previous = _iconPositions;
  const snapOn = settingsManager.get('snapToGrid') !== false;
  const metrics = getGridMetrics(_iconGrid);
  const spec = metrics.spec;
  _iconPositions = Object.create(null);

  for (const def of [..._getVisibleDesktopIcons(), ...customShortcuts]) {
    const key = _iconKey(def);
    const pos = previous[key];
    if (!snapOn && pos?.free && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
      const clamped = _positionToPixels(pos);
      if (!doesPixelBoxHitWidget(clamped.x, clamped.y, spec.iconW, spec.iconH, metrics)) {
        _iconPositions[key] = { free: true, x: clamped.x, y: clamped.y, col: pos.col ?? 0, row: pos.row ?? 0 };
        continue;
      }
    }
    const cell = _findNearestFreeCell(pos?.col ?? 0, pos?.row ?? 0);
    _iconPositions[key] = cell;
  }
  _renderIcons();
  _saveLayout();
}

export function tidyUpLayout() {
  const maxRows = _getMaxRows();
  _iconPositions = Object.create(null);
  const items = [..._getVisibleDesktopIcons(), ...customShortcuts];
  items.forEach((def, index) => {
    const key = _iconKey(def);
    const col = Math.floor(index / maxRows);
    const row = index % maxRows;
    _iconPositions[key] = _findNearestFreeCell(col, row);
  });
  soundEngine.playSnap();
  _renderIcons();
  _saveLayout();
}

function _resetLayout() {
  try { localStorage.removeItem(LAYOUT_STORAGE_KEY); } catch {}
  tidyUpLayout();
}

function _createIcon(def) {
  const spec = _getSizeSpec();
  const el = document.createElement('div');
  el.className = 'vault-desktop-icon';
  el.dataset.appId = def.appId;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', def.label);
  el.tabIndex = 0;
  el.style.width = `${spec.iconW}px`;
  el.style.height = `${spec.iconH}px`;

  const key = _iconKey(def);
  const pos = _iconPositions[key] || { col: 0, row: 0 };
  const pixel = _positionToPixels(pos);
  el.style.left = `${pixel.x}px`;
  el.style.top = `${pixel.y}px`;

  const glyph = document.createElement('div');
  const iconKey = def.icon || def.appId;
  const isCustomTile = !def.url && !def.vfsPath && isAppIconKey(iconKey);
  glyph.className = isCustomTile ? 'vault-desktop-icon__glyph' : 'vault-desktop-icon__glyph vault-desktop-icon__glyph--surface';
  glyph.style.width = `${isCustomTile ? spec.glyphBox : spec.tileSize}px`;
  glyph.style.height = `${isCustomTile ? spec.glyphBox : spec.tileSize}px`;
  renderIconInto(glyph, iconKey, {
    size: isCustomTile ? spec.tileSize : spec.surfaceSize,
    variant: isCustomTile ? 'tile' : 'glyph'
  });

  const label = document.createElement('div');
  label.className = 'vault-desktop-icon__label';
  label.style.fontSize = `${spec.fontSize}px`;
  label.style.maxWidth = `${spec.iconW - 6}px`;
  label.textContent = def.label;
  el.append(glyph, label);

  let pointerActive = false;
  let hasMoved = false;
  let pointerId = null;
  let startPointerX = 0;
  let startPointerY = 0;
  let startIconX = pixel.x;
  let startIconY = pixel.y;

  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    _selectIcon(el);
    pointerActive = true;
    hasMoved = false;
    pointerId = e.pointerId;
    startPointerX = e.clientX;
    startPointerY = e.clientY;
    startIconX = parseFloat(el.style.left) || 0;
    startIconY = parseFloat(el.style.top) || 0;
    try { el.setPointerCapture(e.pointerId); } catch {}
  });

  el.addEventListener('pointermove', (e) => {
    if (!pointerActive || e.pointerId !== pointerId) return;
    const dx = e.clientX - startPointerX;
    const dy = e.clientY - startPointerY;
    if (!hasMoved && Math.hypot(dx, dy) >= DRAG_THRESHOLD) {
      hasMoved = true;
      el.classList.add('dragging');
    }
    if (!hasMoved) return;

    const curSpec = _getSizeSpec();
    const maxX = Math.max(0, (_iconGrid?.clientWidth || window.innerWidth) - curSpec.iconW);
    const maxY = Math.max(0, (_iconGrid?.clientHeight || window.innerHeight - 104) - curSpec.iconH);
    const nx = Math.max(0, Math.min(maxX, startIconX + dx));
    const ny = Math.max(0, Math.min(maxY, startIconY + dy));
    el.style.left = `${nx}px`;
    el.style.top = `${ny}px`;

    if (settingsManager.get('snapToGrid') !== false) {
      const rawCol = Math.round((nx - GRID_PAD_X) / curSpec.cellW);
      const rawRow = Math.round((ny - GRID_PAD_Y) / curSpec.cellH);
      const preview = _findNearestFreeCell(rawCol, rawRow, key);
      _showDropGhost(preview.col, preview.row);
    }
  });

  const finishPointer = (e, cancelled = false) => {
    if (!pointerActive || e.pointerId !== pointerId) return;
    pointerActive = false;
    const activePointerId = pointerId;
    pointerId = null;
    try {
      if (el.hasPointerCapture(activePointerId)) el.releasePointerCapture(activePointerId);
    } catch {}

    el.classList.remove('dragging');
    _hideDropGhost();
    if (!hasMoved || cancelled) {
      const committed = _positionToPixels(_iconPositions[key] || pos);
      el.style.left = `${committed.x}px`;
      el.style.top = `${committed.y}px`;
      return;
    }

    const metrics = getGridMetrics(_iconGrid);
    const curSpec = metrics.spec;
    const currentX = parseFloat(el.style.left) || 0;
    const currentY = parseFloat(el.style.top) || 0;
    const rawCol = Math.round((currentX - GRID_PAD_X) / curSpec.cellW);
    const rawRow = Math.round((currentY - GRID_PAD_Y) / curSpec.cellH);

    if (settingsManager.get('snapToGrid') === false && !doesPixelBoxHitWidget(currentX, currentY, curSpec.iconW, curSpec.iconH, metrics)) {
      // Freeform pixel placement (still never allowed to overlap widgets)
      _iconPositions[key] = { free: true, x: Math.round(currentX), y: Math.round(currentY), col: Math.max(0, rawCol), row: Math.max(0, rawRow) };
      _saveLayout();
      return;
    }

    const snapped = _findNearestFreeCell(rawCol, rawRow, key);
    _iconPositions[key] = snapped;
    const finalPixel = _gridToPixels(snapped.col, snapped.row);
    el.style.left = `${finalPixel.x}px`;
    el.style.top = `${finalPixel.y}px`;
    soundEngine.playSnap();
    _saveLayout();
  };

  el.addEventListener('pointerup', (e) => finishPointer(e, false));
  el.addEventListener('pointercancel', (e) => finishPointer(e, true));

  el.addEventListener('dblclick', (e) => {
    e.stopPropagation();
    if (hasMoved) return;
    _launchDesktopShortcut(def);
  });

  if (def.id && def.url) {
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      showContextMenu(e.clientX, e.clientY, [
        { label: 'Open Website', icon: 'globe', action: () => _launchDesktopShortcut(def) },
        { type: 'separator' },
        { label: 'Remove Shortcut', icon: 'trash', action: () => _removeCustomShortcut(def.id) }
      ]);
    });
  } else if (def.appId && !def.vfsPath) {
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const items = [
        { label: `Open ${def.label}`, icon: 'external-link', action: () => AppRegistry.launch(def.appId) }
      ];
      if (def.appId === 'browser') {
        items.push({ label: 'New Incognito Window', icon: 'incognito', action: () => AppRegistry.launch('browser', { incognito: true }) });
      }
      const pinned = appPackageManager.isPinnedToDock(def.appId);
      items.push(
        { type: 'separator' },
        { label: pinned ? 'Unpin from Dock' : 'Pin to Dock', icon: 'layers', action: () => appPackageManager.togglePinToDock(def.appId) },
        { label: 'Remove from Desktop', icon: 'eye-off', action: () => appPackageManager.toggleDesktopIcon(def.appId) }
      );
      if (!appPackageManager.isProtected(def.appId)) {
        items.push({
          label: `Uninstall ${def.label}`,
          icon: 'trash',
          action: () => appPackageManager.uninstallApp(def.appId)
        });
      }
      showContextMenu(e.clientX, e.clientY, items);
    });
  }

  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      _launchDesktopShortcut(def);
    }
  });

  return el;
}

function _selectIcon(el) {
  if (_selectedIcon && _selectedIcon !== el) _selectedIcon.classList.remove('selected');
  _selectedIcon = el;
  el.classList.add('selected');
}

function _deselectAll() {
  if (_selectedIcon) {
    _selectedIcon.classList.remove('selected');
    _selectedIcon = null;
  }
}

function _showShortcutDialog(initial = {}) {
  if (!_root) return;
  _root.querySelector('.vault-shortcut-modal')?.remove();
  const overlay = document.createElement('div');
  overlay.className = 'vault-shortcut-modal';
  overlay.style.cssText = 'position:absolute;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:20px;background:var(--vault-surface-overlay,rgba(5,3,12,.72));backdrop-filter:blur(8px);';
  const panel = document.createElement('form');
  panel.style.cssText = 'width:min(420px,100%);padding:22px;border:1px solid var(--vault-border-default);border-radius:14px;background:var(--vault-popover-bg,#14141e);color:var(--vault-text-primary,#f4f4f7);box-shadow:var(--vault-shadow-lg);font:13px var(--vault-font-sans,system-ui,sans-serif);';
  panel.innerHTML = '<h2 style="margin:0 0 6px;font-size:17px">Pin website to desktop</h2><p style="margin:0 0 16px;color:var(--vault-text-secondary)">Save a website as a desktop shortcut. Everything stays inside VaultOS.</p><label style="display:block;margin:10px 0 5px">Shortcut name</label><input name="label" maxlength="60" required placeholder="Website name" style="box-sizing:border-box;width:100%;padding:10px;border-radius:8px;border:1px solid var(--vault-border-default);background:var(--vault-input-bg);color:var(--vault-text-primary)"><label style="display:block;margin:12px 0 5px">Website URL</label><input name="url" type="url" required placeholder="https://example.com" style="box-sizing:border-box;width:100%;padding:10px;border-radius:8px;border:1px solid var(--vault-border-default);background:var(--vault-input-bg);color:var(--vault-text-primary)"><p data-error style="min-height:16px;color:#f87171;margin:8px 0"></p><div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" data-cancel style="padding:8px 14px;border:1px solid var(--vault-border-default);border-radius:8px;background:transparent;color:var(--vault-text-secondary);cursor:pointer">Cancel</button><button type="submit" style="padding:8px 14px;border:0;border-radius:8px;background:var(--vault-accent-primary,#8b5cf6);color:#fff;font-weight:600;cursor:pointer">Pin to desktop</button></div>';
  overlay.appendChild(panel);
  _root.appendChild(overlay);
  panel.elements.label.value = initial.label || '';
  panel.elements.url.value = initial.url || '';
  panel.querySelector('[data-cancel]').addEventListener('click', () => overlay.remove());
  overlay.addEventListener('pointerdown', (event) => { if (event.target === overlay) overlay.remove(); });
  panel.addEventListener('submit', (event) => {
    event.preventDefault();
    let url = panel.elements.url.value.trim();
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    const error = _addCustomShortcut(panel.elements.label.value, url);
    if (error) { panel.querySelector('[data-error]').textContent = error; return; }
    overlay.remove();
  });
  panel.elements.label.focus();
}

function _showPromptDialog(title, placeholder, defaultValue, onConfirm) {
  if (!_root) return;
  _root.querySelector('.vault-prompt-modal')?.remove();
  const overlay = document.createElement('div');
  overlay.className = 'vault-prompt-modal';
  overlay.style.cssText = 'position:absolute;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:20px;background:var(--vault-surface-overlay,rgba(5,3,12,.72));backdrop-filter:blur(8px);';
  const panel = document.createElement('form');
  panel.style.cssText = 'width:min(360px,100%);padding:20px;border:1px solid var(--vault-border-default);border-radius:14px;background:var(--vault-popover-bg,#14141e);color:var(--vault-text-primary,#f4f4f7);box-shadow:var(--vault-shadow-lg);font:13px var(--vault-font-sans,system-ui,sans-serif);';
  const heading = document.createElement('h3');
  heading.style.cssText = 'margin:0 0 12px;font-size:16px';
  heading.textContent = String(title || '');

  const input = document.createElement('input');
  input.name = 'val';
  input.required = true;
  input.placeholder = String(placeholder || '');
  input.value = defaultValue || '';
  input.style.cssText = 'box-sizing:border-box;width:100%;padding:10px;border-radius:8px;border:1px solid var(--vault-border-default);background:var(--vault-input-bg);color:var(--vault-text-primary);margin-bottom:14px;';

  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;justify-content:flex-end;gap:8px';
  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.textContent = 'Cancel';
  cancelBtn.style.cssText = 'padding:8px 12px;border:1px solid var(--vault-border-default);border-radius:8px;background:transparent;color:var(--vault-text-secondary);cursor:pointer;';
  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.textContent = 'Create';
  submitBtn.style.cssText = 'padding:8px 14px;border:0;border-radius:8px;background:var(--vault-accent-primary,#8b5cf6);color:#fff;font-weight:600;cursor:pointer;';

  actions.append(cancelBtn, submitBtn);
  panel.append(heading, input, actions);
  overlay.appendChild(panel);
  _root.appendChild(overlay);
  cancelBtn.addEventListener('click', () => overlay.remove());
  overlay.addEventListener('pointerdown', (e) => { if (e.target === overlay) overlay.remove(); });
  panel.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = input.value.trim();
    if (val) {
      overlay.remove();
      await onConfirm(val);
    }
  });
  input.focus();
}

function _onContextMenu(e) {
  e.preventDefault();
  showContextMenu(e.clientX, e.clientY, [
    { label: 'Add Website Shortcut', icon: 'link', action: () => _showShortcutDialog() },
    { type: 'separator' },
    {
      label: 'New Folder',
      icon: 'folder',
      action: () => {
        _showPromptDialog('New Folder', 'Folder name', 'New Folder', async (name) => {
          await virtualFS.mkdir(`/Desktop/${name}`);
          _renderIcons();
        });
      }
    },
    {
      label: 'New Text File',
      icon: 'file-text',
      action: () => {
        _showPromptDialog('New Text File', 'File name', 'Untitled.md', async (name) => {
          await virtualFS.writeFile(`/Desktop/${name}`, '# Note\n\n', 'text/markdown');
          _renderIcons();
        });
      }
    },
    { type: 'separator' },
    { label: 'Edit Widgets', icon: 'layout', action: () => Store.emit('desktop:editWidgets') },
    { label: 'Tidy Up Icons', icon: 'layout', action: tidyUpLayout },
    { label: 'Reset Icon Layout', icon: 'refresh', action: _resetLayout },
    { label: 'Personalize Desktop', icon: 'palette', action: () => AppRegistry.launch('settings') },
    { type: 'separator' },
    { label: 'About VaultOS', icon: 'info', action: () => AppRegistry.launch('about') }
  ]);
}

async function _renderIcons() {
  if (!_iconGrid) return;
  _iconGrid.textContent = '';
  _iconElements.clear();

  if (!_dropGhost) {
    _dropGhost = document.createElement('div');
    _dropGhost.className = 'vault-desktop-drop-ghost';
  }
  _iconGrid.appendChild(_dropGhost);

  let vfsItems = [];
  try {
    const list = await virtualFS.list('/Desktop');
    if (Array.isArray(list)) {
      vfsItems = list
        .filter((item) => !item.name.endsWith('.lnk'))
        .map((item) => ({
          vfsPath: item.path,
          label: item.name,
          icon: item.type === 'dir' ? 'folder' : (item.name.endsWith('.md') || item.name.endsWith('.txt') ? 'file-text' : 'file'),
          type: item.type
        }));
    }
  } catch {}

  const allIcons = [..._getVisibleDesktopIcons(), ...customShortcuts, ...vfsItems];
  for (const def of allIcons) {
    const key = _iconKey(def);
    if (!_iconPositions[key]) {
      _iconPositions[key] = _findNearestFreeCell(0, 0, key);
    }
    const iconEl = _createIcon(def);
    _iconElements.set(key, iconEl);
    _iconGrid.appendChild(iconEl);
  }
  _syncIconOccupancy();
  _selectedIcon = null;
}

export function init(mountTarget) {
  if (_root?.isConnected) return _root;

  _injectStyles();
  const mount = mountTarget || document.getElementById('vault-desktop');
  if (!mount) {
    console.warn('[Desktop] mount target not found');
    return null;
  }

  _root = document.createElement('div');
  _root.className = 'vault-desktop';
  _iconGrid = document.createElement('div');
  _iconGrid.className = 'vault-desktop-icons';
  _root.appendChild(_iconGrid);
  // Desktop Vault+ promo card temporarily disabled until Vault+ setup is finalized
  // _root.appendChild(_createVaultPlusPromo());
  mount.appendChild(_root);
  registerDesktopGridSurface(_iconGrid);
  window.VaultStars?.mount?.(_root);
  ambientWallpaperEngine.mount(_root);
  liveWallpaperEngine.mount(_root);
  backgroundVisualizerEngine.mount(_root);
  _root.appendChild(_createGreetingHeader());
  desktopWidgets.init(_root);
  // Immediately push current SettingsManager starfield knobs now that stars are mounted!
  settingsManager.applySetting('starsEnabled', settingsManager.get('starsEnabled'));

  _loadLayout();
  _renderIcons();

  _root.addEventListener('pointerdown', (e) => {
    if (e.target === _root || e.target === _iconGrid) _deselectAll();
  });
  _root.addEventListener('contextmenu', _onContextMenu);
  window.addEventListener('vaultos:shortcuts-changed', () => {
    customShortcuts = _loadCustomShortcuts();
    _loadLayout();
    _renderIcons();
  });
  window.addEventListener('vaultos:desktop-apps-changed', () => {
    _loadLayout();
    _renderIcons();
  });
  window.addEventListener('authProfileReady', _syncGreetingHeader);

  Store.on('desktop:gridChanged', ({ source } = {}) => {
    if (source === 'widgets') {
      _relocateConflictingIcons();
    }
  });

  // React to REAL settings changes!
  Store.on('settings:changed', ({ key }) => {
    if (
      key === 'desktopApps' ||
      key === 'desktopIconSize' ||
      key === 'dockPosition' ||
      key === 'dockAutoHide' ||
      key === 'topBarDensity' ||
      key === 'topBarStyle' ||
      key === 'studyMode' ||
      key === 'showDebugAppOnDesktop' ||
      key === null
    ) {
      desktopWidgets.syncToGrid({ emit: false });
      _reflowLayout();
    } else if (key === 'snapToGrid') {
      if (settingsManager.get('snapToGrid') !== false) {
        tidyUpLayout();
      }
    }
    if (
      key === null ||
      key === 'desktopGreetingEnabled' ||
      key === 'desktopGreetingTitle' ||
      key === 'desktopGreetingSubtitle' ||
      key === 'desktopGreetingAlign' ||
      key === 'seriousMode'
    ) {
      _syncGreetingHeader({ resetQuip: key === 'seriousMode' || key === null });
    }
  });

  Store.on('desktop:tidy', () => tidyUpLayout());
  Store.on('packages:changed', () => _reflowLayout());

  const handleSurfaceResize = () => {
    desktopWidgets.syncToGrid({ emit: false });
    _reflowLayout();
  };

  if (typeof ResizeObserver !== 'undefined') {
    _resizeObserver = new ResizeObserver(handleSurfaceResize);
    _resizeObserver.observe(_iconGrid);
  } else {
    _resizeHandler = handleSurfaceResize;
    window.addEventListener('resize', _resizeHandler);
  }

  Store.on('vfs:change', () => _renderIcons());

  Store.on('wallpaper:changed', (wpValue) => {
    if (!_root) return;
    if (wpValue) _root.style.setProperty('--vault-wallpaper', wpValue);
    else _root.style.removeProperty('--vault-wallpaper');
  });

  return _root;
}

export function getElement() { return _root; }

const Desktop = { init, getElement, tidyUpLayout };
export default Desktop;
