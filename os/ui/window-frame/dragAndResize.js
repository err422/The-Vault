/**
 * ============================================================================
 *  WindowFrame.js — Precision Obsidian Window Chrome & Physics for VaultOS
 * ============================================================================
 *
 *  Precision matte obsidian glass frames with 10px corners, continuous 1px
 *  inner specular bevels, refined left-aligned traffic lights (+ monochrome
 *  mode), centered title + optional subtitle, Snap Layout hover picker,
 *  halves/thirds/quarters drag snapping, magnetic window-to-window edge
 *  alignment, drag elevation lift, and dock-targeted minimize pull.
 *
 *  FRAGILE-CODE INVARIANTS PRESERVED:
 *  1. `body.is-dragging-window iframe { pointer-events: none !important; }`
 *  2. `setPointerCapture` on drag & 8-way resize handles
 *  3. Minimize race-condition guard (`if (this._state === 'minimized')`)
 *  4. Embedded iframe fullscreen cover system (`#setupFullscreenIframeCovers`)
 * ============================================================================
 */

import SnapOverlay, { getSnapWorkArea, computeSnapBounds } from '../SnapOverlay.js';
import snapLayoutPicker from '../SnapLayoutPicker.js';
import settingsManager from '../../core/SettingsManager.js';
import soundEngine from '../../core/SoundEngine.js';
import store from '../../core/Store.js';
import { renderIconInto } from '../IconRegistry.js';

const STYLE_ID = 'vault-window-frame-styles';
const SNAP_EDGE_PX = 14;
const MAGNET_THRESHOLD_PX = 10;
const TITLEBAR_HEIGHT = 38;
const RESIZE_HANDLES = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];

// Replace this placeholder with the approved Vault support-page URL when ready.
const SUPPORT_PAGE_URL = 'https://asiafilm.org/4/ef24d6c489753d45db16a7d6b10ab991';

import { getSharedSnapOverlay, detectSnapZone, getDockTargetPoint } from './helpers.js';

class _Mixin {
  _onDragStart(e) {
    if (e.button !== 0) return;

    e.preventDefault();
    e.stopPropagation();
    snapLayoutPicker.hide(true);

    document.body.classList.add('is-dragging-window');
    this._dragRegion.setPointerCapture(e.pointerId);

    this._drag.active = true;
    this._drag.startX = e.clientX;
    this._drag.startY = e.clientY;
    this._drag.pendingUnmax = (this._state === 'maximized' || this._state === 'snapped');
    this._drag.offsetX = e.clientX - this._bounds.x;
    this._drag.offsetY = e.clientY - this._bounds.y;

    this._dragRegion.addEventListener('pointermove', this._handlers.onDragMove);
    this._dragRegion.addEventListener('pointerup', this._handlers.onDragEnd);
    this._dragRegion.addEventListener('pointercancel', this._handlers.onDragEnd);
  }

  /**
   * Computes magnetic edge alignment against peer windows & desktop work-area.
   */
  _applyMagneticSnap(rawX, rawY) {
    const wa = getSnapWorkArea(false, false);
    const w = this._bounds.width;
    const h = this._bounds.height;
    const peers = this._options.getSnapPeers ? this._options.getSnapPeers(this._instanceId) : [];

    let bestDx = MAGNET_THRESHOLD_PX + 1;
    let bestDy = MAGNET_THRESHOLD_PX + 1;
    let snappedX = rawX;
    let snappedY = rawY;
    let guideX = null;
    let guideY = null;

    const tryX = (candidateX, lineX) => {
      const d = Math.abs(rawX - candidateX);
      if (d < bestDx) {
        bestDx = d;
        snappedX = candidateX;
        guideX = lineX;
      }
    };
    const tryY = (candidateY, lineY) => {
      const d = Math.abs(rawY - candidateY);
      if (d < bestDy) {
        bestDy = d;
        snappedY = candidateY;
        guideY = lineY;
      }
    };

    // Desktop work-area edges (keep top edge cleanly aligned below TopMenuBar)
    tryX(wa.x, wa.x);
    tryX(wa.x + wa.width - w, wa.x + wa.width);
    tryY(wa.y, wa.y);
    tryY(wa.y + wa.height - h, wa.y + wa.height);

    // Sibling window edges (magnetic window-to-window edge snapping)
    for (const peer of peers) {
      if (!peer) continue;
      const pRight = peer.x + peer.width;
      const pBottom = peer.y + peer.height;

      // Only align X when vertical intervals are reasonably near each other
      const yOverlap = (rawY < pBottom + 48) && (rawY + h > peer.y - 48);
      if (yOverlap) {
        tryX(pRight, pRight);       // our left -> peer right
        tryX(peer.x - w, peer.x);   // our right -> peer left
        tryX(peer.x, peer.x);       // left edges flush
        tryX(pRight - w, pRight);   // right edges flush
      }

      const xOverlap = (rawX < pRight + 48) && (rawX + w > peer.x - 48);
      if (xOverlap) {
        tryY(pBottom, pBottom);     // our top -> peer bottom
        tryY(peer.y - h, peer.y);   // our bottom -> peer top
        tryY(peer.y, peer.y);       // top edges flush
        tryY(pBottom - h, pBottom); // bottom edges flush
      }
    }

    return {
      x: snappedX,
      y: Math.max(0, snappedY),
      guideX: bestDx <= MAGNET_THRESHOLD_PX ? guideX : null,
      guideY: bestDy <= MAGNET_THRESHOLD_PX ? guideY : null
    };
  }

  _onDragMove(e) {
    if (!this._drag.active) return;

    // Wait for a 5px intentional pull before un-maximizing so double-clicks stay crisp!
    if (this._drag.pendingUnmax) {
      const dist = Math.hypot(e.clientX - this._drag.startX, e.clientY - this._drag.startY);
      if (dist < 5) return;
      this._drag.pendingUnmax = false;
      this._restoreForDrag(e.clientX, e.clientY);
    }

    if (!this._el.classList.contains('is-dragging')) {
      this._el.classList.add('is-dragging');
    }

    let newX = e.clientX - this._drag.offsetX;
    let newY = e.clientY - this._drag.offsetY;

    const overlay = getSharedSnapOverlay();
    const snappingEnabled = settingsManager.get('windowSnapping') !== false;
    let activeZone = null;

    if (snappingEnabled) {
      activeZone = detectSnapZone(e.clientX, e.clientY);
      if (activeZone) {
        overlay.hideGuides();
        overlay.show(activeZone);
      } else {
        overlay.hide();
        // Magnetic window-to-window snapping (hold Shift to temporarily skip)
        if (!e.shiftKey) {
          const mag = this._applyMagneticSnap(newX, newY);
          newX = mag.x;
          newY = mag.y;
          overlay.showGuides({ x: mag.guideX, y: mag.guideY });
        } else {
          overlay.hideGuides();
        }
      }
    } else {
      overlay.hide();
      overlay.hideGuides();
    }

    // Clamp top so user can't lose titlebar above the viewport
    newY = Math.max(0, newY);

    if (this._drag.rafId) cancelAnimationFrame(this._drag.rafId);
    this._drag.rafId = requestAnimationFrame(() => {
      if (!this._el) return;
      this._bounds.x = newX;
      this._bounds.y = newY;
      const liftScale = settingsManager.get('reducedMotion') ? '' : ' scale(1.005)';
      this._el.style.transform = `translate3d(${newX}px, ${newY}px, 0)${liftScale}`;
    });
  }

  _onDragEnd(e) {
    if (!this._drag.active) return;
    this._drag.active = false;
    this._drag.pendingUnmax = false;

    document.body.classList.remove('is-dragging-window');
    this._el.classList.remove('is-dragging');

    try { this._dragRegion.releasePointerCapture(e.pointerId); } catch {}
    this._dragRegion.removeEventListener('pointermove', this._handlers.onDragMove);
    this._dragRegion.removeEventListener('pointerup', this._handlers.onDragEnd);
    this._dragRegion.removeEventListener('pointercancel', this._handlers.onDragEnd);

    if (this._drag.rafId) cancelAnimationFrame(this._drag.rafId);

    const overlay = getSharedSnapOverlay();
    const zone = settingsManager.get('windowSnapping') !== false ? overlay.currentZone : null;
    overlay.hide();
    overlay.hideGuides();

    if (zone) {
      if (this._options.onSnap) {
        this._options.onSnap(this._instanceId, zone);
      } else {
        this.snapToZone(zone);
      }
    } else {
      // Smoothly settle scale back from 1.005 to 1.0
      this._el.style.transform = `translate3d(${this._bounds.x}px, ${this._bounds.y}px, 0)`;
      this._commitToStore();
    }
  }

  /**
   * Snap this window programmatically to any supported zone.
   */
  snapToZone(zone) {
    const snapBounds = computeSnapBounds(zone);
    if (!snapBounds) return false;

    if (this._state === 'normal') {
      this._restoreBounds = { ...this._bounds };
    }

    const isFull = zone === 'full';
    this._bounds = snapBounds;
    this._state = isFull ? 'maximized' : 'snapped';
    this._snapZone = isFull ? null : zone;
    this._el.classList.toggle('state-maximized', isFull);
    this._el.classList.toggle('state-snapped', !isFull);
    document.body.classList.toggle('os-window-maximized', isFull);
    soundEngine.playSnap();
    this._animateToBounds();
    this._commitToStore();
    return true;
  }

  /**
   * Proportionally un-maximize or un-snap under the cursor when dragging down from titlebar.
   */
  _restoreForDrag(pointerX, pointerY) {
    const prevBounds = this._restoreBounds || {
      x: 100,
      y: 80,
      width: Math.max(this._minSize.width + 240, 720),
      height: Math.max(this._minSize.height + 160, 480)
    };

    const ratio = Math.max(0.12, Math.min(0.88, (pointerX - this._bounds.x) / Math.max(1, this._bounds.width)));
    const newX = Math.round(pointerX - prevBounds.width * ratio);
    const newY = Math.max(0, Math.round(pointerY - TITLEBAR_HEIGHT / 2));

    this._bounds = {
      x: newX,
      y: newY,
      width: prevBounds.width,
      height: prevBounds.height
    };
    const wasMaximized = this._state === 'maximized';
    this._state = 'normal';
    this._snapZone = null;
    this._restoreBounds = null;
    this._el.classList.remove('state-maximized', 'state-snapped');
    document.body.classList.remove('os-window-maximized');
    this._applyBounds();

    if (wasMaximized && typeof this._options.onExitFullscreenSpace === 'function') {
      this._options.onExitFullscreenSpace(this._instanceId);
    }

    this._drag.offsetX = pointerX - this._bounds.x;
    this._drag.offsetY = pointerY - this._bounds.y;
  }

  /* ================================================================ */
  /*  8-Way Resize System                                              */
  /* ================================================================ */

  _onResizeStart(e) {
    if (e.button !== 0 || this._state === 'maximized') return;

    e.preventDefault();
    e.stopPropagation();
    snapLayoutPicker.hide(true);

    const handle = e.currentTarget.dataset.handle;
    document.body.classList.add('is-dragging-window');
    e.currentTarget.setPointerCapture(e.pointerId);

    this._resize.active = true;
    this._resize.handle = handle;
    this._resize.startBounds = { ...this._bounds };
    this._resize.startX = e.clientX;
    this._resize.startY = e.clientY;
    this._resize._target = e.currentTarget;

    e.currentTarget.addEventListener('pointermove', this._handlers.onResizeMove);
    e.currentTarget.addEventListener('pointerup', this._handlers.onResizeEnd);
    e.currentTarget.addEventListener('pointercancel', this._handlers.onResizeEnd);
  }

  _onResizeMove(e) {
    if (!this._resize.active) return;

    const dx = e.clientX - this._resize.startX;
    const dy = e.clientY - this._resize.startY;
    const handle = this._resize.handle;
    const sb = this._resize.startBounds;
    const min = this._minSize;

    let { x, y, width, height } = { ...sb };

    if (handle.includes('e')) {
      width = Math.max(min.width, sb.width + dx);
    }
    if (handle.includes('w')) {
      const newW = Math.max(min.width, sb.width - dx);
      x = sb.x + sb.width - newW;
      width = newW;
    }
    if (handle.includes('s')) {
      height = Math.max(min.height, sb.height + dy);
    }
    if (handle.includes('n')) {
      const newH = Math.max(min.height, sb.height - dy);
      y = Math.max(0, sb.y + sb.height - newH);
      height = sb.y + sb.height - y;
    }

    if (this._resize.rafId) cancelAnimationFrame(this._resize.rafId);
    this._resize.rafId = requestAnimationFrame(() => {
      if (!this._el) return;
      this._bounds = { x, y, width, height };
      this._el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      this._el.style.width = `${width}px`;
      this._el.style.height = `${height}px`;
    });
  }

  _onResizeEnd(e) {
    if (!this._resize.active) return;
    this._resize.active = false;

    document.body.classList.remove('is-dragging-window');
    const target = this._resize._target;
    if (target) {
      try { target.releasePointerCapture(e.pointerId); } catch {}
      target.removeEventListener('pointermove', this._handlers.onResizeMove);
      target.removeEventListener('pointerup', this._handlers.onResizeEnd);
      target.removeEventListener('pointercancel', this._handlers.onResizeEnd);
    }

    if (this._resize.rafId) cancelAnimationFrame(this._resize.rafId);

    if (this._state === 'snapped') {
      this._state = 'normal';
      this._snapZone = null;
      this._el.classList.remove('state-snapped');
    }

    this._commitToStore();
  }

  /* ================================================================ */
  /*  Window State Transitions (Spring Scale + Dock-Pull Minimize)     */
  /* ================================================================ */

}

export function attachDragAndResize(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(TargetClass.prototype, key, Object.getOwnPropertyDescriptor(_Mixin.prototype, key));
  }
}
