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
  if (document.getElementById('vault-launcher-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-launcher-styles';
  s.textContent = `
    .vault-launcher-overlay {
      position: fixed;
      inset: 0;
      z-index: 960;
      display: none;
      align-items: center;
      justify-content: center;
      background: rgba(4, 4, 8, 0.52);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      opacity: 0;
      transition: opacity 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vault-launcher-overlay.open {
      display: flex;
    }
    .vault-launcher-overlay.visible {
      opacity: 1;
    }

    .vault-launcher {
      width: 520px;
      max-width: 94vw;
      max-height: min(620px, 84vh);
      display: flex;
      flex-direction: column;
      background: rgba(13, 13, 20, 0.94);
      backdrop-filter: blur(26px) saturate(150%);
      -webkit-backdrop-filter: blur(26px) saturate(150%);
      border: 1px solid rgba(255, 255, 255, 0.11);
      border-radius: 16px;
      box-shadow:
        0 28px 72px rgba(0, 0, 0, 0.72),
        0  0   0  1px rgba(139, 92, 246, 0.18),
        inset 0 1px 0 rgba(255, 255, 255, 0.08);
      overflow: hidden;
      transform: translateY(10px) scale(0.97);
      opacity: 0;
      transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  opacity 150ms cubic-bezier(0.16, 1, 0.3, 1);
      font-family: var(--vault-font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
      color: #f4f4f7;
    }
    .vault-launcher-overlay.visible .vault-launcher {
      transform: translateY(0) scale(1);
      opacity: 1;
    }

    /* Search Header */
    .vault-launcher__search {
      padding: 14px 16px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
      display: flex;
      align-items: center;
      gap: 10px;
      background: rgba(255, 255, 255, 0.02);
    }
    .vault-launcher__search-ico {
      display: inline-flex;
      color: #78788a;
      flex-shrink: 0;
    }
    .vault-launcher__search input {
      flex: 1;
      border: none;
      background: transparent;
      color: #f4f4f7;
      font-size: 14.5px;
      font-weight: 500;
      outline: none;
    }
    .vault-launcher__search input::placeholder {
      color: #78788a;
      font-weight: 400;
    }
    .vault-launcher__kbd {
      font-family: var(--vault-font-mono, monospace);
      font-size: 10px;
      padding: 2px 6px;
      border-radius: 5px;
      border: 1px solid rgba(255, 255, 255, 0.10);
      background: rgba(255, 255, 255, 0.04);
      color: #8c8ca0;
      flex-shrink: 0;
    }

    /* Sections */
    .vault-launcher__section {
      padding: 12px 16px 6px;
    }
    .vault-launcher__heading {
      font-size: 10.5px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #78788a;
      margin-bottom: 8px;
    }

    /* Pinned grid */
    .vault-launcher__pinned {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
    }
    .vault-launcher__app {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      padding: 10px 6px;
      border-radius: 10px;
      border: 1px solid transparent;
      cursor: pointer;
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  border-color 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  transform 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vault-launcher__app:hover {
      background: rgba(255, 255, 255, 0.06);
      border-color: rgba(255, 255, 255, 0.08);
      transform: translateY(-1px);
    }
    .vault-launcher__app-icon {
      line-height: 1;
    }
    .vault-launcher__app-name {
      font-size: 11.5px;
      font-weight: 500;
      color: #d4d4e0;
      text-align: center;
      max-width: 84px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* All apps list */
    .vault-launcher__all {
      flex: 1;
      overflow-y: auto;
      padding: 4px 12px 10px;
      scrollbar-width: thin;
      scrollbar-color: rgba(255, 255, 255, 0.14) transparent;
    }
    .vault-launcher__all-item {
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 8px 10px;
      border-radius: 9px;
      border: 1px solid transparent;
      cursor: pointer;
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  border-color 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vault-launcher__all-item:hover,
    .vault-launcher__all-item.top-match {
      background: rgba(139, 92, 246, 0.14);
      border-color: rgba(139, 92, 246, 0.28);
    }
    .vault-launcher__all-info {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-width: 0;
    }
    .vault-launcher__all-name {
      font-size: 13px;
      font-weight: 500;
      color: #f4f4f7;
    }
    .vault-launcher__app-cat {
      font-size: 11px;
      color: #78788a;
      font-weight: 500;
    }
    .vault-launcher__empty {
      padding: 28px 12px;
      text-align: center;
      color: #78788a;
      font-size: 12.5px;
    }

    /* Footer / session */
    .vault-launcher__footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: 10px 14px;
      border-top: 1px solid rgba(255, 255, 255, 0.07);
      background: rgba(0, 0, 0, 0.22);
    }
    .vault-launcher__footer-group {
      display: flex;
      gap: 6px;
    }
    .vault-launcher__footer-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 6px 12px;
      border-radius: 7px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      text-decoration: none;
      border: 1px solid rgba(255, 255, 255, 0.08);
      background: rgba(255, 255, 255, 0.04);
      color: #c8c8d8;
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  border-color 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  color 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vault-launcher__footer-btn:hover {
      background: rgba(139, 92, 246, 0.18);
      border-color: rgba(139, 92, 246, 0.38);
      color: #ffffff;
    }
    .vault-launcher__footer-btn--discord {
      border-color: rgba(88, 101, 242, 0.36);
      background: rgba(88, 101, 242, 0.14);
      color: #c7d2fe;
    }
    .vault-launcher__footer-btn--discord:hover {
      background: rgba(88, 101, 242, 0.30);
      border-color: rgba(129, 140, 248, 0.58);
      color: #ffffff;
    }
  `;
  document.head.appendChild(s);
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
