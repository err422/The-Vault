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


export const CURVE_PALETTE = [
  '#38bdf8', // Sky
  '#f472b6', // Rose
  '#34d399', // Emerald
  '#fbbf24', // Amber
  '#a78bfa', // Violet
  '#fb7185'  // Coral
];

export const RESERVED_VARS = new Set(['x', 't', 'theta', 'pi', 'e', 'i', 'ans']);

export function getThemeColors(el) {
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

export function niceGridStep(span) {
  const raw = span / 8;
  const pow = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-9))));
  const norm = raw / pow;
  if (norm < 1.5) return 1 * pow;
  if (norm < 3.5) return 2 * pow;
  if (norm < 7.5) return 5 * pow;
  return 10 * pow;
}

export function formatAxisLabel(val, piMode = false) {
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

export function numericalIntegral(fn, a, b, n = 160) {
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

export function bisectRoot(fn, a, b, iters = 24) {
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

export function splitParametric(expr) {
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

