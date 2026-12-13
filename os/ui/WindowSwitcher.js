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
import './WindowSwitcher.css';

const STYLE_ID = 'vault-window-switcher-styles';

function injectStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  /* Styles imported statically via CSS module */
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
