export const HISTORY_STORAGE_KEY = 'vaultmath_history_v1';
const STYLE_TAG_ID = 'vaultmath-studio-styles';

export const CLASS_CLOWN_QUIPS = [
  'Drop an equation up top. I survived AP Calc so you do not have to.',
  'Type 2x^2 - 5x - 3 = 0 or sin(x)/x. Yes, I even remember the + C.',
  'No judgment if you check 7 * 8 here during a test. We all do it.',
  'Pro tip: I understand 2x, sin x, and |x - 3| without yelling about asterisks.',
  'Feed me polynomials, derivatives, or a nasty 3x3 system. Watch me cook.'
];

export const SOLVER_MODES = [
  { id: 'auto', label: 'Auto' },
  { id: 'solve', label: 'Solve' },
  { id: 'simplify', label: 'Simplify' },
  { id: 'factor', label: 'Factor' },
  { id: 'expand', label: 'Expand' },
  { id: 'derivative', label: 'd/dx' },
  { id: 'implicit', label: 'Implicit' },
  { id: 'integral', label: 'Integral' },
  { id: 'limit', label: 'Limit' },
  { id: 'analyze', label: 'Analyze' },
  { id: 'taylor', label: 'Taylor' },
  { id: 'system', label: 'System' }
];

export const STARTER_EXAMPLES = [
  { label: 'Quadratic', mode: 'solve', expr: '2x^2 - 5x - 3 = 0' },
  { label: 'Complex Roots', mode: 'solve', expr: 'x^2 + 4x + 13 = 0' },
  { label: 'Factor Cubic', mode: 'factor', expr: 'x^3 - 6x^2 + 11x - 6' },
  { label: '3x3 System', mode: 'system', expr: 'x + y + z = 6; 2x - y + z = 3; x + 2y - z = 2' },
  { label: 'Abs Equation', mode: 'solve', expr: '|2x - 5| = 9' },
  { label: 'Chain Derivative', mode: 'derivative', expr: 'sin(x^2) * e^x' },
  { label: 'Definite Integral', mode: 'integral', expr: 'x^2 + 2x', opts: { lower: '0', upper: '3' } },
  { label: 'Famous Limit', mode: 'limit', expr: 'sin(x)/x', opts: { limitTarget: '0', limitDir: 'both' } },
  { label: 'Curve Analysis', mode: 'analyze', expr: 'x^3 - 3x^2 + 2', opts: { tangentX: '2' } },
  { label: 'Taylor sin(x)', mode: 'taylor', expr: 'sin(x)', opts: { taylorCenter: '0', taylorDegree: 5 } }
];

export const KEYPAD_GROUPS = {
  algebra: [
    { label: 'x', insert: 'x' },
    { label: 'y', insert: 'y' },
    { label: 'x\u00B2', insert: '^2' },
    { label: 'x\u207F', insert: '^()' , cursorBack: 1 },
    { label: '\u221A()', insert: 'sqrt()', cursorBack: 1 },
    { label: '|x|', insert: '|x|', cursorBack: 1 },
    { label: '(', insert: '(' },
    { label: ')', insert: ')' },
    { label: '=', insert: ' = ' },
    { label: '\u2264', insert: ' <= ' },
    { label: '\u2265', insert: ' >= ' },
    { label: ';', insert: '; ' },
    { label: 'i', insert: 'i' },
    { label: '\u03C0', insert: 'pi' },
    { label: 'e', insert: 'e' },
    { label: 'Ans', insert: 'ans' }
  ],
  trig: [
    { label: 'sin()', insert: 'sin()', cursorBack: 1 },
    { label: 'cos()', insert: 'cos()', cursorBack: 1 },
    { label: 'tan()', insert: 'tan()', cursorBack: 1 },
    { label: 'csc()', insert: 'csc()', cursorBack: 1 },
    { label: 'sec()', insert: 'sec()', cursorBack: 1 },
    { label: 'cot()', insert: 'cot()', cursorBack: 1 },
    { label: 'sin\u207B\u00B9', insert: 'asin()', cursorBack: 1 },
    { label: 'cos\u207B\u00B9', insert: 'acos()', cursorBack: 1 },
    { label: 'tan\u207B\u00B9', insert: 'atan()', cursorBack: 1 },
    { label: '\u03C0/6', insert: 'pi/6' },
    { label: '\u03C0/4', insert: 'pi/4' },
    { label: '\u03C0/3', insert: 'pi/3' },
    { label: '\u03C0/2', insert: 'pi/2' },
    { label: '\u03C0', insert: 'pi' },
    { label: '2\u03C0', insert: '2*pi' },
    { label: 'deg', insert: '*pi/180' }
  ],
  calc: [
    { label: 'ln()', insert: 'ln()', cursorBack: 1 },
    { label: 'log()', insert: 'log()', cursorBack: 1 },
    { label: 'e^x', insert: 'e^()' , cursorBack: 1 },
    { label: 'd/dx()', insert: 'd/dx()', cursorBack: 1 },
    { label: 'int()', insert: 'integrate(, 0, 1)', cursorBack: 7 },
    { label: 'lim()', insert: 'lim(x->0, )', cursorBack: 1 },
    { label: 'factor()', insert: 'factor()', cursorBack: 1 },
    { label: 'expand()', insert: 'expand()', cursorBack: 1 },
    { label: 'taylor()', insert: 'taylor(, 0, 5)', cursorBack: 7 },
    { label: '\u221E', insert: 'inf' },
    { label: '-\u221E', insert: '-inf' },
    { label: 'abs()', insert: 'abs()', cursorBack: 1 }
  ]
};

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 60) : [];
  } catch {
    return [];
  }
}

export function saveHistory(list) {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {
    // Storage quota or private browsing — silently skip
  }
}

export async function copyToClipboard(text, btnEl) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch {}
    ta.remove();
  }
  if (btnEl) {
    const prev = btnEl.textContent;
    btnEl.textContent = 'Copied';
    btnEl.classList.add('is-copied');
    setTimeout(() => {
      btnEl.textContent = prev;
      btnEl.classList.remove('is-copied');
    }, 1200);
  }
}

