const STYLE_ID = 'vault-bell-extension-styles';
export const WEEKDAYS = [
  { key: 1, short: 'Mon' },
  { key: 2, short: 'Tue' },
  { key: 3, short: 'Wed' },
  { key: 4, short: 'Thu' },
  { key: 5, short: 'Fri' }
];

function injectStyles() {
  /* Styles imported statically via CSS module */
}

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

export const VB_BELL_CLS = {
  popup: "vb-bell-popup absolute top-[88px] right-[12px] z-[220] w-[min(410px,calc(100%-24px))] max-h-[calc(100%-104px)] hidden [&.open]:flex flex-col bg-[#0e0a1a] border border-solid border-white/[0.11] rounded-[14px] shadow-[0_22px_60px_rgba(0,0,0,0.72)] text-[#f3effb] font-[-apple-system,BlinkMacSystemFont,'Segoe_UI',Roboto,sans-serif] text-[12.5px] overflow-hidden box-border [&_*,&]:box-border",
  header: 'vb-bell-header flex items-center justify-between gap-[10px] pt-[13px] px-[16px] pb-[11px] border-b border-solid border-white/[0.08] bg-[#140f24]',
  school: 'vb-bell-school text-[14px] font-bold text-white leading-[1.25] overflow-hidden text-ellipsis whitespace-nowrap',
  meta: 'vb-bell-meta mt-[2px] text-[11px] text-[#9e93b8] whitespace-nowrap overflow-hidden text-ellipsis',
  close: 'vb-bell-close flex-none w-[28px] h-[28px] border border-solid border-white/10 rounded-[7px] bg-transparent text-[#c8bfe0] cursor-pointer grid place-items-center text-[13px] hover:bg-white/[0.08] hover:text-white',
  tabs: 'vb-bell-tabs grid grid-cols-4 border-b border-solid border-white/[0.08] bg-[#110c1f]',
  tab: "vb-bell-tab relative py-[10px] px-[6px] border-0 bg-transparent text-[#9e93b8] [font:inherit] text-[12px] font-semibold cursor-pointer transition-[color,background] duration-150 hover:text-[#e9e2f8] hover:bg-white/[0.03] [&.active]:text-white after:content-[''] after:hidden [&.active]:after:block after:absolute after:left-[10px] after:right-[10px] after:bottom-0 after:h-[2px] after:bg-[#8b5cf6] after:rounded-t-[2px]",
  body: 'vb-bell-body flex-1 overflow-y-auto pt-[14px] px-[16px] pb-[16px] [scrollbar-width:thin] [scrollbar-color:rgba(139,92,246,0.35)_transparent]',
  banner: 'vb-bell-banner py-[8px] px-[11px] rounded-[8px] text-[12px] leading-[1.4] mb-[12px] border border-solid border-[rgba(139,92,246,0.35)] bg-[rgba(139,92,246,0.14)] text-[#e9ddff] [&.error]:border-[rgba(220,38,38,0.45)] [&.error]:bg-[rgba(220,38,38,0.15)] [&.error]:text-[#fecaca] [&.success]:border-[rgba(22,163,74,0.45)] [&.success]:bg-[rgba(22,163,74,0.15)] [&.success]:text-[#bbf7d0]',
  rowBetween: 'vb-bell-row-between flex items-center justify-between gap-[10px]',
  select: 'vb-bell-select bg-[#171227] border border-solid border-white/[0.14] rounded-[8px] text-white [font:inherit] text-[12.5px] py-[7px] px-[10px] outline-none focus:border-[#8b5cf6] focus:shadow-[0_0_0_2px_rgba(139,92,246,0.2)]',
  input: 'vb-bell-input w-full bg-[#171227] border border-solid border-white/[0.14] rounded-[8px] text-white [font:inherit] text-[12.5px] py-[7px] px-[10px] outline-none focus:border-[#8b5cf6] focus:shadow-[0_0_0_2px_rgba(139,92,246,0.2)]',
  hero: 'vb-bell-hero mt-[12px] py-[14px] px-0 border-t border-b border-solid border-white/[0.08]',
  statusRow: 'vb-bell-status-row flex items-center justify-between gap-[8px]',
  statusLabel: 'vb-bell-status-label flex items-center gap-[7px] text-[13px] font-semibold text-[#e9e2f8]',
  dot: 'vb-bell-dot w-[8px] h-[8px] rounded-full bg-[#64748b] flex-none [&.active]:bg-[#16a34a] [&.ending]:bg-[#d97706] [&.passing]:bg-[#d97706]',
  countdown: 'vb-bell-countdown mt-[6px] mb-[4px] font-[ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace] tabular-nums text-[36px] font-bold tracking-[-0.03em] leading-[1.1] text-white',
  caption: 'vb-bell-caption text-[12px] text-[#a99ec2]',
  progressTrack: 'vb-bell-progress-track mt-[11px] h-[3px] w-full bg-white/[0.09] rounded-full overflow-hidden',
  progressFill: 'vb-bell-progress-fill h-full w-0 bg-[#8b5cf6] transition-[width] duration-500 ease-linear',
  nextRow: 'vb-bell-next-row flex items-center justify-between gap-[8px] mt-[10px] text-[12px] text-[#c8bfe0]',
  nextLabel: 'vb-bell-next-label text-[#8c80a6]',
  table: 'vb-bell-table mt-[12px] border-t border-solid border-white/[0.08]',
  periodRow: 'vb-bell-period-row group/prow flex items-center justify-between gap-[10px] min-h-[35px] py-[6px] px-[8px] border-b border-solid border-white/[0.06] text-[12.5px] [&.is-active]:bg-[rgba(139,92,246,0.14)] [&.is-active]:border-l-2 [&.is-active]:border-l-[#8b5cf6] [&.is-active]:pl-[6px] [&.is-active]:text-white [&.is-active]:font-semibold',
  periodTime: 'vb-bell-period-time font-[ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace] tabular-nums text-[11.5px] text-[#a99ec2] whitespace-nowrap group-[.is-active]/prow:text-[#ddd6fe]',
  toggleRow: 'vb-bell-toggle-row flex items-center justify-between gap-[10px] mt-[12px] pt-[10px] text-[#b4a9cc] text-[12px] cursor-pointer [&_input]:accent-[#8b5cf6] [&_input]:cursor-pointer',
  sectionTitle: 'vb-bell-section-title text-[11px] font-bold uppercase tracking-[0.07em] text-[#968ab2] mt-[14px] mb-[8px] first:mt-0',
  btn: 'vb-bell-btn py-[7px] px-[12px] rounded-[8px] border border-solid border-white/[0.14] bg-white/5 text-[#f3effb] [font:inherit] text-[12px] font-semibold cursor-pointer whitespace-nowrap transition-[background,border-color] duration-150 hover:not-disabled:bg-white/10 hover:not-disabled:border-white/[0.24] [&.primary]:bg-[#8b5cf6] [&.primary]:border-[#8b5cf6] [&.primary]:text-white [&.primary]:hover:not-disabled:bg-[#7c3aed] [&.primary]:hover:not-disabled:border-[#7c3aed] [&.danger]:border-[rgba(220,38,38,0.45)] [&.danger]:text-[#fca5a5] [&.danger]:bg-[rgba(220,38,38,0.08)] [&.danger]:hover:not-disabled:bg-[rgba(220,38,38,0.18)] disabled:opacity-55 disabled:cursor-not-allowed',
  field: 'vb-bell-field mb-[10px] [&_label]:block [&_label]:mb-[4px] [&_label]:text-[11.5px] [&_label]:text-[#b5aad0] [&_label]:font-semibold',
  weekdays: 'vb-bell-weekdays grid grid-cols-5 gap-[6px]',
  weekdayCell: 'vb-bell-weekday-cell flex flex-col gap-[4px] [&_span]:text-[11px] [&_span]:text-[#9e93b8] [&_span]:text-center [&_span]:font-semibold [&_select]:w-full [&_select]:py-[5px] [&_select]:px-[4px] [&_select]:text-[11px]',
  editorRow: 'vb-bell-editor-row grid grid-cols-[1fr_82px_82px_26px] gap-[5px] items-center mb-[6px] [&_input]:py-[6px] [&_input]:px-[7px] [&_input]:text-[11.5px] [&_input]:min-w-0 [&_input[type=time]]:font-[ui-monospace,SFMono-Regular,Menlo,monospace] [&_input[type=time]]:tabular-nums [&_input[type=time]]:py-[5px] [&_input[type=time]]:px-[4px]',
  iconBtn: 'vb-bell-icon-btn w-[26px] h-[28px] border border-solid border-white/[0.12] rounded-[6px] bg-transparent text-[#b5aad0] cursor-pointer grid place-items-center hover:text-[#fca5a5] hover:border-[rgba(220,38,38,0.45)]',
  dirItem: 'vb-bell-dir-item flex items-center justify-between gap-[10px] py-[10px] px-0 border-b border-solid border-white/[0.08]',
  dirName: 'vb-bell-dir-name text-[13px] font-semibold text-white',
  dirSub: 'vb-bell-dir-sub mt-[2px] text-[11px] text-[#9e93b8] tabular-nums',
  skeleton: 'vb-bell-skeleton h-[44px] my-[8px] rounded-[6px] bg-white/5',
  codeBox: 'vb-bell-code-box flex items-center justify-between gap-[10px] py-[10px] px-[12px] border border-solid border-[rgba(139,92,246,0.4)] rounded-[9px] bg-[rgba(139,92,246,0.1)] my-[10px]',
  codeVal: 'vb-bell-code-val font-[ui-monospace,SFMono-Regular,Menlo,monospace] tabular-nums text-[16px] font-bold tracking-[0.08em] text-white',
  muted: 'vb-bell-muted text-[#968ab2] text-[12px] leading-[1.5]'
};

