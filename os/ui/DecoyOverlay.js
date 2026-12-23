/**
 * ============================================================================
 *  DecoyOverlay.js — Boss Key Decoy Screen + Instant Panic Mute & Freeze
 * ============================================================================
 *  Two interactive, realistic academic disguises:
 *    1. Editable Google Docs Essay Screen (persisted draft, real toolbar)
 *    2. Interactive Desmos-style Graphing Calculator (live canvas plotter,
 *       pan/zoom, multiple expressions, safe zero-eval math parser)
 *
 *  Activation instantly mutes Vault Music & page audio and non-destructively
 *  suspends open windows/iframes without losing state. Pressing the same Boss
 *  Key hotkey (default Ctrl+Shift+D) or clicking the subtle top-right corner
 *  return hotspot restores VaultOS immediately.
 * ============================================================================
 */

import Store from '../core/Store.js';
import settingsManager from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import musicEngine from '../core/MusicEngine.js';
import { applyTabCloakToDocument } from '../core/cloakEngine.js';

const DOCS_STORAGE_KEY = 'vaultos_decoy_docs_v1';
const GRAPH_STORAGE_KEY = 'vaultos_decoy_graph_v1';

const DEFAULT_ESSAY = {
  title: 'Industrial Revolution Urbanization Analysis',
  body: `The Industrial Revolution fundamentally reshaped urban geography and labor structures across nineteenth-century Europe and North America. Prior to mechanized textile production, most economic activity remained decentralized within agrarian villages and domestic workshops. As steam-powered factories concentrated near coal deposits and rail corridors, rapid rural-to-urban migration created dense industrial centers such as Manchester, Birmingham, and Lowell.

While mechanized production dramatically increased output and lowered the cost of manufactured goods, municipal infrastructure struggled to keep pace with population growth. Early factory districts faced overcrowded tenements, limited sanitation, and long working hours. Over subsequent decades, public health reforms, labor legislation, and urban planning initiatives emerged directly in response to these pressures, laying the groundwork for modern municipal governance and public education systems.`
};

const DEFAULT_EXPRESSIONS = [
  { id: 'e1', expr: 'sin(x)', color: '#2d70b3', visible: true },
  { id: 'e2', expr: '0.25*x^2 - 2', color: '#c74440', visible: true },
  { id: 'e3', expr: 'cos(2*x) + 1.5', color: '#388c46', visible: true }
];

const GRAPH_COLORS = ['#2d70b3', '#c74440', '#388c46', '#6042a6', '#fa7e19', '#000000'];

let _active = false;
let _mode = 'docs';
let _overlay = null;
let _savedAudioState = null;
let _unsubs = [];
let _resizeHandler = null;

function _loadDocs() {
  try {
    const raw = JSON.parse(localStorage.getItem(DOCS_STORAGE_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : DEFAULT_ESSAY.title,
        body: typeof raw.body === 'string' ? raw.body : DEFAULT_ESSAY.body
      };
    }
  } catch {}
  return { ...DEFAULT_ESSAY };
}

function _saveDocs(data) {
  try {
    localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(data));
  } catch {}
}

function _loadExpressions() {
  try {
    const raw = JSON.parse(localStorage.getItem(GRAPH_STORAGE_KEY) || 'null');
    if (Array.isArray(raw) && raw.length) return raw;
  } catch {}
  return DEFAULT_EXPRESSIONS.map((e) => ({ ...e }));
}

function _saveExpressions(list) {
  try {
    localStorage.setItem(GRAPH_STORAGE_KEY, JSON.stringify(list));
  } catch {}
}

// ── Safe zero-eval expression evaluator for f(x) ──────────────────────
function _compileGraphFn(rawExpr) {
  const cleaned = String(rawExpr || '')
    .replace(/^y\s*=/i, '')
    .replace(/^f\(x\)\s*=/i, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .trim();
  if (!cleaned) return null;

  // Tokenize
  const tokens = [];
  let i = 0;
  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let s = '';
      while (i < cleaned.length && /[0-9.]/.test(cleaned[i])) s += cleaned[i++];
      const n = Number(s);
      if (!Number.isFinite(n)) return null;
      tokens.push({ t: 'num', v: n });
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let id = '';
      while (i < cleaned.length && /[a-zA-Z0-9]/.test(cleaned[i])) id += cleaned[i++];
      tokens.push({ t: 'id', v: id.toLowerCase() });
      continue;
    }
    if ('+-*/^()'.includes(ch)) {
      tokens.push({ t: 'op', v: ch });
      i++;
      continue;
    }
    return null;
  }

  // Insert implicit multiplication (e.g. `2x`, `3sin(x)`, `x(x+1)`, `)x`)
  const expanded = [];
  for (let k = 0; k < tokens.length; k++) {
    const cur = tokens[k];
    const prev = expanded[expanded.length - 1];
    if (prev) {
      const prevVal = prev.t === 'num' || (prev.t === 'id' && (prev.v === 'x' || prev.v === 'pi' || prev.v === 'e')) || (prev.t === 'op' && prev.v === ')');
      const curStartsVal = cur.t === 'id' || cur.t === 'num' || (cur.t === 'op' && cur.v === '(');
      if (prevVal && curStartsVal && !(prev.t === 'id' && !['x', 'pi', 'e'].includes(prev.v) && cur.t === 'op' && cur.v === '(')) {
        expanded.push({ t: 'op', v: '*' });
      }
    }
    expanded.push(cur);
  }

  const FNS = {
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    asin: Math.asin,
    acos: Math.acos,
    atan: Math.atan,
    sqrt: Math.sqrt,
    abs: Math.abs,
    log: Math.log10,
    ln: Math.log,
    exp: Math.exp,
    floor: Math.floor,
    ceil: Math.ceil
  };

  return (xVal) => {
    let pos = 0;
    const peek = () => expanded[pos] || null;
    const next = () => expanded[pos++] || null;

    const parseAdd = () => {
      let left = parseMul();
      while (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) {
        const op = next().v;
        const r = parseMul();
        left = op === '+' ? left + r : left - r;
      }
      return left;
    };

    const parseMul = () => {
      let left = parsePow();
      while (peek()?.t === 'op' && (peek().v === '*' || peek().v === '/')) {
        const op = next().v;
        const r = parsePow();
        left = op === '*' ? left * r : left / r;
      }
      return left;
    };

    const parsePow = () => {
      let base = parseUnary();
      if (peek()?.t === 'op' && peek().v === '^') {
        next();
        const exp = parsePow();
        base = Math.pow(base, exp);
      }
      return base;
    };

    const parseUnary = () => {
      if (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) {
        const op = next().v;
        const v = parseUnary();
        return op === '-' ? -v : v;
      }
      return parseAtom();
    };

    const parseAtom = () => {
      const tok = peek();
      if (!tok) return NaN;
      if (tok.t === 'num') {
        next();
        return tok.v;
      }
      if (tok.t === 'id') {
        next();
        if (tok.v === 'x') return xVal;
        if (tok.v === 'pi') return Math.PI;
        if (tok.v === 'e') return Math.E;
        if (FNS[tok.v]) {
          if (peek()?.t === 'op' && peek().v === '(') {
            next();
            const arg = parseAdd();
            if (peek()?.t === 'op' && peek().v === ')') next();
            return FNS[tok.v](arg);
          }
          return FNS[tok.v](parseUnary());
        }
        return NaN;
      }
      if (tok.t === 'op' && tok.v === '(') {
        next();
        const v = parseAdd();
        if (peek()?.t === 'op' && peek().v === ')') next();
        return v;
      }
      return NaN;
    };

    try {
      const res = parseAdd();
      return pos === expanded.length ? res : NaN;
    } catch {
      return NaN;
    }
  };
}

// ── Panic Mute & Non-Destructive Window Freeze ────────────────────────
function _engagePanicMuteAndFreeze() {
  const pausedMedia = [];
  try {
    document.querySelectorAll('audio, video').forEach((el) => {
      if (!el.paused) {
        el.pause();
        pausedMedia.push(el);
      }
    });
  } catch {}

  let wasMusicPlaying = false;
  try {
    const ms = musicEngine.getState?.();
    if (ms && ms.isPlaying) {
      wasMusicPlaying = true;
      musicEngine.pause?.();
    }
    musicEngine.setMuted?.(true);
  } catch {}

  const prevSoundEnabled = settingsManager.get('soundEnabled') !== false;
  try {
    soundEngine.configure({ enabled: false, volume: Number(settingsManager.get('soundVolume') ?? 55), dnd: true });
  } catch {}

  const desktop = document.getElementById('vault-desktop');
  const windows = document.getElementById('vault-windows-layer');
  if (desktop) desktop.style.visibility = 'hidden';
  if (windows) {
    windows.style.visibility = 'hidden';
    windows.style.pointerEvents = 'none';
  }
  document.documentElement.setAttribute('data-decoy-active', 'true');

  _savedAudioState = { pausedMedia, wasMusicPlaying, prevSoundEnabled };
  Store.emit('decoy:changed', { active: true, mode: _mode });
}

function _releasePanicMuteAndFreeze() {
  const desktop = document.getElementById('vault-desktop');
  const windows = document.getElementById('vault-windows-layer');
  if (desktop) desktop.style.visibility = '';
  if (windows) {
    windows.style.visibility = '';
    windows.style.pointerEvents = '';
  }
  document.documentElement.removeAttribute('data-decoy-active');

  if (_savedAudioState) {
    try {
      musicEngine.setMuted?.(false);
    } catch {}
    try {
      soundEngine.configure({
        enabled: _savedAudioState.prevSoundEnabled,
        volume: Number(settingsManager.get('soundVolume') ?? 55),
        dnd: Boolean(settingsManager.get('dndEnabled'))
      });
    } catch {}
    _savedAudioState = null;
  }

  // Restore saved tab cloak title/favicon
  try {
    applyTabCloakToDocument({
      presetId: settingsManager.get('tabAppearancePreset') || 'none',
      customTitle: settingsManager.get('tabAppearanceTitle') || '',
      customIcon: settingsManager.get('tabAppearanceIcon') || ''
    });
  } catch {}

  Store.emit('decoy:changed', { active: false, mode: _mode });
}

// ── Google Docs Decoy Renderer ────────────────────────────────────────
function _buildDocsDecoy(host) {
  const data = _loadDocs();
  document.title = `${data.title} - Google Docs`;

  host.className = 'fixed inset-0 z-[2147483500] flex flex-col bg-[#f9fbfd] text-[#202124] font-sans select-text';

  const header = document.createElement('header');
  header.className = 'bg-white border-b border-solid border-[#e1e5ea] px-4 pt-2 pb-1.5 flex flex-col gap-1.5 shrink-0';

  const topRow = document.createElement('div');
  topRow.className = 'flex items-center justify-between gap-3';

  const leftBrand = document.createElement('div');
  leftBrand.className = 'flex items-center gap-2.5 min-w-0 flex-1';

  const docIcon = document.createElement('div');
  docIcon.className = 'w-9 h-9 rounded-[6px] bg-[#4285f4] flex items-center justify-center shrink-0';
  docIcon.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M6 7h12M6 12h12M6 17h8" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'min-w-0 flex-1';

  const titleInput = document.createElement('input');
  titleInput.type = 'text';
  titleInput.value = data.title;
  titleInput.className = 'w-full max-w-[420px] border border-solid border-transparent hover:border-[#dadce0] focus:border-[#1a73e8] rounded-[4px] px-1.5 py-0.5 text-[16px] font-normal text-[#202124] outline-none bg-transparent';
  titleInput.addEventListener('input', () => {
    data.title = titleInput.value.trim() || 'Untitled document';
    document.title = `${data.title} - Google Docs`;
    _saveDocs(data);
  });

  const menuBar = document.createElement('div');
  menuBar.className = 'flex items-center gap-3 px-1.5 text-[12.5px] text-[#444746] select-none';
  ['File', 'Edit', 'View', 'Insert', 'Format', 'Tools', 'Extensions', 'Help'].forEach((m) => {
    const s = document.createElement('span');
    s.className = 'cursor-default hover:bg-[#edf2fa] px-1.5 py-0.5 rounded-[4px]';
    s.textContent = m;
    menuBar.appendChild(s);
  });

  titleWrap.append(titleInput, menuBar);
  leftBrand.append(docIcon, titleWrap);

  const rightCluster = document.createElement('div');
  rightCluster.className = 'flex items-center gap-2.5 shrink-0';

  const wordCountEl = document.createElement('span');
  wordCountEl.className = 'text-[12px] text-[#5f6368] font-mono tabular-nums hidden sm:inline';

  const shareBtn = document.createElement('button');
  shareBtn.type = 'button';
  shareBtn.className = 'px-4 py-1.5 rounded-full bg-[#c2e7ff] text-[#001d35] text-[13px] font-medium border-0 cursor-pointer hover:bg-[#b3dffb]';
  shareBtn.textContent = 'Share';

  // Subtle corner return trigger (looks like account initial / cloud icon)
  const returnCorner = document.createElement('button');
  returnCorner.type = 'button';
  returnCorner.title = 'Return to Workspace';
  returnCorner.className = 'w-8 h-8 rounded-full bg-[#1a73e8] text-white text-[13px] font-semibold border-0 cursor-pointer flex items-center justify-center opacity-90 hover:opacity-100';
  returnCorner.textContent = 'S';
  returnCorner.addEventListener('click', () => deactivate());

  rightCluster.append(wordCountEl, shareBtn, returnCorner);
  topRow.append(leftBrand, rightCluster);

  // Formatting pill bar
  const toolbar = document.createElement('div');
  toolbar.className = 'flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#edf2fa] text-[12.5px] text-[#444746] overflow-x-auto select-none';
  const fmtBtns = [
    { label: 'B', cmd: 'bold', cls: 'font-bold' },
    { label: 'I', cmd: 'italic', cls: 'italic' },
    { label: 'U', cmd: 'underline', cls: 'underline' },
    { label: '• List', cmd: 'insertUnorderedList', cls: '' },
    { label: '1. List', cmd: 'insertOrderedList', cls: '' }
  ];
  const fontLabel = document.createElement('span');
  fontLabel.className = 'px-2 py-0.5 text-[12px] border-r border-solid border-[#c7d0dd] mr-1';
  fontLabel.textContent = 'Times New Roman · 12';
  toolbar.appendChild(fontLabel);

  for (const fb of fmtBtns) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `px-2 py-0.5 rounded-[4px] border-0 bg-transparent text-[#202124] cursor-pointer hover:bg-[#dfe7f5] ${fb.cls}`;
    b.textContent = fb.label;
    b.addEventListener('mousedown', (e) => {
      e.preventDefault();
      try { document.execCommand(fb.cmd); } catch {}
    });
    toolbar.appendChild(b);
  }

  const switchCalc = document.createElement('button');
  switchCalc.type = 'button';
  switchCalc.className = 'ml-auto px-2 py-0.5 rounded-[4px] border-0 bg-transparent text-[#5f6368] text-[11.5px] cursor-pointer hover:bg-[#dfe7f5]';
  switchCalc.textContent = 'Saved to Drive';
  switchCalc.title = 'Switch to Graphing Calculator decoy';
  switchCalc.addEventListener('dblclick', () => activate('graphing'));
  toolbar.appendChild(switchCalc);

  header.append(topRow, toolbar);

  // Page body
  const scroller = document.createElement('div');
  scroller.className = 'flex-1 overflow-y-auto py-6 px-4 flex justify-center';

  const page = document.createElement('div');
  page.className = 'w-full max-w-[816px] min-h-[960px] bg-white border border-solid border-[#dadce0] shadow-[0_1px_3px_rgba(60,64,67,0.14)] px-14 py-14 outline-none text-[15px] leading-[1.8] text-[#1f1f1f] font-serif whitespace-pre-wrap';
  page.contentEditable = 'true';
  page.spellcheck = true;
  page.textContent = data.body;

  const updateWords = () => {
    const words = (page.innerText || '').trim().split(/\s+/).filter(Boolean).length;
    wordCountEl.textContent = `${words} words`;
  };
  updateWords();

  page.addEventListener('input', () => {
    data.body = page.innerText || '';
    _saveDocs(data);
    updateWords();
  });

  scroller.appendChild(page);
  host.append(header, scroller);
}

// ── Interactive Graphing Calculator Decoy Renderer ────────────────────
function _buildGraphingDecoy(host) {
  document.title = 'Graphing Calculator';
  const expressions = _loadExpressions();
  let view = { cx: 0, cy: 0, scale: 48 }; // pixels per unit

  host.className = 'fixed inset-0 z-[2147483500] flex flex-col bg-white text-[#1f2937] font-sans select-none';

  const topBar = document.createElement('header');
  topBar.className = 'h-[48px] bg-[#222222] text-white px-4 flex items-center justify-between gap-3 shrink-0';

  const brandLeft = document.createElement('div');
  brandLeft.className = 'flex items-center gap-3';
  brandLeft.innerHTML = `<span class="text-[16px] font-bold tracking-[-0.02em] text-[#4ade80]">GraphLab</span><span class="text-[13px] text-neutral-300">Untitled Graph</span>`;

  const topRight = document.createElement('div');
  topRight.className = 'flex items-center gap-2';

  const coordsReadout = document.createElement('span');
  coordsReadout.className = 'text-[12px] font-mono tabular-nums text-neutral-300 mr-2';
  coordsReadout.textContent = '(0.00, 0.00)';

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'px-2.5 py-1 rounded-[5px] bg-white/10 hover:bg-white/20 text-white text-[12px] border-0 cursor-pointer';
  resetBtn.textContent = 'Home View';

  const returnCorner = document.createElement('button');
  returnCorner.type = 'button';
  returnCorner.title = 'Return to Workspace';
  returnCorner.className = 'w-7 h-7 rounded-[5px] bg-white/10 hover:bg-white/25 text-neutral-200 text-[12px] font-semibold border-0 cursor-pointer';
  returnCorner.textContent = '?';
  returnCorner.addEventListener('click', () => deactivate());

  topRight.append(coordsReadout, resetBtn, returnCorner);
  topBar.append(brandLeft, topRight);

  const body = document.createElement('div');
  body.className = 'flex-1 flex min-h-0 overflow-hidden';

  // Left expression sidebar
  const sidebar = document.createElement('aside');
  sidebar.className = 'w-[300px] max-w-[42vw] border-r border-solid border-[#d1d5db] bg-[#f8fafc] flex flex-col shrink-0';

  const sbHead = document.createElement('div');
  sbHead.className = 'p-2.5 border-b border-solid border-[#e2e8f0] flex items-center justify-between';
  const addExprBtn = document.createElement('button');
  addExprBtn.type = 'button';
  addExprBtn.className = 'px-3 py-1 rounded-[6px] bg-[#2563eb] text-white text-[12px] font-semibold border-0 cursor-pointer hover:bg-[#1d4ed8]';
  addExprBtn.textContent = '+ Add Expression';
  const hint = document.createElement('span');
  hint.className = 'text-[11px] text-[#64748b] font-mono';
  hint.textContent = 'f(x) = ...';
  sbHead.append(addExprBtn, hint);

  const exprListEl = document.createElement('div');
  exprListEl.className = 'flex-1 overflow-y-auto divide-y divide-[#e2e8f0]';

  sidebar.append(sbHead, exprListEl);

  // Right canvas plane
  const stage = document.createElement('div');
  stage.className = 'flex-1 relative bg-white overflow-hidden cursor-grab active:cursor-grabbing';

  const canvas = document.createElement('canvas');
  canvas.className = 'w-full h-full block';

  const zoomCtrl = document.createElement('div');
  zoomCtrl.className = 'absolute top-3 right-3 flex flex-col gap-1';
  const makeZoomBtn = (txt, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'w-8 h-8 rounded-[6px] bg-white/95 border border-solid border-[#cbd5e1] text-[#1e293b] text-[15px] font-bold cursor-pointer shadow-sm hover:bg-[#f1f5f9]';
    b.textContent = txt;
    b.addEventListener('click', fn);
    return b;
  };
  zoomCtrl.append(
    makeZoomBtn('+', () => { view.scale = Math.min(260, view.scale * 1.25); drawGraph(); }),
    makeZoomBtn('−', () => { view.scale = Math.max(12, view.scale / 1.25); drawGraph(); })
  );

  stage.append(canvas, zoomCtrl);
  body.append(sidebar, stage);
  host.append(topBar, body);

  const drawGraph = () => {
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(100, Math.floor(rect.width));
    const h = Math.max(100, Math.floor(rect.height));
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    const toScreenX = (x) => w / 2 + (x - view.cx) * view.scale;
    const toScreenY = (y) => h / 2 - (y - view.cy) * view.scale;
    const toMathX = (sx) => (sx - w / 2) / view.scale + view.cx;
    const toMathY = (sy) => -(sy - h / 2) / view.scale + view.cy;

    const minX = toMathX(0);
    const maxX = toMathX(w);
    const minY = toMathY(h);
    const maxY = toMathY(0);

    // Adaptive grid step
    let step = 1;
    while (step * view.scale < 36) step *= 2;
    while (step * view.scale > 120) step /= 2;

    // Minor grid
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 1;
    const sub = step / 4;
    for (let x = Math.floor(minX / sub) * sub; x <= maxX; x += sub) {
      const sx = toScreenX(x);
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, h); ctx.stroke();
    }
    for (let y = Math.floor(minY / sub) * sub; y <= maxY; y += sub) {
      const sy = toScreenY(y);
      ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(w, sy); ctx.stroke();
    }

    // Major grid
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    for (let x = Math.floor(minX / step) * step; x <= maxX; x += step) {
      const sx = toScreenX(x);
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, h); ctx.stroke();
    }
    for (let y = Math.floor(minY / step) * step; y <= maxY; y += step) {
      const sy = toScreenY(y);
      ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(w, sy); ctx.stroke();
    }

    // Axes
    const ax0 = toScreenX(0);
    const ay0 = toScreenY(0);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, ay0); ctx.lineTo(w, ay0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ax0, 0); ctx.lineTo(ax0, h); ctx.stroke();

    // Tick labels
    ctx.fillStyle = '#475569';
    ctx.font = '11px monospace';
    for (let x = Math.floor(minX / step) * step; x <= maxX; x += step) {
      if (Math.abs(x) < 1e-6) continue;
      const sx = toScreenX(x);
      ctx.fillText(String(Number(x.toFixed(2))), sx + 3, Math.max(14, Math.min(h - 6, ay0 + 13)));
    }
    for (let y = Math.floor(minY / step) * step; y <= maxY; y += step) {
      if (Math.abs(y) < 1e-6) continue;
      const sy = toScreenY(y);
      ctx.fillText(String(Number(y.toFixed(2))), Math.max(6, Math.min(w - 28, ax0 + 5)), sy - 3);
    }

    // Plot each visible expression
    for (const item of expressions) {
      if (!item.visible || !item.expr.trim()) continue;
      const fn = _compileGraphFn(item.expr);
      if (!fn) continue;
      ctx.strokeStyle = item.color || '#2d70b3';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      let started = false;
      let prevY = 0;
      for (let px = 0; px <= w; px += 2) {
        const mx = toMathX(px);
        const my = fn(mx);
        if (!Number.isFinite(my)) {
          started = false;
          continue;
        }
        const sy = toScreenY(my);
        if (sy < -h * 2 || sy > h * 3) {
          started = false;
          continue;
        }
        if (!started || Math.abs(sy - prevY) > h * 0.8) {
          ctx.moveTo(px, sy);
          started = true;
        } else {
          ctx.lineTo(px, sy);
        }
        prevY = sy;
      }
      ctx.stroke();
    }
  };

  const renderExprRows = () => {
    exprListEl.textContent = '';
    expressions.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'flex items-center gap-2 p-2.5 bg-white';

      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'w-5 h-5 rounded-full border-2 border-solid cursor-pointer shrink-0';
      dot.style.borderColor = item.color;
      dot.style.background = item.visible ? item.color : 'transparent';
      dot.title = 'Toggle curve visibility';
      dot.addEventListener('click', () => {
        item.visible = !item.visible;
        _saveExpressions(expressions);
        renderExprRows();
        drawGraph();
      });

      const prefix = document.createElement('span');
      prefix.className = 'text-[12px] font-mono text-[#64748b] shrink-0';
      prefix.textContent = `${idx + 1}.`;

      const inp = document.createElement('input');
      inp.type = 'text';
      inp.value = item.expr;
      inp.placeholder = 'sin(x), x^2 - 1...';
      inp.className = 'flex-1 min-w-0 border border-solid border-[#e2e8f0] focus:border-[#2563eb] rounded-[5px] px-2 py-1 text-[13px] font-mono text-[#0f172a] outline-none bg-white select-text';
      inp.addEventListener('input', () => {
        item.expr = inp.value;
        _saveExpressions(expressions);
        drawGraph();
      });

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'w-6 h-6 rounded-[4px] border-0 bg-transparent text-[#94a3b8] hover:text-[#ef4444] hover:bg-[#fee2e2] cursor-pointer text-[14px]';
      del.textContent = '×';
      del.addEventListener('click', () => {
        expressions.splice(idx, 1);
        _saveExpressions(expressions);
        renderExprRows();
        drawGraph();
      });

      row.append(prefix, dot, inp, del);
      exprListEl.appendChild(row);
    });
  };

  addExprBtn.addEventListener('click', () => {
    expressions.push({
      id: `e${Date.now()}`,
      expr: '',
      color: GRAPH_COLORS[expressions.length % GRAPH_COLORS.length],
      visible: true
    });
    _saveExpressions(expressions);
    renderExprRows();
  });

  resetBtn.addEventListener('click', () => {
    view = { cx: 0, cy: 0, scale: 48 };
    drawGraph();
  });

  // Pan & zoom pointer interactions
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target !== canvas) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    stage.setPointerCapture?.(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    const rect = stage.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) - rect.width / 2) / view.scale + view.cx;
    const my = -((e.clientY - rect.top) - rect.height / 2) / view.scale + view.cy;
    coordsReadout.textContent = `(${mx.toFixed(2)}, ${my.toFixed(2)})`;
    if (!dragging) return;
    view.cx -= (e.clientX - lastX) / view.scale;
    view.cy += (e.clientY - lastY) / view.scale;
    lastX = e.clientX;
    lastY = e.clientY;
    drawGraph();
  });
  stage.addEventListener('pointerup', () => { dragging = false; });
  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    view.scale = Math.max(12, Math.min(260, view.scale * factor));
    drawGraph();
  }, { passive: false });

  renderExprRows();
  requestAnimationFrame(drawGraph);
  _resizeHandler = () => drawGraph();
  window.addEventListener('resize', _resizeHandler);
}

export function activate(requestedMode) {
  const chosen = requestedMode === 'graphing' || requestedMode === 'docs'
    ? requestedMode
    : (settingsManager.get('decoyMode') || 'docs');
  _mode = chosen;

  if (!_active) {
    _active = true;
    _engagePanicMuteAndFreeze();
  }

  if (_resizeHandler) {
    window.removeEventListener('resize', _resizeHandler);
    _resizeHandler = null;
  }
  if (_overlay) _overlay.remove();

  _overlay = document.createElement('div');
  _overlay.id = 'vault-decoy-overlay';
  if (_mode === 'graphing') {
    _buildGraphingDecoy(_overlay);
  } else {
    _buildDocsDecoy(_overlay);
  }
  document.body.appendChild(_overlay);
}

export function deactivate() {
  if (!_active) return;
  _active = false;
  if (_resizeHandler) {
    window.removeEventListener('resize', _resizeHandler);
    _resizeHandler = null;
  }
  if (_overlay) {
    _overlay.remove();
    _overlay = null;
  }
  _releasePanicMuteAndFreeze();
}

export function toggle(requestedMode) {
  if (_active) deactivate();
  else activate(requestedMode);
}

export function isActive() {
  return _active;
}

export function init() {
  _unsubs.push(Store.on('decoy:activate', (p) => activate(p?.mode)));
  _unsubs.push(Store.on('decoy:deactivate', () => deactivate()));
  _unsubs.push(Store.on('decoy:toggle', (p) => toggle(p?.mode)));
  _unsubs.push(Store.on('audio:globalMute', ({ muted } = {}) => {
    try { musicEngine.setMuted?.(Boolean(muted)); } catch {}
  }));
}

export function destroy() {
  deactivate();
  for (const u of _unsubs) u();
  _unsubs = [];
}

export default { init, destroy, activate, deactivate, toggle, isActive };
