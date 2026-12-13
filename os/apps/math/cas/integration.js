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

import { simplifyAst, rawNum, isNum, sameAst } from './simplify.js';
import { astToPoly, polyDegree } from './polynomials.js';

export function integrateAst(node, v = 'x', steps = []) {
  const n = simplifyAst(node);
  if (!getVariables(n).has(v)) {
    steps.push({ rule: 'Constant Integral', detail: `\u222B ${astToPretty(n)} d${v} = ${astToPretty(n)}\u00B7${v}` });
    return simplifyAst({ type: 'op', op: '*', left: n, right: { type: 'sym', name: v } });
  }

  if (n.type === 'sym' && n.name === v) {
    steps.push({ rule: 'Power Rule for Integrals', detail: `\u222B ${v} d${v} = ${v}\u00B2 / 2` });
    return { type: 'op', op: '/', left: { type: 'op', op: '^', left: n, right: rawNum(2) }, right: rawNum(2) };
  }

  if (n.type === 'unary') {
    const inner = integrateAst(n.arg, v, steps);
    return inner ? simplifyAst({ type: 'unary', op: '-', arg: inner }) : null;
  }

  if (n.type === 'op') {
    if (n.op === '+' || n.op === '-') {
      const l = integrateAst(n.left, v, steps);
      const r = integrateAst(n.right, v, steps);
      if (l && r) return simplifyAst({ type: 'op', op: n.op, left: l, right: r });
    }

    if (n.op === '*') {
      if (!getVariables(n.left).has(v)) {
        const inner = integrateAst(n.right, v, steps);
        if (inner) return simplifyAst({ type: 'op', op: '*', left: n.left, right: inner });
      }
      if (!getVariables(n.right).has(v)) {
        const inner = integrateAst(n.left, v, steps);
        if (inner) return simplifyAst({ type: 'op', op: '*', left: n.right, right: inner });
      }
      // Try expanding polynomial products!
      const poly = astToPoly(n, v);
      if (poly) return integratePoly(poly, v, steps);
    }

    if (n.op === '/') {
      if (!getVariables(n.right).has(v)) {
        const inner = integrateAst(n.left, v, steps);
        if (inner) return simplifyAst({ type: 'op', op: '/', left: inner, right: n.right });
      }
      // 1 / (a*x + b) -> (1/a)*ln|a*x + b|
      if (!getVariables(n.left).has(v)) {
        const denPoly = astToPoly(n.right, v);
        if (denPoly && polyDegree(denPoly) === 1) {
          const a = denPoly.get(1);
          steps.push({ rule: 'Logarithmic Integral', detail: `\u222B 1/(${astToPretty(n.right)}) d${v} = (1/${formatExactScalar(a).pretty}) ln|${astToPretty(n.right)}|` });
          return simplifyAst({
            type: 'op',
            op: '/',
            left: { type: 'op', op: '*', left: n.left, right: { type: 'fn', name: 'ln', args: [{ type: 'fn', name: 'abs', args: [n.right] }] } },
            right: rawNum(a)
          });
        }
        // 1 / x^k -> x^(1-k)/(1-k)
        if (n.right.type === 'op' && n.right.op === '^' && sameAst(n.right.left, { type: 'sym', name: v }) && n.right.right.type === 'num') {
          const k = n.right.right.value;
          if (Math.abs(k - 1) > 1e-9) {
            steps.push({ rule: 'Power Rule (Negative Exponent)', detail: `\u222B ${v}^(${-k}) d${v} = ${v}^(${1 - k}) / (${1 - k})` });
            return simplifyAst({
              type: 'op',
              op: '/',
              left: { type: 'op', op: '*', left: n.left, right: { type: 'op', op: '^', left: { type: 'sym', name: v }, right: rawNum(1 - k) } },
              right: rawNum(1 - k)
            });
          }
        }
        // 1 / (1 + x^2) -> atan(x)
        if (denPoly && polyDegree(denPoly) === 2 && Math.abs((denPoly.get(1) || 0)) < 1e-10 && denPoly.get(2) > 0 && denPoly.get(0) > 0) {
          const a2 = denPoly.get(0);
          const b2 = denPoly.get(2);
          const ratio = Math.sqrt(b2 / a2);
          steps.push({ rule: 'Arctangent Integral', detail: `\u222B 1/(a\u00B2 + b\u00B2x\u00B2) dx = (1/(ab)) arctan(bx/a)` });
          return simplifyAst({
            type: 'op',
            op: '*',
            left: { type: 'op', op: '/', left: n.left, right: rawNum(Math.sqrt(a2 * b2)) },
            right: { type: 'fn', name: 'atan', args: [simplifyAst({ type: 'op', op: '*', left: rawNum(ratio), right: { type: 'sym', name: v } })] }
          });
        }
      }
    }

    if (n.op === '^') {
      // (a*x + b)^k
      const basePoly = astToPoly(n.left, v);
      if (basePoly && polyDegree(basePoly) === 1 && n.right.type === 'num') {
        const a = basePoly.get(1);
        const k = n.right.value;
        if (Math.abs(k + 1) < 1e-10) {
          steps.push({ rule: 'Logarithmic Substitution', detail: `u = ${astToPretty(n.left)}, du = ${formatExactScalar(a).pretty}d${v}` });
          return simplifyAst({ type: 'op', op: '/', left: { type: 'fn', name: 'ln', args: [{ type: 'fn', name: 'abs', args: [n.left] }] }, right: rawNum(a) });
        }
        steps.push({ rule: 'Power Rule (+ Linear u-Sub)', detail: `\u222B (${astToPretty(n.left)})^${k} d${v} = (${astToPretty(n.left)})^${k + 1} / (${formatExactScalar(a * (k + 1)).pretty})` });
        return simplifyAst({
          type: 'op',
          op: '/',
          left: { type: 'op', op: '^', left: n.left, right: rawNum(k + 1) },
          right: rawNum(a * (k + 1))
        });
      }
      // e^(a*x + b)
      if (n.left.type === 'sym' && n.left.name === 'e') {
        const expPoly = astToPoly(n.right, v);
        if (expPoly && polyDegree(expPoly) === 1) {
          const a = expPoly.get(1);
          steps.push({ rule: 'Exponential Integral', detail: `\u222B e^(${astToPretty(n.right)}) d${v} = e^(${astToPretty(n.right)}) / ${formatExactScalar(a).pretty}` });
          return simplifyAst({ type: 'op', op: '/', left: n, right: rawNum(a) });
        }
      }
      // sec^2(a*x + b) -> tan(a*x + b)/a
      if (isNum(n.right, 2) && n.left.type === 'fn' && n.left.name === 'sec') {
        const argP = astToPoly(n.left.args[0], v);
        if (argP && polyDegree(argP) === 1) {
          const a = argP.get(1);
          steps.push({ rule: 'Secant-Squared Integral', detail: `\u222B sec\u00B2(u) du = tan(u)` });
          return simplifyAst({ type: 'op', op: '/', left: { type: 'fn', name: 'tan', args: [n.left.args[0]] }, right: rawNum(a) });
        }
      }
      // General polynomial power
      const poly = astToPoly(n, v);
      if (poly) return integratePoly(poly, v, steps);
    }
  }

  if (n.type === 'fn') {
    const arg = n.args[0];
    const argPoly = astToPoly(arg, v);
    if (argPoly && polyDegree(argPoly) === 1) {
      const a = argPoly.get(1);
      if (n.name === 'sin') {
        steps.push({ rule: 'Sine Integral', detail: `\u222B sin(${astToPretty(arg)}) d${v} = \u2212cos(${astToPretty(arg)}) / ${formatExactScalar(a).pretty}` });
        return simplifyAst({ type: 'op', op: '/', left: { type: 'unary', op: '-', arg: { type: 'fn', name: 'cos', args: [arg] } }, right: rawNum(a) });
      }
      if (n.name === 'cos') {
        steps.push({ rule: 'Cosine Integral', detail: `\u222B cos(${astToPretty(arg)}) d${v} = sin(${astToPretty(arg)}) / ${formatExactScalar(a).pretty}` });
        return simplifyAst({ type: 'op', op: '/', left: { type: 'fn', name: 'sin', args: [arg] }, right: rawNum(a) });
      }
      if (n.name === 'exp') {
        steps.push({ rule: 'Exponential Integral', detail: `\u222B exp(${astToPretty(arg)}) d${v} = exp(${astToPretty(arg)}) / ${formatExactScalar(a).pretty}` });
        return simplifyAst({ type: 'op', op: '/', left: n, right: rawNum(a) });
      }
      if (n.name === 'sqrt') {
        steps.push({ rule: 'Power Rule (u^(1/2))', detail: `\u222B \u221A(${astToPretty(arg)}) d${v} = (2/(3\u00B7${formatExactScalar(a).pretty}))\u00B7(${astToPretty(arg)})^(3/2)` });
        return simplifyAst({
          type: 'op',
          op: '/',
          left: { type: 'op', op: '*', left: rawNum(2), right: { type: 'op', op: '^', left: arg, right: rawNum(1.5) } },
          right: rawNum(3 * a)
        });
      }
    }
  }

  return null;
}

export function integratePoly(poly, v, steps) {
  let acc = null;
  const degs = Array.from(poly.keys()).sort((a, b) => b - a);
  for (const d of degs) {
    const c = poly.get(d);
    if (Math.abs(c) < 1e-12) continue;
    const nd = d + 1;
    const term = simplifyAst({
      type: 'op',
      op: '/',
      left: { type: 'op', op: '*', left: rawNum(c), right: { type: 'op', op: '^', left: { type: 'sym', name: v }, right: rawNum(nd) } },
      right: rawNum(nd)
    });
    acc = acc ? { type: 'op', op: '+', left: acc, right: term } : term;
  }
  steps.push({ rule: 'Polynomial Power Rule', detail: `Applied \u222B c\u00B7${v}\u207F d${v} = c\u00B7${v}^(n+1)/(n+1) term by term.` });
  return acc ? simplifyAst(acc) : rawNum(0);
}

export function simpsonIntegrate(fn, a, b, n = 400) {
  if (a === b) return 0;
  const sign = b < a ? -1 : 1;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const steps = n % 2 === 0 ? n : n + 1;
  const h = (hi - lo) / steps;
  let sum = fn(lo) + fn(hi);
  for (let i = 1; i < steps; i++) {
    const y = fn(lo + i * h);
    if (!Number.isFinite(y)) return NaN;
    sum += (i % 2 === 0 ? 2 : 4) * y;
  }
  return sign * (h / 3) * sum;
}

export function solveIntegral(exprStr, lowerStr = '', upperStr = '', angleMode = 'rad') {
  const parsed = parseExpression(exprStr);
  const vars = Array.from(getVariables(parsed.ast));
  const v = vars[0] || 'x';
  const steps = [];
  const antideriv = integrateAst(parsed.ast, v, steps);

  const hasBounds = lowerStr !== '' && upperStr !== '' && lowerStr != null && upperStr != null;
  if (hasBounds) {
    const a = evalReal(parseExpression(String(lowerStr)).ast, {}, angleMode);
    const b = evalReal(parseExpression(String(upperStr)).ast, {}, angleMode);
    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      throw new Error('Definite integral bounds must be finite numbers (e.g. 0 and pi).');
    }

    let val = NaN;
    if (antideriv) {
      const fb = evalReal(antideriv, { [v]: b }, angleMode);
      const fa = evalReal(antideriv, { [v]: a }, angleMode);
      if (Number.isFinite(fb) && Number.isFinite(fa)) {
        val = fb - fa;
        steps.push({
          rule: 'Fundamental Theorem of Calculus',
          detail: `F(${formatExactScalar(b).pretty}) \u2212 F(${formatExactScalar(a).pretty}) = ${formatExactScalar(fb).pretty} \u2212 (${formatExactScalar(fa).pretty})`
        });
      }
    }
    if (!Number.isFinite(val)) {
      val = simpsonIntegrate((t) => evalReal(parsed.ast, { [v]: t }, angleMode), a, b, 600);
      steps.push({
        rule: 'Adaptive Simpson Integration',
        detail: `No elementary closed-form antiderivative matched; evaluated definite area over [${formatExactScalar(a).pretty}, ${formatExactScalar(b).pretty}] numerically.`
      });
    }

    const ex = formatExactScalar(val);
    return {
      ok: true,
      mode: 'integral',
      title: `Definite Integral on [${formatExactScalar(a).pretty}, ${formatExactScalar(b).pretty}]`,
      exact: ex.pretty,
      decimal: formatDecimal(val, 6),
      latex: `\\int_{${formatExactScalar(a).latex}}^{${formatExactScalar(b).latex}} ${astToLatex(parsed.ast)}\\,d${v} = ${ex.latex}`,
      steps,
      hints: parsed.hints,
      plotSpec: { expr: exprStr, showIntegral: true, integralA: a, integralB: b }
    };
  }

  if (!antideriv) {
    throw new Error('Could not find a closed-form elementary antiderivative. Add lower and upper bounds to compute the exact numerical area!');
  }

  return {
    ok: true,
    mode: 'integral',
    title: 'Indefinite Integral',
    exact: `${astToPretty(antideriv)} + C`,
    decimal: `${astToPretty(antideriv)} + C`,
    latex: `\\int ${astToLatex(parsed.ast)}\\,d${v} = ${astToLatex(antideriv)} + C`,
    steps,
    hints: parsed.hints,
    plotSpec: { expr: exprStr }
  };
}

// ── Early Calculus: Limits (Finite, One-Sided, Infinity, L'Hopital) ───────

