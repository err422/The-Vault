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

import { CURVE_PALETTE, RESERVED_VARS, splitParametric } from './helpers.js';
import { createGraphRenderer } from './canvasRenderer.js';
import { createGraphSidebarPanels } from './sidebarPanels.js';
import { VM_CLS } from '../app/constants.js';

export function mountGraphStudio(containerEl, opts = {}) {
  let angleMode = opts.angleMode || 'rad';
  const onSound = opts.onSound || (() => {});

  const state = {
    view: { xMin: -10, xMax: 10, yMin: -6.5, yMax: 6.5 },
    piGrid: false,
    showFeatures: true,
    nextId: 3,
    curves: [
      {
        id: 1,
        type: 'cartesian',
        expr: 'a*sin(x) + 0.25*x',
        color: CURVE_PALETTE[0],
        visible: true,
        showDerivative: false,
        showTangent: false,
        tangentX: 1,
        showIntegral: false,
        intA: 0,
        intB: 3.14,
        tMin: 0,
        tMax: 6.2832
      },
      {
        id: 2,
        type: 'cartesian',
        expr: '0.5*x^2 - 2',
        color: CURVE_PALETTE[1],
        visible: true,
        showDerivative: false,
        showTangent: false,
        tangentX: 1,
        showIntegral: false,
        intA: -2,
        intB: 2,
        tMin: 0,
        tMax: 6.2832
      }
    ],
    selectedCurveId: 1,
    scatterPoints: [],
    params: { a: { value: 1.5, min: -5, max: 5, step: 0.1, playing: false, dir: 1 } },
    features: [],
    hoveredFeature: null,
    pinnedFeature: null,
    hoverWorld: null,
    dragging: false,
    dragStart: null,
    dragViewStart: null,
    draggingTangent: false
  };

  // Build DOM layout
  containerEl.innerHTML = `
    <div class="${VM_CLS.graphShell}">
      <div class="${VM_CLS.graphSidebar}">
        <div class="${VM_CLS.graphSecHead}">
          <span class="${VM_CLS.secLabel}">Functions &amp; Curves</span>
          <button type="button" class="${VM_CLS.miniBtnAccent}" data-act="add-curve">+ Add</button>
        </div>
        <div class="${VM_CLS.curveList}" data-role="curve-list"></div>

        <div class="vm-graph-sliders-wrap" data-role="sliders-wrap" style="display:none;">
          <div class="${VM_CLS.graphSecHead}">
            <span class="${VM_CLS.secLabel}">Live Parameters</span>
          </div>
          <div class="${VM_CLS.sliderList}" data-role="slider-list"></div>
        </div>

        <div class="vm-graph-calc-wrap" data-role="calc-wrap"></div>
      </div>

      <div class="${VM_CLS.graphStage}">
        <div class="${VM_CLS.graphToolbar}">
          <div class="${VM_CLS.graphToolGroup}">
            <button type="button" class="${VM_CLS.miniBtn}" data-act="zoom-in" title="Zoom In">+</button>
            <button type="button" class="${VM_CLS.miniBtn}" data-act="zoom-out" title="Zoom Out">&minus;</button>
            <button type="button" class="${VM_CLS.miniBtn}" data-act="reset-view" title="Reset View">Reset</button>
          </div>
          <div class="${VM_CLS.graphToolGroup}">
            <button type="button" class="${VM_CLS.miniBtn}" data-act="toggle-pi" title="Toggle Pi Grid">&pi; Grid</button>
            <button type="button" class="${VM_CLS.miniBtn} is-active" data-act="toggle-features" title="Toggle Roots, Intersections &amp; Extrema">Key Points</button>
          </div>
        </div>
        <div class="${VM_CLS.canvasFrame}" data-role="canvas-frame">
          <canvas class="${VM_CLS.graphCanvas}" data-role="canvas"></canvas>
        </div>
        <div class="${VM_CLS.graphStatus}" data-role="status">
          <span>Scroll to zoom &middot; Drag to pan &middot; Click glowing dots for exact roots, extrema &amp; intersections</span>
        </div>
      </div>
    </div>
  `;

  const curveListEl = containerEl.querySelector('[data-role="curve-list"]');
  const slidersWrapEl = containerEl.querySelector('[data-role="sliders-wrap"]');
  const sliderListEl = containerEl.querySelector('[data-role="slider-list"]');
  const calcWrapEl = containerEl.querySelector('[data-role="calc-wrap"]');
  const canvasFrameEl = containerEl.querySelector('[data-role="canvas-frame"]');
  const canvas = containerEl.querySelector('[data-role="canvas"]');
  const statusEl = containerEl.querySelector('[data-role="status"]');
  const ctx = canvas.getContext('2d');

  // Compiled curve cache so dragging/animating runs at locked 60fps
  const compiledMap = new Map();

  function compileCurves() {
    compiledMap.clear();
    const discoveredParams = new Set();

    for (const c of state.curves) {
      const entry = { ok: false, error: null, ast: null, derivAst: null, astX: null, astY: null };
      const raw = String(c.expr || '').trim();
      if (!raw) {
        entry.error = 'Empty expression';
        compiledMap.set(c.id, entry);
        continue;
      }

      try {
        if (c.type === 'parametric') {
          const [ex, ey] = splitParametric(raw);
          const px = parseExpression(ex);
          const py = parseExpression(ey);
          entry.astX = px.ast;
          entry.astY = py.ast;
          entry.ok = true;
          for (const v of getVariables(px.ast)) if (!RESERVED_VARS.has(v)) discoveredParams.add(v);
          for (const v of getVariables(py.ast)) if (!RESERVED_VARS.has(v)) discoveredParams.add(v);
        } else {
          // Strip leading "y =" or "f(x) =" or "r =" gracefully
          const cleaned = raw.replace(/^(?:y|r|f\s*\(\s*x\s*\))\s*=\s*/i, '');
          const parsed = parseExpression(cleaned);
          entry.ast = parsed.ast;
          entry.ok = true;
          for (const v of getVariables(parsed.ast)) {
            if (!RESERVED_VARS.has(v)) discoveredParams.add(v);
          }
          if (c.type === 'cartesian') {
            try {
              entry.derivAst = simplifyAst(differentiateAst(parsed.ast, 'x'));
            } catch {
              entry.derivAst = null;
            }
          }
        }
      } catch (err) {
        entry.error = err.message || 'Syntax error';
      }
      compiledMap.set(c.id, entry);
    }

    // Reconcile parameter sliders
    let paramsChanged = false;
    for (const p of discoveredParams) {
      if (!state.params[p]) {
        state.params[p] = { value: 1, min: -5, max: 5, step: 0.1, playing: false, dir: 1 };
        paramsChanged = true;
      }
    }
    for (const existing of Object.keys(state.params)) {
      if (!discoveredParams.has(existing)) {
        delete state.params[existing];
        paramsChanged = true;
      }
    }
    if (paramsChanged) renderSliders();
  }

  function currentScope(extra = {}) {
    const s = {};
    for (const [k, p] of Object.entries(state.params)) s[k] = p.value;
    return Object.assign(s, extra);
  }

  function evalCartesian(curveId, x) {
    const comp = compiledMap.get(curveId);
    if (!comp || !comp.ok || !comp.ast) return NaN;
    return evalReal(comp.ast, currentScope({ x }), angleMode);
  }

  function evalDerivative(curveId, x) {
    const comp = compiledMap.get(curveId);
    if (!comp || !comp.ok) return NaN;
    if (comp.derivAst) {
      const val = evalReal(comp.derivAst, currentScope({ x }), angleMode);
      if (Number.isFinite(val)) return val;
    }
    const h = 1e-5;
    const f1 = evalCartesian(curveId, x + h);
    const f0 = evalCartesian(curveId, x - h);
    return (f1 - f0) / (2 * h);
  }

  // World <-> Canvas coordinate conversions
  function getCanvasSize() {
    const rect = canvasFrameEl.getBoundingClientRect();
    return { w: Math.max(200, Math.floor(rect.width)), h: Math.max(180, Math.floor(rect.height)) };
  }

  function worldToScreen(wx, wy, w, h) {
    const { xMin, xMax, yMin, yMax } = state.view;
    return {
      sx: ((wx - xMin) / (xMax - xMin)) * w,
      sy: h - ((wy - yMin) / (yMax - yMin)) * h
    };
  }

  function screenToWorld(sx, sy, w, h) {
    const { xMin, xMax, yMin, yMax } = state.view;
    return {
      wx: xMin + (sx / w) * (xMax - xMin),
      wy: yMin + ((h - sy) / h) * (yMax - yMin)
    };
  }


  const graphCtx = {
    containerEl,
    canvas,
    state,
    compiledMap,
    onSound,
    curveListEl,
    slidersWrapEl,
    sliderListEl,
    calcWrapEl,
    getAngleMode: () => angleMode,
    currentScope,
    evalCartesian,
    evalDerivative,
    getCanvasSize,
    worldToScreen,
    screenToWorld,
    computeFeatures: () => computeFeatures(),
    fullRefresh: () => fullRefresh(),
    ensureAnimLoop: () => ensureAnimLoop(),
    renderCanvas: () => renderCanvas(),
  };

  const { computeFeatures, renderCanvas } = createGraphRenderer(graphCtx);
  const { renderCurveList, renderSliders, renderCalcPanel } = createGraphSidebarPanels(graphCtx);

  function fullRefresh() {
    compileCurves();
    computeFeatures();
    renderCanvas();
    renderCalcPanel();
  }


  // Animation loop for playing parameter sliders
  let animRaf = null;
  let lastFrameTs = 0;

  function ensureAnimLoop() {
    const anyPlaying = Object.values(state.params).some((p) => p.playing);
    if (!anyPlaying) {
      if (animRaf) cancelAnimationFrame(animRaf);
      animRaf = null;
      return;
    }
    if (animRaf) return;
    lastFrameTs = performance.now();
    const tick = (ts) => {
      const dt = Math.min(0.05, (ts - lastFrameTs) / 1000);
      lastFrameTs = ts;
      let stillPlaying = false;
      for (const [k, p] of Object.entries(state.params)) {
        if (!p.playing) continue;
        stillPlaying = true;
        p.value += p.dir * dt * 2.2;
        if (p.value >= p.max) { p.value = p.max; p.dir = -1; }
        if (p.value <= p.min) { p.value = p.min; p.dir = 1; }
      }
      if (!stillPlaying) {
        animRaf = null;
        return;
      }
      // Update slider UI numbers smoothly without rebuilding DOM
      const cards = sliderListEl.querySelectorAll('.vm-slider-card');
      const keys = Object.keys(state.params);
      keys.forEach((k, idx) => {
        const card = cards[idx];
        if (!card) return;
        const valEl = card.querySelector('[data-role="val"]');
        const rng = card.querySelector('.vm-range');
        if (valEl) valEl.textContent = formatDecimal(state.params[k].value, 2);
        if (rng) rng.value = state.params[k].value;
      });
      computeFeatures();
      renderCanvas();
      animRaf = requestAnimationFrame(tick);
    };
    animRaf = requestAnimationFrame(tick);
  }

  // Toolbar controls
  containerEl.querySelector('[data-act="add-curve"]').addEventListener('click', () => {
    const id = state.nextId++;
    const color = CURVE_PALETTE[(id - 1) % CURVE_PALETTE.length];
    state.curves.push({
      id,
      type: 'cartesian',
      expr: '',
      color,
      visible: true,
      showDerivative: false,
      showTangent: false,
      tangentX: 0,
      showIntegral: false,
      intA: 0,
      intB: 2,
      tMin: 0,
      tMax: 6.2832
    });
    state.selectedCurveId = id;
    onSound();
    fullRefresh();
    renderCurveList();
    const inputs = curveListEl.querySelectorAll('.vm-curve-input');
    if (inputs.length) inputs[inputs.length - 1].focus();
  });

  function zoomBy(factor, cx = null, cy = null) {
    const { xMin, xMax, yMin, yMax } = state.view;
    const midX = cx !== null ? cx : (xMin + xMax) / 2;
    const midY = cy !== null ? cy : (yMin + yMax) / 2;
    state.view.xMin = midX + (xMin - midX) * factor;
    state.view.xMax = midX + (xMax - midX) * factor;
    state.view.yMin = midY + (yMin - midY) * factor;
    state.view.yMax = midY + (yMax - midY) * factor;
    computeFeatures();
    renderCanvas();
  }

  containerEl.querySelector('[data-act="zoom-in"]').addEventListener('click', () => { onSound(); zoomBy(0.75); });
  containerEl.querySelector('[data-act="zoom-out"]').addEventListener('click', () => { onSound(); zoomBy(1.33); });
  containerEl.querySelector('[data-act="reset-view"]').addEventListener('click', () => {
    onSound();
    state.view = { xMin: -10, xMax: 10, yMin: -6.5, yMax: 6.5 };
    state.pinnedFeature = null;
    computeFeatures();
    renderCanvas();
  });
  containerEl.querySelector('[data-act="toggle-pi"]').addEventListener('click', (e) => {
    onSound();
    state.piGrid = !state.piGrid;
    e.currentTarget.classList.toggle('is-active', state.piGrid);
    renderCanvas();
  });
  containerEl.querySelector('[data-act="toggle-features"]').addEventListener('click', (e) => {
    onSound();
    state.showFeatures = !state.showFeatures;
    e.currentTarget.classList.toggle('is-active', state.showFeatures);
    computeFeatures();
    renderCanvas();
  });

  // Canvas pointer interactions (zoom, pan, tangent drag, feature click)
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const { w, h } = getCanvasSize();
    const { wx, wy } = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, w, h);
    const factor = e.deltaY > 0 ? 1.14 : 0.88;
    zoomBy(factor, wx, wy);
  }, { passive: false });

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const { w, h } = getCanvasSize();

    // Check if grabbing active tangent dot first
    const sel = state.curves.find((c) => c.id === state.selectedCurveId);
    if (sel && sel.visible && sel.type === 'cartesian' && sel.showTangent) {
      const tx = Number(sel.tangentX) || 0;
      const ty = evalCartesian(sel.id, tx);
      if (Number.isFinite(ty)) {
        const pt = worldToScreen(tx, ty, w, h);
        if (Math.hypot(pt.sx - sx, pt.sy - sy) < 14) {
          state.draggingTangent = true;
          canvas.setPointerCapture(e.pointerId);
          return;
        }
      }
    }

    // Check if clicking a key feature point
    for (const fp of state.features) {
      const pt = worldToScreen(fp.x, fp.y, w, h);
      if (Math.hypot(pt.sx - sx, pt.sy - sy) < 11) {
        state.pinnedFeature = state.pinnedFeature === fp ? null : fp;
        onSound();
        renderCanvas();
        return;
      }
    }

    state.dragging = true;
    state.dragStart = { sx, sy };
    state.dragViewStart = { ...state.view };
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const { w, h } = getCanvasSize();
    const world = screenToWorld(sx, sy, w, h);
    state.hoverWorld = world;

    if (state.draggingTangent) {
      const sel = state.curves.find((c) => c.id === state.selectedCurveId);
      if (sel) {
        sel.tangentX = Number(world.wx.toFixed(3));
        renderCanvas();
        renderCalcPanel();
      }
      return;
    }

    if (state.dragging && state.dragViewStart) {
      const dxPx = sx - state.dragStart.sx;
      const dyPx = sy - state.dragStart.sy;
      const xSpan = state.dragViewStart.xMax - state.dragViewStart.xMin;
      const ySpan = state.dragViewStart.yMax - state.dragViewStart.yMin;
      const dxW = -(dxPx / w) * xSpan;
      const dyW = (dyPx / h) * ySpan;
      state.view.xMin = state.dragViewStart.xMin + dxW;
      state.view.xMax = state.dragViewStart.xMax + dxW;
      state.view.yMin = state.dragViewStart.yMin + dyW;
      state.view.yMax = state.dragViewStart.yMax + dyW;
      renderCanvas();
      return;
    }

    // Feature hover hit test
    let found = null;
    for (const fp of state.features) {
      const pt = worldToScreen(fp.x, fp.y, w, h);
      if (Math.hypot(pt.sx - sx, pt.sy - sy) < 12) {
        found = fp;
        break;
      }
    }
    if (found !== state.hoveredFeature) {
      state.hoveredFeature = found;
      canvas.style.cursor = found ? 'pointer' : 'grab';
      renderCanvas();
    }

    statusEl.innerHTML = `<span>x = ${formatDecimal(world.wx, 3)} &middot; y = ${formatDecimal(world.wy, 3)}</span>`;
  });

  canvas.addEventListener('pointerup', () => {
    if (state.dragging) {
      state.dragging = false;
      computeFeatures();
      renderCanvas();
    }
    state.draggingTangent = false;
  });

  const ro = new ResizeObserver(() => renderCanvas());
  ro.observe(canvasFrameEl);

  // Initial paint
  compileCurves();
  renderCurveList();
  renderSliders();
  computeFeatures();
  renderCalcPanel();
  renderCanvas();

  return {
    loadFromSolver(spec = {}) {
      if (!spec || !spec.expr) return;
      state.curves = [
        {
          id: 1,
          type: 'cartesian',
          expr: spec.expr,
          color: CURVE_PALETTE[0],
          visible: true,
          showDerivative: Boolean(spec.showDerivative),
          showTangent: Number.isFinite(Number(spec.tangentX)),
          tangentX: Number.isFinite(Number(spec.tangentX)) ? Number(spec.tangentX) : 1,
          showIntegral: Array.isArray(spec.integralBounds) && spec.integralBounds.length === 2,
          intA: Array.isArray(spec.integralBounds) ? Number(spec.integralBounds[0]) : 0,
          intB: Array.isArray(spec.integralBounds) ? Number(spec.integralBounds[1]) : 2,
          tMin: 0,
          tMax: 6.2832
        }
      ];
      state.nextId = 2;
      if (spec.compareExpr) {
        state.curves.push({
          id: state.nextId++,
          type: 'cartesian',
          expr: spec.compareExpr,
          color: CURVE_PALETTE[1],
          visible: true,
          showDerivative: false,
          showTangent: false,
          tangentX: 0,
          showIntegral: false,
          intA: 0,
          intB: 2,
          tMin: 0,
          tMax: 6.2832
        });
      }
      state.scatterPoints = Array.isArray(spec.points) ? spec.points : [];
      state.selectedCurveId = 1;
      state.pinnedFeature = null;

      // Auto-frame around points or integral bounds if provided
      if (state.scatterPoints.length >= 2) {
        const xs = state.scatterPoints.map((p) => p.x);
        const ys = state.scatterPoints.map((p) => p.y);
        const xPad = Math.max(2, (Math.max(...xs) - Math.min(...xs)) * 0.35);
        const yPad = Math.max(2, (Math.max(...ys) - Math.min(...ys)) * 0.35);
        state.view = {
          xMin: Math.min(...xs) - xPad,
          xMax: Math.max(...xs) + xPad,
          yMin: Math.min(...ys) - yPad,
          yMax: Math.max(...ys) + yPad
        };
      } else {
        state.view = { xMin: -10, xMax: 10, yMin: -6.5, yMax: 6.5 };
      }

      fullRefresh();
      renderCurveList();
      renderSliders();
    },
    setAngleMode(mode) {
      angleMode = mode;
      computeFeatures();
      renderCanvas();
      renderCalcPanel();
    },
    redraw() {
      renderCanvas();
    },
    destroy() {
      ro.disconnect();
      if (animRaf) cancelAnimationFrame(animRaf);
    }
  };
}

