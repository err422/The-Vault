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
} from '../MathParser.js';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export const EPS = 1e-9;

export function nearlyEq(a, b, tol = 1e-6) {
  return Math.abs(a - b) <= tol;
}

export function fmtNum(x, digits = 4) {
  if (!Number.isFinite(x)) return 'NaN';
  if (Math.abs(x) < 1e-10) return '0';
  return Number(x.toFixed(digits)).toString();
}

export function parseCellNumber(raw) {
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

