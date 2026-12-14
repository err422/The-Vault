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
    backdrop.className = 'vws-backdrop group fixed inset-0 z-[986] flex items-center justify-center p-6 bg-[rgba(5,6,10,0.34)] opacity-0 pointer-events-none transition-opacity duration-[130ms] ease-[cubic-bezier(0.16,1,0.3,1)] [&.visible]:opacity-100 [&.visible]:pointer-events-auto';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-label', 'Switch Window');

    const panel = document.createElement('div');
    panel.className = 'vws-panel max-w-[min(860px,calc(100vw-48px))] pt-[14px] px-4 pb-3 rounded-[12px] bg-vault-popover [backdrop-filter:var(--vault-glass-blur-heavy,blur(24px)_saturate(145%))] border border-solid border-[var(--vault-window-border-focused,rgba(255,255,255,0.16))] shadow-[0_26px_72px_rgba(0,0,0,0.72),0_8px_22px_rgba(0,0,0,0.46),inset_0_1px_0_var(--vault-window-bevel-focused,rgba(255,255,255,0.16))] [[data-theme="light"]_&]:shadow-[0_24px_64px_rgba(15,18,34,0.18),0_6px_18px_rgba(15,18,34,0.09),inset_0_1px_0_rgba(255,255,255,0.96)] text-vault-text font-sans scale-[0.965] translate-y-[6px] transition-transform duration-160 ease-[cubic-bezier(0.22,1.10,0.36,1)] select-none group-[.visible]:scale-100 group-[.visible]:translate-y-0';

    const strip = document.createElement('div');
    strip.className = 'vws-strip flex items-stretch gap-2 overflow-x-auto p-[2px] max-w-full';

    const footer = document.createElement('div');
    footer.className = 'vws-footer mt-[10px] pt-2 border-t border-solid border-vault-border-muted flex items-center justify-between gap-4 text-[11px] text-vault-text-muted';
    const activeLabel = document.createElement('span');
    activeLabel.className = 'vws-footer-active font-medium text-vault-text-secondary whitespace-nowrap overflow-hidden text-ellipsis';
    const hints = document.createElement('span');
    hints.className = 'vws-footer-hints whitespace-nowrap shrink-0';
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
      tile.className = `vws-tile group/tile w-[118px] min-w-[118px] pt-3 px-[10px] pb-[10px] rounded-[9px] border border-solid border-transparent bg-white/[0.025] [[data-theme="light"]_&]:bg-[rgba(15,18,34,0.03)] hover:bg-white/[0.06] [[data-theme="light"]_&]:hover:bg-[rgba(15,18,34,0.06)] [&.selected]:bg-[rgba(var(--vault-accent-rgb,139,92,246),0.15)] [&.selected]:border-[rgba(var(--vault-accent-rgb,139,92,246),0.58)] [&.selected]:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] flex flex-col items-center gap-[7px] cursor-pointer text-inherit font-[inherit] text-center transition-[background,border-color,transform] duration-[110ms]${win.state === 'minimized' ? ' is-minimized' : ''}`;
      tile.dataset.idx = String(idx);

      const iconBox = document.createElement('div');
      iconBox.className = 'vws-tile-icon w-[42px] h-[42px] flex items-center justify-center shrink-0 group-[.is-minimized]/tile:opacity-[0.62]';
      renderIconInto(iconBox, win.icon || win.appId, { size: 36, variant: 'tile' });

      const title = document.createElement('div');
      title.className = 'vws-tile-title w-full text-[12px] font-medium tracking-[-0.01em] whitespace-nowrap overflow-hidden text-ellipsis text-vault-text';
      title.textContent = win.title || win.appId;

      const meta = document.createElement('div');
      meta.className = 'vws-tile-meta w-full text-[10.5px] text-vault-text-muted whitespace-nowrap overflow-hidden text-ellipsis';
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
