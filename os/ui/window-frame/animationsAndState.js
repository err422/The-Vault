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
  maximize({ commit = true } = {}) {
    if (this._state === 'maximized') return;
    if (this._state === 'normal') {
      this._restoreBounds = { ...this._bounds };
    }
    document.body.classList.add('os-window-maximized');
    const wa = getSnapWorkArea(true, true);
    this._bounds = { x: wa.x, y: wa.y, width: wa.width, height: wa.height };
    this._state = 'maximized';
    this._snapZone = null;
    this._el.classList.remove('state-snapped');
    this._el.classList.add('state-maximized');
    this._animateToBounds();
    if (commit) this._commitToStore();
  }

  minimize({ commit = true } = {}) {
    if (this._state === 'minimized') return;
    if (this._state === 'normal' || this._state === 'snapped') {
      this._restoreBounds = { ...this._bounds };
    }
    const wasMaximized = this._state === 'maximized';
    this._state = 'minimized';
    this._el.classList.add('state-minimized');
    if (wasMaximized) {
      document.body.classList.remove('os-window-maximized');
    }

    if (settingsManager.get('reducedMotion')) {
      this._el.style.display = 'none';
      this._el.style.pointerEvents = 'none';
      if (commit) this._commitToStore();
      return;
    }

    // Dock-targeted minimize pull: translate window center directly toward matching Dock icon
    const dockPt = getDockTargetPoint(this._appId);
    const winCx = this._bounds.x + this._bounds.width / 2;
    const winCy = this._bounds.y + this._bounds.height / 2;
    const targetX = this._bounds.x + (dockPt.x - winCx);
    const targetY = this._bounds.y + (dockPt.y - winCy);

    this._el.classList.remove('animating');
    this._el.classList.add('animating-minimize');
    this._el.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) scale(0.18)`;
    this._el.style.opacity = '0';

    const finishHide = () => {
      if (!this._el) return;
      this._el.classList.remove('animating-minimize');
      // Race-condition guard: never hide if user restored before animation finished
      if (this._state === 'minimized') {
        this._el.style.display = 'none';
        this._el.style.pointerEvents = 'none';
      }
    };

    const onEnd = (e) => {
      if (e.target !== this._el) return;
      this._el.removeEventListener('transitionend', onEnd);
      finishHide();
    };
    this._el.addEventListener('transitionend', onEnd);

    window.clearTimeout(this._animTimer);
    this._animTimer = window.setTimeout(finishHide, 250);
    if (commit) this._commitToStore();
  }

  restore({ commit = true } = {}) {
    const wasMinimized = this._state === 'minimized';
    this._state = 'normal';
    this._snapZone = null;
    document.body.classList.remove('os-window-maximized');
    this._el.classList.remove(
      'state-maximized',
      'state-snapped',
      'state-minimized',
      'animating-minimize',
      'minimized',
      'vault-window--minimized'
    );
    this._el.style.display = '';
    this._el.style.visibility = 'visible';
    this._el.style.pointerEvents = 'auto';

    if (this._restoreBounds) {
      this._bounds = { ...this._restoreBounds };
      this._restoreBounds = null;
    }

    if (wasMinimized && !settingsManager.get('reducedMotion')) {
      const dockPt = getDockTargetPoint(this._appId);
      const winCx = this._bounds.x + this._bounds.width / 2;
      const winCy = this._bounds.y + this._bounds.height / 2;
      const startX = this._bounds.x + (dockPt.x - winCx) * 0.65;
      const startY = this._bounds.y + (dockPt.y - winCy) * 0.65;

      this._el.style.width = `${this._bounds.width}px`;
      this._el.style.height = `${this._bounds.height}px`;
      this._el.style.opacity = '0';
      this._el.style.transform = `translate3d(${startX}px, ${startY}px, 0) scale(0.28)`;
      void this._el.offsetHeight;
    }

    this._el.style.opacity = '1';
    this._animateToBounds();
    if (commit) this._commitToStore();
  }

  _toggleMaximize() {
    if (this._state === 'maximized') {
      if (this._options.onRestore) this._options.onRestore(this._instanceId);
      else this.restore();
    } else {
      if (this._options.onMaximize) this._options.onMaximize(this._instanceId);
      else this.maximize();
    }
  }

  /* ================================================================ */
  /*  Bounds & Rendering                                               */
  /* ================================================================ */

  _applyBounds() {
    const { x, y, width, height } = this._bounds;
    this._el.style.width = `${width}px`;
    this._el.style.height = `${height}px`;
    this._el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  _animateToBounds() {
    if (settingsManager.get('reducedMotion')) {
      this._applyBounds();
      return;
    }
    this._el.classList.add('animating');
    this._applyBounds();

    const cleanup = (e) => {
      if (e && e.target !== this._el) return;
      this._el?.removeEventListener('transitionend', cleanup);
      this._el?.classList.remove('animating');
    };
    this._el.addEventListener('transitionend', cleanup);

    window.clearTimeout(this._animTimer);
    this._animTimer = window.setTimeout(() => {
      this._el?.removeEventListener('transitionend', cleanup);
      this._el?.classList.remove('animating');
    }, 260);
  }

  /* ================================================================ */
  /*  Store Integration                                                */
  /* ================================================================ */

  _trySubscribeStore() {
    try {
      import('../../core/Store.js').then((mod) => {
        const Store = mod.default || mod;
        if (Store && typeof Store.subscribe === 'function') {
          this._unsubStore = Store.subscribe(
            (state) => state.windows?.[this._instanceId],
            (windowState) => {
              if (!windowState || !this._el) return;
              if (windowState.zIndex != null) {
                this._el.style.zIndex = windowState.zIndex;
              }
              if (windowState.focused != null) {
                this._el.classList.toggle('focused', windowState.focused);
              }
            }
          );
        }
      }).catch(() => {});
    } catch {}
  }

  _commitToStore() {
    try {
      import('../../core/WindowManager.js').then((mod) => {
        const WindowManager = mod.default || mod;
        if (WindowManager && typeof WindowManager.updateWindow === 'function') {
          WindowManager.updateWindow(this._instanceId, {
            bounds: { ...this._bounds },
            state: this._state,
            snapZone: this._snapZone
          });
        }
      }).catch(() => {});
    } catch {}
  }

  /* ================================================================ */
  /*  Public API                                                       */
  /* ================================================================ */

  get element() { return this._el; }
  get contentElement() { return this._contentEl; }
  get instanceId() { return this._instanceId; }
  get appId() { return this._appId; }
  get bounds() { return { ...this._bounds }; }
  get state() { return this._state; }

  updateTitle(title) {
    if (this._titleTextEl) {
      this._titleTextEl.textContent = title || '';
    }
    this._el?.setAttribute('aria-label', title || 'Window');
  }

  updateSubtitle(subtitle) {
    const clean = String(subtitle || '').trim();
    if (this._subtitleEl) {
      this._subtitleEl.textContent = clean;
    }
    this._titleEl?.classList.toggle('has-subtitle', Boolean(clean));
  }

  updateBounds(bounds, animate = false) {
    if (bounds.x != null) this._bounds.x = bounds.x;
    if (bounds.y != null) this._bounds.y = bounds.y;
    if (bounds.width != null) this._bounds.width = bounds.width;
    if (bounds.height != null) this._bounds.height = bounds.height;

    if (animate) {
      this._animateToBounds();
    } else {
      this._applyBounds();
    }
  }

  updateState(state) {
    if (state === this._state) return;
    switch (state) {
      case 'maximized':
        this.maximize({ commit: false });
        break;
      case 'minimized':
        this.minimize({ commit: false });
        break;
      case 'normal':
        this.restore({ commit: false });
        break;
      case 'snapped':
        this._state = 'snapped';
        this._el.classList.remove('state-maximized');
        this._el.classList.add('state-snapped');
        document.body.classList.remove('os-window-maximized');
        break;
    }
  }

  setFocused(focused) {
    this._el?.classList.toggle('focused', Boolean(focused));
  }

  setZIndex(z) {
    if (this._el) this._el.style.zIndex = z;
  }

  destroy() {
    window.clearTimeout(this._snapHoverTimer);
    window.clearTimeout(this._animTimer);
    if (this._drag.rafId) cancelAnimationFrame(this._drag.rafId);
    if (this._resize.rafId) cancelAnimationFrame(this._resize.rafId);

    snapLayoutPicker.hide(false);

    this._el.removeEventListener('pointerdown', this._handlers.onPointerDownWindow);
    this._btnClose.removeEventListener('click', this._handlers.onClose);
    this._btnMinimize.removeEventListener('click', this._handlers.onMinimize);
    this._btnMaximize.removeEventListener('click', this._handlers.onMaxToggle);
    this._btnMaximize.removeEventListener('pointerenter', this._handlers.onMaxEnter);
    this._btnMaximize.removeEventListener('pointerleave', this._handlers.onMaxLeave);
    this._titlebar.removeEventListener('dblclick', this._handlers.onDblClick);
    this._dragRegion.removeEventListener('pointerdown', this._handlers.onDragStart);

    document.body.classList.remove('is-dragging-window');
    if (this._state === 'maximized') {
      document.body.classList.remove('os-window-maximized');
    }

    this._iframeCoverObserver?.disconnect();
    this._iframeCoverResizeObserver?.disconnect();
    document.removeEventListener('fullscreenchange', this._handlers.onFullscreenCoverChange);
    document.removeEventListener('webkitfullscreenchange', this._handlers.onFullscreenCoverChange);
    window.removeEventListener('resize', this._handlers.onFullscreenCoverChange);
    this._iframeCoverSettingsUnsubscribe?.();
    for (const cover of this._iframeCovers.values()) cover.remove();
    this._iframeCovers.clear();

    if (this._unsubStore) {
      this._unsubStore();
      this._unsubStore = null;
    }

    this._el.remove();
    this._el = null;
    this._contentEl = null;
    this._titleEl = null;
    this._titleTextEl = null;
    this._subtitleEl = null;
    this._btnClose = null;
    this._btnMinimize = null;
    this._btnMaximize = null;
    this._titlebar = null;
    this._dragRegion = null;
  }
}

export function attachAnimationsAndState(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(TargetClass.prototype, key, Object.getOwnPropertyDescriptor(_Mixin.prototype, key));
  }
}
