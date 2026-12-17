/**
 * ============================================================================
 *  StartLauncher.js — Obsidian Command-Palette App Launcher for VaultOS
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  Opened via the TopMenuBar Vault logo or `Alt + Space`. Think macOS
 *  Spotlight meets Windows Start menu, dressed in obsidian dark glass.
 *  Type a couple letters and mash Enter to launch the top matching app!
 *
 *  PLAIN-ENGLISH WORKAROUND RECAP:
 *  Why do we toggle `.open` with `display: flex` + `requestAnimationFrame`
 *  before setting `.visible`? Because CSS transitions refuse to animate
 *  from `display: none` directly — splitting them gives us a butter-smooth
 *  150ms scale-and-fade entrance every single time.
 *
 *  FUTURE-YOU TODO:
 *  - Add Up/Down arrow keyboard navigation through filtered app rows.
 *  - Show quick math answers (e.g. typing `42 * 9`) right inside search!
 * ============================================================================
 */

import Store from '../core/Store.js';
import AppRegistry from '../core/AppRegistry.js';
import settingsManager from '../core/SettingsManager.js';
import { renderIconInto, createUiIconEl, getUiIconSvg } from './IconRegistry.js';

const STUDY_HIDDEN_APP_IDS = new Set(['games', 'ugs-hub', 'obsidian-casino']);

let _overlay = null;
let _panel = null;
let _searchInput = null;
let _pinnedSection = null;
let _pinnedGrid = null;
let _allAppsList = null;
let _open = false;
let _topMatchApp = null;
let _launcherKeydownHandler = null;
let _unsubs = [];

const PINNED_IDS = ['file-explorer', 'browser', 'games', 'ugs-hub', 'obsidian-casino', 'profile', 'terminal', 'notes', 'settings', 'vault-hub'];

// ── Styles ─────────────────────────────────────────────────────────
function _injectStyles() {
  /* Styled with Tailwind utility classes */
}

const LAUNCHER_KBD_CLASS =
  'vault-launcher__kbd font-mono text-[10px] py-[2px] px-[6px] rounded-[5px] border border-solid border-[var(--vault-border-default)] bg-[var(--vault-surface-raised)] text-[var(--vault-text-muted)] shrink-0';
const LAUNCHER_FOOTER_BTN_CLASS =
  'vault-launcher__footer-btn appearance-none inline-flex items-center gap-[5px] py-[6px] px-[12px] rounded-[7px] text-[12px] font-medium cursor-pointer no-underline border border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-surface-raised)] text-[var(--vault-text-secondary)] transition-[background,border-color,color] duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-[var(--vault-accent-soft)] hover:border-[var(--vault-accent-border)] hover:text-[var(--vault-text-primary)]';

// ── Helpers ────────────────────────────────────────────────────────
function _createAppTile(app) {
  const el = document.createElement('div');
  el.className = 'vault-launcher__app flex flex-col items-center gap-[6px] py-[10px] px-[6px] rounded-[10px] border border-solid border-transparent cursor-pointer transition-[background,border-color,transform] duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-[var(--vault-surface-hover)] hover:border-[var(--vault-border-subtle)] hover:[transform:translateY(-1px)]';

  const ico = document.createElement('span');
  ico.className = 'vault-launcher__app-icon leading-none';
  renderIconInto(ico, app.icon || app.id, { size: 36, variant: 'tile' });

  const name = document.createElement('span');
  name.className = 'vault-launcher__app-name text-[11.5px] font-medium text-[var(--vault-text-primary)] text-center max-w-[84px] overflow-hidden text-ellipsis whitespace-nowrap';
  name.textContent = app.name;

  el.appendChild(ico);
  el.appendChild(name);

  el.addEventListener('click', () => {
    AppRegistry.launch(app.id);
    close();
  });
  return el;
}

function _createAppRow(app, highlightFirst) {
  const el = document.createElement('div');
  el.className =
    'vault-launcher__all-item flex items-center gap-[11px] py-[8px] px-[10px] rounded-[9px] border border-solid border-transparent cursor-pointer transition-[background,border-color] duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-[var(--vault-accent-soft)] hover:border-[var(--vault-accent-border)] [&.top-match]:bg-[var(--vault-accent-soft)] [&.top-match]:border-[var(--vault-accent-border)]' +
    (highlightFirst ? ' top-match' : '');

  const ico = document.createElement('span');
  ico.className = 'vault-launcher__all-icon';
  renderIconInto(ico, app.icon || app.id, { size: 24, variant: 'tile' });

  const info = document.createElement('div');
  info.className = 'vault-launcher__all-info flex-1 flex items-center justify-between gap-[8px] min-w-0';

  const name = document.createElement('span');
  name.className = 'vault-launcher__all-name text-[13px] font-medium text-[var(--vault-text-primary)]';
  name.textContent = app.name;

  const cat = document.createElement('span');
  cat.className = 'vault-launcher__app-cat text-[11px] text-[var(--vault-text-muted)] font-medium';
  cat.textContent = app.category || '';

  info.appendChild(name);
  info.appendChild(cat);

  el.appendChild(ico);
  el.appendChild(info);

  el.addEventListener('click', () => {
    AppRegistry.launch(app.id);
    close();
  });
  return el;
}

function _renderApps(filter = '') {
  if (!_pinnedGrid || !_allAppsList) return;
  const studyMode = Boolean(settingsManager.get('studyMode'));
  const showDebug = Boolean(settingsManager.get('showDebugAppOnDesktop'));
  const q = filter.trim().toLowerCase();
  const all = AppRegistry.getAllApps().filter((a) => {
    if (studyMode && STUDY_HIDDEN_APP_IDS.has(a.id)) return false;
    if (a.hidden) {
      if (a.id === 'vault-debug' && (showDebug || q.includes('debug'))) return true;
      return false;
    }
    return true;
  });
  const filtered = q
    ? all.filter(a =>
        (a.name || '').toLowerCase().includes(q) ||
        (a.category || '').toLowerCase().includes(q) ||
        (a.id || '').toLowerCase().includes(q)
      )
    : all;

  // Hide pinned grid when actively searching so results jump straight to the top
  if (_pinnedSection) _pinnedSection.style.display = q ? 'none' : '';
  _pinnedGrid.textContent = '';
  if (!q) {
    for (const id of PINNED_IDS) {
      if (studyMode && STUDY_HIDDEN_APP_IDS.has(id)) continue;
      const app = AppRegistry.getApp(id);
      if (app) _pinnedGrid.appendChild(_createAppTile(app));
    }
  }

  _allAppsList.textContent = '';
  const sorted = [...filtered].sort((a, b) => a.name.localeCompare(b.name));
  _topMatchApp = q && sorted.length ? sorted[0] : null;

  if (sorted.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'vault-launcher__empty py-[28px] px-[12px] text-center text-[var(--vault-text-muted)] text-[12.5px]';
    empty.textContent = `Nothing matched "${filter.trim()}".`;
    _allAppsList.appendChild(empty);
    return;
  }

  sorted.forEach((app, idx) => {
    _allAppsList.appendChild(_createAppRow(app, Boolean(q && idx === 0)));
  });
}

// ── Open / Close ───────────────────────────────────────────────────
function open() {
  if (_open) return;
  _open = true;
  _overlay.classList.add('open');
  _renderApps();
  requestAnimationFrame(() => {
    _overlay.classList.add('visible');
    _searchInput?.focus();
  });
}

function close() {
  if (!_open) return;
  _open = false;
  _overlay.classList.remove('visible');
  window.setTimeout(() => {
    if (!_open) _overlay?.classList.remove('open');
  }, 155);
  if (_searchInput) _searchInput.value = '';
  _topMatchApp = null;
}

function toggle() {
  _open ? close() : open();
}

// ── Public init ─────────────────────────────────────────────────────
export function init() {
  _injectStyles();

  // Overlay
  _overlay = document.createElement('div');
  _overlay.className = 'vault-launcher-overlay group fixed inset-0 z-[960] hidden [&.open]:flex items-center justify-center bg-[var(--vault-surface-overlay,rgba(4,4,8,0.52))] backdrop-blur-[8px] opacity-0 [&.visible]:opacity-100 transition-opacity duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)]';
  _overlay.addEventListener('pointerdown', (e) => {
    if (e.target === _overlay) close();
  });

  // Panel
  _panel = document.createElement('div');
  _panel.className = 'vault-launcher w-[520px] max-w-[94vw] max-h-[min(620px,84dvh)] flex flex-col bg-[var(--vault-popover-bg,rgba(13,13,20,0.94))] [backdrop-filter:var(--vault-glass-blur-heavy,blur(26px)_saturate(150%))] [-webkit-backdrop-filter:var(--vault-glass-blur-heavy,blur(26px)_saturate(150%))] border border-solid border-[var(--vault-border-default)] rounded-[16px] shadow-[var(--vault-shadow-lg,0_28px_72px_rgba(0,0,0,0.72))] overflow-hidden [transform:translateY(10px)_scale(0.97)] opacity-0 group-[.visible]:[transform:translateY(0)_scale(1)] group-[.visible]:opacity-100 transition-[transform,opacity] duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)] font-sans text-[var(--vault-text-primary)]';
  _panel.addEventListener('pointerdown', (e) => e.stopPropagation());

  // Search
  const searchWrap = document.createElement('div');
  searchWrap.className = 'vault-launcher__search py-[14px] px-[16px] border-b border-solid border-[var(--vault-border-subtle)] flex items-center gap-[10px] bg-[var(--vault-surface-base)]';

  const searchIco = document.createElement('span');
  searchIco.className = 'vault-launcher__search-ico inline-flex text-[var(--vault-text-muted)] shrink-0';
  searchIco.appendChild(createUiIconEl('search', { size: 16 }));

  _searchInput = document.createElement('input');
  _searchInput.type = 'text';
  _searchInput.className = 'flex-1 border-0 bg-transparent text-[var(--vault-text-primary)] text-[14.5px] font-medium outline-none placeholder:text-[var(--vault-text-muted)] placeholder:font-normal';
  _searchInput.placeholder = 'Search VaultOS apps...';
  _searchInput.addEventListener('input', () => _renderApps(_searchInput.value));
  _searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && _topMatchApp) {
      e.preventDefault();
      AppRegistry.launch(_topMatchApp.id);
      close();
    }
  });

  const escHint = document.createElement('span');
  escHint.className = LAUNCHER_KBD_CLASS;
  escHint.textContent = 'ESC';

  searchWrap.append(searchIco, _searchInput, escHint);

  // Pinned section
  _pinnedSection = document.createElement('div');
  _pinnedSection.className = 'vault-launcher__section pt-[12px] px-[16px] pb-[6px]';
  const pinnedHeading = document.createElement('div');
  pinnedHeading.className = 'vault-launcher__heading text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--vault-text-muted)] mb-[8px]';
  pinnedHeading.textContent = 'Pinned';
  _pinnedGrid = document.createElement('div');
  _pinnedGrid.className = 'vault-launcher__pinned grid grid-cols-4 gap-[6px]';
  _pinnedSection.appendChild(pinnedHeading);
  _pinnedSection.appendChild(_pinnedGrid);

  // All apps section
  const allSection = document.createElement('div');
  allSection.className = 'vault-launcher__section pt-[12px] px-[16px] pb-[6px]';
  const allHeading = document.createElement('div');
  allHeading.className = 'vault-launcher__heading text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--vault-text-muted)] mb-[8px]';
  allHeading.textContent = 'All Applications';
  allSection.appendChild(allHeading);

  _allAppsList = document.createElement('div');
  _allAppsList.className = 'vault-launcher__all flex-1 overflow-y-auto pt-[4px] px-[12px] pb-[10px] [scrollbar-width:thin]';

  // Footer
  const footer = document.createElement('div');
  footer.className = 'vault-launcher__footer flex justify-between items-center gap-[8px] py-[10px] px-[14px] border-t border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-surface-sunken)]';

  const leftBtns = document.createElement('div');
  leftBtns.className = 'vault-launcher__footer-group flex gap-[6px]';

  const btnSignIn = document.createElement('button');
  btnSignIn.className = LAUNCHER_FOOTER_BTN_CLASS;
  btnSignIn.textContent = window.AuthCore?.currentUser ? 'Account' : 'Sign In';
  btnSignIn.addEventListener('click', () => {
    if (window.AuthUI) window.AuthUI.showModal();
    close();
  });

  const btnAbout = document.createElement('button');
  btnAbout.className = LAUNCHER_FOOTER_BTN_CLASS;
  btnAbout.textContent = "What's New";
  btnAbout.addEventListener('click', () => {
    AppRegistry.launch('about');
    close();
  });

  const btnSettings = document.createElement('button');
  btnSettings.className = LAUNCHER_FOOTER_BTN_CLASS;
  btnSettings.textContent = 'Settings';
  btnSettings.addEventListener('click', () => {
    AppRegistry.launch('settings');
    close();
  });

  const linkDiscord = document.createElement('a');
  linkDiscord.className = 'vault-launcher__footer-btn vault-launcher__footer-btn--discord inline-flex items-center gap-[5px] py-[6px] px-[12px] rounded-[7px] text-[12px] font-medium cursor-pointer no-underline border border-solid border-[rgba(88,101,242,0.36)] bg-[rgba(88,101,242,0.14)] text-[#818cf8] in-data-[theme=light]:text-[#4f46e5] transition-[background,border-color,color] duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-[#5865F2] hover:border-[#5865F2] hover:text-white';
  linkDiscord.href = 'https://discord.gg/Gd3UAGHhn';
  linkDiscord.target = '_blank';
  linkDiscord.rel = 'noopener noreferrer';
  linkDiscord.innerHTML = `${getUiIconSvg('discord', { size: 13 })}<span>Discord</span>`;
  linkDiscord.addEventListener('click', () => close());

  leftBtns.append(btnSignIn, btnAbout, btnSettings, linkDiscord);

  const chordHint = document.createElement('span');
  chordHint.className = LAUNCHER_KBD_CLASS;
  chordHint.textContent = 'Alt + Space';

  footer.append(leftBtns, chordHint);

  // Assemble
  _panel.appendChild(searchWrap);
  _panel.appendChild(_pinnedSection);
  _panel.appendChild(allSection);
  _panel.appendChild(_allAppsList);
  _panel.appendChild(footer);

  _overlay.appendChild(_panel);
  document.body.appendChild(_overlay);

  // Global keyboard: Alt+Space toggles launcher; Escape closes.
  const handleLauncherKeydown = (e) => {
    if (e.key === 'Escape' && _open) {
      close();
      e.preventDefault();
      return;
    }
    const isSpace = e.key === ' ' || e.key === 'Space' || e.code === 'Space';
    if (isSpace && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      toggle();
    }
  };
  document.addEventListener('keydown', handleLauncherKeydown);
  _launcherKeydownHandler = handleLauncherKeydown;

  _unsubs.push(Store.on('launcher:toggle', toggle));
  _unsubs.push(Store.on('user:changed', () => {
    if (_open) _renderApps(_searchInput?.value || '');
  }));
  const onPackagesUpdated = () => {
    if (_open) _renderApps(_searchInput?.value || '');
  };
  _unsubs.push(Store.on('packages:changed', onPackagesUpdated));
  _unsubs.push(Store.on('app:registered', onPackagesUpdated));
  _unsubs.push(Store.on('app:unregistered', onPackagesUpdated));
  _unsubs.push(Store.on('settings:changed', ({ key }) => {
    if ((key === 'studyMode' || key === null) && _open) {
      _renderApps(_searchInput?.value || '');
    }
  }));
}

export function destroy() {
  if (_launcherKeydownHandler) {
    document.removeEventListener('keydown', _launcherKeydownHandler);
    _launcherKeydownHandler = null;
  }
  for (const u of _unsubs) u();
  _unsubs = [];
  if (_overlay) _overlay.remove();
}

export function isOpen() { return _open; }

const StartLauncher = { init, destroy, isOpen, open, close, toggle };
export default StartLauncher;
