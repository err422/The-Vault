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
} from './MathParser.js';

const DIV_ZERO_QUIPS = [
  'Dividing by zero violates at least three laws of physics and one school policy.',
  'Division by zero detected. The universe briefly considered collapsing.',
  'Cannot divide by zero. Nice try though — your math teacher felt a disturbance.'
];

function pickDivZeroQuip() {
  return DIV_ZERO_QUIPS[Math.floor(Math.random() * DIV_ZERO_QUIPS.length)];
}

// ── AST Helpers & Algebraic Simplifier ────────────────────────────────────

const numNode = (v) => (v < 0 ? { type: 'unary', op: '-', arg: { type: 'num', value: -v } } : { type: 'num', value: v });
const rawNum = (v) => ({ type: 'num', value: v });
const isNum = (n, val) => n && n.type === 'num' && (val === undefined || Math.abs(n.value - val) < 1e-12);
const sameAst = (a, b) => JSON.stringify(a) === JSON.stringify(b);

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

function splitPow(n) {
  if (n.type === 'op' && n.op === '^') return [n.left, n.right];
  return [n, rawNum(1)];
}

function splitTerm(n) {
  if (n.type === 'op' && n.op === '*' && n.left.type === 'num') return [n.left.value, n.right];
  if (n.type === 'unary' && n.op === '-') {
    const [c, b] = splitTerm(n.arg);
    return [-c, b];
  }
  return [1, n];
}

function combineLikeTerms(l, r, sign) {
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

function matchPythagoreanSum(a, b) {
  const isTrigSq = (n, fn) => n.type === 'op' && n.op === '^' && isNum(n.right, 2) && n.left.type === 'fn' && n.left.name === fn;
  if (isTrigSq(a, 'sin') && isTrigSq(b, 'cos') && sameAst(a.left.args[0], b.left.args[0])) return a.left.args[0];
  if (isTrigSq(a, 'cos') && isTrigSq(b, 'sin') && sameAst(a.left.args[0], b.left.args[0])) return a.left.args[0];
  return null;
}

function matchOnePlusTanSq(a, b) {
  const isTanSq = (n) => n.type === 'op' && n.op === '^' && isNum(n.right, 2) && n.left.type === 'fn' && n.left.name === 'tan';
  if (isNum(a, 1) && isTanSq(b)) return b.left.args[0];
  if (isNum(b, 1) && isTanSq(a)) return a.left.args[0];
  return null;
}

// ── Canonical Single-Variable Polynomial Engine ───────────────────────────

function polyAdd(a, b, sign = 1) {
  const out = new Map(a);
  for (const [deg, coef] of b.entries()) {
    const next = (out.get(deg) || 0) + sign * coef;
    if (Math.abs(next) < 1e-10) out.delete(deg);
    else out.set(deg, next);
  }
  return out;
}

function polyMul(a, b) {
  const out = new Map();
  for (const [d1, c1] of a.entries()) {
    for (const [d2, c2] of b.entries()) {
      const deg = d1 + d2;
      const next = (out.get(deg) || 0) + c1 * c2;
      if (Math.abs(next) < 1e-10) out.delete(deg);
      else out.set(deg, next);
    }
  }
  return out;
}

function polyPow(base, exp) {
  let res = new Map([[0, 1]]);
  let cur = base;
  let e = exp;
  while (e > 0) {
    if (e & 1) res = polyMul(res, cur);
    cur = polyMul(cur, cur);
    e >>= 1;
  }
  return res;
}

export function astToPoly(node, varName = 'x') {
  if (!node) return null;
  if (node.type === 'num') return node.value === 0 ? new Map() : new Map([[0, node.value]]);
  if (node.type === 'sym') {
    if (node.name === varName) return new Map([[1, 1]]);
    if (node.name === 'pi') return new Map([[0, Math.PI]]);
    if (node.name === 'e') return new Map([[0, Math.E]]);
    return null;
  }
  if (node.type === 'unary') {
    const p = astToPoly(node.arg, varName);
    if (!p) return null;
    const out = new Map();
    for (const [d, c] of p.entries()) out.set(d, -c);
    return out;
  }
  if (node.type === 'op') {
    const l = astToPoly(node.left, varName);
    const r = astToPoly(node.right, varName);
    if (!l || !r) return null;
    if (node.op === '+') return polyAdd(l, r, 1);
    if (node.op === '-') return polyAdd(l, r, -1);
    if (node.op === '*') return polyMul(l, r);
    if (node.op === '/') {
      if (r.size === 1 && r.has(0) && Math.abs(r.get(0)) > 1e-12) {
        const inv = 1 / r.get(0);
        const out = new Map();
        for (const [d, c] of l.entries()) out.set(d, c * inv);
        return out;
      }
      return null;
    }
    if (node.op === '^') {
      if (r.size === 0) return new Map([[0, 1]]);
      if (r.size === 1 && r.has(0)) {
        const exp = r.get(0);
        if (Number.isInteger(exp) && exp >= 0 && exp <= 12) {
          return polyPow(l, exp);
        }
      }
      return null;
    }
  }
  return null;
}

export function polyDegree(p) {
  let maxD = -1;
  for (const [d, c] of p.entries()) {
    if (Math.abs(c) > 1e-10 && d > maxD) maxD = d;
  }
  return maxD;
}

export function polyToStrings(p, varName = 'x') {
  const degs = Array.from(p.keys()).filter((d) => Math.abs(p.get(d)) > 1e-10).sort((a, b) => b - a);
  if (!degs.length) return { pretty: '0', latex: '0' };

  const sups = { '2': '\u00B2', '3': '\u00B3', '4': '\u2074', '5': '\u2075', '6': '\u2076', '7': '\u2077', '8': '\u2078', '9': '\u2079' };
  let pretty = '';
  let latex = '';

  degs.forEach((d, idx) => {
    const c = p.get(d);
    const neg = c < 0;
    const ac = Math.abs(c);
    const cf = formatExactScalar(ac);
    const signP = idx === 0 ? (neg ? '-' : '') : (neg ? ' \u2212 ' : ' + ');
    const signL = idx === 0 ? (neg ? '-' : '') : (neg ? ' - ' : ' + ');

    const isOne = Math.abs(ac - 1) < 1e-10;
    const cPretty = d > 0 && isOne ? '' : cf.pretty;
    const cLatex = d > 0 && isOne ? '' : cf.latex;

    let vPretty = '';
    let vLatex = '';
    if (d === 1) {
      vPretty = varName;
      vLatex = varName;
    } else if (d > 1) {
      vPretty = `${varName}${sups[String(d)] || `^${d}`}`;
      vLatex = `${varName}^{${d}}`;
    }
    pretty += `${signP}${cPretty}${vPretty}`;
    latex += `${signL}${cLatex}${vLatex}`;
  });

  return { pretty, latex };
}

// ── Polynomial Factoring Engine ───────────────────────────────────────────

function factorPolynomial(p, varName = 'x') {
  const steps = [];
  const deg = polyDegree(p);
  if (deg <= 0) {
    const s = polyToStrings(p, varName);
    return { exact: s.pretty, latex: s.latex, steps: [{ rule: 'Constant', detail: 'Constants cannot be factored further over the rationals.' }] };
  }

  // Convert polynomial coefficients to integers via LCM of denominators
  let denLcm = 1;
  const degs = Array.from(p.keys());
  for (const d of degs) {
    const rat = toRational(p.get(d), 1000, 1e-9);
    if (!rat) {
      const s = polyToStrings(p, varName);
      return { exact: s.pretty, latex: s.latex, steps: [{ rule: 'Non-rational coefficients', detail: 'Expression contains irrational coefficients; keeping expanded form.' }] };
    }
    denLcm = (denLcm * rat.den) / gcd(denLcm, rat.den);
  }

  // Build integer coefficient array from degree 0..deg
  const coeffs = new Array(deg + 1).fill(0);
  for (let d = 0; d <= deg; d++) {
    coeffs[d] = Math.round((p.get(d) || 0) * denLcm);
  }

  // 1. Extract leading sign & numeric GCF & variable GCF x^k
  let leadSign = coeffs[deg] < 0 ? -1 : 1;
  if (leadSign < 0) {
    for (let d = 0; d <= deg; d++) coeffs[d] = -coeffs[d];
  }

  let gcfNum = 0;
  for (const c of coeffs) if (c !== 0) gcfNum = gcfNum ? gcd(gcfNum, Math.abs(c)) : Math.abs(c);
  if (gcfNum > 1) {
    for (let d = 0; d <= deg; d++) coeffs[d] /= gcfNum;
  }

  let minPow = 0;
  while (minPow < deg && coeffs[minPow] === 0) minPow++;
  let cur = coeffs.slice(minPow);

  const outerScale = (leadSign * gcfNum) / denLcm;
  if (Math.abs(outerScale - 1) > 1e-9 || minPow > 0) {
    const gcfParts = [];
    if (Math.abs(outerScale - 1) > 1e-9) gcfParts.push(formatExactScalar(outerScale).pretty);
    if (minPow === 1) gcfParts.push(varName);
    else if (minPow > 1) gcfParts.push(`${varName}^${minPow}`);
    steps.push({ rule: 'Factor out GCF', detail: `Extracted common factor ${gcfParts.join('')}.` });
  }

  // 2. Rational Root Theorem + synthetic division to extract linear rational factors (q*x - p)
  const linearFactors = []; // { q, p } meaning (q*x - p)
  while (cur.length - 1 >= 2) {
    const d = cur.length - 1;
    const a0 = Math.abs(cur[0]);
    const ad = Math.abs(cur[d]);
    if (a0 === 0) {
      minPow++;
      cur = cur.slice(1);
      continue;
    }

    const pDivs = getDivisors(a0);
    const qDivs = getDivisors(ad);
    let found = null;

    outer:
    for (const pd of pDivs) {
      for (const qd of qDivs) {
        if (gcd(pd, qd) !== 1) continue;
        for (const sgn of [1, -1]) {
          const r = (sgn * pd) / qd;
          let val = 0;
          for (let k = d; k >= 0; k--) val = val * r + cur[k];
          if (Math.abs(val) < 1e-8) {
            found = { p: sgn * pd, q: qd };
            break outer;
          }
        }
      }
    }

    if (!found) break;

    // Synthetic division by (q*x - p)
    const next = new Array(d).fill(0);
    let rem = cur[d];
    next[d - 1] = rem / found.q;
    for (let k = d - 1; k >= 1; k--) {
      rem = cur[k] + next[k] * found.p;
      next[k - 1] = rem / found.q;
    }

    // Ensure clean integer quotient
    const cleanNext = next.map((v) => Math.round(v));
    linearFactors.push(found);
    const facStr = formatLinearFactor(found.q, found.p, varName).pretty;
    const rootStr = formatExactScalar(found.p / found.q).pretty;
    steps.push({
      rule: d === 2 ? 'Quadratic Factoring' : 'Rational Root Theorem',
      detail: `Root ${varName} = ${rootStr} gives factor (${facStr}).`
    });
    cur = cleanNext;
  }

  // If remaining polynomial is linear (cur.length === 2), absorb it too
  if (cur.length === 2) {
    const g = gcd(Math.abs(cur[1]), Math.abs(cur[0]));
    if (g > 1) {
      cur[1] /= g;
      cur[0] /= g;
      // Fold extra g back into outerScale
    }
    linearFactors.push({ q: cur[1], p: -cur[0] });
    cur = [1];
  }

  // Group identical linear factors into powers like (x - 2)²
  const factorGroups = [];
  for (const lf of linearFactors) {
    const key = `${lf.q}:${lf.p}`;
    const existing = factorGroups.find((fg) => fg.key === key);
    if (existing) existing.count++;
    else factorGroups.push({ key, ...lf, count: 1 });
  }

  // Assemble final pretty & LaTeX strings
  const prettyParts = [];
  const latexParts = [];

  if (Math.abs(outerScale + 1) < 1e-9) {
    prettyParts.push('-');
    latexParts.push('-');
  } else if (Math.abs(outerScale - 1) > 1e-9) {
    const sf = formatExactScalar(outerScale);
    prettyParts.push(sf.pretty);
    latexParts.push(sf.latex);
  }

  if (minPow === 1) {
    prettyParts.push(varName);
    latexParts.push(varName);
  } else if (minPow > 1) {
    prettyParts.push(`${varName}${minPow === 2 ? '\u00B2' : minPow === 3 ? '\u00B3' : `^${minPow}`}`);
    latexParts.push(`${varName}^{${minPow}}`);
  }

  for (const fg of factorGroups) {
    const f = formatLinearFactor(fg.q, fg.p, varName);
    const expP = fg.count === 1 ? '' : fg.count === 2 ? '\u00B2' : fg.count === 3 ? '\u00B3' : `^${fg.count}`;
    const expL = fg.count === 1 ? '' : `^{${fg.count}}`;
    prettyParts.push(`(${f.pretty})${expP}`);
    latexParts.push(`\\left(${f.latex}\\right)${expL}`);
  }

  if (cur.length > 1) {
    const remMap = new Map();
    cur.forEach((c, idx) => { if (c !== 0) remMap.set(idx, c); });
    const rs = polyToStrings(remMap, varName);
    const needParen = prettyParts.length > 0 && !(prettyParts.length === 1 && prettyParts[0] === '-');
    prettyParts.push(needParen ? `(${rs.pretty})` : rs.pretty);
    latexParts.push(needParen ? `\\left(${rs.latex}\\right)` : rs.latex);
    if (linearFactors.length === 0 && minPow === 0) {
      steps.push({ rule: 'Irreducible over Rationals', detail: 'No rational linear factors exist for this polynomial.' });
    }
  }

  const exact = prettyParts.join('') || '0';
  const latex = latexParts.join('') || '0';
  return { exact, latex, steps };
}

function formatLinearFactor(q, p, varName) {
  // Represents (q*x - p)
  const qStr = q === 1 ? '' : String(q);
  if (p === 0) return { pretty: `${qStr}${varName}`, latex: `${qStr}${varName}` };
  const sign = p > 0 ? ' \u2212 ' : ' + ';
  const signL = p > 0 ? ' - ' : ' + ';
  const ap = Math.abs(p);
  return { pretty: `${qStr}${varName}${sign}${ap}`, latex: `${qStr}${varName}${signL}${ap}` };
}

function getDivisors(n) {
  const res = [];
  const lim = Math.min(Math.floor(Math.sqrt(n)), 200);
  for (let i = 1; i <= lim; i++) {
    if (n % i === 0) {
      res.push(i);
      if (i !== n / i && n / i <= 500) res.push(n / i);
    }
  }
  return res.sort((a, b) => a - b);
}

// ── Numerical Polynomial Root Finder (Durand-Kerner for degree >= 3) ──────

function durandKernerRoots(coeffsHighToLow) {
  const n = coeffsHighToLow.length - 1;
  const lead = coeffsHighToLow[0];
  const a = coeffsHighToLow.map((c) => c / lead);

  const evalPolyC = (z) => {
    let re = a[0], im = 0;
    for (let i = 1; i <= n; i++) {
      const nre = re * z.re - im * z.im + a[i];
      const nim = re * z.im + im * z.re;
      re = nre; im = nim;
    }
    return { re, im };
  };

  const roots = [];
  for (let k = 0; k < n; k++) {
    const angle = (2 * Math.PI * k) / n + 0.17;
    const rad = 1.3 + 0.1 * k;
    roots.push({ re: rad * Math.cos(angle), im: rad * Math.sin(angle) });
  }

  for (let iter = 0; iter < 120; iter++) {
    let maxStep = 0;
    for (let i = 0; i < n; i++) {
      const pz = evalPolyC(roots[i]);
      let dRe = 1, dIm = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const diffRe = roots[i].re - roots[j].re;
        const diffIm = roots[i].im - roots[j].im;
        const nre = dRe * diffRe - dIm * diffIm;
        const nim = dRe * diffIm + dIm * diffRe;
        dRe = nre; dIm = nim;
      }
      const denom = dRe * dRe + dIm * dIm;
      if (denom < 1e-24) continue;
      const stepRe = (pz.re * dRe + pz.im * dIm) / denom;
      const stepIm = (pz.im * dRe - pz.re * dIm) / denom;
      roots[i].re -= stepRe;
      roots[i].im -= stepIm;
      maxStep = Math.max(maxStep, Math.hypot(stepRe, stepIm));
    }
    if (maxStep < 1e-11) break;
  }

  return roots.map((r) => ({
    re: Math.abs(r.re) < 1e-8 ? 0 : r.re,
    im: Math.abs(r.im) < 1e-7 ? 0 : r.im
  }));
}

// ── Systems of Linear Equations (2x2 & 3x3 Gaussian Elimination) ──────────

export function solveSystem(rawInput) {
  const eqStrings = rawInput
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (eqStrings.length < 2 || eqStrings.length > 3) {
    throw new Error('Enter 2 or 3 equations separated by semicolons (e.g. 2x + y = 7; x - y = 2).');
  }

  const parsedEqs = eqStrings.map((eq) => {
    const parts = eq.split('=');
    if (parts.length !== 2) throw new Error(`Each equation needs an "=" sign: "${eq}".`);
    const lhs = parseExpression(parts[0]).ast;
    const rhs = parseExpression(parts[1]).ast;
    return { type: 'op', op: '-', left: lhs, right: rhs };
  });

  const varSet = new Set();
  parsedEqs.forEach((e) => getVariables(e, varSet));
  const vars = Array.from(varSet).sort();

  if (vars.length !== eqStrings.length) {
    throw new Error(`Found ${vars.length} variable(s) (${vars.join(', ') || 'none'}) for ${eqStrings.length} equations. Need a square 2\u00D72 or 3\u00D73 system.`);
  }

  const n = vars.length;
  const zeroScope = Object.fromEntries(vars.map((v) => [v, 0]));
  const M = [];

  for (let r = 0; r < n; r++) {
    const f0 = evalReal(parsedEqs[r], zeroScope, 'rad');
    const row = [];
    for (let c = 0; c < n; c++) {
      const sc = { ...zeroScope, [vars[c]]: 1 };
      const fc = evalReal(parsedEqs[r], sc, 'rad');
      const coeff = fc - f0;
      // Verify linearity at value 2
      const sc2 = { ...zeroScope, [vars[c]]: 2 };
      const fc2 = evalReal(parsedEqs[r], sc2, 'rad');
      if (Math.abs((fc2 - f0) - 2 * coeff) > 1e-5) {
        throw new Error('Systems solver handles linear systems (degree 1). For nonlinear curves, plot both equations in the Graph tab to inspect intersections!');
      }
      row.push(coeff);
    }
    row.push(-f0); // Ax = b => A*x + f0 = 0 => b = -f0
    M.push(row);
  }

  const steps = [{
    rule: 'Augmented Matrix',
    detail: `Formed ${n}\u00D7${n + 1} linear system in (${vars.join(', ')}).`
  }];

  // Gauss-Jordan elimination with partial pivoting
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivotRow][col])) pivotRow = r;
    }
    if (Math.abs(M[pivotRow][col]) < 1e-10) {
      const rhsVal = M[pivotRow][n];
      const msg = Math.abs(rhsVal) < 1e-9
        ? 'Infinitely many solutions (dependent system)'
        : 'No solution (inconsistent parallel equations)';
      return {
        ok: true,
        mode: 'system',
        title: `Linear System (${n}\u00D7${n})`,
        exact: msg,
        decimal: msg,
        latex: `\\text{${msg}}`,
        steps: [...steps, { rule: 'Zero Pivot', detail: 'Determinant is 0; equations are either parallel or identical.' }],
        hints: []
      };
    }
    if (pivotRow !== col) {
      [M[col], M[pivotRow]] = [M[pivotRow], M[col]];
      steps.push({ rule: 'Row Swap', detail: `Swapped R${col + 1} and R${pivotRow + 1} for stability.` });
    }
    const piv = M[col][col];
    for (let j = col; j <= n; j++) M[col][j] /= piv;
    steps.push({ rule: 'Normalize Pivot', detail: `Divided R${col + 1} by ${formatExactScalar(piv).pretty}.` });

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      if (Math.abs(factor) < 1e-12) continue;
      for (let j = col; j <= n; j++) M[r][j] -= factor * M[col][j];
      steps.push({ rule: 'Row Elimination', detail: `R${r + 1} \u2190 R${r + 1} \u2212 (${formatExactScalar(factor).pretty})\u00B7R${col + 1}` });
    }
  }

  const exactParts = [];
  const decParts = [];
  const latexParts = [];
  for (let i = 0; i < n; i++) {
    const val = M[i][n];
    const ex = formatExactScalar(val);
    exactParts.push(`${vars[i]} = ${ex.pretty}`);
    decParts.push(`${vars[i]} = ${formatDecimal(val, 6)}`);
    latexParts.push(`${vars[i]} = ${ex.latex}`);
  }

  return {
    ok: true,
    mode: 'system',
    title: `Linear System (${n}\u00D7${n})`,
    exact: exactParts.join(',  '),
    decimal: decParts.join(',  '),
    latex: latexParts.join(',\\; '),
    steps,
    hints: []
  };
}

// ── Inequality Solver (Linear & Quadratic) ────────────────────────────────

function solveInequality(rawInput) {
  const match = rawInput.match(/^(.*?)(<=|>=|<|>)(.*)$/);
  if (!match) throw new Error('Invalid inequality.');
  const [, lhsStr, op, rhsStr] = match;
  const lhsP = parseExpression(lhsStr);
  const rhsP = parseExpression(rhsStr);
  const diffAst = { type: 'op', op: '-', left: lhsP.ast, right: rhsP.ast };
  const vars = Array.from(getVariables(diffAst));
  const v = vars[0] || 'x';

  const poly = astToPoly(diffAst, v);
  if (!poly) throw new Error('Inequality solver currently supports linear and quadratic inequalities.');
  const deg = polyDegree(poly);
  const steps = [{ rule: 'Move Terms Left', detail: `${polyToStrings(poly, v).pretty} ${op} 0` }];

  if (deg === 1) {
    const a = poly.get(1) || 0;
    const b = poly.get(0) || 0;
    const bound = -b / a;
    let finalOp = op;
    if (a < 0) {
      finalOp = op === '<' ? '>' : op === '>' ? '<' : op === '<=' ? '>=' : '<=';
      steps.push({ rule: 'Divide by Negative', detail: `Dividing by ${formatExactScalar(a).pretty} flips the inequality sign to "${finalOp}".` });
    } else {
      steps.push({ rule: 'Isolate Variable', detail: `Divided both sides by ${formatExactScalar(a).pretty}.` });
    }
    const bf = formatExactScalar(bound);
    const dec = formatDecimal(bound, 6);
    const interval = finalOp === '<' ? `(-\u221E, ${bf.pretty})`
      : finalOp === '<=' ? `(-\u221E, ${bf.pretty}]`
      : finalOp === '>' ? `(${bf.pretty}, \u221E)`
      : `[${bf.pretty}, \u221E)`;
    const opPretty = finalOp.replace('<=', '\u2264').replace('>=', '\u2265');
    const opTex = finalOp === '<=' ? '\\le' : finalOp === '>=' ? '\\ge' : finalOp;
    return {
      ok: true,
      mode: 'inequality',
      title: 'Linear Inequality',
      exact: `${v} ${opPretty} ${bf.pretty}   |   Interval: ${interval}`,
      decimal: `${v} ${opPretty} ${dec}`,
      latex: `${v} ${opTex} ${bf.latex}`,
      steps,
      hints: [...lhsP.hints, ...rhsP.hints]
    };
  }

  if (deg === 2) {
    const a = poly.get(2) || 0;
    const b = poly.get(1) || 0;
    const c = poly.get(0) || 0;
    const disc = b * b - 4 * a * c;
    const strict = op === '<' || op === '>';
    const wantPos = op === '>' || op === '>=';

    if (disc < -1e-10) {
      const alwaysTrue = (a > 0 && wantPos) || (a < 0 && !wantPos);
      const ans = alwaysTrue ? `All real numbers (-\u221E, \u221E)` : 'No real solution (\u2205)';
      steps.push({ rule: 'Discriminant Test', detail: `\u0394 = ${formatDecimal(disc)} < 0, so the parabola never crosses the ${v}-axis.` });
      return {
        ok: true,
        mode: 'inequality',
        title: 'Quadratic Inequality',
        exact: ans,
        decimal: ans,
        latex: alwaysTrue ? '\\mathbb{R}' : '\\emptyset',
        steps,
        hints: []
      };
    }

    const r1 = (-b - Math.sqrt(Math.max(0, disc))) / (2 * a);
    const r2 = (-b + Math.sqrt(Math.max(0, disc))) / (2 * a);
    const lo = Math.min(r1, r2);
    const hi = Math.max(r1, r2);
    const loF = formatExactScalar(lo);
    const hiF = formatExactScalar(hi);
    const between = (a > 0 && !wantPos) || (a < 0 && wantPos);
    const lb = strict ? '(' : '[';
    const rb = strict ? ')' : ']';
    const opSym = strict ? '<' : '\u2264';
    const opSymG = strict ? '>' : '\u2265';

    steps.push({ rule: 'Find Boundary Roots', detail: `Roots at ${v} = ${loF.pretty} and ${v} = ${hiF.pretty}.` });
    steps.push({ rule: 'Sign Chart Analysis', detail: between ? 'Satisfied between the two roots.' : 'Satisfied outside the two roots.' });

    const exact = between
      ? `${loF.pretty} ${opSym} ${v} ${opSym} ${hiF.pretty}   |   ${lb}${loF.pretty}, ${hiF.pretty}${rb}`
      : `${v} ${opSym} ${loF.pretty}  or  ${v} ${opSymG} ${hiF.pretty}   |   (-\u221E, ${loF.pretty}${rb} \u222A ${lb}${hiF.pretty}, \u221E)`;
    const decimal = between
      ? `${formatDecimal(lo)} ${opSym} ${v} ${opSym} ${formatDecimal(hi)}`
      : `${v} ${opSym} ${formatDecimal(lo)}  or  ${v} ${opSymG} ${formatDecimal(hi)}`;
    return {
      ok: true,
      mode: 'inequality',
      title: 'Quadratic Inequality',
      exact,
      decimal,
      latex: exact.replace(/\u2264/g, '\\le').replace(/\u2265/g, '\\ge').replace(/\u221E/g, '\\infty').replace(/\u222A/g, '\\cup'),
      steps,
      hints: [],
      plotSpec: { expr: polyToStrings(poly, v).pretty.replace(/\u2212/g, '-').replace(/\u00B2/g, '^2') }
    };
  }

  throw new Error('Inequality solver handles degree 1 and 2 inequalities.');
}

// ── Absolute Value Equation Solver ────────────────────────────────────────

function trySolveAbsEquation(lhsAst, rhsAst, angleMode) {
  let absNode = null;
  let otherAst = null;
  if (lhsAst.type === 'fn' && lhsAst.name === 'abs') {
    absNode = lhsAst.args[0];
    otherAst = rhsAst;
  } else if (rhsAst.type === 'fn' && rhsAst.name === 'abs') {
    absNode = rhsAst.args[0];
    otherAst = lhsAst;
  } else {
    return null;
  }

  const rhsVars = getVariables(otherAst);
  if (rhsVars.size > 0) return null;
  const c = evalReal(otherAst, {}, angleMode);
  if (!Number.isFinite(c)) return null;

  const vars = Array.from(getVariables(absNode));
  const v = vars[0] || 'x';
  const steps = [{ rule: 'Absolute Value Definition', detail: `|${astToPretty(absNode)}| = ${formatExactScalar(c).pretty}` }];

  if (c < -1e-12) {
    steps.push({ rule: 'Domain Check', detail: 'Absolute value is always non-negative (\u2265 0), so it cannot equal a negative number.' });
    return {
      ok: true,
      mode: 'solve',
      title: 'Absolute Value Equation',
      exact: 'No real solution (\u2205)',
      decimal: 'No real solution',
      latex: '\\emptyset',
      steps,
      hints: [],
      quip: 'Absolute value refuses to be negative — honestly, admirable boundaries.'
    };
  }

  const p1 = astToPoly({ type: 'op', op: '-', left: absNode, right: rawNum(c) }, v);
  const p2 = astToPoly({ type: 'op', op: '+', left: absNode, right: rawNum(c) }, v);
  if (!p1 || !p2) return null;

  const r1 = solvePolyRoots(p1, v);
  const r2 = Math.abs(c) < 1e-12 ? [] : solvePolyRoots(p2, v);
  steps.push({ rule: 'Split Branches', detail: `Case 1: ${astToPretty(absNode)} = ${formatExactScalar(c).pretty}   and   Case 2: ${astToPretty(absNode)} = ${formatExactScalar(-c).pretty}` });

  const allRoots = dedupeComplexRoots([...r1, ...r2]);
  return formatRootsResult(allRoots, v, 'Absolute Value Equation', steps, null);
}

// ── Common Trig Equation Solver ───────────────────────────────────────────

function trySolveTrigEquation(lhsAst, rhsAst, angleMode) {
  // Match a*trig(k*x) + b = c  ->  isolate trig(u) = target
  const diff = simplifyAst({ type: 'op', op: '-', left: lhsAst, right: rhsAst });
  const vars = Array.from(getVariables(diff));
  if (vars.length !== 1) return null;
  const v = vars[0];

  // Search for a single trig function call (sin, cos, tan)
  let trigNode = null;
  let trigCount = 0;
  const walk = (n) => {
    if (!n) return;
    if (n.type === 'fn' && ['sin', 'cos', 'tan'].includes(n.name)) {
      trigNode = n;
      trigCount++;
      return;
    }
    if (n.type === 'unary') walk(n.arg);
    if (n.type === 'op') { walk(n.left); walk(n.right); }
    if (n.type === 'fn') n.args.forEach(walk);
  };
  walk(diff);
  if (trigCount !== 1 || !trigNode) return null;

  // Replace trigNode with placeholder symbol __T and check linearity in __T
  const subTrig = (n) => {
    if (n === trigNode) return { type: 'sym', name: '__T' };
    if (n.type === 'unary') return { type: 'unary', op: n.op, arg: subTrig(n.arg) };
    if (n.type === 'op') return { type: 'op', op: n.op, left: subTrig(n.left), right: subTrig(n.right) };
    if (n.type === 'fn') return { type: 'fn', name: n.name, args: n.args.map(subTrig) };
    return n;
  };
  const replaced = subTrig(diff);
  if (getVariables(replaced).size !== 1 || !getVariables(replaced).has('__T')) return null;
  const linT = astToPoly(replaced, '__T');
  if (!linT || polyDegree(linT) !== 1) return null;

  const target = -(linT.get(0) || 0) / (linT.get(1) || 1);
  const innerPoly = astToPoly(trigNode.args[0], v);
  if (!innerPoly || polyDegree(innerPoly) !== 1) return null;
  const k = innerPoly.get(1) || 1;
  const shift = innerPoly.get(0) || 0;

  const steps = [{
    rule: 'Isolate Trig Function',
    detail: `${trigNode.name}(${astToPretty(trigNode.args[0])}) = ${formatExactScalar(target).pretty}`
  }];

  if ((trigNode.name === 'sin' || trigNode.name === 'cos') && Math.abs(target) > 1 + 1e-10) {
    steps.push({ rule: 'Range Check', detail: `${trigNode.name} only outputs values in [-1, 1].` });
    return {
      ok: true,
      mode: 'solve',
      title: 'Trigonometric Equation',
      exact: 'No real solution (\u2205)',
      decimal: 'No real solution',
      latex: '\\emptyset',
      steps,
      hints: [],
      quip: `${trigNode.name} maxes out at 1 — asking it for ${formatDecimal(target, 3)} is way above its pay grade.`
    };
  }

  const baseAnglesRad = [];
  if (trigNode.name === 'sin') {
    const a1 = Math.asin(Math.max(-1, Math.min(1, target)));
    const a2 = Math.PI - a1;
    baseAnglesRad.push(a1);
    if (Math.abs(Math.sin(a1) - Math.sin(a2)) < 1e-9 && Math.abs(((a2 - a1) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)) > 1e-7) {
      baseAnglesRad.push(a2);
    }
  } else if (trigNode.name === 'cos') {
    const a1 = Math.acos(Math.max(-1, Math.min(1, target)));
    const a2 = -a1;
    baseAnglesRad.push(a1);
    if (Math.abs(a1) > 1e-7 && Math.abs(a1 - Math.PI) > 1e-7) baseAnglesRad.push(a2);
  } else {
    baseAnglesRad.push(Math.atan(target));
  }

  const period = (trigNode.name === 'tan' ? Math.PI : 2 * Math.PI) / Math.abs(k);
  const fullCycle = 2 * Math.PI;
  const solutions = [];
  for (const ang of baseAnglesRad) {
    const x0 = (ang - shift) / k;
    for (let m = -6; m <= 6; m++) {
      const cand = x0 + m * period;
      if (cand >= -1e-9 && cand < fullCycle - 1e-9) {
        const clean = Math.abs(cand) < 1e-9 ? 0 : cand;
        if (!solutions.some((s) => Math.abs(s - clean) < 1e-6)) solutions.push(clean);
      }
    }
  }
  solutions.sort((a, b) => a - b);

  const isDeg = angleMode === 'deg';
  const periodStr = isDeg ? `${formatExactScalar((period * 180) / Math.PI).pretty}\u00B0k` : `${formatExactScalar(period).pretty}k`;
  const periodTex = isDeg ? `${formatExactScalar((period * 180) / Math.PI).latex}^\\circ k` : `${formatExactScalar(period).latex}k`;

  const exactList = solutions.map((r) => isDeg ? `${formatExactScalar((r * 180) / Math.PI).pretty}\u00B0` : formatExactScalar(r).pretty);
  const decList = solutions.map((r) => isDeg ? `${formatDecimal((r * 180) / Math.PI, 4)}\u00B0` : formatDecimal(r, 6));
  const texList = solutions.map((r) => isDeg ? `${formatExactScalar((r * 180) / Math.PI).latex}^\\circ` : formatExactScalar(r).latex);

  steps.push({
    rule: 'Principal & Periodic Solutions',
    detail: `Found ${solutions.length} solution(s) in [0, ${isDeg ? '360\u00B0' : '2\u03C0'}), repeating every ${periodStr.replace('k', '')}.`
  });

  return {
    ok: true,
    mode: 'solve',
    title: 'Trigonometric Equation',
    exact: `${v} = ${exactList.join(', ')}  (+ ${periodStr})`,
    decimal: `${v} = ${decList.join(', ')}`,
    latex: `${v} = ${texList.join(',\\; ')} + ${periodTex}`,
    steps,
    hints: [],
    plotSpec: { expr: `${astToPretty(lhsAst)} - (${astToPretty(rhsAst)})` }
  };
}

// ── General Polynomial & Equation Solver ──────────────────────────────────

function solvePolyRoots(p, varName = 'x', steps = null) {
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

function dedupeComplexRoots(roots) {
  const out = [];
  for (const r of roots) {
    if (!out.some((o) => Math.hypot(o.re - r.re, o.im - r.im) < 1e-6)) {
      out.push(r);
    }
  }
  return out;
}

function formatQuadraticExactPair(a, b, c) {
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

function formatRootsResult(roots, varName, title, steps, plotExpr, quadExact = null) {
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
function clearDenominators(node, denoms = []) {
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

function solveNumericRealRoots(ast, varName, angleMode) {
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

function integrateAst(node, v = 'x', steps = []) {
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

function integratePoly(poly, v, steps) {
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

function simpsonIntegrate(fn, a, b, n = 400) {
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
