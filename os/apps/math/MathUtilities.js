/**
 * VaultMath Studio — Student Math Utilities & Formula Reference
 *
 * Pure offline ES module implementing:
 *   1. Right & General Triangle Solver (SOHCAHTOA, Law of Sines, Law of Cosines, SSA ambiguous case)
 *   2. Quick Statistics & Linear Regression (quartiles, std dev, r, R^2, Graph handoff)
 *   3. Exact 2x2 & 3x3 Matrix Calculator (add, sub, mul, det, transpose, inverse with steps)
 *   4. Science & Math Unit Converter (length, mass, temp, angles, energy, speed, time)
 *   5. Searchable Formula Cheat Sheet with 1-click Solver insertion templates
 *
 * Yes, we actually handle the SSA two-triangle ambiguous case properly.
 * Your trig teacher will shed a single proud tear.
 */

import {
  parseExpression,
  evalReal,
  formatExactScalar,
  formatDecimal
} from './MathParser.js';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const EPS = 1e-9;

function nearlyEq(a, b, tol = 1e-6) {
  return Math.abs(a - b) <= tol;
}

function fmtNum(x, digits = 4) {
  if (!Number.isFinite(x)) return 'NaN';
  if (Math.abs(x) < 1e-10) return '0';
  return Number(x.toFixed(digits)).toString();
}

function parseCellNumber(raw) {
  if (raw === null || raw === undefined) return NaN;
  const s = String(raw).trim();
  if (!s) return NaN;
  const direct = Number(s);
  if (Number.isFinite(direct)) return direct;
  try {
    const parsed = parseExpression(s);
    const val = evalReal(parsed.ast, {}, 'rad');
    return Number.isFinite(val) ? val : NaN;
  } catch {
    return NaN;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// 1. TRIANGLE SOLVER (Right SOHCAHTOA + SSS/SAS/ASA/AAS/SSA)
// ═══════════════════════════════════════════════════════════════════════════

function classifyTriangle(a, b, c, A, B, C) {
  const maxAng = Math.max(A, B, C);
  const angleKind = nearlyEq(maxAng, 90, 1e-3)
    ? 'Right'
    : maxAng > 90
      ? 'Obtuse'
      : 'Acute';

  const ab = nearlyEq(a, b, 1e-3);
  const bc = nearlyEq(b, c, 1e-3);
  const ac = nearlyEq(a, c, 1e-3);
  const sideKind = ab && bc
    ? 'Equilateral'
    : (ab || bc || ac)
      ? 'Isosceles'
      : 'Scalene';

  return `${angleKind} ${sideKind}`;
}

function buildTriangleVertices(a, b, c, Adeg) {
  // Place vertex A at origin (0,0), vertex B at (c, 0), vertex C at (b*cos(A), b*sin(A))
  const Arad = Adeg * DEG2RAD;
  const rawA = { x: 0, y: 0 };
  const rawB = { x: c, y: 0 };
  const rawC = { x: b * Math.cos(Arad), y: b * Math.sin(Arad) };

  const minX = Math.min(rawA.x, rawB.x, rawC.x);
  const maxX = Math.max(rawA.x, rawB.x, rawC.x);
  const minY = Math.min(rawA.y, rawB.y, rawC.y);
  const maxY = Math.max(rawA.y, rawB.y, rawC.y);

  const w = Math.max(maxX - minX, 1e-6);
  const h = Math.max(maxY - minY, 1e-6);

  // Fit inside SVG viewport 280 x 190 with generous label padding
  const padX = 44;
  const padY = 34;
  const availW = 280 - padX * 2;
  const availH = 190 - padY * 2;
  const scale = Math.min(availW / w, availH / h);

  const usedW = w * scale;
  const usedH = h * scale;
  const offsetX = (280 - usedW) / 2;
  const offsetY = (190 - usedH) / 2;

  const mapPt = (p) => ({
    x: Number((offsetX + (p.x - minX) * scale).toFixed(2)),
    // Flip Y so positive height points upward on SVG
    y: Number((190 - (offsetY + (p.y - minY) * scale)).toFixed(2))
  });

  return {
    A: mapPt(rawA),
    B: mapPt(rawB),
    C: mapPt(rawC)
  };
}

function finalizeTriangleSolution(a, b, c, A, B, C, steps, label = 'Solution') {
  if (!(a > EPS && b > EPS && c > EPS && A > EPS && B > EPS && C > EPS)) {
    return null;
  }
  if (!nearlyEq(A + B + C, 180, 0.05)) return null;
  if (a + b <= c + 1e-7 || a + c <= b + 1e-7 || b + c <= a + 1e-7) return null;

  const perimeter = a + b + c;
  const s = perimeter / 2;
  const area = Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c)));
  const isRight = nearlyEq(A, 90, 1e-3) || nearlyEq(B, 90, 1e-3) || nearlyEq(C, 90, 1e-3);
  const classification = classifyTriangle(a, b, c, A, B, C);

  return {
    label,
    sides: { a, b, c },
    anglesDeg: { A, B, C },
    anglesRad: { A: A * DEG2RAD, B: B * DEG2RAD, C: C * DEG2RAD },
    area,
    perimeter,
    isRight,
    classification,
    vertices: buildTriangleVertices(a, b, c, A),
    steps: [
      ...steps,
      {
        rule: 'Area & Perimeter',
        detail: `Perimeter = ${fmtNum(perimeter)}, Area = ${fmtNum(area)} sq units (${classification})`
      }
    ]
  };
}

/**
 * Solve a triangle given any 3 valid values among { a, b, c, A, B, C }.
 * Angles in `input` are interpreted using `angleMode` ('deg' | 'rad').
 */
export function solveTriangle(input, angleMode = 'deg') {
  const toDeg = (val) => (angleMode === 'rad' ? val * RAD2DEG : val);

  const aIn = parseCellNumber(input.a);
  const bIn = parseCellNumber(input.b);
  const cIn = parseCellNumber(input.c);
  const AIn = Number.isFinite(parseCellNumber(input.A)) ? toDeg(parseCellNumber(input.A)) : NaN;
  const BIn = Number.isFinite(parseCellNumber(input.B)) ? toDeg(parseCellNumber(input.B)) : NaN;
  const CIn = Number.isFinite(parseCellNumber(input.C)) ? toDeg(parseCellNumber(input.C)) : NaN;

  const sides = { a: aIn, b: bIn, c: cIn };
  const angles = { A: AIn, B: BIn, C: CIn };

  const givenSides = Object.entries(sides).filter(([, v]) => Number.isFinite(v));
  const givenAngles = Object.entries(angles).filter(([, v]) => Number.isFinite(v));

  for (const [k, v] of givenSides) {
    if (v <= 0) {
      return {
        ok: false,
        error: `Side ${k} must be strictly positive.`,
        quip: 'Negative side lengths only exist in alternate dimensions and late-night typo land.'
      };
    }
  }
  for (const [k, v] of givenAngles) {
    if (v <= 0 || v >= 180) {
      return {
        ok: false,
        error: `Angle ${k} must be between 0\u00B0 and 180\u00B0.`,
        quip: 'A triangle angle over 180 degrees just gave Euclid a migraine.'
      };
    }
  }

  const totalGiven = givenSides.length + givenAngles.length;
  if (totalGiven < 3) {
    return {
      ok: false,
      error: `Provide exactly 3 measurements (currently ${totalGiven}), including at least 1 side.`
    };
  }
  if (totalGiven > 3) {
    return {
      ok: false,
      error: `Too many values (${totalGiven} entered). Clear ${totalGiven - 3} field(s) so the triangle is not over-constrained.`
    };
  }
  if (givenSides.length === 0) {
    return {
      ok: false,
      error: 'AAA only determines similar triangles, not unique side lengths. Enter at least 1 side.',
      quip: 'Knowing only the angles tells me the shape, not whether it is a Dorito or the Bermuda Triangle.'
    };
  }

  // Case 1: SSS
  if (givenSides.length === 3) {
    const a = aIn, b = bIn, c = cIn;
    if (a + b <= c + EPS || a + c <= b + EPS || b + c <= a + EPS) {
      return {
        ok: false,
        error: 'Triangle inequality failed: the sum of any two sides must exceed the third.',
        quip: 'Those side lengths refuse to meet. Even industrial glue cannot close that triangle.'
      };
    }
    const A = Math.acos(Math.max(-1, Math.min(1, (b * b + c * c - a * a) / (2 * b * c)))) * RAD2DEG;
    const B = Math.acos(Math.max(-1, Math.min(1, (a * a + c * c - b * b) / (2 * a * c)))) * RAD2DEG;
    const C = 180 - A - B;
    const steps = [
      { rule: 'Identify Case (SSS)', detail: `All three sides known: a = ${fmtNum(a)}, b = ${fmtNum(b)}, c = ${fmtNum(c)}.` },
      { rule: 'Law of Cosines (Angle A)', detail: `cos(A) = (b\u00B2 + c\u00B2 - a\u00B2) / (2bc) \u2192 A = ${fmtNum(A)}\u00B0` },
      { rule: 'Law of Cosines (Angle B)', detail: `cos(B) = (a\u00B2 + c\u00B2 - b\u00B2) / (2ac) \u2192 B = ${fmtNum(B)}\u00B0` },
      { rule: 'Triangle Angle Sum', detail: `C = 180\u00B0 - A - B = ${fmtNum(C)}\u00B0` }
    ];
    const sol = finalizeTriangleSolution(a, b, c, A, B, C, steps, 'SSS Solution');
    return { ok: true, caseType: 'SSS', solutions: [sol] };
  }

  // Case 2: ASA or AAS (2 angles + 1 side)
  if (givenAngles.length === 2 && givenSides.length === 1) {
    let A = AIn, B = BIn, C = CIn;
    const sumGiven = givenAngles.reduce((acc, [, v]) => acc + v, 0);
    if (sumGiven >= 180 - EPS) {
      return {
        ok: false,
        error: `Sum of the two given angles (${fmtNum(sumGiven)}\u00B0) must be less than 180\u00B0.`,
        quip: 'Flat triangles have zero room for a third corner.'
      };
    }
    const steps = [];
    if (!Number.isFinite(A)) {
      A = 180 - B - C;
      steps.push({ rule: 'Triangle Angle Sum', detail: `A = 180\u00B0 - ${fmtNum(B)}\u00B0 - ${fmtNum(C)}\u00B0 = ${fmtNum(A)}\u00B0` });
    } else if (!Number.isFinite(B)) {
      B = 180 - A - C;
      steps.push({ rule: 'Triangle Angle Sum', detail: `B = 180\u00B0 - ${fmtNum(A)}\u00B0 - ${fmtNum(C)}\u00B0 = ${fmtNum(B)}\u00B0` });
    } else {
      C = 180 - A - B;
      steps.push({ rule: 'Triangle Angle Sum', detail: `C = 180\u00B0 - ${fmtNum(A)}\u00B0 - ${fmtNum(B)}\u00B0 = ${fmtNum(C)}\u00B0` });
    }

    const [knownSideKey, knownSideVal] = givenSides[0];
    const oppAngle = knownSideKey === 'a' ? A : knownSideKey === 'b' ? B : C;
    const ratio = knownSideVal / Math.sin(oppAngle * DEG2RAD);
    const a = Number.isFinite(aIn) ? aIn : ratio * Math.sin(A * DEG2RAD);
    const b = Number.isFinite(bIn) ? bIn : ratio * Math.sin(B * DEG2RAD);
    const c = Number.isFinite(cIn) ? cIn : ratio * Math.sin(C * DEG2RAD);

    const isRight = nearlyEq(A, 90, 1e-3) || nearlyEq(B, 90, 1e-3) || nearlyEq(C, 90, 1e-3);
    steps.push({
      rule: isRight ? 'Right-Triangle Trig (SOHCAHTOA) / Law of Sines' : 'Law of Sines',
      detail: `a/sin(A) = b/sin(B) = c/sin(C) = ${fmtNum(ratio)} \u2192 a = ${fmtNum(a)}, b = ${fmtNum(b)}, c = ${fmtNum(c)}`
    });

    const sol = finalizeTriangleSolution(a, b, c, A, B, C, steps, isRight ? 'Right Triangle Solution' : 'ASA / AAS Solution');
    return { ok: true, caseType: isRight ? 'Right (ASA/AAS)' : 'ASA / AAS', solutions: [sol] };
  }

  // Case 3: 2 sides + 1 angle (either SAS or SSA)
  const missingSideKey = ['a', 'b', 'c'].find((k) => !Number.isFinite(sides[k]));
  const [givenAngleKey, givenAngleVal] = givenAngles[0];
  const isSAS = missingSideKey.toUpperCase() === givenAngleKey;

  if (isSAS) {
    // Included angle! Law of Cosines directly solves the missing side.
    let a = aIn, b = bIn, c = cIn, A = AIn, B = BIn, C = CIn;
    const steps = [];
    const isRight = nearlyEq(givenAngleVal, 90, 1e-3);

    if (givenAngleKey === 'A') {
      a = Math.sqrt(b * b + c * c - 2 * b * c * Math.cos(A * DEG2RAD));
      steps.push({
        rule: isRight ? 'Pythagorean Theorem (Right SAS)' : 'Law of Cosines (SAS)',
        detail: isRight
          ? `a = \u221A(b\u00B2 + c\u00B2) = ${fmtNum(a)}`
          : `a = \u221A(b\u00B2 + c\u00B2 - 2bc\u00B7cos(A)) = ${fmtNum(a)}`
      });
      B = Math.acos(Math.max(-1, Math.min(1, (a * a + c * c - b * b) / (2 * a * c)))) * RAD2DEG;
      C = 180 - A - B;
      steps.push({ rule: 'Law of Cosines & Angle Sum', detail: `B = ${fmtNum(B)}\u00B0, C = 180\u00B0 - A - B = ${fmtNum(C)}\u00B0` });
    } else if (givenAngleKey === 'B') {
      b = Math.sqrt(a * a + c * c - 2 * a * c * Math.cos(B * DEG2RAD));
      steps.push({
        rule: isRight ? 'Pythagorean Theorem (Right SAS)' : 'Law of Cosines (SAS)',
        detail: isRight
          ? `b = \u221A(a\u00B2 + c\u00B2) = ${fmtNum(b)}`
          : `b = \u221A(a\u00B2 + c\u00B2 - 2ac\u00B7cos(B)) = ${fmtNum(b)}`
      });
      A = Math.acos(Math.max(-1, Math.min(1, (b * b + c * c - a * a) / (2 * b * c)))) * RAD2DEG;
      C = 180 - A - B;
      steps.push({ rule: 'Law of Cosines & Angle Sum', detail: `A = ${fmtNum(A)}\u00B0, C = 180\u00B0 - A - B = ${fmtNum(C)}\u00B0` });
    } else {
      c = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(C * DEG2RAD));
      steps.push({
        rule: isRight ? 'Pythagorean Theorem (Right SAS)' : 'Law of Cosines (SAS)',
        detail: isRight
          ? `c = \u221A(a\u00B2 + b\u00B2) = ${fmtNum(c)}`
          : `c = \u221A(a\u00B2 + b\u00B2 - 2ab\u00B7cos(C)) = ${fmtNum(c)}`
      });
      A = Math.acos(Math.max(-1, Math.min(1, (b * b + c * c - a * a) / (2 * b * c)))) * RAD2DEG;
      B = 180 - A - C;
      steps.push({ rule: 'Law of Cosines & Angle Sum', detail: `A = ${fmtNum(A)}\u00B0, B = 180\u00B0 - A - C = ${fmtNum(B)}\u00B0` });
    }

    const sol = finalizeTriangleSolution(a, b, c, A, B, C, steps, isRight ? 'Right SAS Solution' : 'SAS Solution');
    return { ok: true, caseType: isRight ? 'Right SAS' : 'SAS', solutions: [sol] };
  }

  // Case 4: SSA (Ambiguous Case — can yield 0, 1, or 2 distinct triangles!)
  const oppSideKey = givenAngleKey.toLowerCase();
  const adjSideKey = givenSides.find(([k]) => k !== oppSideKey)[0];
  const thirdSideKey = missingSideKey;

  const oppSide = sides[oppSideKey];
  const adjSide = sides[adjSideKey];
  const ang1 = givenAngleVal;
  const sinAng2 = (adjSide * Math.sin(ang1 * DEG2RAD)) / oppSide;

  if (sinAng2 > 1 + 1e-7) {
    return {
      ok: false,
      error: `No triangle exists (SSA): sin(${adjSideKey.toUpperCase()}) = ${fmtNum(sinAng2)} > 1. Opposite side ${oppSideKey} is too short to reach.`,
      quip: 'Side ' + oppSideKey + ' is dangling in mid-air like a T-Rex arm. Zero triangles possible.'
    };
  }

  const clamped = Math.min(1, Math.max(-1, sinAng2));
  const ang2First = Math.asin(clamped) * RAD2DEG;
  const ang2Candidates = [ang2First];
  const ang2Second = 180 - ang2First;
  if (!nearlyEq(ang2First, ang2Second, 1e-3) && ang1 + ang2Second < 180 - 1e-4) {
    ang2Candidates.push(ang2Second);
  }

  const solutions = [];
  ang2Candidates.forEach((ang2, idx) => {
    const ang3 = 180 - ang1 - ang2;
    if (ang3 <= 1e-4) return;
    const thirdSide = (oppSide * Math.sin(ang3 * DEG2RAD)) / Math.sin(ang1 * DEG2RAD);
    const sMap = { [oppSideKey]: oppSide, [adjSideKey]: adjSide, [thirdSideKey]: thirdSide };
    const aMap = {
      [oppSideKey.toUpperCase()]: ang1,
      [adjSideKey.toUpperCase()]: ang2,
      [thirdSideKey.toUpperCase()]: ang3
    };
    const steps = [
      {
        rule: ang2Candidates.length === 2 ? `SSA Ambiguous Case (Triangle ${idx + 1} of 2)` : 'Law of Sines (SSA)',
        detail: `sin(${adjSideKey.toUpperCase()}) = (${adjSideKey}\u00B7sin(${givenAngleKey})) / ${oppSideKey} = ${fmtNum(clamped)} \u2192 ${adjSideKey.toUpperCase()} = ${fmtNum(ang2)}\u00B0`
      },
      {
        rule: 'Triangle Angle Sum',
        detail: `${thirdSideKey.toUpperCase()} = 180\u00B0 - ${fmtNum(ang1)}\u00B0 - ${fmtNum(ang2)}\u00B0 = ${fmtNum(ang3)}\u00B0`
      },
      {
        rule: 'Law of Sines (Missing Side)',
        detail: `${thirdSideKey} = ${oppSideKey}\u00B7sin(${thirdSideKey.toUpperCase()}) / sin(${givenAngleKey}) = ${fmtNum(thirdSide)}`
      }
    ];
    const sol = finalizeTriangleSolution(
      sMap.a, sMap.b, sMap.c, aMap.A, aMap.B, aMap.C,
      steps,
      ang2Candidates.length === 2 ? `Triangle ${idx + 1}` : 'SSA Solution'
    );
    if (sol) solutions.push(sol);
  });

  if (solutions.length === 0) {
    return {
      ok: false,
      error: 'No valid triangle satisfies those SSA dimensions.'
    };
  }

  return {
    ok: true,
    caseType: solutions.length === 2 ? 'SSA (Ambiguous: 2 Triangles)' : 'SSA',
    solutions
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// 2. QUICK STATISTICS & LINEAR REGRESSION
// ═══════════════════════════════════════════════════════════════════════════

function medianOfSorted(arr) {
  const n = arr.length;
  if (n === 0) return NaN;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
}

export function computeStatistics(rawInput) {
  const tokens = String(rawInput || '')
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const values = [];
  for (const t of tokens) {
    const n = parseCellNumber(t);
    if (!Number.isFinite(n)) {
      return { ok: false, error: `Could not parse "${t}" as a number.` };
    }
    values.push(n);
  }

  if (values.length === 0) {
    return { ok: false, error: 'Enter at least one number separated by commas or spaces.' };
  }

  const n = values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const sum = values.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const median = medianOfSorted(sorted);

  // Quartiles (Tukey halves excluding median for odd n)
  const mid = Math.floor(n / 2);
  const lowerHalf = n === 1 ? sorted : sorted.slice(0, mid);
  const upperHalf = n === 1 ? sorted : sorted.slice(n % 2 === 0 ? mid : mid + 1);
  const q1 = medianOfSorted(lowerHalf);
  const q3 = medianOfSorted(upperHalf);
  const iqr = q3 - q1;

  // Mode(s)
  const counts = new Map();
  let maxFreq = 0;
  for (const v of sorted) {
    const key = Number(v.toFixed(10));
    const c = (counts.get(key) || 0) + 1;
    counts.set(key, c);
    if (c > maxFreq) maxFreq = c;
  }
  const modes = maxFreq > 1
    ? [...counts.entries()].filter(([, c]) => c === maxFreq).map(([v]) => v)
    : [];

  const sumSqDiff = values.reduce((acc, v) => acc + (v - mean) ** 2, 0);
  const popVariance = sumSqDiff / n;
  const popStdDev = Math.sqrt(popVariance);
  const sampleVariance = n > 1 ? sumSqDiff / (n - 1) : NaN;
  const sampleStdDev = n > 1 ? Math.sqrt(sampleVariance) : NaN;

  const min = sorted[0];
  const max = sorted[n - 1];
  const range = max - min;
  const meanExact = formatExactScalar(mean);

  const steps = [
    { rule: 'Sort Dataset', detail: `n = ${n}: [${sorted.map((v) => fmtNum(v, 4)).join(', ')}]` },
    { rule: 'Arithmetic Mean', detail: `\u03BC = ${fmtNum(sum)} / ${n} = ${fmtNum(mean, 6)}${meanExact.isExact && meanExact.pretty !== fmtNum(mean, 6) ? ` (${meanExact.pretty})` : ''}` },
    { rule: 'Median & Quartiles', detail: `Q1 = ${fmtNum(q1)}, Median = ${fmtNum(median)}, Q3 = ${fmtNum(q3)}, IQR = ${fmtNum(iqr)}` },
    { rule: 'Spread (Variance & Std Dev)', detail: `\u03C3 = ${fmtNum(popStdDev, 5)} (population)${n > 1 ? `, s = ${fmtNum(sampleStdDev, 5)} (sample)` : ''}` }
  ];

  return {
    ok: true,
    count: n,
    sum,
    mean,
    meanExact: meanExact.pretty,
    median,
    modes,
    modeFreq: maxFreq,
    min,
    max,
    range,
    q1,
    q3,
    iqr,
    popVariance,
    popStdDev,
    sampleVariance,
    sampleStdDev,
    sorted,
    steps
  };
}

export function computeLinearRegression(rawPairs) {
  const text = String(rawPairs || '').trim();
  if (!text) {
    return { ok: false, error: 'Enter at least 2 (x, y) pairs — one per line or like (1,2), (2,4), (3,5).' };
  }

  const points = [];
  // Support "(x, y)" groups first; otherwise parse line-by-line "x, y" or "x y"
  const parenMatches = [...text.matchAll(/\(\s*([^,()]+?)\s*,\s*([^,()]+?)\s*\)/g)];
  if (parenMatches.length > 0) {
    for (const m of parenMatches) {
      const x = parseCellNumber(m[1]);
      const y = parseCellNumber(m[2]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        return { ok: false, error: `Invalid coordinate pair (${m[1]}, ${m[2]}).` };
      }
      points.push({ x, y });
    }
  } else {
    const lines = text.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean);
    for (const line of lines) {
      const parts = line.split(/[,\s]+/).map((p) => p.trim()).filter(Boolean);
      if (parts.length !== 2) {
        return { ok: false, error: `Each row needs 2 numbers (x and y). Problem on: "${line}"` };
      }
      const x = parseCellNumber(parts[0]);
      const y = parseCellNumber(parts[1]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        return { ok: false, error: `Could not parse coordinate row: "${line}"` };
      }
      points.push({ x, y });
    }
  }

  if (points.length < 2) {
    return {
      ok: false,
      error: 'Need at least 2 points to fit a line.',
      quip: 'Drawing a line through one point is just spinning in circles.'
    };
  }

  const n = points.length;
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;
  for (const { x, y } of points) {
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumX2 += x * x;
    sumY2 += y * y;
  }

  const denomX = n * sumX2 - sumX * sumX;
  if (Math.abs(denomX) < 1e-12) {
    return {
      ok: false,
      error: 'All x-values are identical — vertical line has undefined slope.'
    };
  }

  const slope = (n * sumXY - sumX * sumY) / denomX;
  const intercept = (sumY - slope * sumX) / n;

  const denomY = n * sumY2 - sumY * sumY;
  const r = denomY > 1e-12
    ? (n * sumXY - sumX * sumY) / Math.sqrt(denomX * denomY)
    : (Math.abs(slope) < 1e-12 ? 1 : 0);
  const r2 = r * r;

  const mStr = fmtNum(slope, 5);
  const bAbs = fmtNum(Math.abs(intercept), 5);
  const sign = intercept >= 0 ? '+' : '-';
  const equation = Math.abs(intercept) < 1e-9
    ? `y = ${mStr}x`
    : `y = ${mStr}x ${sign} ${bAbs}`;
  const plotExpr = Math.abs(intercept) < 1e-9
    ? `${mStr}*x`
    : `${mStr}*x ${sign} ${bAbs}`;

  const steps = [
    { rule: 'Summations', detail: `n = ${n}, \u03A3x = ${fmtNum(sumX)}, \u03A3y = ${fmtNum(sumY)}, \u03A3xy = ${fmtNum(sumXY)}, \u03A3x\u00B2 = ${fmtNum(sumX2)}` },
    { rule: 'Least-Squares Slope (m)', detail: `m = (n\u03A3xy - \u03A3x\u03A3y) / (n\u03A3x\u00B2 - (\u03A3x)\u00B2) = ${mStr}` },
    { rule: 'Y-Intercept (b)', detail: `b = (\u03A3y - m\u03A3x) / n = ${fmtNum(intercept, 5)}` },
    { rule: 'Goodness of Fit', detail: `Pearson r = ${fmtNum(r, 5)}, R\u00B2 = ${fmtNum(r2, 5)}` }
  ];

  return {
    ok: true,
    count: n,
    points,
    slope,
    intercept,
    r,
    r2,
    equation,
    plotExpr,
    latex: `y = ${mStr}x ${sign} ${bAbs}`,
    steps
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// 3. EXACT 2x2 & 3x3 MATRIX CALCULATOR
// ═══════════════════════════════════════════════════════════════════════════

function parseMatrixGrid(rawGrid, size) {
  const mat = [];
  for (let r = 0; r < size; r++) {
    const row = [];
    for (let c = 0; c < size; c++) {
      const val = parseCellNumber(rawGrid?.[r]?.[c] ?? '0');
      if (!Number.isFinite(val)) {
        return { ok: false, error: `Invalid entry at row ${r + 1}, column ${c + 1}.` };
      }
      row.push(val);
    }
    mat.push(row);
  }
  return { ok: true, mat };
}

function det2(m) {
  return m[0][0] * m[1][1] - m[0][1] * m[1][0];
}

function det3(m) {
  return (
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
  );
}

function formatMatrixOutputs(mat) {
  const exactGrid = mat.map((row) => row.map((v) => formatExactScalar(v).pretty));
  const decimalGrid = mat.map((row) => row.map((v) => formatDecimal(v, 5)));
  const latexRows = mat.map((row) => row.map((v) => formatExactScalar(v).latex).join(' & '));
  const latex = `\\begin{bmatrix} ${latexRows.join(' \\\\ ')} \\end{bmatrix}`;
  const text = exactGrid.map((row) => `[ ${row.join(', ')} ]`).join('\n');
  return { exactGrid, decimalGrid, latex, text };
}

export function computeMatrixOp(op, rawA, rawB, size = 2) {
  const parsedA = parseMatrixGrid(rawA, size);
  if (!parsedA.ok) return { ok: false, error: `Matrix A: ${parsedA.error}` };
  const A = parsedA.mat;

  const needsB = op === 'add' || op === 'sub' || op === 'mul';
  let B = null;
  if (needsB) {
    const parsedB = parseMatrixGrid(rawB, size);
    if (!parsedB.ok) return { ok: false, error: `Matrix B: ${parsedB.error}` };
    B = parsedB.mat;
  }

  if (op === 'add' || op === 'sub') {
    const sign = op === 'add' ? 1 : -1;
    const res = A.map((row, r) => row.map((v, c) => v + sign * B[r][c]));
    const fmt = formatMatrixOutputs(res);
    return {
      ok: true,
      kind: 'matrix',
      title: op === 'add' ? 'Matrix Sum (A + B)' : 'Matrix Difference (A - B)',
      matrix: res,
      ...fmt,
      steps: [{
        rule: op === 'add' ? 'Element-wise Addition' : 'Element-wise Subtraction',
        detail: `Computed C[i,j] = A[i,j] ${op === 'add' ? '+' : '-'} B[i,j] for all ${size}\u00D7${size} entries.`
      }]
    };
  }

  if (op === 'mul') {
    const res = Array.from({ length: size }, () => Array(size).fill(0));
    const steps = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        let sum = 0;
        const terms = [];
        for (let k = 0; k < size; k++) {
          sum += A[r][k] * B[k][c];
          terms.push(`(${formatExactScalar(A[r][k]).pretty}\u00B7${formatExactScalar(B[k][c]).pretty})`);
        }
        res[r][c] = sum;
        if (steps.length < 4) {
          steps.push({
            rule: `Dot Product Row ${r + 1} \u00B7 Col ${c + 1}`,
            detail: `${terms.join(' + ')} = ${formatExactScalar(sum).pretty}`
          });
        }
      }
    }
    const fmt = formatMatrixOutputs(res);
    return {
      ok: true,
      kind: 'matrix',
      title: 'Matrix Product (A \u00B7 B)',
      matrix: res,
      ...fmt,
      steps
    };
  }

  if (op === 'transpose') {
    const res = Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (_, c) => A[c][r])
    );
    const fmt = formatMatrixOutputs(res);
    return {
      ok: true,
      kind: 'matrix',
      title: 'Transpose (A\u1D40)',
      matrix: res,
      ...fmt,
      steps: [{ rule: 'Swap Rows & Columns', detail: 'Set (A\u1D40)[i,j] = A[j,i].' }]
    };
  }

  if (op === 'det') {
    const d = size === 2 ? det2(A) : det3(A);
    const ex = formatExactScalar(d);
    const dec = formatDecimal(d, 6);
    const steps = size === 2
      ? [{
          rule: '2\u00D72 Determinant Formula (ad - bc)',
          detail: `(${formatExactScalar(A[0][0]).pretty})(${formatExactScalar(A[1][1]).pretty}) - (${formatExactScalar(A[0][1]).pretty})(${formatExactScalar(A[1][0]).pretty}) = ${ex.pretty}`
        }]
      : [{
          rule: 'Cofactor Expansion Along Row 1',
          detail: `${formatExactScalar(A[0][0]).pretty}\u00B7(${formatExactScalar(A[1][1] * A[2][2] - A[1][2] * A[2][1]).pretty}) - ${formatExactScalar(A[0][1]).pretty}\u00B7(${formatExactScalar(A[1][0] * A[2][2] - A[1][2] * A[2][0]).pretty}) + ${formatExactScalar(A[0][2]).pretty}\u00B7(${formatExactScalar(A[1][0] * A[2][1] - A[1][1] * A[2][0]).pretty}) = ${ex.pretty}`
        }];
    return {
      ok: true,
      kind: 'scalar',
      title: 'Determinant det(A)',
      exact: ex.pretty,
      decimal: dec,
      latex: `\\det(A) = ${ex.latex}`,
      text: `det(A) = ${ex.pretty}`,
      steps
    };
  }

  if (op === 'inv') {
    const d = size === 2 ? det2(A) : det3(A);
    if (Math.abs(d) < 1e-11) {
      return {
        ok: false,
        error: 'det(A) = 0, so Matrix A is singular and has no inverse.',
        quip: 'Determinant is 0. This matrix is singular and refuses to be inverted, no matter how politely you ask.'
      };
    }

    let inv;
    const steps = [{ rule: 'Check Invertibility', detail: `det(A) = ${formatExactScalar(d).pretty} \u2260 0 \u2192 inverse exists.` }];

    if (size === 2) {
      inv = [
        [A[1][1] / d, -A[0][1] / d],
        [-A[1][0] / d, A[0][0] / d]
      ];
      steps.push({
        rule: '2\u00D72 Inverse Formula',
        detail: `A\u207B\u00B9 = (1 / det(A)) \u00B7 [[d, -b], [-c, a]]`
      });
    } else {
      // Cofactor matrix -> transpose (adjugate) -> divide by det
      const minor2 = (skipR, skipC) => {
        const sub = [];
        for (let r = 0; r < 3; r++) {
          if (r === skipR) continue;
          const row = [];
          for (let c = 0; c < 3; c++) {
            if (c === skipC) continue;
            row.push(A[r][c]);
          }
          sub.push(row);
        }
        return det2(sub);
      };
      const adj = Array.from({ length: 3 }, () => Array(3).fill(0));
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const sign = ((r + c) % 2 === 0) ? 1 : -1;
          adj[c][r] = sign * minor2(r, c);
        }
      }
      inv = adj.map((row) => row.map((v) => v / d));
      steps.push({ rule: 'Adjugate Matrix', detail: 'Computed 3\u00D73 cofactor matrix and transposed it to form adj(A).' });
      steps.push({ rule: 'Scale by 1/det(A)', detail: `Multiplied every entry of adj(A) by 1 / (${formatExactScalar(d).pretty}).` });
    }

    const fmt = formatMatrixOutputs(inv);
    return {
      ok: true,
      kind: 'matrix',
      title: 'Inverse Matrix (A\u207B\u00B9)',
      matrix: inv,
      ...fmt,
      steps
    };
  }

  return { ok: false, error: `Unknown matrix operation "${op}".` };
}

// ═══════════════════════════════════════════════════════════════════════════
// 4. SCIENCE & MATH UNIT CONVERTER
// ═══════════════════════════════════════════════════════════════════════════

export const UNIT_CATEGORIES = [
  {
    id: 'length',
    label: 'Length',
    baseLabel: 'meters',
    units: [
      { key: 'm', label: 'Meters (m)', toBase: 1 },
      { key: 'km', label: 'Kilometers (km)', toBase: 1000 },
      { key: 'cm', label: 'Centimeters (cm)', toBase: 0.01 },
      { key: 'mm', label: 'Millimeters (mm)', toBase: 0.001 },
      { key: 'nm', label: 'Nanometers (nm)', toBase: 1e-9 },
      { key: 'in', label: 'Inches (in)', toBase: 0.0254 },
      { key: 'ft', label: 'Feet (ft)', toBase: 0.3048 },
      { key: 'yd', label: 'Yards (yd)', toBase: 0.9144 },
      { key: 'mi', label: 'Miles (mi)', toBase: 1609.344 }
    ]
  },
  {
    id: 'angle',
    label: 'Angles',
    baseLabel: 'radians',
    units: [
      { key: 'deg', label: 'Degrees (\u00B0)', toBase: Math.PI / 180 },
      { key: 'rad', label: 'Radians (rad)', toBase: 1 },
      { key: 'grad', label: 'Gradians (gon)', toBase: Math.PI / 200 },
      { key: 'turn', label: 'Full Turns (rev)', toBase: Math.PI * 2 }
    ]
  },
  {
    id: 'temperature',
    label: 'Temperature',
    baseLabel: 'Kelvin',
    custom: true,
    units: [
      { key: 'C', label: 'Celsius (\u00B0C)' },
      { key: 'F', label: 'Fahrenheit (\u00B0F)' },
      { key: 'K', label: 'Kelvin (K)' }
    ]
  },
  {
    id: 'energy',
    label: 'Energy',
    baseLabel: 'Joules',
    units: [
      { key: 'J', label: 'Joules (J)', toBase: 1 },
      { key: 'kJ', label: 'Kilojoules (kJ)', toBase: 1000 },
      { key: 'cal', label: 'Calories (cal)', toBase: 4.184 },
      { key: 'kcal', label: 'Kilocalories (kcal)', toBase: 4184 },
      { key: 'Wh', label: 'Watt-hours (Wh)', toBase: 3600 },
      { key: 'kWh', label: 'Kilowatt-hours (kWh)', toBase: 3.6e6 },
      { key: 'eV', label: 'Electronvolts (eV)', toBase: 1.602176634e-19 },
      { key: 'BTU', label: 'BTU', toBase: 1055.05585 }
    ]
  },
  {
    id: 'mass',
    label: 'Mass',
    baseLabel: 'kilograms',
    units: [
      { key: 'kg', label: 'Kilograms (kg)', toBase: 1 },
      { key: 'g', label: 'Grams (g)', toBase: 0.001 },
      { key: 'mg', label: 'Milligrams (mg)', toBase: 1e-6 },
      { key: 'lb', label: 'Pounds (lb)', toBase: 0.45359237 },
      { key: 'oz', label: 'Ounces (oz)', toBase: 0.028349523125 },
      { key: 't', label: 'Metric Tons (t)', toBase: 1000 }
    ]
  },
  {
    id: 'speed',
    label: 'Speed',
    baseLabel: 'm/s',
    units: [
      { key: 'mps', label: 'Meters/sec (m/s)', toBase: 1 },
      { key: 'kmh', label: 'Kilometers/hr (km/h)', toBase: 1 / 3.6 },
      { key: 'mph', label: 'Miles/hr (mph)', toBase: 0.44704 },
      { key: 'knot', label: 'Knots (kn)', toBase: 0.5144444444 },
      { key: 'c', label: 'Speed of Light (c)', toBase: 299792458 }
    ]
  },
  {
    id: 'time',
    label: 'Time',
    baseLabel: 'seconds',
    units: [
      { key: 's', label: 'Seconds (s)', toBase: 1 },
      { key: 'ms', label: 'Milliseconds (ms)', toBase: 0.001 },
      { key: 'min', label: 'Minutes (min)', toBase: 60 },
      { key: 'h', label: 'Hours (h)', toBase: 3600 },
      { key: 'day', label: 'Days (d)', toBase: 86400 },
      { key: 'yr', label: 'Years (365.25 d)', toBase: 31557600 }
    ]
  }
];

export function convertUnit(categoryId, fromKey, toKey, rawValue) {
  const cat = UNIT_CATEGORIES.find((c) => c.id === categoryId);
  if (!cat) return { ok: false, error: 'Unknown unit category.' };
  const val = parseCellNumber(rawValue);
  if (!Number.isFinite(val)) return { ok: false, error: 'Enter a valid number or math expression (like pi/3).' };

  if (cat.id === 'temperature') {
    let celsius = val;
    if (fromKey === 'F') celsius = (val - 32) * (5 / 9);
    else if (fromKey === 'K') celsius = val - 273.15;

    let out = celsius;
    let formula = 'Direct identity';
    if (toKey === 'F') {
      out = celsius * (9 / 5) + 32;
      formula = fromKey === 'C' ? 'F = (9/5)\u00B7C + 32' : fromKey === 'K' ? 'F = (9/5)\u00B7(K - 273.15) + 32' : 'F = F';
    } else if (toKey === 'K') {
      out = celsius + 273.15;
      formula = fromKey === 'C' ? 'K = C + 273.15' : fromKey === 'F' ? 'K = (5/9)\u00B7(F - 32) + 273.15' : 'K = K';
    } else {
      formula = fromKey === 'F' ? 'C = (5/9)\u00B7(F - 32)' : fromKey === 'K' ? 'C = K - 273.15' : 'C = C';
    }

    const belowAbsZero = (celsius + 273.15) < -1e-6;
    const ex = formatExactScalar(out);
    return {
      ok: true,
      value: out,
      exact: ex.pretty,
      decimal: formatDecimal(out, 6),
      formula,
      quip: belowAbsZero ? 'Below absolute zero! Atoms just stopped moving and filed a complaint.' : null
    };
  }

  const fromUnit = cat.units.find((u) => u.key === fromKey);
  const toUnit = cat.units.find((u) => u.key === toKey);
  if (!fromUnit || !toUnit) return { ok: false, error: 'Invalid unit selection.' };

  const factor = fromUnit.toBase / toUnit.toBase;
  const out = val * factor;
  const ex = formatExactScalar(out);
  const dec = Math.abs(out) !== 0 && (Math.abs(out) < 1e-5 || Math.abs(out) >= 1e9)
    ? out.toExponential(6)
    : formatDecimal(out, 6);

  return {
    ok: true,
    value: out,
    exact: ex.isExact ? ex.pretty : dec,
    decimal: dec,
    formula: `1 ${fromUnit.key} = ${factor < 1e-4 || factor >= 1e7 ? factor.toExponential(4) : formatDecimal(factor, 6)} ${toUnit.key}`
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// 5. FORMULA CHEAT SHEET CATALOG (Algebra, Trig, Early Calculus)
// ═══════════════════════════════════════════════════════════════════════════

export const FORMULA_CATALOG = [
  // Algebra
  {
    id: 'alg-quad',
    category: 'Algebra',
    title: 'Quadratic Formula',
    formula: 'x = (-b \u00B1 \u221A(b\u00B2 - 4ac)) / (2a)',
    latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
    note: 'Solves ax\u00B2 + bx + c = 0 (real or complex roots via discriminant \u0394 = b\u00B2 - 4ac).',
    solverTemplate: '2x^2 - 5x - 3 = 0',
    solverMode: 'solve'
  },
  {
    id: 'alg-diff-sq',
    category: 'Algebra',
    title: 'Difference of Squares',
    formula: 'a\u00B2 - b\u00B2 = (a - b)(a + b)',
    latex: 'a^2 - b^2 = (a - b)(a + b)',
    note: 'Classic factoring shortcut; sum of squares a\u00B2 + b\u00B2 factors over complex numbers as (a - bi)(a + bi).',
    solverTemplate: 'x^2 - 16',
    solverMode: 'factor'
  },
  {
    id: 'alg-cubes',
    category: 'Algebra',
    title: 'Sum & Difference of Cubes',
    formula: 'a\u00B3 \u00B1 b\u00B3 = (a \u00B1 b)(a\u00B2 \u2213 ab + b\u00B2)',
    latex: 'a^3 \\pm b^3 = (a \\pm b)(a^2 \\mp ab + b^2)',
    note: 'Remember SOAP: Same, Opposite, Always Positive.',
    solverTemplate: 'x^3 - 8',
    solverMode: 'factor'
  },
  {
    id: 'alg-abs',
    category: 'Algebra',
    title: 'Absolute Value Equations',
    formula: '|u| = k  \u21D4  u = k  or  u = -k  (k \u2265 0)',
    latex: '|u| = k \\iff u = k \\lor u = -k',
    note: 'Split into two linear cases once the absolute value expression is isolated.',
    solverTemplate: '|2x - 5| = 9',
    solverMode: 'solve'
  },
  {
    id: 'alg-sys',
    category: 'Algebra',
    title: 'Linear Systems (2\u00D72 & 3\u00D73)',
    formula: 'a\u2081x + b\u2081y = c\u2081 ; a\u2082x + b\u2082y = c\u2082',
    latex: '\\begin{cases} a_1 x + b_1 y = c_1 \\\\ a_2 x + b_2 y = c_2 \\end{cases}',
    note: 'Separate equations with a semicolon (;) to solve with exact Gaussian elimination.',
    solverTemplate: '2x + 3y = 13; x - y = -1',
    solverMode: 'system'
  },
  {
    id: 'alg-log',
    category: 'Algebra',
    title: 'Logarithm Properties',
    formula: 'ln(ab) = ln(a) + ln(b),  ln(a\u1D50) = m\u00B7ln(a)',
    latex: '\\ln(ab) = \\ln(a) + \\ln(b), \\quad \\log_b(x) = \\frac{\\ln x}{\\ln b}',
    note: 'Change of base works for any positive base b \u2260 1.',
    solverTemplate: 'ln(e^5) + log(100)',
    solverMode: 'auto'
  },
  {
    id: 'alg-complex',
    category: 'Algebra',
    title: 'Complex Numbers & i\u00B2 = -1',
    formula: '(a + bi)(c + di) = (ac - bd) + (ad + bc)i',
    latex: 'i^2 = -1, \\quad |a + bi| = \\sqrt{a^2 + b^2}',
    note: 'VaultMath evaluates complex arithmetic and complex quadratic roots natively.',
    solverTemplate: '(3 + 2i)(1 - 4i)',
    solverMode: 'auto'
  },

  // Trigonometry
  {
    id: 'trig-pyth',
    category: 'Trigonometry',
    title: 'Pythagorean Identity',
    formula: 'sin\u00B2(\u03B8) + cos\u00B2(\u03B8) = 1',
    latex: '\\sin^2\\theta + \\cos^2\\theta = 1',
    note: 'Also 1 + tan\u00B2(\u03B8) = sec\u00B2(\u03B8) and 1 + cot\u00B2(\u03B8) = csc\u00B2(\u03B8).',
    solverTemplate: 'sin(x)^2 + cos(x)^2',
    solverMode: 'simplify'
  },
  {
    id: 'trig-double',
    category: 'Trigonometry',
    title: 'Double-Angle Identities',
    formula: 'sin(2\u03B8) = 2sin\u03B8cos\u03B8,  cos(2\u03B8) = cos\u00B2\u03B8 - sin\u00B2\u03B8',
    latex: '\\sin(2\\theta) = 2\\sin\\theta\\cos\\theta, \\quad \\cos(2\\theta) = \\cos^2\\theta - \\sin^2\\theta',
    note: 'Essential for trig substitution and simplifying integrals.',
    solverTemplate: 'sin(2*pi/3)',
    solverMode: 'auto'
  },
  {
    id: 'trig-law-sines',
    category: 'Trigonometry',
    title: 'Law of Sines',
    formula: 'a / sin(A) = b / sin(B) = c / sin(C)',
    latex: '\\frac{a}{\\sin A} = \\frac{b}{\\sin B} = \\frac{c}{\\sin C}',
    note: 'Use for ASA, AAS, and SSA triangles (watch out for the 2-triangle SSA ambiguous case!).',
    solverTemplate: 'sin(x) = 1/2',
    solverMode: 'solve'
  },
  {
    id: 'trig-law-cos',
    category: 'Trigonometry',
    title: 'Law of Cosines',
    formula: 'c\u00B2 = a\u00B2 + b\u00B2 - 2ab\u00B7cos(C)',
    latex: 'c^2 = a^2 + b^2 - 2ab\\cos C',
    note: 'Generalizes the Pythagorean theorem for non-right SAS and SSS triangles.',
    solverTemplate: 'cos(x) = -sqrt(2)/2',
    solverMode: 'solve'
  },
  {
    id: 'trig-soh',
    category: 'Trigonometry',
    title: 'Right Triangle Ratios (SOHCAHTOA)',
    formula: 'sin = Opp/Hyp,  cos = Adj/Hyp,  tan = Opp/Adj',
    latex: '\\sin\\theta = \\frac{\\text{Opp}}{\\text{Hyp}}, \\; \\cos\\theta = \\frac{\\text{Adj}}{\\text{Hyp}}, \\; \\tan\\theta = \\frac{\\text{Opp}}{\\text{Adj}}',
    note: 'Pair with the interactive Unit Circle and Triangle Solver in the Trig tab.',
    solverTemplate: 'arctan(1)',
    solverMode: 'auto'
  },

  // Calculus
  {
    id: 'calc-power',
    category: 'Calculus',
    title: 'Power, Product & Quotient Rules',
    formula: "d/dx[x\u207F] = n\u00B7x\u207F\u207B\u00B9,  (fg)' = f'g + fg',  (f/g)' = (f'g - fg')/g\u00B2",
    latex: '\\frac{d}{dx}[x^n] = nx^{n-1}, \\quad (fg)\' = f\'g + fg\'',
    note: 'VaultMath names every differentiation rule used inside Show Steps.',
    solverTemplate: 'x^3 * sin(x)',
    solverMode: 'derivative'
  },
  {
    id: 'calc-chain',
    category: 'Calculus',
    title: 'Chain Rule',
    formula: "d/dx[f(g(x))] = f'(g(x)) \u00B7 g'(x)",
    latex: '\\frac{d}{dx}[f(g(x))] = f\'(g(x))\\cdot g\'(x)',
    note: 'Differentiate the outer function, keep the inside intact, then multiply by the inner derivative.',
    solverTemplate: 'ln(x^2 + 1)',
    solverMode: 'derivative'
  },
  {
    id: 'calc-implicit',
    category: 'Calculus',
    title: 'Implicit Differentiation',
    formula: 'dy/dx = - (\u2202F/\u2202x) / (\u2202F/\u2202y)  for  F(x, y) = 0',
    latex: '\\frac{dy}{dx} = -\\frac{F_x}{F_y}',
    note: 'Great for circles, ellipses, and curves where y cannot be easily isolated.',
    solverTemplate: 'x^2 + y^2 = 25',
    solverMode: 'implicit'
  },
  {
    id: 'calc-ftc',
    category: 'Calculus',
    title: 'Fundamental Theorem of Calculus',
    formula: '\u222B[a, b] f(x) dx = F(b) - F(a)',
    latex: '\\int_a^b f(x)\\,dx = F(b) - F(a)',
    note: 'Computes exact antiderivative + signed area under the curve (and shades it in Graph Studio).',
    solverTemplate: 'x^2 + 2x',
    solverMode: 'integral',
    solverOpts: { lower: '0', upper: '3' }
  },
  {
    id: 'calc-limit',
    category: 'Calculus',
    title: "Special Limits & L'H\u00F4pital's Rule",
    formula: 'lim(x\u21920) sin(x)/x = 1,  0/0 \u21D2 lim f\'(x)/g\'(x)',
    latex: '\\lim_{x\\to 0}\\frac{\\sin x}{x} = 1',
    note: 'Supports two-sided, left (-), right (+), and infinity (\u00B1inf) limits.',
    solverTemplate: 'sin(x)/x',
    solverMode: 'limit',
    solverOpts: { limitTarget: '0', limitDir: 'both' }
  },
  {
    id: 'calc-tangent',
    category: 'Calculus',
    title: 'Tangent Line & Critical Points',
    formula: "y - f(x\u2080) = f'(x\u2080)(x - x\u2080),  Critical: f'(x) = 0",
    latex: 'y = f(x_0) + f\'(x_0)(x - x_0)',
    note: 'Analyze mode finds the tangent line at x\u2080, local extrema (f\' = 0), and inflection points (f\'\' = 0).',
    solverTemplate: 'x^3 - 3x^2 + 2',
    solverMode: 'analyze',
    solverOpts: { tangentX: '1' }
  },
  {
    id: 'calc-taylor',
    category: 'Calculus',
    title: 'Taylor & Maclaurin Series',
    formula: 'f(x) \u2248 \u03A3 [f\u207D\u207F\u207E(a) / n!] (x - a)\u207F',
    latex: 'T_N(x) = \\sum_{n=0}^{N} \\frac{f^{(n)}(a)}{n!}(x - a)^n',
    note: 'Approximates smooth functions near center x = a using polynomial terms.',
    solverTemplate: 'sin(x)',
    solverMode: 'taylor',
    solverOpts: { taylorCenter: '0', taylorDegree: 5 }
  }
];
