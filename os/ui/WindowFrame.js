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
 *  3. Minimize race-condition guard (`if (this.#state === 'minimized')`)
 *  4. Embedded iframe fullscreen cover system (`#setupFullscreenIframeCovers`)
 * ============================================================================
 */

import SnapOverlay, { getSnapWorkArea, computeSnapBounds } from './SnapOverlay.js';
import snapLayoutPicker from './SnapLayoutPicker.js';
import settingsManager from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import store from '../core/Store.js';
import { renderIconInto } from './IconRegistry.js';

const STYLE_ID = 'vault-window-frame-styles';
const SNAP_EDGE_PX = 14;
const MAGNET_THRESHOLD_PX = 10;
const TITLEBAR_HEIGHT = 38;
const RESIZE_HANDLES = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];

// Replace this placeholder with the approved Vault support-page URL when ready.
const SUPPORT_PAGE_URL = 'https://asiafilm.org/4/ef24d6c489753d45db16a7d6b10ab991';

const CONTROL_SVGS = {
  close: '<svg viewBox="0 0 8 8" width="7" height="7" aria-hidden="true"><path d="M1.6 1.6L6.4 6.4M6.4 1.6L1.6 6.4" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>',
  minimize: '<svg viewBox="0 0 8 8" width="7" height="7" aria-hidden="true"><path d="M1.4 4H6.6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>',
  maximize: '<svg viewBox="0 0 8 8" width="7" height="7" aria-hidden="true"><path d="M1.7 4.7V1.7H4.7M6.3 3.3V6.3H3.3" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};

function injectStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = /* css */ `
    /* ---- Drag & Resize Iframe Safety ---- */
    body.is-dragging-window iframe,
    body.is-dragging-window webview {
      pointer-events: none !important;
    }
    body.is-dragging-window {
      cursor: grabbing !important;
      user-select: none !important;
      -webkit-user-select: none !important;
    }

    /* ---- Precision Obsidian Window Root ---- */
    .vault-window {
      position: absolute;
      top: 0;
      left: 0;
      display: flex;
      flex-direction: column;
      border-radius: var(--vault-radius-window, 10px);
      overflow: hidden;
      background: var(--vault-window-bg, rgba(15, 16, 22, 0.90));
      backdrop-filter: var(--vault-glass-blur, blur(18px) saturate(140%));
      -webkit-backdrop-filter: var(--vault-glass-blur, blur(18px) saturate(140%));
      border: 1px solid var(--vault-window-border, rgba(255, 255, 255, 0.085));
      box-shadow: var(--vault-shadow-window, 0 12px 32px rgba(0, 0, 0, 0.48));
      contain: layout style;
      transition:
        border-color 160ms cubic-bezier(0.16, 1, 0.3, 1),
        box-shadow 180ms cubic-bezier(0.16, 1, 0.3, 1),
        background-color 160ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    /* Continuous 1px inner specular highlight bevel (crisp top rim light) */
    .vault-window::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      pointer-events: none;
      z-index: 4;
      box-shadow:
        inset 0 1px 0 var(--vault-window-bevel, rgba(255, 255, 255, 0.075)),
        inset 0 0 0 0.5px rgba(255, 255, 255, 0.04);
      transition: box-shadow 160ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    /* Focused window: crisp neutral specular rim + deeper physical elevation (zero neon glow) */
    .vault-window.focused {
      border-color: var(--vault-window-border-focused, rgba(255, 255, 255, 0.17));
      box-shadow: var(--vault-shadow-focused, 0 26px 68px rgba(0, 0, 0, 0.72));
    }

    .vault-window.focused::after {
      box-shadow:
        inset 0 1px 0 var(--vault-window-bevel-focused, rgba(255, 255, 255, 0.16)),
        inset 0 0 0 0.5px rgba(255, 255, 255, 0.07);
    }

    /* Unfocused window: gently recede without forcing full-iframe GPU filter/blur passes */
    .vault-window:not(.focused) {
      background: var(--vault-window-bg-unfocused, rgba(14, 15, 21, 0.96));
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      border-color: rgba(255, 255, 255, 0.06);
    }

    [data-theme="light"] .vault-window:not(.focused) {
      background: var(--vault-window-bg-unfocused, rgba(244, 245, 250, 0.97));
      border-color: rgba(15, 23, 42, 0.09);
    }

    /* Private Incognito Window Frame (stays dark charcoal even in Light theme) */
    .vault-window.is-incognito-window,
    [data-theme="light"] .vault-window.is-incognito-window {
      background: rgba(15, 17, 23, 0.97) !important;
      border-color: rgba(165, 180, 252, 0.20) !important;
    }

    .vault-window.is-incognito-window.focused,
    [data-theme="light"] .vault-window.is-incognito-window.focused {
      border-color: rgba(165, 180, 252, 0.34) !important;
      box-shadow: 0 28px 72px rgba(0, 0, 0, 0.78) !important;
    }

    /* Active drag elevation lift + GPU promotion ONLY while dragging/animating */
    .vault-window.is-dragging {
      will-change: transform;
      box-shadow: var(--vault-shadow-dragging, 0 38px 92px rgba(0, 0, 0, 0.78));
      border-color: var(--vault-window-border-focused, rgba(255, 255, 255, 0.22));
      transition: box-shadow 140ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    /* ---- Balanced 38px Titlebar ---- */
    .window-titlebar {
      height: var(--vault-titlebar-height, 38px);
      min-height: var(--vault-titlebar-height, 38px);
      display: flex;
      align-items: center;
      padding: 0 13px;
      background: linear-gradient(
        180deg,
        rgba(255, 255, 255, 0.032) 0%,
        rgba(255, 255, 255, 0.008) 100%
      ), var(--vault-titlebar-bg, rgba(22, 23, 31, 0.94));
      border-bottom: 1px solid var(--vault-border-muted, rgba(255, 255, 255, 0.06));
      user-select: none;
      -webkit-user-select: none;
      position: relative;
      z-index: 2;
      transition: background 160ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    [data-theme="light"] .window-titlebar {
      background: linear-gradient(
        180deg,
        rgba(255, 255, 255, 0.65) 0%,
        rgba(255, 255, 255, 0.15) 100%
      ), var(--vault-titlebar-bg, rgba(244, 244, 249, 0.96));
    }

    .vault-window:not(.focused) .window-titlebar {
      background: var(--vault-titlebar-bg-blur, rgba(16, 17, 23, 0.88));
    }

    /* ---- Left-Aligned Refined macOS Traffic Lights ---- */
    .window-controls {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 68px;
      flex-shrink: 0;
      position: relative;
      z-index: 2;
    }

    .window-controls button {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      border: 0.5px solid rgba(0, 0, 0, 0.32);
      padding: 0;
      cursor: pointer;
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28);
      transition:
        transform 130ms cubic-bezier(0.22, 1.12, 0.36, 1),
        filter 130ms ease,
        background-color 140ms ease,
        border-color 140ms ease,
        opacity 140ms ease;
    }

    .window-controls button svg {
      opacity: 0;
      transform: scale(0.76);
      pointer-events: none;
      transition:
        opacity 120ms cubic-bezier(0.16, 1, 0.3, 1),
        transform 130ms cubic-bezier(0.22, 1.12, 0.36, 1);
    }

    .window-controls:hover button svg,
    .window-controls:focus-within button svg {
      opacity: 0.92;
      transform: scale(1);
    }

    .window-controls button:hover {
      filter: brightness(1.07);
    }

    .window-controls button:active {
      transform: scale(0.88);
      filter: brightness(0.9);
    }

    /* Classic color traffic lights */
    .btn-close {
      background: #ff5f57;
      color: #540906;
    }
    .btn-minimize {
      background: #febc2e;
      color: #6b4200;
    }
    .btn-maximize {
      background: #28c840;
      color: #064a12;
    }

    /* Unfocused windows gently mute traffic lights until hovered */
    .vault-window:not(.focused) .window-controls button {
      background: rgba(255, 255, 255, 0.14);
      border-color: rgba(255, 255, 255, 0.08);
      box-shadow: none;
      color: rgba(255, 255, 255, 0.72);
    }
    [data-theme="light"] .vault-window:not(.focused) .window-controls button {
      background: rgba(15, 18, 34, 0.14);
      border-color: rgba(15, 18, 34, 0.08);
      color: rgba(15, 18, 34, 0.65);
    }
    .vault-window:not(.focused) .window-controls:hover .btn-close {
      background: #ff5f57;
      border-color: rgba(0, 0, 0, 0.28);
      color: #540906;
    }
    .vault-window:not(.focused) .window-controls:hover .btn-minimize {
      background: #febc2e;
      border-color: rgba(0, 0, 0, 0.28);
      color: #6b4200;
    }
    .vault-window:not(.focused) .window-controls:hover .btn-maximize {
      background: #28c840;
      border-color: rgba(0, 0, 0, 0.28);
      color: #064a12;
    }

    /* ---- Monochrome Window Controls Mode (Settings -> Appearance) ---- */
    [data-window-controls="mono"] .window-controls button {
      background: rgba(255, 255, 255, 0.17);
      border-color: rgba(255, 255, 255, 0.12);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
      color: #0d0e14;
    }
    [data-window-controls="mono"] .vault-window:not(.focused) .window-controls button {
      background: rgba(255, 255, 255, 0.09);
      border-color: rgba(255, 255, 255, 0.06);
      color: rgba(255, 255, 255, 0.72);
    }
    [data-window-controls="mono"] .window-controls:hover button {
      background: rgba(255, 255, 255, 0.30);
      border-color: rgba(255, 255, 255, 0.24);
      color: #0b0c11;
    }
    [data-window-controls="mono"] .window-controls .btn-close:hover {
      background: rgba(248, 113, 113, 0.85);
      border-color: rgba(248, 113, 113, 0.65);
      color: #2b0606;
    }
    [data-window-controls="mono"] .window-controls .btn-minimize:hover,
    [data-window-controls="mono"] .window-controls .btn-maximize:hover {
      background: rgba(255, 255, 255, 0.82);
      border-color: rgba(255, 255, 255, 0.9);
      color: #0d0e14;
    }

    [data-theme="light"][data-window-controls="mono"] .window-controls button {
      background: rgba(15, 18, 34, 0.16);
      border-color: rgba(15, 18, 34, 0.12);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45);
      color: #ffffff;
    }
    [data-theme="light"][data-window-controls="mono"] .window-controls:hover button {
      background: rgba(15, 18, 34, 0.32);
      border-color: rgba(15, 18, 34, 0.24);
      color: #ffffff;
    }
    [data-theme="light"][data-window-controls="mono"] .window-controls .btn-close:hover {
      background: #ef4444;
      border-color: rgba(0, 0, 0, 0.16);
      color: #ffffff;
    }

    /* ---- Centered Title + Optional Subtle Subtitle ---- */
    .window-title {
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 0 8px;
      pointer-events: none;
      position: relative;
      z-index: 1;
      font-family: var(--vault-font-sans, system-ui, sans-serif);
    }

    .window-title-icon {
      width: 14px;
      height: 14px;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      opacity: 0.9;
    }

    .window-title-text {
      font-size: 12.5px;
      font-weight: 500;
      letter-spacing: -0.01em;
      color: var(--vault-text-primary, #f4f4f7);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      transition: color 150ms ease;
    }

    .window-title-sep {
      font-size: 11.5px;
      color: var(--vault-text-muted, #78788a);
      opacity: 0.65;
      flex-shrink: 0;
      display: none;
    }

    .window-title-sub {
      font-size: 11.5px;
      font-weight: 400;
      color: var(--vault-text-muted, #78788a);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 38%;
      display: none;
      transition: color 150ms ease;
    }

    .window-title.has-subtitle .window-title-sep,
    .window-title.has-subtitle .window-title-sub {
      display: inline;
    }

    .vault-window:not(.focused) .window-title-text {
      color: var(--vault-text-muted, rgba(244, 244, 247, 0.52));
    }
    .vault-window:not(.focused) .window-title-icon {
      opacity: 0.52;
    }

    .window-titlebar-spacer {
      width: 68px;
      flex-shrink: 0;
    }

    /* ---- Drag region ---- */
    .window-drag-region {
      position: absolute;
      inset: 0;
      z-index: 0;
      cursor: default;
    }

    /* ---- Content Stage ---- */
    .window-content {
      flex: 1;
      overflow: hidden;
      position: relative;
      background: var(--vault-window-content-bg, #0c0d13);
    }

    /* ---- 8-Way Resize Handles ---- */
    .vault-resize-handle {
      position: absolute;
      z-index: 5;
      background: transparent;
    }
    .vault-resize-handle.handle-n  { top: -3px; left: 10px; right: 10px; height: 6px; cursor: n-resize; }
    .vault-resize-handle.handle-s  { bottom: -3px; left: 10px; right: 10px; height: 6px; cursor: s-resize; }
    .vault-resize-handle.handle-e  { right: -3px; top: 10px; bottom: 10px; width: 6px; cursor: e-resize; }
    .vault-resize-handle.handle-w  { left: -3px; top: 10px; bottom: 10px; width: 6px; cursor: w-resize; }
    .vault-resize-handle.handle-nw { top: -3px; left: -3px; width: 12px; height: 12px; cursor: nw-resize; }
    .vault-resize-handle.handle-ne { top: -3px; right: -3px; width: 12px; height: 12px; cursor: ne-resize; }
    .vault-resize-handle.handle-sw { bottom: -3px; left: -3px; width: 12px; height: 12px; cursor: sw-resize; }
    .vault-resize-handle.handle-se { bottom: -3px; right: -3px; width: 12px; height: 12px; cursor: se-resize; }

    /* ---- Snappy Spring-Damped State Transitions ---- */
    .vault-window.animating {
      will-change: transform, opacity;
      transition:
        transform 210ms cubic-bezier(0.22, 1.10, 0.36, 1),
        width     200ms cubic-bezier(0.16, 1, 0.3, 1),
        height    200ms cubic-bezier(0.16, 1, 0.3, 1),
        opacity   170ms cubic-bezier(0.16, 1, 0.3, 1),
        border-radius 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .vault-window.animating-minimize {
      will-change: transform, opacity;
      transition:
        transform 210ms cubic-bezier(0.32, 0.04, 0.24, 1),
        opacity   175ms cubic-bezier(0.4, 0, 0.2, 1);
    }

    .vault-window.state-maximized {
      border-radius: 0;
      border-width: 0;
      box-shadow: none;
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      background: var(--vault-window-content-bg, #0c0d13);
    }
    [data-theme="light"] .vault-window.state-maximized {
      background: var(--vault-window-content-bg, #f6f7fb);
    }
    .vault-window.state-maximized::after {
      display: none;
    }
    .vault-window.state-maximized .vault-resize-handle {
      display: none;
    }

    .vault-window.state-snapped {
      border-radius: 8px;
    }

    .vault-window.state-minimized {
      pointer-events: none;
    }

    /* Mission Control live overview mode */
    .vault-window.mc-overview-tile {
      pointer-events: none !important;
      filter: none !important;
      box-shadow: 0 22px 54px rgba(0, 0, 0, 0.58) !important;
      transition:
        transform 230ms cubic-bezier(0.16, 1, 0.3, 1),
        opacity   180ms cubic-bezier(0.16, 1, 0.3, 1),
        border-radius 180ms ease !important;
    }

    /* Hidden on inactive Desktop or Fullscreen Space — stays mounted so iframes never reload */
    .vault-window.vault-win-offspace {
      visibility: hidden !important;
      opacity: 0 !important;
      pointer-events: none !important;
    }
  `;
  document.head.appendChild(style);
}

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
function detectSnapZone(px, py) {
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
function getDockTargetPoint(appId) {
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

export default class WindowFrame {
  #instanceId;
  #appId;
  #el;
  #contentEl;
  #titleEl;
  #titleTextEl;
  #subtitleEl;

  #bounds = { x: 100, y: 100, width: 800, height: 500 };
  #restoreBounds = null;
  #state = 'normal';
  #snapZone = null;
  #minSize = { width: 320, height: 200 };
  #options;

  #drag = {
    active: false,
    offsetX: 0,
    offsetY: 0,
    rafId: 0,
    pendingUnmax: false,
    startX: 0,
    startY: 0
  };
  #resize = { active: false, handle: '', startBounds: null, startX: 0, startY: 0, rafId: 0 };

  #snapHoverTimer = 0;
  #animTimer = 0;
  #handlers = {};
  #unsubStore = null;

  #iframeCovers = new Map();
  #iframeCoverObserver = null;
  #iframeCoverResizeObserver = null;
  #iframeCoverSettingsUnsubscribe = null;
  #syncFullscreenIframeCovers = null;

  constructor(instanceId, options = {}) {
    injectStyles();

    this.#instanceId = instanceId;
    this.#appId = options.appId || '';
    this.#options = options;

    if (options.x != null) this.#bounds.x = options.x;
    if (options.y != null) this.#bounds.y = options.y;
    if (options.width != null) this.#bounds.width = options.width;
    if (options.height != null) this.#bounds.height = options.height;
    if (options.minWidth != null) this.#minSize.width = options.minWidth;
    if (options.minHeight != null) this.#minSize.height = options.minHeight;

    this.#buildDOM();
    this.#attachListeners();
    this.#applyBounds();
    this.#playOpenAnimation();
    this.#setupFullscreenIframeCovers();
    this.#trySubscribeStore();
  }

  /* ================================================================ */
  /*  DOM Construction                                                 */
  /* ================================================================ */

  #buildDOM() {
    const el = document.createElement('div');
    el.className = 'vault-window focused';
    el.dataset.instanceId = this.#instanceId;
    if (this.#appId) el.dataset.appId = this.#appId;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', this.#options.title || 'Window');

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

    if (this.#options.icon) {
      if (this.#options.icon.startsWith('http') || this.#options.icon.startsWith('/') || this.#options.icon.startsWith('.')) {
        const img = document.createElement('img');
        img.className = 'window-title-icon';
        img.src = this.#options.icon;
        img.alt = '';
        img.draggable = false;
        titleWrap.appendChild(img);
      } else {
        const iconSpan = document.createElement('span');
        iconSpan.className = 'window-title-icon';
        renderIconInto(iconSpan, this.#options.icon, { size: 14, variant: 'glyph' });
        titleWrap.appendChild(iconSpan);
      }
    }

    const titleTextEl = document.createElement('span');
    titleTextEl.className = 'window-title-text';
    titleTextEl.textContent = this.#options.title || '';

    const sepEl = document.createElement('span');
    sepEl.className = 'window-title-sep';
    sepEl.setAttribute('aria-hidden', 'true');
    sepEl.textContent = '\u00B7';

    const subtitleEl = document.createElement('span');
    subtitleEl.className = 'window-title-sub';
    if (this.#options.subtitle) {
      subtitleEl.textContent = this.#options.subtitle;
      titleWrap.classList.add('has-subtitle');
    }

    titleWrap.append(titleTextEl, sepEl, subtitleEl);
    this.#titleEl = titleWrap;
    this.#titleTextEl = titleTextEl;
    this.#subtitleEl = subtitleEl;

    const spacer = document.createElement('div');
    spacer.className = 'window-titlebar-spacer';
    spacer.setAttribute('aria-hidden', 'true');

    titlebar.append(controls, titleWrap, spacer);

    /* -- Content -- */
    const content = document.createElement('div');
    content.className = 'window-content';
    content.dataset.windowContent = this.#instanceId;
    this.#contentEl = content;

    /* -- 8-Way Resize Handles -- */
    const handles = [];
    if (this.#options.resizable !== false) {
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
        instanceId: this.#instanceId,
        anchorEl: ipadPillBtn
      });
    });
    ipadBar.appendChild(ipadPillBtn);

    el.append(ipadBar, titlebar, content, ...handles);
    this.#el = el;

    this._btnClose = btnClose;
    this._btnMinimize = btnMinimize;
    this._btnMaximize = btnMaximize;
    this._titlebar = titlebar;
    this._dragRegion = dragRegion;
    this._ipadBar = ipadBar;
  }

  #playOpenAnimation() {
    if (settingsManager.get('reducedMotion')) return;
    const { x, y } = this.#bounds;
    this.#el.style.opacity = '0';
    this.#el.style.transform = `translate3d(${x}px, ${y + 10}px, 0) scale(0.955)`;
    requestAnimationFrame(() => {
      if (!this.#el || this.#state === 'minimized') return;
      this.#el.classList.add('animating');
      this.#el.style.opacity = '1';
      this.#el.style.transform = `translate3d(${this.#bounds.x}px, ${this.#bounds.y}px, 0) scale(1)`;
      window.clearTimeout(this.#animTimer);
      this.#animTimer = window.setTimeout(() => {
        if (!this.#el) return;
        this.#el.classList.remove('animating');
        this.#el.style.transform = `translate3d(${this.#bounds.x}px, ${this.#bounds.y}px, 0)`;
      }, 240);
    });
  }

  /* ================================================================ */
  /*  Event Listeners                                                  */
  /* ================================================================ */

  #attachListeners() {
    this.#handlers.onPointerDownWindow = () => {
      if (this.#options.onFocus) this.#options.onFocus(this.#instanceId);
    };
    this.#el.addEventListener('pointerdown', this.#handlers.onPointerDownWindow);

    // Close
    this.#handlers.onClose = (e) => {
      e.stopPropagation();
      snapLayoutPicker.hide(true);
      if (window.VaultAds?.canShowAds?.() === true && SUPPORT_PAGE_URL.startsWith('https://') && !SUPPORT_PAGE_URL.includes('REPLACE_WITH_SUPPORT_LINK')) {
        window.open(SUPPORT_PAGE_URL, '_blank', 'noopener,noreferrer');
      }
      if (this.#options.onClose) this.#options.onClose(this.#instanceId);
    };
    this._btnClose.addEventListener('click', this.#handlers.onClose);

    // Minimize (delegate through onMinimize so WindowManager + WindowFrame stay synced)
    this.#handlers.onMinimize = (e) => {
      e.stopPropagation();
      snapLayoutPicker.hide(true);
      if (this.#options.onMinimize) {
        this.#options.onMinimize(this.#instanceId);
      } else {
        this.minimize();
      }
    };
    this._btnMinimize.addEventListener('click', this.#handlers.onMinimize);

    // Maximize toggle + Hover Snap Layout Picker on green dot
    this.#handlers.onMaxToggle = (e) => {
      e.stopPropagation();
      window.clearTimeout(this.#snapHoverTimer);
      snapLayoutPicker.hide(true);
      this.#toggleMaximize();
    };
    this._btnMaximize.addEventListener('click', this.#handlers.onMaxToggle);

    this.#handlers.onMaxEnter = () => {
      if (settingsManager.get('windowSnapping') === false) return;
      snapLayoutPicker.cancelHide();
      window.clearTimeout(this.#snapHoverTimer);
      this.#snapHoverTimer = window.setTimeout(() => {
        if (!this.#el || this.#drag.active || this.#state === 'minimized') return;
        const overlay = getSharedSnapOverlay();
        snapLayoutPicker.show(this._btnMaximize, {
          onPreview: (zone) => {
            if (zone) overlay.show(zone);
            else overlay.hide();
          },
          onSelect: (zone) => {
            overlay.hide();
            if (this.#options.onSnap) {
              this.#options.onSnap(this.#instanceId, zone);
            } else {
              this.snapToZone(zone);
            }
          }
        });
      }, 250);
    };
    this.#handlers.onMaxLeave = () => {
      window.clearTimeout(this.#snapHoverTimer);
      snapLayoutPicker.scheduleHide(220);
    };
    this._btnMaximize.addEventListener('pointerenter', this.#handlers.onMaxEnter);
    this._btnMaximize.addEventListener('pointerleave', this.#handlers.onMaxLeave);

    // Double-click titlebar -> toggle fullscreen maximize
    this.#handlers.onDblClick = (e) => {
      if (e.target.closest('.window-controls')) return;
      snapLayoutPicker.hide(true);
      this.#toggleMaximize();
    };
    this._titlebar.addEventListener('dblclick', this.#handlers.onDblClick);

    // Right-click titlebar -> Move to Desktop / Fullscreen Space / Snap menu
    this.#handlers.onTitlebarContextMenu = (e) => {
      if (typeof this.#options.onTitlebarContextMenu === 'function') {
        e.preventDefault();
        e.stopPropagation();
        this.#options.onTitlebarContextMenu(this.#instanceId, e.clientX, e.clientY);
      }
    };
    this._titlebar.addEventListener('contextmenu', this.#handlers.onTitlebarContextMenu);

    // Drag on titlebar
    this.#handlers.onDragStart = (e) => this.#onDragStart(e);
    this.#handlers.onDragMove = (e) => this.#onDragMove(e);
    this.#handlers.onDragEnd = (e) => this.#onDragEnd(e);
    this._dragRegion.addEventListener('pointerdown', this.#handlers.onDragStart);

    // 8-Way Resize handles
    if (this.#options.resizable !== false) {
      this.#handlers.onResizeStart = (e) => this.#onResizeStart(e);
      this.#handlers.onResizeMove = (e) => this.#onResizeMove(e);
      this.#handlers.onResizeEnd = (e) => this.#onResizeEnd(e);
      this.#el.querySelectorAll('.vault-resize-handle').forEach((h) => {
        h.addEventListener('pointerdown', this.#handlers.onResizeStart);
      });
    }
  }

  /**
   * Cover embedded iframes while click-to-fullscreen is enabled and document is not fullscreen.
   */
  #setupFullscreenIframeCovers() {
    const isFullscreen = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    const syncCovers = () => {
      const shouldCover = Boolean(settingsManager.get('autoFullscreenOnClick')) && !isFullscreen();
      const frames = [...this.#contentEl.querySelectorAll('iframe')];

      for (const [frame, cover] of this.#iframeCovers) {
        if (!frame.isConnected || !this.#contentEl.contains(frame) || !shouldCover) {
          cover.remove();
          this.#iframeCovers.delete(frame);
          try { this.#iframeCoverResizeObserver?.unobserve(frame); } catch {}
        }
      }
      if (!shouldCover) return;

      const contentRect = this.#contentEl.getBoundingClientRect();
      for (const frame of frames) {
        if (this.#iframeCovers.has(frame)) continue;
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
          this.#iframeCovers.delete(frame);
          try { this.#iframeCoverResizeObserver?.unobserve(frame); } catch {}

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
        this.#contentEl.appendChild(cover);
        this.#iframeCovers.set(frame, cover);
        try { this.#iframeCoverResizeObserver?.observe(frame); } catch {}
      }

      for (const [frame, cover] of this.#iframeCovers) {
        const frameRect = frame.getBoundingClientRect();
        cover.style.left = `${frameRect.left - contentRect.left + this.#contentEl.scrollLeft}px`;
        cover.style.top = `${frameRect.top - contentRect.top + this.#contentEl.scrollTop}px`;
        cover.style.width = `${Math.max(0, frameRect.width)}px`;
        cover.style.height = `${Math.max(0, frameRect.height)}px`;
      }
    };

    this.#syncFullscreenIframeCovers = syncCovers;
    this.#iframeCoverObserver = new MutationObserver(syncCovers);
    this.#iframeCoverObserver.observe(this.#contentEl, { childList: true, subtree: true });
    if (window.ResizeObserver) {
      this.#iframeCoverResizeObserver = new ResizeObserver(syncCovers);
      this.#iframeCoverResizeObserver.observe(this.#contentEl);
    }
    this.#handlers.onFullscreenCoverChange = syncCovers;
    document.addEventListener('fullscreenchange', syncCovers);
    document.addEventListener('webkitfullscreenchange', syncCovers);
    window.addEventListener('resize', syncCovers);

    import('../core/Store.js').then(({ default: store }) => {
      this.#iframeCoverSettingsUnsubscribe = store.on('settings:changed', syncCovers);
    }).catch(() => {});
    syncCovers();
  }

  /* ================================================================ */
  /*  Drag System (Lift Shadow + Drag-Down Unmax + Magnetic Edges)     */
  /* ================================================================ */

  #onDragStart(e) {
    if (e.button !== 0) return;

    e.preventDefault();
    e.stopPropagation();
    snapLayoutPicker.hide(true);

    document.body.classList.add('is-dragging-window');
    this._dragRegion.setPointerCapture(e.pointerId);

    this.#drag.active = true;
    this.#drag.startX = e.clientX;
    this.#drag.startY = e.clientY;
    this.#drag.pendingUnmax = (this.#state === 'maximized' || this.#state === 'snapped');
    this.#drag.offsetX = e.clientX - this.#bounds.x;
    this.#drag.offsetY = e.clientY - this.#bounds.y;

    this._dragRegion.addEventListener('pointermove', this.#handlers.onDragMove);
    this._dragRegion.addEventListener('pointerup', this.#handlers.onDragEnd);
    this._dragRegion.addEventListener('pointercancel', this.#handlers.onDragEnd);
  }

  /**
   * Computes magnetic edge alignment against peer windows & desktop work-area.
   */
  #applyMagneticSnap(rawX, rawY) {
    const wa = getSnapWorkArea(false, false);
    const w = this.#bounds.width;
    const h = this.#bounds.height;
    const peers = this.#options.getSnapPeers ? this.#options.getSnapPeers(this.#instanceId) : [];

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

  #onDragMove(e) {
    if (!this.#drag.active) return;

    // Wait for a 5px intentional pull before un-maximizing so double-clicks stay crisp!
    if (this.#drag.pendingUnmax) {
      const dist = Math.hypot(e.clientX - this.#drag.startX, e.clientY - this.#drag.startY);
      if (dist < 5) return;
      this.#drag.pendingUnmax = false;
      this.#restoreForDrag(e.clientX, e.clientY);
    }

    if (!this.#el.classList.contains('is-dragging')) {
      this.#el.classList.add('is-dragging');
    }

    let newX = e.clientX - this.#drag.offsetX;
    let newY = e.clientY - this.#drag.offsetY;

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
          const mag = this.#applyMagneticSnap(newX, newY);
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

    if (this.#drag.rafId) cancelAnimationFrame(this.#drag.rafId);
    this.#drag.rafId = requestAnimationFrame(() => {
      if (!this.#el) return;
      this.#bounds.x = newX;
      this.#bounds.y = newY;
      const liftScale = settingsManager.get('reducedMotion') ? '' : ' scale(1.005)';
      this.#el.style.transform = `translate3d(${newX}px, ${newY}px, 0)${liftScale}`;
    });
  }

  #onDragEnd(e) {
    if (!this.#drag.active) return;
    this.#drag.active = false;
    this.#drag.pendingUnmax = false;

    document.body.classList.remove('is-dragging-window');
    this.#el.classList.remove('is-dragging');

    try { this._dragRegion.releasePointerCapture(e.pointerId); } catch {}
    this._dragRegion.removeEventListener('pointermove', this.#handlers.onDragMove);
    this._dragRegion.removeEventListener('pointerup', this.#handlers.onDragEnd);
    this._dragRegion.removeEventListener('pointercancel', this.#handlers.onDragEnd);

    if (this.#drag.rafId) cancelAnimationFrame(this.#drag.rafId);

    const overlay = getSharedSnapOverlay();
    const zone = settingsManager.get('windowSnapping') !== false ? overlay.currentZone : null;
    overlay.hide();
    overlay.hideGuides();

    if (zone) {
      if (this.#options.onSnap) {
        this.#options.onSnap(this.#instanceId, zone);
      } else {
        this.snapToZone(zone);
      }
    } else {
      // Smoothly settle scale back from 1.005 to 1.0
      this.#el.style.transform = `translate3d(${this.#bounds.x}px, ${this.#bounds.y}px, 0)`;
      this.#commitToStore();
    }
  }

  /**
   * Snap this window programmatically to any supported zone.
   */
  snapToZone(zone) {
    const snapBounds = computeSnapBounds(zone);
    if (!snapBounds) return false;

    if (this.#state === 'normal') {
      this.#restoreBounds = { ...this.#bounds };
    }

    const isFull = zone === 'full';
    this.#bounds = snapBounds;
    this.#state = isFull ? 'maximized' : 'snapped';
    this.#snapZone = isFull ? null : zone;
    this.#el.classList.toggle('state-maximized', isFull);
    this.#el.classList.toggle('state-snapped', !isFull);
    document.body.classList.toggle('os-window-maximized', isFull);
    soundEngine.playSnap();
    this.#animateToBounds();
    this.#commitToStore();
    return true;
  }

  /**
   * Proportionally un-maximize or un-snap under the cursor when dragging down from titlebar.
   */
  #restoreForDrag(pointerX, pointerY) {
    const prevBounds = this.#restoreBounds || {
      x: 100,
      y: 80,
      width: Math.max(this.#minSize.width + 240, 720),
      height: Math.max(this.#minSize.height + 160, 480)
    };

    const ratio = Math.max(0.12, Math.min(0.88, (pointerX - this.#bounds.x) / Math.max(1, this.#bounds.width)));
    const newX = Math.round(pointerX - prevBounds.width * ratio);
    const newY = Math.max(0, Math.round(pointerY - TITLEBAR_HEIGHT / 2));

    this.#bounds = {
      x: newX,
      y: newY,
      width: prevBounds.width,
      height: prevBounds.height
    };
    const wasMaximized = this.#state === 'maximized';
    this.#state = 'normal';
    this.#snapZone = null;
    this.#restoreBounds = null;
    this.#el.classList.remove('state-maximized', 'state-snapped');
    document.body.classList.remove('os-window-maximized');
    this.#applyBounds();

    if (wasMaximized && typeof this.#options.onExitFullscreenSpace === 'function') {
      this.#options.onExitFullscreenSpace(this.#instanceId);
    }

    this.#drag.offsetX = pointerX - this.#bounds.x;
    this.#drag.offsetY = pointerY - this.#bounds.y;
  }

  /* ================================================================ */
  /*  8-Way Resize System                                              */
  /* ================================================================ */

  #onResizeStart(e) {
    if (e.button !== 0 || this.#state === 'maximized') return;

    e.preventDefault();
    e.stopPropagation();
    snapLayoutPicker.hide(true);

    const handle = e.currentTarget.dataset.handle;
    document.body.classList.add('is-dragging-window');
    e.currentTarget.setPointerCapture(e.pointerId);

    this.#resize.active = true;
    this.#resize.handle = handle;
    this.#resize.startBounds = { ...this.#bounds };
    this.#resize.startX = e.clientX;
    this.#resize.startY = e.clientY;
    this.#resize._target = e.currentTarget;

    e.currentTarget.addEventListener('pointermove', this.#handlers.onResizeMove);
    e.currentTarget.addEventListener('pointerup', this.#handlers.onResizeEnd);
    e.currentTarget.addEventListener('pointercancel', this.#handlers.onResizeEnd);
  }

  #onResizeMove(e) {
    if (!this.#resize.active) return;

    const dx = e.clientX - this.#resize.startX;
    const dy = e.clientY - this.#resize.startY;
    const handle = this.#resize.handle;
    const sb = this.#resize.startBounds;
    const min = this.#minSize;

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

    if (this.#resize.rafId) cancelAnimationFrame(this.#resize.rafId);
    this.#resize.rafId = requestAnimationFrame(() => {
      if (!this.#el) return;
      this.#bounds = { x, y, width, height };
      this.#el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      this.#el.style.width = `${width}px`;
      this.#el.style.height = `${height}px`;
    });
  }

  #onResizeEnd(e) {
    if (!this.#resize.active) return;
    this.#resize.active = false;

    document.body.classList.remove('is-dragging-window');
    const target = this.#resize._target;
    if (target) {
      try { target.releasePointerCapture(e.pointerId); } catch {}
      target.removeEventListener('pointermove', this.#handlers.onResizeMove);
      target.removeEventListener('pointerup', this.#handlers.onResizeEnd);
      target.removeEventListener('pointercancel', this.#handlers.onResizeEnd);
    }

    if (this.#resize.rafId) cancelAnimationFrame(this.#resize.rafId);

    if (this.#state === 'snapped') {
      this.#state = 'normal';
      this.#snapZone = null;
      this.#el.classList.remove('state-snapped');
    }

    this.#commitToStore();
  }

  /* ================================================================ */
  /*  Window State Transitions (Spring Scale + Dock-Pull Minimize)     */
  /* ================================================================ */

  maximize() {
    if (this.#state === 'maximized') return;
    if (this.#state === 'normal') {
      this.#restoreBounds = { ...this.#bounds };
    }
    document.body.classList.add('os-window-maximized');
    const wa = getSnapWorkArea(true, true);
    this.#bounds = { x: wa.x, y: wa.y, width: wa.width, height: wa.height };
    this.#state = 'maximized';
    this.#snapZone = null;
    this.#el.classList.remove('state-snapped');
    this.#el.classList.add('state-maximized');
    this.#animateToBounds();
    this.#commitToStore();
  }

  minimize() {
    if (this.#state === 'minimized') return;
    if (this.#state === 'normal' || this.#state === 'snapped') {
      this.#restoreBounds = { ...this.#bounds };
    }
    const wasMaximized = this.#state === 'maximized';
    this.#state = 'minimized';
    this.#el.classList.add('state-minimized');
    if (wasMaximized) {
      document.body.classList.remove('os-window-maximized');
    }

    if (settingsManager.get('reducedMotion')) {
      this.#el.style.display = 'none';
      this.#el.style.pointerEvents = 'none';
      this.#commitToStore();
      return;
    }

    // Dock-targeted minimize pull: translate window center directly toward matching Dock icon
    const dockPt = getDockTargetPoint(this.#appId);
    const winCx = this.#bounds.x + this.#bounds.width / 2;
    const winCy = this.#bounds.y + this.#bounds.height / 2;
    const targetX = this.#bounds.x + (dockPt.x - winCx);
    const targetY = this.#bounds.y + (dockPt.y - winCy);

    this.#el.classList.remove('animating');
    this.#el.classList.add('animating-minimize');
    this.#el.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) scale(0.18)`;
    this.#el.style.opacity = '0';

    const finishHide = () => {
      if (!this.#el) return;
      this.#el.classList.remove('animating-minimize');
      // Race-condition guard: never hide if user restored before animation finished
      if (this.#state === 'minimized') {
        this.#el.style.display = 'none';
        this.#el.style.pointerEvents = 'none';
      }
    };

    const onEnd = (e) => {
      if (e.target !== this.#el) return;
      this.#el.removeEventListener('transitionend', onEnd);
      finishHide();
    };
    this.#el.addEventListener('transitionend', onEnd);

    window.clearTimeout(this.#animTimer);
    this.#animTimer = window.setTimeout(finishHide, 250);
    this.#commitToStore();
  }

  restore() {
    const wasMinimized = this.#state === 'minimized';
    this.#state = 'normal';
    this.#snapZone = null;
    document.body.classList.remove('os-window-maximized');
    this.#el.classList.remove(
      'state-maximized',
      'state-snapped',
      'state-minimized',
      'animating-minimize',
      'minimized',
      'vault-window--minimized'
    );
    this.#el.style.display = '';
    this.#el.style.visibility = 'visible';
    this.#el.style.pointerEvents = 'auto';

    if (this.#restoreBounds) {
      this.#bounds = { ...this.#restoreBounds };
      this.#restoreBounds = null;
    }

    if (wasMinimized && !settingsManager.get('reducedMotion')) {
      const dockPt = getDockTargetPoint(this.#appId);
      const winCx = this.#bounds.x + this.#bounds.width / 2;
      const winCy = this.#bounds.y + this.#bounds.height / 2;
      const startX = this.#bounds.x + (dockPt.x - winCx) * 0.65;
      const startY = this.#bounds.y + (dockPt.y - winCy) * 0.65;

      this.#el.style.width = `${this.#bounds.width}px`;
      this.#el.style.height = `${this.#bounds.height}px`;
      this.#el.style.opacity = '0';
      this.#el.style.transform = `translate3d(${startX}px, ${startY}px, 0) scale(0.28)`;
      void this.#el.offsetHeight;
    }

    this.#el.style.opacity = '1';
    this.#animateToBounds();
    this.#commitToStore();
  }

  #toggleMaximize() {
    if (this.#state === 'maximized') {
      if (this.#options.onRestore) this.#options.onRestore(this.#instanceId);
      else this.restore();
    } else {
      if (this.#options.onMaximize) this.#options.onMaximize(this.#instanceId);
      else this.maximize();
    }
  }

  /* ================================================================ */
  /*  Bounds & Rendering                                               */
  /* ================================================================ */

  #applyBounds() {
    const { x, y, width, height } = this.#bounds;
    this.#el.style.width = `${width}px`;
    this.#el.style.height = `${height}px`;
    this.#el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  #animateToBounds() {
    if (settingsManager.get('reducedMotion')) {
      this.#applyBounds();
      return;
    }
    this.#el.classList.add('animating');
    this.#applyBounds();

    const cleanup = (e) => {
      if (e && e.target !== this.#el) return;
      this.#el?.removeEventListener('transitionend', cleanup);
      this.#el?.classList.remove('animating');
    };
    this.#el.addEventListener('transitionend', cleanup);

    window.clearTimeout(this.#animTimer);
    this.#animTimer = window.setTimeout(() => {
      this.#el?.removeEventListener('transitionend', cleanup);
      this.#el?.classList.remove('animating');
    }, 260);
  }

  /* ================================================================ */
  /*  Store Integration                                                */
  /* ================================================================ */

  #trySubscribeStore() {
    try {
      import('../core/Store.js').then((mod) => {
        const Store = mod.default || mod;
        if (Store && typeof Store.subscribe === 'function') {
          this.#unsubStore = Store.subscribe(
            (state) => state.windows?.[this.#instanceId],
            (windowState) => {
              if (!windowState || !this.#el) return;
              if (windowState.zIndex != null) {
                this.#el.style.zIndex = windowState.zIndex;
              }
              if (windowState.focused != null) {
                this.#el.classList.toggle('focused', windowState.focused);
              }
            }
          );
        }
      }).catch(() => {});
    } catch {}
  }

  #commitToStore() {
    try {
      import('../core/WindowManager.js').then((mod) => {
        const WindowManager = mod.default || mod;
        if (WindowManager && typeof WindowManager.updateWindow === 'function') {
          WindowManager.updateWindow(this.#instanceId, {
            bounds: { ...this.#bounds },
            state: this.#state,
            snapZone: this.#snapZone
          });
        }
      }).catch(() => {});
    } catch {}
  }

  /* ================================================================ */
  /*  Public API                                                       */
  /* ================================================================ */

  get element() { return this.#el; }
  get contentElement() { return this.#contentEl; }
  get instanceId() { return this.#instanceId; }
  get appId() { return this.#appId; }
  get bounds() { return { ...this.#bounds }; }
  get state() { return this.#state; }

  updateTitle(title) {
    if (this.#titleTextEl) {
      this.#titleTextEl.textContent = title || '';
    }
    this.#el?.setAttribute('aria-label', title || 'Window');
  }

  updateSubtitle(subtitle) {
    const clean = String(subtitle || '').trim();
    if (this.#subtitleEl) {
      this.#subtitleEl.textContent = clean;
    }
    this.#titleEl?.classList.toggle('has-subtitle', Boolean(clean));
  }

  updateBounds(bounds, animate = false) {
    if (bounds.x != null) this.#bounds.x = bounds.x;
    if (bounds.y != null) this.#bounds.y = bounds.y;
    if (bounds.width != null) this.#bounds.width = bounds.width;
    if (bounds.height != null) this.#bounds.height = bounds.height;

    if (animate) {
      this.#animateToBounds();
    } else {
      this.#applyBounds();
    }
  }

  updateState(state) {
    if (state === this.#state) return;
    switch (state) {
      case 'maximized':
        this.maximize();
        break;
      case 'minimized':
        this.minimize();
        break;
      case 'normal':
        this.restore();
        break;
      case 'snapped':
        this.#state = 'snapped';
        this.#el.classList.remove('state-maximized');
        this.#el.classList.add('state-snapped');
        document.body.classList.remove('os-window-maximized');
        break;
    }
  }

  setFocused(focused) {
    this.#el?.classList.toggle('focused', Boolean(focused));
  }

  setZIndex(z) {
    if (this.#el) this.#el.style.zIndex = z;
  }

  destroy() {
    window.clearTimeout(this.#snapHoverTimer);
    window.clearTimeout(this.#animTimer);
    if (this.#drag.rafId) cancelAnimationFrame(this.#drag.rafId);
    if (this.#resize.rafId) cancelAnimationFrame(this.#resize.rafId);

    snapLayoutPicker.hide(false);

    this.#el.removeEventListener('pointerdown', this.#handlers.onPointerDownWindow);
    this._btnClose.removeEventListener('click', this.#handlers.onClose);
    this._btnMinimize.removeEventListener('click', this.#handlers.onMinimize);
    this._btnMaximize.removeEventListener('click', this.#handlers.onMaxToggle);
    this._btnMaximize.removeEventListener('pointerenter', this.#handlers.onMaxEnter);
    this._btnMaximize.removeEventListener('pointerleave', this.#handlers.onMaxLeave);
    this._titlebar.removeEventListener('dblclick', this.#handlers.onDblClick);
    this._dragRegion.removeEventListener('pointerdown', this.#handlers.onDragStart);

    document.body.classList.remove('is-dragging-window');
    if (this.#state === 'maximized') {
      document.body.classList.remove('os-window-maximized');
    }

    this.#iframeCoverObserver?.disconnect();
    this.#iframeCoverResizeObserver?.disconnect();
    document.removeEventListener('fullscreenchange', this.#handlers.onFullscreenCoverChange);
    document.removeEventListener('webkitfullscreenchange', this.#handlers.onFullscreenCoverChange);
    window.removeEventListener('resize', this.#handlers.onFullscreenCoverChange);
    this.#iframeCoverSettingsUnsubscribe?.();
    for (const cover of this.#iframeCovers.values()) cover.remove();
    this.#iframeCovers.clear();

    if (this.#unsubStore) {
      this.#unsubStore();
      this.#unsubStore = null;
    }

    this.#el.remove();
    this.#el = null;
    this.#contentEl = null;
    this.#titleEl = null;
    this.#titleTextEl = null;
    this.#subtitleEl = null;
    this._btnClose = null;
    this._btnMinimize = null;
    this._btnMaximize = null;
    this._titlebar = null;
    this._dragRegion = null;
  }
}
