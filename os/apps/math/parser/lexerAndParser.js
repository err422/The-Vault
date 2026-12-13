import { KNOWN_FUNCTIONS, FN_ALIASES, CONSTANTS } from './formatting.js';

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

