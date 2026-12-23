/**
 * @fileoverview Safe, zero-eval live calculator and unit converter for Spotlight 2.0.
 * Parses standard arithmetic (+, -, *, /, ^, %, parentheses, sqrt, sin, cos, tan, log, ln, abs, pi, e)
 * and common everyday/academic unit conversions (length, mass, temperature, volume, speed, time, data, area).
 * @module os/core/spotlightMath
 */

const UNIT_GROUPS = {
  length: {
    base: 'm',
    units: {
      mm: { factor: 0.001, label: 'mm' },
      millimeter: { factor: 0.001, label: 'mm' },
      millimeters: { factor: 0.001, label: 'mm' },
      cm: { factor: 0.01, label: 'cm' },
      centimeter: { factor: 0.01, label: 'cm' },
      centimeters: { factor: 0.01, label: 'cm' },
      m: { factor: 1, label: 'm' },
      meter: { factor: 1, label: 'm' },
      meters: { factor: 1, label: 'm' },
      km: { factor: 1000, label: 'km' },
      kilometer: { factor: 1000, label: 'km' },
      kilometers: { factor: 1000, label: 'km' },
      in: { factor: 0.0254, label: 'in' },
      inch: { factor: 0.0254, label: 'in' },
      inches: { factor: 0.0254, label: 'in' },
      ft: { factor: 0.3048, label: 'ft' },
      foot: { factor: 0.3048, label: 'ft' },
      feet: { factor: 0.3048, label: 'ft' },
      yd: { factor: 0.9144, label: 'yd' },
      yard: { factor: 0.9144, label: 'yd' },
      yards: { factor: 0.9144, label: 'yd' },
      mi: { factor: 1609.344, label: 'mi' },
      mile: { factor: 1609.344, label: 'mi' },
      miles: { factor: 1609.344, label: 'mi' }
    }
  },
  mass: {
    base: 'g',
    units: {
      mg: { factor: 0.001, label: 'mg' },
      g: { factor: 1, label: 'g' },
      gram: { factor: 1, label: 'g' },
      grams: { factor: 1, label: 'g' },
      kg: { factor: 1000, label: 'kg' },
      kilogram: { factor: 1000, label: 'kg' },
      kilograms: { factor: 1000, label: 'kg' },
      oz: { factor: 28.349523125, label: 'oz' },
      ounce: { factor: 28.349523125, label: 'oz' },
      ounces: { factor: 28.349523125, label: 'oz' },
      lb: { factor: 453.59237, label: 'lb' },
      lbs: { factor: 453.59237, label: 'lb' },
      pound: { factor: 453.59237, label: 'lb' },
      pounds: { factor: 453.59237, label: 'lb' }
    }
  },
  volume: {
    base: 'l',
    units: {
      ml: { factor: 0.001, label: 'mL' },
      l: { factor: 1, label: 'L' },
      liter: { factor: 1, label: 'L' },
      liters: { factor: 1, label: 'L' },
      cup: { factor: 0.2365882365, label: 'cups' },
      cups: { factor: 0.2365882365, label: 'cups' },
      pt: { factor: 0.473176473, label: 'pt' },
      qt: { factor: 0.946352946, label: 'qt' },
      gal: { factor: 3.785411784, label: 'gal' },
      gallon: { factor: 3.785411784, label: 'gal' },
      gallons: { factor: 3.785411784, label: 'gal' },
      floz: { factor: 0.0295735296, label: 'fl oz' }
    }
  },
  speed: {
    base: 'm/s',
    units: {
      'm/s': { factor: 1, label: 'm/s' },
      mps: { factor: 1, label: 'm/s' },
      kph: { factor: 1000 / 3600, label: 'km/h' },
      kmh: { factor: 1000 / 3600, label: 'km/h' },
      'km/h': { factor: 1000 / 3600, label: 'km/h' },
      mph: { factor: 1609.344 / 3600, label: 'mph' },
      kn: { factor: 1852 / 3600, label: 'kt' },
      kt: { factor: 1852 / 3600, label: 'kt' },
      knots: { factor: 1852 / 3600, label: 'kt' }
    }
  },
  time: {
    base: 's',
    units: {
      ms: { factor: 0.001, label: 'ms' },
      s: { factor: 1, label: 's' },
      sec: { factor: 1, label: 's' },
      secs: { factor: 1, label: 's' },
      seconds: { factor: 1, label: 's' },
      min: { factor: 60, label: 'min' },
      mins: { factor: 60, label: 'min' },
      minute: { factor: 60, label: 'min' },
      minutes: { factor: 60, label: 'min' },
      h: { factor: 3600, label: 'hr' },
      hr: { factor: 3600, label: 'hr' },
      hrs: { factor: 3600, label: 'hr' },
      hour: { factor: 3600, label: 'hr' },
      hours: { factor: 3600, label: 'hr' },
      d: { factor: 86400, label: 'days' },
      day: { factor: 86400, label: 'days' },
      days: { factor: 86400, label: 'days' },
      wk: { factor: 604800, label: 'wk' },
      week: { factor: 604800, label: 'wk' },
      weeks: { factor: 604800, label: 'wk' }
    }
  },
  data: {
    base: 'b',
    units: {
      b: { factor: 1, label: 'B' },
      byte: { factor: 1, label: 'B' },
      bytes: { factor: 1, label: 'B' },
      kb: { factor: 1024, label: 'KB' },
      mb: { factor: 1024 ** 2, label: 'MB' },
      gb: { factor: 1024 ** 3, label: 'GB' },
      tb: { factor: 1024 ** 4, label: 'TB' }
    }
  },
  area: {
    base: 'm2',
    units: {
      m2: { factor: 1, label: 'm²' },
      sqm: { factor: 1, label: 'm²' },
      ft2: { factor: 0.09290304, label: 'ft²' },
      sqft: { factor: 0.09290304, label: 'ft²' },
      acre: { factor: 4046.8564224, label: 'acres' },
      acres: { factor: 4046.8564224, label: 'acres' },
      ha: { factor: 10000, label: 'ha' }
    }
  }
};

const TEMP_ALIASES = {
  c: 'C',
  celsius: 'C',
  '°c': 'C',
  f: 'F',
  fahrenheit: 'F',
  '°f': 'F',
  k: 'K',
  kelvin: 'K'
};

export function formatMathNumber(n) {
  if (!Number.isFinite(n)) return '';
  const abs = Math.abs(n);
  if (abs === 0) return '0';
  if (abs >= 1e12 || (abs > 0 && abs < 1e-6)) {
    return n.toExponential(6).replace(/\.?0+e/, 'e');
  }
  const rounded = Math.round(n * 1e8) / 1e8;
  if (Number.isInteger(rounded)) return rounded.toLocaleString('en-US');
  const [intPart, decPart] = String(rounded).split('.');
  return `${Number(intPart).toLocaleString('en-US')}.${decPart}`;
}

function tryUnitConversion(raw) {
  const m = raw.match(/^\s*(-?\d+(?:\.\d+)?)\s*([a-zA-Z°/0-9]+)\s+(?:to|in|->|=>)\s+([a-zA-Z°/0-9]+)\s*$/i);
  if (!m) return null;

  const val = Number(m[1]);
  if (!Number.isFinite(val)) return null;
  const fromKey = m[2].toLowerCase();
  const toKey = m[3].toLowerCase();

  const tFrom = TEMP_ALIASES[fromKey];
  const tTo = TEMP_ALIASES[toKey];
  if (tFrom && tTo) {
    let c = val;
    if (tFrom === 'F') c = (val - 32) * (5 / 9);
    else if (tFrom === 'K') c = val - 273.15;

    let out = c;
    if (tTo === 'F') out = c * (9 / 5) + 32;
    else if (tTo === 'K') out = c + 273.15;

    const unitSuffix = (u) => (u === 'K' ? 'K' : `°${u}`);
    const formatted = `${formatMathNumber(out)} ${unitSuffix(tTo)}`;
    return {
      kind: 'conversion',
      expression: `${formatMathNumber(val)} ${unitSuffix(tFrom)} → ${unitSuffix(tTo)}`,
      value: out,
      formatted,
      copyText: formatted
    };
  }

  for (const group of Object.values(UNIT_GROUPS)) {
    const uFrom = group.units[fromKey];
    const uTo = group.units[toKey];
    if (uFrom && uTo) {
      const out = (val * uFrom.factor) / uTo.factor;
      const formatted = `${formatMathNumber(out)} ${uTo.label}`;
      return {
        kind: 'conversion',
        expression: `${formatMathNumber(val)} ${uFrom.label} → ${uTo.label}`,
        value: out,
        formatted,
        copyText: formatted
      };
    }
  }
  return null;
}

function tryPercentOf(raw) {
  const m = raw.match(/^\s*(-?\d+(?:\.\d+)?)\s*%\s+of\s+(-?\d+(?:\.\d+)?)\s*$/i);
  if (!m) return null;
  const pct = Number(m[1]);
  const base = Number(m[2]);
  if (!Number.isFinite(pct) || !Number.isFinite(base)) return null;
  const out = (pct / 100) * base;
  const formatted = formatMathNumber(out);
  return {
    kind: 'math',
    expression: `${pct}% of ${base}`,
    value: out,
    formatted,
    copyText: String(Math.round(out * 1e8) / 1e8)
  };
}

function tokenizeMath(input) {
  const tokens = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      let dots = 0;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        if (input[i] === '.') dots++;
        if (dots > 1) return null;
        num += input[i++];
      }
      const n = Number(num);
      if (!Number.isFinite(n)) return null;
      tokens.push({ type: 'num', value: n });
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let id = '';
      while (i < input.length && /[a-zA-Z0-9]/.test(input[i])) id += input[i++];
      tokens.push({ type: 'id', value: id.toLowerCase() });
      continue;
    }
    if ('+-*/^()%'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    return null;
  }
  return tokens;
}

const MATH_FUNCS = {
  sqrt: (x) => Math.sqrt(x),
  abs: (x) => Math.abs(x),
  sin: (x) => Math.sin(x),
  cos: (x) => Math.cos(x),
  tan: (x) => Math.tan(x),
  log: (x) => Math.log10(x),
  ln: (x) => Math.log(x),
  round: (x) => Math.round(x),
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x)
};

const MATH_CONSTS = {
  pi: Math.PI,
  e: Math.E
};

function parseAndEvalMath(raw) {
  const cleaned = raw.replace(/×/g, '*').replace(/÷/g, '/').replace(/,/g, '').trim();
  if (!cleaned) return null;
  // Require at least one operator or function so plain numbers like "2048" don't hijack app/game search
  if (!/[+\-*/^()%]|^(sqrt|abs|sin|cos|tan|log|ln|round|floor|ceil)\(/i.test(cleaned)) {
    return null;
  }
  const tokens = tokenizeMath(cleaned);
  if (!tokens || tokens.length === 0) return null;

  let pos = 0;
  const peek = () => tokens[pos] || null;
  const next = () => tokens[pos++] || null;

  function parseExpr() {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = next().value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parsePower();
    while (peek()?.type === 'op' && (peek().value === '*' || peek().value === '/' || peek().value === '%')) {
      const op = next().value;
      const right = parsePower();
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('div0');
        left /= right;
      } else {
        left %= right;
      }
    }
    return left;
  }

  function parsePower() {
    let base = parseUnary();
    if (peek()?.type === 'op' && peek().value === '^') {
      next();
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary() {
    if (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = next().value;
      const val = parseUnary();
      return op === '-' ? -val : val;
    }
    return parsePrimary();
  }

  function parsePrimary() {
    const t = peek();
    if (!t) throw new Error('eof');
    if (t.type === 'num') {
      next();
      return t.value;
    }
    if (t.type === 'id') {
      next();
      if (Object.prototype.hasOwnProperty.call(MATH_CONSTS, t.value)) {
        return MATH_CONSTS[t.value];
      }
      if (Object.prototype.hasOwnProperty.call(MATH_FUNCS, t.value)) {
        if (peek()?.type !== 'op' || peek().value !== '(') throw new Error('fn-paren');
        next();
        const arg = parseExpr();
        if (peek()?.type !== 'op' || peek().value !== ')') throw new Error('close-paren');
        next();
        return MATH_FUNCS[t.value](arg);
      }
      throw new Error('unknown-id');
    }
    if (t.type === 'op' && t.value === '(') {
      next();
      const val = parseExpr();
      if (peek()?.type !== 'op' || peek().value !== ')') throw new Error('close-paren');
      next();
      return val;
    }
    throw new Error('unexpected');
  }

  try {
    const val = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(val)) return null;
    const formatted = formatMathNumber(val);
    return {
      kind: 'math',
      expression: cleaned,
      value: val,
      formatted,
      copyText: String(Math.round(val * 1e8) / 1e8)
    };
  } catch {
    return null;
  }
}

/**
 * Evaluate a Spotlight query for live math or unit conversion.
 * Returns `{ kind, expression, value, formatted, copyText }` or `null`.
 */
export function evaluateSpotlightQuery(query) {
  if (typeof query !== 'string') return null;
  const trimmed = query.trim();
  if (!trimmed || trimmed.length > 96) return null;
  return tryUnitConversion(trimmed) || tryPercentOf(trimmed) || parseAndEvalMath(trimmed);
}
