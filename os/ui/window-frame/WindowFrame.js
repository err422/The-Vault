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
import './WindowFrame.css';

const STYLE_ID = 'vault-window-frame-styles';
const SNAP_EDGE_PX = 14;
const MAGNET_THRESHOLD_PX = 10;
const TITLEBAR_HEIGHT = 38;
const RESIZE_HANDLES = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];

// Replace this placeholder with the approved Vault support-page URL when ready.
const SUPPORT_PAGE_URL = 'https://asiafilm.org/4/ef24d6c489753d45db16a7d6b10ab991';

import { CONTROL_SVGS, getSharedSnapOverlay, detectSnapZone, getDockTargetPoint } from './helpers.js';
import { attachDragAndResize } from './dragAndResize.js';
import { attachAnimationsAndState } from './animationsAndState.js';

export { getSharedSnapOverlay };

export default class WindowFrame {
  _instanceId;
  _appId;
  _el;
  _contentEl;
  _titleEl;
  _titleTextEl;
  _subtitleEl;

  _bounds = { x: 100, y: 100, width: 800, height: 500 };
  _restoreBounds = null;
  _state = 'normal';
  _snapZone = null;
  _minSize = { width: 320, height: 200 };
  _options;

  _drag = {
    active: false,
    offsetX: 0,
    offsetY: 0,
    rafId: 0,
    pendingUnmax: false,
    startX: 0,
    startY: 0
  };
  _resize = { active: false, handle: '', startBounds: null, startX: 0, startY: 0, rafId: 0 };

  _snapHoverTimer = 0;
  _animTimer = 0;
  _handlers = {};
  _unsubStore = null;

  _iframeCovers = new Map();
  _iframeCoverObserver = null;
  _iframeCoverResizeObserver = null;
  _iframeCoverSettingsUnsubscribe = null;
  _syncFullscreenIframeCovers = null;

  constructor(instanceId, options = {}) {

    this._instanceId = instanceId;
    this._appId = options.appId || '';
    this._options = options;

    if (options.x != null) this._bounds.x = options.x;
    if (options.y != null) this._bounds.y = options.y;
    if (options.width != null) this._bounds.width = options.width;
    if (options.height != null) this._bounds.height = options.height;
    if (options.minWidth != null) this._minSize.width = options.minWidth;
    if (options.minHeight != null) this._minSize.height = options.minHeight;

    this._buildDOM();
    this._attachListeners();
    this._applyBounds();
    this._playOpenAnimation();
    this._setupFullscreenIframeCovers();
    this._trySubscribeStore();
  }

  /* ================================================================ */
  /*  DOM Construction                                                 */
  /* ================================================================ */

  _buildDOM() {
    const el = document.createElement('div');
    el.className = 'vault-window focused';
    el.dataset.instanceId = this._instanceId;
    if (this._appId) el.dataset.appId = this._appId;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', this._options.title || 'Window');

    /* -- Titlebar -- */
    const titlebar = document.createElement('div');
    titlebar.className = 'window-titlebar';

    const dragRegion = document.createElement('div');
    dragRegion.className = 'window-drag-region';
    titlebar.appendChild(dragRegion);

    // Left-aligned refined macOS traffic lights with crisp inline SVG glyphs
    const controls = document.createElement('div');
    controls.className = 'window-controls';

    const btnClose = document.createElement('button');
    btnClose.type = 'button';
    btnClose.className = 'btn-close';
    btnClose.setAttribute('aria-label', 'Close');
    btnClose.title = 'Close';
    btnClose.tabIndex = -1;
    btnClose.innerHTML = CONTROL_SVGS.close;

    const btnMinimize = document.createElement('button');
    btnMinimize.type = 'button';
    btnMinimize.className = 'btn-minimize';
    btnMinimize.setAttribute('aria-label', 'Minimize');
    btnMinimize.title = 'Minimize';
    btnMinimize.tabIndex = -1;
    btnMinimize.innerHTML = CONTROL_SVGS.minimize;

    const btnMaximize = document.createElement('button');
    btnMaximize.type = 'button';
    btnMaximize.className = 'btn-maximize';
    btnMaximize.setAttribute('aria-label', 'Maximize or Snap');
    btnMaximize.title = 'Click for Fullscreen · Hover for Snap Layouts';
    btnMaximize.tabIndex = -1;
    btnMaximize.innerHTML = CONTROL_SVGS.maximize;

    controls.append(btnClose, btnMinimize, btnMaximize);

    // Centered title + optional subtitle
    const titleWrap = document.createElement('div');
    titleWrap.className = 'window-title';

    if (this._options.icon) {
      if (this._options.icon.startsWith('http') || this._options.icon.startsWith('/') || this._options.icon.startsWith('.')) {
        const img = document.createElement('img');
        img.className = 'window-title-icon';
        img.src = this._options.icon;
        img.alt = '';
        img.draggable = false;
        titleWrap.appendChild(img);
      } else {
        const iconSpan = document.createElement('span');
        iconSpan.className = 'window-title-icon';
        renderIconInto(iconSpan, this._options.icon, { size: 14, variant: 'glyph' });
        titleWrap.appendChild(iconSpan);
      }
    }

    const titleTextEl = document.createElement('span');
    titleTextEl.className = 'window-title-text';
    titleTextEl.textContent = this._options.title || '';

    const sepEl = document.createElement('span');
    sepEl.className = 'window-title-sep';
    sepEl.setAttribute('aria-hidden', 'true');
    sepEl.textContent = '\u00B7';

    const subtitleEl = document.createElement('span');
    subtitleEl.className = 'window-title-sub';
    if (this._options.subtitle) {
      subtitleEl.textContent = this._options.subtitle;
      titleWrap.classList.add('has-subtitle');
    }

    titleWrap.append(titleTextEl, sepEl, subtitleEl);
    this._titleEl = titleWrap;
    this._titleTextEl = titleTextEl;
    this._subtitleEl = subtitleEl;

    const spacer = document.createElement('div');
    spacer.className = 'window-titlebar-spacer';
    spacer.setAttribute('aria-hidden', 'true');

    titlebar.append(controls, titleWrap, spacer);

    /* -- Content -- */
    const content = document.createElement('div');
    content.className = 'window-content';
    content.dataset.windowContent = this._instanceId;
    this._contentEl = content;

    /* -- 8-Way Resize Handles -- */
    const handles = [];
    if (this._options.resizable !== false) {
      for (const dir of RESIZE_HANDLES) {
        const h = document.createElement('div');
        h.className = `vault-resize-handle handle-${dir}`;
        h.dataset.handle = dir;
        handles.push(h);
      }
    }

    /* -- iPadOS Centered Multitasking Pill Bar (shown only in tablet mode) -- */
    const ipadBar = document.createElement('div');
    ipadBar.className = 'vault-ipad-pill-bar';
    const ipadPillBtn = document.createElement('button');
    ipadPillBtn.type = 'button';
    ipadPillBtn.className = 'vault-ipad-pill-btn';
    ipadPillBtn.setAttribute('aria-label', 'Multitasking Options');
    ipadPillBtn.title = 'Full Screen, Split View, Slide Over';
    ipadPillBtn.innerHTML = '<span></span><span></span><span></span>';
    ipadPillBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      soundEngine.playClick();
      store.emit('ipad:multitaskMenu', {
        instanceId: this._instanceId,
        anchorEl: ipadPillBtn
      });
    });
    ipadBar.appendChild(ipadPillBtn);

    el.append(ipadBar, titlebar, content, ...handles);
    this._el = el;

    this._btnClose = btnClose;
    this._btnMinimize = btnMinimize;
    this._btnMaximize = btnMaximize;
    this._titlebar = titlebar;
    this._dragRegion = dragRegion;
    this._ipadBar = ipadBar;
  }

  _playOpenAnimation() {
    if (settingsManager.get('reducedMotion')) return;
    const { x, y } = this._bounds;
    this._el.style.opacity = '0';
    this._el.style.transform = `translate3d(${x}px, ${y + 10}px, 0) scale(0.955)`;
    requestAnimationFrame(() => {
      if (!this._el || this._state === 'minimized') return;
      this._el.classList.add('animating');
      this._el.style.opacity = '1';
      this._el.style.transform = `translate3d(${this._bounds.x}px, ${this._bounds.y}px, 0) scale(1)`;
      window.clearTimeout(this._animTimer);
      this._animTimer = window.setTimeout(() => {
        if (!this._el) return;
        this._el.classList.remove('animating');
        this._el.style.transform = `translate3d(${this._bounds.x}px, ${this._bounds.y}px, 0)`;
      }, 240);
    });
  }

  /* ================================================================ */
  /*  Event Listeners                                                  */
  /* ================================================================ */

  _attachListeners() {
    this._handlers.onPointerDownWindow = () => {
      if (this._options.onFocus) this._options.onFocus(this._instanceId);
    };
    this._el.addEventListener('pointerdown', this._handlers.onPointerDownWindow);

    // Close
    this._handlers.onClose = (e) => {
      e.stopPropagation();
      snapLayoutPicker.hide(true);
      if (window.VaultAds?.canShowAds?.() === true && SUPPORT_PAGE_URL.startsWith('https://') && !SUPPORT_PAGE_URL.includes('REPLACE_WITH_SUPPORT_LINK')) {
        window.open(SUPPORT_PAGE_URL, '_blank', 'noopener,noreferrer');
      }
      if (this._options.onClose) this._options.onClose(this._instanceId);
    };
    this._btnClose.addEventListener('click', this._handlers.onClose);

    // Minimize (delegate through onMinimize so WindowManager + WindowFrame stay synced)
    this._handlers.onMinimize = (e) => {
      e.stopPropagation();
      snapLayoutPicker.hide(true);
      if (this._options.onMinimize) {
        this._options.onMinimize(this._instanceId);
      } else {
        this.minimize();
      }
    };
    this._btnMinimize.addEventListener('click', this._handlers.onMinimize);

    // Maximize toggle + Hover Snap Layout Picker on green dot
    this._handlers.onMaxToggle = (e) => {
      e.stopPropagation();
      window.clearTimeout(this._snapHoverTimer);
      snapLayoutPicker.hide(true);
      this._toggleMaximize();
    };
    this._btnMaximize.addEventListener('click', this._handlers.onMaxToggle);

    this._handlers.onMaxEnter = () => {
      if (settingsManager.get('windowSnapping') === false) return;
      snapLayoutPicker.cancelHide();
      window.clearTimeout(this._snapHoverTimer);
      this._snapHoverTimer = window.setTimeout(() => {
        if (!this._el || this._drag.active || this._state === 'minimized') return;
        const overlay = getSharedSnapOverlay();
        snapLayoutPicker.show(this._btnMaximize, {
          onPreview: (zone) => {
            if (zone) overlay.show(zone);
            else overlay.hide();
          },
          onSelect: (zone) => {
            overlay.hide();
            if (this._options.onSnap) {
              this._options.onSnap(this._instanceId, zone);
            } else {
              this.snapToZone(zone);
            }
          }
        });
      }, 250);
    };
    this._handlers.onMaxLeave = () => {
      window.clearTimeout(this._snapHoverTimer);
      snapLayoutPicker.scheduleHide(220);
    };
    this._btnMaximize.addEventListener('pointerenter', this._handlers.onMaxEnter);
    this._btnMaximize.addEventListener('pointerleave', this._handlers.onMaxLeave);

    // Double-click titlebar -> toggle fullscreen maximize
    this._handlers.onDblClick = (e) => {
      if (e.target.closest('.window-controls')) return;
      snapLayoutPicker.hide(true);
      this._toggleMaximize();
    };
    this._titlebar.addEventListener('dblclick', this._handlers.onDblClick);

    // Right-click titlebar -> Move to Desktop / Fullscreen Space / Snap menu
    this._handlers.onTitlebarContextMenu = (e) => {
      if (typeof this._options.onTitlebarContextMenu === 'function') {
        e.preventDefault();
        e.stopPropagation();
        this._options.onTitlebarContextMenu(this._instanceId, e.clientX, e.clientY);
      }
    };
    this._titlebar.addEventListener('contextmenu', this._handlers.onTitlebarContextMenu);

    // Drag on titlebar
    this._handlers.onDragStart = (e) => this._onDragStart(e);
    this._handlers.onDragMove = (e) => this._onDragMove(e);
    this._handlers.onDragEnd = (e) => this._onDragEnd(e);
    this._dragRegion.addEventListener('pointerdown', this._handlers.onDragStart);

    // 8-Way Resize handles
    if (this._options.resizable !== false) {
      this._handlers.onResizeStart = (e) => this._onResizeStart(e);
      this._handlers.onResizeMove = (e) => this._onResizeMove(e);
      this._handlers.onResizeEnd = (e) => this._onResizeEnd(e);
      this._el.querySelectorAll('.vault-resize-handle').forEach((h) => {
        h.addEventListener('pointerdown', this._handlers.onResizeStart);
      });
    }
  }

  /**
   * Cover embedded iframes while click-to-fullscreen is enabled and document is not fullscreen.
   */
  _setupFullscreenIframeCovers() {
    const isFullscreen = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    const syncCovers = () => {
      const shouldCover = Boolean(settingsManager.get('autoFullscreenOnClick')) && !isFullscreen();
      const frames = [...this._contentEl.querySelectorAll('iframe')];

      for (const [frame, cover] of this._iframeCovers) {
        if (!frame.isConnected || !this._contentEl.contains(frame) || !shouldCover) {
          cover.remove();
          this._iframeCovers.delete(frame);
          try { this._iframeCoverResizeObserver?.unobserve(frame); } catch {}
        }
      }
      if (!shouldCover) return;

      const contentRect = this._contentEl.getBoundingClientRect();
      for (const frame of frames) {
        if (this._iframeCovers.has(frame)) continue;
        const cover = document.createElement('button');
        cover.type = 'button';
        cover.className = 'vault-iframe-fullscreen-cover';
        cover.setAttribute('aria-label', 'Click to enter fullscreen');
        cover.title = 'Click to enter fullscreen';
        cover.style.cssText = 'position:absolute;z-index:9999;padding:0;margin:0;border:0;background:transparent;cursor:pointer;touch-action:manipulation;';
        cover.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          cover.remove();
          this._iframeCovers.delete(frame);
          try { this._iframeCoverResizeObserver?.unobserve(frame); } catch {}

          if (isFullscreen()) return;
          const root = document.documentElement;
          const request = root.requestFullscreen || root.webkitRequestFullscreen;
          if (request) {
            try {
              const result = request.call(root);
              if (result && typeof result.catch === 'function') {
                result.catch(() => {});
              }
            } catch {}
          }
        });
        this._contentEl.appendChild(cover);
        this._iframeCovers.set(frame, cover);
        try { this._iframeCoverResizeObserver?.observe(frame); } catch {}
      }

      for (const [frame, cover] of this._iframeCovers) {
        const frameRect = frame.getBoundingClientRect();
        cover.style.left = `${frameRect.left - contentRect.left + this._contentEl.scrollLeft}px`;
        cover.style.top = `${frameRect.top - contentRect.top + this._contentEl.scrollTop}px`;
        cover.style.width = `${Math.max(0, frameRect.width)}px`;
        cover.style.height = `${Math.max(0, frameRect.height)}px`;
      }
    };

    this._syncFullscreenIframeCovers = syncCovers;
    this._iframeCoverObserver = new MutationObserver(syncCovers);
    this._iframeCoverObserver.observe(this._contentEl, { childList: true, subtree: true });
    if (window.ResizeObserver) {
      this._iframeCoverResizeObserver = new ResizeObserver(syncCovers);
      this._iframeCoverResizeObserver.observe(this._contentEl);
    }
    this._handlers.onFullscreenCoverChange = syncCovers;
    document.addEventListener('fullscreenchange', syncCovers);
    document.addEventListener('webkitfullscreenchange', syncCovers);
    window.addEventListener('resize', syncCovers);

    import('../../core/Store.js').then(({ default: store }) => {
      this._iframeCoverSettingsUnsubscribe = store.on('settings:changed', syncCovers);
    }).catch(() => {});
    syncCovers();
  }

  /* ================================================================ */
  /*  Drag System (Lift Shadow + Drag-Down Unmax + Magnetic Edges)     */
  /* ================================================================ */

}

attachDragAndResize(WindowFrame);
attachAnimationsAndState(WindowFrame);
