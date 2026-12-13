/**
 * ============================================================================
 *  2AM DEV JOURNAL — MathCAS.js (Algebra, Trig & Early Calculus Symbolic CAS)
 *  What this does: The brain behind VaultMath Studio. Solves equations
 *  (linear, quadratic w/ exact radicals & complex roots, cubics/polynomials,
 *  rational equations, absolute value, inequalities, trig equations, and
 *  2x2/3x3 systems), factors/expands/simplifies expressions, computes symbolic
 *  derivatives (including implicit dy/dx), indefinite & definite integrals,
 *  limits (including one-sided, infinity, and L'Hopital), tangent lines,
 *  critical/inflection points, and Taylor/Maclaurin series.
 *
 *  Every solver returns a unified result envelope:
 *    { ok, mode, title, exact, decimal, latex, steps: [{ rule, detail }],
 *      hints, plotSpec, quip }
 * ============================================================================
 */

import {
  parseExpression,
  astToPretty,
  astToLatex,
  evalReal,
  evalComplex,
  getVariables,
  hasImaginary,
  formatExactScalar,
  formatComplexNumber,
  formatDecimal,
  simplifyRadical,
  toRational,
  gcd,
  substituteAst
} from '../MathParser.js';

import { simplifyAst, pickDivZeroQuip } from './simplify.js';
import { astToPoly, polyDegree } from './polynomials.js';
import { solvePolyRoots, solveNumericRealRoots } from './equationSolver.js';
import { differentiateAst } from './differentiation.js';

export function solveLimit(exprStr, targetStr = '0', direction = 'both', angleMode = 'rad') {
  const parsed = parseExpression(exprStr);
  const vars = Array.from(getVariables(parsed.ast));
  const v = vars[0] || 'x';
  const steps = [];
  const cleanTarget = String(targetStr || '0').trim().toLowerCase();

  // Infinity limits
  if (cleanTarget === 'inf' || cleanTarget === '+inf' || cleanTarget === 'infinity' || cleanTarget === '\u221E' ||
      cleanTarget === '-inf' || cleanTarget === '-infinity' || cleanTarget === '-\u221E') {
    const isNegInf = cleanTarget.startsWith('-');
    const sign = isNegInf ? -1 : 1;
    const samples = [1e3, 1e4, 1e5, 1e6].map((m) => evalReal(parsed.ast, { [v]: sign * m }, angleMode));
    const last = samples[samples.length - 1];
    const prev = samples[samples.length - 2];

    steps.push({ rule: 'Asymptotic Behavior', detail: `Evaluated f(${v}) as ${v} \u2192 ${isNegInf ? '-\u221E' : '\u221E'}.` });

    if (Number.isFinite(last) && Math.abs(last - prev) < 1e-4 * (1 + Math.abs(last))) {
      const ex = formatExactScalar(last);
      return {
        ok: true,
        mode: 'limit',
        title: `Limit as ${v} \u2192 ${isNegInf ? '-\u221E' : '\u221E'}`,
        exact: ex.pretty,
        decimal: formatDecimal(last, 6),
        latex: `\\lim_{${v} \\to ${isNegInf ? '-\\infty' : '\\infty'}} ${astToLatex(parsed.ast)} = ${ex.latex}`,
        steps,
        hints: parsed.hints,
        plotSpec: { expr: exprStr }
      };
    }

    if (Math.abs(last) > Math.abs(prev) * 1.8 && Math.abs(last) > 1e4) {
      const sym = last > 0 ? '\u221E' : '-\u221E';
      const tex = last > 0 ? '\\infty' : '-\\infty';
      return {
        ok: true,
        mode: 'limit',
        title: `Limit as ${v} \u2192 ${isNegInf ? '-\u221E' : '\u221E'}`,
        exact: sym,
        decimal: sym,
        latex: `\\lim_{${v} \\to ${isNegInf ? '-\\infty' : '\\infty'}} ${astToLatex(parsed.ast)} = ${tex}`,
        steps,
        hints: parsed.hints,
        plotSpec: { expr: exprStr }
      };
    }

    return {
      ok: true,
      mode: 'limit',
      title: `Limit as ${v} \u2192 ${isNegInf ? '-\u221E' : '\u221E'}`,
      exact: 'Does not exist (oscillates or diverges)',
      decimal: 'DNE',
      latex: '\\text{DNE}',
      steps,
      hints: parsed.hints,
      plotSpec: { expr: exprStr }
    };
  }

  const a = evalReal(parseExpression(cleanTarget).ast, {}, angleMode);
  if (!Number.isFinite(a)) throw new Error(`Invalid limit target "${targetStr}".`);
  const aPretty = formatExactScalar(a).pretty;
  const aLatex = formatExactScalar(a).latex;

  // 1. Direct substitution
  const direct = evalReal(parsed.ast, { [v]: a }, angleMode);
  if (Number.isFinite(direct)) {
    // Verify continuity from requested side(s)
    const rightVal = evalReal(parsed.ast, { [v]: a + 1e-6 }, angleMode);
    const leftVal = evalReal(parsed.ast, { [v]: a - 1e-6 }, angleMode);
    const matchesSide =
      (direction === 'right' && Math.abs(rightVal - direct) < 1e-3) ||
      (direction === 'left' && Math.abs(leftVal - direct) < 1e-3) ||
      (direction === 'both' && Math.abs(rightVal - direct) < 1e-3 && Math.abs(leftVal - direct) < 1e-3);
    if (matchesSide) {
      steps.push({ rule: 'Direct Substitution', detail: `Function is continuous at ${v} = ${aPretty}; substituted directly.` });
      const ex = formatExactScalar(direct);
      return {
        ok: true,
        mode: 'limit',
        title: `Limit as ${v} \u2192 ${aPretty}${direction === 'right' ? '\u207A' : direction === 'left' ? '\u207B' : ''}`,
        exact: ex.pretty,
        decimal: formatDecimal(direct, 6),
        latex: `\\lim_{${v} \\to ${aLatex}${direction === 'right' ? '^+' : direction === 'left' ? '^-' : ''}} ${astToLatex(parsed.ast)} = ${ex.latex}`,
        steps,
        hints: parsed.hints,
        plotSpec: { expr: exprStr }
      };
    }
  }

  // 2. Try symbolic L'Hopital's Rule on f(x)/g(x) when 0/0
  if (parsed.ast.type === 'op' && parsed.ast.op === '/') {
    let num = parsed.ast.left;
    let den = parsed.ast.right;
    for (let round = 1; round <= 3; round++) {
      const nv = evalReal(num, { [v]: a }, angleMode);
      const dv = evalReal(den, { [v]: a }, angleMode);
      if (Math.abs(nv) < 1e-9 && Math.abs(dv) < 1e-9) {
        try {
          num = simplifyAst(differentiateAst(num, v, []));
          den = simplifyAst(differentiateAst(den, v, []));
          steps.push({
            rule: `L'H\u00F4pital's Rule (Pass ${round})`,
            detail: `0/0 indeterminate form \u21D2 differentiated numerator (${astToPretty(num)}) and denominator (${astToPretty(den)}).`
          });
          const nextNum = evalReal(num, { [v]: a }, angleMode);
          const nextDen = evalReal(den, { [v]: a }, angleMode);
          if (Number.isFinite(nextNum) && Number.isFinite(nextDen) && Math.abs(nextDen) > 1e-10) {
            const val = nextNum / nextDen;
            const ex = formatExactScalar(val);
            return {
              ok: true,
              mode: 'limit',
              title: `Limit as ${v} \u2192 ${aPretty}`,
              exact: ex.pretty,
              decimal: formatDecimal(val, 6),
              latex: `\\lim_{${v} \\to ${aLatex}} ${astToLatex(parsed.ast)} = ${ex.latex}`,
              steps,
              hints: parsed.hints,
              plotSpec: { expr: exprStr }
            };
          }
        } catch {
          break;
        }
      } else {
        break;
      }
    }
  }

  // 3. Numerical one-sided approach
  const approach = (dirSign) => {
    const hs = [1e-3, 1e-5, 1e-7];
    const ys = hs.map((h) => evalReal(parsed.ast, { [v]: a + dirSign * h }, angleMode));
    const [y1, y2, y3] = ys;
    if (!Number.isFinite(y3)) return { kind: 'dne' };
    if (Math.abs(y3) > 1e5 && Math.abs(y3) > Math.abs(y2) * 5) {
      return { kind: 'inf', val: y3 > 0 ? Infinity : -Infinity };
    }
    if (Math.abs(y3 - y2) < 1e-3 * (1 + Math.abs(y3))) {
      return { kind: 'finite', val: y3 };
    }
    return { kind: 'dne' };
  };

  const rApp = approach(1);
  const lApp = approach(-1);
  steps.push({
    rule: 'One-Sided Approach',
    detail: `Left (${v} \u2192 ${aPretty}\u207B): ${lApp.kind === 'finite' ? formatDecimal(lApp.val) : lApp.kind === 'inf' ? (lApp.val > 0 ? '\u221E' : '-\u221E') : 'DNE'}  \u00B7  Right (${v} \u2192 ${aPretty}\u207A): ${rApp.kind === 'finite' ? formatDecimal(rApp.val) : rApp.kind === 'inf' ? (rApp.val > 0 ? '\u221E' : '-\u221E') : 'DNE'}`
  });

  const pick = direction === 'right' ? rApp : direction === 'left' ? lApp : (
    lApp.kind === 'finite' && rApp.kind === 'finite' && Math.abs(lApp.val - rApp.val) < 1e-3
      ? { kind: 'finite', val: 0.5 * (lApp.val + rApp.val) }
      : lApp.kind === 'inf' && rApp.kind === 'inf' && lApp.val === rApp.val
        ? lApp
        : { kind: 'dne' }
  );

  if (pick.kind === 'finite') {
    const ex = formatExactScalar(pick.val);
    return {
      ok: true,
      mode: 'limit',
      title: `Limit as ${v} \u2192 ${aPretty}`,
      exact: ex.pretty,
      decimal: formatDecimal(pick.val, 6),
      latex: `\\lim_{${v} \\to ${aLatex}} ${astToLatex(parsed.ast)} = ${ex.latex}`,
      steps,
      hints: parsed.hints,
      plotSpec: { expr: exprStr }
    };
  }
  if (pick.kind === 'inf') {
    const sym = pick.val > 0 ? '\u221E' : '-\u221E';
    return {
      ok: true,
      mode: 'limit',
      title: `Limit as ${v} \u2192 ${aPretty}`,
      exact: sym,
      decimal: sym,
      latex: pick.val > 0 ? '\\infty' : '-\\infty',
      steps,
      hints: parsed.hints,
      plotSpec: { expr: exprStr }
    };
  }

  return {
    ok: true,
    mode: 'limit',
    title: `Limit as ${v} \u2192 ${aPretty}`,
    exact: 'Does not exist (DNE)',
    decimal: 'DNE',
    latex: '\\text{DNE}',
    steps,
    hints: parsed.hints,
    plotSpec: { expr: exprStr },
    quip: 'Left-hand and right-hand limits refused to agree — classic jump discontinuity.'
  };
}

// ── Early Calculus: Tangent Line, Critical & Inflection Points ────────────

export function analyzeCurve(exprStr, x0Str = '1', angleMode = 'rad') {
  const parsed = parseExpression(exprStr);
  const vars = Array.from(getVariables(parsed.ast));
  const v = vars[0] || 'x';
  const x0 = evalReal(parseExpression(String(x0Str || '0')).ast, {}, angleMode);

  const d1 = simplifyAst(differentiateAst(parsed.ast, v, []));
  const d2 = simplifyAst(differentiateAst(d1, v, []));

  const y0 = evalReal(parsed.ast, { [v]: x0 }, angleMode);
  const slope = evalReal(d1, { [v]: x0 }, angleMode);
  const intercept = y0 - slope * x0;

  const mEx = formatExactScalar(slope);
  const bEx = formatExactScalar(Math.abs(intercept));
  const sign = intercept >= 0 ? ' + ' : ' \u2212 ';
  const tangentStr = Math.abs(slope) < 1e-10
    ? `y = ${formatExactScalar(y0).pretty}`
    : Math.abs(intercept) < 1e-10
      ? `y = ${mEx.pretty}${v}`
      : `y = ${mEx.pretty}${v}${sign}${bEx.pretty}`;

  // Critical points where f'(x) = 0
  const critRoots = solveNumericRealRoots(d1, v, angleMode).slice(0, 6);
  const critSummary = critRoots.map((r) => {
    const cx = r.re;
    const cy = evalReal(parsed.ast, { [v]: cx }, angleMode);
    const curv = evalReal(d2, { [v]: cx }, angleMode);
    const kind = curv > 1e-5 ? 'Local Min' : curv < -1e-5 ? 'Local Max' : 'Flat/Saddle';
    return `${kind} (${formatExactScalar(cx).pretty}, ${formatExactScalar(cy).pretty})`;
  });

  // Inflection points where f''(x) = 0 with sign change
  const inflRoots = solveNumericRealRoots(d2, v, angleMode).filter((r) => {
    const l = evalReal(d2, { [v]: r.re - 1e-3 }, angleMode);
    const ri = evalReal(d2, { [v]: r.re + 1e-3 }, angleMode);
    return Number.isFinite(l) && Number.isFinite(ri) && l * ri < 0;
  }).slice(0, 4);
  const inflSummary = inflRoots.map((r) => {
    const iy = evalReal(parsed.ast, { [v]: r.re }, angleMode);
    return `(${formatExactScalar(r.re).pretty}, ${formatExactScalar(iy).pretty})`;
  });

  const steps = [
    { rule: 'First Derivative', detail: `f'(${v}) = ${astToPretty(d1)}` },
    { rule: 'Second Derivative', detail: `f''(${v}) = ${astToPretty(d2)}` },
    { rule: `Tangent Line at ${v} = ${formatExactScalar(x0).pretty}`, detail: `f(${formatExactScalar(x0).pretty}) = ${formatExactScalar(y0).pretty}, slope m = ${mEx.pretty}  \u21D2  ${tangentStr}` },
    { rule: 'Critical Points (f\' = 0)', detail: critSummary.length ? critSummary.join('  \u00B7  ') : 'None found in [-40, 40].' },
    { rule: 'Inflection Points (f\'\' = 0)', detail: inflSummary.length ? inflSummary.join('  \u00B7  ') : 'None found in [-40, 40].' }
  ];

  return {
    ok: true,
    mode: 'analyze',
    title: `Curve Analysis at ${v} = ${formatExactScalar(x0).pretty}`,
    exact: `Tangent: ${tangentStr}${critSummary.length ? `   |   ${critSummary[0]}` : ''}`,
    decimal: `Tangent: y = ${formatDecimal(slope, 4)}${v} ${intercept >= 0 ? '+' : '-'} ${formatDecimal(Math.abs(intercept), 4)}`,
    latex: `y = ${mEx.latex}${v} ${intercept >= 0 ? '+' : '-'} ${bEx.latex}`,
    steps,
    hints: parsed.hints,
    plotSpec: { expr: exprStr, showDerivative: true, showTangent: true, tangentX: x0 }
  };
}

// ── Early Calculus: Taylor / Maclaurin Series ─────────────────────────────

export function solveTaylorSeries(exprStr, centerStr = '0', degree = 5) {
  const parsed = parseExpression(exprStr);
  const vars = Array.from(getVariables(parsed.ast));
  const v = vars[0] || 'x';
  const a = evalReal(parseExpression(String(centerStr || '0')).ast, {}, 'rad');
  const maxDeg = Math.max(1, Math.min(8, Math.round(Number(degree) || 5)));

  const steps = [];
  const termsPretty = [];
  const termsLatex = [];
  const plotTerms = [];

  let curAst = parsed.ast;
  let fact = 1;
  const sups = { '2': '\u00B2', '3': '\u00B3', '4': '\u2074', '5': '\u2075', '6': '\u2076', '7': '\u2077', '8': '\u2078' };

  for (let k = 0; k <= maxDeg; k++) {
    if (k > 0) {
      fact *= k;
      curAst = simplifyAst(differentiateAst(curAst, v, []));
    }
    const fk = evalReal(curAst, { [v]: a }, 'rad');
    if (!Number.isFinite(fk)) {
      throw new Error(`Derivative #${k} is undefined at ${v} = ${formatExactScalar(a).pretty}. Try a different center.`);
    }
    const coef = fk / fact;
    steps.push({
      rule: `Order k = ${k}`,
      detail: `f^(${k})(${formatExactScalar(a).pretty}) = ${formatExactScalar(fk).pretty}  \u21D2  c_${k} = ${formatExactScalar(coef).pretty}`
    });

    if (Math.abs(coef) < 1e-10) continue;
    const neg = coef < 0;
    const ac = Math.abs(coef);
    const cf = formatExactScalar(ac);
    const signP = termsPretty.length === 0 ? (neg ? '-' : '') : (neg ? ' \u2212 ' : ' + ');
    const signL = termsLatex.length === 0 ? (neg ? '-' : '') : (neg ? ' - ' : ' + ');
    const signPlot = plotTerms.length === 0 ? (neg ? '-' : '') : (neg ? ' - ' : ' + ');

    const isOne = Math.abs(ac - 1) < 1e-10;
    const cP = k > 0 && isOne ? '' : cf.pretty;
    const cL = k > 0 && isOne ? '' : cf.latex;

    const baseP = Math.abs(a) < 1e-10 ? v : `(${v} ${a > 0 ? '\u2212' : '+'} ${formatExactScalar(Math.abs(a)).pretty})`;
    const baseL = Math.abs(a) < 1e-10 ? v : `\\left(${v} ${a > 0 ? '-' : '+'} ${formatExactScalar(Math.abs(a)).latex}\\right)`;
    const basePlot = Math.abs(a) < 1e-10 ? v : `(${v} - ${a})`;

    const varP = k === 0 ? '' : k === 1 ? baseP : `${baseP}${sups[String(k)] || `^${k}`}`;
    const varL = k === 0 ? '' : k === 1 ? baseL : `${baseL}^{${k}}`;
    const varPlot = k === 0 ? '' : k === 1 ? `*${basePlot}` : `*${basePlot}^${k}`;

    termsPretty.push(`${signP}${cP}${varP}`);
    termsLatex.push(`${signL}${cL}${varL}`);
    plotTerms.push(`${signPlot}${ac}${varPlot}`);
  }

  const label = Math.abs(a) < 1e-10 ? `Maclaurin Series (n = ${maxDeg})` : `Taylor Series at ${v} = ${formatExactScalar(a).pretty} (n = ${maxDeg})`;
  const exact = termsPretty.join('') || '0';
  const latex = termsLatex.join('') || '0';
  return {
    ok: true,
    mode: 'taylor',
    title: label,
    exact,
    decimal: exact,
    latex,
    steps,
    hints: parsed.hints,
    plotSpec: { expr: exprStr, secondExpr: plotTerms.join('') || '0' }
  };
}

// ── Main Auto-Router Entrypoint ───────────────────────────────────────────

