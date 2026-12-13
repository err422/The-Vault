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

export function differentiateAst(node, v = 'x', rules = []) {
  if (!node) return rawNum(0);

  if (node.type === 'num') {
    rules.push({ rule: 'Constant Rule', detail: `d/d${v}(${node.value}) = 0` });
    return rawNum(0);
  }

  if (node.type === 'sym') {
    if (node.name === v) {
      rules.push({ rule: 'Identity Rule', detail: `d/d${v}(${v}) = 1` });
      return rawNum(1);
    }
    return rawNum(0);
  }

  if (node.type === 'unary') {
    return simplifyAst({ type: 'unary', op: '-', arg: differentiateAst(node.arg, v, rules) });
  }

  if (node.type === 'op') {
    const { op, left: u, right: w } = node;

    if (op === '+' || op === '-') {
      rules.push({ rule: op === '+' ? 'Sum Rule' : 'Difference Rule', detail: `Differentiate ${astToPretty(u)} and ${astToPretty(w)} term by term.` });
      return simplifyAst({
        type: 'op',
        op,
        left: differentiateAst(u, v, rules),
        right: differentiateAst(w, v, rules)
      });
    }

    if (op === '*') {
      const uHasV = getVariables(u).has(v);
      const wHasV = getVariables(w).has(v);
      if (!uHasV && !wHasV) return rawNum(0);
      if (!uHasV) {
        rules.push({ rule: 'Constant Multiple Rule', detail: `Pull out constant ${astToPretty(u)} and differentiate ${astToPretty(w)}.` });
        return simplifyAst({ type: 'op', op: '*', left: u, right: differentiateAst(w, v, rules) });
      }
      if (!wHasV) {
        rules.push({ rule: 'Constant Multiple Rule', detail: `Pull out constant ${astToPretty(w)} and differentiate ${astToPretty(u)}.` });
        return simplifyAst({ type: 'op', op: '*', left: w, right: differentiateAst(u, v, rules) });
      }
      rules.push({ rule: 'Product Rule', detail: `(u\u00B7v)' = u'v + uv' with u = ${astToPretty(u)}, v = ${astToPretty(w)}.` });
      const du = differentiateAst(u, v, rules);
      const dw = differentiateAst(w, v, rules);
      return simplifyAst({
        type: 'op',
        op: '+',
        left: { type: 'op', op: '*', left: du, right: w },
        right: { type: 'op', op: '*', left: u, right: dw }
      });
    }

    if (op === '/') {
      const wHasV = getVariables(w).has(v);
      if (!wHasV) {
        return simplifyAst({ type: 'op', op: '/', left: differentiateAst(u, v, rules), right: w });
      }
      rules.push({ rule: 'Quotient Rule', detail: `(u/v)' = (u'v \u2212 uv') / v\u00B2 with u = ${astToPretty(u)}, v = ${astToPretty(w)}.` });
      const du = differentiateAst(u, v, rules);
      const dw = differentiateAst(w, v, rules);
      return simplifyAst({
        type: 'op',
        op: '/',
        left: {
          type: 'op',
          op: '-',
          left: { type: 'op', op: '*', left: du, right: w },
          right: { type: 'op', op: '*', left: u, right: dw }
        },
        right: { type: 'op', op: '^', left: w, right: rawNum(2) }
      });
    }

    if (op === '^') {
      const uHasV = getVariables(u).has(v);
      const wHasV = getVariables(w).has(v);
      if (!uHasV && !wHasV) return rawNum(0);

      // Power rule (+ chain rule): u(x)^c
      if (uHasV && !wHasV) {
        const du = differentiateAst(u, v, rules);
        rules.push({
          rule: sameAst(u, { type: 'sym', name: v }) ? 'Power Rule' : 'Power + Chain Rule',
          detail: `d/d${v}(${astToPretty(u)}^${astToPretty(w)}) = ${astToPretty(w)}\u00B7${astToPretty(u)}^(${astToPretty(simplifyAst({ type: 'op', op: '-', left: w, right: rawNum(1) }))})\u00B7(${astToPretty(du)})`
        });
        return simplifyAst({
          type: 'op',
          op: '*',
          left: {
            type: 'op',
            op: '*',
            left: w,
            right: { type: 'op', op: '^', left: u, right: simplifyAst({ type: 'op', op: '-', left: w, right: rawNum(1) }) }
          },
          right: du
        });
      }

      // Exponential rule: a^w(x)
      if (!uHasV && wHasV) {
        const dw = differentiateAst(w, v, rules);
        const isE = u.type === 'sym' && u.name === 'e';
        rules.push({
          rule: isE ? 'Exponential Rule' : 'General Exponential Rule',
          detail: isE ? `d/d${v}(e^u) = e^u \u00B7 u'` : `d/d${v}(a^u) = a^u \u00B7 ln(a) \u00B7 u'`
        });
        const basePart = isE
          ? node
          : { type: 'op', op: '*', left: node, right: { type: 'fn', name: 'ln', args: [u] } };
        return simplifyAst({ type: 'op', op: '*', left: basePart, right: dw });
      }

      // Logarithmic differentiation: u(x)^w(x)
      rules.push({ rule: 'Logarithmic Differentiation', detail: `d/d${v}(u^w) = u^w \u00B7 (w'\u00B7ln(u) + w\u00B7u'/u)` });
      const du = differentiateAst(u, v, rules);
      const dw = differentiateAst(w, v, rules);
      return simplifyAst({
        type: 'op',
        op: '*',
        left: node,
        right: {
          type: 'op',
          op: '+',
          left: { type: 'op', op: '*', left: dw, right: { type: 'fn', name: 'ln', args: [u] } },
          right: { type: 'op', op: '/', left: { type: 'op', op: '*', left: w, right: du }, right: u }
        }
      });
    }
  }

  if (node.type === 'fn') {
    const u = node.args[0];
    if (!getVariables(u).has(v)) return rawNum(0);
    const du = differentiateAst(u, v, rules);
    const isChain = !sameAst(u, { type: 'sym', name: v });
    const tag = (base) => (isChain ? `${base} + Chain Rule` : base);
    let outer = null;

    switch (node.name) {
      case 'sin':
        rules.push({ rule: tag('Sine Derivative'), detail: `d/du(sin(u)) = cos(u)` });
        outer = { type: 'fn', name: 'cos', args: [u] };
        break;
      case 'cos':
        rules.push({ rule: tag('Cosine Derivative'), detail: `d/du(cos(u)) = -sin(u)` });
        outer = { type: 'unary', op: '-', arg: { type: 'fn', name: 'sin', args: [u] } };
        break;
      case 'tan':
        rules.push({ rule: tag('Tangent Derivative'), detail: `d/du(tan(u)) = sec\u00B2(u)` });
        outer = { type: 'op', op: '^', left: { type: 'fn', name: 'sec', args: [u] }, right: rawNum(2) };
        break;
      case 'sec':
        rules.push({ rule: tag('Secant Derivative'), detail: `d/du(sec(u)) = sec(u)tan(u)` });
        outer = { type: 'op', op: '*', left: { type: 'fn', name: 'sec', args: [u] }, right: { type: 'fn', name: 'tan', args: [u] } };
        break;
      case 'csc':
        rules.push({ rule: tag('Cosecant Derivative'), detail: `d/du(csc(u)) = -csc(u)cot(u)` });
        outer = { type: 'unary', op: '-', arg: { type: 'op', op: '*', left: { type: 'fn', name: 'csc', args: [u] }, right: { type: 'fn', name: 'cot', args: [u] } } };
        break;
      case 'cot':
        rules.push({ rule: tag('Cotangent Derivative'), detail: `d/du(cot(u)) = -csc\u00B2(u)` });
        outer = { type: 'unary', op: '-', arg: { type: 'op', op: '^', left: { type: 'fn', name: 'csc', args: [u] }, right: rawNum(2) } };
        break;
      case 'exp':
        rules.push({ rule: tag('Exponential Derivative'), detail: `d/du(e^u) = e^u` });
        outer = { type: 'fn', name: 'exp', args: [u] };
        break;
      case 'ln':
        rules.push({ rule: tag('Natural Log Derivative'), detail: `d/du(ln(u)) = 1/u` });
        outer = { type: 'op', op: '/', left: rawNum(1), right: u };
        break;
      case 'log':
      case 'log10':
        rules.push({ rule: tag('Common Log Derivative'), detail: `d/du(log\u2081\u2080(u)) = 1 / (u \u00B7 ln(10))` });
        outer = { type: 'op', op: '/', left: rawNum(1), right: { type: 'op', op: '*', left: u, right: { type: 'fn', name: 'ln', args: [rawNum(10)] } } };
        break;
      case 'sqrt':
        rules.push({ rule: tag('Square Root Derivative'), detail: `d/du(\u221Au) = 1 / (2\u221Au)` });
        outer = { type: 'op', op: '/', left: rawNum(1), right: { type: 'op', op: '*', left: rawNum(2), right: { type: 'fn', name: 'sqrt', args: [u] } } };
        break;
      case 'asin':
        rules.push({ rule: tag('Arcsine Derivative'), detail: `d/du(arcsin(u)) = 1 / \u221A(1 \u2212 u\u00B2)` });
        outer = { type: 'op', op: '/', left: rawNum(1), right: { type: 'fn', name: 'sqrt', args: [{ type: 'op', op: '-', left: rawNum(1), right: { type: 'op', op: '^', left: u, right: rawNum(2) } }] } };
        break;
      case 'acos':
        rules.push({ rule: tag('Arccosine Derivative'), detail: `d/du(arccos(u)) = -1 / \u221A(1 \u2212 u\u00B2)` });
        outer = { type: 'op', op: '/', left: rawNum(-1), right: { type: 'fn', name: 'sqrt', args: [{ type: 'op', op: '-', left: rawNum(1), right: { type: 'op', op: '^', left: u, right: rawNum(2) } }] } };
        break;
      case 'atan':
        rules.push({ rule: tag('Arctangent Derivative'), detail: `d/du(arctan(u)) = 1 / (1 + u\u00B2)` });
        outer = { type: 'op', op: '/', left: rawNum(1), right: { type: 'op', op: '+', left: rawNum(1), right: { type: 'op', op: '^', left: u, right: rawNum(2) } } };
        break;
      case 'abs':
        rules.push({ rule: tag('Absolute Value Derivative'), detail: `d/du(|u|) = u / |u|` });
        outer = { type: 'op', op: '/', left: u, right: { type: 'fn', name: 'abs', args: [u] } };
        break;
      default:
        throw new Error(`Symbolic derivative for "${node.name}" is not available yet.`);
    }
    return simplifyAst({ type: 'op', op: '*', left: outer, right: du });
  }
  return rawNum(0);
}

export function solveImplicitDerivative(rawInput) {
  const parts = rawInput.split('=');
  if (parts.length !== 2) throw new Error('Implicit differentiation requires an equation in x and y (e.g. x^2 + y^2 = 25).');
  const lhsP = parseExpression(parts[0]);
  const rhsP = parseExpression(parts[1]);
  const F = simplifyAst({ type: 'op', op: '-', left: lhsP.ast, right: rhsP.ast });

  const fxRules = [];
  const fyRules = [];
  const dFdx = simplifyAst(differentiateAst(F, 'x', fxRules));
  const dFdy = simplifyAst(differentiateAst(F, 'y', fyRules));

  if (isNum(dFdy, 0)) {
    throw new Error('Could not find y in the equation for implicit differentiation dy/dx.');
  }

  const dydx = simplifyAst({
    type: 'op',
    op: '/',
    left: simplifyAst({ type: 'unary', op: '-', arg: dFdx }),
    right: dFdy
  });

  const steps = [
    { rule: 'Implicit Form F(x, y) = 0', detail: `F(x, y) = ${astToPretty(F)} = 0` },
    { rule: 'Partial Derivative \u2202F/\u2202x', detail: `\u2202F/\u2202x = ${astToPretty(dFdx)}` },
    { rule: 'Partial Derivative \u2202F/\u2202y', detail: `\u2202F/\u2202y = ${astToPretty(dFdy)}` },
    { rule: 'Implicit Differentiation Formula', detail: `dy/dx = \u2212(\u2202F/\u2202x) / (\u2202F/\u2202y) = ${astToPretty(dydx)}` }
  ];

  return {
    ok: true,
    mode: 'implicit',
    title: 'Implicit Differentiation (dy/dx)',
    exact: `dy/dx = ${astToPretty(dydx)}`,
    decimal: `dy/dx = ${astToPretty(dydx)}`,
    latex: `\\frac{dy}{dx} = ${astToLatex(dydx)}`,
    steps,
    hints: [...lhsP.hints, ...rhsP.hints]
  };
}

// ── Early Calculus: Symbolic & Numerical Integration ──────────────────────

