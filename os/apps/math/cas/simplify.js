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


const DIV_ZERO_QUIPS = [
  'Dividing by zero violates at least three laws of physics and one school policy.',
  'Division by zero detected. The universe briefly considered collapsing.',
  'Cannot divide by zero. Nice try though — your math teacher felt a disturbance.'
];

export function pickDivZeroQuip() {
  return DIV_ZERO_QUIPS[Math.floor(Math.random() * DIV_ZERO_QUIPS.length)];
}

// ── AST Helpers & Algebraic Simplifier ────────────────────────────────────

export const numNode = (v) => (v < 0 ? { type: 'unary', op: '-', arg: { type: 'num', value: -v } } : { type: 'num', value: v });
export const rawNum = (v) => ({ type: 'num', value: v });
export const isNum = (n, val) => n && n.type === 'num' && (val === undefined || Math.abs(n.value - val) < 1e-12);
export const sameAst = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function simplifyAst(node, steps = null) {
  if (!node) return node;
  if (node.type === 'num' || node.type === 'sym') return node;

  if (node.type === 'unary') {
    const arg = simplifyAst(node.arg, steps);
    if (arg.type === 'num') return rawNum(-arg.value);
    if (arg.type === 'unary' && arg.op === '-') return arg.arg;
    return { type: 'unary', op: '-', arg };
  }

  if (node.type === 'fn') {
    const args = node.args.map((a) => simplifyAst(a, steps));
    // Fold pure constant function calls only when result is clean exact integer/0/1
    if (args.length === 1 && args[0].type === 'num') {
      const v = evalReal({ type: 'fn', name: node.name, args }, {}, 'rad');
      if (Number.isFinite(v) && Math.abs(v - Math.round(v)) < 1e-10) {
        return rawNum(Math.round(v));
      }
    }
    return { type: 'fn', name: node.name, args };
  }

  if (node.type === 'op') {
    let l = simplifyAst(node.left, steps);
    let r = simplifyAst(node.right, steps);
    const op = node.op;

    // Constant folding
    if (l.type === 'num' && r.type === 'num') {
      if (op === '+') return rawNum(l.value + r.value);
      if (op === '-') return rawNum(l.value - r.value);
      if (op === '*') return rawNum(l.value * r.value);
      if (op === '/' && r.value !== 0) {
        const q = l.value / r.value;
        if (Math.abs(q - Math.round(q)) < 1e-10) return rawNum(Math.round(q));
      }
      if (op === '^' && Number.isInteger(r.value) && Math.abs(r.value) <= 12) {
        const p = Math.pow(l.value, r.value);
        if (Number.isFinite(p) && Math.abs(p - Math.round(p)) < 1e-10) return rawNum(Math.round(p));
      }
    }

    if (op === '+') {
      if (isNum(l, 0)) return r;
      if (isNum(r, 0)) return l;
      if (r.type === 'unary' && r.op === '-') return simplifyAst({ type: 'op', op: '-', left: l, right: r.arg }, steps);
      // Trig Pythagorean identity: sin^2(u) + cos^2(u) = 1
      const py = matchPythagoreanSum(l, r);
      if (py) {
        steps?.push({ rule: 'Pythagorean Identity', detail: 'sin\u00B2(u) + cos\u00B2(u) = 1' });
        return rawNum(1);
      }
      // 1 + tan^2(u) = sec^2(u)
      const secId = matchOnePlusTanSq(l, r);
      if (secId) {
        steps?.push({ rule: 'Pythagorean Identity', detail: `1 + tan\u00B2(${astToPretty(secId)}) = sec\u00B2(${astToPretty(secId)})` });
        return { type: 'op', op: '^', left: { type: 'fn', name: 'sec', args: [secId] }, right: rawNum(2) };
      }
      if (sameAst(l, r)) return simplifyAst({ type: 'op', op: '*', left: rawNum(2), right: l });
      // Combine c1*u + c2*u
      const comb = combineLikeTerms(l, r, 1);
      if (comb) return comb;
    }

    if (op === '-') {
      if (isNum(r, 0)) return l;
      if (isNum(l, 0)) return simplifyAst({ type: 'unary', op: '-', arg: r });
      if (sameAst(l, r)) return rawNum(0);
      if (r.type === 'unary' && r.op === '-') return simplifyAst({ type: 'op', op: '+', left: l, right: r.arg });
      // 1 - sin^2(u) = cos^2(u) and 1 - cos^2(u) = sin^2(u)
      if (isNum(l, 1) && r.type === 'op' && r.op === '^' && isNum(r.right, 2) && r.left.type === 'fn') {
        if (r.left.name === 'sin') {
          steps?.push({ rule: 'Pythagorean Identity', detail: '1 - sin\u00B2(u) = cos\u00B2(u)' });
          return { type: 'op', op: '^', left: { type: 'fn', name: 'cos', args: r.left.args }, right: rawNum(2) };
        }
        if (r.left.name === 'cos') {
          steps?.push({ rule: 'Pythagorean Identity', detail: '1 - cos\u00B2(u) = sin\u00B2(u)' });
          return { type: 'op', op: '^', left: { type: 'fn', name: 'sin', args: r.left.args }, right: rawNum(2) };
        }
      }
      const comb = combineLikeTerms(l, r, -1);
      if (comb) return comb;
    }

    if (op === '*') {
      if (isNum(l, 0) || isNum(r, 0)) return rawNum(0);
      if (isNum(l, 1)) return r;
      if (isNum(r, 1)) return l;
      if (isNum(l, -1)) return simplifyAst({ type: 'unary', op: '-', arg: r });
      if (isNum(r, -1)) return simplifyAst({ type: 'unary', op: '-', arg: l });
      // Put numeric factor on the left
      if (r.type === 'num' && l.type !== 'num') [l, r] = [r, l];
      // Associative constant collapse: a * (b * u) -> (a*b) * u
      if (l.type === 'num' && r.type === 'op' && r.op === '*' && r.left.type === 'num') {
        return simplifyAst({ type: 'op', op: '*', left: rawNum(l.value * r.left.value), right: r.right });
      }
      if (l.type === 'op' && l.op === '*' && l.left.type === 'num' && r.type === 'num') {
        return simplifyAst({ type: 'op', op: '*', left: rawNum(l.left.value * r.value), right: l.right });
      }
      // Pull unary minus out
      if (l.type === 'unary' && l.op === '-') {
        return simplifyAst({ type: 'unary', op: '-', arg: { type: 'op', op: '*', left: l.arg, right: r } });
      }
      if (r.type === 'unary' && r.op === '-') {
        return simplifyAst({ type: 'unary', op: '-', arg: { type: 'op', op: '*', left: l, right: r.arg } });
      }
      // Same base power combine: x * x -> x^2, x^a * x^b -> x^(a+b)
      const [b1, e1] = splitPow(l);
      const [b2, e2] = splitPow(r);
      if (sameAst(b1, b2)) {
        return simplifyAst({ type: 'op', op: '^', left: b1, right: simplifyAst({ type: 'op', op: '+', left: e1, right: e2 }) });
      }
    }

    if (op === '/') {
      if (isNum(l, 0)) return rawNum(0);
      if (isNum(r, 1)) return l;
      if (isNum(r, -1)) return simplifyAst({ type: 'unary', op: '-', arg: l });
      if (sameAst(l, r)) return rawNum(1);
      // Quotient trig identities
      if (l.type === 'fn' && r.type === 'fn' && sameAst(l.args[0], r.args[0])) {
        if (l.name === 'sin' && r.name === 'cos') {
          steps?.push({ rule: 'Quotient Identity', detail: 'sin(u) / cos(u) = tan(u)' });
          return { type: 'fn', name: 'tan', args: l.args };
        }
        if (l.name === 'cos' && r.name === 'sin') {
          steps?.push({ rule: 'Quotient Identity', detail: 'cos(u) / sin(u) = cot(u)' });
          return { type: 'fn', name: 'cot', args: l.args };
        }
      }
      if (isNum(l, 1) && r.type === 'fn') {
        if (r.name === 'cos') return { type: 'fn', name: 'sec', args: r.args };
        if (r.name === 'sin') return { type: 'fn', name: 'csc', args: r.args };
        if (r.name === 'tan') return { type: 'fn', name: 'cot', args: r.args };
      }
    }

    if (op === '^') {
      if (isNum(r, 0)) return rawNum(1);
      if (isNum(r, 1)) return l;
      if (isNum(l, 0)) return rawNum(0);
      if (isNum(l, 1)) return rawNum(1);
      // (u^a)^b -> u^(a*b) for numeric exponents
      if (l.type === 'op' && l.op === '^' && l.right.type === 'num' && r.type === 'num') {
        return simplifyAst({ type: 'op', op: '^', left: l.left, right: rawNum(l.right.value * r.value) });
      }
    }

    return { type: 'op', op, left: l, right: r };
  }
  return node;
}

export function splitPow(n) {
  if (n.type === 'op' && n.op === '^') return [n.left, n.right];
  return [n, rawNum(1)];
}

export function splitTerm(n) {
  if (n.type === 'op' && n.op === '*' && n.left.type === 'num') return [n.left.value, n.right];
  if (n.type === 'unary' && n.op === '-') {
    const [c, b] = splitTerm(n.arg);
    return [-c, b];
  }
  return [1, n];
}

export function combineLikeTerms(l, r, sign) {
  const [c1, b1] = splitTerm(l);
  const [c2, b2] = splitTerm(r);
  if (b1.type !== 'num' && sameAst(b1, b2)) {
    const sum = c1 + sign * c2;
    if (Math.abs(sum) < 1e-12) return rawNum(0);
    if (Math.abs(sum - 1) < 1e-12) return b1;
    if (Math.abs(sum + 1) < 1e-12) return simplifyAst({ type: 'unary', op: '-', arg: b1 });
    return { type: 'op', op: '*', left: rawNum(sum), right: b1 };
  }
  return null;
}

export function matchPythagoreanSum(a, b) {
  const isTrigSq = (n, fn) => n.type === 'op' && n.op === '^' && isNum(n.right, 2) && n.left.type === 'fn' && n.left.name === fn;
  if (isTrigSq(a, 'sin') && isTrigSq(b, 'cos') && sameAst(a.left.args[0], b.left.args[0])) return a.left.args[0];
  if (isTrigSq(a, 'cos') && isTrigSq(b, 'sin') && sameAst(a.left.args[0], b.left.args[0])) return a.left.args[0];
  return null;
}

export function matchOnePlusTanSq(a, b) {
  const isTanSq = (n) => n.type === 'op' && n.op === '^' && isNum(n.right, 2) && n.left.type === 'fn' && n.left.name === 'tan';
  if (isNum(a, 1) && isTanSq(b)) return b.left.args[0];
  if (isNum(b, 1) && isTanSq(a)) return a.left.args[0];
  return null;
}

// ── Canonical Single-Variable Polynomial Engine ───────────────────────────

