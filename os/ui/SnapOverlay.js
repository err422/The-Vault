/**
 * ============================================================================
 *  SnapOverlay.js — Precision Glass Snap Preview for VaultOS
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  When you yeet a window toward the edge of the screen, this draws the
 *  translucent preview rectangle showing where it is about to land.
 *
 *  PLAIN-ENGLISH WORKAROUND RECAP:
 *  Older SnapOverlay hardcoded `top: 0` and subtracted a fake 48px dock,
 *  which meant the preview box lied to your face about where the window
 *  would actually snap. Now we measure the real `.vault-topbar` height and
 *  read `--vault-taskbar-height` cleanly so preview === final snap bounds.
 *
 *  FUTURE-YOU TODO:
 *  - Add thirds snapping (1/3 + 2/3) for ultrawide monitors.
 * ============================================================================
 */

function getSnapWorkArea() {
  const topBar = document.querySelector('.vault-topbar, .vault-menubar');
  const topOffset = topBar && topBar.getClientRects().length
    ? topBar.getBoundingClientRect().height
    : 32;
  const rawTaskbar = getComputedStyle(document.documentElement)
    .getPropertyValue('--vault-taskbar-height')
    .trim();
  const parsedTaskbar = Number.parseFloat(rawTaskbar);
  const taskbarH = Number.isFinite(parsedTaskbar) ? parsedTaskbar : 0;

  return {
    x: 0,
    y: topOffset,
    width: window.innerWidth,
    height: Math.max(0, window.innerHeight - topOffset - taskbarH),
  };
}

/** Injects scoped obsidian snap styles once per document */
function injectStyles() {
  if (document.getElementById('vault-snap-overlay-styles')) return;

  const style = document.createElement('style');
  style.id = 'vault-snap-overlay-styles';
  style.textContent = /* css */ `
    .vault-snap-overlay {
      position: fixed;
      z-index: 99; /* Sits right below active windows (100-899) */
      pointer-events: none;
      background: rgba(139, 92, 246, 0.13);
      opacity: 0;
      transform: scale(0.985);
      border-radius: 11px;
      border: 1px solid rgba(167, 139, 250, 0.52);
      box-shadow:
        0 12px 32px rgba(0, 0, 0, 0.42),
        inset 0 1px 0 rgba(255, 255, 255, 0.12),
        inset 0 0 40px rgba(139, 92, 246, 0.08);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      transition:
        opacity 150ms cubic-bezier(0.16, 1, 0.3, 1),
        transform 150ms cubic-bezier(0.16, 1, 0.3, 1),
        top 150ms cubic-bezier(0.16, 1, 0.3, 1),
        left 150ms cubic-bezier(0.16, 1, 0.3, 1),
        width 150ms cubic-bezier(0.16, 1, 0.3, 1),
        height 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .vault-snap-overlay.visible {
      opacity: 1;
      transform: scale(1);
    }
  `;
  document.head.appendChild(style);
}

export default class SnapOverlay {
  /** @type {HTMLDivElement} */
  #el;
  /** @type {string|null} current zone name */
  #currentZone = null;

  constructor() {
    injectStyles();

    this.#el = document.createElement('div');
    this.#el.className = 'vault-snap-overlay';
    this.#el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(this.#el);
  }

  /* ---- Public API ---- */

  /**
   * Show the snap preview for a given zone.
   * @param {'full'|'left'|'right'|'top-left'|'top-right'|'bottom-left'|'bottom-right'} zone
   */
  show(zone) {
    if (this.#currentZone === zone) return;

    const wa = getSnapWorkArea();
    const halfW = Math.round(wa.width / 2);
    const halfH = Math.round(wa.height / 2);
    const margin = 8;

    const map = {
      full:           { x: 0,            y: 0,            w: window.innerWidth, h: window.innerHeight },
      left:           { x: wa.x,         y: wa.y,         w: halfW,           h: wa.height },
      right:          { x: wa.x + halfW, y: wa.y,         w: wa.width - halfW, h: wa.height },
      'top-left':     { x: wa.x,         y: wa.y,         w: halfW,           h: halfH },
      'top-right':    { x: wa.x + halfW, y: wa.y,         w: wa.width - halfW, h: halfH },
      'bottom-left':  { x: wa.x,         y: wa.y + halfH, w: halfW,           h: wa.height - halfH },
      'bottom-right': { x: wa.x + halfW, y: wa.y + halfH, w: wa.width - halfW, h: wa.height - halfH },
    };

    const rect = map[zone];
    if (!rect) return;
    this.#currentZone = zone;

    Object.assign(this.#el.style, {
      left:   `${rect.x + margin}px`,
      top:    `${rect.y + margin}px`,
      width:  `${Math.max(0, rect.w - margin * 2)}px`,
      height: `${Math.max(0, rect.h - margin * 2)}px`,
    });

    this.#el.classList.add('visible');
  }

  /** Hide the overlay with a crisp 150ms fade-out. */
  hide() {
    this.#currentZone = null;
    this.#el.classList.remove('visible');
  }

  /** @returns {string|null} the current snap zone or null */
  get currentZone() {
    return this.#currentZone;
  }

  /** Remove overlay from DOM entirely. */
  destroy() {
    this.#el.remove();
  }
}
