/**
 * ============================================================================
 *  SnapOverlay.js — Precision Obsidian Snap Preview & Magnetic Alignment Guides
 * ============================================================================
 *
 *  Single source of truth for VaultOS window snap geometry (halves, thirds,
 *  two-thirds, quarters, and edge-to-edge fullscreen) plus crisp 1px magnetic
 *  window-to-window alignment guides during free dragging.
 *
 * @module os/ui/SnapOverlay
 */

import './SnapOverlay.css';
export const SNAP_ZONE_LABELS = {
  full: 'Fullscreen',
  left: 'Left Half',
  right: 'Right Half',
  'top-left': 'Top-Left Quarter',
  'top-right': 'Top-Right Quarter',
  'bottom-left': 'Bottom-Left Quarter',
  'bottom-right': 'Bottom-Right Quarter',
  'left-third': 'Left Third',
  'center-third': 'Center Third',
  'right-third': 'Right Third',
  'left-two-thirds': 'Left Two-Thirds',
  'right-two-thirds': 'Right Two-Thirds'
};

export function getSnapWorkArea(ignoreDock = false, ignoreTopBar = false) {
  let topOffset = 0;
  if (!ignoreTopBar && typeof document !== 'undefined') {
    const topBar = document.querySelector(
      '.vault-topbar, .vault-menubar, #vault-top-bar, #top-menu-bar, .vault-top-menu, .top-menu-bar'
    );
    topOffset = topBar && topBar.getClientRects().length
      ? topBar.getBoundingClientRect().height
      : 32;
  }

  let taskbarH = 0;
  if (!ignoreDock && typeof document !== 'undefined') {
    const rawTaskbar = getComputedStyle(document.documentElement)
      .getPropertyValue('--vault-taskbar-height')
      .trim();
    const parsedTaskbar = Number.parseFloat(rawTaskbar);
    taskbarH = Number.isFinite(parsedTaskbar) ? parsedTaskbar : 0;
  }

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;

  return {
    x: 0,
    y: topOffset,
    width: vw,
    height: Math.max(0, vh - topOffset - taskbarH)
  };
}

/**
 * Computes exact target window bounds { x, y, width, height } for any snap zone.
 * Keeps pixel math exact so adjacent halves/thirds/quarters sit flush with zero gaps.
 */
export function computeSnapBounds(zone, workArea = null) {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;

  if (zone === 'full') {
    return { x: 0, y: 0, width: vw, height: vh };
  }

  const wa = workArea || getSnapWorkArea(false, false);
  const halfW = Math.round(wa.width / 2);
  const halfH = Math.round(wa.height / 2);
  const thirdW = Math.round(wa.width / 3);
  const twoThirdsW = Math.round((wa.width * 2) / 3);

  switch (zone) {
    case 'left':
      return { x: wa.x, y: wa.y, width: halfW, height: wa.height };
    case 'right':
      return { x: wa.x + halfW, y: wa.y, width: wa.width - halfW, height: wa.height };
    case 'top-left':
      return { x: wa.x, y: wa.y, width: halfW, height: halfH };
    case 'top-right':
      return { x: wa.x + halfW, y: wa.y, width: wa.width - halfW, height: halfH };
    case 'bottom-left':
      return { x: wa.x, y: wa.y + halfH, width: halfW, height: wa.height - halfH };
    case 'bottom-right':
      return { x: wa.x + halfW, y: wa.y + halfH, width: wa.width - halfW, height: wa.height - halfH };
    case 'left-third':
      return { x: wa.x, y: wa.y, width: thirdW, height: wa.height };
    case 'center-third':
      return { x: wa.x + thirdW, y: wa.y, width: twoThirdsW - thirdW, height: wa.height };
    case 'right-third':
      return { x: wa.x + twoThirdsW, y: wa.y, width: wa.width - twoThirdsW, height: wa.height };
    case 'left-two-thirds':
      return { x: wa.x, y: wa.y, width: twoThirdsW, height: wa.height };
    case 'right-two-thirds':
      return { x: wa.x + thirdW, y: wa.y, width: wa.width - thirdW, height: wa.height };
    default:
      return null;
  }
}

function injectStyles() {
  if (typeof document === 'undefined' || document.getElementById('vault-snap-overlay-styles')) return;

  /* Styles imported statically via CSS module */
}

export default class SnapOverlay {
  /** @type {HTMLDivElement} */
  #el;
  /** @type {HTMLSpanElement} */
  #labelEl;
  /** @type {HTMLDivElement} */
  #guideV;
  /** @type {HTMLDivElement} */
  #guideH;
  /** @type {string|null} */
  #currentZone = null;

  constructor() {
    injectStyles();

    this.#el = document.createElement('div');
    this.#el.className = 'vault-snap-overlay';
    this.#el.setAttribute('aria-hidden', 'true');

    this.#labelEl = document.createElement('span');
    this.#labelEl.className = 'vault-snap-overlay__label';
    this.#el.appendChild(this.#labelEl);

    this.#guideV = document.createElement('div');
    this.#guideV.className = 'vault-mag-guide vault-mag-guide--v';
    this.#guideV.setAttribute('aria-hidden', 'true');

    this.#guideH = document.createElement('div');
    this.#guideH.className = 'vault-mag-guide vault-mag-guide--h';
    this.#guideH.setAttribute('aria-hidden', 'true');

    document.body.append(this.#guideV, this.#guideH, this.#el);
  }

  /**
   * Show the snap preview for a given zone.
   * @param {string} zone
   */
  show(zone) {
    if (this.#currentZone === zone) return;

    const rect = computeSnapBounds(zone);
    if (!rect) return;
    this.#currentZone = zone;

    const margin = zone === 'full' ? 8 : 7;
    this.#labelEl.textContent = SNAP_ZONE_LABELS[zone] || '';

    Object.assign(this.#el.style, {
      left: `${rect.x + margin}px`,
      top: `${rect.y + margin}px`,
      width: `${Math.max(0, rect.width - margin * 2)}px`,
      height: `${Math.max(0, rect.height - margin * 2)}px`
    });

    this.#el.classList.add('visible');
  }

  /** Hide snap zone preview */
  hide() {
    this.#currentZone = null;
    this.#el.classList.remove('visible');
  }

  /**
   * Show hairline magnetic edge alignment guides at given viewport coordinates.
   * @param {{ x?: number|null, y?: number|null }} guides
   */
  showGuides({ x = null, y = null } = {}) {
    if (typeof x === 'number' && Number.isFinite(x)) {
      this.#guideV.style.left = `${Math.round(x)}px`;
      this.#guideV.classList.add('visible');
    } else {
      this.#guideV.classList.remove('visible');
    }

    if (typeof y === 'number' && Number.isFinite(y)) {
      this.#guideH.style.top = `${Math.round(y)}px`;
      this.#guideH.classList.add('visible');
    } else {
      this.#guideH.classList.remove('visible');
    }
  }

  hideGuides() {
    this.#guideV.classList.remove('visible');
    this.#guideH.classList.remove('visible');
  }

  get currentZone() {
    return this.#currentZone;
  }

  destroy() {
    this.#el.remove();
    this.#guideV.remove();
    this.#guideH.remove();
  }
}
