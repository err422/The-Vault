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

import { simplifyAst } from './simplify.js';

export function polyAdd(a, b, sign = 1) {
  const out = new Map(a);
  for (const [deg, coef] of b.entries()) {
    const next = (out.get(deg) || 0) + sign * coef;
    if (Math.abs(next) < 1e-10) out.delete(deg);
    else out.set(deg, next);
  }
  return out;
}

export function polyMul(a, b) {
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

export function polyPow(base, exp) {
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

export function factorPolynomial(p, varName = 'x') {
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

export function formatLinearFactor(q, p, varName) {
  // Represents (q*x - p)
  const qStr = q === 1 ? '' : String(q);
  if (p === 0) return { pretty: `${qStr}${varName}`, latex: `${qStr}${varName}` };
  const sign = p > 0 ? ' \u2212 ' : ' + ';
  const signL = p > 0 ? ' - ' : ' + ';
  const ap = Math.abs(p);
  return { pretty: `${qStr}${varName}${sign}${ap}`, latex: `${qStr}${varName}${signL}${ap}` };
}

export function getDivisors(n) {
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

export function durandKernerRoots(coeffsHighToLow) {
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

