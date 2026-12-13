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
import { fmtNum, parseCellNumber } from './triangleSolver.js';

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

