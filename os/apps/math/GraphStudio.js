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
} from './MathParser.js';
import { differentiateAst, simplifyAst } from './MathCAS.js';

const CURVE_PALETTE = [
  '#38bdf8', // Sky
  '#f472b6', // Rose
  '#34d399', // Emerald
  '#fbbf24', // Amber
  '#a78bfa', // Violet
  '#fb7185'  // Coral
];

const RESERVED_VARS = new Set(['x', 't', 'theta', 'pi', 'e', 'i', 'ans']);

function getThemeColors(el) {
  const cs = getComputedStyle(el || document.documentElement);
  const bg = cs.getPropertyValue('--vault-window-content-bg').trim() || '#0b0f17';
  const surface = cs.getPropertyValue('--vault-surface-base').trim() || '#111827';
  const textPrimary = cs.getPropertyValue('--vault-text-primary').trim() || '#f1f5f9';
  const textSecondary = cs.getPropertyValue('--vault-text-secondary').trim() || '#94a3b8';
  const textMuted = cs.getPropertyValue('--vault-text-muted').trim() || '#64748b';
  const accent = cs.getPropertyValue('--vault-accent-primary').trim() || '#6366f1';
  const isLight = document.documentElement.dataset.theme === 'light';

  return {
    bg,
    surface,
    textPrimary,
    textSecondary,
    textMuted,
    accent,
    isLight,
    gridMinor: isLight ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255, 255, 255, 0.055)',
    gridMajor: isLight ? 'rgba(15, 23, 42, 0.13)' : 'rgba(255, 255, 255, 0.12)',
    axis: isLight ? 'rgba(15, 23, 42, 0.55)' : 'rgba(255, 255, 255, 0.42)',
    tooltipBg: isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(15, 23, 42, 0.92)',
    tooltipBorder: isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.16)'
  };
}

function niceGridStep(span) {
  const raw = span / 8;
  const pow = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-9))));
  const norm = raw / pow;
  if (norm < 1.5) return 1 * pow;
  if (norm < 3.5) return 2 * pow;
  if (norm < 7.5) return 5 * pow;
  return 10 * pow;
}

function formatAxisLabel(val, piMode = false) {
  if (Math.abs(val) < 1e-9) return '0';
  if (piMode) {
    const ratio = val / Math.PI;
    const half = Math.round(ratio * 2);
    if (Math.abs(ratio * 2 - half) < 1e-3 && half !== 0) {
      if (half === 2) return '\u03C0';
      if (half === -2) return '-\u03C0';
      if (half % 2 === 0) return `${half / 2}\u03C0`;
      if (half === 1) return '\u03C0/2';
      if (half === -1) return '-\u03C0/2';
      return `${half}\u03C0/2`;
    }
  }
  if (Math.abs(val) >= 10000 || (Math.abs(val) < 0.001 && val !== 0)) {
    return val.toExponential(1);
  }
  return Number(val.toFixed(4)).toString();
}

function numericalIntegral(fn, a, b, n = 160) {
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(b - a) < 1e-12) return 0;
  const steps = n % 2 === 0 ? n : n + 1;
  const h = (b - a) / steps;
  let sum = 0;
  for (let i = 0; i <= steps; i++) {
    const x = a + i * h;
    const y = fn(x);
    if (!Number.isFinite(y)) return NaN;
    const w = (i === 0 || i === steps) ? 1 : (i % 2 === 1 ? 4 : 2);
    sum += w * y;
  }
  return (sum * h) / 3;
}

function bisectRoot(fn, a, b, iters = 24) {
  let lo = a, hi = b;
  let fLo = fn(lo);
  if (!Number.isFinite(fLo)) return NaN;
  for (let i = 0; i < iters; i++) {
    const mid = (lo + hi) / 2;
    const fMid = fn(mid);
    if (!Number.isFinite(fMid)) return NaN;
    if (Math.abs(fMid) < 1e-10) return mid;
    if ((fLo > 0 && fMid > 0) || (fLo < 0 && fMid < 0)) {
      lo = mid;
      fLo = fMid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) / 2;
}

function splitParametric(expr) {
  // Accept "cos(t); sin(t)" or "(cos(t), sin(t))" or "cos(t), sin(t)"
  let s = String(expr || '').trim();
  if (s.startsWith('(') && s.endsWith(')')) {
    s = s.slice(1, -1).trim();
  }
  if (s.includes(';')) {
    const idx = s.indexOf(';');
    return [s.slice(0, idx).trim(), s.slice(idx + 1).trim()];
  }
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (ch === ',' && depth === 0) {
      return [s.slice(0, i).trim(), s.slice(i + 1).trim()];
    }
  }
  return [s, '0'];
}

// ═══════════════════════════════════════════════════════════════════════════
// 1. INTERACTIVE 2D GRAPH STUDIO
// ═══════════════════════════════════════════════════════════════════════════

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
    <div class="vm-graph-shell">
      <div class="vm-graph-sidebar">
        <div class="vm-graph-sec-head">
          <span class="vm-sec-label">Functions &amp; Curves</span>
          <button type="button" class="vm-mini-btn vm-accent-btn" data-act="add-curve">+ Add</button>
        </div>
        <div class="vm-curve-list" data-role="curve-list"></div>

        <div class="vm-graph-sliders-wrap" data-role="sliders-wrap" style="display:none;">
          <div class="vm-graph-sec-head">
            <span class="vm-sec-label">Live Parameters</span>
          </div>
          <div class="vm-slider-list" data-role="slider-list"></div>
        </div>

        <div class="vm-graph-calc-wrap" data-role="calc-wrap"></div>
      </div>

      <div class="vm-graph-stage">
        <div class="vm-graph-toolbar">
          <div class="vm-graph-tool-group">
            <button type="button" class="vm-mini-btn" data-act="zoom-in" title="Zoom In">+</button>
            <button type="button" class="vm-mini-btn" data-act="zoom-out" title="Zoom Out">&minus;</button>
            <button type="button" class="vm-mini-btn" data-act="reset-view" title="Reset View">Reset</button>
          </div>
          <div class="vm-graph-tool-group">
            <button type="button" class="vm-mini-btn" data-act="toggle-pi" title="Toggle Pi Grid">&pi; Grid</button>
            <button type="button" class="vm-mini-btn is-active" data-act="toggle-features" title="Toggle Roots, Intersections &amp; Extrema">Key Points</button>
          </div>
        </div>
        <div class="vm-canvas-frame" data-role="canvas-frame">
          <canvas class="vm-graph-canvas" data-role="canvas"></canvas>
        </div>
        <div class="vm-graph-status" data-role="status">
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

  function computeFeatures() {
    const pts = [];
    if (!state.showFeatures) {
      state.features = pts;
      return;
    }
    const { xMin, xMax, yMin, yMax } = state.view;
    const activeCart = state.curves.filter((c) => {
      const comp = compiledMap.get(c.id);
      return c.visible && c.type === 'cartesian' && comp && comp.ok;
    });

    const samples = 140;
    const dx = (xMax - xMin) / samples;
    const ySpan = yMax - yMin;

    const addUnique = (pt) => {
      if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;
      if (pt.x < xMin - dx || pt.x > xMax + dx || pt.y < yMin - ySpan * 0.15 || pt.y > yMax + ySpan * 0.15) return;
      const dup = pts.find((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < (xMax - xMin) * 0.015 && p.kind === pt.kind);
      if (!dup) pts.push(pt);
    };

    for (const c of activeCart) {
      const fn = (x) => evalCartesian(c.id, x);
      const dfn = (x) => evalDerivative(c.id, x);

      // Y-intercept
      if (xMin <= 0 && xMax >= 0) {
        const y0 = fn(0);
        if (Number.isFinite(y0)) {
          addUnique({ kind: 'Y-Intercept', x: 0, y: y0, color: c.color, curveId: c.id });
        }
      }

      let prevX = xMin;
      let prevY = fn(prevX);
      let prevD = dfn(prevX);

      for (let i = 1; i <= samples; i++) {
        const curX = xMin + i * dx;
        const curY = fn(curX);
        const curD = dfn(curX);

        // Root detection
        if (Number.isFinite(prevY) && Number.isFinite(curY)) {
          if (Math.abs(curY) < 1e-7) {
            addUnique({ kind: 'Root', x: curX, y: 0, color: c.color, curveId: c.id });
          } else if ((prevY > 0 && curY < 0) || (prevY < 0 && curY > 0)) {
            if (Math.abs(curY - prevY) < ySpan * 3) {
              const rx = bisectRoot(fn, prevX, curX, 20);
              const ry = fn(rx);
              if (Number.isFinite(rx) && Math.abs(ry) < ySpan * 0.1) {
                addUnique({ kind: 'Root', x: rx, y: 0, color: c.color, curveId: c.id });
              }
            }
          }
        }

        // Local extremum detection (f'(x) sign flip)
        if (Number.isFinite(prevD) && Number.isFinite(curD)) {
          if ((prevD > 0 && curD < 0) || (prevD < 0 && curD > 0)) {
            const ex = bisectRoot(dfn, prevX, curX, 18);
            const ey = fn(ex);
            if (Number.isFinite(ex) && Number.isFinite(ey)) {
              const kind = prevD > 0 ? 'Local Max' : 'Local Min';
              addUnique({ kind, x: ex, y: ey, color: c.color, curveId: c.id });
            }
          }
        }

        prevX = curX;
        prevY = curY;
        prevD = curD;
      }
    }

    // Pairwise intersections
    for (let i = 0; i < activeCart.length; i++) {
      for (let j = i + 1; j < activeCart.length; j++) {
        const c1 = activeCart[i];
        const c2 = activeCart[j];
        const diff = (x) => evalCartesian(c1.id, x) - evalCartesian(c2.id, x);
        let prevX = xMin;
        let prevDiff = diff(prevX);
        for (let k = 1; k <= samples; k++) {
          const curX = xMin + k * dx;
          const curDiff = diff(curX);
          if (Number.isFinite(prevDiff) && Number.isFinite(curDiff)) {
            if ((prevDiff > 0 && curDiff < 0) || (prevDiff < 0 && curDiff > 0)) {
              if (Math.abs(curDiff - prevDiff) < ySpan * 3) {
                const ix = bisectRoot(diff, prevX, curX, 20);
                const iy = evalCartesian(c1.id, ix);
                if (Number.isFinite(ix) && Number.isFinite(iy)) {
                  addUnique({ kind: 'Intersection', x: ix, y: iy, color: '#ffffff', curveId: c1.id });
                }
              }
            }
          }
          prevX = curX;
          prevDiff = curDiff;
        }
      }
    }

    state.features = pts.slice(0, 48);
  }

  function renderCanvas() {
    const { w, h } = getCanvasSize();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const theme = getThemeColors(containerEl);
    const { xMin, xMax, yMin, yMax } = state.view;

    // Background fill
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, w, h);

    // Grid lines
    const xStep = state.piGrid ? Math.PI / 2 : niceGridStep(xMax - xMin);
    const yStep = niceGridStep(yMax - yMin);

    // Minor grid
    ctx.strokeStyle = theme.gridMinor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const xMinor = xStep / 2;
    const yMinor = yStep / 2;
    for (let x = Math.floor(xMin / xMinor) * xMinor; x <= xMax; x += xMinor) {
      const { sx } = worldToScreen(x, 0, w, h);
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
    }
    for (let y = Math.floor(yMin / yMinor) * yMinor; y <= yMax; y += yMinor) {
      const { sy } = worldToScreen(0, y, w, h);
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
    }
    ctx.stroke();

    // Major grid
    ctx.strokeStyle = theme.gridMajor;
    ctx.beginPath();
    for (let x = Math.floor(xMin / xStep) * xStep; x <= xMax; x += xStep) {
      const { sx } = worldToScreen(x, 0, w, h);
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
    }
    for (let y = Math.floor(yMin / yStep) * yStep; y <= yMax; y += yStep) {
      const { sy } = worldToScreen(0, y, w, h);
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
    }
    ctx.stroke();

    // Axes
    const origin = worldToScreen(0, 0, w, h);
    ctx.strokeStyle = theme.axis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (origin.sy >= 0 && origin.sy <= h) {
      ctx.moveTo(0, origin.sy);
      ctx.lineTo(w, origin.sy);
    }
    if (origin.sx >= 0 && origin.sx <= w) {
      ctx.moveTo(origin.sx, 0);
      ctx.lineTo(origin.sx, h);
    }
    ctx.stroke();

    // Axis tick labels
    ctx.fillStyle = theme.textMuted;
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const xAxisLabelY = Math.min(Math.max(origin.sy + 5, 4), h - 18);
    for (let x = Math.floor(xMin / xStep) * xStep; x <= xMax; x += xStep) {
      if (Math.abs(x) < xStep * 0.05) continue;
      const { sx } = worldToScreen(x, 0, w, h);
      if (sx > 18 && sx < w - 18) {
        ctx.fillText(formatAxisLabel(x, state.piGrid), sx, xAxisLabelY);
      }
    }

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const yAxisLabelX = Math.min(Math.max(origin.sx - 6, 36), w - 6);
    for (let y = Math.floor(yMin / yStep) * yStep; y <= yMax; y += yStep) {
      if (Math.abs(y) < yStep * 0.05) continue;
      const { sy } = worldToScreen(0, y, w, h);
      if (sy > 12 && sy < h - 12) {
        ctx.fillText(formatAxisLabel(y, false), yAxisLabelX, sy);
      }
    }

    // Draw Shaded Definite Integrals FIRST so curves sit cleanly on top
    for (const c of state.curves) {
      if (!c.visible || c.type !== 'cartesian' || !c.showIntegral) continue;
      const comp = compiledMap.get(c.id);
      if (!comp || !comp.ok) continue;
      const a = Number(c.intA);
      const b = Number(c.intB);
      if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(b - a) < 1e-9) continue;

      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      const steps = 140;
      const step = (hi - lo) / steps;
      const baseZero = worldToScreen(lo, 0, w, h);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(baseZero.sx, baseZero.sy);
      for (let i = 0; i <= steps; i++) {
        const wx = lo + i * step;
        const wy = evalCartesian(c.id, wx);
        if (!Number.isFinite(wy)) continue;
        const clampedY = Math.max(yMin - (yMax - yMin), Math.min(yMax + (yMax - yMin), wy));
        const pt = worldToScreen(wx, clampedY, w, h);
        ctx.lineTo(pt.sx, pt.sy);
      }
      const endZero = worldToScreen(hi, 0, w, h);
      ctx.lineTo(endZero.sx, endZero.sy);
      ctx.closePath();
      ctx.fillStyle = c.color + '33';
      ctx.fill();
      ctx.strokeStyle = c.color + '88';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    // Draw Curves
    const ySpan = yMax - yMin;
    for (const c of state.curves) {
      if (!c.visible) continue;
      const comp = compiledMap.get(c.id);
      if (!comp || !comp.ok) continue;

      ctx.save();
      ctx.strokeStyle = c.color;
      ctx.lineWidth = c.id === state.selectedCurveId ? 2.5 : 1.9;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();

      if (c.type === 'cartesian') {
        const pxStep = Math.max(1, Math.floor(w / 450));
        let penDown = false;
        let prevSy = 0;
        for (let sx = 0; sx <= w; sx += pxStep) {
          const { wx } = screenToWorld(sx, 0, w, h);
          const wy = evalCartesian(c.id, wx);
          if (!Number.isFinite(wy) || Math.abs(wy) > ySpan * 80) {
            penDown = false;
            continue;
          }
          const { sy } = worldToScreen(wx, wy, w, h);
          // Break asymptote vertical jumps
          if (penDown && Math.abs(sy - prevSy) > h * 0.9) {
            penDown = false;
          }
          if (!penDown) {
            ctx.moveTo(sx, sy);
            penDown = true;
          } else {
            ctx.lineTo(sx, sy);
          }
          prevSy = sy;
        }
        ctx.stroke();

        // Optional Derivative dashed curve f'(x)
        if (c.showDerivative) {
          ctx.save();
          ctx.strokeStyle = c.color;
          ctx.globalAlpha = 0.72;
          ctx.setLineDash([6, 4]);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          let dPen = false;
          let dPrevSy = 0;
          for (let sx = 0; sx <= w; sx += 2) {
            const { wx } = screenToWorld(sx, 0, w, h);
            const dy = evalDerivative(c.id, wx);
            if (!Number.isFinite(dy) || Math.abs(dy) > ySpan * 60) {
              dPen = false;
              continue;
            }
            const { sy } = worldToScreen(wx, dy, w, h);
            if (dPen && Math.abs(sy - dPrevSy) > h * 0.85) dPen = false;
            if (!dPen) { ctx.moveTo(sx, sy); dPen = true; }
            else ctx.lineTo(sx, sy);
            dPrevSy = sy;
          }
          ctx.stroke();
          ctx.restore();
        }

        // Optional Tangent Line at tangentX
        if (c.showTangent) {
          const x0 = Number(c.tangentX) || 0;
          const y0 = evalCartesian(c.id, x0);
          const slope = evalDerivative(c.id, x0);
          if (Number.isFinite(y0) && Number.isFinite(slope)) {
            const pL = worldToScreen(xMin, y0 + slope * (xMin - x0), w, h);
            const pR = worldToScreen(xMax, y0 + slope * (xMax - x0), w, h);
            const p0 = worldToScreen(x0, y0, w, h);

            ctx.save();
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 1.75;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(pL.sx, pL.sy);
            ctx.lineTo(pR.sx, pR.sy);
            ctx.stroke();
            ctx.setLineDash([]);

            // Draggable tangent handle
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(p0.sx, p0.sy, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = theme.bg;
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }
        }
      } else if (c.type === 'polar') {
        const tMin = Number.isFinite(Number(c.tMin)) ? Number(c.tMin) : 0;
        const tMax = Number.isFinite(Number(c.tMax)) ? Number(c.tMax) : Math.PI * 2;
        const steps = 420;
        let penDown = false;
        for (let i = 0; i <= steps; i++) {
          const th = tMin + (i / steps) * (tMax - tMin);
          const scope = currentScope({ theta: th, t: th, x: th });
          const r = evalReal(comp.ast, scope, 'rad');
          if (!Number.isFinite(r) || Math.abs(r) > 1e5) { penDown = false; continue; }
          const wx = r * Math.cos(th);
          const wy = r * Math.sin(th);
          const { sx, sy } = worldToScreen(wx, wy, w, h);
          if (!penDown) { ctx.moveTo(sx, sy); penDown = true; }
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      } else if (c.type === 'parametric') {
        const tMin = Number.isFinite(Number(c.tMin)) ? Number(c.tMin) : 0;
        const tMax = Number.isFinite(Number(c.tMax)) ? Number(c.tMax) : Math.PI * 2;
        const steps = 420;
        let penDown = false;
        for (let i = 0; i <= steps; i++) {
          const t = tMin + (i / steps) * (tMax - tMin);
          const scope = currentScope({ t, theta: t, x: t });
          const wx = evalReal(comp.astX, scope, 'rad');
          const wy = evalReal(comp.astY, scope, 'rad');
          if (!Number.isFinite(wx) || !Number.isFinite(wy)) { penDown = false; continue; }
          const { sx, sy } = worldToScreen(wx, wy, w, h);
          if (!penDown) { ctx.moveTo(sx, sy); penDown = true; }
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Optional scatter data points (e.g. from Linear Regression)
    if (state.scatterPoints.length > 0) {
      ctx.save();
      for (const pt of state.scatterPoints) {
        const { sx, sy } = worldToScreen(pt.x, pt.y, w, h);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = theme.bg;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Key feature points (roots, y-intercepts, intersections, extrema)
    if (state.showFeatures) {
      for (const fp of state.features) {
        const { sx, sy } = worldToScreen(fp.x, fp.y, w, h);
        const isActive = state.hoveredFeature === fp || state.pinnedFeature === fp;
        ctx.save();
        ctx.fillStyle = fp.kind === 'Intersection' ? theme.textPrimary : fp.color;
        ctx.beginPath();
        ctx.arc(sx, sy, isActive ? 5.5 : 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = theme.bg;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Tooltip callout for hovered or pinned feature point
    const activePt = state.hoveredFeature || state.pinnedFeature;
    if (activePt) {
      const { sx, sy } = worldToScreen(activePt.x, activePt.y, w, h);
      const label = `${activePt.kind}: (${formatDecimal(activePt.x, 3)}, ${formatDecimal(activePt.y, 3)})`;
      ctx.save();
      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      const tw = ctx.measureText(label).width + 16;
      const th = 24;
      const bx = Math.min(Math.max(sx - tw / 2, 8), w - tw - 8);
      const by = sy > 36 ? sy - th - 10 : sy + 12;

      ctx.fillStyle = theme.tooltipBg;
      ctx.strokeStyle = theme.tooltipBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, th, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = theme.textPrimary;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + tw / 2, by + th / 2);
      ctx.restore();
    }

    ctx.restore();
  }

  function fullRefresh() {
    compileCurves();
    computeFeatures();
    renderCanvas();
    renderCalcPanel();
  }

  function renderCurveList() {
    curveListEl.innerHTML = '';
    for (const c of state.curves) {
      const comp = compiledMap.get(c.id);
      const row = document.createElement('div');
      row.className = `vm-curve-card ${c.id === state.selectedCurveId ? 'is-selected' : ''}`;

      const prefix = c.type === 'polar' ? 'r(\u03B8) =' : c.type === 'parametric' ? '(x, y) =' : 'y =';
      row.innerHTML = `
        <div class="vm-curve-top">
          <button type="button" class="vm-curve-swatch ${c.visible ? '' : 'is-off'}" style="--swatch:${c.color}" data-act="toggle-vis" title="Toggle visibility"></button>
          <select class="vm-curve-type" data-act="change-type" title="Curve type">
            <option value="cartesian" ${c.type === 'cartesian' ? 'selected' : ''}>y = f(x)</option>
            <option value="polar" ${c.type === 'polar' ? 'selected' : ''}>Polar r(\u03B8)</option>
            <option value="parametric" ${c.type === 'parametric' ? 'selected' : ''}>Param (t)</option>
          </select>
          <button type="button" class="vm-icon-x" data-act="del-curve" title="Remove curve">&times;</button>
        </div>
        <div class="vm-curve-input-row">
          <span class="vm-curve-prefix">${prefix}</span>
          <input type="text" class="vm-curve-input" value="${c.expr.replace(/"/g, '&quot;')}" spellcheck="false" autocomplete="off" placeholder="${c.type === 'parametric' ? 'cos(t); sin(2t)' : c.type === 'polar' ? '2*cos(3*theta)' : 'x^2 - 2'}" />
        </div>
        ${comp && comp.error && c.expr.trim() ? `<div class="vm-curve-err">${comp.error}</div>` : ''}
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
            errEl.className = 'vm-curve-err';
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
      item.className = 'vm-slider-card';
      item.innerHTML = `
        <div class="vm-slider-top">
          <span class="vm-slider-name">${k} = <strong data-role="val">${formatDecimal(p.value, 2)}</strong></span>
          <button type="button" class="vm-mini-btn ${p.playing ? 'is-active' : ''}" data-act="play">${p.playing ? 'Pause' : 'Play'}</button>
        </div>
        <input type="range" class="vm-range" min="${p.min}" max="${p.max}" step="${p.step}" value="${p.value}" />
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
        <div class="vm-graph-sec-head"><span class="vm-sec-label">Domain Range (t / &theta;)</span></div>
        <div class="vm-inline-pair">
          <label>Min <input type="number" step="0.5" class="vm-num-in" data-field="tMin" value="${sel.tMin}" /></label>
          <label>Max <input type="number" step="0.5" class="vm-num-in" data-field="tMax" value="${sel.tMax}" /></label>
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
      <div class="vm-graph-sec-head">
        <span class="vm-sec-label">Live Calculus Overlays</span>
      </div>
      <div class="vm-calc-toggles">
        <label class="vm-check-row">
          <input type="checkbox" data-field="showDerivative" ${sel.showDerivative ? 'checked' : ''} />
          <span>Show derivative f'(x) (dashed)</span>
        </label>
        <label class="vm-check-row">
          <input type="checkbox" data-field="showTangent" ${sel.showTangent ? 'checked' : ''} />
          <span>Tangent line at x&#8320;</span>
        </label>
        ${sel.showTangent ? `
          <div class="vm-sub-box">
            <div class="vm-inline-pair">
              <label>x&#8320; <input type="number" step="0.25" class="vm-num-in" data-field="tangentX" value="${sel.tangentX}" /></label>
              <span class="vm-mono-readout">m = ${Number.isFinite(slope) ? formatDecimal(slope, 3) : 'undef'}</span>
            </div>
            <div class="vm-tiny-note">(${formatDecimal(x0, 2)}, ${Number.isFinite(y0) ? formatDecimal(y0, 3) : 'undef'}) &middot; Drag gold dot on graph</div>
          </div>
        ` : ''}
        <label class="vm-check-row">
          <input type="checkbox" data-field="showIntegral" ${sel.showIntegral ? 'checked' : ''} />
          <span>Shade definite integral &int;[a, b]</span>
        </label>
        ${sel.showIntegral ? `
          <div class="vm-sub-box">
            <div class="vm-inline-pair">
              <label>a <input type="number" step="0.25" class="vm-num-in" data-field="intA" value="${sel.intA}" /></label>
              <label>b <input type="number" step="0.25" class="vm-num-in" data-field="intB" value="${sel.intB}" /></label>
            </div>
            <div class="vm-mono-readout">Signed Area = <strong>${Number.isFinite(area) ? formatDecimal(area, 5) : 'undef'}</strong></div>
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

// ═══════════════════════════════════════════════════════════════════════════
// 2. INTERACTIVE UNIT CIRCLE VISUALIZER
// ═══════════════════════════════════════════════════════════════════════════

const SPECIAL_ANGLES = [
  { deg: 0, radLabel: '0', cosEx: '1', sinEx: '0', tanEx: '0' },
  { deg: 30, radLabel: '\u03C0/6', cosEx: '\u221A3/2', sinEx: '1/2', tanEx: '\u221A3/3' },
  { deg: 45, radLabel: '\u03C0/4', cosEx: '\u221A2/2', sinEx: '\u221A2/2', tanEx: '1' },
  { deg: 60, radLabel: '\u03C0/3', cosEx: '1/2', sinEx: '\u221A3/2', tanEx: '\u221A3' },
  { deg: 90, radLabel: '\u03C0/2', cosEx: '0', sinEx: '1', tanEx: 'Undefined' },
  { deg: 120, radLabel: '2\u03C0/3', cosEx: '-1/2', sinEx: '\u221A3/2', tanEx: '-\u221A3' },
  { deg: 135, radLabel: '3\u03C0/4', cosEx: '-\u221A2/2', sinEx: '\u221A2/2', tanEx: '-1' },
  { deg: 150, radLabel: '5\u03C0/6', cosEx: '-\u221A3/2', sinEx: '1/2', tanEx: '-\u221A3/3' },
  { deg: 180, radLabel: '\u03C0', cosEx: '-1', sinEx: '0', tanEx: '0' },
  { deg: 210, radLabel: '7\u03C0/6', cosEx: '-\u221A3/2', sinEx: '-1/2', tanEx: '\u221A3/3' },
  { deg: 225, radLabel: '5\u03C0/4', cosEx: '-\u221A2/2', sinEx: '-\u221A2/2', tanEx: '1' },
  { deg: 240, radLabel: '4\u03C0/3', cosEx: '-1/2', sinEx: '-\u221A3/2', tanEx: '\u221A3' },
  { deg: 270, radLabel: '3\u03C0/2', cosEx: '0', sinEx: '-1', tanEx: 'Undefined' },
  { deg: 300, radLabel: '5\u03C0/3', cosEx: '1/2', sinEx: '-\u221A3/2', tanEx: '-\u221A3' },
  { deg: 315, radLabel: '7\u03C0/4', cosEx: '\u221A2/2', sinEx: '-\u221A2/2', tanEx: '-1' },
  { deg: 330, radLabel: '11\u03C0/6', cosEx: '\u221A3/2', sinEx: '-1/2', tanEx: '-\u221A3/3' }
];

export function mountUnitCircle(containerEl, opts = {}) {
  const onSound = opts.onSound || (() => {});
  let angleDeg = 45;
  let snapSpecial = true;
  let dragging = false;

  containerEl.innerHTML = `
    <div class="vm-uc-shell">
      <div class="vm-uc-canvas-wrap" data-role="uc-wrap">
        <canvas class="vm-uc-canvas" data-role="uc-canvas"></canvas>
      </div>
      <div class="vm-uc-controls">
        <div class="vm-uc-header">
          <div>
            <div class="vm-uc-angle-main" data-role="angle-main">45&deg; &middot; &pi;/4 rad</div>
            <div class="vm-uc-quad" data-role="quad-label">Quadrant I &middot; All positive</div>
          </div>
          <label class="vm-check-row">
            <input type="checkbox" data-role="snap-cb" checked />
            <span>Snap special</span>
          </label>
        </div>

        <input type="range" class="vm-range" data-role="angle-slider" min="0" max="360" step="1" value="45" />

        <div class="vm-uc-specials" data-role="special-grid"></div>

        <div class="vm-uc-ratios" data-role="ratio-grid"></div>
      </div>
    </div>
  `;

  const wrapEl = containerEl.querySelector('[data-role="uc-wrap"]');
  const canvas = containerEl.querySelector('[data-role="uc-canvas"]');
  const ctx = canvas.getContext('2d');
  const angleMainEl = containerEl.querySelector('[data-role="angle-main"]');
  const quadLabelEl = containerEl.querySelector('[data-role="quad-label"]');
  const snapCb = containerEl.querySelector('[data-role="snap-cb"]');
  const sliderEl = containerEl.querySelector('[data-role="angle-slider"]');
  const specialGridEl = containerEl.querySelector('[data-role="special-grid"]');
  const ratioGridEl = containerEl.querySelector('[data-role="ratio-grid"]');

  // Build quick-jump special angle buttons
  SPECIAL_ANGLES.forEach((sa) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vm-uc-pill';
    btn.dataset.deg = String(sa.deg);
    btn.textContent = `${sa.deg}\u00B0`;
    btn.title = `${sa.deg}\u00B0 = ${sa.radLabel} rad`;
    btn.addEventListener('click', () => {
      angleDeg = sa.deg;
      onSound();
      updateAll();
    });
    specialGridEl.appendChild(btn);
  });

  function normDeg(d) {
    let v = ((d % 360) + 360) % 360;
    if (Math.abs(v - 360) < 1e-6) v = 0;
    return v;
  }

  function findSpecial(d) {
    const n = normDeg(d);
    return SPECIAL_ANGLES.find((sa) => Math.abs(sa.deg - n) < 0.25) || null;
  }

  function quadrantInfo(d) {
    const n = normDeg(d);
    if (n === 0 || n === 90 || n === 180 || n === 270) return 'Quadrantal Axis';
    if (n < 90) return 'Quadrant I \u00B7 All trig ratios positive (A)';
    if (n < 180) return 'Quadrant II \u00B7 Sine & Csc positive (S)';
    if (n < 270) return 'Quadrant III \u00B7 Tan & Cot positive (T)';
    return 'Quadrant IV \u00B7 Cosine & Sec positive (C)';
  }

  function renderReadout() {
    const n = normDeg(angleDeg);
    const rad = (n * Math.PI) / 180;
    const sp = findSpecial(n);
    const radExact = sp ? sp.radLabel : formatExactScalar(rad).pretty;
    angleMainEl.textContent = `${formatDecimal(n, 1)}\u00B0 \u00B7 ${radExact} rad`;
    quadLabelEl.textContent = quadrantInfo(n);
    sliderEl.value = Math.round(n);

    specialGridEl.querySelectorAll('.vm-uc-pill').forEach((b) => {
      b.classList.toggle('is-active', Number(b.dataset.deg) === Math.round(n));
    });

    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const cosClean = Math.abs(c) < 1e-10 ? 0 : c;
    const sinClean = Math.abs(s) < 1e-10 ? 0 : s;
    const tanVal = cosClean === 0 ? NaN : sinClean / cosClean;
    const cscVal = sinClean === 0 ? NaN : 1 / sinClean;
    const secVal = cosClean === 0 ? NaN : 1 / cosClean;
    const cotVal = sinClean === 0 ? NaN : cosClean / sinClean;

    const fmtRatio = (val, spEx) => {
      if (!Number.isFinite(val)) return { ex: 'Undefined', dec: 'Undefined' };
      const ex = spEx || formatExactScalar(val).pretty;
      return { ex, dec: formatDecimal(val, 4) };
    };

    const ratios = [
      { name: 'sin(\u03B8)', color: '#f472b6', ...fmtRatio(sinClean, sp?.sinEx) },
      { name: 'cos(\u03B8)', color: '#38bdf8', ...fmtRatio(cosClean, sp?.cosEx) },
      { name: 'tan(\u03B8)', color: '#fbbf24', ...fmtRatio(tanVal, sp?.tanEx) },
      { name: 'csc(\u03B8)', color: '#f472b6', ...fmtRatio(cscVal, null) },
      { name: 'sec(\u03B8)', color: '#38bdf8', ...fmtRatio(secVal, null) },
      { name: 'cot(\u03B8)', color: '#fbbf24', ...fmtRatio(cotVal, null) }
    ];

    ratioGridEl.innerHTML = ratios.map((r) => `
      <div class="vm-uc-ratio-cell">
        <span class="vm-uc-rname" style="color:${r.color}">${r.name}</span>
        <span class="vm-uc-rexact">${r.ex}</span>
        <span class="vm-uc-rdec">${r.dec !== r.ex ? r.dec : ''}</span>
      </div>
    `).join('');
  }

  function renderCircle() {
    const rect = wrapEl.getBoundingClientRect();
    const size = Math.max(220, Math.min(Math.floor(rect.width), Math.floor(rect.height || rect.width), 380));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.floor(size * dpr) || canvas.height !== Math.floor(size * dpr)) {
      canvas.width = Math.floor(size * dpr);
      canvas.height = Math.floor(size * dpr);
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    const theme = getThemeColors(containerEl);

    const cx = size / 2;
    const cy = size / 2;
    const R = size * 0.36;

    ctx.clearRect(0, 0, size, size);

    // Subtle quadrant ASTC markers
    ctx.font = '700 11px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = theme.textMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('I · All +', cx + R * 0.56, cy - R * 0.56);
    ctx.fillText('II · Sin +', cx - R * 0.56, cy - R * 0.56);
    ctx.fillText('III · Tan +', cx - R * 0.56, cy + R * 0.56);
    ctx.fillText('IV · Cos +', cx + R * 0.56, cy + R * 0.56);

    // Axes
    ctx.strokeStyle = theme.axis;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(16, cy);
    ctx.lineTo(size - 16, cy);
    ctx.moveTo(cx, 16);
    ctx.lineTo(cx, size - 16);
    ctx.stroke();

    // Unit circle ring
    ctx.strokeStyle = theme.gridMajor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    // Special angle tick dots around circumference
    for (const sa of SPECIAL_ANGLES) {
      const a = (sa.deg * Math.PI) / 180;
      const dx = cx + Math.cos(a) * R;
      const dy = cy - Math.sin(a) * R;
      ctx.fillStyle = theme.textMuted;
      ctx.beginPath();
      ctx.arc(dx, dy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    const rad = (normDeg(angleDeg) * Math.PI) / 180;
    const px = cx + Math.cos(rad) * R;
    const py = cy - Math.sin(rad) * R;

    // Swept angle sector
    ctx.fillStyle = theme.accent + '26';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R * 0.28, 0, -rad, true);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.28, 0, -rad, true);
    ctx.stroke();

    // Cosine leg (horizontal, sky blue)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(px, cy);
    ctx.stroke();

    // Sine leg (vertical, rose)
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, cy);
    ctx.lineTo(px, py);
    ctx.stroke();

    // Tangent segment on x = 1 if finite and on-canvas
    const cosV = Math.cos(rad);
    if (Math.abs(cosV) > 0.14) {
      const tanV = Math.tan(rad);
      const clampedTan = Math.max(-1.45, Math.min(1.45, tanV));
      const tx = cx + R;
      const ty = cy - clampedTan * R;
      ctx.save();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(tx, cy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
    }

    // Radius hypotenuse vector
    ctx.strokeStyle = theme.textPrimary;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(px, py);
    ctx.stroke();

    // Draggable terminal point
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Coordinate callout next to point
    const sp = findSpecial(angleDeg);
    const coordStr = sp
      ? `(${sp.cosEx}, ${sp.sinEx})`
      : `(${formatDecimal(Math.cos(rad), 2)}, ${formatDecimal(Math.sin(rad), 2)})`;
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    const lx = cx + Math.cos(rad) * (R + 28);
    const ly = cy - Math.sin(rad) * (R + 22);
    ctx.fillStyle = theme.textPrimary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(coordStr, Math.min(Math.max(lx, 44), size - 44), Math.min(Math.max(ly, 14), size - 14));

    ctx.restore();
  }

  function updateAll() {
    renderReadout();
    renderCircle();
  }

  function setAngleFromPointer(e) {
    const rect = canvas.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dx = e.clientX - rect.left - cx;
    const dy = -(e.clientY - rect.top - cy);
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (deg < 0) deg += 360;

    if (snapSpecial) {
      let best = null;
      let bestDist = 7;
      for (const sa of SPECIAL_ANGLES) {
        const diff = Math.min(Math.abs(deg - sa.deg), 360 - Math.abs(deg - sa.deg));
        if (diff < bestDist) {
          bestDist = diff;
          best = sa.deg;
        }
      }
      if (best !== null) deg = best;
    }
    angleDeg = deg;
    updateAll();
  }

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
    setAngleFromPointer(e);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    setAngleFromPointer(e);
  });
  canvas.addEventListener('pointerup', () => { dragging = false; });

  sliderEl.addEventListener('input', (e) => {
    angleDeg = Number(e.target.value);
    updateAll();
  });
  snapCb.addEventListener('change', (e) => {
    snapSpecial = e.target.checked;
    onSound();
  });

  const ro = new ResizeObserver(() => renderCircle());
  ro.observe(wrapEl);
  updateAll();

  return {
    redraw() { renderCircle(); },
    destroy() { ro.disconnect(); }
  };
}
