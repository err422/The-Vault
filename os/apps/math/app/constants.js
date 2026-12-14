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

export const VM_CLS = {
  root: 'vm-root group/vm flex flex-col h-full w-full bg-[var(--vault-window-content-bg,#0d111a)] text-[var(--vault-text-primary,#f1f5f9)] font-[var(--vault-font-sans,system-ui,-apple-system,sans-serif)] text-[13px] overflow-hidden select-text [&_*]:box-border',
  mono: 'vm-mono font-[var(--vault-font-mono,ui-monospace,SFMono-Regular,Menlo,monospace)] tabular-nums',

  topbar: 'vm-topbar flex items-center justify-between gap-[10px] py-[8px] px-[12px] bg-[var(--vault-surface-base,#111827)] border-0 border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] shrink-0 select-none group-[.is-compact]/vm:flex-wrap group-[.is-compact]/vm:py-[6px] group-[.is-compact]/vm:px-[8px] group-[.is-compact]/vm:gap-[6px]',
  tabs: 'vm-tabs flex items-center gap-[2px] bg-[var(--vault-input-bg,rgba(255,255,255,0.04))] p-[3px] rounded-[8px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]',
  tab: 'vm-tab inline-flex items-center gap-[6px] py-[5px] px-[11px] border-none bg-transparent text-[var(--vault-text-secondary,#94a3b8)] text-[12.5px] font-medium rounded-[6px] cursor-pointer transition-[background,color] duration-[140ms] ease-out whitespace-nowrap hover:text-[var(--vault-text-primary,#fff)] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.05))] [&.is-active]:bg-[var(--vault-accent-primary,#6366f1)] [&.is-active]:text-[#ffffff] [&.is-active]:font-semibold group-[.is-compact]/vm:py-[4px] group-[.is-compact]/vm:px-[8px] group-[.is-compact]/vm:text-[11.5px]',
  topbarRight: 'vm-topbar-right flex items-center gap-[6px] shrink-0',
  seg: 'vm-seg inline-flex bg-[var(--vault-input-bg,rgba(255,255,255,0.04))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] rounded-[7px] p-[2px] [&_button]:border-none [&_button]:bg-transparent [&_button]:text-[var(--vault-text-secondary,#94a3b8)] [&_button]:text-[11px] [&_button]:font-semibold [&_button]:py-[4px] [&_button]:px-[8px] [&_button]:rounded-[5px] [&_button]:cursor-pointer [&_button.is-active]:bg-[var(--vault-accent-soft,rgba(99,102,241,0.2))] [&_button.is-active]:text-[var(--vault-accent-primary,#818cf8)]',
  topBtn: 'vm-top-btn inline-flex items-center gap-[5px] py-[5px] px-[9px] rounded-[7px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] bg-[var(--vault-input-bg,rgba(255,255,255,0.04))] text-[var(--vault-text-secondary,#cbd5e1)] text-[11.5px] font-medium cursor-pointer transition-[background,color,border-color] duration-[140ms] ease-out hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.08))] hover:text-[var(--vault-text-primary,#fff)] [&.is-active]:border-[var(--vault-accent-border,rgba(99,102,241,0.45))] [&.is-active]:bg-[var(--vault-accent-soft,rgba(99,102,241,0.16))] [&.is-active]:text-[var(--vault-accent-primary,#818cf8)]',

  body: 'vm-body flex flex-1 min-h-0 relative overflow-hidden',
  main: 'vm-main flex-1 min-w-0 flex flex-col overflow-hidden',
  pane: 'vm-pane hidden [&.is-active]:flex [&.is-active]:flex-col [&.is-active]:gap-[12px] flex-1 min-h-0 overflow-y-auto py-[14px] px-[16px]',
  paneGraph: 'vm-pane vm-pane-graph hidden [&.is-active]:flex [&.is-active]:flex-col [&.is-active]:gap-[12px] flex-1 min-h-0 p-0 overflow-hidden',

  history: 'vm-history w-[248px] shrink-0 bg-[var(--vault-surface-base,#111827)] border-0 border-l border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] flex flex-col min-h-0 [&.is-hidden]:hidden group-[.is-compact]/vm:absolute group-[.is-compact]/vm:right-0 group-[.is-compact]/vm:top-0 group-[.is-compact]/vm:bottom-0 group-[.is-compact]/vm:z-[20] group-[.is-compact]/vm:shadow-[-8px_0_24px_rgba(0,0,0,0.35)]',
  historyHead: 'vm-history-head flex items-center justify-between py-[10px] px-[12px] border-0 border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]',
  secLabel: 'vm-sec-label text-[11px] font-bold tracking-[0.06em] uppercase text-[var(--vault-text-muted,#64748b)]',
  ansBar: 'vm-ans-bar flex items-center justify-between py-[7px] px-[12px] border-0 border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] bg-[var(--vault-input-bg,rgba(255,255,255,0.025))] text-[12px]',
  historyList: 'vm-history-list flex-1 overflow-y-auto p-[8px] flex flex-col gap-[6px]',
  histItem: 'vm-hist-item py-[8px] px-[10px] rounded-[8px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] cursor-pointer transition-[border-color,background] duration-[140ms] ease-out hover:border-[var(--vault-accent-border,rgba(99,102,241,0.45))] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.06))] [&.is-pinned]:border-[var(--vault-accent-border,rgba(99,102,241,0.4))]',
  histTop: 'vm-hist-top flex items-center justify-between gap-[6px] mb-[3px]',
  histMeta: 'vm-hist-meta text-[10.5px] text-[var(--vault-text-muted,#64748b)] uppercase tracking-[0.04em]',
  histExpr: 'vm-hist-expr font-[var(--vault-font-mono,monospace)] text-[11.5px] text-[var(--vault-text-secondary,#cbd5e1)] whitespace-nowrap overflow-hidden text-ellipsis',
  histAns: 'vm-hist-ans font-[var(--vault-font-mono,monospace)] text-[12.5px] font-semibold text-[var(--vault-text-primary,#f8fafc)] mt-[2px] whitespace-nowrap overflow-hidden text-ellipsis',
  pinBtn: 'vm-pin-btn border-none bg-transparent text-[var(--vault-text-muted,#64748b)] cursor-pointer text-[11px] py-[1px] px-[5px] rounded-[4px] hover:text-[var(--vault-accent-primary,#818cf8)] [&.is-pinned]:text-[var(--vault-accent-primary,#818cf8)]',

  miniBtn: 'vm-mini-btn border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.1))] bg-[var(--vault-input-bg,rgba(255,255,255,0.04))] text-[var(--vault-text-secondary,#cbd5e1)] text-[11.5px] font-medium py-[4px] px-[9px] rounded-[6px] cursor-pointer transition-[background,color,border-color] duration-[120ms] ease-out whitespace-nowrap hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.09))] hover:text-[var(--vault-text-primary,#fff)] [&.is-active]:bg-[var(--vault-accent-primary,#6366f1)] [&.is-active]:border-transparent [&.is-active]:text-[#ffffff] [&.is-copied]:bg-[#10b981] [&.is-copied]:border-transparent [&.is-copied]:text-[#ffffff]',
  miniBtnAccent: 'vm-mini-btn vm-accent-btn border border-solid border-transparent bg-[var(--vault-accent-primary,#6366f1)] text-[#ffffff] text-[11.5px] font-medium py-[4px] px-[9px] rounded-[6px] cursor-pointer transition-[background,color,border-color,filter] duration-[120ms] ease-out whitespace-nowrap hover:brightness-[1.08] [&.is-copied]:bg-[#10b981] [&.is-copied]:border-transparent [&.is-copied]:text-[#ffffff]',
  primaryBtn: 'vm-primary-btn py-[9px] px-[18px] rounded-[8px] border-none bg-[var(--vault-accent-primary,#6366f1)] text-[#ffffff] font-semibold text-[13px] cursor-pointer transition-[filter,transform] duration-[130ms] ease-out whitespace-nowrap hover:brightness-[1.08] active:scale-[0.98]',

  modeStrip: 'vm-mode-strip flex flex-wrap gap-[4px]',
  modeBtn: 'vm-mode-btn border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] text-[var(--vault-text-secondary,#94a3b8)] text-[11.5px] font-medium py-[5px] px-[10px] rounded-[6px] cursor-pointer transition-all duration-[120ms] ease-out hover:text-[var(--vault-text-primary,#fff)] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.07))] [&.is-active]:bg-[var(--vault-accent-soft,rgba(99,102,241,0.18))] [&.is-active]:border-[var(--vault-accent-border,rgba(99,102,241,0.5))] [&.is-active]:text-[var(--vault-accent-primary,#818cf8)] [&.is-active]:font-semibold',

  solverBox: 'vm-solver-box bg-[var(--vault-surface-base,#111827)] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.12))] rounded-[11px] p-[12px] flex flex-col gap-[9px]',
  inputRow: 'vm-input-row flex gap-[8px] items-stretch',
  exprInput: 'vm-expr-input flex-1 min-w-0 py-[10px] px-[12px] rounded-[8px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.14))] bg-[var(--vault-input-bg,rgba(0,0,0,0.22))] text-[var(--vault-text-primary,#fff)] font-[var(--vault-font-mono,monospace)] text-[15px] outline-none focus:border-[var(--vault-accent-primary,#6366f1)] focus:shadow-[0_0_0_2px_var(--vault-accent-soft,rgba(99,102,241,0.2))]',
  subopts: 'vm-subopts flex flex-wrap gap-[10px] items-center pt-[2px] text-[12px] text-[var(--vault-text-secondary,#94a3b8)] [&_label]:inline-flex [&_label]:items-center [&_label]:gap-[6px]',
  smallIn: 'vm-small-in w-[78px] py-[4px] px-[7px] rounded-[6px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.13))] bg-[var(--vault-input-bg,rgba(0,0,0,0.2))] text-[var(--vault-text-primary,#fff)] font-[var(--vault-font-mono,monospace)] text-[12px]',
  previewBar: 'vm-preview-bar flex items-center justify-between gap-[10px] min-h-[22px] text-[12px] text-[var(--vault-text-secondary,#94a3b8)]',
  previewMath: 'vm-preview-math font-[var(--vault-font-mono,monospace)] text-[var(--vault-text-primary,#e2e8f0)] text-[13px] overflow-hidden text-ellipsis whitespace-nowrap',
  hintLine: 'vm-hint-line text-[11.5px] text-[var(--vault-accent-primary,#818cf8)]',

  resultCard: 'vm-result-card bg-[var(--vault-surface-base,#111827)] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.12))] [&.is-error]:border-[rgba(244,63,94,0.45)] rounded-[11px] py-[14px] px-[16px] flex flex-col gap-[10px]',
  resultHead: 'vm-result-head flex items-center justify-between flex-wrap gap-[8px]',
  resultTitle: 'vm-result-title text-[12px] font-bold tracking-[0.04em] uppercase text-[var(--vault-text-muted,#94a3b8)]',
  resultActions: 'vm-result-actions flex flex-wrap items-center gap-[6px]',
  answerValue: 'vm-answer-value font-[var(--vault-font-mono,monospace)] tabular-nums text-[20px] font-bold text-[var(--vault-text-primary,#ffffff)] leading-[1.45] whitespace-pre-wrap break-words py-[4px] px-0',
  quip: 'vm-quip text-[12px] italic text-[var(--vault-text-secondary,#94a3b8)] border-0 border-l-[2px] border-solid border-[var(--vault-accent-primary,#6366f1)] pl-[9px]',
  stepsWrap: 'vm-steps-wrap border-0 border-t border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] pt-[10px] flex flex-col gap-[8px]',
  stepRow: 'vm-step-row flex gap-[10px] py-[8px] px-[10px] rounded-[8px] bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.06))]',
  stepNum: 'vm-step-num w-[20px] h-[20px] rounded-full bg-[var(--vault-accent-soft,rgba(99,102,241,0.2))] text-[var(--vault-accent-primary,#818cf8)] text-[11px] font-bold flex items-center justify-center shrink-0 mt-[1px]',
  stepRule: 'vm-step-rule text-[11.5px] font-bold text-[var(--vault-text-primary,#e2e8f0)] mb-[2px]',
  stepDetail: 'vm-step-detail font-[var(--vault-font-mono,monospace)] text-[12px] text-[var(--vault-text-secondary,#cbd5e1)] break-words',

  emptyCard: 'vm-empty-card p-[16px] rounded-[11px] border border-dashed border-[var(--vault-border-default,rgba(255,255,255,0.14))] bg-[var(--vault-card-bg,rgba(255,255,255,0.02))] flex flex-col gap-[10px]',
  examplesGrid: 'vm-examples-grid flex flex-wrap gap-[6px]',

  keypadBox: 'vm-keypad-box bg-[var(--vault-surface-base,#111827)] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] rounded-[10px] py-[10px] px-[12px] flex flex-col gap-[8px] select-none',
  keypadHead: 'vm-keypad-head flex items-center justify-between gap-[8px]',
  keypadGrid: 'vm-keypad-grid grid grid-cols-[repeat(8,minmax(0,1fr))] group-[.is-compact]/vm:grid-cols-[repeat(4,minmax(0,1fr))] gap-[5px]',
  keyBtn: 'vm-key-btn py-[7px] px-[4px] rounded-[6px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] bg-[var(--vault-card-bg,rgba(255,255,255,0.04))] text-[var(--vault-text-primary,#f1f5f9)] font-[var(--vault-font-mono,monospace)] text-[12px] font-medium cursor-pointer transition-[background,border-color] duration-[100ms] ease-out hover:bg-[var(--vault-accent-soft,rgba(99,102,241,0.18))] hover:border-[var(--vault-accent-border,rgba(99,102,241,0.45))]',

  graphShell: 'vm-graph-shell flex flex-1 min-h-0 h-full group-[.is-compact]/vm:flex-col',
  graphSidebar: 'vm-graph-sidebar w-[264px] shrink-0 bg-[var(--vault-surface-base,#111827)] border-0 border-r border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] p-[10px] overflow-y-auto flex flex-col gap-[12px] group-[.is-compact]/vm:w-full group-[.is-compact]/vm:max-h-[195px] group-[.is-compact]/vm:border-r-0 group-[.is-compact]/vm:border-b',
  graphSecHead: 'vm-graph-sec-head flex items-center justify-between mb-[4px]',
  curveList: 'vm-curve-list flex flex-col gap-[7px]',
  curveCard: 'vm-curve-card p-[8px] rounded-[8px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] [&.is-selected]:border-[var(--vault-accent-border,rgba(99,102,241,0.55))] bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] flex flex-col gap-[6px]',
  curveTop: 'vm-curve-top flex items-center gap-[6px]',
  curveSwatch: 'vm-curve-swatch w-[14px] h-[14px] p-0 rounded-full border-[2px] border-solid border-[var(--swatch)] bg-[var(--swatch)] [&.is-off]:bg-transparent [&.is-off]:opacity-50 cursor-pointer shrink-0',
  curveType: 'vm-curve-type flex-1 bg-[var(--vault-input-bg,rgba(0,0,0,0.2))] text-[var(--vault-text-secondary,#cbd5e1)] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.1))] rounded-[5px] text-[11px] py-[2px] px-[5px]',
  iconX: 'vm-icon-x border-none bg-transparent text-[var(--vault-text-muted,#64748b)] text-[15px] cursor-pointer leading-none py-0 px-[4px] hover:text-[#f43f5e]',
  curveInputRow: 'vm-curve-input-row flex items-center gap-[5px]',
  curvePrefix: 'vm-curve-prefix font-[var(--vault-font-mono,monospace)] text-[11.5px] text-[var(--vault-text-muted,#94a3b8)] whitespace-nowrap',
  curveInput: 'vm-curve-input flex-1 min-w-0 py-[5px] px-[7px] rounded-[6px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.1))] bg-[var(--vault-input-bg,rgba(0,0,0,0.22))] text-[var(--vault-text-primary,#fff)] font-[var(--vault-font-mono,monospace)] text-[12px] outline-none focus:border-[var(--vault-accent-primary,#6366f1)]',
  curveErr: 'vm-curve-err text-[11px] text-[#fb7185]',
  sliderList: 'vm-slider-list flex flex-col gap-[7px]',
  sliderCard: 'vm-slider-card py-[7px] px-[8px] rounded-[7px] bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] flex flex-col gap-[5px]',
  sliderTop: 'vm-slider-top flex items-center justify-between text-[12px]',
  range: 'vm-range w-full accent-[var(--vault-accent-primary,#6366f1)] cursor-pointer',
  calcToggles: 'vm-calc-toggles flex flex-col gap-[6px]',
  checkRow: 'vm-check-row inline-flex items-center gap-[6px] text-[12px] text-[var(--vault-text-secondary,#cbd5e1)] cursor-pointer [&_input]:accent-[var(--vault-accent-primary,#6366f1)]',
  subBox: 'vm-sub-box py-[7px] px-[8px] rounded-[7px] bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] flex flex-col gap-[5px]',
  inlinePair: 'vm-inline-pair flex items-center gap-[8px] flex-wrap text-[11.5px] [&_label]:inline-flex [&_label]:items-center [&_label]:gap-[4px] [&_label]:text-[var(--vault-text-secondary,#94a3b8)]',
  numIn: 'vm-num-in w-[62px] py-[3px] px-[5px] rounded-[5px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.12))] bg-[var(--vault-input-bg,rgba(0,0,0,0.22))] text-[var(--vault-text-primary,#fff)] font-[var(--vault-font-mono,monospace)] text-[11.5px]',
  monoReadout: 'vm-mono-readout font-[var(--vault-font-mono,monospace)] text-[11.5px] text-[var(--vault-text-primary,#e2e8f0)]',
  tinyNote: 'vm-tiny-note text-[10.5px] text-[var(--vault-text-muted,#64748b)]',

  graphStage: 'vm-graph-stage flex-1 min-w-0 flex flex-col relative',
  graphToolbar: 'vm-graph-toolbar flex items-center justify-between py-[7px] px-[10px] bg-[var(--vault-surface-base,#111827)] border-0 border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]',
  graphToolGroup: 'vm-graph-tool-group flex gap-[5px]',
  canvasFrame: 'vm-canvas-frame flex-1 min-h-[220px] relative overflow-hidden',
  graphCanvas: 'vm-graph-canvas block cursor-grab active:cursor-grabbing touch-none',
  graphStatus: 'vm-graph-status py-[5px] px-[10px] font-[var(--vault-font-mono,monospace)] text-[11px] text-[var(--vault-text-muted,#94a3b8)] bg-[var(--vault-surface-base,#111827)] border-0 border-t border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]',

  trigGrid: 'vm-trig-grid grid grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] group-[.is-compact]/vm:grid-cols-1 gap-[14px] items-start',
  panelCard: 'vm-panel-card bg-[var(--vault-surface-base,#111827)] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.1))] rounded-[11px] p-[14px] flex flex-col gap-[10px]',
  ucShell: 'vm-uc-shell flex flex-col gap-[10px]',
  ucCanvasWrap: 'vm-uc-canvas-wrap flex justify-center items-center min-h-[250px]',
  ucCanvas: 'vm-uc-canvas cursor-crosshair touch-none',
  ucControls: 'vm-uc-controls flex flex-col gap-[9px]',
  ucHeader: 'vm-uc-header flex items-center justify-between gap-[8px] flex-wrap',
  ucAngleMain: 'vm-uc-angle-main font-[var(--vault-font-mono,monospace)] text-[15px] font-bold',
  ucQuad: 'vm-uc-quad text-[11.5px] text-[var(--vault-text-muted,#94a3b8)]',
  ucSpecials: 'vm-uc-specials flex flex-wrap gap-[4px]',
  ucPill: 'vm-uc-pill py-[3px] px-[6px] rounded-[5px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] text-[var(--vault-text-secondary,#cbd5e1)] font-[var(--vault-font-mono,monospace)] text-[10.5px] cursor-pointer [&.is-active]:bg-[var(--vault-accent-primary,#6366f1)] [&.is-active]:border-transparent [&.is-active]:text-[#ffffff]',
  ucRatios: 'vm-uc-ratios grid grid-cols-[repeat(3,minmax(0,1fr))] gap-[6px]',
  ucRatioCell: 'vm-uc-ratio-cell py-[7px] px-[8px] rounded-[7px] bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] flex flex-col gap-[1px]',
  ucRname: 'vm-uc-rname text-[10.5px] font-bold',
  ucRexact: 'vm-uc-rexact font-[var(--vault-font-mono,monospace)] text-[13px] font-bold',
  ucRdec: 'vm-uc-rdec font-[var(--vault-font-mono,monospace)] text-[10.5px] text-[var(--vault-text-muted,#64748b)] min-h-[13px]',

  triInputs: 'vm-tri-inputs grid grid-cols-[repeat(3,minmax(0,1fr))] gap-[8px]',
  field: 'vm-field flex flex-col gap-[3px] [&_label]:text-[11px] [&_label]:font-semibold [&_label]:text-[var(--vault-text-secondary,#94a3b8)] [&_input]:w-full [&_input]:py-[6px] [&_input]:px-[8px] [&_input]:rounded-[7px] [&_input]:border [&_input]:border-solid [&_input]:border-[var(--vault-border-default,rgba(255,255,255,0.13))] [&_input]:bg-[var(--vault-input-bg,rgba(0,0,0,0.22))] [&_input]:text-[var(--vault-text-primary,#fff)] [&_input]:font-[var(--vault-font-mono,monospace)] [&_input]:text-[12.5px] [&_input]:outline-none [&_input:focus]:border-[var(--vault-accent-primary,#6366f1)] [&_textarea]:w-full [&_textarea]:py-[6px] [&_textarea]:px-[8px] [&_textarea]:rounded-[7px] [&_textarea]:border [&_textarea]:border-solid [&_textarea]:border-[var(--vault-border-default,rgba(255,255,255,0.13))] [&_textarea]:bg-[var(--vault-input-bg,rgba(0,0,0,0.22))] [&_textarea]:text-[var(--vault-text-primary,#fff)] [&_textarea]:font-[var(--vault-font-mono,monospace)] [&_textarea]:text-[12.5px] [&_textarea]:outline-none [&_textarea:focus]:border-[var(--vault-accent-primary,#6366f1)] [&_select]:w-full [&_select]:py-[6px] [&_select]:px-[8px] [&_select]:rounded-[7px] [&_select]:border [&_select]:border-solid [&_select]:border-[var(--vault-border-default,rgba(255,255,255,0.13))] [&_select]:bg-[var(--vault-input-bg,rgba(0,0,0,0.22))] [&_select]:text-[var(--vault-text-primary,#fff)] [&_select]:font-[var(--vault-font-mono,monospace)] [&_select]:text-[12.5px] [&_select]:outline-none [&_select:focus]:border-[var(--vault-accent-primary,#6366f1)]',
  triSvgWrap: 'vm-tri-svg-wrap flex justify-center bg-[var(--vault-card-bg,rgba(255,255,255,0.025))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] rounded-[9px] p-[6px]',

  subnav: 'vm-subnav flex gap-[6px] flex-wrap',
  statsGrid: 'vm-stats-grid grid grid-cols-[repeat(auto-fill,minmax(122px,1fr))] gap-[7px]',
  statCell: 'vm-stat-cell py-[8px] px-[10px] rounded-[8px] bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))]',
  statK: 'vm-stat-k text-[10.5px] text-[var(--vault-text-muted,#94a3b8)] uppercase tracking-[0.04em]',
  statV: 'vm-stat-v font-[var(--vault-font-mono,monospace)] text-[14px] font-bold mt-[2px]',

  matPair: 'vm-mat-pair grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-[12px]',
  matGrid: 'vm-mat-grid grid gap-[5px] [&.is-2]:grid-cols-2 [&.is-3]:grid-cols-3',
  matCell: 'vm-mat-cell w-full text-center py-[7px] px-[4px] rounded-[6px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.12))] bg-[var(--vault-input-bg,rgba(0,0,0,0.22))] text-[var(--vault-text-primary,#fff)] font-[var(--vault-font-mono,monospace)] text-[13px]',
  matOut: 'vm-mat-out inline-grid gap-y-[6px] gap-x-[14px] py-[10px] px-[16px] border-0 border-l-[2px] border-r-[2px] border-solid border-[var(--vault-text-primary,#e2e8f0)] rounded-[4px] font-[var(--vault-font-mono,monospace)] text-[14px] font-semibold text-right',

  formulaGrid: 'vm-formula-grid grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-[10px]',
  formulaCard: 'vm-formula-card py-[12px] px-[14px] rounded-[10px] bg-[var(--vault-surface-base,#111827)] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] flex flex-col gap-[6px]',
  formulaCat: 'vm-formula-cat text-[10.5px] font-bold uppercase tracking-[0.05em] text-[var(--vault-accent-primary,#818cf8)]',
  formulaTitle: 'vm-formula-title text-[13.5px] font-bold',
  formulaExpr: 'vm-formula-expr font-[var(--vault-font-mono,monospace)] text-[12.5px] py-[7px] px-[9px] rounded-[7px] bg-[var(--vault-card-bg,rgba(255,255,255,0.035))] text-[var(--vault-text-primary,#f8fafc)]',
  formulaNote: 'vm-formula-note text-[12px] text-[var(--vault-text-secondary,#94a3b8)] leading-[1.4] flex-1',
  formulaFoot: 'vm-formula-foot flex justify-end gap-[6px] mt-[4px]'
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

