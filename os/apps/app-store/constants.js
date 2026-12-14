import { getUiIconSvg } from '../../ui/IconRegistry.js';

export const HERO_IMG = '/src/assets/images/store_hero_originals_1796778261965.jpg';
export const CARD_FOCUS_IMG = '/src/assets/images/store_card_focus_studio_1796778262444.jpg';
export const CARD_WEBAPPS_IMG = '/src/assets/images/store_card_web_apps_1796778263211.jpg';
export const CARD_ARCADE_IMG = '/src/assets/images/store_card_arcade_picks_1796778262923.jpg';

export const NAV_ITEMS = [
  { id: 'today',     label: 'Today',      icon: 'sparkles' },
  { id: 'discover',  label: 'Discover',   icon: 'compass' },
  { id: 'mini-apps', label: 'Mini-Apps',  icon: 'layers' },
  { id: 'web-apps',  label: 'Web Apps',   icon: 'globe' },
  { id: 'games',     label: 'Activity Hub', icon: 'layers' },
  { id: 'create',    label: 'Create App', icon: 'plus-circle' },
  { id: 'library',   label: 'Library',    icon: 'grid' }
];

export const BUILDER_GLYPHS = [
  'globe', 'play', 'music', 'message', 'book', 'code',
  'sparkles', 'rocket', 'compass', 'video', 'layers', 'gamepad'
];

export const BUILDER_ACCENTS = [
  '#3b82f6', '#8b5cf6', '#ec4899', '#ef4444',
  '#f97316', '#22c55e', '#14b8a6', '#eab308'
];

export const BUILDER_CATEGORIES = [
  'Web Apps', 'Productivity', 'Entertainment', 'Social', 'Education', 'Creative', 'Developer', 'Utilities'
];

export const AS_CLS = {
  root: "vas-root relative h-full w-full flex bg-[var(--vault-window-content-bg,#09090d)] text-[var(--vault-text-primary,#f4f4f7)] font-[var(--vault-font-sans,-apple-system,BlinkMacSystemFont,'Inter',sans-serif)] overflow-hidden box-border max-[720px]:flex-col",
  sidebar: 'vas-sidebar w-[224px] shrink-0 flex flex-col bg-[var(--vault-surface-base,#0e0e15)] border-r border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] pt-[16px] px-[12px] pb-[14px] gap-[14px] overflow-y-auto box-border max-[720px]:w-full max-[720px]:border-r-0 max-[720px]:border-b max-[720px]:border-[var(--vault-border-subtle)] max-[720px]:py-[10px] max-[720px]:px-[12px] max-[720px]:gap-[10px]',
  brand: 'vas-brand flex items-center gap-[9px] py-[2px] px-[6px] max-[720px]:hidden',
  brandTitle: 'vas-brand-title text-[14px] font-bold tracking-[-0.02em] text-[var(--vault-text-primary,#f8fafc)]',
  brandSub: 'vas-brand-sub text-[10.5px] text-[var(--vault-text-muted,#9696ac)] block mt-[1px]',
  searchWrap: 'vas-search-wrap relative flex items-center',
  searchIco: 'vas-search-ico absolute left-[10px] text-[var(--vault-text-muted,#9696ac)] pointer-events-none inline-flex',
  search: 'vas-search w-full h-[34px] pr-[10px] pl-[32px] rounded-[8px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.09))] bg-[var(--vault-surface-sunken,rgba(255,255,255,0.04))] text-[var(--vault-text-primary,#f4f4f7)] text-[12.5px] outline-none box-border transition-[border-color,background] duration-140 ease-in-out focus:border-[var(--vault-accent-primary,#8b5cf6)]',
  nav: 'vas-nav flex flex-col gap-[2px] max-[720px]:flex-row max-[720px]:overflow-x-auto max-[720px]:pb-[2px]',
  navBtn: 'vas-nav-btn appearance-none group/nav w-full h-[36px] px-[10px] rounded-[8px] border-0 bg-transparent text-[var(--vault-text-secondary,#a1a1b5)] text-[13px] font-medium flex items-center gap-[10px] cursor-pointer text-left box-border transition-[background,color] duration-130 ease-in-out hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.05))] hover:text-[var(--vault-text-primary,#f4f4f7)] [&.is-active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.16))] [&.is-active]:text-[var(--vault-text-primary,#ffffff)] [&.is-active]:font-semibold [&.is-active_svg]:text-[var(--vault-accent-primary,#a78bfa)] max-[720px]:w-auto max-[720px]:shrink-0 max-[720px]:h-[32px] max-[720px]:px-[11px] max-[720px]:text-[12px]',
  navCount: 'vas-nav-count ml-auto text-[11px] text-[var(--vault-text-muted,#9696ac)] tabular-nums group-[.is-active]/nav:text-[var(--vault-accent-primary,#a78bfa)]',
  sidebarFooter: 'vas-sidebar-footer mt-auto pt-[12px] px-[8px] pb-[2px] border-t border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.06))] flex flex-col gap-[6px] max-[720px]:hidden',
  syncNote: 'vas-sync-note text-[11px] text-[var(--vault-text-muted,#9696ac)] flex items-center gap-[6px]',
  syncDot: 'vas-sync-dot w-[6px] h-[6px] rounded-full bg-[#34d399] shrink-0 [&.vas-sync-dot--local]:bg-[var(--vault-accent-primary,#8b5cf6)]',
  quip: 'vas-quip text-[11px] leading-[1.4] text-[var(--vault-text-muted,#9696ac)]',
  discordCard: 'vas-discord-card flex items-center gap-[9px] py-[9px] px-[10px] mb-[6px] rounded-[9px] bg-[linear-gradient(135deg,rgba(88,101,242,0.16),rgba(139,92,246,0.12))] border border-solid border-[rgba(129,140,248,0.30)] text-[var(--vault-text-primary,#eef2ff)] no-underline transition-[background,border-color,transform] duration-140 ease-in-out hover:bg-[linear-gradient(135deg,rgba(88,101,242,0.28),rgba(139,92,246,0.20))] hover:border-[rgba(129,140,248,0.55)] hover:-translate-y-px',
  discordCardIco: 'vas-discord-card-ico w-[28px] h-[28px] rounded-[7px] bg-[#5865F2] text-white inline-flex items-center justify-center shrink-0',
  discordCardText: 'vas-discord-card-text flex flex-col min-w-0',
  discordCardTitle: 'vas-discord-card-title text-[12px] font-semibold text-[var(--vault-text-primary,#ffffff)] leading-[1.25]',
  discordCardSub: 'vas-discord-card-sub text-[10.5px] text-[var(--vault-text-secondary,#b4bce0)] leading-[1.3]',
  main: 'vas-main flex-1 min-w-0 overflow-y-auto overflow-x-hidden pt-[24px] px-[28px] pb-[40px] scroll-smooth box-border max-[720px]:pt-[16px] max-[720px]:px-[16px] max-[720px]:pb-[32px]',
  container: 'vas-container max-w-[1020px] mx-auto flex flex-col gap-[28px]',
  pageHead: 'vas-page-head flex items-end justify-between gap-[16px] flex-wrap border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] pb-[14px]',
  pageKicker: 'vas-page-kicker text-[11px] font-bold uppercase tracking-[0.09em] text-[var(--vault-accent-primary,#a78bfa)] mb-[4px]',
  pageTitle: 'vas-page-title m-0 text-[28px] font-extrabold tracking-[-0.03em] leading-[1.12] text-[var(--vault-text-primary,#ffffff)]',
  pageSub: 'vas-page-sub mt-[5px] mb-0 text-[13.5px] text-[var(--vault-text-muted,#9696ac)]',
  sectionHead: 'vas-section-head flex items-baseline justify-between gap-[12px] mb-[14px]',
  sectionTitle: 'vas-section-title m-0 text-[19px] font-bold tracking-[-0.02em] text-[var(--vault-text-primary,#f8fafc)]',
  sectionLink: 'vas-section-link appearance-none border-0 bg-transparent text-[var(--vault-accent-primary,#a78bfa)] text-[12.5px] font-semibold cursor-pointer py-[2px] px-[4px] hover:underline',
  hero: 'vas-hero group/hero relative w-full [aspect-ratio:16/7.5] min-h-[260px] max-h-[390px] rounded-[18px] overflow-hidden bg-[#141422] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.1))] flex items-end',
  heroImg: 'vas-hero-img absolute inset-0 w-full h-full object-cover transition-transform duration-420 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/hero:scale-[1.02]',
  heroScrim: 'vas-hero-scrim absolute inset-0 [background:linear-gradient(90deg,rgba(8,8,14,0.92)_0%,rgba(8,8,14,0.7)_48%,rgba(8,8,14,0.18)_100%),linear-gradient(0deg,rgba(8,8,14,0.88)_0%,rgba(8,8,14,0.15)_55%,transparent_100%)]',
  heroBody: 'vas-hero-body relative z-[2] py-[28px] px-[30px] max-w-[560px] flex flex-col gap-[10px]',
  heroKicker: 'vas-hero-kicker text-[11px] font-bold tracking-[0.11em] uppercase text-[#c4b5fd]',
  heroTitle: 'vas-hero-title m-0 text-[clamp(24px,3vw,34px)] font-extrabold tracking-[-0.03em] leading-[1.08] text-white',
  heroDesc: 'vas-hero-desc m-0 text-[13.5px] leading-[1.5] text-[#d4d4e2]',
  heroActions: 'vas-hero-actions flex items-center gap-[10px] mt-[6px] flex-wrap [&_.vas-btn:not(.vas-btn--primary)]:bg-white/15 [&_.vas-btn:not(.vas-btn--primary)]:border-white/25 [&_.vas-btn:not(.vas-btn--primary)]:text-white [&_.vas-btn:not(.vas-btn--primary):hover]:bg-white/25',
  editorialGrid: 'vas-editorial-grid grid grid-cols-3 gap-[16px] max-[820px]:grid-cols-1',
  edCard: 'vas-ed-card group/ed relative [aspect-ratio:16/10] rounded-[14px] overflow-hidden border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] bg-[#141420] flex items-end cursor-pointer text-left p-0',
  edCardImg: 'vas-ed-card-img absolute inset-0 w-full h-full object-cover transition-transform duration-320 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/ed:scale-[1.04]',
  edCardScrim: 'vas-ed-card-scrim absolute inset-0 bg-[linear-gradient(0deg,rgba(8,8,14,0.92)_8%,rgba(8,8,14,0.35)_60%,rgba(8,8,14,0.1)_100%)]',
  edCardBody: 'vas-ed-card-body relative z-[2] py-[16px] px-[18px] flex flex-col gap-[3px]',
  edCardKicker: 'vas-ed-card-kicker text-[10px] font-bold tracking-[0.09em] uppercase text-[#c4b5fd]',
  edCardTitle: 'vas-ed-card-title text-[16px] font-bold tracking-[-0.02em] text-white',
  edCardSub: 'vas-ed-card-sub text-[12px] text-[#cbd5e1] leading-[1.35]',
  appGrid: 'vas-app-grid grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-[14px]',
  appCard: 'vas-app-card [content-visibility:auto] [contain-intrinsic-size:auto_76px] p-[14px] rounded-[13px] bg-[var(--vault-surface-base,#12121b)] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.075))] flex items-center gap-[13px] cursor-pointer box-border transition-[background,border-color,transform] duration-140 ease-in-out hover:bg-[var(--vault-surface-hover,#171724)] hover:border-[var(--vault-border-strong,rgba(255,255,255,0.15))] hover:-translate-y-px',
  appCardIcon: 'vas-app-card-icon w-[52px] h-[52px] shrink-0 flex items-center justify-center',
  appCardInfo: 'vas-app-card-info flex-1 min-w-0 flex flex-col gap-[3px]',
  appCardName: 'vas-app-card-name text-[14px] font-bold text-[var(--vault-text-primary,#f8fafc)] tracking-[-0.01em] whitespace-nowrap overflow-hidden text-ellipsis',
  appCardTagline: 'vas-app-card-tagline text-[12px] text-[var(--vault-text-secondary,#9191a6)] leading-[1.35] line-clamp-2 overflow-hidden',
  appCardMeta: 'vas-app-card-meta text-[11px] text-[var(--vault-text-muted,#9696ac)] tabular-nums mt-[2px]',
  btn: 'vas-btn appearance-none h-[32px] px-[14px] rounded-[8px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.12))] bg-[var(--vault-surface-raised,rgba(255,255,255,0.06))] text-[var(--vault-text-primary,#f4f4f7)] text-[12.5px] font-semibold inline-flex items-center justify-center gap-[6px] cursor-pointer shrink-0 box-border transition-[background,border-color,transform,filter] duration-130 ease-in-out hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.12))] hover:border-[var(--vault-border-strong,rgba(255,255,255,0.22))] active:scale-[0.97] [&.vas-btn--primary]:bg-[var(--vault-accent-primary,#8b5cf6)] [&.vas-btn--primary]:border-transparent [&.vas-btn--primary]:text-white [&.vas-btn--primary]:hover:brightness-110 [&.vas-btn--open]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.16))] [&.vas-btn--open]:border-[var(--vault-accent-border,rgba(139,92,246,0.38))] [&.vas-btn--open]:text-[var(--vault-accent-primary,#a78bfa)] [&.vas-btn--open]:hover:bg-[var(--vault-accent-primary,#8b5cf6)] [&.vas-btn--open]:hover:text-white [&.vas-btn--danger]:bg-[rgba(239,68,68,0.12)] [&.vas-btn--danger]:border-[rgba(239,68,68,0.32)] [&.vas-btn--danger]:text-[#f87171] [&.vas-btn--danger]:hover:bg-[rgba(239,68,68,0.22)] [&.vas-btn--sm]:h-[28px] [&.vas-btn--sm]:px-[12px] [&.vas-btn--sm]:text-[12px] [&.vas-btn--sm]:min-w-[64px] [&.vas-btn--disabled]:opacity-48 [&.vas-btn--disabled]:pointer-events-none',
  spin: 'vas-spin w-[13px] h-[13px] rounded-full border-2 border-solid border-white/25 border-t-white animate-[spin_0.65s_linear_infinite] box-border',
  tabs: 'vas-tabs flex items-center gap-[4px] overflow-x-auto border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] pb-0',
  tab: "vas-tab appearance-none relative h-[34px] px-[12px] border-0 bg-transparent text-[var(--vault-text-muted,#9696ac)] text-[12.5px] font-semibold cursor-pointer whitespace-nowrap transition-[color] duration-130 ease-in-out hover:text-[var(--vault-text-primary,#e4e4ec)] [&.is-active]:text-[var(--vault-text-primary,#ffffff)] after:content-[''] after:hidden [&.is-active]:after:block after:absolute after:left-[8px] after:right-[8px] after:bottom-0 after:h-[2px] after:bg-[var(--vault-accent-primary,#8b5cf6)] after:rounded-t-[2px]",
  gameGrid: 'vas-game-grid grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-[14px]',
  gameCard: 'vas-game-card rounded-[13px] bg-[var(--vault-surface-base,#12121b)] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] overflow-hidden flex flex-col transition-[border-color,transform] duration-140 ease-in-out hover:border-[var(--vault-border-strong,rgba(255,255,255,0.16))] hover:-translate-y-px',
  gameArt: 'vas-game-art relative h-[122px] bg-[linear-gradient(135deg,#1b172c,#0e0e18)] flex items-center justify-center overflow-hidden [&_img]:w-full [&_img]:h-full [&_img]:object-cover [&_img]:block',
  gameBody: 'vas-game-body pt-[12px] px-[14px] pb-[14px] flex flex-col gap-[6px] flex-1',
  gameTop: 'vas-game-top flex items-start justify-between gap-[10px]',
  gameTitle: 'vas-game-title text-[14px] font-bold text-[var(--vault-text-primary,#f8fafc)] leading-[1.25]',
  gameMeta: 'vas-game-meta text-[11px] text-[var(--vault-text-muted,#9696ac)] tabular-nums',
  gameDesc: 'vas-game-desc text-[12px] text-[var(--vault-text-secondary,#9191a6)] leading-[1.4] line-clamp-2 overflow-hidden mb-[4px]',
  gameFoot: 'vas-game-foot mt-auto flex items-center justify-between gap-[8px] pt-[8px] border-t border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.06))]',
  detailBack: 'vas-detail-back appearance-none inline-flex items-center gap-[6px] border-0 bg-transparent text-[var(--vault-accent-primary,#a78bfa)] text-[13px] font-semibold cursor-pointer py-[4px] px-0 self-start hover:underline',
  detailHero: 'vas-detail-hero flex items-center gap-[22px] flex-wrap pb-[22px] border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]',
  detailIcon: 'vas-detail-icon w-[84px] h-[84px] shrink-0 flex items-center justify-center',
  detailHeadInfo: 'vas-detail-head-info flex-1 min-w-[240px] flex flex-col gap-[5px]',
  detailName: 'vas-detail-name m-0 text-[26px] font-extrabold tracking-[-0.025em] text-[var(--vault-text-primary,#ffffff)]',
  detailDev: 'vas-detail-dev text-[13px] text-[var(--vault-accent-primary,#a78bfa)] font-medium',
  detailMeta: 'vas-detail-meta text-[12px] text-[var(--vault-text-muted,#9696ac)] tabular-nums mt-[2px]',
  detailActions: 'vas-detail-actions flex items-center gap-[8px] flex-wrap mt-[10px]',
  detailGrid: 'vas-detail-grid grid grid-cols-[1.35fr_1fr] gap-[24px] max-[780px]:grid-cols-1',
  panel: 'vas-panel p-[20px] rounded-[14px] bg-[var(--vault-surface-base,#12121b)] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.075))] flex flex-col gap-[14px] box-border',
  panelTitle: 'vas-panel-title m-0 text-[15px] font-bold text-[var(--vault-text-primary,#f8fafc)]',
  detailDesc: 'vas-detail-desc m-0 text-[13.5px] leading-[1.6] text-[var(--vault-text-secondary,#c8c8d8)]',
  highlights: 'vas-highlights list-none m-0 p-0 flex flex-col gap-[10px] [&_li]:flex [&_li]:items-start [&_li]:gap-[9px] [&_li]:text-[13px] [&_li]:leading-[1.45] [&_li]:text-[var(--vault-text-secondary,#d4d4e0)] [&_svg]:text-[var(--vault-accent-primary,#a78bfa)] [&_svg]:mt-[2px] [&_svg]:shrink-0',
  ratingSummary: 'vas-rating-summary flex items-center justify-between gap-[16px] flex-wrap',
  ratingBig: 'vas-rating-big flex items-baseline gap-[10px]',
  ratingNum: 'vas-rating-num text-[36px] font-extrabold tracking-[-0.03em] tabular-nums text-[var(--vault-text-primary,#ffffff)]',
  ratingSub: 'vas-rating-sub text-[12px] text-[var(--vault-text-muted,#9696ac)] tabular-nums',
  stars: 'vas-stars inline-flex items-center gap-[2px] text-[#f59e0b]',
  reviewList: 'vas-review-list grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-[12px]',
  reviewCard: 'vas-review-card p-[15px] rounded-[12px] bg-[var(--vault-surface-raised,rgba(255,255,255,0.03))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] flex flex-col gap-[7px]',
  reviewHead: 'vas-review-head flex items-center justify-between gap-[8px] text-[11.5px] text-[var(--vault-text-muted,#9696ac)]',
  reviewTitle: 'vas-review-title text-[13.5px] font-bold text-[var(--vault-text-primary,#f8fafc)]',
  reviewBody: 'vas-review-body text-[12.5px] leading-[1.5] text-[var(--vault-text-secondary,#b8b8cc)]',
  reviewForm: 'vas-review-form flex flex-col gap-[10px] p-[16px] rounded-[12px] bg-[var(--vault-accent-soft,rgba(139,92,246,0.08))] border border-solid border-[var(--vault-accent-border,rgba(139,92,246,0.24))]',
  starPicker: 'vas-star-picker flex items-center gap-[6px]',
  starBtn: 'vas-star-btn appearance-none border-0 bg-transparent text-[var(--vault-text-muted,#64647a)] cursor-pointer p-[2px] inline-flex [&.is-lit]:text-[#f59e0b]',
  builderGrid: 'vas-builder-grid grid grid-cols-[1.25fr_0.95fr] gap-[20px] items-start max-[780px]:grid-cols-1',
  field: 'vas-field flex flex-col gap-[6px]',
  label: 'vas-label text-[12px] font-semibold text-[var(--vault-text-secondary,#c4c4d4)]',
  input: 'vas-input w-full box-border py-[9px] px-[12px] rounded-[8px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.11))] bg-[var(--vault-surface-sunken,#0d0d15)] text-[var(--vault-text-primary,#f4f4f7)] text-[13px] [font-family:inherit] outline-none focus:border-[var(--vault-accent-primary,#8b5cf6)]',
  select: 'vas-select w-full box-border py-[9px] px-[12px] rounded-[8px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.11))] bg-[var(--vault-surface-sunken,#0d0d15)] text-[var(--vault-text-primary,#f4f4f7)] text-[13px] [font-family:inherit] outline-none focus:border-[var(--vault-accent-primary,#8b5cf6)]',
  textarea: 'vas-textarea w-full box-border py-[9px] px-[12px] rounded-[8px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.11))] bg-[var(--vault-surface-sunken,#0d0d15)] text-[var(--vault-text-primary,#f4f4f7)] text-[13px] [font-family:inherit] outline-none focus:border-[var(--vault-accent-primary,#8b5cf6)]',
  toggleRow: 'vas-toggle-row flex items-center justify-between gap-[12px] p-[12px] rounded-[10px] bg-[var(--vault-surface-raised,rgba(255,255,255,0.03))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))]',
  toggleTitle: 'vas-toggle-title text-[13px] font-semibold text-[var(--vault-text-primary,#f4f4f7)]',
  toggleSub: 'vas-toggle-sub text-[11.5px] text-[var(--vault-text-muted,#9696ac)] mt-[2px]',
  seg: 'vas-seg inline-flex rounded-[8px] bg-[var(--vault-surface-sunken,#0b0b12)] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] p-[3px] gap-[3px]',
  segBtn: 'vas-seg-btn appearance-none flex-1 h-[30px] px-[12px] rounded-[6px] border-0 bg-transparent text-[var(--vault-text-muted,#9696ac)] text-[12px] font-semibold cursor-pointer [&.is-active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.22))] [&.is-active]:text-[var(--vault-text-primary,#ffffff)]',
  glyphGrid: 'vas-glyph-grid grid grid-cols-6 gap-[6px]',
  glyphBtn: 'vas-glyph-btn appearance-none h-[36px] rounded-[8px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.09))] bg-[var(--vault-surface-raised,rgba(255,255,255,0.03))] text-[var(--vault-text-secondary,#c4c4d6)] flex items-center justify-center cursor-pointer [&.is-active]:border-[var(--vault-accent-primary,#8b5cf6)] [&.is-active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.18))] [&.is-active]:text-[var(--vault-text-primary,#ffffff)]',
  swatchRow: 'vas-swatch-row flex items-center gap-[8px] flex-wrap',
  swatch: 'vas-swatch w-[26px] h-[26px] rounded-full border-2 border-solid border-transparent cursor-pointer p-0 box-border [&.is-active]:border-[var(--vault-text-primary,#ffffff)] [&.is-active]:scale-110',
  previewStage: 'vas-preview-stage py-[28px] px-[20px] rounded-[12px] bg-[radial-gradient(circle_at_30%_20%,rgba(139,92,246,0.22),rgba(14,14,24,0.96)_70%)] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] flex flex-col items-center justify-center gap-[9px]',
  previewLabel: 'vas-preview-label text-[12px] font-semibold text-[#f8fafc] [text-shadow:0_1px_4px_rgba(0,0,0,0.7)]',
  error: 'vas-error text-[12px] text-[#f87171] py-[8px] px-[10px] rounded-[8px] bg-[rgba(239,68,68,0.12)] border border-solid border-[rgba(239,68,68,0.26)]',
  libList: 'vas-lib-list flex flex-col gap-[8px]',
  libRow: 'vas-lib-row py-[12px] px-[14px] rounded-[12px] bg-[var(--vault-surface-base,#12121b)] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.075))] flex items-center gap-[13px] flex-wrap',
  libIcon: 'vas-lib-icon w-[40px] h-[40px] shrink-0 flex items-center justify-center cursor-pointer',
  libInfo: 'vas-lib-info flex-1 min-w-[170px] cursor-pointer',
  libName: 'vas-lib-name text-[13.5px] font-bold text-[var(--vault-text-primary,#f8fafc)] flex items-center gap-[8px]',
  runningDot: 'vas-running-dot w-[7px] h-[7px] rounded-full bg-[#34d399] shadow-[0_0_8px_rgba(52,211,153,0.75)]',
  libMeta: 'vas-lib-meta text-[11.5px] text-[var(--vault-text-muted,#9696ac)] mt-[2px]',
  libActions: 'vas-lib-actions flex items-center gap-[6px] flex-wrap',
  protectedNote: 'vas-protected-note text-[11.5px] text-[var(--vault-text-muted,#9696ac)] px-[8px]',
  modalBackdrop: 'vas-modal-backdrop absolute inset-0 z-50 bg-[rgba(4,4,9,0.68)] backdrop-blur-[8px] flex items-center justify-center p-[20px]',
  modal: 'vas-modal w-[min(380px,100%)] p-[22px] rounded-[15px] bg-[var(--vault-surface-elevated,#141420)] border border-solid border-[var(--vault-border-strong,rgba(255,255,255,0.14))] shadow-[0_24px_60px_rgba(0,0,0,0.5)] flex flex-col gap-[12px] box-border',
  modalTitle: 'vas-modal-title m-0 text-[16px] font-bold text-[var(--vault-text-primary,#ffffff)]',
  modalDesc: 'vas-modal-desc m-0 text-[13px] leading-[1.5] text-[var(--vault-text-secondary,#a4a4b8)]',
  modalActions: 'vas-modal-actions flex justify-end gap-[8px] mt-[6px]',
  emptyState: 'vas-empty-state py-[40px] px-[20px] text-center text-[var(--vault-text-muted,#9696ac)] text-[13.5px]'
};

export function _renderStarsHtml(rating, size = 12) {
  const full = Math.round(Number(rating) || 5);
  let out = `<span class="${AS_CLS.stars}">`;
  for (let i = 1; i <= 5; i++) {
    out += getUiIconSvg(i <= full ? 'star-filled' : 'star', { size });
  }
  out += '</span>';
  return out;
}
