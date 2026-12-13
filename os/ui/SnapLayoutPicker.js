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
import './SnapLayoutPicker.css';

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
  /* Styles imported statically via CSS module */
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
