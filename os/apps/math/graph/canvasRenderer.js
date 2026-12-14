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

import {
  getThemeColors,
  niceGridStep,
  formatAxisLabel,
  numericalIntegral,
  bisectRoot,
} from './helpers.js';

export function createGraphRenderer(graphCtx) {
  const {
    containerEl, canvas, state, compiledMap, getAngleMode,
    currentScope, evalCartesian, evalDerivative,
    getCanvasSize, worldToScreen, screenToWorld,
  } = graphCtx;
  const ctx = canvas.getContext('2d');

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


  return { computeFeatures, renderCanvas };
}
