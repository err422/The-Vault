import soundEngine from '../../core/SoundEngine.js';
import {
  DEFAULT_PRIVACY,
  normalizeBannerValue,
  computeLevelInfo,
  resolveTagObjects,
} from '../../services/SocialService.js';
import { createCrownEl, createUiIconEl, normalizeAvatarId, normalizeAvatarFrame } from '../../ui/IconRegistry.js';

const VP_CLASS_MAP = {
  'vp-root': "flex max-[680px]:flex-col h-full w-full min-h-0 min-w-0 bg-[var(--vp-bg)] text-[var(--vp-text)] font-[var(--vault-font-sans,'Plus_Jakarta_Sans',-apple-system,BlinkMacSystemFont,'Segoe_UI',sans-serif)] text-[13px] leading-[1.45] overflow-hidden box-border [&_*]:box-border [&_*::before]:box-border [&_*::after]:box-border",
  'vp-num': "tabular-nums font-[var(--vault-font-mono,'JetBrains_Mono',ui-monospace,SFMono-Regular,Menlo,monospace)]",

  'vp-sidebar': 'w-[212px] flex-[0_0_212px] max-[820px]:w-[184px] max-[820px]:basis-[184px] max-[680px]:w-full max-[680px]:basis-auto max-[680px]:border-r-0 max-[680px]:border-b max-[680px]:py-2 max-[680px]:px-3 max-[680px]:gap-2 min-h-0 bg-[var(--vp-sidebar)] border-0 border-r border-solid border-[var(--vp-border)] flex flex-col pt-[14px] px-[10px] pb-[12px] gap-[12px] overflow-y-auto',
  'vp-me-tile': 'flex max-[680px]:hidden items-center gap-[10px] py-[9px] px-[10px] rounded-[10px] bg-[var(--vp-surface-2)] border border-solid border-[var(--vp-border)] cursor-pointer text-left w-full text-inherit shrink-0 transition-[background,border-color] duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-[var(--vp-surface-hover)] hover:border-[var(--vp-border-strong)]',
  'vp-me-avatar': 'w-[38px] h-[38px] flex items-center justify-center flex-[0_0_38px] overflow-visible',
  'vp-me-meta': 'min-w-0 flex-1',
  'vp-me-handle': 'font-[650] text-[13px] whitespace-nowrap overflow-hidden text-ellipsis flex items-center gap-[5px] text-[var(--vp-text)]',
  'vp-me-sub': 'text-[11px] text-[var(--vp-muted)] whitespace-nowrap overflow-hidden text-ellipsis mt-[1px]',

  'vp-nav': 'flex flex-col max-[680px]:flex-row max-[680px]:overflow-x-auto gap-[3px] shrink-0',
  'vp-nav-btn': 'flex items-center justify-between gap-[8px] w-full max-[680px]:w-auto max-[680px]:shrink-0 h-[35px] max-[680px]:h-[32px] px-[10px] border border-solid border-transparent rounded-[8px] bg-transparent text-[var(--vp-muted)] text-[13px] font-medium font-[inherit] cursor-pointer text-left whitespace-nowrap transition-[background,color,border-color] duration-[140ms] hover:bg-[var(--vp-surface-hover)] hover:text-[var(--vp-text)] [&.active]:bg-[var(--vp-surface-2)] [&.active]:border-[var(--vp-border-strong)] [&.active]:text-[var(--vp-text)] [&.active]:font-semibold',
  'vp-nav-left': 'flex items-center gap-[9px] min-w-0',
  'vp-nav-count': 'text-[11px] font-semibold text-[var(--vp-muted)] [&.alert]:text-[#f59e0b]',

  'vp-tracker-box': 'mt-auto max-[680px]:hidden shrink-0 pt-[11px] px-[10px] pb-[2px] border-0 border-t border-solid border-[var(--vp-border)] text-[11.5px] text-[var(--vp-muted)] leading-[1.45]',
  'vp-tracker-label': 'flex items-center gap-[7px] font-semibold text-[var(--vp-text)] mb-[3px]',
  'vp-dot': 'w-[7px] h-[7px] rounded-full inline-block flex-none [&.online]:bg-[#16a34a] [&.playing]:bg-[#22c55e] [&.idle]:bg-[#d97706] [&.offline]:bg-[#64748b]',

  'vp-main': 'flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden relative bg-[var(--vp-bg)]',
  'vp-header': 'flex-none h-[50px] flex items-center justify-between gap-[14px] px-[22px] bg-[var(--vp-sidebar)] border-0 border-b border-solid border-[var(--vp-border)]',
  'vp-header-left': 'flex items-center gap-[10px] min-w-0',
  'vp-header-title': 'text-[14px] font-[650] tracking-[-0.01em] whitespace-nowrap overflow-hidden text-ellipsis',
  'vp-lookup-form': 'flex items-center gap-[6px] max-w-[300px] w-full [&_.vp-input]:flex-1 [&_.vp-input]:min-w-0 [&_.vp-input]:h-[32px]',

  'vp-body': 'flex-1 min-h-0 overflow-y-auto overflow-x-hidden block pt-[20px] px-[24px] pb-[30px]',
  'vp-stack': 'flex flex-col gap-[18px] w-full max-w-[1040px] mx-auto [&>*]:shrink-0',

  'vp-input': 'bg-[var(--vp-surface-2)] border border-solid border-[var(--vp-border-strong)] rounded-[8px] text-[var(--vp-text)] py-[7px] px-[11px] text-[12.5px] font-[inherit] outline-none transition-[border-color,background] duration-[140ms] focus:border-[var(--vp-accent)]',
  'vp-textarea': 'bg-[var(--vp-surface-2)] border border-solid border-[var(--vp-border-strong)] rounded-[8px] text-[var(--vp-text)] py-[7px] px-[11px] text-[12.5px] font-[inherit] outline-none transition-[border-color,background] duration-[140ms] focus:border-[var(--vp-accent)]',
  'vp-select': 'bg-[var(--vp-surface-2)] border border-solid border-[var(--vp-border-strong)] rounded-[8px] text-[var(--vp-text)] py-[7px] px-[11px] text-[12.5px] font-[inherit] outline-none transition-[border-color,background] duration-[140ms] focus:border-[var(--vp-accent)]',

  'vp-btn': 'inline-flex items-center justify-center gap-[6px] h-[32px] px-[12px] rounded-[8px] border border-solid border-[var(--vp-border-strong)] bg-[var(--vp-surface-2)] text-[var(--vp-text)] text-[12px] font-semibold font-[inherit] cursor-pointer whitespace-nowrap shrink-0 transition-[background,border-color,opacity,transform,filter] duration-[140ms] enabled:hover:bg-[var(--vp-surface-hover)] enabled:hover:border-[var(--vp-border-strong)] enabled:active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed [&.primary]:bg-[var(--vp-accent)] [&.primary]:border-transparent [&.primary]:text-[#ffffff] [&.primary:hover:not(:disabled)]:bg-[var(--vp-accent)] [&.primary:hover:not(:disabled)]:border-transparent [&.primary:hover:not(:disabled)]:brightness-[1.08] [&.join]:bg-[rgba(22,163,74,0.16)] [&.join]:border-[rgba(22,163,74,0.44)] [&.join]:text-[#4ade80] in-data-[theme=light]:[&.join]:bg-[rgba(22,163,74,0.12)] in-data-[theme=light]:[&.join]:text-[#15803d] [&.join:hover:not(:disabled)]:bg-[rgba(22,163,74,0.25)] [&.danger]:bg-[rgba(239,68,68,0.12)] [&.danger]:border-[rgba(239,68,68,0.36)] [&.danger]:text-[#f87171] in-data-[theme=light]:[&.danger]:text-[#dc2626] [&.danger:hover:not(:disabled)]:bg-[rgba(239,68,68,0.20)] [&.ghost]:bg-transparent [&.ghost]:border-transparent [&.ghost]:text-[var(--vp-muted)] [&.ghost:hover:not(:disabled)]:bg-[var(--vp-surface-hover)] [&.ghost:hover:not(:disabled)]:border-transparent [&.ghost:hover:not(:disabled)]:text-[var(--vp-text)] [&.sm]:h-[28px] [&.sm]:px-[10px] [&.sm]:text-[11.5px]',

  'vp-banner-notice': 'flex items-center justify-between gap-[14px] py-[13px] px-[16px] rounded-[10px] bg-[var(--vp-surface)] border border-solid border-[var(--vp-border-strong)]',
  'vp-inline-msg': 'py-[9px] px-[12px] rounded-[8px] text-[12px] border border-solid border-[var(--vp-border)] bg-[var(--vp-surface-2)] text-[var(--vp-text)] [&.error]:border-[rgba(239,68,68,0.42)] [&.error]:bg-[rgba(239,68,68,0.10)] [&.error]:text-[#fca5a5] in-data-[theme=light]:[&.error]:text-[#b91c1c] [&.success]:border-[rgba(22,163,74,0.42)] [&.success]:bg-[rgba(22,163,74,0.10)] [&.success]:text-[#86efac] in-data-[theme=light]:[&.success]:text-[#15803d]',

  'vp-section': 'rounded-[12px] border border-solid border-[var(--vp-border)] bg-[var(--vp-surface)] flex flex-col',
  'vp-section-head': 'flex items-center justify-between gap-[12px] py-[12px] px-[16px] border-0 border-b border-solid border-[var(--vp-border)] min-h-[44px]',
  'vp-section-head-right': 'flex items-center gap-[10px] shrink-0',
  'vp-section-title': 'text-[13px] font-[650] tracking-[-0.01em] text-[var(--vp-text)]',
  'vp-section-sub': 'text-[11.5px] text-[var(--vp-muted)]',
  'vp-form-pad': 'p-[16px] flex flex-col gap-[14px]',

  'vp-hero': 'rounded-[12px] border border-solid border-[var(--vp-border)] bg-[var(--vp-surface)] flex flex-col overflow-visible',
  'vp-hero-banner': 'relative h-[152px] [&.compact]:h-[104px] rounded-t-[11px] overflow-hidden bg-cover bg-center border-0 border-b border-solid border-[var(--vp-border)] [&>img.vp-banner-img]:absolute [&>img.vp-banner-img]:inset-0 [&>img.vp-banner-img]:w-full [&>img.vp-banner-img]:h-full [&>img.vp-banner-img]:object-cover [&>img.vp-banner-img]:block [&>img.vp-banner-img]:pointer-events-none',
  'vp-hero-scrim': 'absolute inset-0 [background:linear-gradient(to_top,rgba(9,10,15,0.72)_0%,rgba(9,10,15,0.18)_55%,rgba(9,10,15,0.04)_100%)] pointer-events-none',
  'vp-hero-lower': 'relative pt-0 px-[22px] pb-[18px] flex flex-col gap-[12px] [&.compact]:pt-0 [&.compact]:px-[18px] [&.compact]:pb-[14px] [&.compact]:gap-[8px]',
  'vp-hero-top-row': 'flex items-end justify-between gap-[16px] flex-wrap',
  'vp-hero-avatar-anchor': 'mt-[-44px] relative z-[2] flex items-center justify-center rounded-[20px] p-[4px] bg-[var(--vp-surface)] shadow-[0_8px_22px_rgba(0,0,0,0.34)] overflow-visible flex-none [&.compact]:mt-[-34px] [&.compact]:rounded-[16px] [&.compact]:p-[3px]',
  'vp-hero-actions': 'flex items-center gap-[8px] flex-wrap pt-[12px]',
  'vp-hero-identity': 'flex flex-col gap-[5px] min-w-0',
  'vp-name-row': 'flex items-center gap-[8px] flex-wrap',
  'vp-display-name': 'text-[21px] [&.compact]:text-[17px] font-bold tracking-[-0.025em] text-[var(--vp-text)] leading-[1.2]',
  'vp-handle-text': 'text-[12.5px] text-[var(--vp-muted)] font-medium',
  'vp-crown': 'inline-flex items-center gap-[4px] text-[11px] font-bold text-[#f59e0b]',
  'vp-status-line': 'flex items-center gap-[7px] flex-wrap text-[12.5px] text-[var(--vp-muted)]',
  'vp-bio-line': 'text-[13px] text-[var(--vp-text)] opacity-88 leading-[1.55] max-w-[68ch] mt-[2px]',

  'vp-stats-strip': 'grid grid-cols-[repeat(4,minmax(0,1fr))] max-[820px]:grid-cols-[repeat(2,minmax(0,1fr))] border-0 border-t border-solid border-[var(--vp-border)] bg-[var(--vp-surface-2)] rounded-b-[11px]',
  'vp-stat-cell': 'py-[13px] px-[18px] flex flex-col gap-[3px] min-w-0 [&:not(:first-child)]:border-l [&:not(:first-child)]:border-solid [&:not(:first-child)]:border-[var(--vp-border)] max-[820px]:[&:nth-child(3)]:border-l-0 max-[820px]:[&:nth-child(3)]:border-t max-[820px]:[&:nth-child(3)]:border-solid max-[820px]:[&:nth-child(3)]:border-[var(--vp-border)] max-[820px]:[&:nth-child(4)]:border-t max-[820px]:[&:nth-child(4)]:border-solid max-[820px]:[&:nth-child(4)]:border-[var(--vp-border)]',
  'vp-stat-label': 'text-[11px] font-medium text-[var(--vp-muted)] whitespace-nowrap overflow-hidden text-ellipsis',
  'vp-stat-value': 'text-[18px] font-bold tracking-[-0.02em] text-[var(--vp-text)] leading-[1.25]',

  'vp-empty-compact': 'flex items-center justify-between gap-[14px] py-[14px] px-[16px] flex-wrap',
  'vp-empty-compact-text': 'flex flex-col gap-[2px] min-w-0 flex-1',
  'vp-empty-compact-title': 'text-[12.5px] font-semibold text-[var(--vp-text)]',
  'vp-empty-compact-sub': 'text-[12px] text-[var(--vp-muted)]',
  'vp-empty-center': 'py-[28px] px-[20px] text-center flex flex-col items-center gap-[10px] text-[var(--vp-muted)] [&>p]:m-0 [&>p]:max-w-[44ch] [&>p]:text-[12.5px] [&>p]:leading-[1.5]',

  'vp-pinned-grid': 'grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-[10px] py-[14px] px-[16px]',
  'vp-pinned-item': 'flex items-center justify-between gap-[10px] py-[10px] px-[12px] rounded-[9px] bg-[var(--vp-surface-2)] border border-solid border-[var(--vp-border)] transition-[border-color,background] duration-[140ms] hover:border-[var(--vp-border-strong)] hover:bg-[var(--vp-surface-hover)]',
  'vp-pinned-left': 'flex items-center gap-[10px] min-w-0 flex-1',
  'vp-pinned-icon': 'w-[30px] h-[30px] rounded-[7px] bg-[var(--vp-surface)] border border-solid border-[var(--vp-border)] flex items-center justify-center flex-none text-[var(--vp-accent)]',
  'vp-pinned-info': 'min-w-0 flex-1',
  'vp-pinned-title': 'font-semibold text-[12.5px] whitespace-nowrap overflow-hidden text-ellipsis text-[var(--vp-text)]',
  'vp-pinned-meta': 'text-[11px] text-[var(--vp-muted)]',

  'vp-two-col': 'grid grid-cols-[repeat(2,minmax(0,1fr))] max-[820px]:grid-cols-1 gap-[16px] items-start',
  'vp-rank-row': 'flex items-center gap-[12px] py-[11px] px-[16px] border-0 border-b border-solid border-[var(--vp-border)] last:border-b-0 transition-[background] duration-[120ms] hover:bg-[var(--vp-surface-hover)]',
  'vp-rank-idx': 'w-[24px] text-[11.5px] font-semibold text-[var(--vp-subtle)] flex-none',
  'vp-rank-main': 'flex-1 min-w-0 flex flex-col gap-[4px]',
  'vp-rank-title': 'font-semibold text-[12.5px] whitespace-nowrap overflow-hidden text-ellipsis text-[var(--vp-text)]',
  'vp-rank-meta': 'text-[11px] text-[var(--vp-muted)] whitespace-nowrap overflow-hidden text-ellipsis',
  'vp-rank-right': 'flex items-center gap-[10px] shrink-0',
  'vp-duration': 'text-[12px] font-semibold text-[var(--vp-text)]',
  'vp-bar-track': 'h-[4px] w-full rounded-full bg-[var(--vp-surface-2)] overflow-hidden',
  'vp-bar-fill': 'h-full rounded-full bg-[var(--vp-accent)] transition-[width] duration-[220ms] ease-[cubic-bezier(0.16,1,0.3,1)]',

  'vp-badges-grid': 'grid grid-cols-[repeat(3,minmax(0,1fr))] max-[820px]:grid-cols-[repeat(2,minmax(0,1fr))] gap-[1px] bg-[var(--vp-border)] rounded-b-[11px] overflow-hidden',
  'vp-badge-cell': 'bg-[var(--vp-surface)] py-[14px] px-[16px] flex flex-col gap-[6px] [&.locked]:opacity-68',
  'vp-badge-top': 'flex items-center gap-[8px]',
  'vp-badge-icon': 'inline-flex items-center justify-center flex-none',
  'vp-badge-name': 'text-[12.5px] font-[650] text-[var(--vp-text)]',
  'vp-badge-desc': 'text-[11.5px] text-[var(--vp-muted)] leading-[1.4] flex-1',
  'vp-badge-prog': 'flex items-center justify-between text-[11px] text-[var(--vp-subtle)] mt-[2px]',

  'vp-seg-bar': 'inline-flex items-center gap-[3px] p-[3px] rounded-[9px] bg-[var(--vp-surface-2)] border border-solid border-[var(--vp-border)] shrink-0 [&.full]:flex [&.full]:w-full [&.full_.vp-seg-btn]:flex-1 [&.full_.vp-seg-btn]:h-[32px]',
  'vp-seg-btn': 'inline-flex items-center justify-center gap-[6px] h-[28px] px-[12px] border border-solid border-transparent rounded-[6px] bg-transparent text-[var(--vp-muted)] text-[12px] font-medium font-[inherit] cursor-pointer whitespace-nowrap transition-[background,color,border-color] duration-[140ms] hover:text-[var(--vp-text)] [&.active]:bg-[var(--vp-surface)] [&.active]:border-[var(--vp-border-strong)] [&.active]:text-[var(--vp-text)] [&.active]:font-semibold [&.active_.vp-seg-count]:text-[var(--vp-accent)]',
  'vp-seg-count': 'text-[11px] text-[var(--vp-subtle)]',

  'vp-friends-toolbar': 'flex items-center justify-between gap-[12px] flex-wrap',
  'vp-add-friend-inline': 'flex items-center gap-[6px] flex-1 min-w-[240px] max-w-[340px] [&_.vp-input]:flex-1 [&_.vp-input]:min-w-0 [&_.vp-input]:h-[34px] [&_.vp-btn]:h-[34px]',
  'vp-spotlight-grid': 'grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-[12px] py-[14px] px-[16px]',
  'vp-spotlight-card': 'flex items-center justify-between gap-[12px] py-[12px] px-[14px] rounded-[10px] bg-[var(--vp-surface-2)] border border-solid border-[var(--vp-border)] transition-[border-color,background] duration-[140ms] hover:border-[var(--vp-border-strong)] hover:bg-[var(--vp-surface-hover)]',

  'vp-list-row': 'flex items-center justify-between gap-[12px] py-[11px] px-[16px] border-0 border-b border-solid border-[var(--vp-border)] last:border-b-0 transition-[background] duration-[120ms] hover:bg-[var(--vp-surface-hover)]',
  'vp-friend-left': 'flex items-center gap-[12px] min-w-0 flex-1 [&.clickable]:cursor-pointer',
  'vp-avatar-sm': 'w-[38px] h-[38px] flex items-center justify-center flex-[0_0_38px] overflow-visible',
  'vp-friend-info': 'min-w-0 flex-1',
  'vp-friend-name': 'flex items-center gap-[6px] font-semibold text-[13px] text-[var(--vp-text)] flex-wrap',
  'vp-friend-act': 'flex items-center gap-[6px] text-[11.5px] text-[var(--vp-muted)] mt-[2px] whitespace-nowrap overflow-hidden text-ellipsis',
  'vp-row-actions': 'flex items-center gap-[6px] shrink-0 flex-wrap',

  'vp-lb-summary': 'flex items-center justify-between gap-[14px] py-[13px] px-[16px] rounded-[11px] border border-solid border-[var(--vp-border)] bg-[var(--vp-surface)] flex-wrap',
  'vp-podium-grid': 'grid grid-cols-[repeat(3,minmax(0,1fr))] max-[820px]:grid-cols-1 gap-[12px] items-end',
  'vp-podium-card': 'rounded-[12px] border border-solid border-[var(--vp-border)] bg-[var(--vp-surface)] p-[16px] flex flex-col items-center text-center gap-[8px] cursor-pointer transition-[transform,border-color,background] duration-[160ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-[2px] hover:border-[var(--vp-border-strong)] hover:bg-[var(--vp-surface-hover)] [&.rank-1]:pt-[20px] [&.rank-1]:px-[16px] [&.rank-1]:pb-[18px] [&.rank-1]:border-[rgba(245,158,11,0.36)] [&.rank-1]:[background:linear-gradient(180deg,rgba(245,158,11,0.08)_0%,var(--vp-surface)_58%)] [&.rank-2]:border-[rgba(148,163,184,0.28)] [&.rank-3]:border-[rgba(217,119,6,0.26)]',
  'vp-podium-rank': 'text-[11.5px] font-bold tracking-[0.02em] [&.r1]:text-[#f59e0b] [&.r2]:text-[#94a3b8] [&.r3]:text-[#d97706]',
  'vp-podium-name': 'text-[13.5px] font-[650] text-[var(--vp-text)] flex items-center justify-center gap-[5px] max-w-full',
  'vp-podium-hours': 'text-[20px] font-bold tracking-[-0.02em] text-[var(--vp-text)] mt-[2px]',
  'vp-podium-sub': 'text-[11px] text-[var(--vp-muted)] whitespace-nowrap overflow-hidden text-ellipsis max-w-full',

  'vp-table': 'w-full border-collapse [&_th]:text-left [&_th]:text-[11px] [&_th]:font-semibold [&_th]:text-[var(--vp-subtle)] [&_th]:py-[10px] [&_th]:px-[16px] [&_th]:border-0 [&_th]:border-b [&_th]:border-solid [&_th]:border-[var(--vp-border)] [&_th]:whitespace-nowrap [&_td]:py-[10px] [&_td]:px-[16px] [&_td]:border-0 [&_td]:border-b [&_td]:border-solid [&_td]:border-[var(--vp-border)] [&_td]:align-middle [&_tbody_tr]:cursor-pointer [&_tbody_tr]:transition-[background] [&_tbody_tr]:duration-[120ms] [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:hover]:bg-[var(--vp-surface-hover)] [&_tbody_tr.is-self]:bg-[rgba(139,92,246,0.08)]',
  'vp-rank-medal': 'font-bold text-[12.5px] text-[var(--vp-muted)] [&.r1]:text-[#f59e0b] [&.r2]:text-[#94a3b8] [&.r3]:text-[#d97706]',

  'vp-field-label': 'flex items-center justify-between gap-[8px] text-[12px] font-semibold text-[var(--vp-text)] mb-[6px]',
  'vp-banner-grid': 'grid grid-cols-[repeat(auto-fill,minmax(145px,1fr))] gap-[9px]',
  'vp-banner-opt': 'relative h-[58px] rounded-[9px] border border-solid border-[var(--vp-border-strong)] text-[#f8fafc] text-[11.5px] font-semibold font-[inherit] py-[8px] px-[10px] cursor-pointer flex items-end justify-between [text-shadow:0_1px_4px_rgba(0,0,0,0.75)] overflow-hidden transition-[transform,border-color,box-shadow] duration-[130ms] hover:-translate-y-[1px] hover:border-[rgba(255,255,255,0.36)] [&.selected]:border-[var(--vp-accent)] [&.selected]:shadow-[0_0_0_2px_var(--vp-accent)]',

  'vp-accent-grid': 'grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-[8px]',
  'vp-accent-opt': 'flex items-center gap-[8px] h-[36px] px-[10px] rounded-[8px] border border-solid border-[var(--vp-border)] bg-[var(--vp-surface-2)] text-[var(--vp-text)] text-[12px] font-medium font-[inherit] cursor-pointer transition-[border-color,background] duration-[140ms] hover:bg-[var(--vp-surface-hover)] [&.selected]:border-[var(--vp-accent)] [&.selected]:bg-[var(--vp-surface-hover)] [&.selected]:font-semibold',
  'vp-accent-swatch': 'w-[14px] h-[14px] rounded-full flex-none',

  'vp-toggle-row': 'flex items-center justify-between gap-[16px] py-[12px] px-0 border-0 border-b border-solid border-[var(--vp-border)] first:pt-[2px] last:border-b-0 last:pb-[2px]',
  'vp-toggle-copy': 'flex flex-col gap-[2px] min-w-0',

  'vp-switch': "relative w-[38px] h-[22px] rounded-full border border-solid border-[var(--vp-border-strong)] bg-[var(--vp-surface-2)] cursor-pointer flex-none p-0 transition-[background,border-color] duration-[150ms] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:w-[16px] after:h-[16px] after:rounded-full after:bg-[var(--vp-muted)] after:transition-[transform,background] after:duration-[160ms] after:ease-[cubic-bezier(0.16,1,0.3,1)] aria-checked:bg-[var(--vp-accent)] aria-checked:border-transparent aria-checked:after:translate-x-[16px] aria-checked:after:bg-[#ffffff]",

  'vp-save-bar': 'flex-none hidden [&.visible]:flex [&.visible]:animate-[vp-savebar-in_170ms_cubic-bezier(0.16,1,0.3,1)] items-center justify-between gap-[14px] py-[11px] px-[22px] bg-[var(--vp-sidebar)] border-0 border-t border-solid border-[var(--vp-border-strong)] shadow-[0_-8px_24px_rgba(0,0,0,0.24)] z-[5]',
  'vp-save-bar-left': 'flex items-center gap-[9px] text-[12.5px] font-medium text-[var(--vp-text)]',
  'vp-save-bar-actions': 'flex items-center gap-[8px]'
};

export function vpCls(className) {
  if (!className) return '';
  const tokens = String(className).trim().split(/\s+/).filter(Boolean);
  const out = [...tokens];
  for (const t of tokens) {
    if (VP_CLASS_MAP[t]) out.push(VP_CLASS_MAP[t]);
  }
  return out.join(' ');
}

export function clickSfx() {
  try { soundEngine.playClick(); } catch {}
}

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = vpCls(className);
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

export function createVaultPlusCrown() {
  const crown = el('span', 'vp-crown');
  crown.append(createCrownEl({ size: 12 }), el('span', '', 'Vault+'));
  crown.title = 'Verified Vault+ Member';
  return crown;
}

const TAG_TONE_CLASSES = {
  violet:  'bg-violet-500/20 text-violet-200 border-violet-400/35',
  cyan:    'bg-cyan-500/20 text-cyan-200 border-cyan-400/35',
  emerald: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35',
  slate:   'bg-slate-500/20 text-slate-200 border-slate-400/35',
  indigo:  'bg-indigo-500/20 text-indigo-200 border-indigo-400/35',
  amber:   'bg-amber-500/20 text-amber-200 border-amber-400/35',
  gold:    'bg-yellow-500/25 text-yellow-200 border-yellow-400/50',
  holo:    'bg-fuchsia-500/25 text-fuchsia-100 border-cyan-400/45',
  crimson: 'bg-rose-500/25 text-rose-100 border-rose-400/55',
  matrix:  'bg-emerald-500/25 text-emerald-200 border-emerald-400/60',
  prism:   'bg-sky-500/25 text-cyan-100 border-fuchsia-400/55',
};

export function createTagPillsEl(tagIds = [], crewTag = '', maxTags = 3) {
  const wrap = document.createElement('span');
  wrap.className = 'inline-flex items-center gap-1 flex-wrap';
  if (crewTag) {
    const crew = document.createElement('span');
    crew.className = 'inline-flex items-center px-1.5 py-[1px] rounded text-[10px] font-bold tracking-[0.04em] border border-solid border-[var(--vp-border-strong,rgba(255,255,255,0.2))] bg-[var(--vp-surface-2,rgba(255,255,255,0.1))] text-[var(--vp-text,#f4f4f7)] font-mono';
    crew.textContent = `[${crewTag}]`;
    wrap.appendChild(crew);
  }
  for (const tag of resolveTagObjects(tagIds).slice(0, maxTags)) {
    const pill = document.createElement('span');
    pill.className = `inline-flex items-center px-1.5 py-[1px] rounded text-[9.5px] font-bold tracking-[0.05em] border border-solid ${TAG_TONE_CLASSES[tag.tone] || TAG_TONE_CLASSES.slate}`;
    pill.textContent = tag.label;
    wrap.appendChild(pill);
  }
  return wrap;
}

export function createLevelBadgeEl(xp = 0, rebirths = 0) {
  const info = computeLevelInfo(xp, rebirths);
  const badge = document.createElement('span');
  badge.className = 'inline-flex items-center gap-1 px-1.5 py-[1px] rounded text-[10px] font-bold font-mono border border-solid border-[var(--vp-border-strong,rgba(255,255,255,0.15))] bg-[var(--vp-surface-2,rgba(255,255,255,0.06))] text-[var(--vp-text,#d8d8ec)]';
  badge.textContent = info.rebirths > 0 ? `★${info.rebirths} Lv.${info.level}` : `Lv.${info.level}`;
  badge.title = info.rebirths > 0 ? `Rebirth ${info.rebirths} · Level ${info.level} (${info.xp} XP)` : `Level ${info.level} (${info.xp} XP)`;
  return badge;
}

export function createReigningChampBadge() {
  const badge = document.createElement('span');
  badge.className = 'inline-flex items-center gap-1 px-1.5 py-[1px] rounded text-[9.5px] font-bold tracking-[0.04em] border border-solid border-yellow-400/55 bg-yellow-500/20 text-yellow-200 in-data-[theme=light]:text-amber-700';
  badge.append(createUiIconEl('crown', { size: 11 }), document.createTextNode('REIGNING CHAMP'));
  badge.title = 'Last week\'s #1 Global Weekly Champion';
  return badge;
}

export function isDraftDirty(draft, savedProfile) {
  if (!draft || !savedProfile) return false;
  if ((draft.displayName || '').trim() !== (savedProfile.displayName || savedProfile.username || '').trim()) return true;
  if ((draft.customStatus || '').trim() !== (savedProfile.customStatus || '').trim()) return true;
  if ((draft.bio || '').trim() !== (savedProfile.bio || '').trim()) return true;
  if (normalizeAvatarId(draft.avatar) !== normalizeAvatarId(savedProfile.avatar)) return true;
  if (normalizeAvatarFrame(draft.avatarFrame) !== normalizeAvatarFrame(savedProfile.avatarFrame)) return true;
  if (normalizeBannerValue(draft.banner) !== normalizeBannerValue(savedProfile.banner)) return true;
  if ((draft.accentColor || '#8b5cf6').toLowerCase() !== (savedProfile.accentColor || '#8b5cf6').toLowerCase()) return true;
  if ((draft.nameColor || 'default') !== (savedProfile.nameColor || 'default')) return true;
  if ((draft.title || 'none') !== (savedProfile.title || 'none')) return true;
  if ((draft.cardEffect || 'none') !== (savedProfile.cardEffect || 'none')) return true;
  if ((draft.crewTag || '') !== (savedProfile.crewTag || '')) return true;
  if ((draft.tags || []).join(',') !== (savedProfile.tags || []).join(',')) return true;

  const dp = draft.privacy || DEFAULT_PRIVACY;
  const sp = savedProfile.privacy || DEFAULT_PRIVACY;
  if (dp.profileVisibility !== sp.profileVisibility) return true;
  if (dp.showNowPlaying !== sp.showNowPlaying) return true;
  if (Boolean(dp.allowJoin) !== Boolean(sp.allowJoin)) return true;
  if (Boolean(dp.showSites) !== Boolean(sp.showSites)) return true;
  if (Boolean(dp.showOnLeaderboard !== false) !== Boolean(sp.showOnLeaderboard !== false)) return true;

  const dPins = (draft.pinnedItems || []).map(p => p.url).join('|');
  const sPins = (savedProfile.pinnedItems || []).map(p => p.url).join('|');
  if (dPins !== sPins) return true;

  return false;
}
