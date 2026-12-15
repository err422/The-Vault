/**
 * math/app/constants.js - Shared presets, keypad layouts, and Obsidian UI class tokens
 * for VaultMath Studio (Solver, Graph, Trig, Stats/Matrix/Units, Formulas).
 * Unified to the same 12px card / 8px control / 224px sidebar rhythm as Settings & Profile.
 */
export const HISTORY_STORAGE_KEY = 'vaultmath_history_v1';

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

export const VM_CLS = {
  root: 'vm-root group/vm flex flex-col h-full w-full bg-[var(--vault-window-content-bg,#0c0d13)] text-[var(--vault-text-primary,#f4f4f7)] font-[var(--vault-font-sans,system-ui,-apple-system,sans-serif)] text-[13px] overflow-hidden select-text [&_*]:box-border',
  mono: 'vm-mono font-[var(--vault-font-mono,ui-monospace,SFMono-Regular,Menlo,monospace)] tabular-nums',

  topbar: 'vm-topbar flex items-center justify-between gap-3 py-2.5 px-4 bg-[var(--vault-surface-base,rgba(16,17,26,0.92))] border-0 border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] shrink-0 select-none group-[.is-compact]/vm:flex-wrap group-[.is-compact]/vm:py-2 group-[.is-compact]/vm:px-2.5 group-[.is-compact]/vm:gap-2',
  tabs: 'vm-tabs flex items-center gap-1 bg-[var(--vault-input-bg,rgba(255,255,255,0.04))] p-1 rounded-[10px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]',
  tab: 'vm-tab inline-flex items-center gap-1.5 py-1.5 px-3 border-none bg-transparent text-[var(--vault-text-secondary,#9e9eb2)] text-[12px] font-semibold rounded-[7px] cursor-pointer transition-[background,color] duration-150 ease-out whitespace-nowrap hover:text-[var(--vault-text-primary,#f4f4f7)] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.06))] [&.is-active]:bg-[var(--vault-accent-primary,#8b5cf6)] [&.is-active]:text-white group-[.is-compact]/vm:py-1 group-[.is-compact]/vm:px-2 group-[.is-compact]/vm:text-[11.5px]',
  topbarRight: 'vm-topbar-right flex items-center gap-2 shrink-0',
  seg: 'vm-seg inline-flex bg-[var(--vault-input-bg,rgba(255,255,255,0.04))] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.1))] rounded-[8px] p-[2px] [&_button]:border-none [&_button]:bg-transparent [&_button]:text-[var(--vault-text-secondary,#9e9eb2)] [&_button]:text-[11px] [&_button]:font-semibold [&_button]:py-1 [&_button]:px-2.5 [&_button]:rounded-[6px] [&_button]:cursor-pointer [&_button.is-active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.2))] [&_button.is-active]:text-[var(--vault-text-primary,#f4f4f7)]',
  topBtn: 'vm-top-btn inline-flex items-center gap-1.5 h-[30px] px-2.5 rounded-[8px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.1))] bg-[var(--vault-surface-elevated,rgba(255,255,255,0.05))] text-[var(--vault-text-secondary,#c8c8d8)] text-[11.5px] font-semibold cursor-pointer transition-[background,color,border-color] duration-150 ease-out hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.09))] hover:text-[var(--vault-text-primary,#f4f4f7)] [&.is-active]:border-[var(--vault-accent-border,rgba(139,92,246,0.5))] [&.is-active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.18))] [&.is-active]:text-[var(--vault-text-primary,#f4f4f7)]',

  body: 'vm-body flex flex-1 min-h-0 relative overflow-hidden',
  main: 'vm-main flex-1 min-w-0 flex flex-col overflow-hidden',
  pane: 'vm-pane hidden [&.is-active]:flex [&.is-active]:flex-col [&.is-active]:gap-3.5 flex-1 min-h-0 overflow-y-auto py-4 px-5',
  paneGraph: 'vm-pane vm-pane-graph hidden [&.is-active]:flex [&.is-active]:flex-col [&.is-active]:gap-3 flex-1 min-h-0 p-0 overflow-hidden',

  history: 'vm-history w-[224px] shrink-0 bg-[var(--vault-surface-base,rgba(16,17,26,0.88))] border-0 border-l border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] flex flex-col min-h-0 [&.is-hidden]:hidden group-[.is-compact]/vm:absolute group-[.is-compact]/vm:right-0 group-[.is-compact]/vm:top-0 group-[.is-compact]/vm:bottom-0 group-[.is-compact]/vm:z-[20] group-[.is-compact]/vm:shadow-[-12px_0_32px_rgba(0,0,0,0.45)]',
  historyHead: 'vm-history-head flex items-center justify-between py-2.5 px-3 border-0 border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]',
  secLabel: 'vm-sec-label text-[10.5px] font-bold tracking-[0.07em] uppercase text-[var(--vault-text-muted,#8f8fa6)]',
  ansBar: 'vm-ans-bar flex items-center justify-between py-2 px-3 border-0 border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] bg-[var(--vault-input-bg,rgba(255,255,255,0.025))] text-[12px] tabular-nums',
  historyList: 'vm-history-list flex-1 overflow-y-auto p-2 flex flex-col gap-1.5',
  histItem: 'vm-hist-item py-2 px-2.5 rounded-[10px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] cursor-pointer transition-[border-color,background] duration-150 ease-out hover:border-[var(--vault-accent-border,rgba(139,92,246,0.45))] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.06))] [&.is-pinned]:border-[var(--vault-accent-border,rgba(139,92,246,0.5))]',
  histTop: 'vm-hist-top flex items-center justify-between gap-1.5 mb-0.5',
  histMeta: 'vm-hist-meta text-[10px] text-[var(--vault-text-muted,#8f8fa6)] uppercase tracking-[0.05em]',
  histExpr: 'vm-hist-expr font-[var(--vault-font-mono,monospace)] text-[11.5px] text-[var(--vault-text-secondary,#c8c8d8)] whitespace-nowrap overflow-hidden text-ellipsis',
  histAns: 'vm-hist-ans font-[var(--vault-font-mono,monospace)] tabular-nums text-[12.5px] font-semibold text-[var(--vault-text-primary,#f4f4f7)] mt-0.5 whitespace-nowrap overflow-hidden text-ellipsis',
  pinBtn: 'vm-pin-btn border-none bg-transparent text-[var(--vault-text-muted,#8f8fa6)] cursor-pointer text-[11px] py-0.5 px-1.5 rounded-[5px] hover:text-[var(--vault-accent-primary,#a78bfa)] [&.is-pinned]:text-[var(--vault-accent-primary,#a78bfa)]',

  miniBtn: 'vm-mini-btn border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.11))] bg-[var(--vault-surface-elevated,rgba(255,255,255,0.05))] text-[var(--vault-text-secondary,#c8c8d8)] text-[11.5px] font-semibold py-1 px-2.5 rounded-[8px] cursor-pointer transition-[background,color,border-color] duration-150 ease-out whitespace-nowrap hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.1))] hover:text-[var(--vault-text-primary,#f4f4f7)] [&.is-active]:bg-[var(--vault-accent-primary,#8b5cf6)] [&.is-active]:border-transparent [&.is-active]:text-white [&.is-copied]:bg-[#10b981] [&.is-copied]:border-transparent [&.is-copied]:text-white',
  miniBtnAccent: 'vm-mini-btn vm-accent-btn border border-solid border-transparent bg-[var(--vault-accent-primary,#8b5cf6)] text-white text-[11.5px] font-semibold py-1 px-2.5 rounded-[8px] cursor-pointer transition-[background,color,border-color,filter] duration-150 ease-out whitespace-nowrap hover:brightness-[1.08] [&.is-copied]:bg-[#10b981] [&.is-copied]:border-transparent [&.is-copied]:text-white',
  primaryBtn: 'vm-primary-btn py-2.5 px-5 rounded-[8px] border-none bg-[var(--vault-accent-primary,#8b5cf6)] text-white font-semibold text-[13px] cursor-pointer transition-[filter,transform] duration-150 ease-out whitespace-nowrap hover:brightness-[1.08] active:scale-[0.98]',

  modeStrip: 'vm-mode-strip flex flex-wrap gap-1.5',
  modeBtn: 'vm-mode-btn border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] text-[var(--vault-text-secondary,#9e9eb2)] text-[11.5px] font-semibold py-1.5 px-2.5 rounded-[8px] cursor-pointer transition-[background,color,border-color] duration-150 ease-out hover:text-[var(--vault-text-primary,#f4f4f7)] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.07))] [&.is-active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.2))] [&.is-active]:border-[var(--vault-accent-border,rgba(139,92,246,0.5))] [&.is-active]:text-[var(--vault-text-primary,#f4f4f7)]',

  solverBox: 'vm-solver-box bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.11))] rounded-[12px] p-3.5 flex flex-col gap-2.5',
  inputRow: 'vm-input-row flex gap-2 items-stretch',
  exprInput: 'vm-expr-input flex-1 min-w-0 py-2.5 px-3.5 rounded-[8px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.14))] bg-[var(--vault-input-bg,rgba(0,0,0,0.28))] text-[var(--vault-text-primary,#f4f4f7)] font-[var(--vault-font-mono,monospace)] text-[15px] outline-none focus:border-[var(--vault-accent-primary,#8b5cf6)] focus:shadow-[0_0_0_2px_var(--vault-accent-soft,rgba(139,92,246,0.22))]',
  subopts: 'vm-subopts flex flex-wrap gap-2.5 items-center pt-1 text-[12px] text-[var(--vault-text-secondary,#9e9eb2)] [&_label]:inline-flex [&_label]:items-center [&_label]:gap-1.5',
  smallIn: 'vm-small-in w-[78px] py-1 px-2 rounded-[7px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.13))] bg-[var(--vault-input-bg,rgba(0,0,0,0.24))] text-[var(--vault-text-primary,#f4f4f7)] font-[var(--vault-font-mono,monospace)] text-[12px]',
  previewBar: 'vm-preview-bar flex items-center justify-between gap-2.5 min-h-[22px] text-[12px] text-[var(--vault-text-secondary,#9e9eb2)]',
  previewMath: 'vm-preview-math font-[var(--vault-font-mono,monospace)] text-[var(--vault-text-primary,#f4f4f7)] text-[13px] overflow-hidden text-ellipsis whitespace-nowrap',
  hintLine: 'vm-hint-line text-[11.5px] text-[var(--vault-accent-primary,#a78bfa)]',

  resultCard: 'vm-result-card bg-[var(--vault-card-bg,rgba(255,255,255,0.035))] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.12))] [&.is-error]:border-[rgba(244,63,94,0.45)] rounded-[12px] py-4 px-4.5 flex flex-col gap-2.5',
  resultHead: 'vm-result-head flex items-center justify-between flex-wrap gap-2',
  resultTitle: 'vm-result-title text-[11px] font-bold tracking-[0.06em] uppercase text-[var(--vault-text-muted,#8f8fa6)]',
  resultActions: 'vm-result-actions flex flex-wrap items-center gap-1.5',
  answerValue: 'vm-answer-value font-[var(--vault-font-mono,monospace)] tabular-nums text-[22px] font-bold text-[var(--vault-text-primary,#f4f4f7)] leading-[1.4] whitespace-pre-wrap break-words py-1 px-0',
  quip: 'vm-quip text-[12px] text-[var(--vault-text-secondary,#9e9eb2)] border-0 border-l-[2px] border-solid border-[var(--vault-accent-primary,#8b5cf6)] pl-2.5',
  stepsWrap: 'vm-steps-wrap border-0 border-t border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] pt-2.5 flex flex-col gap-2',
  stepRow: 'vm-step-row flex gap-2.5 py-2 px-3 rounded-[9px] bg-[var(--vault-surface-raised,rgba(255,255,255,0.03))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.06))]',
  stepNum: 'vm-step-num w-[20px] h-[20px] rounded-full bg-[var(--vault-accent-soft,rgba(139,92,246,0.2))] text-[var(--vault-accent-primary,#a78bfa)] text-[11px] font-bold flex items-center justify-center shrink-0 mt-[1px]',
  stepRule: 'vm-step-rule text-[11.5px] font-bold text-[var(--vault-text-primary,#f4f4f7)] mb-0.5',
  stepDetail: 'vm-step-detail font-[var(--vault-font-mono,monospace)] text-[12px] text-[var(--vault-text-secondary,#c8c8d8)] break-words',

  emptyCard: 'vm-empty-card p-4 rounded-[12px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] bg-[var(--vault-card-bg,rgba(255,255,255,0.025))] flex flex-col gap-3',
  examplesGrid: 'vm-examples-grid flex flex-wrap gap-1.5',

  keypadBox: 'vm-keypad-box bg-[var(--vault-card-bg,rgba(255,255,255,0.025))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] rounded-[12px] py-3 px-3.5 flex flex-col gap-2.5 select-none',
  keypadHead: 'vm-keypad-head flex items-center justify-between gap-2',
  keypadGrid: 'vm-keypad-grid grid grid-cols-[repeat(8,minmax(0,1fr))] group-[.is-compact]/vm:grid-cols-[repeat(4,minmax(0,1fr))] gap-1.5',
  keyBtn: 'vm-key-btn py-2 px-1 rounded-[8px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] bg-[var(--vault-surface-raised,rgba(255,255,255,0.045))] text-[var(--vault-text-primary,#f4f4f7)] font-[var(--vault-font-mono,monospace)] text-[12px] font-medium cursor-pointer transition-[background,border-color,transform] duration-100 ease-out hover:bg-[var(--vault-accent-soft,rgba(139,92,246,0.2))] hover:border-[var(--vault-accent-border,rgba(139,92,246,0.45))] active:scale-[0.97]',

  graphShell: 'vm-graph-shell flex flex-1 min-h-0 h-full group-[.is-compact]/vm:flex-col',
  graphSidebar: 'vm-graph-sidebar w-[264px] shrink-0 bg-[var(--vault-surface-base,rgba(16,17,26,0.92))] border-0 border-r border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] p-3 overflow-y-auto flex flex-col gap-3 group-[.is-compact]/vm:w-full group-[.is-compact]/vm:max-h-[195px] group-[.is-compact]/vm:border-r-0 group-[.is-compact]/vm:border-b',
  graphSecHead: 'vm-graph-sec-head flex items-center justify-between mb-1',
  curveList: 'vm-curve-list flex flex-col gap-2',
  curveCard: 'vm-curve-card p-2.5 rounded-[10px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] [&.is-selected]:border-[var(--vault-accent-border,rgba(139,92,246,0.55))] bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] flex flex-col gap-1.5',
  curveTop: 'vm-curve-top flex items-center gap-1.5',
  curveSwatch: 'vm-curve-swatch w-[14px] h-[14px] p-0 rounded-full border-[2px] border-solid border-[var(--swatch)] bg-[var(--swatch)] [&.is-off]:bg-transparent [&.is-off]:opacity-50 cursor-pointer shrink-0',
  curveType: 'vm-curve-type flex-1 bg-[var(--vault-input-bg,rgba(0,0,0,0.24))] text-[var(--vault-text-secondary,#c8c8d8)] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.1))] rounded-[6px] text-[11px] py-0.5 px-1.5',
  iconX: 'vm-icon-x border-none bg-transparent text-[var(--vault-text-muted,#8f8fa6)] text-[15px] cursor-pointer leading-none py-0 px-1 hover:text-[#f43f5e]',
  curveInputRow: 'vm-curve-input-row flex items-center gap-1.5',
  curvePrefix: 'vm-curve-prefix font-[var(--vault-font-mono,monospace)] text-[11.5px] text-[var(--vault-text-muted,#8f8fa6)] whitespace-nowrap',
  curveInput: 'vm-curve-input flex-1 min-w-0 py-1.5 px-2 rounded-[7px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.1))] bg-[var(--vault-input-bg,rgba(0,0,0,0.24))] text-[var(--vault-text-primary,#f4f4f7)] font-[var(--vault-font-mono,monospace)] text-[12px] outline-none focus:border-[var(--vault-accent-primary,#8b5cf6)]',
  curveErr: 'vm-curve-err text-[11px] text-[#fb7185]',
  sliderList: 'vm-slider-list flex flex-col gap-2',
  sliderCard: 'vm-slider-card py-2 px-2.5 rounded-[9px] bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] flex flex-col gap-1.5',
  sliderTop: 'vm-slider-top flex items-center justify-between text-[12px] tabular-nums',
  range: 'vm-range w-full accent-[var(--vault-accent-primary,#8b5cf6)] cursor-pointer',
  calcToggles: 'vm-calc-toggles flex flex-col gap-1.5',
  checkRow: 'vm-check-row inline-flex items-center gap-1.5 text-[12px] text-[var(--vault-text-secondary,#c8c8d8)] cursor-pointer [&_input]:accent-[var(--vault-accent-primary,#8b5cf6)]',
  subBox: 'vm-sub-box py-2 px-2.5 rounded-[9px] bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] flex flex-col gap-1.5',
  inlinePair: 'vm-inline-pair flex items-center gap-2 flex-wrap text-[11.5px] [&_label]:inline-flex [&_label]:items-center [&_label]:gap-1 [&_label]:text-[var(--vault-text-secondary,#9e9eb2)]',
  numIn: 'vm-num-in w-[62px] py-1 px-1.5 rounded-[6px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.12))] bg-[var(--vault-input-bg,rgba(0,0,0,0.24))] text-[var(--vault-text-primary,#f4f4f7)] font-[var(--vault-font-mono,monospace)] text-[11.5px]',
  monoReadout: 'vm-mono-readout font-[var(--vault-font-mono,monospace)] tabular-nums text-[11.5px] text-[var(--vault-text-primary,#f4f4f7)]',
  tinyNote: 'vm-tiny-note text-[10.5px] text-[var(--vault-text-muted,#8f8fa6)]',

  graphStage: 'vm-graph-stage flex-1 min-w-0 flex flex-col relative',
  graphToolbar: 'vm-graph-toolbar flex items-center justify-between py-2 px-3 bg-[var(--vault-surface-base,rgba(16,17,26,0.9))] border-0 border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]',
  graphToolGroup: 'vm-graph-tool-group flex gap-1.5',
  canvasFrame: 'vm-canvas-frame flex-1 min-h-[220px] relative overflow-hidden',
  graphCanvas: 'vm-graph-canvas block cursor-grab active:cursor-grabbing touch-none',
  graphStatus: 'vm-graph-status py-1.5 px-3 font-[var(--vault-font-mono,monospace)] tabular-nums text-[11px] text-[var(--vault-text-muted,#8f8fa6)] bg-[var(--vault-surface-base,rgba(16,17,26,0.9))] border-0 border-t border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]',

  trigGrid: 'vm-trig-grid grid grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] group-[.is-compact]/vm:grid-cols-1 gap-3.5 items-start',
  panelCard: 'vm-panel-card bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.1))] rounded-[12px] p-4 flex flex-col gap-3',
  ucShell: 'vm-uc-shell flex flex-col gap-2.5',
  ucCanvasWrap: 'vm-uc-canvas-wrap flex justify-center items-center min-h-[250px]',
  ucCanvas: 'vm-uc-canvas cursor-crosshair touch-none',
  ucControls: 'vm-uc-controls flex flex-col gap-2.5',
  ucHeader: 'vm-uc-header flex items-center justify-between gap-2 flex-wrap',
  ucAngleMain: 'vm-uc-angle-main font-[var(--vault-font-mono,monospace)] tabular-nums text-[15px] font-bold',
  ucQuad: 'vm-uc-quad text-[11.5px] text-[var(--vault-text-muted,#8f8fa6)]',
  ucSpecials: 'vm-uc-specials flex flex-wrap gap-1',
  ucPill: 'vm-uc-pill py-1 px-2 rounded-[6px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] bg-[var(--vault-surface-raised,rgba(255,255,255,0.04))] text-[var(--vault-text-secondary,#c8c8d8)] font-[var(--vault-font-mono,monospace)] text-[10.5px] cursor-pointer [&.is-active]:bg-[var(--vault-accent-primary,#8b5cf6)] [&.is-active]:border-transparent [&.is-active]:text-white',
  ucRatios: 'vm-uc-ratios grid grid-cols-[repeat(3,minmax(0,1fr))] gap-1.5',
  ucRatioCell: 'vm-uc-ratio-cell py-2 px-2.5 rounded-[9px] bg-[var(--vault-surface-raised,rgba(255,255,255,0.035))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] flex flex-col gap-0.5',
  ucRname: 'vm-uc-rname text-[10.5px] font-bold text-[var(--vault-accent-primary,#a78bfa)]',
  ucRexact: 'vm-uc-rexact font-[var(--vault-font-mono,monospace)] tabular-nums text-[13px] font-bold',
  ucRdec: 'vm-uc-rdec font-[var(--vault-font-mono,monospace)] tabular-nums text-[10.5px] text-[var(--vault-text-muted,#8f8fa6)] min-h-[13px]',

  triInputs: 'vm-tri-inputs grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2',
  field: 'vm-field flex flex-col gap-1 [&_label]:text-[11px] [&_label]:font-semibold [&_label]:text-[var(--vault-text-secondary,#9e9eb2)] [&_input]:w-full [&_input]:py-1.5 [&_input]:px-2.5 [&_input]:rounded-[8px] [&_input]:border [&_input]:border-solid [&_input]:border-[var(--vault-border-default,rgba(255,255,255,0.13))] [&_input]:bg-[var(--vault-input-bg,rgba(0,0,0,0.24))] [&_input]:text-[var(--vault-text-primary,#f4f4f7)] [&_input]:font-[var(--vault-font-mono,monospace)] [&_input]:text-[12.5px] [&_input]:outline-none [&_input:focus]:border-[var(--vault-accent-primary,#8b5cf6)] [&_textarea]:w-full [&_textarea]:py-1.5 [&_textarea]:px-2.5 [&_textarea]:rounded-[8px] [&_textarea]:border [&_textarea]:border-solid [&_textarea]:border-[var(--vault-border-default,rgba(255,255,255,0.13))] [&_textarea]:bg-[var(--vault-input-bg,rgba(0,0,0,0.24))] [&_textarea]:text-[var(--vault-text-primary,#f4f4f7)] [&_textarea]:font-[var(--vault-font-mono,monospace)] [&_textarea]:text-[12.5px] [&_textarea]:outline-none [&_textarea:focus]:border-[var(--vault-accent-primary,#8b5cf6)] [&_select]:w-full [&_select]:py-1.5 [&_select]:px-2.5 [&_select]:rounded-[8px] [&_select]:border [&_select]:border-solid [&_select]:border-[var(--vault-border-default,rgba(255,255,255,0.13))] [&_select]:bg-[var(--vault-input-bg,rgba(0,0,0,0.24))] [&_select]:text-[var(--vault-text-primary,#f4f4f7)] [&_select]:font-[var(--vault-font-mono,monospace)] [&_select]:text-[12.5px] [&_select]:outline-none [&_select:focus]:border-[var(--vault-accent-primary,#8b5cf6)]',
  triSvgWrap: 'vm-tri-svg-wrap flex justify-center bg-[var(--vault-surface-raised,rgba(255,255,255,0.025))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] rounded-[10px] p-2',

  subnav: 'vm-subnav flex gap-1.5 flex-wrap',
  statsGrid: 'vm-stats-grid grid grid-cols-[repeat(auto-fill,minmax(122px,1fr))] gap-2',
  statCell: 'vm-stat-cell py-2 px-2.5 rounded-[9px] bg-[var(--vault-surface-raised,rgba(255,255,255,0.035))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))]',
  statK: 'vm-stat-k text-[10.5px] text-[var(--vault-text-muted,#8f8fa6)] uppercase tracking-[0.05em]',
  statV: 'vm-stat-v font-[var(--vault-font-mono,monospace)] tabular-nums text-[14px] font-bold mt-0.5',

  matPair: 'vm-mat-pair grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-3',
  matGrid: 'vm-mat-grid grid gap-1.5 [&.is-2]:grid-cols-2 [&.is-3]:grid-cols-3',
  matCell: 'vm-mat-cell w-full text-center py-2 px-1 rounded-[7px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.12))] bg-[var(--vault-input-bg,rgba(0,0,0,0.24))] text-[var(--vault-text-primary,#f4f4f7)] font-[var(--vault-font-mono,monospace)] text-[13px]',
  matOut: 'vm-mat-out inline-grid gap-y-1.5 gap-x-3.5 py-2.5 px-4 border-0 border-l-[2px] border-r-[2px] border-solid border-[var(--vault-accent-primary,#8b5cf6)] rounded-[4px] font-[var(--vault-font-mono,monospace)] tabular-nums text-[14px] font-semibold text-right',

  formulaGrid: 'vm-formula-grid grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3',
  formulaCard: 'vm-formula-card py-3 px-3.5 rounded-[12px] bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] flex flex-col gap-2',
  formulaCat: 'vm-formula-cat text-[10.5px] font-bold uppercase tracking-[0.06em] text-[var(--vault-accent-primary,#a78bfa)]',
  formulaTitle: 'vm-formula-title text-[13.5px] font-bold',
  formulaExpr: 'vm-formula-expr font-[var(--vault-font-mono,monospace)] text-[12.5px] py-2 px-2.5 rounded-[8px] bg-[var(--vault-input-bg,rgba(0,0,0,0.24))] text-[var(--vault-text-primary,#f4f4f7)]',
  formulaNote: 'vm-formula-note text-[12px] text-[var(--vault-text-secondary,#9e9eb2)] leading-[1.45] flex-1',
  formulaFoot: 'vm-formula-foot flex justify-end gap-1.5 mt-1'
};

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

