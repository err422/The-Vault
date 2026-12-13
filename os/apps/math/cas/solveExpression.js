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
import { astToPoly, polyDegree, polyToStrings, factorPolynomial } from './polynomials.js';
import { solveSystem, solveInequality } from './systemsAndInequalities.js';
import { solveSingleEquation } from './equationSolver.js';
import { differentiateAst, solveImplicitDerivative } from './differentiation.js';
import { solveIntegral } from './integration.js';
import { solveLimit, analyzeCurve, solveTaylorSeries } from './limitsAndSeries.js';

export function solveExpression(rawInput, mode = 'auto', opts = {}) {
  const angleMode = opts.angleMode || 'rad';
  const ansValue = opts.ansValue ?? 0;
  let input = String(rawInput || '').trim();
  if (!input) {
    throw new Error('Type a problem above — I promise I do not bite.');
  }

  // Substitute `ans` token cleanly if used
  const scope = { ans: ansValue };

  // Detect explicit command wrappers in Auto mode: d/dx(...), integrate(...), factor(...), expand(...), lim(...), taylor(...)
  if (mode === 'auto') {
    const diffMatch = input.match(/^(?:d\/d([a-z])|diff)\s*\((.*)\)$/i);
    if (diffMatch) {
      return solveExpression(diffMatch[2], 'derivative', { ...opts, varName: diffMatch[1] || 'x' });
    }
    const intMatch = input.match(/^(?:integrate|int)\s*\((.*)\)$/i);
    if (intMatch) {
      const args = splitTopLevelCommas(intMatch[1]);
      return solveIntegral(args[0], args[1] ?? '', args[2] ?? '', angleMode);
    }
    const limMatch = input.match(/^(?:lim|limit)\s*\((.*)\)$/i);
    if (limMatch) {
      const args = splitTopLevelCommas(limMatch[1]);
      if (args.length >= 2) {
        const arrow = args[0].match(/^([a-z])\s*->\s*(.+)$/i);
        if (arrow) {
          let t = arrow[2].trim();
          let dir = 'both';
          if (t.endsWith('+') && t !== '+inf') { dir = 'right'; t = t.slice(0, -1); }
          else if (t.endsWith('-') && t !== '-inf') { dir = 'left'; t = t.slice(0, -1); }
          return solveLimit(args[1], t, dir, angleMode);
        }
        return solveLimit(args[0], args[1], args[2] || 'both', angleMode);
      }
    }
    const facMatch = input.match(/^factor\s*\((.*)\)$/i);
    if (facMatch) return solveExpression(facMatch[1], 'factor', opts);
    const expMatch = input.match(/^expand\s*\((.*)\)$/i);
    if (expMatch) return solveExpression(expMatch[1], 'expand', opts);
    const tayMatch = input.match(/^taylor\s*\((.*)\)$/i);
    if (tayMatch) {
      const args = splitTopLevelCommas(tayMatch[1]);
      return solveTaylorSeries(args[0], args[1] ?? '0', args[2] ?? 5);
    }
    const sysSemi = input.includes(';') || input.includes('\n');
    if (sysSemi && input.includes('=')) return solveSystem(input);
    if (/<=|>=|<|>/.test(input)) return solveInequality(input);
    if (input.includes('=')) return solveSingleEquation(input, angleMode);
  }

  if (mode === 'system') return solveSystem(input);
  if (mode === 'implicit') return solveImplicitDerivative(input);
  if (mode === 'integral') return solveIntegral(input, opts.lower ?? '', opts.upper ?? '', angleMode);
  if (mode === 'limit') return solveLimit(input, opts.limitTarget ?? '0', opts.limitDir ?? 'both', angleMode);
  if (mode === 'analyze') return analyzeCurve(input, opts.tangentX ?? '1', angleMode);
  if (mode === 'taylor') return solveTaylorSeries(input, opts.taylorCenter ?? '0', opts.taylorDegree ?? 5);
  if (mode === 'solve') {
    if (input.includes(';') || input.includes('\n')) return solveSystem(input);
    if (/<=|>=|<|>/.test(input)) return solveInequality(input);
    if (!input.includes('=')) input = `${input} = 0`;
    return solveSingleEquation(input, angleMode);
  }

  // Parse single expression for Simplify, Factor, Expand, Derivative, or Numeric/Exact Evaluation
  const parsed = parseExpression(input);
  const vars = Array.from(getVariables(parsed.ast));
  const v = opts.varName || vars[0] || 'x';

  if (mode === 'derivative') {
    const order = Math.max(1, Math.min(4, Number(opts.derivOrder) || 1));
    const steps = [];
    let cur = parsed.ast;
    for (let k = 1; k <= order; k++) {
      const passRules = [];
      cur = simplifyAst(differentiateAst(cur, v, passRules));
      steps.push(...passRules.slice(0, 6));
      if (order > 1) {
        steps.push({ rule: `Derivative Order ${k}`, detail: `f${'\''.repeat(k)}(${v}) = ${astToPretty(cur)}` });
      }
    }
    const symTitle = order === 1 ? `Derivative (d/d${v})` : `Order-${order} Derivative (d^${order}/d${v}^${order})`;
    return {
      ok: true,
      mode: 'derivative',
      title: symTitle,
      exact: astToPretty(cur),
      decimal: astToPretty(cur),
      latex: `\\frac{d${order > 1 ? `^{${order}}` : ''}}{d${v}${order > 1 ? `^{${order}}` : ''}}\\left(${astToLatex(parsed.ast)}\\right) = ${astToLatex(cur)}`,
      steps: steps.length ? steps : [{ rule: 'Derivative', detail: `Evaluated symbolically with respect to ${v}.` }],
      hints: parsed.hints,
      plotSpec: { expr: input, showDerivative: true }
    };
  }

  if (mode === 'factor') {
    const poly = astToPoly(parsed.ast, v);
    if (!poly) throw new Error('Factoring supports single-variable polynomials (e.g. x^2 - 5x + 6 or 2x^3 - 3x^2 - 8x - 3).');
    const fac = factorPolynomial(poly, v);
    return {
      ok: true,
      mode: 'factor',
      title: 'Factored Form',
      exact: fac.exact,
      decimal: fac.exact,
      latex: fac.latex,
      steps: fac.steps,
      hints: parsed.hints,
      plotSpec: { expr: input }
    };
  }

  if (mode === 'expand') {
    const poly = astToPoly(parsed.ast, v);
    if (poly) {
      const s = polyToStrings(poly, v);
      return {
        ok: true,
        mode: 'expand',
        title: 'Expanded Polynomial',
        exact: s.pretty,
        decimal: s.pretty,
        latex: s.latex,
        steps: [
          { rule: 'Distribute & Expand', detail: `Multiplied out products and integer powers in ${astToPretty(parsed.ast)}.` },
          { rule: 'Combine Like Terms', detail: `Collected powers of ${v} in descending order: ${s.pretty}` }
        ],
        hints: parsed.hints,
        plotSpec: { expr: input }
      };
    }
    const simpSteps = [];
    const simp = simplifyAst(parsed.ast, simpSteps);
    return {
      ok: true,
      mode: 'expand',
      title: 'Simplified Form',
      exact: astToPretty(simp),
      decimal: astToPretty(simp),
      latex: astToLatex(simp),
      steps: simpSteps.length ? simpSteps : [{ rule: 'Algebraic Simplification', detail: astToPretty(simp) }],
      hints: parsed.hints,
      plotSpec: vars.length === 1 ? { expr: input } : null
    };
  }

  // Constant / Numeric / Complex evaluation when no free variables exist
  if (vars.length === 0) {
    // Check explicit division by zero for class-clown quip!
    if (hasImaginary(parsed.ast) || containsNegSqrt(parsed.ast, scope, angleMode)) {
      const z = evalComplex(parsed.ast, scope, angleMode);
      const ex = formatComplexNumber(z.re, z.im, true);
      const dec = formatComplexNumber(z.re, z.im, false);
      return {
        ok: true,
        mode: 'evaluate',
        title: 'Complex Evaluation',
        exact: ex.pretty,
        decimal: dec.pretty,
        latex: ex.latex,
        numericValue: z.im === 0 ? z.re : NaN,
        steps: [{ rule: 'Complex Arithmetic', detail: `Evaluated ${astToPretty(parsed.ast)} in a + bi form.` }],
        hints: parsed.hints
      };
    }

    const val = evalReal(parsed.ast, scope, angleMode);
    if (!Number.isFinite(val)) {
      if (isDivByZero(parsed.ast, scope, angleMode)) {
        return {
          ok: true,
          mode: 'evaluate',
          title: 'Undefined (Division by Zero)',
          exact: 'Undefined',
          decimal: 'Undefined',
          latex: '\\text{undefined}',
          steps: [{ rule: 'Division by Zero', detail: 'Denominator evaluates to 0.' }],
          hints: parsed.hints,
          quip: pickDivZeroQuip()
        };
      }
      throw new Error('Result is undefined over the real numbers.');
    }

    const ex = formatExactScalar(val);
    const dec = formatDecimal(val, 8);
    return {
      ok: true,
      mode: 'evaluate',
      title: 'Exact Value',
      exact: ex.pretty,
      decimal: dec,
      latex: ex.latex,
      numericValue: val,
      steps: [
        { rule: 'Parse Expression', detail: astToPretty(parsed.ast) },
        { rule: angleMode === 'deg' ? 'Evaluate (Degrees)' : 'Evaluate (Radians)', detail: ex.isExact && ex.pretty !== dec ? `${ex.pretty} \u2248 ${dec}` : dec }
      ],
      hints: parsed.hints
    };
  }

  // Symbolic Simplify (default for expressions with variables)
  const simpSteps = [];
  const poly = astToPoly(parsed.ast, v);
  if (poly && vars.length === 1) {
    const s = polyToStrings(poly, v);
    simpSteps.push({ rule: 'Polynomial Normalization', detail: `Expanded and collected like terms: ${s.pretty}` });
    return {
      ok: true,
      mode: 'simplify',
      title: 'Simplified Expression',
      exact: s.pretty,
      decimal: s.pretty,
      latex: s.latex,
      steps: simpSteps,
      hints: parsed.hints,
      plotSpec: { expr: input }
    };
  }

  const simp = simplifyAst(parsed.ast, simpSteps);
  if (!simpSteps.length) {
    simpSteps.push({ rule: 'Symbolic Simplification', detail: `Reduced expression to ${astToPretty(simp)}.` });
  }
  return {
    ok: true,
    mode: 'simplify',
    title: 'Simplified Expression',
    exact: astToPretty(simp),
    decimal: astToPretty(simp),
    latex: astToLatex(simp),
    steps: simpSteps,
    hints: parsed.hints,
    plotSpec: vars.length === 1 ? { expr: input } : null
  };
}

function splitTopLevelCommas(str) {
  const parts = [];
  let depth = 0, cur = '';
  for (const ch of str) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function containsNegSqrt(node, scope, angleMode) {
  if (!node) return false;
  if (node.type === 'fn' && node.name === 'sqrt') {
    const v = evalReal(node.args[0], scope, angleMode);
    if (Number.isFinite(v) && v < 0) return true;
  }
  if (node.type === 'unary') return containsNegSqrt(node.arg, scope, angleMode);
  if (node.type === 'op') return containsNegSqrt(node.left, scope, angleMode) || containsNegSqrt(node.right, scope, angleMode);
  if (node.type === 'fn') return node.args.some((a) => containsNegSqrt(a, scope, angleMode));
  return false;
}

function isDivByZero(node, scope, angleMode) {
  if (!node) return false;
  if (node.type === 'op' && node.op === '/') {
    const d = evalReal(node.right, scope, angleMode);
    if (Math.abs(d) < 1e-12) return true;
  }
  if (node.type === 'unary') return isDivByZero(node.arg, scope, angleMode);
  if (node.type === 'op') return isDivByZero(node.left, scope, angleMode) || isDivByZero(node.right, scope, angleMode);
  if (node.type === 'fn') return node.args.some((a) => isDivByZero(a, scope, angleMode));
  return false;
}

