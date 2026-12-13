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
import { solvePolyRoots, dedupeComplexRoots, formatRootsResult } from './equationSolver.js';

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

export function solveInequality(rawInput) {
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

export function trySolveAbsEquation(lhsAst, rhsAst, angleMode) {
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

export function trySolveTrigEquation(lhsAst, rhsAst, angleMode) {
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

