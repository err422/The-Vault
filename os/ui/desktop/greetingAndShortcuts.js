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

import Store from '../../core/Store.js';
import settingsManager from '../../core/SettingsManager.js';
import soundEngine from '../../core/SoundEngine.js';
import AppRegistry from '../../core/AppRegistry.js';
import appPackageManager from '../../core/AppPackageManager.js';
import virtualFS from '../../core/VirtualFS.js';
import { showContextMenu } from '../ContextMenu.js';
import { maybeTriggerChaos } from '../../core/VaultChaos.js';
import { renderIconInto, isAppIconKey, getCrownSvg, getUiIconSvg } from '../IconRegistry.js';
import ambientWallpaperEngine from '../AmbientWallpaperEngine.js';
import liveWallpaperEngine from '../LiveWallpaperEngine.js';
import backgroundVisualizerEngine from '../BackgroundVisualizerEngine.js';
import desktopWidgets from '../DesktopWidgets.js';
import { getLoadingQuip } from '../LoadingQuips.js';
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
} from '../DesktopGrid.js';

import {
  DEFAULT_ICONS,
  DEFAULT_ICONS_BY_ID,
  DEFAULT_DESKTOP_APP_IDS,
  STUDY_HIDDEN_APP_IDS,
  SHORTCUT_STORAGE_KEY,
  DEFAULT_GREETING_SUBTITLE,
  dState,
} from './state.js';

let _hooks = { renderIcons: () => {}, saveLayout: () => {}, findNearestFreeCell: () => ({ col: 0, row: 0 }) };
export function bindDesktopLayoutHooks(hooks) { _hooks = hooks; }


export function _getVisibleDesktopIcons() {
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

export function _saveCustomShortcuts() {
  try {
    localStorage.setItem(SHORTCUT_STORAGE_KEY, JSON.stringify(dState.customShortcuts));
    window.dispatchEvent(new CustomEvent('vaultos:shortcuts-changed'));
    return true;
  } catch (err) {
    console.warn('[Desktop] Failed to save website shortcuts:', err);
    return false;
  }
}

export function _addCustomShortcut(label, url) {
  const cleanLabel = label.trim().slice(0, 60);
  let parsed;
  try { parsed = new URL(url); } catch { parsed = null; }
  if (!cleanLabel || !parsed || !['http:', 'https:'].includes(parsed.protocol)) {
    return 'Enter a name and a valid HTTP or HTTPS website URL.';
  }
  const normalizedUrl = parsed.href;
  if (dState.customShortcuts.some((item) => item.url === normalizedUrl && item.label.toLowerCase() === cleanLabel.toLowerCase())) {
    return 'That shortcut already exists on your desktop.';
  }
  const shortcut = {
    id: 'shortcut-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2)),
    appId: 'browser',
    label: cleanLabel,
    icon: 'link',
    url: normalizedUrl
  };
  dState.customShortcuts.push(shortcut);
  if (!_saveCustomShortcuts()) {
    dState.customShortcuts.pop();
    return 'Could not save the shortcut. Browser storage may be unavailable or full.';
  }
  dState._iconPositions[_iconKey(shortcut)] = _hooks.findNearestFreeCell(0, 0);
  _hooks.renderIcons();
  _hooks.saveLayout();
  return '';
}

export function _removeCustomShortcut(id) {
  const index = dState.customShortcuts.findIndex((item) => item.id === id);
  if (index < 0) return;
  const removed = dState.customShortcuts.splice(index, 1)[0];
  try {
    if (!_saveCustomShortcuts()) {
      dState.customShortcuts.splice(index, 0, removed);
      return;
    }
  } catch {
    dState.customShortcuts.splice(index, 0, removed);
    return;
  }
  delete dState._iconPositions[_iconKey(removed)];
  _hooks.renderIcons();
  _hooks.saveLayout();
}

export function _launchDesktopShortcut(def) {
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

export function _iconKey(def) {
  return def.id || def.vfsPath || def.appId;
}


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
  if (!dState._greetingSubEl || !_isDynamicDesktopQuipActive()) return;
  clearTimeout(dState._desktopQuipFadeTimer);
  dState._greetingSubEl.style.opacity = '0';
  dState._desktopQuipFadeTimer = setTimeout(() => {
    dState._desktopQuip = getLoadingQuip('desktop', dState._desktopQuip);
    if (dState._greetingSubEl) {
      dState._greetingSubEl.textContent = dState._desktopQuip;
      dState._greetingSubEl.style.opacity = '';
    }
  }, 135);
}

export function _syncGreetingHeader({ resetQuip = false } = {}) {
  if (!dState._greetingEl || !dState._greetingTitleEl || !dState._greetingSubEl) return;
  const enabled = Boolean(settingsManager.get('desktopGreetingEnabled'));
  const align = settingsManager.get('desktopGreetingAlign') === 'center' ? 'center' : 'left';
  dState._greetingEl.classList.toggle('is-hidden', !enabled);
  dState._greetingEl.classList.toggle('vault-desktop-greeting--center', align === 'center');
  dState._greetingEl.classList.toggle('vault-desktop-greeting--left', align !== 'center');
  dState._greetingTitleEl.textContent = _resolveGreetingTitle();

  const customSub = String(settingsManager.get('desktopGreetingSubtitle') || '').trim();
  const useQuip = !customSub || customSub === DEFAULT_GREETING_SUBTITLE;
  if (useQuip) {
    if (!dState._desktopQuip || resetQuip) {
      dState._desktopQuip = getLoadingQuip('desktop');
    }
    dState._greetingSubEl.textContent = dState._desktopQuip;
    dState._greetingSubEl.style.display = '';
    dState._greetingSubEl.classList.add('is-shuffler');
    dState._greetingSubEl.title = 'Click for a fresh quote';
    dState._greetingSubEl.setAttribute('role', 'button');
    dState._greetingSubEl.setAttribute('tabindex', '0');
  } else {
    dState._greetingSubEl.textContent = customSub;
    dState._greetingSubEl.style.display = '';
    dState._greetingSubEl.classList.remove('is-shuffler');
    dState._greetingSubEl.removeAttribute('title');
    dState._greetingSubEl.removeAttribute('role');
    dState._greetingSubEl.removeAttribute('tabindex');
  }
}

export function _createGreetingHeader() {
  dState._greetingEl = document.createElement('header');
  dState._greetingEl.className = 'vault-desktop-greeting vault-desktop-greeting--left is-hidden';
  dState._greetingEl.setAttribute('aria-label', 'Desktop greeting');
  dState._greetingTitleEl = document.createElement('h1');
  dState._greetingTitleEl.className = 'vault-desktop-greeting__title';
  dState._greetingSubEl = document.createElement('p');
  dState._greetingSubEl.className = 'vault-desktop-greeting__subtitle';
  dState._greetingSubEl.addEventListener('click', (e) => {
    if (!_isDynamicDesktopQuipActive()) return;
    e.stopPropagation();
    soundEngine.playClick();
    _shuffleDesktopQuip();
  });
  dState._greetingSubEl.addEventListener('keydown', (e) => {
    if (!_isDynamicDesktopQuipActive()) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      soundEngine.playClick();
      _shuffleDesktopQuip();
    }
  });
  dState._greetingEl.append(dState._greetingTitleEl, dState._greetingSubEl);
  _syncGreetingHeader();
  return dState._greetingEl;
}


export function _createVaultPlusPromo() {
  const promo = document.createElement('button');
  promo.type = 'button';
  promo.className = 'vault-plus-promo absolute right-[22px] bottom-[84px] z-[25] flex flex-col gap-[8px] w-[min(310px,calc(100%-32px))] box-border py-[15px] px-[16px] border border-solid border-[var(--vault-accent-border,rgba(168,85,247,0.45))] rounded-[14px] bg-[var(--vault-popover-bg,rgba(18,16,28,0.94))] text-[var(--vault-text-primary,#f4f4f7)] text-left [font:inherit] shadow-[var(--vault-shadow-lg,0_14px_38px_rgba(0,0,0,0.42))] [backdrop-filter:var(--vault-glass-blur,blur(16px))] [-webkit-backdrop-filter:var(--vault-glass-blur,blur(16px))] cursor-pointer transition-[transform,border-color] duration-[150ms] ease-in-out hover:[transform:translateY(-2px)] hover:border-[var(--vault-accent-primary,#8b5cf6)]';
  const syncPromoVisibility = () => {
    promo.style.display = window.VaultAds?.canShowAds?.() === true ? 'flex' : 'none';
  };
  syncPromoVisibility();
  window.addEventListener('vaultMembershipChanged', syncPromoVisibility);
  promo.setAttribute('aria-label', 'Learn about Vault+ and browse ad-free');
  promo.innerHTML = `
    <span class="vault-plus-promo__top flex items-center justify-between gap-[10px] text-[11px] font-bold tracking-[0.08em] uppercase text-[var(--vault-accent-secondary,#a78bfa)]">
      <span class="inline-flex items-center gap-[6px]">${getCrownSvg({ size: 13 })}<span>THE WEB VAULT</span></span>
      <span>VAULT+</span>
    </span>
    <span class="vault-plus-promo__title text-[16px] leading-[1.2] font-bold">Tired of ads?</span>
    <span class="vault-plus-promo__description text-[var(--vault-text-secondary,#b5b5c4)] text-[11.5px] leading-[1.45]">Support The Web Vault and enjoy an ad-free experience with Vault+.</span>
    <span class="vault-plus-promo__cta flex items-center justify-between gap-[8px] mt-[2px] py-[8px] px-[10px] rounded-[8px] [background:var(--vault-accent-gradient,linear-gradient(110deg,#7c3aed,#8b5cf6))] text-white text-[11.5px] font-bold">
      <span>Explore Vault+ membership</span>
      <span aria-hidden="true" class="inline-flex items-center">${getUiIconSvg('arrow-up-right', { size: 14 })}</span>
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


export function _showShortcutDialog(initial = {}) {
  if (!dState._root) return;
  dState._root.querySelector('.vault-shortcut-modal')?.remove();
  const overlay = document.createElement('div');
  overlay.className = 'vault-shortcut-modal';
  overlay.style.cssText = 'position:absolute;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:20px;background:var(--vault-surface-overlay,rgba(5,3,12,.72));backdrop-filter:blur(8px);';
  const panel = document.createElement('form');
  panel.style.cssText = 'width:min(420px,100%);padding:22px;border:1px solid var(--vault-border-default);border-radius:14px;background:var(--vault-popover-bg,#14141e);color:var(--vault-text-primary,#f4f4f7);box-shadow:var(--vault-shadow-lg);font:13px var(--vault-font-sans,system-ui,sans-serif);';
  panel.innerHTML = '<h2 style="margin:0 0 6px;font-size:17px">Pin website to desktop</h2><p style="margin:0 0 16px;color:var(--vault-text-secondary)">Save a website as a desktop shortcut. Everything stays inside VaultOS.</p><label style="display:block;margin:10px 0 5px">Shortcut name</label><input name="label" maxlength="60" required placeholder="Website name" style="box-sizing:border-box;width:100%;padding:10px;border-radius:8px;border:1px solid var(--vault-border-default);background:var(--vault-input-bg);color:var(--vault-text-primary)"><label style="display:block;margin:12px 0 5px">Website URL</label><input name="url" type="url" required placeholder="https://example.com" style="box-sizing:border-box;width:100%;padding:10px;border-radius:8px;border:1px solid var(--vault-border-default);background:var(--vault-input-bg);color:var(--vault-text-primary)"><p data-error style="min-height:16px;color:#f87171;margin:8px 0"></p><div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" data-cancel style="padding:8px 14px;border:1px solid var(--vault-border-default);border-radius:8px;background:transparent;color:var(--vault-text-secondary);cursor:pointer">Cancel</button><button type="submit" style="padding:8px 14px;border:0;border-radius:8px;background:var(--vault-accent-primary,#8b5cf6);color:#fff;font-weight:600;cursor:pointer">Pin to desktop</button></div>';
  overlay.appendChild(panel);
  dState._root.appendChild(overlay);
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

export function _showPromptDialog(title, placeholder, defaultValue, onConfirm) {
  if (!dState._root) return;
  dState._root.querySelector('.vault-prompt-modal')?.remove();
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
  dState._root.appendChild(overlay);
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


