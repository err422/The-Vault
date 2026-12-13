/**
 * ============================================================================
 *  PixelCanvasApp.js — Vault Pixel Art & Drawing Studio
 * ============================================================================
 *  Installable Vault Original mini-app featuring selectable pixel grids,
 *  Pencil, Eraser, Flood Fill, Eyedropper, Horizontal Mirror mode, Undo/Redo,
 *  curated palettes, crisp PNG export, and VirtualFS save support.
 * ============================================================================
 */

import { getUiIconSvg } from '../ui/IconRegistry.js';
import virtualFS from '../core/VirtualFS.js';
import notificationManager from '../core/NotificationManager.js';

const VPX_GROUP_CLASS = 'vpx-group inline-flex items-center gap-[5px] flex-wrap';
const VPX_BTN_CLASS =
  'vpx-btn inline-flex items-center gap-[5px] py-[6px] px-[10px] rounded-[7px] border border-solid border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.04)] text-[#d4d4e0] text-[11.5px] font-semibold cursor-pointer whitespace-nowrap transition-[background,border-color,color] duration-[140ms] hover:bg-[rgba(255,255,255,0.09)] hover:text-white [&.active]:bg-[var(--vault-accent-primary,#8b5cf6)] [&.active]:border-[var(--vault-accent-primary,#8b5cf6)] [&.active]:text-white';
const VPX_SEC_TITLE_CLASS = 'vpx-sec-title text-[11px] font-[650] text-[#8f8fa3] mb-[6px]';
const VPX_SWATCH_CLASS =
  'vpx-swatch aspect-square rounded-[6px] border-[1.5px] border-solid border-[rgba(255,255,255,0.14)] cursor-pointer transition-[transform,border-color] duration-[120ms] hover:[transform:scale(1.08)] [&.active]:border-white [&.active]:shadow-[0_0_0_2px_var(--vault-accent-primary,#8b5cf6)]';

const PALETTES = {
  Obsidian: ['#f8fafc', '#cbd5e1', '#64748b', '#1e293b', '#09090f', '#8b5cf6', '#a855f7', '#ec4899', '#ef4444', '#f59e0b', '#10b981', '#06b6d4', '#3b82f6', '#6366f1', '#fde047', '#fb7185'],
  Retro:    ['#0f380f', '#306230', '#8bac0f', '#9bbc0f', '#1a1c2c', '#5d275d', '#b13e53', '#ef7d57', '#ffcd75', '#a7f070', '#38b764', '#257179', '#29366f', '#3b5dc9', '#41a6f6', '#f4f4f4'],
  Pastel:   ['#fff1f2', '#fecdd3', '#fda4af', '#f9a8d4', '#e9d5ff', '#c4b5fd', '#bfdbfe', '#a5f3fc', '#a7f3d0', '#fef08a', '#fed7aa', '#d6d3d1', '#78716c', '#44403c', '#292524', '#1c1917']
};

function injectStyles() {
  /* Styles imported statically via CSS module */
}

const cleanupMap = new WeakMap();

export const AppManifest = {
  id: 'pixel-canvas',
  name: 'Pixel Canvas',
  icon: 'pixel-canvas',
  category: 'Creative',
  version: '1.0.0',
  singleton: true,
  defaultSize: { width: 840, height: 610 },
  minSize: { width: 540, height: 420 },

  mount(containerEl) {
    injectStyles();

    let gridSize = 24;
    let tool = 'pencil';
    let mirrorX = false;
    let showGrid = true;
    let activePalette = 'Obsidian';
    let color = '#8b5cf6';
    let pixels = new Array(gridSize * gridSize).fill('');
    let undoStack = [];
    let redoStack = [];
    let drawing = false;
    let strokeDirty = false;

    const snapshot = () => pixels.slice();
    const pushUndo = () => {
      undoStack.push(snapshot());
      if (undoStack.length > 40) undoStack.shift();
      redoStack = [];
    };

    const resizeGrid = (nextSize) => {
      gridSize = nextSize;
      pixels = new Array(gridSize * gridSize).fill('');
      undoStack = [];
      redoStack = [];
      renderAll();
    };

    const floodFill = (startX, startY, fillCol) => {
      const target = pixels[startY * gridSize + startX];
      if (target === fillCol) return false;
      const stack = [[startX, startY]];
      while (stack.length) {
        const [x, y] = stack.pop();
        if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) continue;
        const idx = y * gridSize + x;
        if (pixels[idx] !== target) continue;
        pixels[idx] = fillCol;
        stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
      }
      return true;
    };

    const drawToCanvas = () => {
      const canvas = containerEl.querySelector('#vpx-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const displaySize = canvas.width;
      const cell = displaySize / gridSize;
      ctx.clearRect(0, 0, displaySize, displaySize);

      for (let y = 0; y < gridSize; y++) {
        for (let x = 0; x < gridSize; x++) {
          const c = pixels[y * gridSize + x];
          if (c) {
            ctx.fillStyle = c;
            ctx.fillRect(Math.floor(x * cell), Math.floor(y * cell), Math.ceil(cell), Math.ceil(cell));
          }
        }
      }

      if (showGrid) {
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 1; i < gridSize; i++) {
          const pos = Math.round(i * cell) + 0.5;
          ctx.moveTo(pos, 0);
          ctx.lineTo(pos, displaySize);
          ctx.moveTo(0, pos);
          ctx.lineTo(displaySize, pos);
        }
        ctx.stroke();
      }

      if (mirrorX) {
        ctx.strokeStyle = 'rgba(139,92,246,0.55)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(displaySize / 2, 0);
        ctx.lineTo(displaySize / 2, displaySize);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    };

    const exportPng = () => {
      const out = document.createElement('canvas');
      const pxScale = Math.max(16, Math.floor(512 / gridSize));
      out.width = gridSize * pxScale;
      out.height = gridSize * pxScale;
      const ctx = out.getContext('2d');
      for (let y = 0; y < gridSize; y++) {
        for (let x = 0; x < gridSize; x++) {
          const c = pixels[y * gridSize + x];
          if (c) {
            ctx.fillStyle = c;
            ctx.fillRect(x * pxScale, y * pxScale, pxScale, pxScale);
          }
        }
      }
      const a = document.createElement('a');
      a.download = `vault-pixel-${gridSize}x${gridSize}.png`;
      a.href = out.toDataURL('image/png');
      a.click();
    };

    const saveToVfs = () => {
      try {
        const fname = `/Documents/pixel-art-${Date.now().toString(36)}.json`;
        virtualFS.writeFile(fname, JSON.stringify({ gridSize, pixels }, null, 2));
        notificationManager.notify({
          title: 'Pixel Art Saved',
          message: `Saved project to ${fname}`,
          type: 'success',
          duration: 2600
        });
      } catch {
        notificationManager.notify({
          title: 'Save Failed',
          message: 'Could not write to VirtualFS Documents folder.',
          type: 'error',
          duration: 2400
        });
      }
    };

    const applyAtPoint = (canvas, clientX, clientY, isFirst) => {
      const rect = canvas.getBoundingClientRect();
      const x = Math.floor(((clientX - rect.left) / rect.width) * gridSize);
      const y = Math.floor(((clientY - rect.top) / rect.height) * gridSize);
      if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return;

      if (tool === 'eyedropper') {
        const picked = pixels[y * gridSize + x];
        if (picked) {
          color = picked;
          tool = 'pencil';
          renderAll();
        }
        return;
      }

      if (tool === 'fill') {
        if (!isFirst) return;
        pushUndo();
        floodFill(x, y, color);
        drawToCanvas();
        return;
      }

      if (isFirst) {
        pushUndo();
        strokeDirty = true;
      }
      const val = tool === 'eraser' ? '' : color;
      pixels[y * gridSize + x] = val;
      if (mirrorX) {
        const mx = gridSize - 1 - x;
        pixels[y * gridSize + mx] = val;
      }
      drawToCanvas();
    };

    const onKeyDown = (e) => {
      if (!containerEl.contains(document.activeElement) && document.activeElement !== document.body) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (undoStack.length) {
          e.preventDefault();
          redoStack.push(snapshot());
          pixels = undoStack.pop();
          drawToCanvas();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const renderAll = () => {
      const paletteColors = PALETTES[activePalette] || PALETTES.Obsidian;
      containerEl.innerHTML = `
        <div class="vpx-root flex flex-col h-full bg-[#0a0a10] text-[#f4f4f7] font-sans overflow-hidden">
          <div class="vpx-bar flex items-center justify-between gap-[10px] py-[10px] px-[14px] bg-[rgba(16,16,24,0.94)] border-b border-solid border-[rgba(255,255,255,0.08)] flex-wrap">
            <div class="${VPX_GROUP_CLASS}">
              <button type="button" class="${VPX_BTN_CLASS} ${tool === 'pencil' ? 'active' : ''}" data-tool="pencil">${getUiIconSvg('brush', { size: 13 })}<span>Draw</span></button>
              <button type="button" class="${VPX_BTN_CLASS} ${tool === 'eraser' ? 'active' : ''}" data-tool="eraser">Erase</button>
              <button type="button" class="${VPX_BTN_CLASS} ${tool === 'fill' ? 'active' : ''}" data-tool="fill">Fill</button>
              <button type="button" class="${VPX_BTN_CLASS} ${tool === 'eyedropper' ? 'active' : ''}" data-tool="eyedropper">Pick</button>
              <button type="button" class="${VPX_BTN_CLASS} ${mirrorX ? 'active' : ''}" id="vpx-mirror">Mirror X</button>
              <button type="button" class="${VPX_BTN_CLASS} ${showGrid ? 'active' : ''}" id="vpx-grid">${getUiIconSvg('grid', { size: 13 })}<span>Grid</span></button>
            </div>
            <div class="${VPX_GROUP_CLASS}">
              <button type="button" class="${VPX_BTN_CLASS}" id="vpx-undo" ${undoStack.length === 0 ? 'disabled style="opacity:0.45;"' : ''}>Undo</button>
              <button type="button" class="${VPX_BTN_CLASS}" id="vpx-redo" ${redoStack.length === 0 ? 'disabled style="opacity:0.45;"' : ''}>Redo</button>
              <button type="button" class="${VPX_BTN_CLASS}" id="vpx-clear">Clear</button>
              <button type="button" class="${VPX_BTN_CLASS}" id="vpx-save-vfs">Save to Files</button>
              <button type="button" class="${VPX_BTN_CLASS} active" id="vpx-export">${getUiIconSvg('download', { size: 13 })}<span>PNG</span></button>
            </div>
          </div>

          <div class="vpx-body flex-1 min-h-0 flex overflow-hidden max-[600px]:flex-col">
            <aside class="vpx-side w-[196px] shrink-0 p-[14px] bg-[rgba(13,13,20,0.94)] border-r border-solid border-[rgba(255,255,255,0.07)] flex flex-col gap-[14px] overflow-y-auto max-[600px]:w-full max-[600px]:border-r-0 max-[600px]:border-b max-[600px]:max-h-[155px]">
              <div>
                <div class="${VPX_SEC_TITLE_CLASS}">Canvas Size</div>
                <div class="${VPX_GROUP_CLASS}">
                  ${[16, 24, 32].map(sz => `
                    <button type="button" class="${VPX_BTN_CLASS} ${gridSize === sz ? 'active' : ''}" data-grid="${sz}">${sz}x${sz}</button>
                  `).join('')}
                </div>
              </div>

              <div>
                <div class="${VPX_SEC_TITLE_CLASS}">Active Color</div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <input type="color" id="vpx-color-picker" value="${color}" style="width:36px;height:30px;border:none;background:none;cursor:pointer;padding:0;">
                  <span style="font-family:var(--vault-font-mono,monospace);font-size:12px;color:#d4d4e0;">${color.toUpperCase()}</span>
                </div>
              </div>

              <div>
                <div class="${VPX_SEC_TITLE_CLASS}">Palette</div>
                <div class="${VPX_GROUP_CLASS}" style="margin-bottom:8px;">
                  ${Object.keys(PALETTES).map(p => `
                    <button type="button" class="${VPX_BTN_CLASS} ${activePalette === p ? 'active' : ''}" data-pal="${p}" style="padding:4px 8px;font-size:11px;">${p}</button>
                  `).join('')}
                </div>
                <div class="vpx-swatches grid grid-cols-4 gap-[6px]">
                  ${paletteColors.map(hex => `
                    <button type="button" class="${VPX_SWATCH_CLASS} ${color.toLowerCase() === hex.toLowerCase() ? 'active' : ''}" data-swatch="${hex}" style="background:${hex};" aria-label="${hex}"></button>
                  `).join('')}
                </div>
              </div>
            </aside>

            <div class="vpx-canvas-stage flex-1 min-w-0 flex items-center justify-center p-[18px] [background:radial-gradient(circle_at_center,rgba(139,92,246,0.08),transparent_68%),#07070c] overflow-auto">
              <div class="vpx-canvas-frame relative rounded-[10px] border border-solid border-[rgba(255,255,255,0.14)] shadow-[0_24px_60px_rgba(0,0,0,0.55)] [background-image:linear-gradient(45deg,#161622_25%,transparent_25%),linear-gradient(-45deg,#161622_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#161622_75%),linear-gradient(-45deg,transparent_75%,#161622_75%)] [background-size:16px_16px] [background-position:0_0,0_8px,8px_-8px,-8px_0] bg-[#0f0f18] leading-none">
                <canvas id="vpx-canvas" class="vpx-canvas block [image-rendering:pixelated] cursor-crosshair touch-none" width="432" height="432"></canvas>
              </div>
            </div>
          </div>
        </div>
      `;

      const canvas = containerEl.querySelector('#vpx-canvas');
      drawToCanvas();

      canvas.addEventListener('pointerdown', (e) => {
        canvas.setPointerCapture(e.pointerId);
        drawing = true;
        strokeDirty = false;
        applyAtPoint(canvas, e.clientX, e.clientY, true);
      });
      canvas.addEventListener('pointermove', (e) => {
        if (!drawing) return;
        applyAtPoint(canvas, e.clientX, e.clientY, false);
      });
      const endStroke = () => {
        if (drawing && strokeDirty) {
          drawing = false;
          strokeDirty = false;
          const undoBtn = containerEl.querySelector('#vpx-undo');
          if (undoBtn) { undoBtn.disabled = false; undoBtn.style.opacity = ''; }
        }
        drawing = false;
      };
      canvas.addEventListener('pointerup', endStroke);
      canvas.addEventListener('pointercancel', endStroke);

      containerEl.querySelectorAll('[data-tool]').forEach(btn => {
        btn.addEventListener('click', () => { tool = btn.dataset.tool; renderAll(); });
      });
      containerEl.querySelectorAll('[data-grid]').forEach(btn => {
        btn.addEventListener('click', () => resizeGrid(Number(btn.dataset.grid)));
      });
      containerEl.querySelectorAll('[data-pal]').forEach(btn => {
        btn.addEventListener('click', () => { activePalette = btn.dataset.pal; renderAll(); });
      });
      containerEl.querySelectorAll('[data-swatch]').forEach(btn => {
        btn.addEventListener('click', () => {
          color = btn.dataset.swatch;
          if (tool === 'eraser' || tool === 'eyedropper') tool = 'pencil';
          renderAll();
        });
      });
      containerEl.querySelector('#vpx-color-picker')?.addEventListener('input', (e) => {
        color = e.target.value;
        if (tool === 'eraser') tool = 'pencil';
        const label = e.target.nextElementSibling;
        if (label) label.textContent = color.toUpperCase();
      });
      containerEl.querySelector('#vpx-mirror')?.addEventListener('click', () => { mirrorX = !mirrorX; renderAll(); });
      containerEl.querySelector('#vpx-grid')?.addEventListener('click', () => { showGrid = !showGrid; renderAll(); });
      containerEl.querySelector('#vpx-undo')?.addEventListener('click', () => {
        if (!undoStack.length) return;
        redoStack.push(snapshot());
        pixels = undoStack.pop();
        renderAll();
      });
      containerEl.querySelector('#vpx-redo')?.addEventListener('click', () => {
        if (!redoStack.length) return;
        undoStack.push(snapshot());
        pixels = redoStack.pop();
        renderAll();
      });
      containerEl.querySelector('#vpx-clear')?.addEventListener('click', () => {
        pushUndo();
        pixels = new Array(gridSize * gridSize).fill('');
        renderAll();
      });
      containerEl.querySelector('#vpx-save-vfs')?.addEventListener('click', saveToVfs);
      containerEl.querySelector('#vpx-export')?.addEventListener('click', exportPng);
    };

    renderAll();
    cleanupMap.set(containerEl, () => window.removeEventListener('keydown', onKeyDown));
  },

  unmount(containerEl) {
    cleanupMap.get(containerEl)?.();
    cleanupMap.delete(containerEl);
  }
};

export default AppManifest;
