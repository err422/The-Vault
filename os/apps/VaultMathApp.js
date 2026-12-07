/**
 * VaultMath Studio — Student Algebra, Trigonometry & Early Calculus Workbench
 *
 * Standalone educational math app for VaultOS featuring:
 *   - Smart CAS Solver (Algebra, Inequalities, Abs, Complex, Trig, Calculus)
 *   - Interactive 2D Graph Studio (Cartesian, Polar, Parametric, Sliders, Calculus)
 *   - Interactive Unit Circle & Right/General Triangle Solver
 *   - Student Utilities (Quick Stats + Regression, 2x2/3x3 Matrices, Unit Converter)
 *   - Searchable Formula Cheat Sheet with 1-click Solver Insertion
 *   - Clickable History Tape with Pinning & Ans Reuse + Compact Split-Screen Toggle
 *
 * Automatically adapts to VaultOS Dark Obsidian, Light Alabaster, Midnight AMOLED,
 * and the user's active Accent Color. Zero external runtime dependencies.
 */

import store from '../core/Store.js';
import soundEngine from '../core/SoundEngine.js';
import windowManager from '../core/WindowManager.js';
import {
  parseExpression,
  astToPretty,
  formatDecimal,
  formatExactScalar
} from './math/MathParser.js';
import { solveExpression } from './math/MathCAS.js';
import {
  solveTriangle,
  computeStatistics,
  computeLinearRegression,
  computeMatrixOp,
  UNIT_CATEGORIES,
  convertUnit,
  FORMULA_CATALOG
} from './math/MathUtilities.js';
import { mountGraphStudio, mountUnitCircle } from './math/GraphStudio.js';

const HISTORY_STORAGE_KEY = 'vaultmath_history_v1';
const STYLE_TAG_ID = 'vaultmath-studio-styles';

const CLASS_CLOWN_QUIPS = [
  'Drop an equation up top. I survived AP Calc so you do not have to.',
  'Type 2x^2 - 5x - 3 = 0 or sin(x)/x. Yes, I even remember the + C.',
  'No judgment if you check 7 * 8 here during a test. We all do it.',
  'Pro tip: I understand 2x, sin x, and |x - 3| without yelling about asterisks.',
  'Feed me polynomials, derivatives, or a nasty 3x3 system. Watch me cook.'
];

const SOLVER_MODES = [
  { id: 'auto', label: 'Auto' },
  { id: 'solve', label: 'Solve' },
  { id: 'simplify', label: 'Simplify' },
  { id: 'factor', label: 'Factor' },
  { id: 'expand', label: 'Expand' },
  { id: 'derivative', label: 'd/dx' },
  { id: 'implicit', label: 'Implicit' },
  { id: 'integral', label: 'Integral' },
  { id: 'limit', label: 'Limit' },
  { id: 'analyze', label: 'Analyze' },
  { id: 'taylor', label: 'Taylor' },
  { id: 'system', label: 'System' }
];

const STARTER_EXAMPLES = [
  { label: 'Quadratic', mode: 'solve', expr: '2x^2 - 5x - 3 = 0' },
  { label: 'Complex Roots', mode: 'solve', expr: 'x^2 + 4x + 13 = 0' },
  { label: 'Factor Cubic', mode: 'factor', expr: 'x^3 - 6x^2 + 11x - 6' },
  { label: '3x3 System', mode: 'system', expr: 'x + y + z = 6; 2x - y + z = 3; x + 2y - z = 2' },
  { label: 'Abs Equation', mode: 'solve', expr: '|2x - 5| = 9' },
  { label: 'Chain Derivative', mode: 'derivative', expr: 'sin(x^2) * e^x' },
  { label: 'Definite Integral', mode: 'integral', expr: 'x^2 + 2x', opts: { lower: '0', upper: '3' } },
  { label: 'Famous Limit', mode: 'limit', expr: 'sin(x)/x', opts: { limitTarget: '0', limitDir: 'both' } },
  { label: 'Curve Analysis', mode: 'analyze', expr: 'x^3 - 3x^2 + 2', opts: { tangentX: '2' } },
  { label: 'Taylor sin(x)', mode: 'taylor', expr: 'sin(x)', opts: { taylorCenter: '0', taylorDegree: 5 } }
];

const KEYPAD_GROUPS = {
  algebra: [
    { label: 'x', insert: 'x' },
    { label: 'y', insert: 'y' },
    { label: 'x\u00B2', insert: '^2' },
    { label: 'x\u207F', insert: '^()' , cursorBack: 1 },
    { label: '\u221A()', insert: 'sqrt()', cursorBack: 1 },
    { label: '|x|', insert: '|x|', cursorBack: 1 },
    { label: '(', insert: '(' },
    { label: ')', insert: ')' },
    { label: '=', insert: ' = ' },
    { label: '\u2264', insert: ' <= ' },
    { label: '\u2265', insert: ' >= ' },
    { label: ';', insert: '; ' },
    { label: 'i', insert: 'i' },
    { label: '\u03C0', insert: 'pi' },
    { label: 'e', insert: 'e' },
    { label: 'Ans', insert: 'ans' }
  ],
  trig: [
    { label: 'sin()', insert: 'sin()', cursorBack: 1 },
    { label: 'cos()', insert: 'cos()', cursorBack: 1 },
    { label: 'tan()', insert: 'tan()', cursorBack: 1 },
    { label: 'csc()', insert: 'csc()', cursorBack: 1 },
    { label: 'sec()', insert: 'sec()', cursorBack: 1 },
    { label: 'cot()', insert: 'cot()', cursorBack: 1 },
    { label: 'sin\u207B\u00B9', insert: 'asin()', cursorBack: 1 },
    { label: 'cos\u207B\u00B9', insert: 'acos()', cursorBack: 1 },
    { label: 'tan\u207B\u00B9', insert: 'atan()', cursorBack: 1 },
    { label: '\u03C0/6', insert: 'pi/6' },
    { label: '\u03C0/4', insert: 'pi/4' },
    { label: '\u03C0/3', insert: 'pi/3' },
    { label: '\u03C0/2', insert: 'pi/2' },
    { label: '\u03C0', insert: 'pi' },
    { label: '2\u03C0', insert: '2*pi' },
    { label: 'deg', insert: '*pi/180' }
  ],
  calc: [
    { label: 'ln()', insert: 'ln()', cursorBack: 1 },
    { label: 'log()', insert: 'log()', cursorBack: 1 },
    { label: 'e^x', insert: 'e^()' , cursorBack: 1 },
    { label: 'd/dx()', insert: 'd/dx()', cursorBack: 1 },
    { label: 'int()', insert: 'integrate(, 0, 1)', cursorBack: 7 },
    { label: 'lim()', insert: 'lim(x->0, )', cursorBack: 1 },
    { label: 'factor()', insert: 'factor()', cursorBack: 1 },
    { label: 'expand()', insert: 'expand()', cursorBack: 1 },
    { label: 'taylor()', insert: 'taylor(, 0, 5)', cursorBack: 7 },
    { label: '\u221E', insert: 'inf' },
    { label: '-\u221E', insert: '-inf' },
    { label: 'abs()', insert: 'abs()', cursorBack: 1 }
  ]
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 60) : [];
  } catch {
    return [];
  }
}

function saveHistory(list) {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {
    // Storage quota or private browsing — silently skip
  }
}

async function copyToClipboard(text, btnEl) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch {}
    ta.remove();
  }
  if (btnEl) {
    const prev = btnEl.textContent;
    btnEl.textContent = 'Copied';
    btnEl.classList.add('is-copied');
    setTimeout(() => {
      btnEl.textContent = prev;
      btnEl.classList.remove('is-copied');
    }, 1200);
  }
}

function injectStyles() {
  if (document.getElementById(STYLE_TAG_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_TAG_ID;
  style.textContent = `
    .vm-root {
      display: flex;
      flex-direction: column;
      height: 100%;
      width: 100%;
      background: var(--vault-window-content-bg, #0d111a);
      color: var(--vault-text-primary, #f1f5f9);
      font-family: var(--vault-font-sans, system-ui, -apple-system, sans-serif);
      font-size: 13px;
      overflow: hidden;
      user-select: text;
    }
    .vm-root * { box-sizing: border-box; }
    .vm-mono {
      font-family: var(--vault-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
      font-variant-numeric: tabular-nums;
    }

    /* Top Workbench Bar */
    .vm-topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 12px;
      background: var(--vault-surface-base, #111827);
      border-bottom: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.08));
      flex-shrink: 0;
      user-select: none;
    }
    .vm-tabs {
      display: flex;
      align-items: center;
      gap: 2px;
      background: var(--vault-input-bg, rgba(255,255,255,0.04));
      padding: 3px;
      border-radius: 8px;
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.08));
    }
    .vm-tab {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 11px;
      border: none;
      background: transparent;
      color: var(--vault-text-secondary, #94a3b8);
      font-size: 12.5px;
      font-weight: 500;
      border-radius: 6px;
      cursor: pointer;
      transition: background 140ms ease, color 140ms ease;
      white-space: nowrap;
    }
    .vm-tab:hover { color: var(--vault-text-primary, #fff); background: var(--vault-surface-hover, rgba(255,255,255,0.05)); }
    .vm-tab.is-active {
      background: var(--vault-accent-primary, #6366f1);
      color: #ffffff;
      font-weight: 600;
    }
    .vm-topbar-right {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }
    .vm-seg {
      display: inline-flex;
      background: var(--vault-input-bg, rgba(255,255,255,0.04));
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.09));
      border-radius: 7px;
      padding: 2px;
    }
    .vm-seg button {
      border: none;
      background: transparent;
      color: var(--vault-text-secondary, #94a3b8);
      font-size: 11px;
      font-weight: 600;
      padding: 4px 8px;
      border-radius: 5px;
      cursor: pointer;
    }
    .vm-seg button.is-active {
      background: var(--vault-accent-soft, rgba(99,102,241,0.2));
      color: var(--vault-accent-primary, #818cf8);
    }
    .vm-top-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 9px;
      border-radius: 7px;
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.09));
      background: var(--vault-input-bg, rgba(255,255,255,0.04));
      color: var(--vault-text-secondary, #cbd5e1);
      font-size: 11.5px;
      font-weight: 500;
      cursor: pointer;
      transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
    }
    .vm-top-btn:hover { background: var(--vault-surface-hover, rgba(255,255,255,0.08)); color: var(--vault-text-primary, #fff); }
    .vm-top-btn.is-active {
      border-color: var(--vault-accent-border, rgba(99,102,241,0.45));
      background: var(--vault-accent-soft, rgba(99,102,241,0.16));
      color: var(--vault-accent-primary, #818cf8);
    }

    /* Main Split Body */
    .vm-body {
      display: flex;
      flex: 1;
      min-height: 0;
      position: relative;
      overflow: hidden;
    }
    .vm-main {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .vm-pane {
      display: none;
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 14px 16px;
    }
    .vm-pane.is-active { display: flex; flex-direction: column; gap: 12px; }
    .vm-pane-graph { padding: 0; overflow: hidden; }

    /* History Tape Rail */
    .vm-history {
      width: 248px;
      flex-shrink: 0;
      background: var(--vault-surface-base, #111827);
      border-left: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.08));
      display: flex;
      flex-direction: column;
      min-height: 0;
    }
    .vm-history.is-hidden { display: none; }
    .vm-history-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 12px;
      border-bottom: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.08));
    }
    .vm-sec-label {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--vault-text-muted, #64748b);
    }
    .vm-ans-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 7px 12px;
      border-bottom: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.07));
      background: var(--vault-input-bg, rgba(255,255,255,0.025));
      font-size: 12px;
    }
    .vm-history-list {
      flex: 1;
      overflow-y: auto;
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .vm-hist-item {
      padding: 8px 10px;
      border-radius: 8px;
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.07));
      background: var(--vault-card-bg, rgba(255,255,255,0.03));
      cursor: pointer;
      transition: border-color 140ms ease, background 140ms ease;
    }
    .vm-hist-item:hover {
      border-color: var(--vault-accent-border, rgba(99,102,241,0.45));
      background: var(--vault-surface-hover, rgba(255,255,255,0.06));
    }
    .vm-hist-item.is-pinned {
      border-color: var(--vault-accent-border, rgba(99,102,241,0.4));
    }
    .vm-hist-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 3px;
    }
    .vm-hist-meta {
      font-size: 10.5px;
      color: var(--vault-text-muted, #64748b);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .vm-hist-expr {
      font-family: var(--vault-font-mono, monospace);
      font-size: 11.5px;
      color: var(--vault-text-secondary, #cbd5e1);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .vm-hist-ans {
      font-family: var(--vault-font-mono, monospace);
      font-size: 12.5px;
      font-weight: 600;
      color: var(--vault-text-primary, #f8fafc);
      margin-top: 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .vm-pin-btn {
      border: none;
      background: transparent;
      color: var(--vault-text-muted, #64748b);
      cursor: pointer;
      font-size: 11px;
      padding: 1px 5px;
      border-radius: 4px;
    }
    .vm-pin-btn:hover, .vm-pin-btn.is-pinned { color: var(--vault-accent-primary, #818cf8); }

    /* Shared Buttons & Inputs */
    .vm-mini-btn {
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.1));
      background: var(--vault-input-bg, rgba(255,255,255,0.04));
      color: var(--vault-text-secondary, #cbd5e1);
      font-size: 11.5px;
      font-weight: 500;
      padding: 4px 9px;
      border-radius: 6px;
      cursor: pointer;
      transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
      white-space: nowrap;
    }
    .vm-mini-btn:hover { background: var(--vault-surface-hover, rgba(255,255,255,0.09)); color: var(--vault-text-primary, #fff); }
    .vm-mini-btn.is-active, .vm-mini-btn.vm-accent-btn {
      background: var(--vault-accent-primary, #6366f1);
      border-color: transparent;
      color: #ffffff;
    }
    .vm-mini-btn.is-copied {
      background: #10b981;
      border-color: transparent;
      color: #ffffff;
    }
    .vm-primary-btn {
      padding: 9px 18px;
      border-radius: 8px;
      border: none;
      background: var(--vault-accent-primary, #6366f1);
      color: #ffffff;
      font-weight: 600;
      font-size: 13px;
      cursor: pointer;
      transition: filter 130ms ease, transform 80ms ease;
      white-space: nowrap;
    }
    .vm-primary-btn:hover { filter: brightness(1.08); }
    .vm-primary-btn:active { transform: scale(0.98); }

    /* Solver Mode Strip & Input */
    .vm-mode-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .vm-mode-btn {
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.08));
      background: var(--vault-card-bg, rgba(255,255,255,0.03));
      color: var(--vault-text-secondary, #94a3b8);
      font-size: 11.5px;
      font-weight: 500;
      padding: 5px 10px;
      border-radius: 6px;
      cursor: pointer;
      transition: all 120ms ease;
    }
    .vm-mode-btn:hover { color: var(--vault-text-primary, #fff); background: var(--vault-surface-hover, rgba(255,255,255,0.07)); }
    .vm-mode-btn.is-active {
      background: var(--vault-accent-soft, rgba(99,102,241,0.18));
      border-color: var(--vault-accent-border, rgba(99,102,241,0.5));
      color: var(--vault-accent-primary, #818cf8);
      font-weight: 600;
    }

    .vm-solver-box {
      background: var(--vault-surface-base, #111827);
      border: 1px solid var(--vault-border-default, rgba(255,255,255,0.12));
      border-radius: 11px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 9px;
    }
    .vm-input-row {
      display: flex;
      gap: 8px;
      align-items: stretch;
    }
    .vm-expr-input {
      flex: 1;
      min-width: 0;
      padding: 10px 12px;
      border-radius: 8px;
      border: 1px solid var(--vault-border-default, rgba(255,255,255,0.14));
      background: var(--vault-input-bg, rgba(0,0,0,0.22));
      color: var(--vault-text-primary, #fff);
      font-family: var(--vault-font-mono, monospace);
      font-size: 15px;
      outline: none;
    }
    .vm-expr-input:focus {
      border-color: var(--vault-accent-primary, #6366f1);
      box-shadow: 0 0 0 2px var(--vault-accent-soft, rgba(99,102,241,0.2));
    }
    .vm-subopts {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
      padding-top: 2px;
      font-size: 12px;
      color: var(--vault-text-secondary, #94a3b8);
    }
    .vm-subopts label {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .vm-small-in {
      width: 78px;
      padding: 4px 7px;
      border-radius: 6px;
      border: 1px solid var(--vault-border-default, rgba(255,255,255,0.13));
      background: var(--vault-input-bg, rgba(0,0,0,0.2));
      color: var(--vault-text-primary, #fff);
      font-family: var(--vault-font-mono, monospace);
      font-size: 12px;
    }
    .vm-preview-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      min-height: 22px;
      font-size: 12px;
      color: var(--vault-text-secondary, #94a3b8);
    }
    .vm-preview-math {
      font-family: var(--vault-font-mono, monospace);
      color: var(--vault-text-primary, #e2e8f0);
      font-size: 13px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vm-hint-line {
      font-size: 11.5px;
      color: var(--vault-accent-primary, #818cf8);
    }

    /* Result Card */
    .vm-result-card {
      background: var(--vault-surface-base, #111827);
      border: 1px solid var(--vault-border-default, rgba(255,255,255,0.12));
      border-radius: 11px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .vm-result-card.is-error {
      border-color: rgba(244, 63, 94, 0.45);
    }
    .vm-result-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }
    .vm-result-title {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--vault-text-muted, #94a3b8);
    }
    .vm-result-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .vm-answer-value {
      font-family: var(--vault-font-mono, monospace);
      font-variant-numeric: tabular-nums;
      font-size: 20px;
      font-weight: 700;
      color: var(--vault-text-primary, #ffffff);
      line-height: 1.45;
      white-space: pre-wrap;
      word-break: break-word;
      padding: 4px 0;
    }
    .vm-quip {
      font-size: 12px;
      font-style: italic;
      color: var(--vault-text-secondary, #94a3b8);
      border-left: 2px solid var(--vault-accent-primary, #6366f1);
      padding-left: 9px;
    }
    .vm-steps-wrap {
      border-top: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.08));
      padding-top: 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .vm-step-row {
      display: flex;
      gap: 10px;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--vault-card-bg, rgba(255,255,255,0.03));
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.06));
    }
    .vm-step-num {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: var(--vault-accent-soft, rgba(99,102,241,0.2));
      color: var(--vault-accent-primary, #818cf8);
      font-size: 11px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      margin-top: 1px;
    }
    .vm-step-rule {
      font-size: 11.5px;
      font-weight: 700;
      color: var(--vault-text-primary, #e2e8f0);
      margin-bottom: 2px;
    }
    .vm-step-detail {
      font-family: var(--vault-font-mono, monospace);
      font-size: 12px;
      color: var(--vault-text-secondary, #cbd5e1);
      word-break: break-word;
    }

    /* Empty State & Examples */
    .vm-empty-card {
      padding: 16px;
      border-radius: 11px;
      border: 1px dashed var(--vault-border-default, rgba(255,255,255,0.14));
      background: var(--vault-card-bg, rgba(255,255,255,0.02));
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .vm-examples-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    /* Collapsible Math Keypad */
    .vm-keypad-box {
      background: var(--vault-surface-base, #111827);
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.09));
      border-radius: 10px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      user-select: none;
    }
    .vm-keypad-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .vm-keypad-grid {
      display: grid;
      grid-template-columns: repeat(8, minmax(0, 1fr));
      gap: 5px;
    }
    .vm-key-btn {
      padding: 7px 4px;
      border-radius: 6px;
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.09));
      background: var(--vault-card-bg, rgba(255,255,255,0.04));
      color: var(--vault-text-primary, #f1f5f9);
      font-family: var(--vault-font-mono, monospace);
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: background 100ms ease, border-color 100ms ease;
    }
    .vm-key-btn:hover {
      background: var(--vault-accent-soft, rgba(99,102,241,0.18));
      border-color: var(--vault-accent-border, rgba(99,102,241,0.45));
    }

    /* Graph Studio Layout */
    .vm-graph-shell {
      display: flex;
      flex: 1;
      min-height: 0;
      height: 100%;
    }
    .vm-graph-sidebar {
      width: 264px;
      flex-shrink: 0;
      background: var(--vault-surface-base, #111827);
      border-right: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.08));
      padding: 10px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .vm-graph-sec-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 4px;
    }
    .vm-curve-list { display: flex; flex-direction: column; gap: 7px; }
    .vm-curve-card {
      padding: 8px;
      border-radius: 8px;
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.08));
      background: var(--vault-card-bg, rgba(255,255,255,0.03));
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .vm-curve-card.is-selected {
      border-color: var(--vault-accent-border, rgba(99,102,241,0.55));
    }
    .vm-curve-top {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .vm-curve-swatch {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      border: 2px solid var(--swatch);
      background: var(--swatch);
      cursor: pointer;
      flex-shrink: 0;
    }
    .vm-curve-swatch.is-off { background: transparent; opacity: 0.5; }
    .vm-curve-type {
      flex: 1;
      background: var(--vault-input-bg, rgba(0,0,0,0.2));
      color: var(--vault-text-secondary, #cbd5e1);
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.1));
      border-radius: 5px;
      font-size: 11px;
      padding: 2px 5px;
    }
    .vm-icon-x {
      border: none;
      background: transparent;
      color: var(--vault-text-muted, #64748b);
      font-size: 15px;
      cursor: pointer;
      line-height: 1;
      padding: 0 4px;
    }
    .vm-icon-x:hover { color: #f43f5e; }
    .vm-curve-input-row {
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .vm-curve-prefix {
      font-family: var(--vault-font-mono, monospace);
      font-size: 11.5px;
      color: var(--vault-text-muted, #94a3b8);
      white-space: nowrap;
    }
    .vm-curve-input {
      flex: 1;
      min-width: 0;
      padding: 5px 7px;
      border-radius: 6px;
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.1));
      background: var(--vault-input-bg, rgba(0,0,0,0.22));
      color: var(--vault-text-primary, #fff);
      font-family: var(--vault-font-mono, monospace);
      font-size: 12px;
      outline: none;
    }
    .vm-curve-input:focus { border-color: var(--vault-accent-primary, #6366f1); }
    .vm-curve-err { font-size: 11px; color: #fb7185; }
    .vm-slider-list { display: flex; flex-direction: column; gap: 7px; }
    .vm-slider-card {
      padding: 7px 8px;
      border-radius: 7px;
      background: var(--vault-card-bg, rgba(255,255,255,0.03));
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.07));
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .vm-slider-top { display: flex; align-items: center; justify-content: space-between; font-size: 12px; }
    .vm-range { width: 100%; accent-color: var(--vault-accent-primary, #6366f1); cursor: pointer; }
    .vm-calc-toggles { display: flex; flex-direction: column; gap: 6px; }
    .vm-check-row {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      color: var(--vault-text-secondary, #cbd5e1);
      cursor: pointer;
    }
    .vm-check-row input { accent-color: var(--vault-accent-primary, #6366f1); }
    .vm-sub-box {
      padding: 7px 8px;
      border-radius: 7px;
      background: var(--vault-card-bg, rgba(255,255,255,0.03));
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.07));
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .vm-inline-pair { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 11.5px; }
    .vm-inline-pair label { display: inline-flex; align-items: center; gap: 4px; color: var(--vault-text-secondary, #94a3b8); }
    .vm-num-in {
      width: 62px;
      padding: 3px 5px;
      border-radius: 5px;
      border: 1px solid var(--vault-border-default, rgba(255,255,255,0.12));
      background: var(--vault-input-bg, rgba(0,0,0,0.22));
      color: var(--vault-text-primary, #fff);
      font-family: var(--vault-font-mono, monospace);
      font-size: 11.5px;
    }
    .vm-mono-readout { font-family: var(--vault-font-mono, monospace); font-size: 11.5px; color: var(--vault-text-primary, #e2e8f0); }
    .vm-tiny-note { font-size: 10.5px; color: var(--vault-text-muted, #64748b); }

    .vm-graph-stage {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      position: relative;
    }
    .vm-graph-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 7px 10px;
      background: var(--vault-surface-base, #111827);
      border-bottom: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.08));
    }
    .vm-graph-tool-group { display: flex; gap: 5px; }
    .vm-canvas-frame {
      flex: 1;
      min-height: 220px;
      position: relative;
      overflow: hidden;
    }
    .vm-graph-canvas { display: block; cursor: grab; touch-action: none; }
    .vm-graph-canvas:active { cursor: grabbing; }
    .vm-graph-status {
      padding: 5px 10px;
      font-family: var(--vault-font-mono, monospace);
      font-size: 11px;
      color: var(--vault-text-muted, #94a3b8);
      background: var(--vault-surface-base, #111827);
      border-top: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.08));
    }

    /* Trig Tab (Unit Circle + Triangle Solver) */
    .vm-trig-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
      gap: 14px;
      align-items: start;
    }
    .vm-panel-card {
      background: var(--vault-surface-base, #111827);
      border: 1px solid var(--vault-border-default, rgba(255,255,255,0.1));
      border-radius: 11px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .vm-uc-shell { display: flex; flex-direction: column; gap: 10px; }
    .vm-uc-canvas-wrap { display: flex; justify-content: center; align-items: center; min-height: 250px; }
    .vm-uc-canvas { cursor: crosshair; touch-action: none; }
    .vm-uc-controls { display: flex; flex-direction: column; gap: 9px; }
    .vm-uc-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
    .vm-uc-angle-main { font-family: var(--vault-font-mono, monospace); font-size: 15px; font-weight: 700; }
    .vm-uc-quad { font-size: 11.5px; color: var(--vault-text-muted, #94a3b8); }
    .vm-uc-specials { display: flex; flex-wrap: wrap; gap: 4px; }
    .vm-uc-pill {
      padding: 3px 6px;
      border-radius: 5px;
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.09));
      background: var(--vault-card-bg, rgba(255,255,255,0.03));
      color: var(--vault-text-secondary, #cbd5e1);
      font-family: var(--vault-font-mono, monospace);
      font-size: 10.5px;
      cursor: pointer;
    }
    .vm-uc-pill.is-active {
      background: var(--vault-accent-primary, #6366f1);
      border-color: transparent;
      color: #ffffff;
    }
    .vm-uc-ratios {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 6px;
    }
    .vm-uc-ratio-cell {
      padding: 7px 8px;
      border-radius: 7px;
      background: var(--vault-card-bg, rgba(255,255,255,0.03));
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.07));
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .vm-uc-rname { font-size: 10.5px; font-weight: 700; }
    .vm-uc-rexact { font-family: var(--vault-font-mono, monospace); font-size: 13px; font-weight: 700; }
    .vm-uc-rdec { font-family: var(--vault-font-mono, monospace); font-size: 10.5px; color: var(--vault-text-muted, #64748b); min-height: 13px; }

    /* Triangle Solver */
    .vm-tri-inputs {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }
    .vm-field {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .vm-field label {
      font-size: 11px;
      font-weight: 600;
      color: var(--vault-text-secondary, #94a3b8);
    }
    .vm-field input, .vm-field textarea, .vm-field select {
      width: 100%;
      padding: 6px 8px;
      border-radius: 7px;
      border: 1px solid var(--vault-border-default, rgba(255,255,255,0.13));
      background: var(--vault-input-bg, rgba(0,0,0,0.22));
      color: var(--vault-text-primary, #fff);
      font-family: var(--vault-font-mono, monospace);
      font-size: 12.5px;
      outline: none;
    }
    .vm-field input:focus, .vm-field textarea:focus, .vm-field select:focus {
      border-color: var(--vault-accent-primary, #6366f1);
    }
    .vm-tri-svg-wrap {
      display: flex;
      justify-content: center;
      background: var(--vault-card-bg, rgba(255,255,255,0.025));
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.07));
      border-radius: 9px;
      padding: 6px;
    }

    /* Tools Tab */
    .vm-subnav {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .vm-stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(122px, 1fr));
      gap: 7px;
    }
    .vm-stat-cell {
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--vault-card-bg, rgba(255,255,255,0.03));
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.07));
    }
    .vm-stat-k { font-size: 10.5px; color: var(--vault-text-muted, #94a3b8); text-transform: uppercase; letter-spacing: 0.04em; }
    .vm-stat-v { font-family: var(--vault-font-mono, monospace); font-size: 14px; font-weight: 700; margin-top: 2px; }

    .vm-mat-pair {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 12px;
    }
    .vm-mat-grid {
      display: grid;
      gap: 5px;
    }
    .vm-mat-grid.is-2 { grid-template-columns: repeat(2, 1fr); }
    .vm-mat-grid.is-3 { grid-template-columns: repeat(3, 1fr); }
    .vm-mat-cell {
      width: 100%;
      text-align: center;
      padding: 7px 4px;
      border-radius: 6px;
      border: 1px solid var(--vault-border-default, rgba(255,255,255,0.12));
      background: var(--vault-input-bg, rgba(0,0,0,0.22));
      color: var(--vault-text-primary, #fff);
      font-family: var(--vault-font-mono, monospace);
      font-size: 13px;
    }
    .vm-mat-out {
      display: inline-grid;
      gap: 6px 14px;
      padding: 10px 16px;
      border-left: 2px solid var(--vault-text-primary, #e2e8f0);
      border-right: 2px solid var(--vault-text-primary, #e2e8f0);
      border-radius: 4px;
      font-family: var(--vault-font-mono, monospace);
      font-size: 14px;
      font-weight: 600;
      text-align: right;
    }

    /* Formulas Tab */
    .vm-formula-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
      gap: 10px;
    }
    .vm-formula-card {
      padding: 12px 14px;
      border-radius: 10px;
      background: var(--vault-surface-base, #111827);
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.09));
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .vm-formula-cat {
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--vault-accent-primary, #818cf8);
    }
    .vm-formula-title { font-size: 13.5px; font-weight: 700; }
    .vm-formula-expr {
      font-family: var(--vault-font-mono, monospace);
      font-size: 12.5px;
      padding: 7px 9px;
      border-radius: 7px;
      background: var(--vault-card-bg, rgba(255,255,255,0.035));
      color: var(--vault-text-primary, #f8fafc);
    }
    .vm-formula-note { font-size: 12px; color: var(--vault-text-secondary, #94a3b8); line-height: 1.4; flex: 1; }
    .vm-formula-foot { display: flex; justify-content: flex-end; gap: 6px; margin-top: 4px; }

    /* Compact Split-Screen Responsive Mode (< 680px) */
    .vm-root.is-compact .vm-topbar { flex-wrap: wrap; padding: 6px 8px; gap: 6px; }
    .vm-root.is-compact .vm-tab { padding: 4px 8px; font-size: 11.5px; }
    .vm-root.is-compact .vm-keypad-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .vm-root.is-compact .vm-trig-grid { grid-template-columns: 1fr; }
    .vm-root.is-compact .vm-graph-shell { flex-direction: column; }
    .vm-root.is-compact .vm-graph-sidebar { width: 100%; max-height: 195px; border-right: none; border-bottom: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.08)); }
    .vm-root.is-compact .vm-history {
      position: absolute;
      right: 0;
      top: 0;
      bottom: 0;
      z-index: 20;
      box-shadow: -8px 0 24px rgba(0, 0, 0, 0.35);
    }
  `;
  document.head.appendChild(style);
}

export const AppManifest = {
  id: 'vault-math',
  name: 'VaultMath Studio',
  icon: 'vault-math',
  category: 'Education',
  singleton: false,
  defaultSize: { width: 1060, height: 680 },
  minSize: { width: 420, height: 520 },

  mount(container, context = {}) {
    injectStyles();

    const state = {
      activeTab: 'solver',
      angleMode: 'rad',
      compactMode: false,
      historyOpen: true,
      solverMode: 'auto',
      keypadOpen: true,
      keypadTab: 'algebra',
      displayFormat: 'exact', // 'exact' | 'decimal'
      stepsOpen: false,
      lastResult: null,
      ansValue: 0,
      history: loadHistory(),
      // Solver contextual options
      derivOrder: 1,
      derivVar: 'x',
      intLower: '',
      intUpper: '',
      limitTarget: '0',
      limitDir: 'both',
      tangentX: '1',
      taylorCenter: '0',
      taylorDegree: 5,
      // Tools tab state
      activeTool: 'stats',
      matrixSize: 2,
      matrixFormat: 'exact',
      matrixStepsOpen: false,
      matA: [['2', '1', '0'], ['5', '3', '1'], ['1', '0', '2']],
      matB: [['1', '2', '0'], ['0', '1', '3'], ['2', '1', '1']],
      lastMatrixRes: null,
      unitCat: 'length',
      unitFrom: 'm',
      unitTo: 'ft',
      unitVal: '10',
      // Formulas filter
      formulaCat: 'All',
      formulaQuery: '',
      // Triangle state
      triStepsOpen: false
    };

    const clickSound = () => {
      try { soundEngine.playClick(); } catch {}
    };

    const root = document.createElement('div');
    root.className = 'vm-root';
    root.innerHTML = `
      <header class="vm-topbar">
        <div class="vm-tabs" role="tablist">
          <button type="button" class="vm-tab is-active" data-tab="solver">Solver</button>
          <button type="button" class="vm-tab" data-tab="graph">Graph</button>
          <button type="button" class="vm-tab" data-tab="trig">Trig</button>
          <button type="button" class="vm-tab" data-tab="tools">Tools</button>
          <button type="button" class="vm-tab" data-tab="formulas">Formulas</button>
        </div>
        <div class="vm-topbar-right">
          <div class="vm-seg" title="Angle Mode (Radians / Degrees)">
            <button type="button" data-angle="rad" class="is-active">RAD</button>
            <button type="button" data-angle="deg">DEG</button>
          </div>
          <button type="button" class="vm-top-btn is-active" data-act="toggle-history" title="Toggle History Tape">History</button>
          <button type="button" class="vm-top-btn" data-act="toggle-compact" title="Toggle Compact Split-Screen Size">Compact</button>
        </div>
      </header>

      <div class="vm-body">
        <main class="vm-main">
          <!-- SOLVER PANE -->
          <section class="vm-pane is-active" data-pane="solver">
            <div class="vm-mode-strip" data-role="mode-strip"></div>

            <div class="vm-solver-box">
              <div class="vm-input-row">
                <input type="text" class="vm-expr-input" data-role="expr-input" spellcheck="false" autocomplete="off"
                  placeholder="Try: 2x^2 - 5x - 3 = 0, sin(x)/x, |2x - 5| = 9, or 2x + y = 7; x - y = 2" />
                <button type="button" class="vm-primary-btn" data-act="run-solve">Solve</button>
              </div>
              <div class="vm-subopts" data-role="subopts" style="display:none;"></div>
              <div class="vm-preview-bar">
                <span class="vm-preview-math" data-role="live-preview">Live math preview will appear as you type</span>
                <span class="vm-hint-line" data-role="live-hint"></span>
              </div>
            </div>

            <div data-role="result-mount"></div>

            <div class="vm-keypad-box" data-role="keypad-box">
              <div class="vm-keypad-head">
                <div class="vm-seg" data-role="keypad-tabs">
                  <button type="button" data-kptab="algebra" class="is-active">Algebra</button>
                  <button type="button" data-kptab="trig">Trig</button>
                  <button type="button" data-kptab="calc">Calculus</button>
                </div>
                <button type="button" class="vm-mini-btn" data-act="toggle-keypad">Hide Keypad</button>
              </div>
              <div class="vm-keypad-grid" data-role="keypad-grid"></div>
            </div>
          </section>

          <!-- GRAPH STUDIO PANE -->
          <section class="vm-pane vm-pane-graph" data-pane="graph" data-role="graph-mount"></section>

          <!-- TRIG PANE (Unit Circle + Triangle Solver) -->
          <section class="vm-pane" data-pane="trig">
            <div class="vm-trig-grid">
              <div class="vm-panel-card">
                <div class="vm-graph-sec-head">
                  <span class="vm-sec-label">Interactive Unit Circle</span>
                  <span class="vm-tiny-note">Drag dot or click special angles</span>
                </div>
                <div data-role="uc-mount"></div>
              </div>

              <div class="vm-panel-card">
                <div class="vm-graph-sec-head">
                  <span class="vm-sec-label">Right &amp; General Triangle Solver</span>
                  <div style="display:flex;gap:4px;">
                    <button type="button" class="vm-mini-btn" data-tri-preset="right">3-4-5</button>
                    <button type="button" class="vm-mini-btn" data-tri-preset="ssa">SSA (2)</button>
                    <button type="button" class="vm-mini-btn" data-tri-preset="clear">Clear</button>
                  </div>
                </div>
                <div class="vm-tiny-note">Enter any 3 values (at least 1 side). Angles use active <strong data-role="tri-angle-badge">RAD</strong> mode.</div>
                <div class="vm-tri-inputs">
                  <div class="vm-field"><label>Side a</label><input type="text" data-tri="a" placeholder="e.g. 7" /></div>
                  <div class="vm-field"><label>Side b</label><input type="text" data-tri="b" placeholder="e.g. 10" /></div>
                  <div class="vm-field"><label>Side c</label><input type="text" data-tri="c" placeholder="e.g. 5" /></div>
                  <div class="vm-field"><label>Angle A</label><input type="text" data-tri="A" placeholder="opp a" /></div>
                  <div class="vm-field"><label>Angle B</label><input type="text" data-tri="B" placeholder="opp b" /></div>
                  <div class="vm-field"><label>Angle C</label><input type="text" data-tri="C" placeholder="opp c" /></div>
                </div>
                <div style="display:flex;gap:8px;align-items:center;">
                  <button type="button" class="vm-primary-btn" data-act="solve-tri">Solve Triangle</button>
                  <span class="vm-tiny-note">SOHCAHTOA &middot; Law of Sines &middot; Law of Cosines</span>
                </div>
                <div data-role="tri-result"></div>
              </div>
            </div>
          </section>

          <!-- TOOLS PANE (Stats, Matrices, Unit Converter) -->
          <section class="vm-pane" data-pane="tools">
            <div class="vm-subnav" data-role="tool-tabs">
              <button type="button" class="vm-mode-btn is-active" data-tool="stats">Statistics &amp; Regression</button>
              <button type="button" class="vm-mode-btn" data-tool="matrix">Matrix Calculator</button>
              <button type="button" class="vm-mode-btn" data-tool="units">Unit Converter</button>
            </div>
            <div data-role="tool-mount"></div>
          </section>

          <!-- FORMULAS PANE -->
          <section class="vm-pane" data-pane="formulas">
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;">
              <div class="vm-subnav" data-role="formula-cats">
                <button type="button" class="vm-mode-btn is-active" data-fcat="All">All</button>
                <button type="button" class="vm-mode-btn" data-fcat="Algebra">Algebra</button>
                <button type="button" class="vm-mode-btn" data-fcat="Trigonometry">Trigonometry</button>
                <button type="button" class="vm-mode-btn" data-fcat="Calculus">Calculus</button>
              </div>
              <input type="text" class="vm-small-in" style="width:210px;" data-role="formula-search" placeholder="Search formulas..." />
            </div>
            <div class="vm-formula-grid" data-role="formula-grid"></div>
          </section>
        </main>

        <!-- HISTORY TAPE SIDEBAR -->
        <aside class="vm-history" data-role="history-rail">
          <div class="vm-history-head">
            <span class="vm-sec-label">History Tape</span>
            <button type="button" class="vm-mini-btn" data-act="clear-history" title="Clear unpinned items">Clear</button>
          </div>
          <div class="vm-ans-bar">
            <span class="vm-mono">Ans = <strong data-role="ans-val">0</strong></span>
            <button type="button" class="vm-mini-btn" data-act="insert-ans">Insert Ans</button>
          </div>
          <div class="vm-history-list" data-role="history-list"></div>
        </aside>
      </div>
    `;

    container.innerHTML = '';
    container.appendChild(root);

    // Query key DOM references
    const modeStripEl = root.querySelector('[data-role="mode-strip"]');
    const exprInput = root.querySelector('[data-role="expr-input"]');
    const suboptsEl = root.querySelector('[data-role="subopts"]');
    const livePreviewEl = root.querySelector('[data-role="live-preview"]');
    const liveHintEl = root.querySelector('[data-role="live-hint"]');
    const resultMountEl = root.querySelector('[data-role="result-mount"]');
    const keypadGridEl = root.querySelector('[data-role="keypad-grid"]');
    const graphMountEl = root.querySelector('[data-role="graph-mount"]');
    const ucMountEl = root.querySelector('[data-role="uc-mount"]');
    const triResultEl = root.querySelector('[data-role="tri-result"]');
    const triAngleBadgeEl = root.querySelector('[data-role="tri-angle-badge"]');
    const toolMountEl = root.querySelector('[data-role="tool-mount"]');
    const formulaGridEl = root.querySelector('[data-role="formula-grid"]');
    const formulaSearchEl = root.querySelector('[data-role="formula-search"]');
    const historyRailEl = root.querySelector('[data-role="history-rail"]');
    const historyListEl = root.querySelector('[data-role="history-list"]');
    const ansValEl = root.querySelector('[data-role="ans-val"]');

    let graphController = null;
    let unitCircleController = null;

    function ensureGraphMounted() {
      if (!graphController) {
        graphController = mountGraphStudio(graphMountEl, {
          angleMode: state.angleMode,
          onSound: clickSound
        });
      }
      return graphController;
    }

    function ensureUnitCircleMounted() {
      if (!unitCircleController) {
        unitCircleController = mountUnitCircle(ucMountEl, { onSound: clickSound });
      }
      return unitCircleController;
    }

    // ── Top Tabs & Window Sizing ──────────────────────────────────────────

    function switchTab(tabId) {
      state.activeTab = tabId;
      root.querySelectorAll('.vm-tab').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.tab === tabId);
      });
      root.querySelectorAll('.vm-pane').forEach((p) => {
        p.classList.toggle('is-active', p.dataset.pane === tabId);
      });
      if (tabId === 'graph') {
        const g = ensureGraphMounted();
        requestAnimationFrame(() => g.redraw());
      } else if (tabId === 'trig') {
        const uc = ensureUnitCircleMounted();
        requestAnimationFrame(() => uc.redraw());
      } else if (tabId === 'tools') {
        renderToolsPane();
      } else if (tabId === 'formulas') {
        renderFormulas();
      }
    }

    root.querySelectorAll('.vm-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        clickSound();
        switchTab(btn.dataset.tab);
      });
    });

    root.querySelectorAll('[data-angle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.angleMode = btn.dataset.angle;
        clickSound();
        root.querySelectorAll('[data-angle]').forEach((b) => {
          b.classList.toggle('is-active', b.dataset.angle === state.angleMode);
        });
        triAngleBadgeEl.textContent = state.angleMode.toUpperCase();
        if (graphController) graphController.setAngleMode(state.angleMode);
        if (state.lastResult && exprInput.value.trim()) runSolver(false);
      });
    });

    const histBtn = root.querySelector('[data-act="toggle-history"]');
    histBtn.addEventListener('click', () => {
      state.historyOpen = !state.historyOpen;
      clickSound();
      histBtn.classList.toggle('is-active', state.historyOpen);
      historyRailEl.classList.toggle('is-hidden', !state.historyOpen);
      if (graphController) requestAnimationFrame(() => graphController.redraw());
    });

    const compactBtn = root.querySelector('[data-act="toggle-compact"]');
    compactBtn.addEventListener('click', () => {
      state.compactMode = !state.compactMode;
      clickSound();
      compactBtn.classList.toggle('is-active', state.compactMode);
      compactBtn.textContent = state.compactMode ? 'Wide' : 'Compact';

      const instanceId = context.instanceId || root.closest('.vault-window')?.dataset?.instanceId;
      if (instanceId) {
        const targetW = state.compactMode ? 448 : 1060;
        const targetH = state.compactMode ? 650 : 680;
        const clampedW = Math.min(targetW, window.innerWidth - 28);
        const clampedH = Math.min(targetH, window.innerHeight - 90);
        windowManager.updateBounds(instanceId, { width: clampedW, height: clampedH });
      }
      if (state.compactMode && state.historyOpen) {
        state.historyOpen = false;
        histBtn.classList.remove('is-active');
        historyRailEl.classList.add('is-hidden');
      }
    });

    // Responsive compact layout detection via ResizeObserver
    const layoutRo = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width || 900;
      root.classList.toggle('is-compact', w < 680);
    });
    layoutRo.observe(root);

    // ── Solver Mode Strip & Contextual Sub-Options ────────────────────────

    function renderModeStrip() {
      modeStripEl.innerHTML = SOLVER_MODES.map((m) => `
        <button type="button" class="vm-mode-btn ${state.solverMode === m.id ? 'is-active' : ''}" data-mode="${m.id}">${m.label}</button>
      `).join('');
      modeStripEl.querySelectorAll('.vm-mode-btn').forEach((b) => {
        b.addEventListener('click', () => {
          state.solverMode = b.dataset.mode;
          clickSound();
          renderModeStrip();
          renderSubopts();
        });
      });
    }

    function renderSubopts() {
      const m = state.solverMode;
      if (m === 'derivative') {
        suboptsEl.style.display = '';
        suboptsEl.innerHTML = `
          <label>Order
            <select class="vm-small-in" data-opt="derivOrder">
              <option value="1" ${state.derivOrder === 1 ? 'selected' : ''}>1st (f')</option>
              <option value="2" ${state.derivOrder === 2 ? 'selected' : ''}>2nd (f'')</option>
              <option value="3" ${state.derivOrder === 3 ? 'selected' : ''}>3rd (f''')</option>
              <option value="4" ${state.derivOrder === 4 ? 'selected' : ''}>4th</option>
            </select>
          </label>
          <label>With respect to <input type="text" class="vm-small-in" style="width:44px;" data-opt="derivVar" value="${escapeHtml(state.derivVar)}" /></label>
        `;
      } else if (m === 'integral') {
        suboptsEl.style.display = '';
        suboptsEl.innerHTML = `
          <label>Lower a <input type="text" class="vm-small-in" data-opt="intLower" value="${escapeHtml(state.intLower)}" placeholder="blank = +C" /></label>
          <label>Upper b <input type="text" class="vm-small-in" data-opt="intUpper" value="${escapeHtml(state.intUpper)}" placeholder="blank = +C" /></label>
        `;
      } else if (m === 'limit') {
        suboptsEl.style.display = '';
        suboptsEl.innerHTML = `
          <label>x &rarr; <input type="text" class="vm-small-in" data-opt="limitTarget" value="${escapeHtml(state.limitTarget)}" placeholder="0, inf, -inf" /></label>
          <label>Direction
            <select class="vm-small-in" style="width:105px;" data-opt="limitDir">
              <option value="both" ${state.limitDir === 'both' ? 'selected' : ''}>Two-sided</option>
              <option value="left" ${state.limitDir === 'left' ? 'selected' : ''}>Left (-)</option>
              <option value="right" ${state.limitDir === 'right' ? 'selected' : ''}>Right (+)</option>
            </select>
          </label>
        `;
      } else if (m === 'analyze') {
        suboptsEl.style.display = '';
        suboptsEl.innerHTML = `
          <label>Tangent point x&#8320; <input type="text" class="vm-small-in" data-opt="tangentX" value="${escapeHtml(state.tangentX)}" /></label>
          <span>Computes tangent line, critical points &amp; inflection points.</span>
        `;
      } else if (m === 'taylor') {
        suboptsEl.style.display = '';
        suboptsEl.innerHTML = `
          <label>Center a <input type="text" class="vm-small-in" data-opt="taylorCenter" value="${escapeHtml(state.taylorCenter)}" /></label>
          <label>Degree N <input type="number" min="1" max="10" class="vm-small-in" style="width:58px;" data-opt="taylorDegree" value="${state.taylorDegree}" /></label>
        `;
      } else {
        suboptsEl.style.display = 'none';
        suboptsEl.innerHTML = '';
        return;
      }

      suboptsEl.querySelectorAll('[data-opt]').forEach((el) => {
        el.addEventListener('input', (e) => {
          const key = e.target.dataset.opt;
          state[key] = (key === 'derivOrder' || key === 'taylorDegree') ? Number(e.target.value) : e.target.value;
        });
      });
    }

    // ── Live Formatted Preview ────────────────────────────────────────────

    function updateLivePreview() {
      const raw = exprInput.value.trim();
      if (!raw) {
        livePreviewEl.textContent = 'Live math preview will appear as you type';
        liveHintEl.textContent = '';
        return;
      }
      if (raw.includes(';') || raw.includes('\n')) {
        const parts = raw.split(/[;\n]+/).map((s) => s.trim()).filter(Boolean);
        livePreviewEl.textContent = `System (${parts.length} equations): ${parts.join('  |  ')}`;
        liveHintEl.textContent = 'Press Enter to solve system';
        return;
      }
      const relMatch = raw.match(/^(.+?)(<=|>=|<|>|=)(.+)$/);
      if (relMatch) {
        try {
          const pL = parseExpression(relMatch[1]);
          const pR = parseExpression(relMatch[3]);
          const sym = relMatch[2] === '<=' ? '\u2264' : relMatch[2] === '>=' ? '\u2265' : relMatch[2];
          livePreviewEl.textContent = `${astToPretty(pL.ast)} ${sym} ${astToPretty(pR.ast)}`;
          const hints = [...pL.hints, ...pR.hints];
          liveHintEl.textContent = hints[0] || '';
          return;
        } catch {
          livePreviewEl.textContent = raw;
          liveHintEl.textContent = '';
          return;
        }
      }
      try {
        const parsed = parseExpression(raw);
        livePreviewEl.textContent = astToPretty(parsed.ast);
        liveHintEl.textContent = parsed.hints[0] || '';
      } catch {
        livePreviewEl.textContent = raw;
        liveHintEl.textContent = '';
      }
    }

    exprInput.addEventListener('input', updateLivePreview);
    exprInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        runSolver(true);
      }
    });

    // ── Solver Execution & Final-Answer-First Result Card ─────────────────

    function renderEmptySolverState() {
      const quip = CLASS_CLOWN_QUIPS[Math.floor(Math.random() * CLASS_CLOWN_QUIPS.length)];
      resultMountEl.innerHTML = `
        <div class="vm-empty-card">
          <div class="vm-quip">${escapeHtml(quip)}</div>
          <div class="vm-sec-label">Quick Starter Problems</div>
          <div class="vm-examples-grid">
            ${STARTER_EXAMPLES.map((ex, i) => `<button type="button" class="vm-mini-btn" data-ex-idx="${i}">${escapeHtml(ex.label)}</button>`).join('')}
          </div>
        </div>
      `;
      resultMountEl.querySelectorAll('[data-ex-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const ex = STARTER_EXAMPLES[Number(btn.dataset.exIdx)];
          clickSound();
          loadIntoSolver(ex.expr, ex.mode, ex.opts || {});
        });
      });
    }

    function renderSolverResult() {
      const res = state.lastResult;
      if (!res) {
        renderEmptySolverState();
        return;
      }

      if (!res.ok) {
        resultMountEl.innerHTML = `
          <div class="vm-result-card is-error">
            <div class="vm-result-head">
              <span class="vm-result-title">Could Not Solve That Yet</span>
            </div>
            <div class="vm-answer-value" style="font-size:14.5px;color:#fb7185;">${escapeHtml(res.error)}</div>
            ${res.quip ? `<div class="vm-quip">${escapeHtml(res.quip)}</div>` : ''}
          </div>
        `;
        return;
      }

      const showExact = state.displayFormat === 'exact';
      const displayVal = showExact ? res.exact : (res.decimal || res.exact);
      const hasBothForms = res.decimal && res.decimal !== res.exact;
      const steps = Array.isArray(res.steps) ? res.steps : [];

      resultMountEl.innerHTML = `
        <div class="vm-result-card">
          <div class="vm-result-head">
            <span class="vm-result-title">${escapeHtml(res.title || 'Solution')}</span>
            <div class="vm-result-actions">
              ${hasBothForms ? `
                <div class="vm-seg">
                  <button type="button" data-fmt="exact" class="${showExact ? 'is-active' : ''}">Exact</button>
                  <button type="button" data-fmt="decimal" class="${!showExact ? 'is-active' : ''}">Decimal</button>
                </div>
              ` : ''}
              <button type="button" class="vm-mini-btn" data-act="copy-text">Copy Text</button>
              <button type="button" class="vm-mini-btn" data-act="copy-latex">Copy LaTeX</button>
              ${res.plotSpec ? `<button type="button" class="vm-mini-btn vm-accent-btn" data-act="plot-res">Plot on Graph</button>` : ''}
              ${steps.length ? `<button type="button" class="vm-mini-btn ${state.stepsOpen ? 'is-active' : ''}" data-act="toggle-steps">${state.stepsOpen ? 'Hide Steps' : `Show Steps (${steps.length})`}</button>` : ''}
            </div>
          </div>

          <div class="vm-answer-value">${escapeHtml(displayVal)}</div>

          ${res.quip ? `<div class="vm-quip">${escapeHtml(res.quip)}</div>` : ''}
          ${res.hints && res.hints.length ? `<div class="vm-tiny-note">Auto-understood: ${escapeHtml(res.hints.join(' \u00B7 '))}</div>` : ''}

          ${state.stepsOpen && steps.length ? `
            <div class="vm-steps-wrap">
              ${steps.map((st, idx) => `
                <div class="vm-step-row">
                  <div class="vm-step-num">${idx + 1}</div>
                  <div>
                    <div class="vm-step-rule">${escapeHtml(st.rule)}</div>
                    <div class="vm-step-detail">${escapeHtml(st.detail)}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      `;

      resultMountEl.querySelectorAll('[data-fmt]').forEach((b) => {
        b.addEventListener('click', () => {
          state.displayFormat = b.dataset.fmt;
          clickSound();
          renderSolverResult();
        });
      });

      const copyTextBtn = resultMountEl.querySelector('[data-act="copy-text"]');
      if (copyTextBtn) {
        copyTextBtn.addEventListener('click', () => {
          clickSound();
          copyToClipboard(displayVal, copyTextBtn);
        });
      }
      const copyLatexBtn = resultMountEl.querySelector('[data-act="copy-latex"]');
      if (copyLatexBtn) {
        copyLatexBtn.addEventListener('click', () => {
          clickSound();
          copyToClipboard(res.latex || displayVal, copyLatexBtn);
        });
      }
      const plotBtn = resultMountEl.querySelector('[data-act="plot-res"]');
      if (plotBtn && res.plotSpec) {
        plotBtn.addEventListener('click', () => {
          clickSound();
          switchTab('graph');
          const g = ensureGraphMounted();
          g.loadFromSolver(res.plotSpec);
        });
      }
      const stepsBtn = resultMountEl.querySelector('[data-act="toggle-steps"]');
      if (stepsBtn) {
        stepsBtn.addEventListener('click', () => {
          state.stepsOpen = !state.stepsOpen;
          clickSound();
          renderSolverResult();
        });
      }
    }

    function runSolver(recordHistory = true) {
      const raw = exprInput.value.trim();
      if (!raw) {
        state.lastResult = null;
        renderEmptySolverState();
        return;
      }

      try {
        const res = solveExpression(raw, state.solverMode, {
          angleMode: state.angleMode,
          ansValue: state.ansValue,
          derivOrder: state.derivOrder,
          varName: state.derivVar || 'x',
          lower: state.intLower,
          upper: state.intUpper,
          limitTarget: state.limitTarget,
          limitDir: state.limitDir,
          tangentX: state.tangentX,
          taylorCenter: state.taylorCenter,
          taylorDegree: state.taylorDegree
        });
        state.lastResult = res;
        state.stepsOpen = false;
        if (Number.isFinite(res.numericValue)) {
          state.ansValue = res.numericValue;
          ansValEl.textContent = formatExactScalar(res.numericValue).pretty;
        }
        if (recordHistory) {
          pushHistory({
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            expr: raw,
            mode: state.solverMode,
            answer: res.exact,
            pinned: false
          });
        }
      } catch (err) {
        state.lastResult = {
          ok: false,
          error: err.message || 'Could not parse that expression.',
          quip: 'Even Einstein occasionally forgot a closing parenthesis. Double-check your syntax!'
        };
      }
      renderSolverResult();
    }

    function loadIntoSolver(expr, mode = 'auto', opts = {}) {
      switchTab('solver');
      state.solverMode = mode || 'auto';
      if (opts.lower !== undefined) state.intLower = opts.lower;
      if (opts.upper !== undefined) state.intUpper = opts.upper;
      if (opts.limitTarget !== undefined) state.limitTarget = opts.limitTarget;
      if (opts.limitDir !== undefined) state.limitDir = opts.limitDir;
      if (opts.tangentX !== undefined) state.tangentX = opts.tangentX;
      if (opts.taylorCenter !== undefined) state.taylorCenter = opts.taylorCenter;
      if (opts.taylorDegree !== undefined) state.taylorDegree = opts.taylorDegree;
      renderModeStrip();
      renderSubopts();
      exprInput.value = expr;
      updateLivePreview();
      runSolver(true);
      exprInput.focus();
    }

    root.querySelector('[data-act="run-solve"]').addEventListener('click', () => {
      clickSound();
      runSolver(true);
    });

    // ── Clickable Math Keypad ─────────────────────────────────────────────

    function insertAtCursor(text, cursorBack = 0) {
      const start = exprInput.selectionStart ?? exprInput.value.length;
      const end = exprInput.selectionEnd ?? exprInput.value.length;
      const val = exprInput.value;
      exprInput.value = val.slice(0, start) + text + val.slice(end);
      const pos = start + text.length - cursorBack;
      exprInput.setSelectionRange(pos, pos);
      exprInput.focus();
      updateLivePreview();
    }

    function renderKeypad() {
      const keys = KEYPAD_GROUPS[state.keypadTab] || KEYPAD_GROUPS.algebra;
      keypadGridEl.style.display = state.keypadOpen ? '' : 'none';
      keypadGridEl.innerHTML = keys.map((k, idx) => `
        <button type="button" class="vm-key-btn" data-kidx="${idx}">${escapeHtml(k.label)}</button>
      `).join('');
      keypadGridEl.querySelectorAll('.vm-key-btn').forEach((b) => {
        b.addEventListener('click', () => {
          const item = keys[Number(b.dataset.kidx)];
          clickSound();
          insertAtCursor(item.insert, item.cursorBack || 0);
        });
      });
    }

    root.querySelectorAll('[data-kptab]').forEach((b) => {
      b.addEventListener('click', () => {
        state.keypadTab = b.dataset.kptab;
        clickSound();
        root.querySelectorAll('[data-kptab]').forEach((x) => x.classList.toggle('is-active', x.dataset.kptab === state.keypadTab));
        if (!state.keypadOpen) {
          state.keypadOpen = true;
          root.querySelector('[data-act="toggle-keypad"]').textContent = 'Hide Keypad';
        }
        renderKeypad();
      });
    });

    root.querySelector('[data-act="toggle-keypad"]').addEventListener('click', (e) => {
      state.keypadOpen = !state.keypadOpen;
      clickSound();
      e.currentTarget.textContent = state.keypadOpen ? 'Hide Keypad' : 'Show Keypad';
      renderKeypad();
    });

    // ── History Tape ──────────────────────────────────────────────────────

    function pushHistory(entry) {
      // Avoid duplicating identical consecutive entry
      if (state.history.length && state.history[0].expr === entry.expr && state.history[0].mode === entry.mode) {
        state.history[0].answer = entry.answer;
      } else {
        state.history.unshift(entry);
      }
      saveHistory(state.history);
      renderHistory();
    }

    function renderHistory() {
      const sorted = [
        ...state.history.filter((h) => h.pinned),
        ...state.history.filter((h) => !h.pinned)
      ];
      if (!sorted.length) {
        historyListEl.innerHTML = `<div class="vm-tiny-note" style="padding:12px 6px;">Solved problems will appear here. Pin important homework steps to keep them at the top.</div>`;
        return;
      }
      historyListEl.innerHTML = sorted.map((h) => `
        <div class="vm-hist-item ${h.pinned ? 'is-pinned' : ''}" data-hid="${escapeHtml(h.id)}">
          <div class="vm-hist-top">
            <span class="vm-hist-meta">${escapeHtml(h.mode)}</span>
            <button type="button" class="vm-pin-btn ${h.pinned ? 'is-pinned' : ''}" data-act="pin" title="${h.pinned ? 'Unpin' : 'Pin'}">${h.pinned ? 'Pinned' : 'Pin'}</button>
          </div>
          <div class="vm-hist-expr">${escapeHtml(h.expr)}</div>
          <div class="vm-hist-ans">${escapeHtml(h.answer)}</div>
        </div>
      `).join('');

      historyListEl.querySelectorAll('.vm-hist-item').forEach((el) => {
        const id = el.dataset.hid;
        el.addEventListener('click', (e) => {
          if (e.target.closest('[data-act="pin"]')) return;
          const item = state.history.find((x) => x.id === id);
          if (!item) return;
          clickSound();
          loadIntoSolver(item.expr, item.mode);
        });
        el.querySelector('[data-act="pin"]').addEventListener('click', (e) => {
          e.stopPropagation();
          const item = state.history.find((x) => x.id === id);
          if (!item) return;
          item.pinned = !item.pinned;
          clickSound();
          saveHistory(state.history);
          renderHistory();
        });
      });
    }

    root.querySelector('[data-act="clear-history"]').addEventListener('click', () => {
      state.history = state.history.filter((h) => h.pinned);
      clickSound();
      saveHistory(state.history);
      renderHistory();
    });

    root.querySelector('[data-act="insert-ans"]').addEventListener('click', () => {
      clickSound();
      switchTab('solver');
      insertAtCursor('ans');
    });

    // ── Triangle Solver Wiring ────────────────────────────────────────────

    function renderTriangleDiagram(sol) {
      const { A, B, C } = sol.vertices;
      const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
      const mAB = mid(A, B);
      const mBC = mid(B, C);
      const mAC = mid(A, C);
      return `
        <div class="vm-tri-svg-wrap">
          <svg viewBox="0 0 280 190" width="280" height="190" aria-label="Solved triangle diagram">
            <polygon points="${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}"
              fill="var(--vault-accent-soft, rgba(99,102,241,0.18))"
              stroke="var(--vault-accent-primary, #818cf8)" stroke-width="2.2" stroke-linejoin="round" />
            <circle cx="${A.x}" cy="${A.y}" r="3.2" fill="var(--vault-text-primary, #fff)" />
            <circle cx="${B.x}" cy="${B.y}" r="3.2" fill="var(--vault-text-primary, #fff)" />
            <circle cx="${C.x}" cy="${C.y}" r="3.2" fill="var(--vault-text-primary, #fff)" />
            <text x="${A.x - 12}" y="${A.y + 14}" fill="var(--vault-text-primary, #fff)" font-size="11" font-weight="700">A (${formatDecimal(sol.anglesDeg.A, 1)}&deg;)</text>
            <text x="${B.x - 16}" y="${B.y + 14}" fill="var(--vault-text-primary, #fff)" font-size="11" font-weight="700">B (${formatDecimal(sol.anglesDeg.B, 1)}&deg;)</text>
            <text x="${C.x}" y="${C.y - 10}" text-anchor="middle" fill="var(--vault-text-primary, #fff)" font-size="11" font-weight="700">C (${formatDecimal(sol.anglesDeg.C, 1)}&deg;)</text>
            <text x="${mAB.x}" y="${mAB.y + 13}" text-anchor="middle" fill="#38bdf8" font-size="10.5" font-family="monospace">c=${formatDecimal(sol.sides.c, 2)}</text>
            <text x="${mBC.x + 12}" y="${mBC.y}" fill="#f472b6" font-size="10.5" font-family="monospace">a=${formatDecimal(sol.sides.a, 2)}</text>
            <text x="${mAC.x - 12}" y="${mAC.y}" text-anchor="end" fill="#34d399" font-size="10.5" font-family="monospace">b=${formatDecimal(sol.sides.b, 2)}</text>
          </svg>
        </div>
      `;
    }

    function runTriangleSolver() {
      const vals = {};
      root.querySelectorAll('[data-tri]').forEach((inp) => {
        vals[inp.dataset.tri] = inp.value;
      });
      const res = solveTriangle(vals, state.angleMode);
      if (!res.ok) {
        triResultEl.innerHTML = `
          <div class="vm-result-card is-error" style="padding:10px 12px;">
            <div style="color:#fb7185;font-weight:600;font-size:12.5px;">${escapeHtml(res.error)}</div>
            ${res.quip ? `<div class="vm-quip">${escapeHtml(res.quip)}</div>` : ''}
          </div>
        `;
        return;
      }

      triResultEl.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span class="vm-sec-label">${escapeHtml(res.caseType)}</span>
            <button type="button" class="vm-mini-btn ${state.triStepsOpen ? 'is-active' : ''}" data-act="tri-steps">${state.triStepsOpen ? 'Hide Steps' : 'Show Steps'}</button>
          </div>
          ${res.solutions.map((sol) => `
            <div class="vm-sub-box" style="gap:8px;padding:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>${escapeHtml(sol.label)}</strong>
                <span class="vm-tiny-note">${escapeHtml(sol.classification)} &middot; Area ${formatDecimal(sol.area, 3)} &middot; P ${formatDecimal(sol.perimeter, 3)}</span>
              </div>
              ${renderTriangleDiagram(sol)}
              <div class="vm-stats-grid" style="grid-template-columns:repeat(3,1fr);">
                <div class="vm-stat-cell"><div class="vm-stat-k">Side a</div><div class="vm-stat-v">${formatDecimal(sol.sides.a, 4)}</div></div>
                <div class="vm-stat-cell"><div class="vm-stat-k">Side b</div><div class="vm-stat-v">${formatDecimal(sol.sides.b, 4)}</div></div>
                <div class="vm-stat-cell"><div class="vm-stat-k">Side c</div><div class="vm-stat-v">${formatDecimal(sol.sides.c, 4)}</div></div>
                <div class="vm-stat-cell"><div class="vm-stat-k">Angle A</div><div class="vm-stat-v">${formatDecimal(sol.anglesDeg.A, 2)}&deg;</div></div>
                <div class="vm-stat-cell"><div class="vm-stat-k">Angle B</div><div class="vm-stat-v">${formatDecimal(sol.anglesDeg.B, 2)}&deg;</div></div>
                <div class="vm-stat-cell"><div class="vm-stat-k">Angle C</div><div class="vm-stat-v">${formatDecimal(sol.anglesDeg.C, 2)}&deg;</div></div>
              </div>
              ${state.triStepsOpen ? `
                <div class="vm-steps-wrap">
                  ${sol.steps.map((st, idx) => `
                    <div class="vm-step-row">
                      <div class="vm-step-num">${idx + 1}</div>
                      <div><div class="vm-step-rule">${escapeHtml(st.rule)}</div><div class="vm-step-detail">${escapeHtml(st.detail)}</div></div>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          `).join('')}
        </div>
      `;

      const stBtn = triResultEl.querySelector('[data-act="tri-steps"]');
      if (stBtn) {
        stBtn.addEventListener('click', () => {
          state.triStepsOpen = !state.triStepsOpen;
          clickSound();
          runTriangleSolver();
        });
      }
    }

    root.querySelector('[data-act="solve-tri"]').addEventListener('click', () => {
      clickSound();
      runTriangleSolver();
    });

    root.querySelectorAll('[data-tri-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clickSound();
        const preset = btn.dataset.triPreset;
        const map = preset === 'right'
          ? { a: '3', b: '4', c: '', A: '', B: '', C: state.angleMode === 'rad' ? 'pi/2' : '90' }
          : preset === 'ssa'
            ? { a: '7', b: '10', c: '', A: state.angleMode === 'rad' ? 'pi/6' : '30', B: '', C: '' }
            : { a: '', b: '', c: '', A: '', B: '', C: '' };
        root.querySelectorAll('[data-tri]').forEach((inp) => { inp.value = map[inp.dataset.tri] || ''; });
        if (preset !== 'clear') runTriangleSolver();
        else triResultEl.innerHTML = '';
      });
    });

    // ── Tools Pane (Statistics, Matrices, Unit Converter) ─────────────────

    root.querySelectorAll('[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTool = btn.dataset.tool;
        clickSound();
        root.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('is-active', b.dataset.tool === state.activeTool));
        renderToolsPane();
      });
    });

    function renderToolsPane() {
      if (state.activeTool === 'stats') renderStatsTool();
      else if (state.activeTool === 'matrix') renderMatrixTool();
      else renderUnitsTool();
    }

    function renderStatsTool() {
      toolMountEl.innerHTML = `
        <div class="vm-trig-grid">
          <div class="vm-panel-card">
            <div class="vm-graph-sec-head">
              <span class="vm-sec-label">Quick Statistics</span>
              <span class="vm-tiny-note">Comma or space separated</span>
            </div>
            <div class="vm-field">
              <textarea rows="3" data-role="stats-in">12, 15, 18, 18, 21, 24, 29, 31</textarea>
            </div>
            <div><button type="button" class="vm-primary-btn" data-act="run-stats">Analyze Dataset</button></div>
            <div data-role="stats-out"></div>
          </div>

          <div class="vm-panel-card">
            <div class="vm-graph-sec-head">
              <span class="vm-sec-label">Linear Regression (Least Squares)</span>
              <span class="vm-tiny-note">One x, y pair per line</span>
            </div>
            <div class="vm-field">
              <textarea rows="4" data-role="reg-in">1, 2.1\n2, 3.9\n3, 6.2\n4, 7.8\n5, 10.1</textarea>
            </div>
            <div><button type="button" class="vm-primary-btn" data-act="run-reg">Fit Line</button></div>
            <div data-role="reg-out"></div>
          </div>
        </div>
      `;

      const statsIn = toolMountEl.querySelector('[data-role="stats-in"]');
      const statsOut = toolMountEl.querySelector('[data-role="stats-out"]');
      const regIn = toolMountEl.querySelector('[data-role="reg-in"]');
      const regOut = toolMountEl.querySelector('[data-role="reg-out"]');

      const runStats = () => {
        const res = computeStatistics(statsIn.value);
        if (!res.ok) {
          statsOut.innerHTML = `<div style="color:#fb7185;font-size:12px;">${escapeHtml(res.error)}</div>`;
          return;
        }
        const cells = [
          ['Count (n)', res.count],
          ['Mean (\u03BC)', `${formatDecimal(res.mean, 4)}`],
          ['Median', formatDecimal(res.median, 4)],
          ['Mode', res.modes.length ? res.modes.map((v) => formatDecimal(v, 3)).join(', ') : 'None'],
          ['Pop Std (\u03C3)', formatDecimal(res.popStdDev, 4)],
          ['Sample Std (s)', Number.isFinite(res.sampleStdDev) ? formatDecimal(res.sampleStdDev, 4) : 'N/A'],
          ['Q1 / Q3', `${formatDecimal(res.q1, 3)} / ${formatDecimal(res.q3, 3)}`],
          ['IQR', formatDecimal(res.iqr, 4)],
          ['Min / Max', `${formatDecimal(res.min, 3)} / ${formatDecimal(res.max, 3)}`]
        ];
        statsOut.innerHTML = `
          <div class="vm-stats-grid">
            ${cells.map(([k, v]) => `<div class="vm-stat-cell"><div class="vm-stat-k">${escapeHtml(k)}</div><div class="vm-stat-v">${escapeHtml(v)}</div></div>`).join('')}
          </div>
        `;
      };

      const runReg = () => {
        const res = computeLinearRegression(regIn.value);
        if (!res.ok) {
          regOut.innerHTML = `<div style="color:#fb7185;font-size:12px;">${escapeHtml(res.error)}</div>`;
          return;
        }
        regOut.innerHTML = `
          <div class="vm-sub-box" style="gap:8px;padding:10px;">
            <div class="vm-mono" style="font-size:15px;font-weight:700;">${escapeHtml(res.equation)}</div>
            <div class="vm-tiny-note">Pearson r = ${formatDecimal(res.r, 5)} &middot; R&sup2; = ${formatDecimal(res.r2, 5)} &middot; n = ${res.count} points</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="vm-mini-btn vm-accent-btn" data-act="plot-reg">Plot Line &amp; Points in Graph</button>
              <button type="button" class="vm-mini-btn" data-act="copy-reg">Copy LaTeX</button>
            </div>
          </div>
        `;
        regOut.querySelector('[data-act="plot-reg"]').addEventListener('click', () => {
          clickSound();
          switchTab('graph');
          const g = ensureGraphMounted();
          g.loadFromSolver({ expr: res.plotExpr, points: res.points });
        });
        const copyBtn = regOut.querySelector('[data-act="copy-reg"]');
        copyBtn.addEventListener('click', () => {
          clickSound();
          copyToClipboard(res.latex, copyBtn);
        });
      };

      toolMountEl.querySelector('[data-act="run-stats"]').addEventListener('click', () => { clickSound(); runStats(); });
      toolMountEl.querySelector('[data-act="run-reg"]').addEventListener('click', () => { clickSound(); runReg(); });
      runStats();
      runReg();
    }

    function renderMatrixTool() {
      const sz = state.matrixSize;
      const buildGridHtml = (which, grid) => {
        let cells = '';
        for (let r = 0; r < sz; r++) {
          for (let c = 0; c < sz; c++) {
            cells += `<input type="text" class="vm-mat-cell" data-mat="${which}" data-r="${r}" data-c="${c}" value="${escapeHtml(grid[r][c])}" />`;
          }
        }
        return `<div class="vm-mat-grid is-${sz}">${cells}</div>`;
      };

      toolMountEl.innerHTML = `
        <div class="vm-panel-card">
          <div class="vm-graph-sec-head">
            <span class="vm-sec-label">Exact Matrix Calculator</span>
            <div class="vm-seg">
              <button type="button" data-msz="2" class="${sz === 2 ? 'is-active' : ''}">2&times;2</button>
              <button type="button" data-msz="3" class="${sz === 3 ? 'is-active' : ''}">3&times;3</button>
            </div>
          </div>

          <div class="vm-mat-pair">
            <div>
              <div class="vm-tiny-note" style="margin-bottom:5px;">Matrix A (accepts fractions like 1/2)</div>
              ${buildGridHtml('A', state.matA)}
            </div>
            <div>
              <div class="vm-tiny-note" style="margin-bottom:5px;">Matrix B</div>
              ${buildGridHtml('B', state.matB)}
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            <button type="button" class="vm-mini-btn vm-accent-btn" data-mop="add">A + B</button>
            <button type="button" class="vm-mini-btn vm-accent-btn" data-mop="sub">A &minus; B</button>
            <button type="button" class="vm-mini-btn vm-accent-btn" data-mop="mul">A &middot; B</button>
            <button type="button" class="vm-mini-btn" data-mop="det">det(A)</button>
            <button type="button" class="vm-mini-btn" data-mop="transpose">A&#7488;</button>
            <button type="button" class="vm-mini-btn" data-mop="inv">A&#8315;&sup1; (Inverse)</button>
          </div>

          <div data-role="mat-result"></div>
        </div>
      `;

      toolMountEl.querySelectorAll('[data-msz]').forEach((b) => {
        b.addEventListener('click', () => {
          state.matrixSize = Number(b.dataset.msz);
          clickSound();
          renderMatrixTool();
        });
      });

      toolMountEl.querySelectorAll('.vm-mat-cell').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          const r = Number(e.target.dataset.r);
          const c = Number(e.target.dataset.c);
          if (e.target.dataset.mat === 'A') state.matA[r][c] = e.target.value;
          else state.matB[r][c] = e.target.value;
        });
      });

      const matResEl = toolMountEl.querySelector('[data-role="mat-result"]');
      const paintMatrixResult = () => {
        const res = state.lastMatrixRes;
        if (!res) return;
        if (!res.ok) {
          matResEl.innerHTML = `
            <div class="vm-result-card is-error" style="padding:10px 12px;">
              <div style="color:#fb7185;font-weight:600;">${escapeHtml(res.error)}</div>
              ${res.quip ? `<div class="vm-quip">${escapeHtml(res.quip)}</div>` : ''}
            </div>
          `;
          return;
        }
        const useExact = state.matrixFormat === 'exact';
        let bodyHtml = '';
        if (res.kind === 'scalar') {
          bodyHtml = `<div class="vm-answer-value">${escapeHtml(useExact ? res.exact : res.decimal)}</div>`;
        } else {
          const grid = useExact ? res.exactGrid : res.decimalGrid;
          const cols = grid[0].length;
          bodyHtml = `
            <div style="padding:6px 0;">
              <div class="vm-mat-out" style="grid-template-columns:repeat(${cols}, auto);">
                ${grid.flat().map((cell) => `<span>${escapeHtml(cell)}</span>`).join('')}
              </div>
            </div>
          `;
        }

        matResEl.innerHTML = `
          <div class="vm-sub-box" style="padding:12px;gap:8px;">
            <div class="vm-result-head">
              <span class="vm-result-title">${escapeHtml(res.title)}</span>
              <div class="vm-result-actions">
                <div class="vm-seg">
                  <button type="button" data-mfmt="exact" class="${useExact ? 'is-active' : ''}">Exact</button>
                  <button type="button" data-mfmt="decimal" class="${!useExact ? 'is-active' : ''}">Decimal</button>
                </div>
                <button type="button" class="vm-mini-btn" data-act="mcopy-text">Copy Text</button>
                <button type="button" class="vm-mini-btn" data-act="mcopy-latex">Copy LaTeX</button>
                <button type="button" class="vm-mini-btn ${state.matrixStepsOpen ? 'is-active' : ''}" data-act="msteps">${state.matrixStepsOpen ? 'Hide Steps' : 'Show Steps'}</button>
              </div>
            </div>
            ${bodyHtml}
            ${state.matrixStepsOpen && res.steps ? `
              <div class="vm-steps-wrap">
                ${res.steps.map((st, idx) => `
                  <div class="vm-step-row">
                    <div class="vm-step-num">${idx + 1}</div>
                    <div><div class="vm-step-rule">${escapeHtml(st.rule)}</div><div class="vm-step-detail">${escapeHtml(st.detail)}</div></div>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </div>
        `;

        matResEl.querySelectorAll('[data-mfmt]').forEach((b) => {
          b.addEventListener('click', () => { state.matrixFormat = b.dataset.mfmt; clickSound(); paintMatrixResult(); });
        });
        const ct = matResEl.querySelector('[data-act="mcopy-text"]');
        ct.addEventListener('click', () => { clickSound(); copyToClipboard(res.text, ct); });
        const cl = matResEl.querySelector('[data-act="mcopy-latex"]');
        cl.addEventListener('click', () => { clickSound(); copyToClipboard(res.latex, cl); });
        matResEl.querySelector('[data-act="msteps"]').addEventListener('click', () => {
          state.matrixStepsOpen = !state.matrixStepsOpen;
          clickSound();
          paintMatrixResult();
        });
      };

      toolMountEl.querySelectorAll('[data-mop]').forEach((b) => {
        b.addEventListener('click', () => {
          clickSound();
          state.lastMatrixRes = computeMatrixOp(b.dataset.mop, state.matA, state.matB, state.matrixSize);
          paintMatrixResult();
        });
      });

      paintMatrixResult();
    }

    function renderUnitsTool() {
      const cat = UNIT_CATEGORIES.find((c) => c.id === state.unitCat) || UNIT_CATEGORIES[0];
      if (!cat.units.some((u) => u.key === state.unitFrom)) state.unitFrom = cat.units[0].key;
      if (!cat.units.some((u) => u.key === state.unitTo)) state.unitTo = cat.units[Math.min(1, cat.units.length - 1)].key;

      toolMountEl.innerHTML = `
        <div class="vm-panel-card" style="max-width:680px;">
          <div class="vm-subnav">
            ${UNIT_CATEGORIES.map((c) => `<button type="button" class="vm-mode-btn ${c.id === cat.id ? 'is-active' : ''}" data-ucat="${c.id}">${escapeHtml(c.label)}</button>`).join('')}
          </div>

          <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:end;">
            <div class="vm-field">
              <label>Value (expressions like pi/3 work!)</label>
              <input type="text" data-role="u-val" value="${escapeHtml(state.unitVal)}" />
            </div>
            <button type="button" class="vm-mini-btn" data-act="u-swap" style="height:32px;" title="Swap units">&harr;</button>
            <div class="vm-field">
              <label>Result</label>
              <input type="text" data-role="u-out" readonly />
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div class="vm-field">
              <label>From</label>
              <select data-role="u-from">
                ${cat.units.map((u) => `<option value="${u.key}" ${u.key === state.unitFrom ? 'selected' : ''}>${escapeHtml(u.label)}</option>`).join('')}
              </select>
            </div>
            <div class="vm-field">
              <label>To</label>
              <select data-role="u-to">
                ${cat.units.map((u) => `<option value="${u.key}" ${u.key === state.unitTo ? 'selected' : ''}>${escapeHtml(u.label)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="vm-tiny-note" data-role="u-note"></div>
        </div>
      `;

      const valEl = toolMountEl.querySelector('[data-role="u-val"]');
      const outEl = toolMountEl.querySelector('[data-role="u-out"]');
      const fromEl = toolMountEl.querySelector('[data-role="u-from"]');
      const toEl = toolMountEl.querySelector('[data-role="u-to"]');
      const noteEl = toolMountEl.querySelector('[data-role="u-note"]');

      const recalc = () => {
        const res = convertUnit(state.unitCat, state.unitFrom, state.unitTo, state.unitVal);
        if (!res.ok) {
          outEl.value = '';
          noteEl.textContent = res.error;
          return;
        }
        outEl.value = res.exact !== res.decimal ? `${res.exact}  (\u2248 ${res.decimal})` : res.decimal;
        noteEl.textContent = res.quip ? `${res.formula} \u00B7 ${res.quip}` : res.formula;
      };

      toolMountEl.querySelectorAll('[data-ucat]').forEach((b) => {
        b.addEventListener('click', () => {
          state.unitCat = b.dataset.ucat;
          clickSound();
          renderUnitsTool();
        });
      });
      valEl.addEventListener('input', (e) => { state.unitVal = e.target.value; recalc(); });
      fromEl.addEventListener('change', (e) => { state.unitFrom = e.target.value; recalc(); });
      toEl.addEventListener('change', (e) => { state.unitTo = e.target.value; recalc(); });
      toolMountEl.querySelector('[data-act="u-swap"]').addEventListener('click', () => {
        const tmp = state.unitFrom;
        state.unitFrom = state.unitTo;
        state.unitTo = tmp;
        clickSound();
        renderUnitsTool();
      });
      recalc();
    }

    // ── Formula Cheat Sheet ───────────────────────────────────────────────

    function renderFormulas() {
      const q = state.formulaQuery.trim().toLowerCase();
      const filtered = FORMULA_CATALOG.filter((f) => {
        if (state.formulaCat !== 'All' && f.category !== state.formulaCat) return false;
        if (!q) return true;
        return (
          f.title.toLowerCase().includes(q) ||
          f.formula.toLowerCase().includes(q) ||
          f.note.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q)
        );
      });

      if (!filtered.length) {
        formulaGridEl.innerHTML = `<div class="vm-tiny-note">No formulas matched "${escapeHtml(state.formulaQuery)}".</div>`;
        return;
      }

      formulaGridEl.innerHTML = filtered.map((f) => `
        <article class="vm-formula-card">
          <div class="vm-formula-cat">${escapeHtml(f.category)}</div>
          <div class="vm-formula-title">${escapeHtml(f.title)}</div>
          <div class="vm-formula-expr">${escapeHtml(f.formula)}</div>
          <div class="vm-formula-note">${escapeHtml(f.note)}</div>
          <div class="vm-formula-foot">
            <button type="button" class="vm-mini-btn" data-flatex="${escapeHtml(f.id)}">Copy LaTeX</button>
            <button type="button" class="vm-mini-btn vm-accent-btn" data-finsert="${escapeHtml(f.id)}">Insert into Solver</button>
          </div>
        </article>
      `).join('');

      formulaGridEl.querySelectorAll('[data-flatex]').forEach((b) => {
        b.addEventListener('click', () => {
          const item = FORMULA_CATALOG.find((x) => x.id === b.dataset.flatex);
          if (!item) return;
          clickSound();
          copyToClipboard(item.latex, b);
        });
      });

      formulaGridEl.querySelectorAll('[data-finsert]').forEach((b) => {
        b.addEventListener('click', () => {
          const item = FORMULA_CATALOG.find((x) => x.id === b.dataset.finsert);
          if (!item) return;
          clickSound();
          loadIntoSolver(item.solverTemplate, item.solverMode || 'auto', item.solverOpts || {});
        });
      });
    }

    root.querySelectorAll('[data-fcat]').forEach((b) => {
      b.addEventListener('click', () => {
        state.formulaCat = b.dataset.fcat;
        clickSound();
        root.querySelectorAll('[data-fcat]').forEach((x) => x.classList.toggle('is-active', x.dataset.fcat === state.formulaCat));
        renderFormulas();
      });
    });

    formulaSearchEl.addEventListener('input', (e) => {
      state.formulaQuery = e.target.value;
      renderFormulas();
    });

    // ── VaultOS Theme & Accent Reactivity ─────────────────────────────────

    const unsubSettings = store.on('settings:changed', () => {
      requestAnimationFrame(() => {
        if (graphController) graphController.redraw();
        if (unitCircleController) unitCircleController.redraw();
      });
    });

    // Initial render
    renderModeStrip();
    renderSubopts();
    renderKeypad();
    renderEmptySolverState();
    renderHistory();

    return {
      unmount() {
        layoutRo.disconnect();
        if (typeof unsubSettings === 'function') unsubSettings();
        if (graphController) graphController.destroy();
        if (unitCircleController) unitCircleController.destroy();
      }
    };
  }
};

export default AppManifest;
