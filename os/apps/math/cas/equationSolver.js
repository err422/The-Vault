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

import { simplifyAst, rawNum } from './simplify.js';
import { astToPoly, polyDegree, polyToStrings, durandKernerRoots } from './polynomials.js';
import { solveSystem, solveInequality, trySolveAbsEquation, trySolveTrigEquation } from './systemsAndInequalities.js';

export function solvePolyRoots(p, varName = 'x', steps = null) {
  const deg = polyDegree(p);
  if (deg <= 0) return [];

  if (deg === 1) {
    const a = p.get(1);
    const b = p.get(0) || 0;
    const x = -b / a;
    steps?.push({ rule: 'Linear Isolation', detail: `${formatExactScalar(a).pretty}${varName} = ${formatExactScalar(-b).pretty}  \u21D2  ${varName} = ${formatExactScalar(x).pretty}` });
    return [{ re: x, im: 0 }];
  }

  if (deg === 2) {
    const a = p.get(2);
    const b = p.get(1) || 0;
    const c = p.get(0) || 0;
    const disc = b * b - 4 * a * c;
    steps?.push({ rule: 'Identify Coefficients', detail: `a = ${formatExactScalar(a).pretty}, b = ${formatExactScalar(b).pretty}, c = ${formatExactScalar(c).pretty}` });
    steps?.push({ rule: 'Discriminant', detail: `\u0394 = b\u00B2 \u2212 4ac = ${formatExactScalar(disc).pretty}` });

    if (disc >= -1e-10) {
      const s = Math.sqrt(Math.max(0, disc));
      const r1 = (-b + s) / (2 * a);
      const r2 = (-b - s) / (2 * a);
      steps?.push({ rule: 'Quadratic Formula', detail: `${varName} = (${formatExactScalar(-b).pretty} \u00B1 \u221A${formatExactScalar(Math.max(0, disc)).pretty}) / ${formatExactScalar(2 * a).pretty}` });
      return Math.abs(r1 - r2) < 1e-10 ? [{ re: r1, im: 0 }] : [{ re: r1, im: 0 }, { re: r2, im: 0 }];
    } else {
      const re = -b / (2 * a);
      const im = Math.sqrt(-disc) / (2 * Math.abs(a));
      const radInfo = simplifyRadical(-disc);
      steps?.push({ rule: 'Complex Quadratic Roots', detail: `\u0394 < 0 yields conjugate pair ${varName} = (${formatExactScalar(-b).pretty} \u00B1 ${radInfo.pretty}i) / ${formatExactScalar(2 * a).pretty}` });
      return [{ re, im }, { re, im: -im }];
    }
  }

  // Degree >= 3: Use Durand-Kerner for all real & complex roots
  const highToLow = [];
  for (let d = deg; d >= 0; d--) highToLow.push(p.get(d) || 0);
  steps?.push({ rule: `Degree-${deg} Polynomial Solver`, detail: 'Extracted all real and complex roots numerically and reconstructed exact rational roots where applicable.' });
  return durandKernerRoots(highToLow);
}

export function dedupeComplexRoots(roots) {
  const out = [];
  for (const r of roots) {
    if (!out.some((o) => Math.hypot(o.re - r.re, o.im - r.im) < 1e-6)) {
      out.push(r);
    }
  }
  return out;
}

export function formatQuadraticExactPair(a, b, c) {
  // Check if integer coefficients give clean (-b ± c√d) / (2a) exact form
  const ra = toRational(a, 100, 1e-9);
  const rb = toRational(b, 100, 1e-9);
  const rc = toRational(c, 100, 1e-9);
  if (!ra || !rb || !rc) return null;
  const lcm1 = (ra.den * rb.den) / gcd(ra.den, rb.den);
  const lcm = (lcm1 * rc.den) / gcd(lcm1, rc.den);
  const A = Math.round(a * lcm);
  const B = Math.round(b * lcm);
  const C = Math.round(c * lcm);
  const D = B * B - 4 * A * C;
  const rad = simplifyRadical(D);
  if (rad.rad === 1 && !rad.imag) return null; // Already clean rational, normal formatter is nicer

  const twoA = 2 * A;
  const g = gcd(gcd(Math.abs(B), rad.coef), Math.abs(twoA));
  let numB = -B / g;
  let numC = rad.coef / g;
  let den = twoA / g;
  if (den < 0) { numB = -numB; den = -den; }

  const radPretty = rad.rad === 1 ? (numC === 1 ? 'i' : `${numC}i`) : `${numC === 1 ? '' : numC}${rad.imag ? 'i' : ''}\u221A${rad.rad}`;
  const radLatex = rad.rad === 1 ? (numC === 1 ? 'i' : `${numC}i`) : `${numC === 1 ? '' : numC}${rad.imag ? 'i' : ''}\\sqrt{${rad.rad}}`;

  if (den === 1) {
    const p = numB === 0 ? `\u00B1${radPretty}` : `${numB} \u00B1 ${radPretty}`;
    const l = numB === 0 ? `\\pm ${radLatex}` : `${numB} \\pm ${radLatex}`;
    return { pretty: p, latex: l };
  }
  const p = numB === 0 ? `\u00B1${radPretty}/${den}` : `(${numB} \u00B1 ${radPretty})/${den}`;
  const l = numB === 0 ? `\\pm\\frac{${radLatex}}{${den}}` : `\\frac{${numB} \\pm ${radLatex}}{${den}}`;
  return { pretty: p, latex: l };
}

export function formatRootsResult(roots, varName, title, steps, plotExpr, quadExact = null) {
  if (!roots.length) {
    return {
      ok: true,
      mode: 'solve',
      title,
      exact: 'No solution (\u2205)',
      decimal: 'No solution',
      latex: '\\emptyset',
      steps,
      hints: [],
      plotSpec: plotExpr ? { expr: plotExpr } : null
    };
  }
  const exactList = roots.map((r) => formatComplexNumber(r.re, r.im, true).pretty);
  const decList = roots.map((r) => formatComplexNumber(r.re, r.im, false).pretty);
  const latexList = roots.map((r) => formatComplexNumber(r.re, r.im, true).latex);

  return {
    ok: true,
    mode: 'solve',
    title,
    exact: quadExact ? `${varName} = ${quadExact.pretty}` : `${varName} = ${exactList.join(',  ')}`,
    decimal: `${varName} = ${decList.join(',  ')}`,
    latex: quadExact ? `${varName} = ${quadExact.latex}` : `${varName} = ${latexList.join(',\\; ')}`,
    steps,
    hints: [],
    plotSpec: plotExpr ? { expr: plotExpr } : null
  };
}

/**
 * Rational equation helper: clears denominators in A/B - C/D = 0 -> A*D - C*B = 0
 * and collects denominator ASTs to check for extraneous roots.
 */
export function clearDenominators(node, denoms = []) {
  if (!node) return { num: rawNum(0), den: rawNum(1) };
  if (node.type === 'op' && node.op === '/') {
    const l = clearDenominators(node.left, denoms);
    const r = clearDenominators(node.right, denoms);
    denoms.push(node.right);
    return {
      num: { type: 'op', op: '*', left: l.num, right: r.den },
      den: { type: 'op', op: '*', left: l.den, right: r.num }
    };
  }
  if (node.type === 'op' && (node.op === '+' || node.op === '-')) {
    const l = clearDenominators(node.left, denoms);
    const r = clearDenominators(node.right, denoms);
    return {
      num: {
        type: 'op',
        op: node.op,
        left: { type: 'op', op: '*', left: l.num, right: r.den },
        right: { type: 'op', op: '*', left: r.num, right: l.den }
      },
      den: { type: 'op', op: '*', left: l.den, right: r.den }
    };
  }
  if (node.type === 'op' && node.op === '*') {
    const l = clearDenominators(node.left, denoms);
    const r = clearDenominators(node.right, denoms);
    return {
      num: { type: 'op', op: '*', left: l.num, right: r.num },
      den: { type: 'op', op: '*', left: l.den, right: r.den }
    };
  }
  if (node.type === 'unary' && node.op === '-') {
    const inner = clearDenominators(node.arg, denoms);
    return { num: { type: 'unary', op: '-', arg: inner.num }, den: inner.den };
  }
  return { num: node, den: rawNum(1) };
}

export function solveNumericRealRoots(ast, varName, angleMode) {
  const roots = [];
  const f = (x) => evalReal(ast, { [varName]: x }, angleMode);
  const step = 0.25;
  let prevX = -40;
  let prevY = f(prevX);

  for (let x = -40 + step; x <= 40; x += step) {
    const y = f(x);
    if (Number.isFinite(y) && Math.abs(y) < 1e-8) {
      if (!roots.some((r) => Math.abs(r - x) < 1e-4)) roots.push(x);
    } else if (Number.isFinite(prevY) && Number.isFinite(y) && prevY * y < 0) {
      // Bisection refinement
      let lo = prevX, hi = x, yLo = prevY;
      for (let k = 0; k < 52; k++) {
        const mid = 0.5 * (lo + hi);
        const yMid = f(mid);
        if (!Number.isFinite(yMid)) break;
        if (Math.abs(yMid) < 1e-12) { lo = hi = mid; break; }
        if (yLo * yMid <= 0) hi = mid;
        else { lo = mid; yLo = yMid; }
      }
      const root = 0.5 * (lo + hi);
      if (Math.abs(f(root)) < 1e-4 && !roots.some((r) => Math.abs(r - root) < 1e-4)) {
        roots.push(root);
      }
    }
    prevX = x;
    prevY = y;
  }
  return roots.map((r) => ({ re: r, im: 0 }));
}

export function solveSingleEquation(rawInput, angleMode = 'rad') {
  const parts = rawInput.split('=');
  if (parts.length !== 2) throw new Error('Equations must contain exactly one "=" sign.');
  const lhsP = parseExpression(parts[0]);
  const rhsP = parseExpression(parts[1]);
  const hints = [...lhsP.hints, ...rhsP.hints];

  // 1. Absolute value check
  const absRes = trySolveAbsEquation(lhsP.ast, rhsP.ast, angleMode);
  if (absRes) { absRes.hints.push(...hints); return absRes; }

  // 2. Trig equation check
  const trigRes = trySolveTrigEquation(lhsP.ast, rhsP.ast, angleMode);
  if (trigRes) { trigRes.hints.push(...hints); return trigRes; }

  const diffAst = { type: 'op', op: '-', left: lhsP.ast, right: rhsP.ast };
  const vars = Array.from(getVariables(diffAst));
  const v = vars[0] || 'x';

  if (vars.length === 0) {
    const val = evalReal(diffAst, {}, angleMode);
    const isTrue = Math.abs(val) < 1e-9;
    return {
      ok: true,
      mode: 'solve',
      title: 'Equality Check',
      exact: isTrue ? 'True (Identity)' : 'False (Contradiction)',
      decimal: isTrue ? 'True' : 'False',
      latex: isTrue ? '\\text{True}' : '\\text{False}',
      steps: [{ rule: 'Evaluate Both Sides', detail: `${formatExactScalar(evalReal(lhsP.ast, {}, angleMode)).pretty} = ${formatExactScalar(evalReal(rhsP.ast, {}, angleMode)).pretty}` }],
      hints
    };
  }

  // 3. Direct polynomial or rational equation (clear denominators!)
  const denoms = [];
  const cleared = clearDenominators(diffAst, denoms);
  const poly = astToPoly(cleared.num, v);

  if (poly) {
    const deg = polyDegree(poly);
    const steps = [];
    if (denoms.length > 0) {
      steps.push({ rule: 'Clear Denominators', detail: `Multiplied through to form ${polyToStrings(poly, v).pretty} = 0.` });
    } else {
      steps.push({ rule: 'Standard Form', detail: `${polyToStrings(poly, v).pretty} = 0` });
    }

    if (deg <= 0) {
      const c = poly.get(0) || 0;
      const msg = Math.abs(c) < 1e-10 ? 'All real numbers (Identity)' : 'No solution (\u2205)';
      return {
        ok: true,
        mode: 'solve',
        title: 'Equation Solver',
        exact: msg,
        decimal: msg,
        latex: Math.abs(c) < 1e-10 ? '\\mathbb{R}' : '\\emptyset',
        steps,
        hints
      };
    }

    let roots = solvePolyRoots(poly, v, steps);
    if (denoms.length > 0) {
      const kept = [];
      for (const r of roots) {
        if (Math.abs(r.im) < 1e-8) {
          const isZeroDen = denoms.some((d) => Math.abs(evalReal(d, { [v]: r.re }, angleMode)) < 1e-7);
          if (isZeroDen) {
            steps.push({ rule: 'Extraneous Root Removed', detail: `${v} = ${formatExactScalar(r.re).pretty} makes a denominator zero.` });
            continue;
          }
        }
        kept.push(r);
      }
      roots = kept;
    }

    const quadExact = deg === 2 && denoms.length === 0
      ? formatQuadraticExactPair(poly.get(2), poly.get(1) || 0, poly.get(0) || 0)
      : null;

    const plotExpr = `${parts[0].trim()} - (${parts[1].trim()})`;
    const res = formatRootsResult(roots, v, deg === 1 ? 'Linear Equation' : deg === 2 ? 'Quadratic Equation' : `Degree-${deg} Polynomial Equation`, steps, plotExpr, quadExact);
    res.hints.push(...hints);
    return res;
  }

  // 4. Numerical fallback for general transcendental equations
  const numRoots = solveNumericRealRoots(diffAst, v, angleMode);
  const steps = [{ rule: 'Numerical Root Search', detail: `Scanned [-40, 40] and refined roots of (${parts[0].trim()}) \u2212 (${parts[1].trim()}) = 0 via bisection.` }];
  const res = formatRootsResult(numRoots, v, 'Equation Solver (Numerical)', steps, `${parts[0].trim()} - (${parts[1].trim()})`);
  res.hints.push(...hints);
  return res;
}

// ── Early Calculus: Symbolic Differentiation ──────────────────────────────

