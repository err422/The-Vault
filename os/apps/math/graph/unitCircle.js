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

import { getThemeColors } from './helpers.js';
import { VM_CLS } from '../app/constants.js';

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
    <div class="${VM_CLS.ucShell}">
      <div class="${VM_CLS.ucCanvasWrap}" data-role="uc-wrap">
        <canvas class="${VM_CLS.ucCanvas}" data-role="uc-canvas"></canvas>
      </div>
      <div class="${VM_CLS.ucControls}">
        <div class="${VM_CLS.ucHeader}">
          <div>
            <div class="${VM_CLS.ucAngleMain}" data-role="angle-main">45&deg; &middot; &pi;/4 rad</div>
            <div class="${VM_CLS.ucQuad}" data-role="quad-label">Quadrant I &middot; All positive</div>
          </div>
          <label class="${VM_CLS.checkRow}">
            <input type="checkbox" data-role="snap-cb" checked />
            <span>Snap special</span>
          </label>
        </div>

        <input type="range" class="${VM_CLS.range}" data-role="angle-slider" min="0" max="360" step="1" value="45" />

        <div class="${VM_CLS.ucSpecials}" data-role="special-grid"></div>

        <div class="${VM_CLS.ucRatios}" data-role="ratio-grid"></div>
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
    btn.className = VM_CLS.ucPill;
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
      <div class="${VM_CLS.ucRatioCell}">
        <span class="${VM_CLS.ucRname}" style="color:${r.color}">${r.name}</span>
        <span class="${VM_CLS.ucRexact}">${r.ex}</span>
        <span class="${VM_CLS.ucRdec}">${r.dec !== r.ex ? r.dec : ''}</span>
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

