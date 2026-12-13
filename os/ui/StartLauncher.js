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
import './StartLauncher.css';

const STUDY_HIDDEN_APP_IDS = new Set(['games', 'ugs-hub']);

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

const PINNED_IDS = ['file-explorer', 'browser', 'games', 'ugs-hub', 'profile', 'terminal', 'notes', 'settings', 'vault-hub'];

// ── Styles ─────────────────────────────────────────────────────────
function _injectStyles() {
  /* Styles imported statically via CSS module */
}

// ── Helpers ────────────────────────────────────────────────────────
function _createAppTile(app) {
  const el = document.createElement('div');
  el.className = 'vault-launcher__app';

  const ico = document.createElement('span');
  ico.className = 'vault-launcher__app-icon';
  renderIconInto(ico, app.icon || app.id, { size: 36, variant: 'tile' });

  const name = document.createElement('span');
  name.className = 'vault-launcher__app-name';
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
  el.className = 'vault-launcher__all-item' + (highlightFirst ? ' top-match' : '');

  const ico = document.createElement('span');
  ico.className = 'vault-launcher__all-icon';
  renderIconInto(ico, app.icon || app.id, { size: 24, variant: 'tile' });

  const info = document.createElement('div');
  info.className = 'vault-launcher__all-info';

  const name = document.createElement('span');
  name.className = 'vault-launcher__all-name';
  name.textContent = app.name;

  const cat = document.createElement('span');
  cat.className = 'vault-launcher__app-cat';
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
    empty.className = 'vault-launcher__empty';
    empty.textContent = `No apps matched "${filter.trim()}". Maybe you need to build it next!`;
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
  _overlay.className = 'vault-launcher-overlay';
  _overlay.addEventListener('pointerdown', (e) => {
    if (e.target === _overlay) close();
  });

  // Panel
  _panel = document.createElement('div');
  _panel.className = 'vault-launcher';
  _panel.addEventListener('pointerdown', (e) => e.stopPropagation());

  // Search
  const searchWrap = document.createElement('div');
  searchWrap.className = 'vault-launcher__search';

  const searchIco = document.createElement('span');
  searchIco.className = 'vault-launcher__search-ico';
  searchIco.appendChild(createUiIconEl('search', { size: 16 }));

  _searchInput = document.createElement('input');
  _searchInput.type = 'text';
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
  escHint.className = 'vault-launcher__kbd';
  escHint.textContent = 'ESC';

  searchWrap.append(searchIco, _searchInput, escHint);

  // Pinned section
  _pinnedSection = document.createElement('div');
  _pinnedSection.className = 'vault-launcher__section';
  const pinnedHeading = document.createElement('div');
  pinnedHeading.className = 'vault-launcher__heading';
  pinnedHeading.textContent = 'Pinned';
  _pinnedGrid = document.createElement('div');
  _pinnedGrid.className = 'vault-launcher__pinned';
  _pinnedSection.appendChild(pinnedHeading);
  _pinnedSection.appendChild(_pinnedGrid);

  // All apps section
  const allSection = document.createElement('div');
  allSection.className = 'vault-launcher__section';
  const allHeading = document.createElement('div');
  allHeading.className = 'vault-launcher__heading';
  allHeading.textContent = 'All Applications';
  allSection.appendChild(allHeading);

  _allAppsList = document.createElement('div');
  _allAppsList.className = 'vault-launcher__all';

  // Footer
  const footer = document.createElement('div');
  footer.className = 'vault-launcher__footer';

  const leftBtns = document.createElement('div');
  leftBtns.className = 'vault-launcher__footer-group';

  const btnSignIn = document.createElement('button');
  btnSignIn.className = 'vault-launcher__footer-btn';
  btnSignIn.textContent = window.AuthCore?.currentUser ? 'Account' : 'Sign In';
  btnSignIn.addEventListener('click', () => {
    if (window.AuthUI) window.AuthUI.showModal();
    close();
  });

  const btnAbout = document.createElement('button');
  btnAbout.className = 'vault-launcher__footer-btn';
  btnAbout.textContent = "What's New";
  btnAbout.addEventListener('click', () => {
    AppRegistry.launch('about');
    close();
  });

  const btnSettings = document.createElement('button');
  btnSettings.className = 'vault-launcher__footer-btn';
  btnSettings.textContent = 'Settings';
  btnSettings.addEventListener('click', () => {
    AppRegistry.launch('settings');
    close();
  });

  const linkDiscord = document.createElement('a');
  linkDiscord.className = 'vault-launcher__footer-btn vault-launcher__footer-btn--discord';
  linkDiscord.href = 'https://discord.gg/Gd3UAGHhn';
  linkDiscord.target = '_blank';
  linkDiscord.rel = 'noopener noreferrer';
  linkDiscord.innerHTML = `${getUiIconSvg('discord', { size: 13 })}<span>Discord</span>`;
  linkDiscord.addEventListener('click', () => close());

  leftBtns.append(btnSignIn, btnAbout, btnSettings, linkDiscord);

  const chordHint = document.createElement('span');
  chordHint.className = 'vault-launcher__kbd';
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
