import SnapOverlay, { getSnapWorkArea } from '../SnapOverlay.js';

const SNAP_EDGE_PX = 18;
export const CONTROL_SVGS = {
  close: '<svg viewBox="0 0 8 8" width="7" height="7" aria-hidden="true"><path d="M1.6 1.6L6.4 6.4M6.4 1.6L1.6 6.4" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>',
  minimize: '<svg viewBox="0 0 8 8" width="7" height="7" aria-hidden="true"><path d="M1.4 4H6.6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>',
  maximize: '<svg viewBox="0 0 8 8" width="7" height="7" aria-hidden="true"><path d="M1.7 4.7V1.7H4.7M6.3 3.3V6.3H3.3" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};

/* ------------------------------------------------------------------ */
/*  Shared SnapOverlay Singleton                                       */
/* ------------------------------------------------------------------ */
let sharedSnapOverlay = null;
export function getSharedSnapOverlay() {
  if (!sharedSnapOverlay) sharedSnapOverlay = new SnapOverlay();
  return sharedSnapOverlay;
}

/**
 * Detect snap zone while dragging near screen edges or corners.
 * Supports: quarters (corners), fullscreen (top edge), halves (left/right),
 * and thirds (bottom edge divided into 3 equal bands).
 */
export function detectSnapZone(px, py) {
  const wa = getSnapWorkArea(false, false);
  const vw = window.innerWidth;
  const cornerBand = 46;

  const nearLeft = px <= SNAP_EDGE_PX;
  const nearRight = px >= vw - SNAP_EDGE_PX;
  const nearTop = py <= wa.y + SNAP_EDGE_PX;
  const nearBottom = py >= wa.y + wa.height - SNAP_EDGE_PX;

  // Corners -> Quarters
  if ((nearTop && px <= cornerBand) || (nearLeft && py <= wa.y + cornerBand)) return 'top-left';
  if ((nearTop && px >= vw - cornerBand) || (nearRight && py <= wa.y + cornerBand)) return 'top-right';
  if ((nearBottom && px <= cornerBand) || (nearLeft && py >= wa.y + wa.height - cornerBand)) return 'bottom-left';
  if ((nearBottom && px >= vw - cornerBand) || (nearRight && py >= wa.y + wa.height - cornerBand)) return 'bottom-right';

  // Top center -> Edge-to-edge Fullscreen
  if (nearTop) return 'full';

  // Left / Right edges -> Halves
  if (nearLeft) return 'left';
  if (nearRight) return 'right';

  // Bottom edge bands -> Thirds (Left / Center / Right)
  if (nearBottom) {
    if (px < vw / 3) return 'left-third';
    if (px > (vw * 2) / 3) return 'right-third';
    return 'center-third';
  }

  return null;
}

/**
 * Compute dock target center coordinates for dock-targeted minimize pull.
 */
export function getDockTargetPoint(appId) {
  if (typeof document !== 'undefined') {
    const icon = appId
      ? document.querySelector(`.vault-dock__icon[data-app-id="${CSS.escape(appId)}"]`)
      : null;
    if (icon) {
      const r = icon.getBoundingClientRect();
      if (r.width > 0) {
        return {
          x: r.left + r.width / 2,
          y: Math.min(window.innerHeight - 16, r.top + r.height / 2)
        };
      }
    }
  }
  return { x: window.innerWidth / 2, y: window.innerHeight - 20 };
}

