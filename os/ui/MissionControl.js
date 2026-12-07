/**
 * ============================================================================
 *  MissionControl.js — Live Exposé Window Overview for VaultOS
 * ============================================================================
 *
 *  Arranges every open VaultOS window LIVE on a spatial grid over a dimmed
 *  obsidian backdrop without reparenting DOM nodes (so running iframes, games,
 *  and interactive apps stay completely live and uninterrupted).
 *
 *  Triggered via F3, Alt+M, or the Top Bar overview button.
 *
 * @module os/ui/MissionControl
 */

import Store from '../core/Store.js';
import soundEngine from '../core/SoundEngine.js';
import { renderIconInto } from './IconRegistry.js';
import snapLayoutPicker from './SnapLayoutPicker.js';

const STYLE_ID = 'vault-mission-control-styles';

function injectStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = /* css */ `
    /* Dimmed backdrop sits at z=95: above desktop icons (10), below live windows (100..899) */
    .vmc-backdrop {
      position: fixed;
      inset: 0;
      z-index: 95;
      background: rgba(6, 7, 12, 0.62);
      backdrop-filter: blur(14px) saturate(125%);
      -webkit-backdrop-filter: blur(14px) saturate(125%);
      opacity: 0;
      pointer-events: none;
      transition: opacity 200ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vmc-backdrop.visible {
      opacity: 1;
      pointer-events: auto;
    }

    [data-theme="light"] .vmc-backdrop {
      background: rgba(20, 22, 36, 0.32);
    }

    /* Interactive tile-label / close / minimized-tray layer sits right above live windows (z=902) */
    .vmc-layer {
      position: fixed;
      inset: 0;
      z-index: 902;
      pointer-events: none;
      opacity: 0;
      font-family: var(--vault-font-sans, system-ui, sans-serif);
      transition: opacity 190ms cubic-bezier(0.16, 1, 0.3, 1);
      user-select: none;
    }
    .vmc-layer.visible {
      opacity: 1;
      pointer-events: auto;
    }

    .vmc-header {
      position: fixed;
      top: 44px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      gap: 10px;
      color: rgba(244, 244, 247, 0.88);
      font-size: 12.5px;
      font-weight: 500;
      letter-spacing: -0.01em;
      pointer-events: none;
      text-shadow: 0 2px 12px rgba(0, 0, 0, 0.6);
    }
    .vmc-header-sep { opacity: 0.45; }
    .vmc-header-sub { color: rgba(220, 222, 235, 0.65); font-weight: 400; }

    /* Interactive hitbox positioned flush over each live scaled window */
    .vmc-slot {
      position: fixed;
      border-radius: 10px;
      border: 1.5px solid transparent;
      cursor: pointer;
      pointer-events: auto;
      transition:
        border-color 140ms cubic-bezier(0.16, 1, 0.3, 1),
        box-shadow 140ms cubic-bezier(0.16, 1, 0.3, 1),
        background 140ms ease;
    }
    .vmc-slot:hover,
    .vmc-slot:focus-visible {
      border-color: rgba(var(--vault-accent-rgb, 139, 92, 246), 0.85);
      box-shadow: 0 0 0 3px rgba(var(--vault-accent-rgb, 139, 92, 246), 0.22);
      outline: none;
    }

    .vmc-slot-caption {
      position: absolute;
      top: calc(100% + 9px);
      left: 50%;
      transform: translateX(-50%);
      max-width: 100%;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 7px;
      background: rgba(15, 16, 22, 0.86);
      border: 1px solid rgba(255, 255, 255, 0.11);
      color: #f4f4f7;
      font-size: 12px;
      font-weight: 500;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.44);
      pointer-events: none;
    }
    .vmc-slot-caption-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .vmc-slot-close {
      position: absolute;
      top: -10px;
      right: -10px;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: rgba(20, 21, 29, 0.94);
      color: #f4f4f7;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      opacity: 0;
      transform: scale(0.86);
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.5);
      transition:
        opacity 120ms ease,
        transform 130ms cubic-bezier(0.22, 1.12, 0.36, 1),
        background 120ms ease;
    }
    .vmc-slot:hover .vmc-slot-close,
    .vmc-slot:focus-within .vmc-slot-close {
      opacity: 1;
      transform: scale(1);
    }
    .vmc-slot-close:hover {
      background: #ef4444;
      border-color: rgba(255, 255, 255, 0.35);
      color: #ffffff;
    }

    /* Minimized windows dock strip at bottom of overview */
    .vmc-minimized-tray {
      position: fixed;
      bottom: 24px;
      left: 50%;
      transform: translateX(-50%);
      max-width: calc(100vw - 48px);
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-radius: 11px;
      background: rgba(16, 17, 24, 0.90);
      border: 1px solid rgba(255, 255, 255, 0.12);
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.52);
      overflow-x: auto;
      pointer-events: auto;
    }
    .vmc-min-label {
      font-size: 11px;
      font-weight: 600;
      color: rgba(200, 202, 218, 0.64);
      padding-right: 6px;
      border-right: 1px solid rgba(255, 255, 255, 0.10);
      white-space: nowrap;
    }
    .vmc-min-item {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 5px 10px;
      border-radius: 7px;
      border: 1px solid rgba(255, 255, 255, 0.08);
      background: rgba(255, 255, 255, 0.04);
      color: #f4f4f7;
      font-size: 12px;
      font-weight: 500;
      font-family: inherit;
      cursor: pointer;
      white-space: nowrap;
      transition: background 120ms ease, border-color 120ms ease;
    }
    .vmc-min-item:hover {
      background: rgba(var(--vault-accent-rgb, 139, 92, 246), 0.22);
      border-color: rgba(var(--vault-accent-rgb, 139, 92, 246), 0.55);
    }

    /* Empty state when zero windows are open */
    .vmc-empty {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      text-align: center;
      color: #f4f4f7;
      pointer-events: auto;
    }
    .vmc-empty-title {
      font-size: 18px;
      font-weight: 600;
      letter-spacing: -0.02em;
      margin-bottom: 6px;
    }
    .vmc-empty-sub {
      font-size: 13px;
      color: rgba(220, 222, 235, 0.68);
      margin-bottom: 16px;
    }
    .vmc-empty-btn {
      padding: 8px 16px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.10);
      color: #ffffff;
      font-size: 12.5px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      transition: background 140ms ease;
    }
    .vmc-empty-btn:hover {
      background: rgba(255, 255, 255, 0.18);
    }
  `;
  document.head.appendChild(style);
}

class MissionControl {
  constructor() {
    this._isOpen = false;
    this._wm = null;
    this._backdrop = null;
    this._layer = null;
    this._snapshots = new Map();
    this._wasMaxClass = false;

    this._onKeyDown = (e) => {
      if (!this._isOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      }
    };
    this._onResize = () => {
      if (this._isOpen) this._layoutOverview();
    };
  }

  get isOpen() {
    return this._isOpen;
  }

  toggle(windowManager) {
    if (this._isOpen) this.close();
    else this.open(windowManager);
  }

  open(windowManager) {
    if (this._isOpen || !windowManager) return;
    injectStyles();
    snapLayoutPicker.hide(true);

    this._wm = windowManager;
    this._isOpen = true;
    this._snapshots.clear();

    // Let TopMenuBar gently appear during Mission Control even if a window was maximized
    this._wasMaxClass = document.body.classList.contains('os-window-maximized');
    if (this._wasMaxClass) {
      document.body.classList.remove('os-window-maximized');
    }

    this._ensureDOM();
    this._layoutOverview();

    window.addEventListener('keydown', this._onKeyDown, true);
    window.addEventListener('resize', this._onResize);
    Store.emit('mission-control:changed', { open: true });
    soundEngine.playClick();

    requestAnimationFrame(() => {
      if (!this._isOpen) return;
      this._backdrop?.classList.add('visible');
      this._layer?.classList.add('visible');
    });
  }

  close(focusInstanceId = null) {
    if (!this._isOpen) return;
    this._isOpen = false;

    window.removeEventListener('keydown', this._onKeyDown, true);
    window.removeEventListener('resize', this._onResize);

    // Restore every live window smoothly to its exact original transform
    for (const [id, snap] of this._snapshots) {
      const frame = this._wm?.getFrame?.(id);
      const el = frame?.element;
      if (!el) continue;
      const b = frame.bounds;
      el.style.transform = `translate3d(${b.x}px, ${b.y}px, 0)`;
      el.style.borderRadius = snap.borderRadius;
      window.setTimeout(() => {
        if (!el || this._isOpen) return;
        el.classList.remove('mc-overview-tile');
        el.style.transformOrigin = snap.transformOrigin;
      }, 220);
    }
    this._snapshots.clear();

    this._backdrop?.classList.remove('visible');
    this._layer?.classList.remove('visible');

    const wm = this._wm;
    this._wm = null;

    if (focusInstanceId && wm) {
      wm.focusWindow(focusInstanceId);
    } else if (wm) {
      wm._syncMaximizedClass?.();
    }

    Store.emit('mission-control:changed', { open: false });
  }

  _ensureDOM() {
    if (!this._backdrop || !this._backdrop.isConnected) {
      this._backdrop = document.createElement('div');
      this._backdrop.className = 'vmc-backdrop';
      this._backdrop.setAttribute('aria-hidden', 'true');
      document.body.appendChild(this._backdrop);
    }

    if (!this._layer || !this._layer.isConnected) {
      this._layer = document.createElement('div');
      this._layer.className = 'vmc-layer';
      this._layer.setAttribute('role', 'dialog');
      this._layer.setAttribute('aria-label', 'Mission Control Overview');
      this._layer.addEventListener('pointerdown', (e) => {
        if (e.target === this._layer) {
          this.close();
        }
      });
      document.body.appendChild(this._layer);
    }
  }

  _layoutOverview() {
    if (!this._layer || !this._wm) return;
    this._layer.textContent = '';

    const allWins = this._wm.getAllWindows().sort((a, b) => (b.lastFocusedAt || 0) - (a.lastFocusedAt || 0));
    const visibleWins = allWins.filter((w) => w.state !== 'minimized');
    const minimizedWins = allWins.filter((w) => w.state === 'minimized');

    // Header hint
    const header = document.createElement('div');
    header.className = 'vmc-header';
    const hTitle = document.createElement('span');
    hTitle.textContent = 'Mission Control';
    const hSep = document.createElement('span');
    hSep.className = 'vmc-header-sep';
    hSep.textContent = '\u00B7';
    const hSub = document.createElement('span');
    hSub.className = 'vmc-header-sub';
    hSub.textContent = `${allWins.length} window${allWins.length === 1 ? '' : 's'} \u00B7 Click a window or press Esc`;
    header.append(hTitle, hSep, hSub);
    this._layer.appendChild(header);

    if (allWins.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'vmc-empty';
      const t = document.createElement('div');
      t.className = 'vmc-empty-title';
      t.textContent = 'No open windows';
      const sub = document.createElement('div');
      sub.className = 'vmc-empty-sub';
      sub.textContent = 'Launch an app from the Dock or Vault Launcher to organize your workspace.';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vmc-empty-btn';
      btn.textContent = 'Open Launcher';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.close();
        Store.emit('launcher:toggle');
      });
      empty.append(t, sub, btn);
      this._layer.appendChild(empty);
      return;
    }

    // Spatial grid calculation for live visible windows
    const count = visibleWins.length;
    if (count > 0) {
      const topPad = 84;
      const bottomPad = minimizedWins.length > 0 ? 116 : 64;
      const sidePad = 48;
      const gapX = 32;
      const gapY = 48;

      const areaW = Math.max(320, window.innerWidth - sidePad * 2);
      const areaH = Math.max(240, window.innerHeight - topPad - bottomPad);

      const cols = count === 1 ? 1 : (count <= 4 ? 2 : Math.ceil(Math.sqrt(count)));
      const rows = Math.ceil(count / cols);
      const cellW = (areaW - gapX * (cols - 1)) / cols;
      const cellH = (areaH - gapY * (rows - 1)) / rows;

      visibleWins.forEach((win, idx) => {
        const frame = this._wm.getFrame?.(win.instanceId);
        const el = frame?.element;
        if (!el) return;

        if (!this._snapshots.has(win.instanceId)) {
          this._snapshots.set(win.instanceId, {
            transformOrigin: el.style.transformOrigin || '',
            borderRadius: el.style.borderRadius || ''
          });
        }

        const row = Math.floor(idx / cols);
        const col = idx % cols;
        // Center incomplete last row horizontally
        const itemsInRow = row === rows - 1 ? count - row * cols : cols;
        const rowWidth = itemsInRow * cellW + (itemsInRow - 1) * gapX;
        const rowStartX = sidePad + (areaW - rowWidth) / 2;

        const slotX = rowStartX + col * (cellW + gapX);
        const slotY = topPad + row * (cellH + gapY);

        const b = frame.bounds;
        const w = Math.max(240, b.width || 800);
        const h = Math.max(180, b.height || 500);
        const maxScale = count === 1 ? 0.78 : 0.86;
        const scale = Math.min(cellW / w, cellH / h, maxScale);
        const rw = w * scale;
        const rh = h * scale;
        const tx = Math.round(slotX + (cellW - rw) / 2);
        const ty = Math.round(slotY + (cellH - rh) / 2);

        el.style.transformOrigin = '0 0';
        el.style.borderRadius = '12px';
        el.classList.add('mc-overview-tile');
        el.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale.toFixed(4)})`;

        // Interactive overlay hitbox flush over the live scaled window
        const slot = document.createElement('div');
        slot.className = 'vmc-slot';
        slot.tabIndex = 0;
        slot.setAttribute('role', 'button');
        slot.setAttribute('aria-label', `Focus ${win.title}`);
        slot.style.left = `${tx}px`;
        slot.style.top = `${ty}px`;
        slot.style.width = `${Math.round(rw)}px`;
        slot.style.height = `${Math.round(rh)}px`;

        const caption = document.createElement('div');
        caption.className = 'vmc-slot-caption';
        const iconWrap = document.createElement('span');
        iconWrap.style.display = 'inline-flex';
        renderIconInto(iconWrap, win.icon || win.appId, { size: 14, variant: 'glyph' });
        const capText = document.createElement('span');
        capText.className = 'vmc-slot-caption-text';
        capText.textContent = win.title || win.appId;
        caption.append(iconWrap, capText);

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'vmc-slot-close';
        closeBtn.title = `Close ${win.title}`;
        closeBtn.setAttribute('aria-label', `Close ${win.title}`);
        closeBtn.innerHTML = '<svg viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M2 2L8 8M8 2L2 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
        closeBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this._snapshots.delete(win.instanceId);
          this._wm.closeWindow(win.instanceId);
          if (this._wm.getAllWindows().length === 0) {
            this.close();
          } else {
            this._layoutOverview();
          }
        });

        slot.append(caption, closeBtn);
        slot.addEventListener('click', (e) => {
          e.stopPropagation();
          soundEngine.playClick();
          this.close(win.instanceId);
        });
        slot.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this.close(win.instanceId);
          }
        });

        this._layer.appendChild(slot);
      });
    }

    // Minimized windows tray at bottom
    if (minimizedWins.length > 0) {
      const tray = document.createElement('div');
      tray.className = 'vmc-minimized-tray';
      const lbl = document.createElement('span');
      lbl.className = 'vmc-min-label';
      lbl.textContent = 'Minimized';
      tray.appendChild(lbl);

      for (const win of minimizedWins) {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'vmc-min-item';
        const ic = document.createElement('span');
        ic.style.display = 'inline-flex';
        renderIconInto(ic, win.icon || win.appId, { size: 15, variant: 'glyph' });
        const txt = document.createElement('span');
        txt.textContent = win.title || win.appId;
        item.append(ic, txt);
        item.addEventListener('click', (e) => {
          e.stopPropagation();
          soundEngine.playClick();
          this.close(win.instanceId);
        });
        tray.appendChild(item);
      }

      this._layer.appendChild(tray);
    }
  }
}

export default new MissionControl();
