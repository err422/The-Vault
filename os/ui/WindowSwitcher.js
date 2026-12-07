/**
 * ============================================================================
 *  WindowSwitcher.js — Precision Obsidian Alt+Tab Window Switcher HUD
 * ============================================================================
 *
 *  Triggered via Alt+Tab or browser-safe Alt+` (Shift reverses). Displays all
 *  open and minimized windows in Most-Recently-Used (MRU) order with live
 *  keyboard cycling, release-Alt commit, and direct mouse click support.
 *
 * @module os/ui/WindowSwitcher
 */

import { renderIconInto } from './IconRegistry.js';
import soundEngine from '../core/SoundEngine.js';

const STYLE_ID = 'vault-window-switcher-styles';

function injectStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = /* css */ `
    .vws-backdrop {
      position: fixed;
      inset: 0;
      z-index: 986;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: rgba(5, 6, 10, 0.34);
      opacity: 0;
      pointer-events: none;
      transition: opacity 130ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vws-backdrop.visible {
      opacity: 1;
      pointer-events: auto;
    }

    .vws-panel {
      max-width: min(860px, calc(100vw - 48px));
      padding: 14px 16px 12px;
      border-radius: 12px;
      background: var(--vault-popover-bg, rgba(18, 19, 27, 0.96));
      backdrop-filter: var(--vault-glass-blur-heavy, blur(24px) saturate(145%));
      -webkit-backdrop-filter: var(--vault-glass-blur-heavy, blur(24px) saturate(145%));
      border: 1px solid var(--vault-window-border-focused, rgba(255, 255, 255, 0.16));
      box-shadow:
        0 26px 72px rgba(0, 0, 0, 0.72),
        0 8px 22px rgba(0, 0, 0, 0.46),
        inset 0 1px 0 var(--vault-window-bevel-focused, rgba(255, 255, 255, 0.16));
      color: var(--vault-text-primary, #f4f4f7);
      font-family: var(--vault-font-sans, system-ui, sans-serif);
      transform: scale(0.965) translate3d(0, 6px, 0);
      transition: transform 160ms cubic-bezier(0.22, 1.10, 0.36, 1);
      user-select: none;
    }
    .vws-backdrop.visible .vws-panel {
      transform: scale(1) translate3d(0, 0, 0);
    }

    [data-theme="light"] .vws-panel {
      box-shadow:
        0 24px 64px rgba(15, 18, 34, 0.18),
        0 6px 18px rgba(15, 18, 34, 0.09),
        inset 0 1px 0 rgba(255, 255, 255, 0.96);
    }

    .vws-strip {
      display: flex;
      align-items: stretch;
      gap: 8px;
      overflow-x: auto;
      padding: 2px;
      max-width: 100%;
    }

    .vws-tile {
      width: 118px;
      min-width: 118px;
      padding: 12px 10px 10px;
      border-radius: 9px;
      border: 1px solid transparent;
      background: rgba(255, 255, 255, 0.025);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 7px;
      cursor: pointer;
      color: inherit;
      font-family: inherit;
      text-align: center;
      transition:
        background 110ms ease,
        border-color 110ms ease,
        transform 120ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    [data-theme="light"] .vws-tile {
      background: rgba(15, 18, 34, 0.03);
    }

    .vws-tile:hover {
      background: rgba(255, 255, 255, 0.06);
    }

    [data-theme="light"] .vws-tile:hover {
      background: rgba(15, 18, 34, 0.06);
    }

    .vws-tile.selected {
      background: rgba(var(--vault-accent-rgb, 139, 92, 246), 0.15);
      border-color: rgba(var(--vault-accent-rgb, 139, 92, 246), 0.58);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
    }

    .vws-tile.is-minimized .vws-tile-icon {
      opacity: 0.62;
    }

    .vws-tile-icon {
      width: 42px;
      height: 42px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .vws-tile-title {
      width: 100%;
      font-size: 12px;
      font-weight: 500;
      letter-spacing: -0.01em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--vault-text-primary, #f4f4f7);
    }

    .vws-tile-meta {
      width: 100%;
      font-size: 10.5px;
      color: var(--vault-text-muted, #78788a);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .vws-footer {
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1px solid var(--vault-border-muted, rgba(255, 255, 255, 0.06));
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      font-size: 11px;
      color: var(--vault-text-muted, #78788a);
    }

    .vws-footer-active {
      font-weight: 500;
      color: var(--vault-text-secondary, #b5b5c4);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .vws-footer-hints {
      white-space: nowrap;
      flex-shrink: 0;
    }
  `;
  document.head.appendChild(style);
}

function formatStateLabel(win) {
  if (win.state === 'minimized') return 'Minimized';
  if (win.state === 'maximized') return 'Fullscreen';
  if (win.state === 'snapped') return 'Snapped';
  if (win.isFocused) return 'Active';
  return 'Open';
}

class WindowSwitcher {
  constructor() {
    this._backdrop = null;
    this._strip = null;
    this._activeLabel = null;
    this._windows = [];
    this._selectedIndex = 0;
    this._isOpen = false;
    this._onSelect = null;

    this._onKeyUp = (e) => {
      if (!this._isOpen) return;
      if (e.key === 'Alt') {
        this.commit();
      }
    };

    this._onKeyDown = (e) => {
      if (!this._isOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.cancel();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        this.commit();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        this.step(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        this.step(-1);
      }
    };
  }

  _ensureDOM() {
    if (this._backdrop && this._backdrop.isConnected) return;
    injectStyles();

    const backdrop = document.createElement('div');
    backdrop.className = 'vws-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-label', 'Switch Window');

    const panel = document.createElement('div');
    panel.className = 'vws-panel';

    const strip = document.createElement('div');
    strip.className = 'vws-strip';

    const footer = document.createElement('div');
    footer.className = 'vws-footer';
    const activeLabel = document.createElement('span');
    activeLabel.className = 'vws-footer-active';
    const hints = document.createElement('span');
    hints.className = 'vws-footer-hints';
    hints.textContent = 'Release Alt to switch \u00B7 Esc to cancel';
    footer.append(activeLabel, hints);

    panel.append(strip, footer);
    backdrop.appendChild(panel);

    backdrop.addEventListener('pointerdown', (e) => {
      if (e.target === backdrop) this.cancel();
    });

    document.body.appendChild(backdrop);
    this._backdrop = backdrop;
    this._strip = strip;
    this._activeLabel = activeLabel;
  }

  get isOpen() {
    return this._isOpen;
  }

  open(windows, { reverse = false, onSelect = null } = {}) {
    if (!Array.isArray(windows) || windows.length === 0) return false;
    this._ensureDOM();

    this._windows = windows;
    this._onSelect = onSelect;
    this._selectedIndex = windows.length > 1
      ? (reverse ? windows.length - 1 : 1)
      : 0;

    this._renderTiles();

    if (!this._isOpen) {
      this._isOpen = true;
      window.addEventListener('keyup', this._onKeyUp, true);
      window.addEventListener('keydown', this._onKeyDown, true);
    }

    requestAnimationFrame(() => {
      if (this._isOpen && this._backdrop) {
        this._backdrop.classList.add('visible');
      }
    });
    return true;
  }

  step(delta = 1) {
    if (!this._isOpen || this._windows.length === 0) return;
    const len = this._windows.length;
    this._selectedIndex = ((this._selectedIndex + delta) % len + len) % len;
    this._syncSelection();
    soundEngine.playClick();
  }

  commit() {
    if (!this._isOpen) return;
    const target = this._windows[this._selectedIndex];
    const cb = this._onSelect;
    this.cancel();
    if (target && cb) {
      soundEngine.playClick();
      cb(target.instanceId);
    }
  }

  cancel() {
    if (!this._isOpen) return;
    this._isOpen = false;
    this._windows = [];
    this._onSelect = null;
    if (this._backdrop) this._backdrop.classList.remove('visible');
    window.removeEventListener('keyup', this._onKeyUp, true);
    window.removeEventListener('keydown', this._onKeyDown, true);
  }

  _renderTiles() {
    if (!this._strip) return;
    this._strip.textContent = '';

    this._windows.forEach((win, idx) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = `vws-tile${win.state === 'minimized' ? ' is-minimized' : ''}`;
      tile.dataset.idx = String(idx);

      const iconBox = document.createElement('div');
      iconBox.className = 'vws-tile-icon';
      renderIconInto(iconBox, win.icon || win.appId, { size: 36, variant: 'tile' });

      const title = document.createElement('div');
      title.className = 'vws-tile-title';
      title.textContent = win.title || win.appId;

      const meta = document.createElement('div');
      meta.className = 'vws-tile-meta';
      meta.textContent = win.subtitle ? `${formatStateLabel(win)} \u00B7 ${win.subtitle}` : formatStateLabel(win);

      tile.append(iconBox, title, meta);

      tile.addEventListener('pointerenter', () => {
        this._selectedIndex = idx;
        this._syncSelection();
      });
      tile.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._selectedIndex = idx;
        this.commit();
      });

      this._strip.appendChild(tile);
    });

    this._syncSelection();
  }

  _syncSelection() {
    if (!this._strip) return;
    const tiles = this._strip.querySelectorAll('.vws-tile');
    tiles.forEach((el, idx) => {
      const isSel = idx === this._selectedIndex;
      el.classList.toggle('selected', isSel);
      if (isSel) {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    });

    const cur = this._windows[this._selectedIndex];
    if (this._activeLabel && cur) {
      this._activeLabel.textContent = cur.subtitle
        ? `${cur.title} \u00B7 ${cur.subtitle}`
        : (cur.title || cur.appId);
    }
  }
}

export default new WindowSwitcher();
