/**
 * ============================================================================
 *  SnapLayoutPicker.js — Hover Maximize Snap Layout Popover for VaultOS
 * ============================================================================
 *
 *  Appears smoothly beneath the green maximize traffic light after a brief
 *  hover dwell (~260ms). Lets users click any visual layout cell (50/50 Split,
 *  66/33 Focus, 33/33/33 Thirds, 2x2 Quarters, or Edge-to-Edge Fullscreen)
 *  with live desktop preview feedback via SnapOverlay.
 *
 * @module os/ui/SnapLayoutPicker
 */

import { SNAP_ZONE_LABELS } from './SnapOverlay.js';

const STYLE_ID = 'vault-snap-picker-styles';

const LAYOUT_GROUPS = [
  {
    name: 'Split 50 / 50',
    cols: '1fr 1fr',
    rows: '1fr',
    cells: [
      { zone: 'left' },
      { zone: 'right' }
    ]
  },
  {
    name: 'Focus 66 / 33',
    cols: '2fr 1fr',
    rows: '1fr',
    cells: [
      { zone: 'left-two-thirds' },
      { zone: 'right-third' }
    ]
  },
  {
    name: 'Thirds 33 / 33 / 33',
    cols: '1fr 1fr 1fr',
    rows: '1fr',
    cells: [
      { zone: 'left-third' },
      { zone: 'center-third' },
      { zone: 'right-third' }
    ]
  },
  {
    name: 'Quarters 2x2',
    cols: '1fr 1fr',
    rows: '1fr 1fr',
    cells: [
      { zone: 'top-left' },
      { zone: 'top-right' },
      { zone: 'bottom-left' },
      { zone: 'bottom-right' }
    ]
  },
  {
    name: 'Fullscreen',
    cols: '1fr',
    rows: '1fr',
    cells: [
      { zone: 'full' }
    ]
  }
];

function injectStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = /* css */ `
    .vsl-popover {
      position: fixed;
      z-index: 985;
      width: 248px;
      padding: 10px;
      border-radius: 10px;
      background: var(--vault-popover-bg, rgba(18, 19, 27, 0.96));
      backdrop-filter: var(--vault-glass-blur-heavy, blur(22px) saturate(145%));
      -webkit-backdrop-filter: var(--vault-glass-blur-heavy, blur(22px) saturate(145%));
      border: 1px solid var(--vault-window-border-focused, rgba(255, 255, 255, 0.16));
      box-shadow:
        0 18px 46px rgba(0, 0, 0, 0.62),
        0 4px 12px rgba(0, 0, 0, 0.36),
        inset 0 1px 0 var(--vault-window-bevel-focused, rgba(255, 255, 255, 0.14));
      color: var(--vault-text-primary, #f4f4f7);
      font-family: var(--vault-font-sans, system-ui, sans-serif);
      opacity: 0;
      transform: translate3d(0, -4px, 0) scale(0.97);
      pointer-events: none;
      transition:
        opacity 140ms cubic-bezier(0.16, 1, 0.3, 1),
        transform 160ms cubic-bezier(0.16, 1, 0.3, 1);
      user-select: none;
    }

    .vsl-popover.visible {
      opacity: 1;
      transform: translate3d(0, 0, 0) scale(1);
      pointer-events: auto;
    }

    [data-theme="light"] .vsl-popover {
      box-shadow:
        0 16px 40px rgba(15, 18, 34, 0.16),
        0 3px 10px rgba(15, 18, 34, 0.08),
        inset 0 1px 0 rgba(255, 255, 255, 0.95);
    }

    .vsl-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 8px;
      padding: 0 2px;
      font-size: 11px;
      font-weight: 600;
      color: var(--vault-text-secondary, #b5b5c4);
      letter-spacing: -0.01em;
    }

    .vsl-zone-readout {
      font-weight: 500;
      color: var(--vault-text-muted, #78788a);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 130px;
      text-align: right;
    }

    .vsl-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 7px;
    }

    .vsl-layout {
      display: grid;
      gap: 3px;
      height: 44px;
      padding: 4px;
      border-radius: 7px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
    }

    [data-theme="light"] .vsl-layout {
      background: rgba(15, 18, 34, 0.035);
    }

    .vsl-cell {
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.14));
      border-radius: 3.5px;
      background: rgba(255, 255, 255, 0.07);
      cursor: pointer;
      padding: 0;
      transition:
        background 110ms cubic-bezier(0.16, 1, 0.3, 1),
        border-color 110ms cubic-bezier(0.16, 1, 0.3, 1),
        transform 110ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    [data-theme="light"] .vsl-cell {
      background: rgba(15, 18, 34, 0.09);
      border-color: rgba(15, 18, 34, 0.15);
    }

    .vsl-cell:hover,
    .vsl-cell:focus-visible {
      background: var(--vault-accent-primary, #8b5cf6);
      border-color: var(--vault-accent-secondary, #a78bfa);
      outline: none;
    }

    .vsl-cell:active {
      transform: scale(0.94);
    }
  `;
  document.head.appendChild(style);
}

class SnapLayoutPicker {
  constructor() {
    this._el = null;
    this._readout = null;
    this._hideTimer = 0;
    this._onSelect = null;
    this._onPreview = null;
    this._pointerInside = false;
    this._isOpen = false;
    this._onDocPointerDown = (e) => {
      if (this._isOpen && this._el && !this._el.contains(e.target)) {
        this.hide(true);
      }
    };
    this._onDocKeyDown = (e) => {
      if (this._isOpen && e.key === 'Escape') {
        this.hide(true);
      }
    };
  }

  _ensureDOM() {
    if (this._el && this._el.isConnected) return;
    injectStyles();

    const pop = document.createElement('div');
    pop.className = 'vsl-popover';
    pop.setAttribute('role', 'menu');
    pop.setAttribute('aria-label', 'Snap Layout Picker');

    const header = document.createElement('div');
    header.className = 'vsl-header';
    const title = document.createElement('span');
    title.textContent = 'Snap Layout';
    const readout = document.createElement('span');
    readout.className = 'vsl-zone-readout';
    readout.textContent = 'Choose zone';
    header.append(title, readout);
    this._readout = readout;

    const grid = document.createElement('div');
    grid.className = 'vsl-grid';

    for (const group of LAYOUT_GROUPS) {
      const box = document.createElement('div');
      box.className = 'vsl-layout';
      box.style.gridTemplateColumns = group.cols;
      box.style.gridTemplateRows = group.rows;
      box.title = group.name;

      for (const cellDef of group.cells) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'vsl-cell';
        btn.dataset.zone = cellDef.zone;
        const label = SNAP_ZONE_LABELS[cellDef.zone] || cellDef.zone;
        btn.setAttribute('aria-label', label);
        btn.title = label;

        btn.addEventListener('pointerenter', () => {
          if (this._readout) this._readout.textContent = label;
          this._onPreview?.(cellDef.zone);
        });
        btn.addEventListener('focus', () => {
          if (this._readout) this._readout.textContent = label;
          this._onPreview?.(cellDef.zone);
        });
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const selectCb = this._onSelect;
          this.hide(true);
          selectCb?.(cellDef.zone);
        });

        box.appendChild(btn);
      }

      grid.appendChild(box);
    }

    pop.append(header, grid);

    pop.addEventListener('pointerenter', () => {
      this._pointerInside = true;
      window.clearTimeout(this._hideTimer);
    });
    pop.addEventListener('pointerleave', () => {
      this._pointerInside = false;
      this._onPreview?.(null);
      if (this._readout) this._readout.textContent = 'Choose zone';
      this.scheduleHide(180);
    });

    document.body.appendChild(pop);
    this._el = pop;
  }

  /**
   * Open the picker anchored below a trigger element (the green maximize dot).
   */
  show(anchorEl, { onSelect, onPreview } = {}) {
    if (!anchorEl) return;
    this._ensureDOM();
    window.clearTimeout(this._hideTimer);

    this._onSelect = onSelect || null;
    this._onPreview = onPreview || null;
    if (this._readout) this._readout.textContent = 'Choose zone';

    const rect = anchorEl.getBoundingClientRect();
    const popW = 248;
    const popH = 136;
    const margin = 10;

    let left = Math.round(rect.left - 18);
    if (left + popW > window.innerWidth - margin) {
      left = window.innerWidth - popW - margin;
    }
    left = Math.max(margin, left);

    let top = Math.round(rect.bottom + 9);
    if (top + popH > window.innerHeight - margin) {
      top = Math.max(margin, Math.round(rect.top - popH - 9));
    }

    this._el.style.left = `${left}px`;
    this._el.style.top = `${top}px`;

    if (!this._isOpen) {
      this._isOpen = true;
      document.addEventListener('pointerdown', this._onDocPointerDown, true);
      document.addEventListener('keydown', this._onDocKeyDown, true);
    }

    requestAnimationFrame(() => {
      if (this._isOpen && this._el) this._el.classList.add('visible');
    });
  }

  scheduleHide(delayMs = 200) {
    window.clearTimeout(this._hideTimer);
    this._hideTimer = window.setTimeout(() => {
      if (!this._pointerInside) this.hide(true);
    }, delayMs);
  }

  cancelHide() {
    window.clearTimeout(this._hideTimer);
  }

  hide(clearPreview = true) {
    window.clearTimeout(this._hideTimer);
    if (clearPreview) this._onPreview?.(null);
    this._isOpen = false;
    this._pointerInside = false;
    if (this._el) this._el.classList.remove('visible');
    document.removeEventListener('pointerdown', this._onDocPointerDown, true);
    document.removeEventListener('keydown', this._onDocKeyDown, true);
  }
}

export default new SnapLayoutPicker();
