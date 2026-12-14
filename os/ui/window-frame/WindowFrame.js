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

const WF_CLS = {
  root: "vault-window focused group/win absolute top-0 left-0 flex flex-col rounded-[var(--vault-radius-window,10px)] overflow-hidden bg-[var(--vault-window-bg,rgba(15,16,22,0.90))] [backdrop-filter:var(--vault-glass-blur,blur(18px)_saturate(140%))] border border-solid border-[var(--vault-window-border,rgba(255,255,255,0.085))] shadow-[var(--vault-shadow-window,0_12px_32px_rgba(0,0,0,0.48))] [contain:layout_style] transition-[border-color,box-shadow,background-color] duration-160 ease-[cubic-bezier(0.16,1,0.3,1)] after:content-[''] after:absolute after:inset-0 after:rounded-[inherit] after:pointer-events-none after:z-[4] after:shadow-[inset_0_1px_0_var(--vault-window-bevel,rgba(255,255,255,0.075)),inset_0_0_0_0.5px_rgba(255,255,255,0.04)] after:transition-[box-shadow] after:duration-160 after:ease-[cubic-bezier(0.16,1,0.3,1)] [&.focused]:border-[var(--vault-window-border-focused,rgba(255,255,255,0.17))] [&.focused]:shadow-[var(--vault-shadow-focused,0_26px_68px_rgba(0,0,0,0.72))] [&.focused]:after:shadow-[inset_0_1px_0_var(--vault-window-bevel-focused,rgba(255,255,255,0.16)),inset_0_0_0_0.5px_rgba(255,255,255,0.07)] [&:not(.focused)]:bg-[var(--vault-window-bg-unfocused,rgba(14,15,21,0.96))] [&:not(.focused)]:[backdrop-filter:none] [&:not(.focused)]:border-white/[0.06] in-data-[theme=light]:[&:not(.focused)]:bg-[var(--vault-window-bg-unfocused,rgba(244,245,250,0.97))] in-data-[theme=light]:[&:not(.focused)]:border-[rgba(15,23,42,0.09)] [&.is-incognito-window]:!bg-[rgba(15,17,23,0.97)] [&.is-incognito-window]:!border-[rgba(165,180,252,0.20)] [&.is-incognito-window.focused]:!border-[rgba(165,180,252,0.34)] [&.is-incognito-window.focused]:!shadow-[0_28px_72px_rgba(0,0,0,0.78)] [&.is-dragging]:will-change-transform [&.is-dragging]:shadow-[var(--vault-shadow-dragging,0_38px_92px_rgba(0,0,0,0.78))] [&.is-dragging]:border-[var(--vault-window-border-focused,rgba(255,255,255,0.22))] [&.is-dragging]:transition-[box-shadow] [&.is-dragging]:duration-140 [&.animating]:[will-change:transform,opacity] [&.animating]:[transition:transform_210ms_cubic-bezier(0.22,1.10,0.36,1),width_200ms_cubic-bezier(0.16,1,0.3,1),height_200ms_cubic-bezier(0.16,1,0.3,1),opacity_170ms_cubic-bezier(0.16,1,0.3,1),border-radius_180ms_cubic-bezier(0.16,1,0.3,1)] [&.animating-minimize]:[will-change:transform,opacity] [&.animating-minimize]:[transition:transform_210ms_cubic-bezier(0.32,0.04,0.24,1),opacity_175ms_cubic-bezier(0.4,0,0.2,1)] [&.state-maximized]:rounded-none [&.state-maximized]:border-0 [&.state-maximized]:shadow-none [&.state-maximized]:[backdrop-filter:none] [&.state-maximized]:bg-[var(--vault-window-content-bg,#0c0d13)] in-data-[theme=light]:[&.state-maximized]:bg-[var(--vault-window-content-bg,#f6f7fb)] [&.state-maximized]:after:hidden [&.state-snapped]:rounded-[8px] [&.state-minimized]:pointer-events-none [&.mc-overview-tile]:!pointer-events-none [&.mc-overview-tile]:!filter-none [&.mc-overview-tile]:!shadow-[0_22px_54px_rgba(0,0,0,0.58)] [&.mc-overview-tile]:![transition:transform_230ms_cubic-bezier(0.16,1,0.3,1),opacity_180ms_cubic-bezier(0.16,1,0.3,1),border-radius_180ms_ease] [&.vault-win-offspace]:!invisible [&.vault-win-offspace]:!opacity-0 [&.vault-win-offspace]:!pointer-events-none",
  titlebar: 'window-titlebar h-[var(--vault-titlebar-height,38px)] min-h-[var(--vault-titlebar-height,38px)] flex items-center px-[13px] box-border [background:linear-gradient(180deg,rgba(255,255,255,0.032)_0%,rgba(255,255,255,0.008)_100%),var(--vault-titlebar-bg,rgba(22,23,31,0.94))] in-data-[theme=light]:[background:linear-gradient(180deg,rgba(255,255,255,0.65)_0%,rgba(255,255,255,0.15)_100%),var(--vault-titlebar-bg,rgba(244,244,249,0.96))] group-[:not(.focused)]/win:[background:var(--vault-titlebar-bg-blur,rgba(16,17,23,0.88))] border-b border-solid border-[var(--vault-border-muted,rgba(255,255,255,0.06))] select-none relative z-[2] transition-[background] duration-160 ease-[cubic-bezier(0.16,1,0.3,1)]',
  dragRegion: 'window-drag-region absolute inset-0 z-0 cursor-default',
  controls: 'window-controls group/ctrl flex items-center gap-[8px] w-[68px] shrink-0 relative z-[2]',
  ctrlBase: 'w-[12px] h-[12px] rounded-full border-[0.5px] border-solid border-[rgba(0,0,0,0.32)] p-0 cursor-pointer relative flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] [transition:transform_130ms_cubic-bezier(0.22,1.12,0.36,1),filter_130ms_ease,background-color_140ms_ease,border-color_140ms_ease,opacity_140ms_ease] hover:brightness-107 active:scale-[0.88] active:brightness-90 [&_svg]:opacity-0 [&_svg]:scale-[0.76] [&_svg]:pointer-events-none [&_svg]:[transition:opacity_120ms_cubic-bezier(0.16,1,0.3,1),transform_130ms_cubic-bezier(0.22,1.12,0.36,1)] group-hover/ctrl:[&_svg]:opacity-92 group-hover/ctrl:[&_svg]:scale-100 group-focus-within/ctrl:[&_svg]:opacity-92 group-focus-within/ctrl:[&_svg]:scale-100 group-[:not(.focused)]/win:bg-white/[0.14] group-[:not(.focused)]/win:border-white/[0.08] group-[:not(.focused)]/win:shadow-none group-[:not(.focused)]/win:text-white/[0.72] in-data-[theme=light]:group-[:not(.focused)]/win:bg-[rgba(15,18,34,0.14)] in-data-[theme=light]:group-[:not(.focused)]/win:border-[rgba(15,18,34,0.08)] in-data-[theme=light]:group-[:not(.focused)]/win:text-[rgba(15,18,34,0.65)] in-data-[window-controls=mono]:bg-white/[0.17] in-data-[window-controls=mono]:border-white/[0.12] in-data-[window-controls=mono]:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] in-data-[window-controls=mono]:text-[#0d0e14] in-data-[window-controls=mono]:group-[:not(.focused)]/win:bg-white/[0.09] in-data-[window-controls=mono]:group-[:not(.focused)]/win:border-white/[0.06] in-data-[window-controls=mono]:group-[:not(.focused)]/win:text-white/[0.72] in-data-[window-controls=mono]:group-hover/ctrl:bg-white/30 in-data-[window-controls=mono]:group-hover/ctrl:border-white/[0.24] in-data-[window-controls=mono]:group-hover/ctrl:text-[#0b0c11] in-[[data-theme=light][data-window-controls=mono]]:bg-[rgba(15,18,34,0.16)] in-[[data-theme=light][data-window-controls=mono]]:border-[rgba(15,18,34,0.12)] in-[[data-theme=light][data-window-controls=mono]]:shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] in-[[data-theme=light][data-window-controls=mono]]:text-white in-[[data-theme=light][data-window-controls=mono]]:group-hover/ctrl:bg-[rgba(15,18,34,0.32)] in-[[data-theme=light][data-window-controls=mono]]:group-hover/ctrl:border-[rgba(15,18,34,0.24)] in-[[data-theme=light][data-window-controls=mono]]:group-hover/ctrl:text-white',
  btnClose: 'btn-close bg-[#ff5f57] text-[#540906] group-[:not(.focused)]/win:group-hover/ctrl:bg-[#ff5f57] group-[:not(.focused)]/win:group-hover/ctrl:border-[rgba(0,0,0,0.28)] group-[:not(.focused)]/win:group-hover/ctrl:text-[#540906] in-data-[window-controls=mono]:hover:bg-[rgba(248,113,113,0.85)] in-data-[window-controls=mono]:hover:border-[rgba(248,113,113,0.65)] in-data-[window-controls=mono]:hover:text-[#2b0606] in-[[data-theme=light][data-window-controls=mono]]:hover:bg-[#ef4444] in-[[data-theme=light][data-window-controls=mono]]:hover:border-[rgba(0,0,0,0.16)] in-[[data-theme=light][data-window-controls=mono]]:hover:text-white',
  btnMinimize: 'btn-minimize bg-[#febc2e] text-[#6b4200] group-[:not(.focused)]/win:group-hover/ctrl:bg-[#febc2e] group-[:not(.focused)]/win:group-hover/ctrl:border-[rgba(0,0,0,0.28)] group-[:not(.focused)]/win:group-hover/ctrl:text-[#6b4200] in-data-[window-controls=mono]:hover:bg-white/[0.82] in-data-[window-controls=mono]:hover:border-white/90 in-data-[window-controls=mono]:hover:text-[#0d0e14]',
  btnMaximize: 'btn-maximize bg-[#28c840] text-[#064a12] group-[:not(.focused)]/win:group-hover/ctrl:bg-[#28c840] group-[:not(.focused)]/win:group-hover/ctrl:border-[rgba(0,0,0,0.28)] group-[:not(.focused)]/win:group-hover/ctrl:text-[#064a12] in-data-[window-controls=mono]:hover:bg-white/[0.82] in-data-[window-controls=mono]:hover:border-white/90 in-data-[window-controls=mono]:hover:text-[#0d0e14]',
  titleWrap: 'window-title group/title flex-1 min-w-0 flex items-center justify-center gap-[6px] px-[8px] pointer-events-none relative z-[1] font-[var(--vault-font-sans,system-ui,sans-serif)]',
  titleIcon: 'window-title-icon w-[14px] h-[14px] shrink-0 inline-flex items-center justify-center opacity-90 group-[:not(.focused)]/win:opacity-52',
  titleText: 'window-title-text text-[12.5px] font-medium tracking-[-0.01em] text-[var(--vault-text-primary,#f4f4f7)] overflow-hidden text-ellipsis whitespace-nowrap transition-[color] duration-150 ease-in-out group-[:not(.focused)]/win:text-[var(--vault-text-muted,rgba(244,244,247,0.52))]',
  titleSep: 'window-title-sep text-[11.5px] text-[var(--vault-text-muted,#78788a)] opacity-65 shrink-0 hidden group-[.has-subtitle]/title:inline',
  titleSub: 'window-title-sub text-[11.5px] font-normal text-[var(--vault-text-muted,#78788a)] overflow-hidden text-ellipsis whitespace-nowrap max-w-[38%] hidden group-[.has-subtitle]/title:inline transition-[color] duration-150 ease-in-out',
  spacer: 'window-titlebar-spacer w-[68px] shrink-0',
  content: 'window-content flex-1 overflow-hidden relative bg-[var(--vault-window-content-bg,#0c0d13)]',
  handleBase: 'vault-resize-handle absolute z-[5] bg-transparent group-[.state-maximized]/win:hidden',
  handleDir: {
    n: 'handle-n -top-[3px] left-[10px] right-[10px] h-[6px] cursor-n-resize',
    s: 'handle-s -bottom-[3px] left-[10px] right-[10px] h-[6px] cursor-s-resize',
    e: 'handle-e -right-[3px] top-[10px] bottom-[10px] w-[6px] cursor-e-resize',
    w: 'handle-w -left-[3px] top-[10px] bottom-[10px] w-[6px] cursor-w-resize',
    nw: 'handle-nw -top-[3px] -left-[3px] w-[12px] h-[12px] cursor-nw-resize',
    ne: 'handle-ne -top-[3px] -right-[3px] w-[12px] h-[12px] cursor-ne-resize',
    sw: 'handle-sw -bottom-[3px] -left-[3px] w-[12px] h-[12px] cursor-sw-resize',
    se: 'handle-se -bottom-[3px] -right-[3px] w-[12px] h-[12px] cursor-se-resize'
  }
};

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
    el.className = WF_CLS.root;
    el.dataset.instanceId = this._instanceId;
    if (this._appId) el.dataset.appId = this._appId;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', this._options.title || 'Window');

    /* -- Titlebar -- */
    const titlebar = document.createElement('div');
    titlebar.className = WF_CLS.titlebar;

    const dragRegion = document.createElement('div');
    dragRegion.className = WF_CLS.dragRegion;
    titlebar.appendChild(dragRegion);

    // Left-aligned refined macOS traffic lights with crisp inline SVG glyphs
    const controls = document.createElement('div');
    controls.className = WF_CLS.controls;

    const btnClose = document.createElement('button');
    btnClose.type = 'button';
    btnClose.className = `${WF_CLS.ctrlBase} ${WF_CLS.btnClose}`;
    btnClose.setAttribute('aria-label', 'Close');
    btnClose.title = 'Close';
    btnClose.tabIndex = -1;
    btnClose.innerHTML = CONTROL_SVGS.close;

    const btnMinimize = document.createElement('button');
    btnMinimize.type = 'button';
    btnMinimize.className = `${WF_CLS.ctrlBase} ${WF_CLS.btnMinimize}`;
    btnMinimize.setAttribute('aria-label', 'Minimize');
    btnMinimize.title = 'Minimize';
    btnMinimize.tabIndex = -1;
    btnMinimize.innerHTML = CONTROL_SVGS.minimize;

    const btnMaximize = document.createElement('button');
    btnMaximize.type = 'button';
    btnMaximize.className = `${WF_CLS.ctrlBase} ${WF_CLS.btnMaximize}`;
    btnMaximize.setAttribute('aria-label', 'Maximize or Snap');
    btnMaximize.title = 'Click for Fullscreen · Hover for Snap Layouts';
    btnMaximize.tabIndex = -1;
    btnMaximize.innerHTML = CONTROL_SVGS.maximize;

    controls.append(btnClose, btnMinimize, btnMaximize);

    // Centered title + optional subtitle
    const titleWrap = document.createElement('div');
    titleWrap.className = WF_CLS.titleWrap;

    if (this._options.icon) {
      if (this._options.icon.startsWith('http') || this._options.icon.startsWith('/') || this._options.icon.startsWith('.')) {
        const img = document.createElement('img');
        img.className = WF_CLS.titleIcon;
        img.src = this._options.icon;
        img.alt = '';
        img.draggable = false;
        titleWrap.appendChild(img);
      } else {
        const iconSpan = document.createElement('span');
        iconSpan.className = WF_CLS.titleIcon;
        renderIconInto(iconSpan, this._options.icon, { size: 14, variant: 'glyph' });
        titleWrap.appendChild(iconSpan);
      }
    }

    const titleTextEl = document.createElement('span');
    titleTextEl.className = WF_CLS.titleText;
    titleTextEl.textContent = this._options.title || '';

    const sepEl = document.createElement('span');
    sepEl.className = WF_CLS.titleSep;
    sepEl.setAttribute('aria-hidden', 'true');
    sepEl.textContent = '\u00B7';

    const subtitleEl = document.createElement('span');
    subtitleEl.className = WF_CLS.titleSub;
    if (this._options.subtitle) {
      subtitleEl.textContent = this._options.subtitle;
      titleWrap.classList.add('has-subtitle');
    }

    titleWrap.append(titleTextEl, sepEl, subtitleEl);
    this._titleEl = titleWrap;
    this._titleTextEl = titleTextEl;
    this._subtitleEl = subtitleEl;

    const spacer = document.createElement('div');
    spacer.className = WF_CLS.spacer;
    spacer.setAttribute('aria-hidden', 'true');

    titlebar.append(controls, titleWrap, spacer);

    /* -- Content -- */
    const content = document.createElement('div');
    content.className = WF_CLS.content;
    content.dataset.windowContent = this._instanceId;
    this._contentEl = content;

    /* -- 8-Way Resize Handles -- */
    const handles = [];
    if (this._options.resizable !== false) {
      for (const dir of RESIZE_HANDLES) {
        const h = document.createElement('div');
        h.className = `${WF_CLS.handleBase} ${WF_CLS.handleDir[dir]}`;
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
      if (!window.__vaultPerf && window.VaultAds?.canShowAds?.() === true && SUPPORT_PAGE_URL.startsWith('https://') && !SUPPORT_PAGE_URL.includes('REPLACE_WITH_SUPPORT_LINK')) {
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
    const syncCoversNow = () => {
      this._iframeCoverRaf = 0;
      if (!this._contentEl) return;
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

    // Coalesce: the MutationObserver fires on every DOM change inside the app,
    // so batch all triggers into at most one layout read per frame.
    const syncCovers = () => {
      if (this._iframeCoverRaf) return;
      this._iframeCoverRaf = requestAnimationFrame(syncCoversNow);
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

    this._iframeCoverSettingsUnsubscribe = store.on('settings:changed', syncCovers);
    syncCovers();
  }

  /* ================================================================ */
  /*  Drag System (Lift Shadow + Drag-Down Unmax + Magnetic Edges)     */
  /* ================================================================ */

}

attachDragAndResize(WindowFrame);
attachAnimationsAndState(WindowFrame);
