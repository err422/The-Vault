#!/usr/bin/env node
/**
 * VaultOS Lint & Architecture Guard
 * Validates JSON rules, JS syntax across os/, relative import resolution,
 * AST undefined-identifier scope checking, and zero embedded CSS-in-JS.
 */

const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const errors = [];

const GLOBALS = new Set([
  'window', 'document', 'navigator', 'location', 'history', 'localStorage', 'sessionStorage', 'console',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame',
  'fetch', 'URL', 'URLSearchParams', 'Blob', 'File', 'FileReader', 'FormData', 'Headers', 'Request', 'Response',
  'AbortController', 'AbortSignal', 'Event', 'CustomEvent', 'EventTarget', 'MessageEvent', 'KeyboardEvent',
  'MouseEvent', 'PointerEvent', 'TouchEvent', 'HTMLElement', 'Element', 'Node', 'SVGElement', 'DocumentFragment',
  'DOMParser', 'XMLSerializer', 'MutationObserver', 'ResizeObserver', 'IntersectionObserver',
  'Image', 'Audio', 'Video', 'AudioContext', 'webkitAudioContext', 'OfflineAudioContext', 'MediaStream',
  'HTMLCanvasElement', 'HTMLAudioElement', 'HTMLVideoElement', 'CanvasRenderingContext2D',
  'WebGLRenderingContext', 'WebGL2RenderingContext', 'ImageData', 'Path2D', 'OffscreenCanvas', 'createImageBitmap',
  'performance', 'crypto', 'indexedDB', 'IDBKeyRange', 'caches', 'Notification', 'ClipboardItem',
  'Worker', 'SharedWorker', 'BroadcastChannel', 'WebSocket', 'EventSource', 'XMLHttpRequest',
  'TextEncoder', 'TextDecoder',
  'Promise', 'Proxy', 'Reflect', 'Symbol', 'Map', 'Set', 'WeakMap', 'WeakSet',
  'Array', 'Object', 'String', 'Number', 'Boolean', 'BigInt', 'Function', 'RegExp', 'Date', 'Math', 'JSON', 'Intl',
  'Error', 'TypeError', 'ReferenceError', 'SyntaxError', 'RangeError', 'URIError', 'EvalError', 'DOMException',
  'Float32Array', 'Float64Array', 'Int8Array', 'Int16Array', 'Int32Array', 'Uint8Array', 'Uint16Array', 'Uint32Array',
  'Uint8ClampedArray', 'ArrayBuffer', 'DataView', 'SharedArrayBuffer',
  'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'encodeURI', 'decodeURI', 'encodeURIComponent', 'decodeURIComponent',
  'escape', 'unescape', 'atob', 'btoa', 'structuredClone', 'queueMicrotask',
  'undefined', 'NaN', 'Infinity', 'globalThis', 'self', 'arguments', 'eval', 'alert', 'confirm', 'prompt',
  'getComputedStyle', 'matchMedia', 'scrollTo', 'scrollBy', 'open', 'close', 'print', 'focus', 'blur', 'postMessage',
  'devicePixelRatio', 'innerWidth', 'innerHeight', 'outerWidth', 'outerHeight', 'screen', 'visualViewport',
  'CSS', 'FontFace', 'SpeechSynthesisUtterance', 'speechSynthesis',
  'firebase', 'VaultAds', 'AuthCore', 'AuthUI', 'VisitTracker', 'FIREBASE_CONFIG', 'SC', 'YT', 'THREE',
  'module', 'exports', 'require', 'process', 'global', '__dirname', '__filename'
]);

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function collectPatternBindings(pat, set) {
  if (!pat) return;
  switch (pat.type) {
    case 'Identifier': set.add(pat.name); break;
    case 'AssignmentPattern': collectPatternBindings(pat.left, set); break;
    case 'RestElement': collectPatternBindings(pat.argument, set); break;
    case 'ArrayPattern': pat.elements.forEach((e) => collectPatternBindings(e, set)); break;
    case 'ObjectPattern': pat.properties.forEach((p) => {
      if (p.type === 'RestElement') collectPatternBindings(p.argument, set);
      else collectPatternBindings(p.value, set);
    }); break;
  }
}

function findUndefinedIds(ast, code) {
  const undefs = new Map();

  function hoistVars(node, scope) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression') return;
    if (node.type === 'VariableDeclaration' && node.kind === 'var') {
      node.declarations.forEach((d) => collectPatternBindings(d.id, scope));
    }
    for (const k of Object.keys(node)) {
      if (k === 'type' || k === 'start' || k === 'end') continue;
      const v = node[k];
      if (Array.isArray(v)) v.forEach((c) => hoistVars(c, scope));
      else if (v && typeof v === 'object' && v.type) hoistVars(v, scope);
    }
  }

  function predeclareBlock(stmts, scope, isFunctionBody) {
    if (!Array.isArray(stmts)) return;
    for (const s of stmts) {
      if (!s) continue;
      if (s.type === 'FunctionDeclaration' && s.id) scope.add(s.id.name);
      else if (s.type === 'ClassDeclaration' && s.id) scope.add(s.id.name);
      else if (s.type === 'VariableDeclaration') s.declarations.forEach((d) => collectPatternBindings(d.id, scope));
      else if (s.type === 'ImportDeclaration') s.specifiers.forEach((sp) => { if (sp.local) scope.add(sp.local.name); });
      else if (s.type === 'ExportNamedDeclaration' && s.declaration) predeclareBlock([s.declaration], scope, isFunctionBody);
      else if (s.type === 'ExportDefaultDeclaration' && s.declaration) {
        if ((s.declaration.type === 'FunctionDeclaration' || s.declaration.type === 'ClassDeclaration') && s.declaration.id) {
          scope.add(s.declaration.id.name);
        }
      }
    }
    if (isFunctionBody) stmts.forEach((s) => hoistVars(s, scope));
  }

  function isDefined(name, stack) {
    if (GLOBALS.has(name)) return true;
    for (let i = stack.length - 1; i >= 0; i--) {
      if (stack[i].has(name)) return true;
    }
    return false;
  }

  function visit(node, stack, parent, propKey) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'Identifier') {
      if (parent) {
        if (parent.type === 'MemberExpression' && propKey === 'property' && !parent.computed) return;
        if (parent.type === 'Property' && propKey === 'key' && !parent.computed) return;
        if (parent.type === 'MethodDefinition' && propKey === 'key' && !parent.computed) return;
        if (parent.type === 'PropertyDefinition' && propKey === 'key' && !parent.computed) return;
        if (parent.type === 'ImportSpecifier' || parent.type === 'ImportDefaultSpecifier' || parent.type === 'ImportNamespaceSpecifier') return;
        if (parent.type === 'ExportSpecifier' && propKey === 'exported') return;
        if (parent.type === 'LabeledStatement' && propKey === 'label') return;
        if ((parent.type === 'BreakStatement' || parent.type === 'ContinueStatement') && propKey === 'label') return;
        if (parent.type === 'VariableDeclarator' && propKey === 'id') return;
        if ((parent.type === 'FunctionDeclaration' || parent.type === 'FunctionExpression' || parent.type === 'ClassDeclaration' || parent.type === 'ClassExpression') && propKey === 'id') return;
        if (parent.type === 'UnaryExpression' && parent.operator === 'typeof') return;
        if (parent.type === 'MetaProperty') return;
      }
      if (!isDefined(node.name, stack)) {
        const line = code.slice(0, node.start).split('\n').length;
        if (!undefs.has(node.name)) undefs.set(node.name, line);
      }
      return;
    }

    if (node.type === 'Program') {
      const s = new Set();
      predeclareBlock(node.body, s, true);
      stack.push(s);
      node.body.forEach((c) => visit(c, stack, node, 'body'));
      stack.pop();
      return;
    }

    if (node.type === 'BlockStatement') {
      const s = new Set();
      predeclareBlock(node.body, s, false);
      stack.push(s);
      node.body.forEach((c) => visit(c, stack, node, 'body'));
      stack.pop();
      return;
    }

    if (node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression') {
      const s = new Set();
      if (node.id) s.add(node.id.name);
      node.params.forEach((p) => collectPatternBindings(p, s));
      if (node.body.type === 'BlockStatement') predeclareBlock(node.body.body, s, true);
      stack.push(s);
      node.params.forEach((p) => { if (p.type === 'AssignmentPattern') visit(p.right, stack, p, 'right'); });
      if (node.body.type === 'BlockStatement') node.body.body.forEach((c) => visit(c, stack, node.body, 'body'));
      else visit(node.body, stack, node, 'body');
      stack.pop();
      return;
    }

    if (node.type === 'ClassDeclaration' || node.type === 'ClassExpression') {
      const s = new Set();
      if (node.id) s.add(node.id.name);
      stack.push(s);
      if (node.superClass) visit(node.superClass, stack, node, 'superClass');
      visit(node.body, stack, node, 'body');
      stack.pop();
      return;
    }

    if (node.type === 'ForStatement' || node.type === 'ForInStatement' || node.type === 'ForOfStatement') {
      const s = new Set();
      const decl = node.init || node.left;
      if (decl && decl.type === 'VariableDeclaration') decl.declarations.forEach((d) => collectPatternBindings(d.id, s));
      stack.push(s);
      for (const k of ['init', 'left', 'right', 'test', 'update', 'body']) {
        if (node[k]) visit(node[k], stack, node, k);
      }
      stack.pop();
      return;
    }

    if (node.type === 'CatchClause') {
      const s = new Set();
      if (node.param) collectPatternBindings(node.param, s);
      stack.push(s);
      visit(node.body, stack, node, 'body');
      stack.pop();
      return;
    }

    if (node.type === 'SwitchStatement') {
      visit(node.discriminant, stack, node, 'discriminant');
      const s = new Set();
      node.cases.forEach((c) => predeclareBlock(c.consequent, s, false));
      stack.push(s);
      node.cases.forEach((c) => {
        if (c.test) visit(c.test, stack, c, 'test');
        c.consequent.forEach((st) => visit(st, stack, c, 'consequent'));
      });
      stack.pop();
      return;
    }

    if (node.type === 'ObjectPattern' || node.type === 'ArrayPattern') {
      if (node.type === 'ObjectPattern') {
        node.properties.forEach((p) => {
          if (p.type === 'Property') {
            if (p.computed) visit(p.key, stack, p, 'key');
            if (p.value.type === 'AssignmentPattern') visit(p.value.right, stack, p.value, 'right');
            else if (p.value.type === 'ObjectPattern' || p.value.type === 'ArrayPattern') visit(p.value, stack, p, 'value');
          }
        });
      } else {
        node.elements.forEach((el) => {
          if (!el) return;
          if (el.type === 'AssignmentPattern') visit(el.right, stack, el, 'right');
          else if (el.type === 'ObjectPattern' || el.type === 'ArrayPattern') visit(el, stack, node, 'elements');
        });
      }
      return;
    }

    for (const k of Object.keys(node)) {
      if (k === 'type' || k === 'start' || k === 'end' || k === 'loc') continue;
      if (node.type === 'ImportDeclaration') continue;
      if (node.type === 'ExportNamedDeclaration' && node.source) continue;
      if (node.type === 'ExportAllDeclaration') continue;
      const v = node[k];
      if (Array.isArray(v)) v.forEach((c) => visit(c, stack, node, k));
      else if (v && typeof v === 'object' && v.type) visit(v, stack, node, k);
    }
  }

  visit(ast, [], null, null);
  return undefs;
}

async function main() {
  const { parseSync } = await import('rolldown/utils');

  // 1. Validate database.rules.json
  try {
    const raw = fs.readFileSync(path.join(ROOT, 'database.rules.json'), 'utf8');
    JSON.parse(raw);
  } catch (err) {
    errors.push(`database.rules.json invalid JSON: ${err.message}`);
  }

  // 2. Validate every JS file under os/
  const osDir = path.join(ROOT, 'os');
  const jsFiles = walk(osDir).filter((f) => f.endsWith('.js'));

  const IMPORT_RE = /(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g;
  const EMBEDDED_STYLE_RE = /createElement\s*\(\s*['"]style['"]\s*\)/;

  for (const file of jsFiles) {
    const rel = path.relative(ROOT, file);
    const src = fs.readFileSync(file, 'utf8');

    // 2a. Forbid embedded <style> creation in JS
    if (EMBEDDED_STYLE_RE.test(src)) {
      errors.push(`${rel}: forbidden document.createElement('style') — extract CSS into a co-located .css file`);
    }

    // 2b. Verify relative static & dynamic imports resolve to existing files
    let match;
    IMPORT_RE.lastIndex = 0;
    while ((match = IMPORT_RE.exec(src)) !== null) {
      const spec = match[1] || match[2];
      if (!spec) continue;
      const resolved = path.resolve(path.dirname(file), spec);
      if (!fs.existsSync(resolved)) {
        errors.push(`${rel}: unresolved relative import "${spec}"`);
      }
    }

    // 2c. AST parse & undefined identifier check
    try {
      const parsed = parseSync(file, src);
      if (parsed.errors && parsed.errors.length > 0) {
        errors.push(`${rel}: syntax error — ${parsed.errors[0].message || parsed.errors[0]}`);
      } else {
        const undefs = findUndefinedIds(parsed.program, src);
        if (undefs.size > 0) {
          const list = [...undefs.entries()].map(([name, line]) => `${name}@L${line}`).join(', ');
          errors.push(`${rel}: undefined identifier(s): ${list}`);
        }
      }
    } catch (err) {
      errors.push(`${rel}: parse error — ${err.message}`);
    }
  }

  if (errors.length > 0) {
    console.error(`VaultOS lint failed with ${errors.length} error(s):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  console.log(`VaultOS lint passed (${jsFiles.length} ES modules checked, 0 syntax errors, 0 undefined identifiers, 0 embedded styles, 0 broken imports).`);
}

main();
