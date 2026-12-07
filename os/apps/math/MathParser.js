/**
 * ============================================================================
 *  2AM DEV JOURNAL — MathParser.js (Forgiving Lexer, AST & Exact Formatter)
 *  What this does: Turns messy student-typed math like `2x^2 - 3sin x + |x-1|`
 *  into a clean Abstract Syntax Tree (AST), exact rational/radical/complex
 *  values, pretty Unicode math previews, and crisp LaTeX strings.
 *
 *  PLAIN-ENGLISH DESIGN NOTES:
 *  - Implicit multiplication is a MUST for students (`2x`, `3(x+1)`, `(x+1)(x-2)`,
 *    `2sin(x)`, `sin 2x`, `3pi`, `4i`). We insert invisible `*` tokens during a
 *    clean post-lex pass so the recursive-descent parser stays rock-solid.
 *  - Never uses `eval()` or `new Function()`. Every evaluation walks the AST.
 * ============================================================================
 */

export const KNOWN_FUNCTIONS = new Set([
  'sin', 'cos', 'tan', 'csc', 'sec', 'cot',
  'asin', 'acos', 'atan', 'arcsin', 'arccos', 'arctan',
  'sinh', 'cosh', 'tanh',
  'ln', 'log', 'log10', 'log2', 'exp',
  'sqrt', 'cbrt', 'abs', 'floor', 'ceil', 'round', 'fact'
]);

const FN_ALIASES = {
  arcsin: 'asin',
  arccos: 'acos',
  arctan: 'atan'
};

const CONSTANTS = {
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

export function normalizeInputString(raw) {
  const hints = [];
  let s = String(raw || '').trim();
  if (!s) return { normalized: '', hints };

  // Convert friendly Unicode math symbols to ASCII parser tokens
  s = s
    .replace(/\u2212|\u2013|\u2014/g, '-')
    .replace(/\u00D7|\u00B7|\u22C5/g, '*')
    .replace(/\u00F7/g, '/')
    .replace(/\u03C0/g, 'pi')
    .replace(/\u03B8/g, 'theta')
    .replace(/\u221E/g, 'inf')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/\u221A\s*\(/g, 'sqrt(')
    .replace(/\u221A\s*([a-zA-Z0-9.]+)/g, 'sqrt($1)')
    .replace(/\u00B2/g, '^2')
    .replace(/\u00B3/g, '^3')
    .replace(/\u2074/g, '^4')
    .replace(/\u00B0/g, '')
    .replace(/\*\*/g, '^');

  // Auto-balance unmatched parentheses with a helpful student hint
  let depth = 0;
  for (const ch of s) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
  }
  if (depth > 0) {
    s += ')'.repeat(depth);
    hints.push(`Auto-closed ${depth} missing parenthesis${depth > 1 ? 'es' : ''}.`);
  }

  return { normalized: s, hints };
}

export function tokenize(raw) {
  const { normalized, hints } = normalizeInputString(raw);
  const rawTokens = [];
  let i = 0;
  const n = normalized.length;

  while (i < n) {
    const ch = normalized[i];
    if (/\s/.test(ch)) { i++; continue; }

    // Number (including scientific notation like 1.5e-3)
    if (/\d/.test(ch) || (ch === '.' && i + 1 < n && /\d/.test(normalized[i + 1]))) {
      let start = i;
      while (i < n && /[\d.]/.test(normalized[i])) i++;
      if (i < n && (normalized[i] === 'e' || normalized[i] === 'E') &&
          (i + 1 < n && (/\d/.test(normalized[i + 1]) || ((normalized[i + 1] === '+' || normalized[i + 1] === '-') && /\d/.test(normalized[i + 2] || ''))))) {
        i++;
        if (normalized[i] === '+' || normalized[i] === '-') i++;
        while (i < n && /\d/.test(normalized[i])) i++;
      }
      const val = Number(normalized.slice(start, i));
      if (!Number.isFinite(val)) throw new Error(`Invalid number "${normalized.slice(start, i)}".`);
      rawTokens.push({ type: 'num', value: val, raw: normalized.slice(start, i) });
      continue;
    }

    // Identifiers (functions, constants, variables)
    if (/[a-zA-Z_]/.test(ch)) {
      let start = i;
      while (i < n && /[a-zA-Z0-9_]/.test(normalized[i])) i++;
      const word = normalized.slice(start, i);
      const lower = word.toLowerCase();

      if (KNOWN_FUNCTIONS.has(lower)) {
        rawTokens.push({ type: 'fn', name: FN_ALIASES[lower] || lower });
      } else if (lower === 'pi' || lower === 'inf' || lower === 'infinity' || lower === 'theta' || lower === 'ans') {
        rawTokens.push({ type: 'ident', name: lower === 'infinity' ? 'inf' : lower });
      } else if (word.length > 1) {
        // Split implicit variable/function products like "xy", "2sinx", "sinx", "cosx"
        const splitTokens = splitCompoundIdent(word);
        rawTokens.push(...splitTokens);
      } else {
        rawTokens.push({ type: 'ident', name: word });
      }
      continue;
    }

    if ('+-*/^,()|!'.includes(ch)) {
      rawTokens.push({ type: 'punct', value: ch });
      i++;
      continue;
    }

    throw new Error(`Unexpected symbol "${ch}". Try standard math like 2x^2 + 3x - 5.`);
  }

  // Convert pipe pairs `|expr|` into `abs(expr)`
  const pipeFixed = resolveAbsPipes(rawTokens);

  // Insert implicit multiplication tokens (`2x` -> `2*x`, `sin x` -> `sin(x)`)
  const tokens = insertImplicitOps(pipeFixed);

  return { tokens, hints };
}

function splitCompoundIdent(word) {
  const lower = word.toLowerCase();
  // Match known function prefix like "sinx" -> fn(sin), ident(x)
  const fnPrefixes = ['arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'sqrt', 'cbrt', 'asin', 'acos', 'atan', 'log10', 'log2', 'sin', 'cos', 'tan', 'csc', 'sec', 'cot', 'log', 'exp', 'abs', 'ln'];
  for (const fn of fnPrefixes) {
    if (lower.startsWith(fn) && lower.length > fn.length) {
      const rest = word.slice(fn.length);
      return [
        { type: 'fn', name: FN_ALIASES[fn] || fn },
        ...splitCompoundIdent(rest)
      ];
    }
  }
  if (lower === 'pi' || lower === 'theta' || lower === 'ans' || lower === 'inf') {
    return [{ type: 'ident', name: lower }];
  }
  if (lower.startsWith('pi') && word.length > 2) {
    return [{ type: 'ident', name: 'pi' }, ...splitCompoundIdent(word.slice(2))];
  }
  if (word.length === 1) {
    return [{ type: 'ident', name: word }];
  }
  // Treat multi-letter unknowns like "xy" as x * y
  return word.split('').map((c) => ({ type: 'ident', name: c }));
}

function resolveAbsPipes(tokens) {
  const out = [];
  let inAbs = false;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === 'punct' && t.value === '|') {
      const prev = out[out.length - 1];
      const opensAbs = !inAbs || !prev || (prev.type === 'punct' && '+-*/^(,'.includes(prev.value)) || prev.type === 'fn';
      if (opensAbs) {
        out.push({ type: 'fn', name: 'abs' });
        out.push({ type: 'punct', value: '(' });
        inAbs = true;
      } else {
        out.push({ type: 'punct', value: ')' });
        inAbs = false;
      }
    } else {
      out.push(t);
    }
  }
  if (inAbs) out.push({ type: 'punct', value: ')' });
  return out;
}

function isValueEnd(t) {
  if (!t) return false;
  return t.type === 'num' || t.type === 'ident' || (t.type === 'punct' && (t.value === ')' || t.value === '!'));
}

function isValueStart(t) {
  if (!t) return false;
  return t.type === 'num' || t.type === 'ident' || t.type === 'fn' || (t.type === 'punct' && t.value === '(');
}

function insertImplicitOps(tokens) {
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const prev = out[out.length - 1];
    const curr = tokens[i];

    // Special case: `sin^2(x)` -> `(sin(x))^2` handled in parser, keep `^` right after fn!
    if (isValueEnd(prev) && isValueStart(curr)) {
      out.push({ type: 'punct', value: '*' });
    }
    out.push(curr);
  }
  return out;
}

// ── Recursive-Descent AST Parser ──────────────────────────────────────────

export function parseExpression(raw) {
  const { tokens, hints } = tokenize(raw);
  if (!tokens.length) throw new Error('Type an expression or equation to get started.');
  let pos = 0;

  const peek = () => tokens[pos] || null;
  const consume = () => tokens[pos++];

  function parseAddSub() {
    let left = parseMulDiv();
    while (peek()?.type === 'punct' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseMulDiv();
      left = { type: 'op', op, left, right };
    }
    return left;
  }

  function parseMulDiv() {
    let left = parseUnary();
    while (peek()?.type === 'punct' && (peek().value === '*' || peek().value === '/')) {
      const op = consume().value;
      const right = parseUnary();
      left = { type: 'op', op, left, right };
    }
    return left;
  }

  function parseUnary() {
    if (peek()?.type === 'punct' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const arg = parseUnary();
      return op === '-' ? { type: 'unary', op: '-', arg } : arg;
    }
    return parsePower();
  }

  function parsePower() {
    let base = parsePostfix();
    if (peek()?.type === 'punct' && peek().value === '^') {
      consume();
      const exp = parseUnary(); // Right-associative: 2^3^2 = 2^(3^2)
      return { type: 'op', op: '^', left: base, right: exp };
    }
    return base;
  }

  function parsePostfix() {
    let node = parsePrimary();
    while (peek()?.type === 'punct' && peek().value === '!') {
      consume();
      node = { type: 'fn', name: 'fact', args: [node] };
    }
    return node;
  }

  function parsePrimary() {
    const t = peek();
    if (!t) throw new Error('Expression ended unexpectedly. Check for a trailing operator.');

    if (t.type === 'num') {
      consume();
      return { type: 'num', value: t.value };
    }

    if (t.type === 'ident') {
      consume();
      return { type: 'sym', name: t.name };
    }

    if (t.type === 'fn') {
      consume();
      const fnName = t.name;

      // Support sin^2(x) shorthand -> (sin(x))^2
      let fnPower = null;
      if (peek()?.type === 'punct' && peek().value === '^') {
        consume();
        fnPower = parseUnary();
      }

      let args = [];
      if (peek()?.type === 'punct' && peek().value === '(') {
        consume(); // '('
        if (!(peek()?.type === 'punct' && peek().value === ')')) {
          args.push(parseAddSub());
          while (peek()?.type === 'punct' && peek().value === ',') {
            consume();
            args.push(parseAddSub());
          }
        }
        if (peek()?.type === 'punct' && peek().value === ')') {
          consume();
        } else {
          throw new Error(`Missing closing ")" after ${fnName}(...).`);
        }
      } else {
        // Forgiving `sin x` or `sin 2x` without parentheses
        const arg = parseSimpleFnArg();
        args.push(arg);
      }

      let node = { type: 'fn', name: fnName, args };
      if (fnPower) {
        node = { type: 'op', op: '^', left: node, right: fnPower };
      }
      return node;
    }

    if (t.type === 'punct' && t.value === '(') {
      consume();
      const expr = parseAddSub();
      if (peek()?.type === 'punct' && peek().value === ')') {
        consume();
      } else {
        throw new Error('Missing closing parenthesis ")".');
      }
      return expr;
    }

    throw new Error(`Unexpected token "${t.value || t.name || ''}".`);
  }

  // Handles `sin 2x` -> `sin(2*x)` and `sin x^2` -> `sin(x^2)` cleanly
  function parseSimpleFnArg() {
    let left = parseUnary();
    while (peek()?.type === 'punct' && peek().value === '*') {
      consume();
      const right = parseUnary();
      left = { type: 'op', op: '*', left, right };
    }
    return left;
  }

  const ast = parseAddSub();
  if (pos < tokens.length) {
    throw new Error(`Unexpected extra input near "${tokens[pos].value || tokens[pos].name || ''}".`);
  }
  return { ast, hints };
}

// ── AST Variable Extraction ───────────────────────────────────────────────

export function getVariables(node, out = new Set()) {
  if (!node) return out;
  if (node.type === 'sym') {
    if (!['pi', 'e', 'phi', 'i', 'inf', 'ans'].includes(node.name)) {
      out.add(node.name);
    }
  } else if (node.type === 'unary') {
    getVariables(node.arg, out);
  } else if (node.type === 'op') {
    getVariables(node.left, out);
    getVariables(node.right, out);
  } else if (node.type === 'fn') {
    for (const a of node.args) getVariables(a, out);
  }
  return out;
}

export function hasImaginary(node) {
  if (!node) return false;
  if (node.type === 'sym') return node.name === 'i';
  if (node.type === 'unary') return hasImaginary(node.arg);
  if (node.type === 'op') return hasImaginary(node.left) || hasImaginary(node.right);
  if (node.type === 'fn') return node.args.some(hasImaginary);
  return false;
}

// ── AST Pretty Math & LaTeX Formatters ────────────────────────────────────

const PRECEDENCE = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 3 };
const SUPERSCRIPTS = { '0': '\u2070', '1': '\u00B9', '2': '\u00B2', '3': '\u00B3', '4': '\u2074', '5': '\u2075', '6': '\u2076', '7': '\u2077', '8': '\u2078', '9': '\u2079', '-': '\u207B' };

function toSuperscript(str) {
  if (/^-?\d+$/.test(str)) {
    return str.split('').map((c) => SUPERSCRIPTS[c] || c).join('');
  }
  return null;
}

export function astToPretty(node, parentPrec = 0) {
  if (!node) return '';
  if (node.type === 'num') return formatDecimal(node.value, 6);
  if (node.type === 'sym') {
    if (node.name === 'pi') return '\u03C0';
    if (node.name === 'theta') return '\u03B8';
    if (node.name === 'inf') return '\u221E';
    return node.name;
  }
  if (node.type === 'unary') {
    const inner = astToPretty(node.arg, 2.5);
    const wrap = node.arg.type === 'op' && PRECEDENCE[node.arg.op] < 2;
    return `-${wrap ? `(${inner})` : inner}`;
  }
  if (node.type === 'fn') {
    const argsStr = node.args.map((a) => astToPretty(a, 0)).join(', ');
    if (node.name === 'sqrt') return `\u221A(${argsStr})`;
    if (node.name === 'abs') return `|${argsStr}|`;
    if (node.name === 'fact') {
      const a = node.args[0];
      const needP = a.type === 'op' || a.type === 'unary';
      return `${needP ? `(${argsStr})` : argsStr}!`;
    }
    return `${node.name}(${argsStr})`;
  }
  if (node.type === 'op') {
    const prec = PRECEDENCE[node.op] || 1;
    let res = '';
    if (node.op === '^') {
      const lNeed = node.left.type === 'op' || node.left.type === 'unary';
      const lStr = lNeed ? `(${astToPretty(node.left, 0)})` : astToPretty(node.left, prec);
      const rStr = astToPretty(node.right, 0);
      const sup = toSuperscript(rStr);
      res = sup ? `${lStr}${sup}` : `${lStr}^${node.right.type === 'op' ? `(${rStr})` : rStr}`;
    } else if (node.op === '*') {
      const l = astToPretty(node.left, prec);
      const r = astToPretty(node.right, prec);
      const implicitOk =
        (node.left.type === 'num' && (node.right.type === 'sym' || node.right.type === 'fn' || (node.right.type === 'op' && node.right.op === '^' && node.right.left.type === 'sym'))) ||
        (node.left.type === 'sym' && node.right.type === 'fn');
      res = implicitOk ? `${l}${r}` : `${l} \u00B7 ${r}`;
    } else if (node.op === '/') {
      const l = astToPretty(node.left, prec);
      const rNeed = node.right.type === 'op' && PRECEDENCE[node.right.op] <= prec;
      const r = rNeed ? `(${astToPretty(node.right, 0)})` : astToPretty(node.right, prec);
      res = `${l}/${r}`;
    } else {
      const l = astToPretty(node.left, prec);
      const r = astToPretty(node.right, prec + (node.op === '-' ? 0.5 : 0));
      res = `${l} ${node.op === '-' ? '\u2212' : '+'} ${r}`;
    }
    return prec < parentPrec ? `(${res})` : res;
  }
  return '';
}

export function astToLatex(node, parentPrec = 0) {
  if (!node) return '';
  if (node.type === 'num') return formatDecimal(node.value, 6);
  if (node.type === 'sym') {
    if (node.name === 'pi') return '\\pi';
    if (node.name === 'theta') return '\\theta';
    if (node.name === 'inf') return '\\infty';
    return node.name;
  }
  if (node.type === 'unary') {
    const inner = astToLatex(node.arg, 2.5);
    return `-${inner}`;
  }
  if (node.type === 'fn') {
    const argsLatex = node.args.map((a) => astToLatex(a, 0)).join(', ');
    if (node.name === 'sqrt') return `\\sqrt{${argsLatex}}`;
    if (node.name === 'cbrt') return `\\sqrt[3]{${argsLatex}}`;
    if (node.name === 'abs') return `\\left|${argsLatex}\\right|`;
    if (node.name === 'fact') return `${argsLatex}!`;
    if (node.name === 'exp') return `e^{${argsLatex}}`;
    const texFn = ['sin', 'cos', 'tan', 'csc', 'sec', 'cot', 'ln', 'log', 'sinh', 'cosh', 'tanh'].includes(node.name)
      ? `\\${node.name}`
      : node.name === 'asin' ? '\\arcsin'
      : node.name === 'acos' ? '\\arccos'
      : node.name === 'atan' ? '\\arctan'
      : `\\operatorname{${node.name}}`;
    return `${texFn}\\left(${argsLatex}\\right)`;
  }
  if (node.type === 'op') {
    const prec = PRECEDENCE[node.op] || 1;
    let res = '';
    if (node.op === '/') {
      res = `\\frac{${astToLatex(node.left, 0)}}{${astToLatex(node.right, 0)}}`;
    } else if (node.op === '^') {
      const lNeed = node.left.type === 'op' || node.left.type === 'unary';
      const lStr = lNeed ? `\\left(${astToLatex(node.left, 0)}\\right)` : astToLatex(node.left, prec);
      res = `${lStr}^{${astToLatex(node.right, 0)}}`;
    } else if (node.op === '*') {
      const l = astToLatex(node.left, prec);
      const r = astToLatex(node.right, prec);
      const implicitOk = node.left.type === 'num' && (node.right.type === 'sym' || node.right.type === 'fn' || (node.right.type === 'op' && node.right.op === '^' && node.right.left.type === 'sym'));
      res = implicitOk ? `${l}${r}` : `${l} \\cdot ${r}`;
    } else {
      const l = astToLatex(node.left, prec);
      const r = astToLatex(node.right, prec + (node.op === '-' ? 0.5 : 0));
      res = `${l} ${node.op} ${r}`;
    }
    return prec < parentPrec ? `\\left(${res}\\right)` : res;
  }
  return '';
}

// ── Real & Complex AST Evaluators ─────────────────────────────────────────

function factorialNum(n) {
  if (!Number.isFinite(n) || n < 0 || Math.abs(n - Math.round(n)) > 1e-9 || n > 170) return NaN;
  let r = 1;
  for (let k = 2; k <= Math.round(n); k++) r *= k;
  return r;
}

export function evalReal(node, scope = {}, angleMode = 'rad') {
  if (!node) return NaN;
  const toRad = (v) => (angleMode === 'deg' ? (v * Math.PI) / 180 : v);
  const fromRad = (v) => (angleMode === 'deg' ? (v * 180) / Math.PI : v);

  switch (node.type) {
    case 'num': return node.value;
    case 'sym': {
      if (node.name in scope) return Number(scope[node.name]);
      if (node.name in CONSTANTS) return CONSTANTS[node.name];
      if (node.name === 'inf') return Infinity;
      return NaN;
    }
    case 'unary': return -evalReal(node.arg, scope, angleMode);
    case 'op': {
      const l = evalReal(node.left, scope, angleMode);
      const r = evalReal(node.right, scope, angleMode);
      switch (node.op) {
        case '+': return l + r;
        case '-': return l - r;
        case '*': return l * r;
        case '/': return r === 0 ? NaN : l / r;
        case '^': {
          // Handle odd roots of negative numbers like (-8)^(1/3) = -2
          if (l < 0 && !Number.isInteger(r)) {
            const rat = toRational(r, 99, 1e-8);
            if (rat && rat.den % 2 === 1) {
              const mag = Math.pow(Math.abs(l), r);
              return (Math.abs(rat.num) % 2 === 1 ? -1 : 1) * mag;
            }
          }
          return Math.pow(l, r);
        }
        default: return NaN;
      }
    }
    case 'fn': {
      const a = evalReal(node.args[0], scope, angleMode);
      switch (node.name) {
        case 'sin': return Math.sin(toRad(a));
        case 'cos': return Math.cos(toRad(a));
        case 'tan': {
          const rad = toRad(a);
          if (Math.abs(Math.cos(rad)) < 1e-12) return NaN;
          return Math.tan(rad);
        }
        case 'csc': {
          const s = Math.sin(toRad(a));
          return Math.abs(s) < 1e-12 ? NaN : 1 / s;
        }
        case 'sec': {
          const c = Math.cos(toRad(a));
          return Math.abs(c) < 1e-12 ? NaN : 1 / c;
        }
        case 'cot': {
          const rad = toRad(a);
          const s = Math.sin(rad);
          return Math.abs(s) < 1e-12 ? NaN : Math.cos(rad) / s;
        }
        case 'asin': return fromRad(Math.asin(a));
        case 'acos': return fromRad(Math.acos(a));
        case 'atan': return fromRad(Math.atan(a));
        case 'sinh': return Math.sinh(a);
        case 'cosh': return Math.cosh(a);
        case 'tanh': return Math.tanh(a);
        case 'ln': return Math.log(a);
        case 'log':
        case 'log10': return Math.log10(a);
        case 'log2': return Math.log2(a);
        case 'exp': return Math.exp(a);
        case 'sqrt': return Math.sqrt(a);
        case 'cbrt': return Math.cbrt(a);
        case 'abs': return Math.abs(a);
        case 'floor': return Math.floor(a);
        case 'ceil': return Math.ceil(a);
        case 'round': return Math.round(a);
        case 'fact': return factorialNum(a);
        default: return NaN;
      }
    }
    default: return NaN;
  }
}

// Complex arithmetic evaluator: returns { re, im }
const cAdd = (a, b) => ({ re: a.re + b.re, im: a.im + b.im });
const cSub = (a, b) => ({ re: a.re - b.re, im: a.im - b.im });
const cMul = (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const cDiv = (a, b) => {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) throw new Error('Division by zero — even complex numbers draw the line there.');
  return { re: (a.re * b.re + a.im * b.im) / denom, im: (a.im * b.re - a.re * b.im) / denom };
};
const cExp = (z) => {
  const er = Math.exp(z.re);
  return { re: er * Math.cos(z.im), im: er * Math.sin(z.im) };
};
const cLn = (z) => ({ re: Math.log(Math.hypot(z.re, z.im)), im: Math.atan2(z.im, z.re) });
const cPow = (a, b) => {
  if (a.re === 0 && a.im === 0) {
    if (b.re === 0 && b.im === 0) return { re: 1, im: 0 };
    return { re: 0, im: 0 };
  }
  if (b.im === 0 && Number.isInteger(b.re) && Math.abs(b.re) <= 20) {
    let res = { re: 1, im: 0 };
    let base = a;
    let exp = Math.abs(b.re);
    while (exp > 0) {
      if (exp & 1) res = cMul(res, base);
      base = cMul(base, base);
      exp >>= 1;
    }
    return b.re < 0 ? cDiv({ re: 1, im: 0 }, res) : res;
  }
  return cExp(cMul(b, cLn(a)));
};

export function evalComplex(node, scope = {}, angleMode = 'rad') {
  if (!node) return { re: NaN, im: NaN };
  switch (node.type) {
    case 'num': return { re: node.value, im: 0 };
    case 'sym': {
      if (node.name === 'i') return { re: 0, im: 1 };
      if (node.name in scope) {
        const v = scope[node.name];
        return typeof v === 'object' ? v : { re: Number(v), im: 0 };
      }
      if (node.name in CONSTANTS) return { re: CONSTANTS[node.name], im: 0 };
      if (node.name === 'inf') return { re: Infinity, im: 0 };
      throw new Error(`Unknown symbol "${node.name}".`);
    }
    case 'unary': {
      const a = evalComplex(node.arg, scope, angleMode);
      return { re: -a.re, im: -a.im };
    }
    case 'op': {
      const l = evalComplex(node.left, scope, angleMode);
      const r = evalComplex(node.right, scope, angleMode);
      switch (node.op) {
        case '+': return cAdd(l, r);
        case '-': return cSub(l, r);
        case '*': return cMul(l, r);
        case '/': return cDiv(l, r);
        case '^': return cPow(l, r);
        default: return { re: NaN, im: NaN };
      }
    }
    case 'fn': {
      const z = evalComplex(node.args[0], scope, angleMode);
      if (Math.abs(z.im) < 1e-12) {
        // Check sqrt of negative -> imaginary!
        if (node.name === 'sqrt' && z.re < 0) {
          return { re: 0, im: Math.sqrt(-z.re) };
        }
        const realRes = evalReal({ type: 'fn', name: node.name, args: [{ type: 'num', value: z.re }] }, {}, angleMode);
        return { re: realRes, im: 0 };
      }
      if (node.name === 'sqrt') return cPow(z, { re: 0.5, im: 0 });
      if (node.name === 'abs') return { re: Math.hypot(z.re, z.im), im: 0 };
      if (node.name === 'exp') return cExp(z);
      if (node.name === 'ln') return cLn(z);
      if (node.name === 'sin') {
        return { re: Math.sin(z.re) * Math.cosh(z.im), im: Math.cos(z.re) * Math.sinh(z.im) };
      }
      if (node.name === 'cos') {
        return { re: Math.cos(z.re) * Math.cosh(z.im), im: -Math.sin(z.re) * Math.sinh(z.im) };
      }
      throw new Error(`Complex ${node.name}() is not supported directly.`);
    }
    default:
      return { re: NaN, im: NaN };
  }
}

export function substituteAst(node, varName, replacement) {
  if (!node) return node;
  if (node.type === 'sym' && node.name === varName) return replacement;
  if (node.type === 'unary') return { type: 'unary', op: node.op, arg: substituteAst(node.arg, varName, replacement) };
  if (node.type === 'op') {
    return {
      type: 'op',
      op: node.op,
      left: substituteAst(node.left, varName, replacement),
      right: substituteAst(node.right, varName, replacement)
    };
  }
  if (node.type === 'fn') {
    return { type: 'fn', name: node.name, args: node.args.map((a) => substituteAst(a, varName, replacement)) };
  }
  return node;
}
