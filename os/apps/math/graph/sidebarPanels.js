/**
 * VaultMath Studio — Interactive 2D Graph Studio & Unit Circle Visualizer
 *
 * Pure Canvas 2D High-DPI visualizers that automatically track active VaultOS
 * theme & accent tokens (Dark Obsidian, Light Alabaster, Midnight AMOLED).
 *
 * GraphStudio supports:
 *   - Multi-curve Cartesian y = f(x), Polar r = f(theta), Parametric (x(t), y(t))
 *   - Mousewheel cursor-anchored zoom, click-drag pan, pi-grid mode
 *   - Automatic parameter sliders (a, b, c, k, ...) with Play/Pause animation
 *   - Automatic clickable feature points: roots, y-intercepts, intersections, extrema
 *   - Per-curve calculus overlays: dashed f'(x), draggable tangent line, shaded integral
 *
 * UnitCircle supports:
 *   - Smooth pointer drag with magnetic snap to all 16 special angles
 *   - Color-coded cos(theta), sin(theta), tan(theta) geometry + ASTC quadrant markers
 *   - Exact fraction/radical + decimal readout for all 6 trig ratios
 */

import {
  parseExpression,
  evalReal,
  getVariables,
  formatExactScalar,
  formatDecimal
} from '../MathParser.js';
import { differentiateAst, simplifyAst } from '../MathCAS.js';

import { CURVE_PALETTE, numericalIntegral } from './helpers.js';
import { VM_CLS } from '../app/constants.js';

export function createGraphSidebarPanels(ctx) {
  const {
    state, compiledMap, onSound, curveListEl, slidersWrapEl, sliderListEl, calcWrapEl,
    evalCartesian, evalDerivative, computeFeatures, fullRefresh, ensureAnimLoop, renderCanvas,
  } = ctx;

  function renderCurveList() {
    curveListEl.innerHTML = '';
    for (const c of state.curves) {
      const comp = compiledMap.get(c.id);
      const row = document.createElement('div');
      row.className = `${VM_CLS.curveCard} ${c.id === state.selectedCurveId ? 'is-selected' : ''}`;

      const prefix = c.type === 'polar' ? 'r(\u03B8) =' : c.type === 'parametric' ? '(x, y) =' : 'y =';
      row.innerHTML = `
        <div class="${VM_CLS.curveTop}">
          <button type="button" class="${VM_CLS.curveSwatch} ${c.visible ? '' : 'is-off'}" style="--swatch:${c.color}" data-act="toggle-vis" title="Toggle visibility"></button>
          <select class="${VM_CLS.curveType}" data-act="change-type" title="Curve type">
            <option value="cartesian" ${c.type === 'cartesian' ? 'selected' : ''}>y = f(x)</option>
            <option value="polar" ${c.type === 'polar' ? 'selected' : ''}>Polar r(\u03B8)</option>
            <option value="parametric" ${c.type === 'parametric' ? 'selected' : ''}>Param (t)</option>
          </select>
          <button type="button" class="${VM_CLS.iconX}" data-act="del-curve" title="Remove curve">&times;</button>
        </div>
        <div class="${VM_CLS.curveInputRow}">
          <span class="${VM_CLS.curvePrefix}">${prefix}</span>
          <input type="text" class="${VM_CLS.curveInput}" value="${c.expr.replace(/"/g, '&quot;')}" spellcheck="false" autocomplete="off" placeholder="${c.type === 'parametric' ? 'cos(t); sin(2t)' : c.type === 'polar' ? '2*cos(3*theta)' : 'x^2 - 2'}" />
        </div>
        ${comp && comp.error && c.expr.trim() ? `<div class="${VM_CLS.curveErr}">${comp.error}</div>` : ''}
      `;

      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-act="del-curve"]')) return;
        if (state.selectedCurveId !== c.id) {
          state.selectedCurveId = c.id;
          renderCurveList();
          renderCalcPanel();
          renderCanvas();
        }
      });

      row.querySelector('[data-act="toggle-vis"]').addEventListener('click', (e) => {
        e.stopPropagation();
        c.visible = !c.visible;
        onSound();
        renderCurveList();
        computeFeatures();
        renderCanvas();
      });

      row.querySelector('[data-act="change-type"]').addEventListener('change', (e) => {
        c.type = e.target.value;
        if (c.type === 'polar' && !c.expr.includes('theta') && !c.expr.includes('t')) {
          c.expr = '3*cos(2*theta)';
        } else if (c.type === 'parametric' && !c.expr.includes(';') && !c.expr.includes(',')) {
          c.expr = '3*cos(t); 2*sin(2*t)';
        }
        onSound();
        fullRefresh();
        renderCurveList();
      });

      row.querySelector('[data-act="del-curve"]').addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.curves.length <= 1) {
          c.expr = '';
        } else {
          state.curves = state.curves.filter((x) => x.id !== c.id);
          if (state.selectedCurveId === c.id) {
            state.selectedCurveId = state.curves[0].id;
          }
        }
        onSound();
        fullRefresh();
        renderCurveList();
      });

      const input = row.querySelector('.vm-curve-input');
      input.addEventListener('input', (e) => {
        c.expr = e.target.value;
        state.selectedCurveId = c.id;
        fullRefresh();
        // Update inline error without stealing focus
        let errEl = row.querySelector('.vm-curve-err');
        const curComp = compiledMap.get(c.id);
        if (curComp && curComp.error && c.expr.trim()) {
          if (!errEl) {
            errEl = document.createElement('div');
            errEl.className = VM_CLS.curveErr;
            row.appendChild(errEl);
          }
          errEl.textContent = curComp.error;
        } else if (errEl) {
          errEl.remove();
        }
      });

      curveListEl.appendChild(row);
    }
  }

  function renderSliders() {
    const keys = Object.keys(state.params);
    if (keys.length === 0) {
      slidersWrapEl.style.display = 'none';
      return;
    }
    slidersWrapEl.style.display = '';
    sliderListEl.innerHTML = '';

    for (const k of keys) {
      const p = state.params[k];
      const item = document.createElement('div');
      item.className = VM_CLS.sliderCard;
      item.innerHTML = `
        <div class="${VM_CLS.sliderTop}">
          <span class="vm-slider-name">${k} = <strong data-role="val">${formatDecimal(p.value, 2)}</strong></span>
          <button type="button" class="${VM_CLS.miniBtn} ${p.playing ? 'is-active' : ''}" data-act="play">${p.playing ? 'Pause' : 'Play'}</button>
        </div>
        <input type="range" class="${VM_CLS.range}" min="${p.min}" max="${p.max}" step="${p.step}" value="${p.value}" />
      `;

      const rangeEl = item.querySelector('.vm-range');
      const valEl = item.querySelector('[data-role="val"]');
      const playBtn = item.querySelector('[data-act="play"]');

      rangeEl.addEventListener('input', (e) => {
        p.value = Number(e.target.value);
        valEl.textContent = formatDecimal(p.value, 2);
        computeFeatures();
        renderCanvas();
        renderCalcPanel();
      });

      playBtn.addEventListener('click', () => {
        p.playing = !p.playing;
        playBtn.textContent = p.playing ? 'Pause' : 'Play';
        playBtn.classList.toggle('is-active', p.playing);
        onSound();
        ensureAnimLoop();
      });

      sliderListEl.appendChild(item);
    }
  }

  function renderCalcPanel() {
    const sel = state.curves.find((c) => c.id === state.selectedCurveId);
    if (!sel || sel.type !== 'cartesian') {
      calcWrapEl.innerHTML = sel ? `
        <div class="${VM_CLS.graphSecHead}"><span class="${VM_CLS.secLabel}">Domain Range (t / &theta;)</span></div>
        <div class="${VM_CLS.inlinePair}">
          <label>Min <input type="number" step="0.5" class="${VM_CLS.numIn}" data-field="tMin" value="${sel.tMin}" /></label>
          <label>Max <input type="number" step="0.5" class="${VM_CLS.numIn}" data-field="tMax" value="${sel.tMax}" /></label>
        </div>
      ` : '';
      if (sel) {
        calcWrapEl.querySelectorAll('.vm-num-in').forEach((inp) => {
          inp.addEventListener('input', (e) => {
            sel[e.target.dataset.field] = Number(e.target.value);
            renderCanvas();
          });
        });
      }
      return;
    }

    const x0 = Number(sel.tangentX) || 0;
    const y0 = evalCartesian(sel.id, x0);
    const slope = evalDerivative(sel.id, x0);
    const area = sel.showIntegral
      ? numericalIntegral((x) => evalCartesian(sel.id, x), Number(sel.intA), Number(sel.intB))
      : NaN;

    calcWrapEl.innerHTML = `
      <div class="${VM_CLS.graphSecHead}">
        <span class="${VM_CLS.secLabel}">Live Calculus Overlays</span>
      </div>
      <div class="${VM_CLS.calcToggles}">
        <label class="${VM_CLS.checkRow}">
          <input type="checkbox" data-field="showDerivative" ${sel.showDerivative ? 'checked' : ''} />
          <span>Show derivative f'(x) (dashed)</span>
        </label>
        <label class="${VM_CLS.checkRow}">
          <input type="checkbox" data-field="showTangent" ${sel.showTangent ? 'checked' : ''} />
          <span>Tangent line at x&#8320;</span>
        </label>
        ${sel.showTangent ? `
          <div class="${VM_CLS.subBox}">
            <div class="${VM_CLS.inlinePair}">
              <label>x&#8320; <input type="number" step="0.25" class="${VM_CLS.numIn}" data-field="tangentX" value="${sel.tangentX}" /></label>
              <span class="${VM_CLS.monoReadout}">m = ${Number.isFinite(slope) ? formatDecimal(slope, 3) : 'undef'}</span>
            </div>
            <div class="${VM_CLS.tinyNote}">(${formatDecimal(x0, 2)}, ${Number.isFinite(y0) ? formatDecimal(y0, 3) : 'undef'}) &middot; Drag gold dot on graph</div>
          </div>
        ` : ''}
        <label class="${VM_CLS.checkRow}">
          <input type="checkbox" data-field="showIntegral" ${sel.showIntegral ? 'checked' : ''} />
          <span>Shade definite integral &int;[a, b]</span>
        </label>
        ${sel.showIntegral ? `
          <div class="${VM_CLS.subBox}">
            <div class="${VM_CLS.inlinePair}">
              <label>a <input type="number" step="0.25" class="${VM_CLS.numIn}" data-field="intA" value="${sel.intA}" /></label>
              <label>b <input type="number" step="0.25" class="${VM_CLS.numIn}" data-field="intB" value="${sel.intB}" /></label>
            </div>
            <div class="${VM_CLS.monoReadout}">Signed Area = <strong>${Number.isFinite(area) ? formatDecimal(area, 5) : 'undef'}</strong></div>
          </div>
        ` : ''}
      </div>
    `;

    calcWrapEl.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener('change', (e) => {
        sel[e.target.dataset.field] = e.target.checked;
        onSound();
        renderCalcPanel();
        renderCanvas();
      });
    });
    calcWrapEl.querySelectorAll('.vm-num-in').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        sel[e.target.dataset.field] = Number(e.target.value);
        renderCanvas();
        if (e.target.dataset.field === 'intA' || e.target.dataset.field === 'intB') {
          const newArea = numericalIntegral((x) => evalCartesian(sel.id, x), Number(sel.intA), Number(sel.intB));
          const read = calcWrapEl.querySelector('.vm-sub-box strong');
          if (read) read.textContent = Number.isFinite(newArea) ? formatDecimal(newArea, 5) : 'undef';
        }
      });
    });
  }


  return { renderCurveList, renderSliders, renderCalcPanel };
}
