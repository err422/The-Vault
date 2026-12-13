export const KNOWN_FUNCTIONS = new Set([
  'sin', 'cos', 'tan', 'csc', 'sec', 'cot',
  'asin', 'acos', 'atan', 'arcsin', 'arccos', 'arctan',
  'sinh', 'cosh', 'tanh',
  'ln', 'log', 'log10', 'log2', 'exp',
  'sqrt', 'cbrt', 'abs', 'floor', 'ceil', 'round', 'fact'
]);

export const FN_ALIASES = {
  arcsin: 'asin',
  arccos: 'acos',
  arctan: 'atan'
};

export const CONSTANTS = {
  pi: Math.PI,
  e: Math.E,
  phi: (1 + Math.sqrt(5)) / 2
};

// ── Exact Rational & Radical Formatting Helpers ────────────────────────────

export function gcd(a, b) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/**
 * Continued-fraction rational approximation: converts 0.3333333333 -> { num: 1, den: 3 }.
 */
export function toRational(x, maxDen = 10000, tol = 1e-9) {
  if (!Number.isFinite(x)) return null;
  if (Math.abs(x) < tol) return { num: 0, den: 1 };
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);

  if (Math.abs(ax - Math.round(ax)) < tol) {
    return { num: sign * Math.round(ax), den: 1 };
  }

  let h1 = 1, h2 = 0;
  let k1 = 0, k2 = 1;
  let b = ax;
  for (let i = 0; i < 18; i++) {
    const a = Math.floor(b);
    const h = a * h1 + h2;
    const k = a * k1 + k2;
    if (k > maxDen) break;
    h2 = h1; h1 = h;
    k2 = k1; k1 = k;
    if (Math.abs(ax - h / k) < tol) {
      const g = gcd(h, k);
      return { num: sign * (h / g), den: k / g };
    }
    const frac = b - a;
    if (frac < 1e-12) break;
    b = 1 / frac;
  }
  if (k1 <= maxDen && Math.abs(ax - h1 / k1) < tol) {
    const g = gcd(h1, k1);
    return { num: sign * (h1 / g), den: k1 / g };
  }
  return null;
}

/**
 * Simplify √n for integer n (handles negative radicands via imaginary i!).
 */
export function simplifyRadical(n) {
  const intN = Math.round(n);
  if (intN === 0) return { coef: 0, rad: 1, imag: false, pretty: '0', latex: '0' };
  const imag = intN < 0;
  let absN = Math.abs(intN);
  let coef = 1;
  for (let d = 2; d * d <= absN; d++) {
    while (absN % (d * d) === 0) {
      coef *= d;
      absN /= d * d;
    }
  }
  const rad = absN;
  const iPart = imag ? 'i' : '';
  let pretty = '';
  let latex = '';
  if (rad === 1) {
    if (imag) {
      pretty = coef === 1 ? 'i' : `${coef}i`;
      latex = pretty;
    } else {
      pretty = String(coef);
      latex = pretty;
    }
  } else {
    const cStr = coef === 1 ? '' : String(coef);
    pretty = `${cStr}${iPart}\u221A${rad}`;
    latex = `${cStr}${iPart}\\sqrt{${rad}}`;
  }
  return { coef, rad, imag, pretty, latex };
}

export function formatDecimal(x, digits = 6) {
  if (!Number.isFinite(x)) {
    if (Number.isNaN(x)) return 'Undefined';
    return x > 0 ? '\u221E' : '-\u221E';
  }
  if (Math.abs(x) < 1e-11) return '0';
  if (Math.abs(x) >= 1e9 || (Math.abs(x) > 0 && Math.abs(x) < 1e-5)) {
    return Number(x.toPrecision(digits)).toExponential();
  }
  const rounded = Number(x.toFixed(digits));
  return String(rounded);
}

/**
 * Detects exact forms: integers, clean fractions, multiples of π, or multiples of √2, √3, √5, √6, √7, √10.
 */
export function formatExactScalar(x) {
  if (!Number.isFinite(x)) {
    if (Number.isNaN(x)) return { pretty: 'Undefined', latex: '\\text{undefined}', isExact: false };
    return x > 0
      ? { pretty: '\u221E', latex: '\\infty', isExact: true }
      : { pretty: '-\u221E', latex: '-\\infty', isExact: true };
  }
  if (Math.abs(x) < 1e-11) return { pretty: '0', latex: '0', isExact: true };

  // 1. Direct rational fraction
  const rat = toRational(x, 2000, 1e-9);
  if (rat) {
    if (rat.den === 1) return { pretty: String(rat.num), latex: String(rat.num), isExact: true };
    const neg = rat.num < 0 ? '-' : '';
    const an = Math.abs(rat.num);
    return {
      pretty: `${neg}${an}/${rat.den}`,
      latex: `${neg}\\frac{${an}}{${rat.den}}`,
      isExact: true
    };
  }

  // 2. Clean multiples of π
  const piRat = toRational(x / Math.PI, 360, 1e-8);
  if (piRat && piRat.num !== 0) {
    const neg = piRat.num < 0 ? '-' : '';
    const an = Math.abs(piRat.num);
    const numStr = an === 1 ? '\u03C0' : `${an}\u03C0`;
    const numLatex = an === 1 ? '\\pi' : `${an}\\pi`;
    if (piRat.den === 1) {
      return { pretty: `${neg}${numStr}`, latex: `${neg}${numLatex}`, isExact: true };
    }
    return {
      pretty: `${neg}${numStr}/${piRat.den}`,
      latex: `${neg}\\frac{${numLatex}}{${piRat.den}}`,
      isExact: true
    };
  }

  // 3. Clean multiples of common radicals √2, √3, √5, √6, √7, √10
  for (const r of [2, 3, 5, 6, 7, 10]) {
    const sq = Math.sqrt(r);
    const rRat = toRational(x / sq, 240, 1e-8);
    if (rRat && rRat.num !== 0 && Math.abs(rRat.num) <= 60 && rRat.den <= 60) {
      const neg = rRat.num < 0 ? '-' : '';
      const an = Math.abs(rRat.num);
      const pNum = an === 1 ? `\u221A${r}` : `${an}\u221A${r}`;
      const lNum = an === 1 ? `\\sqrt{${r}}` : `${an}\\sqrt{${r}}`;
      if (rRat.den === 1) {
        return { pretty: `${neg}${pNum}`, latex: `${neg}${lNum}`, isExact: true };
      }
      return {
        pretty: `${neg}${pNum}/${rRat.den}`,
        latex: `${neg}\\frac{${lNum}}{${rRat.den}}`,
        isExact: true
      };
    }
  }

  // 4. Clean multiples of e
  const eRat = toRational(x / Math.E, 60, 1e-8);
  if (eRat && eRat.num !== 0 && Math.abs(eRat.num) <= 24 && eRat.den <= 24) {
    const neg = eRat.num < 0 ? '-' : '';
    const an = Math.abs(eRat.num);
    const pNum = an === 1 ? 'e' : `${an}e`;
    if (eRat.den === 1) return { pretty: `${neg}${pNum}`, latex: `${neg}${pNum}`, isExact: true };
    return {
      pretty: `${neg}${pNum}/${eRat.den}`,
      latex: `${neg}\\frac{${pNum}}{${eRat.den}}`,
      isExact: true
    };
  }

  const dec = formatDecimal(x, 6);
  return { pretty: dec, latex: dec, isExact: false };
}

export function formatComplexNumber(re, im, exact = true) {
  const cleanRe = Math.abs(re) < 1e-10 ? 0 : re;
  const cleanIm = Math.abs(im) < 1e-10 ? 0 : im;

  const fmt = (v) => (exact ? formatExactScalar(v) : { pretty: formatDecimal(v), latex: formatDecimal(v) });

  if (cleanIm === 0) return fmt(cleanRe);
  if (cleanRe === 0) {
    if (Math.abs(cleanIm - 1) < 1e-10) return { pretty: 'i', latex: 'i' };
    if (Math.abs(cleanIm + 1) < 1e-10) return { pretty: '-i', latex: '-i' };
    const imF = fmt(cleanIm);
    return { pretty: `${imF.pretty}i`, latex: `${imF.latex}i` };
  }

  const reF = fmt(cleanRe);
  const absIm = Math.abs(cleanIm);
  const sign = cleanIm >= 0 ? ' + ' : ' - ';
  if (Math.abs(absIm - 1) < 1e-10) {
    return {
      pretty: `${reF.pretty}${sign}i`,
      latex: `${reF.latex}${sign}i`
    };
  }
  const imF = fmt(absIm);
  return {
    pretty: `${reF.pretty}${sign}${imF.pretty}i`,
    latex: `${reF.latex}${sign}${imF.latex}i`
  };
}

// ── Pre-normalization & Forgiving Tokenizer ────────────────────────────────

