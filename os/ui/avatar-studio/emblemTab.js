/**
 * VaultOS Avatar & Call of Duty–Style Emblem Studio UI
 *
 * Theme-reactive interactive avatar creator embedded inside ProfileApp Customize
 * (and launchable anywhere in VaultOS). Supports:
 *   1. Presets & Custom Gradient Monograms
 *   2. Paste Image URL with live HTTPS validation, Zoom & Pan cropping
 *   3. Multi-Layer Call of Duty–Style Emblem Editor (16 layers, drag-to-move,
 *      rotate, scale/stretch, flip H/V, gradients, outlines, undo/redo, starter templates)
 *   4. Optional Avatar Frames with multi-size live preview (Lock Screen / Profile / Friends)
 */

import soundEngine from '../../core/SoundEngine.js';
import {
  AVATAR_CATALOG,
  AVATAR_FRAMES,
  EMBLEM_STICKERS,
  EMBLEM_TEMPLATES,
  normalizeAvatarFrame,
  parseAvatarValue,
  encodeEmblem,
  encodeImageUrlAvatar,
  encodeMonogramAvatar,
  isSafeAvatarImageUrl,
  sanitizeEmblemSpec,
  renderEmblemSvg,
  getAvatarMarkup
} from '../AvatarEngine.js';

import { QUICK_SWATCHES, esc, clickSfx } from './constants.js';

export function createEmblemTab(ctx) {
  const {
    state, bodyEl, defaultInitials,
    snapshotEmblem, applyEmblemAsAvatar, renderPreviewStrip,
  } = ctx;

  function renderEmblemTab() {
    const emb = state.emblem;
    if (state.selectedLayerIdx >= emb.layers.length) {
      state.selectedLayerIdx = emb.layers.length - 1;
    }
    const selLayer = state.selectedLayerIdx >= 0 ? emb.layers[state.selectedLayerIdx] : null;
    const stickerCats = [
      { id: 'shields', label: 'Shields' },
      { id: 'characters', label: 'Characters' },
      { id: 'gaming', label: 'Icons' },
      { id: 'shapes', label: 'Shapes' },
      { id: 'text', label: 'Text' }
    ];
    const filteredStickers = EMBLEM_STICKERS.filter((s) => s.category === state.stickerCat);

    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <!-- Starter Templates & Undo Toolbar -->
        <div class="vas-row" style="justify-content:space-between;">
          <div class="vas-row" style="gap:5px;">
            <span class="vas-note">Starter:</span>
            ${EMBLEM_TEMPLATES.map((t) => `<button type="button" class="vas-btn" data-tpl="${t.id}">${esc(t.name)}</button>`).join('')}
          </div>
          <div class="vas-row" style="gap:4px;">
            <button type="button" class="vas-btn" data-eact="undo" ${state.undoStack.length ? '' : 'disabled'}>Undo</button>
            <button type="button" class="vas-btn" data-eact="redo" ${state.redoStack.length ? '' : 'disabled'}>Redo</button>
            <button type="button" class="vas-btn ${state.showGrid ? 'is-active' : ''}" data-eact="grid">Grid</button>
          </div>
        </div>

        <div class="vas-cod-grid">
          <!-- Left: Interactive Canvas + Layer Stack -->
          <div class="vas-canvas-col">
            <div class="vas-emblem-stage" tabindex="0" data-role="emblem-stage" title="Click a layer to select, drag to move, arrow keys to nudge">
              <div data-role="emblem-svg-host">${renderEmblemSvg(emb, 240, state.selectedLayerIdx)}</div>
              ${state.showGrid ? '<div class="vas-grid-overlay"></div>' : ''}
            </div>

            <div class="vas-section" style="padding:9px;">
              <div class="vas-row" style="justify-content:space-between;">
                <span class="vas-sec-title">Layers (${emb.layers.length} / 16)</span>
                <button type="button" class="vas-btn" data-eact="select-bg">Backdrop</button>
              </div>
              <div class="vas-layers" data-role="layer-list">
                ${emb.layers.length === 0 ? '<div class="vas-note">Click any sticker on the right to add Layer 1.</div>' : ''}
                ${emb.layers.map((l, idx) => ({ l, idx })).reverse().map(({ l, idx }) => {
                  const stMeta = EMBLEM_STICKERS.find((x) => x.id === l.s);
                  const label = l.s === 'text' ? `Text "${l.t || 'VLT'}"` : (stMeta?.name || l.s);
                  return `
                    <div class="vas-layer-row ${idx === state.selectedLayerIdx ? 'is-selected' : ''}" data-lidx="${idx}">
                      <span class="vas-layer-dot" style="background:${l.c};"></span>
                      <span class="vas-layer-name">${idx + 1}. ${esc(label)}</span>
                      <div class="vas-layer-acts">
                        <button type="button" class="vas-mini-icon" data-lact="up" data-idx="${idx}" title="Move Forward">&uarr;</button>
                        <button type="button" class="vas-mini-icon" data-lact="down" data-idx="${idx}" title="Move Backward">&darr;</button>
                        <button type="button" class="vas-mini-icon" data-lact="dup" data-idx="${idx}" title="Duplicate">+</button>
                        <button type="button" class="vas-mini-icon" data-lact="del" data-idx="${idx}" title="Delete">&times;</button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          </div>

          <!-- Right: Add Stickers + Selected Layer / Backdrop Inspector -->
          <div style="display:flex;flex-direction:column;gap:10px;min-width:0;">
            <div class="vas-section" style="padding:10px;">
              <div class="vas-row" style="justify-content:space-between;">
                <span class="vas-sec-title">Add Decal / Layer</span>
                <div class="vas-subtabs">
                  ${stickerCats.map((c) => `<button type="button" class="vas-btn ${state.stickerCat === c.id ? 'is-active' : ''}" data-scat="${c.id}">${c.label}</button>`).join('')}
                </div>
              </div>
              <div class="vas-sticker-grid">
                ${filteredStickers.map((st) => `
                  <button type="button" class="vas-sticker-btn" data-add-sticker="${st.id}" title="${esc(st.name)}">
                    ${st.isText
                      ? '<span class="vas-mono" style="font-weight:800;font-size:13px;">ABC</span>'
                      : `<svg viewBox="-50 -50 100 100" width="28" height="28" fill="currentColor">${st.path}</svg>`
                    }
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="vas-section" style="padding:10px;" data-role="inspector">
              ${selLayer ? renderLayerInspectorHtml(selLayer) : renderBackdropInspectorHtml(emb)}
            </div>
          </div>
        </div>
      </div>
    `;

    wireEmblemInteractions();
  }

  function renderLayerInspectorHtml(l) {
    return `
      <div class="vas-row" style="justify-content:space-between;">
        <span class="vas-sec-title">Layer ${state.selectedLayerIdx + 1} Transform &amp; Paint</span>
        <div class="vas-row" style="gap:4px;">
          <button type="button" class="vas-btn ${l.fh ? 'is-active' : ''}" data-lprop="flipH">Flip H</button>
          <button type="button" class="vas-btn ${l.fv ? 'is-active' : ''}" data-lprop="flipV">Flip V</button>
          <button type="button" class="vas-btn" data-lprop="center">Center</button>
          <button type="button" class="vas-btn is-danger" data-lprop="delete">Delete</button>
        </div>
      </div>

      ${l.s === 'text' ? `
        <div class="vas-row">
          <span class="vas-note">Tag Text</span>
          <input type="text" class="vas-input vas-mono" style="max-width:120px;text-transform:uppercase;font-weight:700;" maxlength="4" data-ltext value="${esc(l.t || 'VLT')}" />
        </div>
      ` : ''}

      <div class="vas-slider-row">
        <span>Scale</span>
        <input type="range" class="vas-range" data-lslider="scale" min="0.12" max="1.8" step="0.02" value="${l.sx}" />
        <span class="vas-mono" data-lval="scale">${Math.round(l.sx * 100)}%</span>
      </div>
      <div class="vas-slider-row">
        <span>Rotate</span>
        <input type="range" class="vas-range" data-lslider="r" min="-180" max="180" step="1" value="${l.r}" />
        <span class="vas-mono" data-lval="r">${l.r}&deg;</span>
      </div>
      <div class="vas-slider-row">
        <span>Opacity</span>
        <input type="range" class="vas-range" data-lslider="o" min="0.1" max="1" step="0.05" value="${l.o}" />
        <span class="vas-mono" data-lval="o">${Math.round(l.o * 100)}%</span>
      </div>
      <div class="vas-slider-row">
        <span>Stretch X</span>
        <input type="range" class="vas-range" data-lslider="sx" min="0.12" max="1.9" step="0.02" value="${l.sx}" />
        <span class="vas-mono" data-lval="sx">${l.sx.toFixed(2)}</span>
      </div>
      <div class="vas-slider-row">
        <span>Stretch Y</span>
        <input type="range" class="vas-range" data-lslider="sy" min="0.12" max="1.9" step="0.02" value="${l.sy}" />
        <span class="vas-mono" data-lval="sy">${l.sy.toFixed(2)}</span>
      </div>

      <div class="vas-row" style="margin-top:2px;">
        <label class="vas-note" style="display:inline-flex;align-items:center;gap:4px;">Fill <input type="color" class="vas-color-in" data-lcol="c" value="${l.c}" /></label>
        <label class="vas-note" style="display:inline-flex;align-items:center;gap:4px;">Grad 2 <input type="color" class="vas-color-in" data-lcol="c2" value="${l.c2 || l.c}" /></label>
        ${l.c2 ? '<button type="button" class="vas-btn" data-lprop="clear-c2">Solid</button>' : ''}
        <label class="vas-note" style="display:inline-flex;align-items:center;gap:4px;">Outline <input type="color" class="vas-color-in" data-lcol="st" value="${l.st || '#0f172a'}" /></label>
        <input type="range" class="vas-range" style="width:68px;" data-lslider="stw" min="0" max="5" step="0.5" value="${l.stw || 0}" title="Outline width" />
      </div>

      <div class="vas-swatches">
        ${QUICK_SWATCHES.map((hex) => `<button type="button" class="vas-swatch" data-lswatch="${hex}" style="background:${hex};" title="Set fill ${hex}"></button>`).join('')}
      </div>
    `;
  }

  function renderBackdropInspectorHtml(emb) {
    return `
      <div class="vas-sec-title">Emblem Backdrop Paint</div>
      <div class="vas-subtabs">
        ${['radial', 'linear', 'solid'].map((t) => `
          <button type="button" class="vas-btn ${emb.bgType === t ? 'is-active' : ''}" data-bgtype="${t}">${t[0].toUpperCase() + t.slice(1)}</button>
        `).join('')}
      </div>
      <div class="vas-row">
        <label class="vas-note" style="display:inline-flex;align-items:center;gap:5px;">Color 1 <input type="color" class="vas-color-in" data-bgcol="bg1" value="${emb.bg1}" /></label>
        ${emb.bgType !== 'solid' ? `<label class="vas-note" style="display:inline-flex;align-items:center;gap:5px;">Color 2 <input type="color" class="vas-color-in" data-bgcol="bg2" value="${emb.bg2}" /></label>` : ''}
      </div>
      ${emb.bgType === 'linear' ? `
        <div class="vas-slider-row">
          <span>Angle</span>
          <input type="range" class="vas-range" data-bgangle min="0" max="360" step="5" value="${emb.bgAngle}" />
          <span class="vas-mono">${emb.bgAngle}&deg;</span>
        </div>
      ` : ''}
      <div class="vas-note">Tip: Select any layer on the canvas or layer stack to edit its transform and color.</div>
    `;
  }

  function wireEmblemInteractions() {
    const stageEl = bodyEl.querySelector('[data-role="emblem-stage"]');
    const svgHostEl = bodyEl.querySelector('[data-role="emblem-svg-host"]');

    const refreshStageOnly = () => {
      svgHostEl.innerHTML = renderEmblemSvg(state.emblem, 240, state.selectedLayerIdx);
      applyEmblemAsAvatar();
    };

    // Starter template buttons
    bodyEl.querySelectorAll('[data-tpl]').forEach((b) => {
      b.addEventListener('click', () => {
        const tpl = EMBLEM_TEMPLATES.find((t) => t.id === b.dataset.tpl);
        if (!tpl) return;
        snapshotEmblem();
        state.emblem = JSON.parse(JSON.stringify(tpl.emblem));
        state.selectedLayerIdx = state.emblem.layers.length > 0 ? state.emblem.layers.length - 1 : -1;
        clickSfx();
        applyEmblemAsAvatar();
        renderEmblemTab();
      });
    });

    // Undo / Redo / Grid / Backdrop
    bodyEl.querySelectorAll('[data-eact]').forEach((b) => {
      b.addEventListener('click', () => {
        const act = b.dataset.eact;
        clickSfx();
        if (act === 'undo' && state.undoStack.length) {
          state.redoStack.push(JSON.stringify(state.emblem));
          state.emblem = sanitizeEmblemSpec(JSON.parse(state.undoStack.pop()));
          applyEmblemAsAvatar();
          renderEmblemTab();
        } else if (act === 'redo' && state.redoStack.length) {
          state.undoStack.push(JSON.stringify(state.emblem));
          state.emblem = sanitizeEmblemSpec(JSON.parse(state.redoStack.pop()));
          applyEmblemAsAvatar();
          renderEmblemTab();
        } else if (act === 'grid') {
          state.showGrid = !state.showGrid;
          renderEmblemTab();
        } else if (act === 'select-bg') {
          state.selectedLayerIdx = -1;
          renderEmblemTab();
        }
      });
    });

    // Sticker categories & Add sticker
    bodyEl.querySelectorAll('[data-scat]').forEach((b) => {
      b.addEventListener('click', () => {
        state.stickerCat = b.dataset.scat;
        clickSfx();
        renderEmblemTab();
      });
    });

    bodyEl.querySelectorAll('[data-add-sticker]').forEach((b) => {
      b.addEventListener('click', () => {
        if (state.emblem.layers.length >= 16) return;
        const sid = b.dataset.addSticker;
        snapshotEmblem();
        const newLayer = {
          s: sid,
          x: 50,
          y: 50,
          sx: 0.62,
          sy: 0.62,
          r: 0,
          c: '#f8fafc',
          c2: '',
          o: 1,
          st: '#0f172a',
          stw: 1.5,
          fh: 0,
          fv: 0
        };
        if (sid === 'text') newLayer.t = state.monoText || 'VLT';
        state.emblem.layers.push(newLayer);
        state.selectedLayerIdx = state.emblem.layers.length - 1;
        clickSfx();
        applyEmblemAsAvatar();
        renderEmblemTab();
      });
    });

    // Layer list click & reorder/duplicate/delete
    bodyEl.querySelectorAll('.vas-layer-row').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-lact]')) return;
        state.selectedLayerIdx = Number(row.dataset.lidx);
        clickSfx();
        renderEmblemTab();
      });
    });

    bodyEl.querySelectorAll('[data-lact]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const act = b.dataset.lact;
        const idx = Number(b.dataset.idx);
        const arr = state.emblem.layers;
        snapshotEmblem();
        clickSfx();
        if (act === 'up' && idx < arr.length - 1) {
          [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
          state.selectedLayerIdx = idx + 1;
        } else if (act === 'down' && idx > 0) {
          [arr[idx], arr[idx - 1]] = [arr[idx - 1], arr[idx]];
          state.selectedLayerIdx = idx - 1;
        } else if (act === 'dup' && arr.length < 16) {
          const copy = { ...arr[idx], x: Math.min(95, arr[idx].x + 4), y: Math.min(95, arr[idx].y + 4) };
          arr.splice(idx + 1, 0, copy);
          state.selectedLayerIdx = idx + 1;
        } else if (act === 'del') {
          arr.splice(idx, 1);
          state.selectedLayerIdx = Math.min(idx, arr.length - 1);
        }
        applyEmblemAsAvatar();
        renderEmblemTab();
      });
    });

    // Canvas direct click-to-select + drag-to-move
    let dragging = false;
    let dragStartPt = null;
    let dragStartLayer = null;

    stageEl.addEventListener('pointerdown', (e) => {
      stageEl.focus();
      const hitG = e.target.closest('g[data-layer-idx]');
      if (hitG) {
        const hitIdx = Number(hitG.dataset.layerIdx);
        if (hitIdx !== state.selectedLayerIdx) {
          state.selectedLayerIdx = hitIdx;
          renderEmblemTab();
          return;
        }
      } else if (state.selectedLayerIdx < 0) {
        return;
      }

      const sel = state.emblem.layers[state.selectedLayerIdx];
      if (!sel) return;
      snapshotEmblem();
      dragging = true;
      dragStartPt = { x: e.clientX, y: e.clientY };
      dragStartLayer = { x: sel.x, y: sel.y };
      stageEl.setPointerCapture(e.pointerId);
    });

    stageEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const sel = state.emblem.layers[state.selectedLayerIdx];
      if (!sel) return;
      const rect = stageEl.getBoundingClientRect();
      const dx = ((e.clientX - dragStartPt.x) / rect.width) * 100;
      const dy = ((e.clientY - dragStartPt.y) / rect.height) * 100;
      sel.x = Math.round(Math.max(-10, Math.min(110, dragStartLayer.x + dx)) * 10) / 10;
      sel.y = Math.round(Math.max(-10, Math.min(110, dragStartLayer.y + dy)) * 10) / 10;
      refreshStageOnly();
    });

    stageEl.addEventListener('pointerup', () => { dragging = false; });

    // Keyboard nudging & shortcuts on canvas
    stageEl.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && state.undoStack.length) {
        e.preventDefault();
        state.redoStack.push(JSON.stringify(state.emblem));
        state.emblem = sanitizeEmblemSpec(JSON.parse(state.undoStack.pop()));
        applyEmblemAsAvatar();
        renderEmblemTab();
        return;
      }
      const sel = state.emblem.layers[state.selectedLayerIdx];
      if (!sel) return;
      const step = e.shiftKey ? 5 : 1;
      if (e.key === 'ArrowLeft') { e.preventDefault(); sel.x -= step; refreshStageOnly(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); sel.x += step; refreshStageOnly(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel.y -= step; refreshStageOnly(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); sel.y += step; refreshStageOnly(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        snapshotEmblem();
        state.emblem.layers.splice(state.selectedLayerIdx, 1);
        state.selectedLayerIdx = Math.min(state.selectedLayerIdx, state.emblem.layers.length - 1);
        applyEmblemAsAvatar();
        renderEmblemTab();
      }
    });

    // Selected layer inspector handlers
    const sel = state.emblem.layers[state.selectedLayerIdx];
    if (sel) {
      const ltext = bodyEl.querySelector('[data-ltext]');
      if (ltext) {
        ltext.addEventListener('input', () => {
          sel.t = ltext.value.toUpperCase().replace(/[^A-Z0-9!+#&_-]/g, '').slice(0, 4) || 'V';
          refreshStageOnly();
        });
      }

      bodyEl.querySelectorAll('[data-lprop]').forEach((b) => {
        b.addEventListener('click', () => {
          const p = b.dataset.lprop;
          snapshotEmblem();
          clickSfx();
          if (p === 'flipH') sel.fh = sel.fh ? 0 : 1;
          else if (p === 'flipV') sel.fv = sel.fv ? 0 : 1;
          else if (p === 'center') { sel.x = 50; sel.y = 50; }
          else if (p === 'clear-c2') sel.c2 = '';
          else if (p === 'delete') {
            state.emblem.layers.splice(state.selectedLayerIdx, 1);
            state.selectedLayerIdx = Math.min(state.selectedLayerIdx, state.emblem.layers.length - 1);
          }
          applyEmblemAsAvatar();
          renderEmblemTab();
        });
      });

      bodyEl.querySelectorAll('[data-lslider]').forEach((rng) => {
        rng.addEventListener('input', (e) => {
          const k = e.target.dataset.lslider;
          const v = Number(e.target.value);
          if (k === 'scale') {
            sel.sx = v;
            sel.sy = v;
            const sxIn = bodyEl.querySelector('[data-lslider="sx"]');
            const syIn = bodyEl.querySelector('[data-lslider="sy"]');
            if (sxIn) sxIn.value = v;
            if (syIn) syIn.value = v;
          } else {
            sel[k] = v;
          }
          const lab = bodyEl.querySelector(`[data-lval="${k}"]`);
          if (lab) {
            lab.textContent = k === 'scale' || k === 'o' ? `${Math.round(v * 100)}%` : k === 'r' ? `${v}\u00B0` : v.toFixed(2);
          }
          refreshStageOnly();
        });
      });

      bodyEl.querySelectorAll('[data-lcol]').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          const k = e.target.dataset.lcol;
          sel[k] = e.target.value;
          if (k === 'st' && (!sel.stw || sel.stw === 0)) {
            sel.stw = 2;
            const stwEl = bodyEl.querySelector('[data-lslider="stw"]');
            if (stwEl) stwEl.value = 2;
          }
          refreshStageOnly();
        });
      });

      bodyEl.querySelectorAll('[data-lswatch]').forEach((b) => {
        b.addEventListener('click', () => {
          snapshotEmblem();
          sel.c = b.dataset.lswatch;
          clickSfx();
          applyEmblemAsAvatar();
          renderEmblemTab();
        });
      });
    } else {
      // Backdrop controls
      bodyEl.querySelectorAll('[data-bgtype]').forEach((b) => {
        b.addEventListener('click', () => {
          snapshotEmblem();
          state.emblem.bgType = b.dataset.bgtype;
          clickSfx();
          applyEmblemAsAvatar();
          renderEmblemTab();
        });
      });
      bodyEl.querySelectorAll('[data-bgcol]').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          state.emblem[e.target.dataset.bgcol] = e.target.value;
          refreshStageOnly();
        });
      });
      const angEl = bodyEl.querySelector('[data-bgangle]');
      if (angEl) {
        angEl.addEventListener('input', () => {
          state.emblem.bgAngle = Number(angEl.value);
          refreshStageOnly();
        });
      }
    }
  }

  // ── TAB 4: Optional Avatar Frames ───────────────────────────────────────


  return { renderEmblemTab };
}
