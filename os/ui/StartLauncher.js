/**
 * ============================================================================
 *  StartLauncher.js — Spotlight 2.0 Global Command Palette for VaultOS
 * ============================================================================
 *  Upgrades the Start Launcher directly into Spotlight 2.0 (`Alt+Space` or
 *  `Ctrl+K` or Top Bar Vault logo):
 *    • Unified search across Apps, Activity Hub games, and Vault Notes
 *    • Live zero-eval Calculator & Unit Conversions with 1-click copy
 *    • Instant Tab Cloak switching & about:blank / Blob launching
 *    • System commands (Study Mode, Boss Key Decoy Screen, Lock, Vault Locker,
 *      Vault Versus, Obsidian Crates, Theme toggle, Potato Mode, Mute)
 *    • Full keyboard navigation (↑/↓, Enter, Esc)
 * ============================================================================
 */

import Store from '../core/Store.js';
import AppRegistry from '../core/AppRegistry.js';
import settingsManager from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import virtualFS from '../core/VirtualFS.js';
import notificationManager from '../core/NotificationManager.js';
import { evaluateSpotlightQuery } from '../core/spotlightMath.js';
import {
  CLOAK_PRESETS,
  launchAboutBlank,
  launchBlobTab,
  openPrebootGateNow,
  syncSettingsToPrebootStorage
} from '../core/cloakEngine.js';
import { renderIconInto, createUiIconEl, getUiIconSvg } from './IconRegistry.js';

const STUDY_HIDDEN_APP_IDS = new Set(['games', 'ugs-hub', 'obsidian-casino', 'vault-versus']);

let _overlay = null;
let _panel = null;
let _searchInput = null;
let _pinnedSection = null;
let _pinnedGrid = null;
let _resultsSection = null;
let _resultsHeading = null;
let _resultsList = null;
let _open = false;
let _activeIndex = 0;
let _currentEntries = [];
let _launcherKeydownHandler = null;
let _unsubs = [];

let _gamesIndexCache = null;
let _gamesLoading = false;
let _notesIndexCache = [];

const PINNED_IDS = [
  'file-explorer',
  'browser',
  'games',
  'vault-versus',
  'obsidian-casino',
  'vault-locker',
  'notes',
  'settings'
];

const LAUNCHER_KBD_CLASS =
  'vault-launcher__kbd font-mono text-[10px] py-[2px] px-[6px] rounded-[5px] border border-solid border-[var(--vault-border-default)] bg-[var(--vault-surface-raised)] text-[var(--vault-text-muted)] shrink-0';
const LAUNCHER_FOOTER_BTN_CLASS =
  'vault-launcher__footer-btn appearance-none inline-flex items-center gap-[5px] py-[6px] px-[10px] rounded-[7px] text-[12px] font-medium cursor-pointer no-underline border border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-surface-raised)] text-[var(--vault-text-secondary)] transition-[background,border-color,color] duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-[var(--vault-accent-soft)] hover:border-[var(--vault-accent-border)] hover:text-[var(--vault-text-primary)]';

function _ensureGamesIndex() {
  if (_gamesIndexCache || _gamesLoading) return;
  _gamesLoading = true;
  fetch('./Data/games.json', { cache: 'force-cache' })
    .then((res) => (res.ok ? res.json() : []))
    .then((data) => {
      const list = Array.isArray(data) ? data : (Array.isArray(data?.games) ? data.games : []);
      _gamesIndexCache = list
        .map((g) => {
          const title = typeof g === 'string' ? g : (g?.title || g?.name || '');
          return title ? { title: String(title), key: String(title).toLowerCase() } : null;
        })
        .filter(Boolean);
      if (_open && _searchInput?.value?.trim()) {
        _renderResults(_searchInput.value);
      }
    })
    .catch(() => {
      _gamesIndexCache = [];
    })
    .finally(() => {
      _gamesLoading = false;
    });
}

async function _refreshNotesIndex() {
  const collected = [];
  const seen = new Set();
  for (const dir of ['/Notes', '/Documents']) {
    try {
      const items = await virtualFS.list(dir);
      if (!Array.isArray(items)) continue;
      for (const item of items) {
        if (!item || item.type === 'folder') continue;
        const name = item.name || item.path?.split('/').pop() || '';
        if (!name || !/\.(md|txt|note)$/i.test(name)) continue;
        const path = item.path || `${dir}/${name}`;
        if (seen.has(path)) continue;
        seen.add(path);
        collected.push({
          name: name.replace(/\.(md|txt|note)$/i, ''),
          fullName: name,
          path,
          key: name.toLowerCase()
        });
      }
    } catch {}
  }
  _notesIndexCache = collected;
  if (_open && _searchInput?.value?.trim()) {
    _renderResults(_searchInput.value);
  }
}

function _buildSystemCommands(studyMode) {
  const curTheme = settingsManager.get('theme') || 'dark';
  const curMuted = settingsManager.get('soundEnabled') === false;
  const cmds = [
    {
      id: 'cmd:decoy-docs',
      group: 'Stealth & Decoy',
      title: 'Boss Key Decoy: Google Docs Essay',
      subtitle: 'Instant editable essay screen + mute audio & freeze active windows',
      badge: 'Decoy',
      keywords: 'decoy boss key disguise essay docs panic mute freeze hide',
      icon: 'file',
      run: () => Store.emit('decoy:activate', { mode: 'docs' })
    },
    {
      id: 'cmd:decoy-graph',
      group: 'Stealth & Decoy',
      title: 'Boss Key Decoy: Graphing Calculator',
      subtitle: 'Instant interactive Desmos-style plotter + mute audio & freeze',
      badge: 'Decoy',
      keywords: 'decoy boss key graphing calculator desmos math panic mute freeze',
      icon: 'sliders',
      run: () => Store.emit('decoy:activate', { mode: 'graphing' })
    },
    {
      id: 'cmd:about-blank',
      group: 'Cloak & Launch',
      title: 'Launch in about:blank Tab',
      subtitle: 'Open VaultOS inside a cloaked about:blank container right now',
      badge: 'about:blank',
      keywords: 'about blank about:blank cloak launch stealth tab',
      icon: 'external',
      run: () => {
        const cfg = syncSettingsToPrebootStorage(settingsManager.getAll());
        const res = launchAboutBlank(cfg, { redirectOriginal: true });
        if (!res.ok) {
          notificationManager.notify({
            title: 'Popup Blocked',
            message: 'Allow popups for this site or try Open Blob Tab from Spotlight.',
            type: 'warning'
          });
        }
      }
    },
    {
      id: 'cmd:blob-tab',
      group: 'Cloak & Launch',
      title: 'Launch in Blob URL Tab',
      subtitle: 'Alternative cloaked tab launcher using a temporary Blob document',
      badge: 'Blob',
      keywords: 'blob tab cloak launch about blank fallback',
      icon: 'external',
      run: () => {
        const cfg = syncSettingsToPrebootStorage(settingsManager.getAll());
        const res = launchBlobTab(cfg, { redirectOriginal: true });
        if (!res.ok) {
          notificationManager.notify({
            title: 'Popup Blocked',
            message: 'Allow popups for this site to open a Blob tab.',
            type: 'warning'
          });
        }
      }
    },
    {
      id: 'cmd:study-mode',
      group: 'System',
      title: studyMode ? 'Disable Study Mode' : 'Enable Study Mode',
      subtitle: studyMode
        ? 'Restore Activity Hub, Obsidian Casino & Vault Versus'
        : 'Hide games & casino and let your desktop companion nap quietly',
      badge: studyMode ? 'ON' : 'OFF',
      keywords: 'study mode focus school hide games',
      icon: 'shield',
      run: () => {
        const next = !studyMode;
        settingsManager.set('studyMode', next);
        soundEngine.playToggle(next);
        notificationManager.notify({
          title: next ? 'Study Mode Enabled' : 'Study Mode Disabled',
          message: next ? 'Entertainment apps hidden and companion resting.' : 'All VaultOS apps restored.',
          type: 'info'
        });
      }
    },
    {
      id: 'cmd:lock',
      group: 'System',
      title: 'Lock Screen',
      subtitle: 'Immediately lock VaultOS',
      badge: 'Alt+Shift+L',
      keywords: 'lock screen sleep sign out privacy',
      icon: 'lock',
      run: () => {
        soundEngine.playLock();
        Store.emit('vault:lock');
        window.authSystem?.lockScreen?.();
      }
    },
    {
      id: 'cmd:theme-toggle',
      group: 'System',
      title: curTheme === 'light' ? 'Switch to Dark Obsidian Theme' : 'Switch to Light Paper Theme',
      subtitle: 'Toggle desktop color theme instantly',
      badge: curTheme === 'light' ? 'Dark' : 'Light',
      keywords: 'theme dark light paper obsidian amoled appearance',
      icon: 'sun',
      run: () => {
        settingsManager.set('theme', curTheme === 'light' ? 'dark' : 'light');
        soundEngine.playClick();
      }
    },
    {
      id: 'cmd:mute-toggle',
      group: 'System',
      title: curMuted ? 'Unmute System Audio' : 'Mute System & Media Audio',
      subtitle: 'Silence or restore VaultOS sounds and Vault Music',
      badge: curMuted ? 'Muted' : 'Audio',
      keywords: 'mute unmute silence sound audio volume quiet',
      icon: 'volume',
      run: () => {
        const nextSound = curMuted;
        settingsManager.set('soundEnabled', nextSound);
        Store.emit('audio:globalMute', { muted: !nextSound });
      }
    },
    {
      id: 'cmd:preboot-gate',
      group: 'Cloak & Launch',
      title: 'Re-run Pre-Boot Cloak Setup Gate',
      subtitle: 'Open the 3-step cloak, bookmarklet & launcher wizard',
      badge: '?setup=1',
      keywords: 'setup gate wizard preboot cloak bookmarklet',
      icon: 'sliders',
      run: () => openPrebootGateNow()
    },
    {
      id: 'cmd:locker',
      group: 'Personalization',
      title: 'Open Vault Locker',
      subtitle: 'Customize Boot Screen Themes, Window Borders, Cursor Trails & Trade-Ups',
      badge: 'Locker',
      keywords: 'locker boot screen bios cosmetics skins borders trails trade up',
      icon: 'sparkles',
      run: () => AppRegistry.launch('vault-locker')
    }
  ];

  if (!studyMode) {
    cmds.push(
      {
        id: 'cmd:crates',
        group: 'Entertainment',
        title: 'Open Obsidian Crates (Case Unboxing)',
        subtitle: 'Unbox Sentinel, Retro BIOS & Prestige crates in Obsidian Casino',
        badge: 'Crates',
        keywords: 'crates case unboxing casino gambling skins keys trade up',
        icon: 'sparkles',
        run: () => AppRegistry.launch('obsidian-casino', { view: 'crates' })
      },
      {
        id: 'cmd:versus',
        group: 'Entertainment',
        title: 'Launch Vault Versus (1v1 Multiplayer)',
        subtitle: 'Chess, Connect 4, Battleship, Ultimate TTT, Typing Race & Reaction Duel',
        badge: '1v1',
        keywords: 'versus multiplayer 1v1 chess connect 4 battleship tic tac toe typing reaction',
        icon: 'gamepad',
        run: () => AppRegistry.launch('vault-versus')
      }
    );
  }

  return cmds;
}

function _buildCloakPresetCommands() {
  return CLOAK_PRESETS.filter((p) => p.id !== 'custom').map((preset) => ({
    id: `cloak:${preset.id}`,
    group: 'Tab Cloak Presets',
    title: preset.id === 'none' ? 'Reset Tab Cloak (Default VaultOS)' : `Cloak Tab as ${preset.name}`,
    subtitle: preset.title,
    badge: 'Cloak',
    favicon: preset.icon,
    keywords: `cloak tab disguise ${preset.id} ${preset.name} ${preset.shortName} ${preset.title}`.toLowerCase(),
    run: () => {
      settingsManager.set('tabAppearancePreset', preset.id);
      soundEngine.playClick();
      notificationManager.notify({
        title: preset.id === 'none' ? 'Tab Cloak Cleared' : `Tab Cloaked: ${preset.shortName}`,
        message: preset.title,
        type: 'success',
        duration: 2400
      });
    }
  }));
}

function _createAppTile(app) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'vault-launcher__app appearance-none bg-transparent flex flex-col items-center gap-[6px] py-[10px] px-[6px] rounded-[10px] border border-solid border-transparent cursor-pointer transition-[background,border-color,transform] duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-[var(--vault-surface-hover)] hover:border-[var(--vault-border-subtle)] hover:[transform:translateY(-1px)]';

  const ico = document.createElement('span');
  ico.className = 'vault-launcher__app-icon leading-none';
  renderIconInto(ico, app.icon || app.id, { size: 34, variant: 'tile' });

  const name = document.createElement('span');
  name.className = 'vault-launcher__app-name text-[11.5px] font-medium text-[var(--vault-text-primary)] text-center max-w-[92px] overflow-hidden text-ellipsis whitespace-nowrap';
  name.textContent = app.name;

  el.append(ico, name);
  el.addEventListener('click', () => {
    soundEngine.playClick();
    AppRegistry.launch(app.id);
    close();
  });
  return el;
}

function _createResultRow(entry, idx, isSelected) {
  const el = document.createElement('div');
  el.dataset.spotIdx = String(idx);
  const isMath = entry.kind === 'math';
  el.className = isMath
    ? `vault-launcher__all-item flex items-center justify-between gap-[12px] py-[11px] px-[13px] mb-[6px] rounded-[11px] border border-solid cursor-pointer transition-[background,border-color] duration-[120ms] ${
        isSelected
          ? 'bg-[var(--vault-accent-soft)] border-[var(--vault-accent-border)]'
          : 'bg-[var(--vault-surface-raised)] border-[var(--vault-border-subtle)] hover:border-[var(--vault-accent-border)]'
      }`
    : `vault-launcher__all-item flex items-center gap-[11px] py-[7.5px] px-[10px] rounded-[9px] border border-solid cursor-pointer transition-[background,border-color] duration-[120ms] ${
        isSelected
          ? 'top-match bg-[var(--vault-accent-soft)] border-[var(--vault-accent-border)]'
          : 'border-transparent hover:bg-[var(--vault-surface-hover)]'
      }`;

  if (isMath) {
    const left = document.createElement('div');
    left.className = 'min-w-0 flex-1';
    const expr = document.createElement('div');
    expr.className = 'text-[11px] font-mono uppercase tracking-[0.05em] text-[var(--vault-text-muted)]';
    expr.textContent = entry.subtitle;
    const ans = document.createElement('div');
    ans.className = 'text-[20px] font-bold font-mono tabular-nums text-[var(--vault-text-primary)] tracking-[-0.02em] truncate';
    ans.textContent = `= ${entry.title}`;
    left.append(expr, ans);

    const copyTag = document.createElement('span');
    copyTag.className = 'font-mono text-[10.5px] py-[4px] px-[9px] rounded-[6px] border border-solid border-[var(--vault-accent-border)] bg-[var(--vault-accent-soft)] text-[var(--vault-text-primary)] shrink-0';
    copyTag.textContent = 'Enter · Copy';
    el.append(left, copyTag);
  } else {
    const ico = document.createElement('span');
    ico.className = 'vault-launcher__all-icon inline-flex items-center justify-center w-[26px] h-[26px] rounded-[7px] shrink-0 overflow-hidden bg-[var(--vault-surface-raised)] text-[var(--vault-accent-secondary)]';
    if (entry.appIcon) {
      ico.className = 'vault-launcher__all-icon inline-flex items-center justify-center shrink-0';
      renderIconInto(ico, entry.appIcon, { size: 24, variant: 'tile' });
    } else if (entry.favicon) {
      const img = document.createElement('img');
      img.src = entry.favicon;
      img.alt = '';
      img.className = 'w-[16px] h-[16px] object-contain rounded-[3px]';
      ico.appendChild(img);
    } else {
      ico.appendChild(createUiIconEl(entry.uiIcon || 'sparkles', { size: 14 }));
    }

    const info = document.createElement('div');
    info.className = 'vault-launcher__all-info flex-1 flex items-center justify-between gap-[10px] min-w-0';

    const textCol = document.createElement('div');
    textCol.className = 'min-w-0 flex-1';

    const name = document.createElement('div');
    name.className = 'vault-launcher__all-name text-[13px] font-medium text-[var(--vault-text-primary)] truncate';
    name.textContent = entry.title;

    textCol.appendChild(name);
    if (entry.subtitle) {
      const sub = document.createElement('div');
      sub.className = 'text-[11px] text-[var(--vault-text-muted)] truncate';
      sub.textContent = entry.subtitle;
      textCol.appendChild(sub);
    }

    const badge = document.createElement('span');
    badge.className = 'vault-launcher__app-cat text-[10.5px] font-mono text-[var(--vault-text-muted)] shrink-0';
    badge.textContent = entry.badge || '';

    info.append(textCol, badge);
    el.append(ico, info);
  }

  el.addEventListener('mouseenter', () => {
    if (_activeIndex !== idx) {
      _activeIndex = idx;
      _syncSelectedHighlight();
    }
  });
  el.addEventListener('click', () => {
    _executeEntry(entry);
  });
  return el;
}

function _syncSelectedHighlight() {
  if (!_resultsList) return;
  const rows = _resultsList.querySelectorAll('[data-spot-idx]');
  rows.forEach((row) => {
    const idx = Number(row.dataset.spotIdx);
    const active = idx === _activeIndex;
    row.classList.toggle('top-match', active);
    row.classList.toggle('bg-[var(--vault-accent-soft)]', active);
    row.classList.toggle('border-[var(--vault-accent-border)]', active);
    if (!active) {
      row.classList.remove('border-[var(--vault-accent-border)]');
    }
    if (active) {
      row.scrollIntoView({ block: 'nearest' });
    }
  });
}

function _executeEntry(entry) {
  if (!entry || typeof entry.run !== 'function') return;
  soundEngine.playClick();
  entry.run();
  if (!entry.keepOpen) close();
}

function _renderResults(filter = '') {
  if (!_pinnedGrid || !_resultsList) return;
  const studyMode = Boolean(settingsManager.get('studyMode'));
  const showDebug = Boolean(settingsManager.get('showDebugAppOnDesktop'));
  const raw = filter.trim();
  const q = raw.toLowerCase();

  const allApps = AppRegistry.getAllApps().filter((a) => {
    if (studyMode && STUDY_HIDDEN_APP_IDS.has(a.id)) return false;
    if (a.hidden) {
      if (a.id === 'vault-debug' && (showDebug || q.includes('debug'))) return true;
      return false;
    }
    return true;
  });

  if (_pinnedSection) _pinnedSection.style.display = q ? 'none' : '';
  _pinnedGrid.textContent = '';
  if (!q) {
    for (const id of PINNED_IDS) {
      if (studyMode && STUDY_HIDDEN_APP_IDS.has(id)) continue;
      const app = AppRegistry.getApp(id);
      if (app) _pinnedGrid.appendChild(_createAppTile(app));
    }
  }

  const entries = [];

  if (!q) {
    if (_resultsHeading) _resultsHeading.textContent = 'All Applications & Quick Actions';
    const sorted = [...allApps].sort((a, b) => a.name.localeCompare(b.name));
    for (const app of sorted) {
      entries.push({
        kind: 'app',
        group: 'Applications',
        title: app.name,
        subtitle: '',
        badge: app.category || 'App',
        appIcon: app.icon || app.id,
        run: () => AppRegistry.launch(app.id)
      });
    }
  } else {
    if (_resultsHeading) _resultsHeading.textContent = 'Spotlight Results';

    // 1. Live Calculator / Unit Conversion
    const mathRes = evaluateSpotlightQuery(raw);
    if (mathRes) {
      entries.push({
        kind: 'math',
        group: 'Instant Answer',
        title: mathRes.formatted,
        subtitle: mathRes.kind === 'conversion' ? `Unit Conversion · ${mathRes.expression}` : `Calculator · ${mathRes.expression}`,
        run: () => {
          try {
            navigator.clipboard?.writeText(mathRes.copyText);
          } catch {}
          notificationManager.notify({
            title: 'Copied Result',
            message: `${mathRes.expression} = ${mathRes.formatted}`,
            type: 'success',
            duration: 2200
          });
        }
      });
    }

    // 2. Matching Apps
    const matchingApps = allApps
      .filter(
        (a) =>
          (a.name || '').toLowerCase().includes(q) ||
          (a.category || '').toLowerCase().includes(q) ||
          (a.id || '').toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const aStarts = (a.name || '').toLowerCase().startsWith(q) ? 0 : 1;
        const bStarts = (b.name || '').toLowerCase().startsWith(q) ? 0 : 1;
        return aStarts - bStarts || a.name.localeCompare(b.name);
      });

    for (const app of matchingApps.slice(0, 8)) {
      entries.push({
        kind: 'app',
        group: 'Applications',
        title: app.name,
        subtitle: app.category || '',
        badge: 'App',
        appIcon: app.icon || app.id,
        run: () => AppRegistry.launch(app.id)
      });
    }

    // 3. System Commands & Stealth Controls
    const sysCmds = _buildSystemCommands(studyMode).filter(
      (c) => c.title.toLowerCase().includes(q) || c.keywords.includes(q) || c.subtitle.toLowerCase().includes(q)
    );
    for (const c of sysCmds.slice(0, 6)) {
      entries.push({
        kind: 'command',
        group: c.group,
        title: c.title,
        subtitle: c.subtitle,
        badge: c.badge,
        uiIcon: c.icon,
        run: c.run
      });
    }

    // 4. Tab Cloak Presets
    const cloakCmds = _buildCloakPresetCommands().filter(
      (c) => c.keywords.includes(q) || c.title.toLowerCase().includes(q)
    );
    const cloakLimit = q.includes('cloak') || q.includes('tab') || q.includes('disguise') ? 6 : 3;
    for (const c of cloakCmds.slice(0, cloakLimit)) {
      entries.push({
        kind: 'cloak',
        group: 'Tab Cloak',
        title: c.title,
        subtitle: c.subtitle,
        badge: c.badge,
        favicon: c.favicon,
        run: c.run
      });
    }

    // 5. Vault Notes
    const matchingNotes = _notesIndexCache.filter((n) => n.key.includes(q)).slice(0, 5);
    for (const note of matchingNotes) {
      entries.push({
        kind: 'note',
        group: 'Vault Notes',
        title: note.name,
        subtitle: note.path,
        badge: 'Note',
        appIcon: 'notes',
        run: () => AppRegistry.launch('notes', { filePath: note.path })
      });
    }

    // 6. Activity Hub Games (hidden in Study Mode)
    if (!studyMode && Array.isArray(_gamesIndexCache) && _gamesIndexCache.length > 0) {
      const matchingGames = _gamesIndexCache
        .filter((g) => g.key.includes(q))
        .sort((a, b) => {
          const aStarts = a.key.startsWith(q) ? 0 : 1;
          const bStarts = b.key.startsWith(q) ? 0 : 1;
          return aStarts - bStarts || a.title.localeCompare(b.title);
        })
        .slice(0, 6);

      for (const game of matchingGames) {
        entries.push({
          kind: 'game',
          group: 'Activity Hub Games',
          title: game.title,
          subtitle: 'Launch in Activity Hub',
          badge: 'Game',
          appIcon: 'games',
          run: () => {
            AppRegistry.launch('games', { searchQuery: game.title, autoLaunchTitle: game.title });
            window.setTimeout(() => {
              Store.emit('games:spotlightLaunch', { title: game.title });
            }, 220);
          }
        });
      }
    }
  }

  _currentEntries = entries;
  _activeIndex = 0;
  _resultsList.textContent = '';

  if (entries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'vault-launcher__empty py-[28px] px-[12px] text-center text-[var(--vault-text-muted)] text-[12.5px]';
    empty.textContent = `No apps, games, notes, or commands matched "${raw}". Try "42 * 9", "72 f to c", "cloak docs", or "decoy".`;
    _resultsList.appendChild(empty);
    return;
  }

  let lastGroup = '';
  entries.forEach((entry, idx) => {
    if (q && entry.group && entry.group !== lastGroup && entry.kind !== 'math') {
      lastGroup = entry.group;
      const sep = document.createElement('div');
      sep.className = 'px-[10px] pt-[8px] pb-[3px] text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--vault-text-muted)]';
      sep.textContent = entry.group;
      _resultsList.appendChild(sep);
    }
    _resultsList.appendChild(_createResultRow(entry, idx, idx === _activeIndex));
  });
}

function open() {
  if (_open) return;
  _open = true;
  _ensureGamesIndex();
  _refreshNotesIndex();
  _overlay.classList.add('open');
  _renderResults('');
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
  _currentEntries = [];
  _activeIndex = 0;
}

function toggle() {
  _open ? close() : open();
}

export function init() {
  _overlay = document.createElement('div');
  _overlay.className = 'vault-launcher-overlay group fixed inset-0 z-[960] hidden [&.open]:flex items-center justify-center bg-[var(--vault-surface-overlay,rgba(4,4,8,0.56))] backdrop-blur-[8px] opacity-0 [&.visible]:opacity-100 transition-opacity duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)]';
  _overlay.addEventListener('pointerdown', (e) => {
    if (e.target === _overlay) close();
  });

  _panel = document.createElement('div');
  _panel.className = 'vault-launcher w-[580px] max-w-[94vw] max-h-[min(660px,86dvh)] flex flex-col bg-[var(--vault-popover-bg,rgba(13,13,20,0.95))] [backdrop-filter:var(--vault-glass-blur-heavy,blur(26px)_saturate(150%))] [-webkit-backdrop-filter:var(--vault-glass-blur-heavy,blur(26px)_saturate(150%))] border border-solid border-[var(--vault-border-default)] rounded-[16px] shadow-[var(--vault-shadow-lg,0_28px_72px_rgba(0,0,0,0.72))] overflow-hidden [transform:translateY(10px)_scale(0.97)] opacity-0 group-[.visible]:[transform:translateY(0)_scale(1)] group-[.visible]:opacity-100 transition-[transform,opacity] duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)] font-sans text-[var(--vault-text-primary)]';
  _panel.addEventListener('pointerdown', (e) => e.stopPropagation());

  // Search header
  const searchWrap = document.createElement('div');
  searchWrap.className = 'vault-launcher__search py-[13px] px-[16px] border-b border-solid border-[var(--vault-border-subtle)] flex items-center gap-[10px] bg-[var(--vault-surface-base)]';

  const searchIco = document.createElement('span');
  searchIco.className = 'vault-launcher__search-ico inline-flex text-[var(--vault-accent-secondary)] shrink-0';
  searchIco.appendChild(createUiIconEl('search', { size: 16 }));

  _searchInput = document.createElement('input');
  _searchInput.type = 'text';
  _searchInput.className = 'flex-1 border-0 bg-transparent text-[var(--vault-text-primary)] text-[14.5px] font-medium outline-none placeholder:text-[var(--vault-text-muted)] placeholder:font-normal';
  _searchInput.placeholder = 'Search apps, games, notes, math (72 f to c), cloaks, or commands...';
  _searchInput.addEventListener('input', () => _renderResults(_searchInput.value));
  _searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (_currentEntries.length) {
        _activeIndex = (_activeIndex + 1) % _currentEntries.length;
        _syncSelectedHighlight();
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (_currentEntries.length) {
        _activeIndex = (_activeIndex - 1 + _currentEntries.length) % _currentEntries.length;
        _syncSelectedHighlight();
      }
      return;
    }
    if (e.key === 'Enter' && _currentEntries[_activeIndex]) {
      e.preventDefault();
      _executeEntry(_currentEntries[_activeIndex]);
    }
  });

  const escHint = document.createElement('span');
  escHint.className = LAUNCHER_KBD_CLASS;
  escHint.textContent = 'ESC';

  searchWrap.append(searchIco, _searchInput, escHint);

  // Quick hints bar
  const hintsRow = document.createElement('div');
  hintsRow.className = 'px-[16px] py-[6px] border-b border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-surface-sunken)] flex items-center gap-[10px] overflow-x-auto text-[10.5px] text-[var(--vault-text-muted)] [scrollbar-width:none]';
  const quickChips = [
    { label: 'Decoy', q: 'decoy' },
    { label: 'Cloak', q: 'cloak' },
    { label: 'about:blank', q: 'about:blank' },
    { label: 'Vault Locker', q: 'locker' },
    { label: '12 km to mi', q: '12 km to mi' }
  ];
  for (const chip of quickChips) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'appearance-none border border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-surface-raised)] text-[var(--vault-text-secondary)] text-[10.5px] font-mono py-[2px] px-[7px] rounded-[5px] cursor-pointer whitespace-nowrap hover:border-[var(--vault-accent-border)] hover:text-[var(--vault-text-primary)]';
    b.textContent = chip.label;
    b.addEventListener('click', () => {
      _searchInput.value = chip.q;
      _renderResults(chip.q);
      _searchInput.focus();
    });
    hintsRow.appendChild(b);
  }

  // Pinned grid
  _pinnedSection = document.createElement('div');
  _pinnedSection.className = 'vault-launcher__section pt-[11px] px-[16px] pb-[6px]';
  const pinnedHeading = document.createElement('div');
  pinnedHeading.className = 'vault-launcher__heading text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--vault-text-muted)] mb-[7px]';
  pinnedHeading.textContent = 'Pinned';
  _pinnedGrid = document.createElement('div');
  _pinnedGrid.className = 'vault-launcher__pinned grid grid-cols-4 gap-[6px]';
  _pinnedSection.append(pinnedHeading, _pinnedGrid);

  // Results list
  _resultsSection = document.createElement('div');
  _resultsSection.className = 'vault-launcher__section pt-[10px] px-[16px] pb-[4px]';
  _resultsHeading = document.createElement('div');
  _resultsHeading.className = 'vault-launcher__heading text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--vault-text-muted)] mb-[4px]';
  _resultsHeading.textContent = 'All Applications';
  _resultsSection.appendChild(_resultsHeading);

  _resultsList = document.createElement('div');
  _resultsList.className = 'vault-launcher__all flex-1 overflow-y-auto pt-[2px] px-[12px] pb-[10px] [scrollbar-width:thin]';

  // Footer
  const footer = document.createElement('div');
  footer.className = 'vault-launcher__footer flex justify-between items-center gap-[8px] py-[9px] px-[14px] border-t border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-surface-sunken)]';

  const leftBtns = document.createElement('div');
  leftBtns.className = 'vault-launcher__footer-group flex gap-[6px] flex-wrap';

  const btnLocker = document.createElement('button');
  btnLocker.type = 'button';
  btnLocker.className = LAUNCHER_FOOTER_BTN_CLASS;
  btnLocker.textContent = 'Vault Locker';
  btnLocker.addEventListener('click', () => {
    AppRegistry.launch('vault-locker');
    close();
  });

  const btnDecoy = document.createElement('button');
  btnDecoy.type = 'button';
  btnDecoy.className = LAUNCHER_FOOTER_BTN_CLASS;
  btnDecoy.textContent = 'Decoy Screen';
  btnDecoy.addEventListener('click', () => {
    close();
    Store.emit('decoy:toggle');
  });

  const btnSettings = document.createElement('button');
  btnSettings.type = 'button';
  btnSettings.className = LAUNCHER_FOOTER_BTN_CLASS;
  btnSettings.textContent = 'Settings';
  btnSettings.addEventListener('click', () => {
    AppRegistry.launch('settings');
    close();
  });

  const linkDiscord = document.createElement('a');
  linkDiscord.className = 'vault-launcher__footer-btn vault-launcher__footer-btn--discord inline-flex items-center gap-[5px] py-[6px] px-[10px] rounded-[7px] text-[12px] font-medium cursor-pointer no-underline border border-solid border-[rgba(88,101,242,0.36)] bg-[rgba(88,101,242,0.14)] text-[#818cf8] in-data-[theme=light]:text-[#4f46e5] transition-[background,border-color,color] duration-[150ms] hover:bg-[#5865F2] hover:border-[#5865F2] hover:text-white';
  linkDiscord.href = 'https://discord.gg/Gd3UAGHhn';
  linkDiscord.target = '_blank';
  linkDiscord.rel = 'noopener noreferrer';
  linkDiscord.innerHTML = `${getUiIconSvg('discord', { size: 13 })}<span>Discord</span>`;
  linkDiscord.addEventListener('click', () => close());

  leftBtns.append(btnLocker, btnDecoy, btnSettings, linkDiscord);

  const chordHint = document.createElement('span');
  chordHint.className = LAUNCHER_KBD_CLASS;
  chordHint.textContent = 'Ctrl+K · Alt+Space';

  footer.append(leftBtns, chordHint);

  _panel.append(searchWrap, hintsRow, _pinnedSection, _resultsSection, _resultsList, footer);
  _overlay.appendChild(_panel);
  document.body.appendChild(_overlay);

  const handleLauncherKeydown = (e) => {
    if (e.key === 'Escape' && _open) {
      close();
      e.preventDefault();
      return;
    }
    const isSpace = e.key === ' ' || e.key === 'Space' || e.code === 'Space';
    const isAltSpace = isSpace && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey;
    const isCtrlK = (e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey;
    if (isAltSpace || isCtrlK) {
      if (document.getElementById('auth-required-overlay')) return;
      e.preventDefault();
      e.stopPropagation();
      toggle();
    }
  };
  document.addEventListener('keydown', handleLauncherKeydown);
  _launcherKeydownHandler = handleLauncherKeydown;

  _unsubs.push(Store.on('launcher:toggle', toggle));
  _unsubs.push(Store.on('user:changed', () => {
    if (_open) _renderResults(_searchInput?.value || '');
  }));
  const onPackagesUpdated = () => {
    if (_open) _renderResults(_searchInput?.value || '');
  };
  _unsubs.push(Store.on('packages:changed', onPackagesUpdated));
  _unsubs.push(Store.on('app:registered', onPackagesUpdated));
  _unsubs.push(Store.on('app:unregistered', onPackagesUpdated));
  _unsubs.push(Store.on('settings:changed', ({ key }) => {
    if ((key === 'studyMode' || key === null) && _open) {
      _renderResults(_searchInput?.value || '');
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
