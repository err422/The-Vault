import { KNOWN_FUNCTIONS, CONSTANTS, formatDecimal, toRational } from './formatting.js';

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

