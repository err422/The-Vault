/**
 * @fileoverview Centralized Cross-Iframe Keyboard Shortcut Manager & Keybinder for VaultOS.
 *
 * Features:
 * - Unified shortcut registry with customizable overrides persisted in SettingsManager
 * - Works globally on the OS window, inside same-origin iframes (auto-attached),
 *   AND inside proxied Vault Browser / WebAppHost pages via `bridge:keyrelay`
 * - Supports Hold-Esc fullscreen exit relay, Quick Switch panic hotkey relay,
 *   Desktop Virtual Screen switching, Browser tab/DevTools shortcuts, and the
 *   hidden Konami Code + Ctrl+Alt+Shift+D trigger for the Debug Console
 * - Exports `mountFocusEscapeStrip()` for third-party external iframes
 *
 * @module os/core/ShortcutManager
 */

import store from './Store.js';
import settingsManager from './SettingsManager.js';
import windowManager from './WindowManager.js';
import workspaceManager from './WorkspaceManager.js';
import appRegistry from './AppRegistry.js';
import soundEngine from './SoundEngine.js';

export const SHORTCUT_DEFINITIONS = [
  // System & Navigation
  {
    id: 'launcher.toggle',
    category: 'System',
    label: 'Start Launcher / Spotlight',
    description: 'Open or close the VaultOS Start Launcher and search bar.',
    defaultCombo: 'Alt+Space',
    worksInIframes: true
  },
  {
    id: 'taskView.toggle',
    category: 'Virtual Desktops',
    label: 'Task View & Spaces Overview',
    description: 'Show all Virtual Desktops, Fullscreen Spaces, and live windows.',
    defaultCombo: 'F3',
    altCombos: ['Alt+M'],
    worksInIframes: true
  },
  {
    id: 'desktop.prev',
    category: 'Virtual Desktops',
    label: 'Previous Desktop / Space',
    description: 'Glide left to the previous Virtual Desktop or Fullscreen Space.',
    defaultCombo: 'Ctrl+Alt+ArrowLeft',
    worksInIframes: true
  },
  {
    id: 'desktop.next',
    category: 'Virtual Desktops',
    label: 'Next Desktop / Space',
    description: 'Glide right to the next Virtual Desktop or Fullscreen Space.',
    defaultCombo: 'Ctrl+Alt+ArrowRight',
    worksInIframes: true
  },
  {
    id: 'desktop.1',
    category: 'Virtual Desktops',
    label: 'Jump to Desktop / Space 1',
    description: 'Switch immediately to workspace slot 1.',
    defaultCombo: 'Alt+1',
    worksInIframes: true
  },
  {
    id: 'desktop.2',
    category: 'Virtual Desktops',
    label: 'Jump to Desktop / Space 2',
    description: 'Switch immediately to workspace slot 2.',
    defaultCombo: 'Alt+2',
    worksInIframes: true
  },
  {
    id: 'desktop.3',
    category: 'Virtual Desktops',
    label: 'Jump to Desktop / Space 3',
    description: 'Switch immediately to workspace slot 3.',
    defaultCombo: 'Alt+3',
    worksInIframes: true
  },
  {
    id: 'desktop.4',
    category: 'Virtual Desktops',
    label: 'Jump to Desktop / Space 4',
    description: 'Switch immediately to workspace slot 4.',
    defaultCombo: 'Alt+4',
    worksInIframes: true
  },
  {
    id: 'desktop.5',
    category: 'Virtual Desktops',
    label: 'Jump to Desktop / Space 5',
    description: 'Switch immediately to workspace slot 5.',
    defaultCombo: 'Alt+5',
    worksInIframes: true
  },
  {
    id: 'desktop.6',
    category: 'Virtual Desktops',
    label: 'Jump to Desktop / Space 6',
    description: 'Switch immediately to workspace slot 6.',
    defaultCombo: 'Alt+6',
    worksInIframes: true
  },

  // Windows
  {
    id: 'window.switcher',
    category: 'Windows',
    label: 'Cycle Open Windows',
    description: 'Open the visual window switcher and step through open windows.',
    defaultCombo: 'Alt+`',
    altCombos: ['Alt+Tab'],
    worksInIframes: true
  },
  {
    id: 'window.fullscreen',
    category: 'Windows',
    label: 'Toggle Fullscreen Space',
    description: 'Promote the focused window into its own Fullscreen Space or restore it.',
    defaultCombo: 'Alt+Enter',
    worksInIframes: true
  },
  {
    id: 'window.close',
    category: 'Windows',
    label: 'Close Focused Window',
    description: 'Close the currently focused desktop window.',
    defaultCombo: 'Alt+Shift+Q',
    worksInIframes: true
  },

  // Browser
  {
    id: 'browser.newTab',
    category: 'Vault Browser',
    label: 'New Browser Tab',
    description: 'Open a fresh tab inside the active Vault Browser window.',
    defaultCombo: 'Alt+T',
    worksInIframes: true
  },
  {
    id: 'browser.closeTab',
    category: 'Vault Browser',
    label: 'Close Active Browser Tab',
    description: 'Close the current tab inside the active Vault Browser window.',
    defaultCombo: 'Alt+W',
    worksInIframes: true
  },
  {
    id: 'browser.devTools',
    category: 'Vault Browser',
    label: 'Toggle Browser DevTools',
    description: 'Open or close the Chrome-style Vault Browser DevTools drawer.',
    defaultCombo: 'Alt+Shift+I',
    worksInIframes: true
  },

  // Privacy & Focus
  {
    id: 'system.lock',
    category: 'Privacy & Focus',
    label: 'Lock Screen',
    description: 'Immediately lock VaultOS to the lock screen.',
    defaultCombo: 'Alt+Shift+L',
    worksInIframes: true
  },
  {
    id: 'system.studyMode',
    category: 'Privacy & Focus',
    label: 'Toggle Study Mode',
    description: 'Hide or restore Activity Hub and UGS Hub across the desktop.',
    defaultCombo: 'Alt+Shift+S',
    worksInIframes: true
  }
];

const KONAMI_SEQUENCE = [
  'arrowup', 'arrowup', 'arrowdown', 'arrowdown',
  'arrowleft', 'arrowright', 'arrowleft', 'arrowright',
  'b', 'a'
];

const MODIFIER_KEYS = new Set(['Control', 'Alt', 'Shift', 'Meta', 'OS']);

/**
 * Normalize a KeyboardEvent or relayed key payload into canonical combo string
 * like `Ctrl+Alt+ArrowRight`, `Alt+Space`, `Alt+Shift+I`, `F3`.
 */
export function normalizeKeyEventToCombo(evt) {
  if (!evt) return '';
  let key = typeof evt.key === 'string' ? evt.key : '';
  const code = typeof evt.code === 'string' ? evt.code : '';
  if (!key || MODIFIER_KEYS.has(key)) return '';

  if (key === ' ' || code === 'Space') key = 'Space';
  else if (code === 'Backquote' || key === '`') key = '`';
  else if (key.length === 1) key = key.toUpperCase();
  else if (key === 'Esc') key = 'Escape';

  const parts = [];
  if (evt.ctrlKey) parts.push('Ctrl');
  if (evt.altKey) parts.push('Alt');
  if (evt.shiftKey && !['`', '~'].includes(key)) parts.push('Shift');
  if (evt.metaKey) parts.push('Meta');
  parts.push(key);
  return parts.join('+');
}

export function normalizeComboString(raw) {
  if (typeof raw !== 'string') return '';
  const tokens = raw.split('+').map((t) => t.trim()).filter(Boolean);
  if (!tokens.length) return '';
  let ctrl = false;
  let alt = false;
  let shift = false;
  let meta = false;
  let main = '';
  for (const tok of tokens) {
    const lower = tok.toLowerCase();
    if (lower === 'ctrl' || lower === 'control') ctrl = true;
    else if (lower === 'alt' || lower === 'option') alt = true;
    else if (lower === 'shift') shift = true;
    else if (lower === 'meta' || lower === 'cmd' || lower === 'command') meta = true;
    else if (lower === 'space' || lower === 'spacebar') main = 'Space';
    else if (lower === 'backquote' || tok === '`') main = '`';
    else if (tok.length === 1) main = tok.toUpperCase();
    else main = tok;
  }
  if (!main) return '';
  const out = [];
  if (ctrl) out.push('Ctrl');
  if (alt) out.push('Alt');
  if (shift) out.push('Shift');
  if (meta) out.push('Meta');
  out.push(main);
  return out.join('+');
}

class ShortcutManager {
  constructor() {
    this._initialized = false;
    this._isRecording = false;
    this._konamiBuf = [];
    this._recentLog = [];
    this._attachedFrames = new WeakSet();
  }

  init() {
    if (this._initialized || typeof window === 'undefined') return;
    this._initialized = true;

    window.addEventListener('keydown', (e) => this._handleKeyEvent(e, { source: 'host' }), true);
    window.addEventListener('keyup', (e) => this._handleKeyUp(e, { source: 'host' }), true);

    store.on('bridge:keyrelay', (payload) => {
      if (!payload || typeof payload !== 'object') return;
      if (payload.type === 'keyup') {
        this._handleKeyUp(payload, { source: 'bridge', instanceId: payload.instanceId });
      } else {
        this._handleKeyEvent(payload, { source: 'bridge', instanceId: payload.instanceId });
      }
    });

    store.on('settings:changed', ({ key }) => {
      if (key === 'keyboardShortcuts' || key === 'quickSwitchCombo' || key === 'quickSwitchEnabled' || key === null) {
        store.emit('shortcuts:updated', { combos: this.getActiveRelayCombos() });
      }
    });
  }

  setRecording(active) {
    this._isRecording = Boolean(active);
  }

  isRecording() {
    return this._isRecording || Boolean(settingsManager.isRecordingPanicKey?.());
  }

  getDefinitions() {
    const custom = settingsManager.get('keyboardShortcuts') || {};
    return SHORTCUT_DEFINITIONS.map((def) => {
      const override = typeof custom[def.id] === 'string' && custom[def.id].trim()
        ? normalizeComboString(custom[def.id])
        : '';
      return {
        ...def,
        combo: override || def.defaultCombo,
        isCustom: Boolean(override && override.toLowerCase() !== def.defaultCombo.toLowerCase())
      };
    });
  }

  getCombo(actionId) {
    const def = SHORTCUT_DEFINITIONS.find((d) => d.id === actionId);
    if (!def) return '';
    const custom = settingsManager.get('keyboardShortcuts') || {};
    const override = typeof custom[actionId] === 'string' ? normalizeComboString(custom[actionId]) : '';
    return override || def.defaultCombo;
  }

  findConflict(combo, excludeActionId = null) {
    const norm = normalizeComboString(combo).toLowerCase();
    if (!norm) return null;
    for (const def of this.getDefinitions()) {
      if (def.id === excludeActionId) continue;
      if (def.combo.toLowerCase() === norm) return def;
    }
    const qsCombo = settingsManager.get('quickSwitchCombo');
    if (settingsManager.get('quickSwitchEnabled') && qsCombo && qsCombo.toLowerCase() === norm) {
      return { id: 'system.quickSwitch', label: 'Quick Switch (Panic Hotkey)', combo: qsCombo };
    }
    return null;
  }

  setCombo(actionId, combo) {
    const def = SHORTCUT_DEFINITIONS.find((d) => d.id === actionId);
    if (!def) return false;
    const norm = normalizeComboString(combo);
    if (!norm) return false;
    const current = { ...(settingsManager.get('keyboardShortcuts') || {}) };
    if (norm.toLowerCase() === def.defaultCombo.toLowerCase()) {
      delete current[actionId];
    } else {
      current[actionId] = norm;
    }
    settingsManager.set('keyboardShortcuts', current);
    return true;
  }

  resetCombo(actionId) {
    const current = { ...(settingsManager.get('keyboardShortcuts') || {}) };
    if (Object.prototype.hasOwnProperty.call(current, actionId)) {
      delete current[actionId];
      settingsManager.set('keyboardShortcuts', current);
    }
  }

  resetAll() {
    settingsManager.set('keyboardShortcuts', {});
  }

  /**
   * Returns all combos that the VPS proxy bridge (`reader-ext.js`) should
   * intercept and preventDefault on inside proxied pages.
   */
  getActiveRelayCombos() {
    const set = new Set();
    for (const def of this.getDefinitions()) {
      set.add(def.combo.toLowerCase());
      if (Array.isArray(def.altCombos)) {
        for (const a of def.altCombos) set.add(normalizeComboString(a).toLowerCase());
      }
    }
    set.add('ctrl+alt+shift+d');
    if (settingsManager.get('quickSwitchEnabled')) {
      const qs = settingsManager.get('quickSwitchCombo');
      if (qs) set.add(normalizeComboString(qs).toLowerCase());
    }
    return Array.from(set);
  }

  getRecentTriggers() {
    return [...this._recentLog];
  }

  _recordTrigger(actionId, combo, source) {
    const entry = {
      ts: Date.now(),
      actionId,
      combo,
      source
    };
    this._recentLog.unshift(entry);
    if (this._recentLog.length > 40) this._recentLog.length = 40;
    store.emit('shortcut:triggered', entry);
  }

  /**
   * Attach auto-relay listeners to any same-origin iframe (such as local tools or applets).
   */
  attachSameOriginFrame(iframeEl) {
    if (!iframeEl || this._attachedFrames.has(iframeEl)) return false;
    const bind = () => {
      try {
        const win = iframeEl.contentWindow;
        const doc = iframeEl.contentDocument;
        if (!win || !doc || this._attachedFrames.has(win)) return;
        this._attachedFrames.add(win);
        win.addEventListener('keydown', (e) => {
          const handled = this._handleKeyEvent(e, { source: 'same-origin-iframe' });
          if (handled) {
            e.preventDefault();
            e.stopPropagation();
          }
        }, true);
        win.addEventListener('keyup', (e) => {
          this._handleKeyUp(e, { source: 'same-origin-iframe' });
        }, true);
      } catch {
        // Cross-origin frame — handled by VPS bridge or focus-escape strip
      }
    };
    this._attachedFrames.add(iframeEl);
    iframeEl.addEventListener('load', bind);
    bind();
    return true;
  }

  _checkKonami(key) {
    if (typeof key !== 'string') return false;
    const lower = key.toLowerCase();
    this._konamiBuf.push(lower);
    if (this._konamiBuf.length > KONAMI_SEQUENCE.length) {
      this._konamiBuf.shift();
    }
    if (this._konamiBuf.length === KONAMI_SEQUENCE.length) {
      const matched = KONAMI_SEQUENCE.every((k, i) => this._konamiBuf[i] === k);
      if (matched) {
        this._konamiBuf = [];
        return true;
      }
    }
    return false;
  }

  _handleKeyUp(evt, { source }) {
    if (source === 'host') return;
    if (evt.key === 'Escape' && settingsManager.get('holdEscToExitFullscreen') !== false) {
      try {
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape', bubbles: true }));
      } catch {}
    }
  }

  _handleKeyEvent(evt, { source = 'host', instanceId = null } = {}) {
    if (this.isRecording()) return false;

    const isRelayed = source !== 'host';
    const key = typeof evt.key === 'string' ? evt.key : '';

    // 1. Konami code secret trigger -> opens hidden Debug Console
    if (!evt.ctrlKey && !evt.altKey && !evt.metaKey && !evt.repeat) {
      const inEditable = isRelayed
        ? Boolean(evt.inEditable)
        : Boolean(evt.target && (evt.target.tagName === 'INPUT' || evt.target.tagName === 'TEXTAREA' || evt.target.isContentEditable));
      if (!inEditable && this._checkKonami(key)) {
        this._recordTrigger('debug.konami', 'Konami Code', source);
        this.executeAction('debug.open', { source });
        return true;
      }
    }

    // 2. Relayed Escape for Hold-Esc fullscreen exit inside proxied / local iframes
    if (isRelayed && key === 'Escape' && !evt.ctrlKey && !evt.altKey && !evt.shiftKey && !evt.metaKey && !evt.repeat) {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        try {
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
        } catch {}
      }
    }

    const combo = normalizeKeyEventToCombo(evt);
    if (!combo) return false;
    const comboLower = combo.toLowerCase();

    // 3. Relayed Quick Switch (Panic Hotkey) from inside proxied / local iframes
    if (isRelayed && settingsManager.get('quickSwitchEnabled')) {
      const qsCombo = settingsManager.get('quickSwitchCombo');
      if (qsCombo && normalizeComboString(qsCombo).toLowerCase() === comboLower) {
        const inEditable = Boolean(evt.inEditable);
        if (!inEditable || evt.ctrlKey || evt.altKey || evt.shiftKey || evt.metaKey || /^F\d+$/.test(combo) || combo === 'Escape') {
          this._recordTrigger('system.quickSwitch', combo, source);
          settingsManager.triggerQuickSwitch();
          return true;
        }
      }
    }

    // 4. Hidden Debug Console direct shortcut: Ctrl+Alt+Shift+D
    if (comboLower === 'ctrl+alt+shift+d') {
      if (typeof evt.preventDefault === 'function') evt.preventDefault();
      if (typeof evt.stopPropagation === 'function') evt.stopPropagation();
      this._recordTrigger('debug.open', combo, source);
      this.executeAction('debug.open', { source });
      return true;
    }

    // Ignore host shortcuts when lock screen / auth gate is active (except Quick Switch & Debug)
    if (document.getElementById('auth-required-overlay')) return false;

    const inEditable = isRelayed
      ? Boolean(evt.inEditable)
      : Boolean(evt.target && (evt.target.tagName === 'INPUT' || evt.target.tagName === 'TEXTAREA' || evt.target.isContentEditable));

    // 5. Match against registered & user-rebound shortcuts
    const defs = this.getDefinitions();
    let matchedDef = null;
    for (const def of defs) {
      if (def.combo.toLowerCase() === comboLower) {
        matchedDef = def;
        break;
      }
      if (!def.isCustom && Array.isArray(def.altCombos)) {
        if (def.altCombos.some((a) => normalizeComboString(a).toLowerCase() === comboLower)) {
          matchedDef = def;
          break;
        }
      }
    }

    if (!matchedDef) return false;

    // Avoid hijacking single-key custom bindings while typing inside inputs
    const hasModifier = evt.ctrlKey || evt.altKey || evt.metaKey || /^F\d+$/i.test(key);
    if (inEditable && !hasModifier) return false;

    // On host, avoid double-firing shortcuts already handled natively by StartLauncher / WindowManager / BrowserApp
    // EXCEPT when customized OR when Virtual Desktops / Study Mode / Close Window / DevTools are triggered.
    const hostNativeAlreadyHandled =
      !isRelayed &&
      !matchedDef.isCustom &&
      (
        matchedDef.id === 'launcher.toggle' ||
        matchedDef.id === 'taskView.toggle' ||
        matchedDef.id === 'window.switcher' ||
        matchedDef.id === 'system.lock' ||
        (matchedDef.id === 'browser.newTab' && windowManager.getFocusedWindow()?.appId === 'browser') ||
        (matchedDef.id === 'browser.closeTab' && windowManager.getFocusedWindow()?.appId === 'browser')
      );

    if (hostNativeAlreadyHandled) {
      this._recordTrigger(matchedDef.id, combo, source);
      return false;
    }

    if (typeof evt.preventDefault === 'function') evt.preventDefault();
    if (typeof evt.stopPropagation === 'function') evt.stopPropagation();

    this._recordTrigger(matchedDef.id, combo, source);
    this.executeAction(matchedDef.id, { source, instanceId, shiftKey: Boolean(evt.shiftKey) });
    return true;
  }

  executeAction(actionId, opts = {}) {
    switch (actionId) {
      case 'launcher.toggle':
        store.emit('launcher:toggle');
        break;

      case 'taskView.toggle':
        windowManager.toggleMissionControl();
        break;

      case 'desktop.prev':
        workspaceManager.cycleWorkspace(-1);
        break;

      case 'desktop.next':
        workspaceManager.cycleWorkspace(1);
        break;

      case 'desktop.1':
      case 'desktop.2':
      case 'desktop.3':
      case 'desktop.4':
      case 'desktop.5':
      case 'desktop.6': {
        const idx = parseInt(actionId.split('.')[1], 10) - 1;
        workspaceManager.switchToIndex(idx);
        break;
      }

      case 'window.switcher':
        windowManager.openWindowSwitcher({ reverse: Boolean(opts.shiftKey) });
        break;

      case 'window.fullscreen': {
        const focused = windowManager.getFocusedWindow();
        if (focused) {
          if (focused.state === 'maximized') windowManager.restoreWindow(focused.instanceId);
          else windowManager.maximizeWindow(focused.instanceId);
        }
        break;
      }

      case 'window.close': {
        const focused = windowManager.getFocusedWindow();
        if (focused) windowManager.closeWindow(focused.instanceId);
        break;
      }

      case 'system.lock':
        soundEngine.playLock();
        store.emit('vault:lock');
        window.authSystem?.lockScreen?.();
        break;

      case 'system.studyMode': {
        const next = !Boolean(settingsManager.get('studyMode'));
        settingsManager.set('studyMode', next);
        soundEngine.playToggle(next);
        break;
      }

      case 'browser.newTab':
        store.emit('browser:new-tab', { instanceId: opts.instanceId || windowManager.getFocusedWindow()?.instanceId });
        break;

      case 'browser.closeTab':
        store.emit('browser:close-tab', { instanceId: opts.instanceId || windowManager.getFocusedWindow()?.instanceId });
        break;

      case 'browser.devTools':
        store.emit('browser:toggle-devtools', { instanceId: opts.instanceId || windowManager.getFocusedWindow()?.instanceId });
        break;

      case 'debug.open':
        if (appRegistry.hasApp('vault-debug')) {
          appRegistry.launch('vault-debug');
        }
        break;

      default:
        break;
    }
  }
}

const shortcutManager = new ShortcutManager();

/**
 * Slim Focus-Escape Strip for external third-party iframes (e.g., outside games)
 * where browser cross-origin rules block key capture.
 * Sits as an unobtrusive 6px top hot-edge and glides open to 28px on hover/tap.
 */
let _escapeStripStylesInjected = false;
function _injectEscapeStripStyles() {
  if (_escapeStripStylesInjected || typeof document === 'undefined') return;
  _escapeStripStylesInjected = true;
  const s = document.createElement('style');
  s.id = 'vault-focus-escape-strip-styles';
  s.textContent = `
    .vfes-zone {
      position: absolute;
      top: 0;
      left: 50%;
      transform: translateX(-50%);
      width: min(380px, 86%);
      height: 10px;
      z-index: 25;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      pointer-events: auto;
    }
    .vfes-bar {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      height: 26px;
      padding: 0 8px;
      border-radius: 0 0 10px 10px;
      background: rgba(12, 13, 20, 0.92);
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-top: none;
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.52);
      transform: translateY(-22px);
      opacity: 0.25;
      transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1), opacity 150ms ease;
    }
    .vfes-zone:hover .vfes-bar,
    .vfes-zone:focus-within .vfes-bar,
    .vfes-zone.is-open .vfes-bar {
      transform: translateY(0);
      opacity: 1;
    }
    .vfes-btn {
      height: 20px;
      padding: 0 7px;
      border: none;
      border-radius: 5px;
      background: rgba(255, 255, 255, 0.06);
      color: rgba(244, 244, 247, 0.88);
      font-family: var(--vault-font-sans, system-ui, sans-serif);
      font-size: 10.5px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: background 120ms ease, color 120ms ease;
    }
    .vfes-btn:hover {
      background: rgba(var(--vault-accent-rgb, 139, 92, 246), 0.32);
      color: #ffffff;
    }
    .vfes-btn--panic {
      background: rgba(239, 68, 68, 0.18);
      color: #fca5a5;
    }
    .vfes-btn--panic:hover {
      background: rgba(239, 68, 68, 0.45);
      color: #ffffff;
    }
  `;
  document.head.appendChild(s);
}

export function mountFocusEscapeStrip(stageEl, { label = 'VaultOS Focus' } = {}) {
  if (!stageEl) return () => {};
  _injectEscapeStripStyles();

  const zone = document.createElement('div');
  zone.className = 'vfes-zone';
  zone.setAttribute('aria-label', `${label} shortcut escape strip`);

  const bar = document.createElement('div');
  bar.className = 'vfes-bar';

  const makeBtn = (text, title, onClick, extraClass = '') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `vfes-btn ${extraClass}`.trim();
    b.textContent = text;
    b.title = title;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      try { window.focus(); } catch {}
      onClick();
    });
    return b;
  };

  bar.append(
    makeBtn('OS Focus', 'Return keyboard focus to VaultOS', () => {
      soundEngine.playClick();
      if (document.activeElement && document.activeElement.tagName === 'IFRAME') {
        document.activeElement.blur();
      }
      window.focus();
    }),
    makeBtn('Launcher', 'Open VaultOS Launcher (Alt+Space)', () => {
      shortcutManager.executeAction('launcher.toggle', { source: 'escape-strip' });
    }),
    makeBtn('Task View', 'Switch Desktops & Fullscreen Spaces (F3)', () => {
      shortcutManager.executeAction('taskView.toggle', { source: 'escape-strip' });
    })
  );

  if (settingsManager.get('quickSwitchEnabled')) {
    bar.append(
      makeBtn('Quick Switch', 'Trigger Quick Switch immediately', () => {
        settingsManager.triggerQuickSwitch();
      }, 'vfes-btn--panic')
    );
  }

  zone.appendChild(bar);
  stageEl.appendChild(zone);

  return () => {
    zone.remove();
  };
}

export default shortcutManager;
