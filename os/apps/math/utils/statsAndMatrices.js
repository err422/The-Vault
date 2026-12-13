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
import { EPS, nearlyEq, fmtNum, parseCellNumber } from './triangleSolver.js';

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

