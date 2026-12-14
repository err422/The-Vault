export const SEARCH_ENGINES = [
  { id: 'duckduckgo', name: 'DuckDuckGo', short: 'DDG', url: 'https://duckduckgo.com/?q=', icon: 'shield' },
  { id: 'google', name: 'Google', short: 'Google', url: 'https://www.google.com/search?q=', icon: 'search' },
  { id: 'youtube', name: 'YouTube', short: 'YouTube', url: 'https://www.youtube.com/results?search_query=', icon: 'video' },
  { id: 'wikipedia', name: 'Wikipedia', short: 'Wiki', url: 'https://en.wikipedia.org/wiki/Special:Search?search=', icon: 'book' }
];

export const DEFAULT_SPEED_DIAL = [
  { id: 'sd-hub', name: 'Vault Hub', url: 'vault:hub', icon: 'vault-hub', isApp: true },
  { id: 'sd-games', name: 'Activity Hub', url: 'vault:games', icon: 'games', isApp: true },
  { id: 'sd-google', name: 'Google', url: 'https://www.google.com/', icon: 'search' },
  { id: 'sd-ddg', name: 'DuckDuckGo', url: 'https://duckduckgo.com/', icon: 'shield' },
  { id: 'sd-youtube', name: 'YouTube', url: 'https://www.youtube.com/', icon: 'video' },
  { id: 'sd-wiki', name: 'Wikipedia', url: 'https://en.wikipedia.org/', icon: 'book' },
  { id: 'sd-github', name: 'GitHub', url: 'https://github.com/', icon: 'code' }
];

export const ENGINE_STORAGE_KEY = 'vault_browser_search_engine_v1';
export const SPEED_DIAL_STORAGE_KEY = 'vault_browser_speed_dial_v1';
export const RECENT_SITES_STORAGE_KEY = 'vault_browser_recent_sites_v1';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const MAC_BTN_BASE = "w-[12px] h-[12px] min-w-[12px] p-0 rounded-full border-[0.5px] border-solid border-[rgba(0,0,0,0.28)] cursor-pointer relative flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] transition-[transform,filter] duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:brightness-[1.08] active:scale-[0.9] after:content-[''] after:block after:opacity-0 after:scale-[0.85] after:transition-[opacity,transform] after:duration-[150ms] after:ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/mctrl:after:opacity-85 group-hover/mctrl:after:scale-100 group-hover/tbar:after:opacity-85 group-hover/tbar:after:scale-100";

export const VBR_CLS = {
  root: "browser-app-root flex flex-col h-full bg-[var(--vault-bg-primary,#0a0a10)] text-[var(--vault-text-primary,#f4f4f7)] font-[var(--vault-font-sans,-apple-system,BlinkMacSystemFont,'Segoe_UI',Roboto,sans-serif)] relative overflow-hidden",
  tabsBar: 'browser-tabs-bar os-window-titlebar group/tbar flex items-end gap-[8px] h-[40px] min-h-[40px] pr-[8px] pl-[12px] bg-[var(--vault-bg-secondary,#101018)] border-0 border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] overflow-hidden cursor-default box-border',
  macControls: 'group/mctrl',
  macClose: `${MAC_BTN_BASE} bg-[#ff5f57] after:w-[6.5px] after:h-[6.5px] after:[background:linear-gradient(45deg,transparent_41%,#4a0605_41%,#4a0605_59%,transparent_59%),linear-gradient(-45deg,transparent_41%,#4a0605_41%,#4a0605_59%,transparent_59%)]`,
  macMin: `${MAC_BTN_BASE} bg-[#febc2e] after:w-[7px] after:h-[1.5px] after:bg-[#6e4500] after:rounded-[1px]`,
  macMax: `${MAC_BTN_BASE} bg-[#28c840] after:w-[6px] after:h-[6px] after:[background:linear-gradient(135deg,#064d11_0%,#064d11_36%,transparent_36%,transparent_64%,#064d11_64%,#064d11_100%)]`,
  addTabBtn: 'browser-add-tab-btn w-[26px] h-[26px] mb-[4px] flex-[0_0_auto] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] rounded-[7px] bg-[var(--vault-surface-raised,rgba(255,255,255,0.04))] text-[var(--vault-text-secondary,#b5b5c4)] text-[16px] cursor-pointer flex items-center justify-center transition-[background,color,border-color] duration-[150ms] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.09))] hover:text-[var(--vault-text-primary,#ffffff)] hover:border-[var(--vault-border-default,rgba(255,255,255,0.14))]',
  incogTag: 'vbr-incog-tag ml-auto mb-[6px] flex-[0_0_auto] inline-flex items-center gap-[6px] py-[3px] px-[9px] rounded-[7px] bg-[rgba(129,140,248,0.14)] border border-solid border-[rgba(129,140,248,0.34)] text-[#c7d2fe] text-[11px] font-semibold tracking-[0.01em] select-none',
  incogEmblem: 'vbr-incog-emblem w-[56px] h-[56px] rounded-full flex items-center justify-center bg-[rgba(129,140,248,0.12)] border border-solid border-[rgba(129,140,248,0.32)] text-[#c7d2fe] mb-[16px]',
  incogTitle: 'vbr-incog-title font-[var(--vault-font-display,var(--vault-font-sans,system-ui,sans-serif))] text-[clamp(24px,3.2vw,30px)] font-bold tracking-[-0.03em] text-[var(--vault-text-primary,#f1f2f6)] mt-0 mr-0 mb-[8px] ml-0',
  incogGrid: 'vbr-incog-grid w-full max-w-[560px] grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-[12px] text-left',
  incogCard: 'vbr-incog-card py-[15px] px-[16px] rounded-[12px] bg-[rgba(255,255,255,0.03)] border border-solid border-[rgba(255,255,255,0.08)]',
  incogCardH3: 'mt-0 mr-0 mb-[8px] ml-0 text-[12px] font-[650] text-[#e2e8f0] tracking-[-0.01em]',
  incogCardUl: 'm-0 pl-[16px] flex flex-col gap-[5px] text-[12px] leading-[1.45] text-[#9ca3b8]',

  navBar: 'browser-navigation-bar flex flex-wrap items-center gap-[7px] py-[7px] px-[12px] bg-[var(--vault-bg-tertiary,#14141f)] border-0 border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] box-border relative z-[10]',
  navIconBtn: 'browser-nav-icon-btn w-[28px] h-[28px] border border-solid border-transparent rounded-[7px] bg-[var(--vault-surface-raised,rgba(255,255,255,0.04))] text-[var(--vault-text-secondary,#b5b5c4)] cursor-pointer inline-flex items-center justify-center transition-[background,color] duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)] enabled:hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.10))] enabled:hover:text-[var(--vault-text-primary,#ffffff)]',
  omnibox: 'browser-omnibox box-border block w-full min-w-0 h-[32px] pr-[30px] pl-[32px] rounded-[9px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.10))] bg-[var(--vault-bg-primary,#09090f)] text-[var(--vault-text-primary,#f4f4f7)] text-[12.5px] outline-none transition-[border-color,box-shadow] duration-[150ms] placeholder:text-[var(--vault-text-muted,#7c7c92)] focus:border-[var(--vault-accent-border,rgba(139,92,246,0.55))] focus:shadow-[0_0_0_3px_var(--vault-accent-soft,rgba(139,92,246,0.15))]',
  utilBtn: 'browser-util-btn h-[30px] px-[10px] rounded-[8px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] bg-[var(--vault-surface-raised,rgba(255,255,255,0.04))] text-[var(--vault-text-secondary,#c8c8d8)] text-[11.5px] font-medium cursor-pointer whitespace-nowrap inline-flex items-center gap-[5px] transition-[background,border-color,color] duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.09))] hover:border-[var(--vault-border-default,rgba(255,255,255,0.16))] hover:text-[var(--vault-text-primary,#ffffff)]',

  bookmarksBar: 'browser-bookmarks-bar flex gap-[4px] py-[4px] px-[12px] bg-[var(--vault-bg-secondary,#0d0d14)] border-0 border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.06))] overflow-x-auto [scrollbar-width:none]',
  bmBtn: 'browser-bm-btn flex items-center gap-[5px] py-[4px] px-[9px] rounded-[6px] border-none bg-transparent text-[var(--vault-text-secondary,#9e9eb2)] text-[11.5px] font-medium cursor-pointer whitespace-nowrap transition-[background,color] duration-[150ms] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.07))] hover:text-[var(--vault-text-primary,#f4f4f7)]',
  tabPill: 'browser-tab-pill box-border flex items-center gap-[8px] h-[31px] px-[10px] rounded-t-[8px] cursor-pointer text-[12px] font-medium max-w-[188px] min-w-[104px] border border-solid border-transparent border-b-0 bg-transparent text-[var(--vault-text-muted,#8f8fa3)] transition-[background,border-color,color] duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)] [&:not(.is-active):hover]:bg-[var(--vault-surface-raised,rgba(255,255,255,0.04))] [&:not(.is-active):hover]:text-[var(--vault-text-secondary,#c8c8d8)] [&.is-active]:font-semibold [&.is-active]:border-[var(--vault-border-subtle,rgba(255,255,255,0.11))] [&.is-active]:border-b-0 [&.is-active]:bg-[var(--vault-bg-tertiary,#14141f)] [&.is-active]:text-[var(--vault-text-primary,#f4f4f7)]',

  quipToast: 'browser-quip-toast absolute right-[14px] bottom-[14px] z-[16] flex items-center gap-[8px] py-[7px] px-[12px] rounded-[9px] bg-[var(--vault-popover-bg,rgba(15,15,22,0.92))] backdrop-blur-[12px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.11))] shadow-[var(--vault-shadow-md,0_10px_26px_rgba(0,0,0,0.45))] text-[var(--vault-accent-light,#c4b5fd)] text-[11.5px] pointer-events-none opacity-0 translate-y-[6px] transition-[opacity,transform] duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)] [&.visible]:opacity-100 [&.visible]:translate-y-0',
  quipDot: 'browser-quip-dot w-[6px] h-[6px] rounded-full bg-[var(--vault-accent-primary,#8b5cf6)] animate-[bquip-pulse_1s_ease-in-out_infinite] shrink-0',

  bridgeLoader: 'vbr-bridge-loader absolute inset-0 z-[14] flex flex-col items-center justify-center gap-[12px] p-[24px] text-center [background:radial-gradient(ellipse_60%_42%_at_50%_35%,rgba(var(--vault-accent-rgb,139,92,246),0.14),transparent_72%),var(--vault-bg-primary,#09090f)] opacity-0 pointer-events-none transition-opacity duration-[180ms] ease-[cubic-bezier(0.16,1,0.3,1)] [&.is-visible]:opacity-100 [&.is-visible]:pointer-events-auto',
  bridgeRing: 'vbr-bridge-ring w-[30px] h-[30px] rounded-full border-[2.5px] border-solid border-[rgba(var(--vault-accent-rgb,139,92,246),0.22)] border-t-[var(--vault-accent-primary,#8b5cf6)] animate-[spin_0.8s_linear_infinite]',
  bridgeTitle: 'vbr-bridge-title text-[14px] font-semibold text-[var(--vault-text-primary,#f4f4f7)] tracking-[-0.01em]',
  bridgeSub: 'vbr-bridge-sub max-w-[380px] text-[12px] text-[var(--vault-text-muted,#84849a)] leading-[1.45]',

  home: 'vbr-home absolute inset-0 flex flex-col items-center overflow-y-auto pt-[clamp(28px,6vh,64px)] px-[clamp(18px,4vw,40px)] pb-[36px] box-border [background:radial-gradient(ellipse_68%_42%_at_50%_0%,rgba(var(--vault-accent-rgb,139,92,246),0.13),transparent_72%),var(--vault-bg-primary,#09090f)]',
  homeInner: 'vbr-home-inner w-[min(100%,640px)] my-auto mx-0 flex flex-col items-center text-center',
  clock: 'vbr-clock font-[var(--vault-font-display,var(--vault-font-sans,system-ui,sans-serif))] text-[clamp(46px,6.4vw,68px)] font-bold tracking-[-0.045em] leading-none tabular-nums text-[var(--vault-text-primary,#f4f4f7)] mt-0 mr-0 mb-[10px] ml-0',
  greeting: 'vbr-greeting text-[13.5px] font-medium text-[var(--vault-text-secondary,#a1a1b5)] tracking-[-0.01em] mt-0 mr-0 mb-[8px] ml-0',
  quip: 'vbr-quip mt-0 mr-0 mb-[28px] ml-0 max-w-[490px] min-h-[20px] text-[12.5px] leading-[1.45] text-[var(--vault-text-muted,#84849a)] cursor-pointer select-none transition-[opacity,color] duration-[140ms] ease-out hover:text-[var(--vault-text-primary,#f4f4f7)]',

  searchWrap: 'vbr-search-wrap w-full max-w-[560px] relative mb-[34px]',
  searchForm: 'vbr-search-form flex items-center h-[46px] rounded-[13px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.12))] bg-[var(--vault-bg-secondary,rgba(16,16,24,0.92))] shadow-[var(--vault-shadow-md,0_12px_32px_rgba(0,0,0,0.28))] py-[4px] pr-[5px] pl-[6px] box-border gap-[4px] transition-[border-color,box-shadow] duration-[150ms] ease-out focus-within:border-[var(--vault-accent-border,rgba(139,92,246,0.55))] focus-within:shadow-[0_0_0_3px_var(--vault-accent-soft,rgba(139,92,246,0.16)),var(--vault-shadow-md,0_12px_32px_rgba(0,0,0,0.28))]',
  engineBtn: 'vbr-engine-btn h-[36px] px-[10px] rounded-[9px] border border-solid border-transparent bg-[var(--vault-surface-raised,rgba(255,255,255,0.04))] text-[var(--vault-text-secondary,#b8b8cc)] text-[11.5px] font-semibold cursor-pointer inline-flex items-center gap-[6px] flex-[0_0_auto] transition-[background,color,border-color] duration-[140ms] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.08))] hover:text-[var(--vault-text-primary,#f4f4f7)]',
  engineCaret: 'vbr-engine-caret text-[9px] opacity-70',
  engineMenu: 'vbr-engine-menu absolute top-[calc(100%+6px)] left-0 min-w-[174px] p-[5px] rounded-[11px] bg-[var(--vault-popover-bg,#161622)] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.12))] shadow-[var(--vault-shadow-lg,0_16px_40px_rgba(0,0,0,0.45))] backdrop-blur-[14px] hidden [&.open]:flex flex-col gap-[2px] z-[30] text-left',
  engineOpt: 'vbr-engine-opt flex items-center justify-between gap-[8px] py-[8px] px-[10px] rounded-[7px] border-none bg-transparent text-[var(--vault-text-secondary,#c2c2d6)] text-[12px] font-medium cursor-pointer transition-[background,color] duration-[120ms] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.08))] hover:text-[var(--vault-text-primary,#ffffff)] [&.active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.18))] [&.active]:text-[var(--vault-accent-light,#c4b5fd)] [&.active]:font-semibold',
  engineOptLeft: 'vbr-engine-opt-left inline-flex items-center gap-[8px]',
  searchInput: 'vbr-search-input flex-1 min-w-0 h-full border-none bg-transparent text-[var(--vault-text-primary,#f4f4f7)] text-[13.5px] px-[10px] outline-none placeholder:text-[var(--vault-text-muted,#7e7e94)]',
  searchSubmit: 'vbr-search-submit h-[36px] px-[15px] border-none rounded-[9px] bg-[var(--vault-accent-primary,#8b5cf6)] text-[#ffffff] text-[12.5px] font-semibold cursor-pointer inline-flex items-center justify-center gap-[5px] flex-[0_0_auto] transition-[filter,transform] duration-[140ms] hover:brightness-[1.08] active:scale-[0.97]',

  section: 'vbr-section w-full mb-[24px]',
  sectionHead: 'vbr-section-head flex items-center justify-between mb-[12px] px-[2px]',
  sectionLabel: 'vbr-section-label text-[11px] font-semibold tracking-[0.06em] uppercase text-[var(--vault-text-muted,#7c7c92)]',
  textBtn: 'vbr-text-btn border-none bg-transparent text-[var(--vault-text-muted,#7c7c92)] text-[11px] font-medium cursor-pointer py-[2px] px-[6px] rounded-[5px] transition-[color,background] duration-[140ms] hover:text-[var(--vault-text-primary,#f4f4f7)] hover:bg-[var(--vault-surface-raised,rgba(255,255,255,0.05))]',

  dialGrid: 'vbr-dial-grid grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-y-[10px] gap-x-[8px] w-full',
  dialTile: 'vbr-dial-tile group/dial relative flex flex-col items-center gap-[7px] pt-[10px] px-[6px] pb-[8px] rounded-[12px] border border-solid border-transparent bg-transparent text-[var(--vault-text-secondary,#b8b8cc)] cursor-pointer transition-[background,border-color,color,transform] duration-[150ms] hover:bg-[var(--vault-surface-raised,rgba(255,255,255,0.04))] hover:border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] hover:text-[var(--vault-text-primary,#f4f4f7)] hover:-translate-y-[1px]',
  dialIcon: 'vbr-dial-icon box-border w-[44px] h-[44px] rounded-[12px] flex items-center justify-center bg-[var(--vault-bg-secondary,rgba(20,20,30,0.85))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] text-[var(--vault-accent-light,#c4b5fd)] text-[16px] font-bold transition-[border-color,background] duration-[150ms] group-hover/dial:border-[var(--vault-accent-border,rgba(139,92,246,0.45))] group-hover/dial:bg-[var(--vault-accent-soft,rgba(139,92,246,0.14))]',
  dialIconAdd: 'vbr-dial-icon box-border w-[44px] h-[44px] rounded-[12px] flex items-center justify-center bg-transparent border border-dashed border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] text-[var(--vault-text-muted,#84849a)] text-[19px] font-normal transition-[border-color,background,color] duration-[150ms] group-hover/dial:border-[var(--vault-accent-border,rgba(139,92,246,0.45))] group-hover/dial:bg-[var(--vault-accent-soft,rgba(139,92,246,0.14))] group-hover/dial:text-[var(--vault-accent-light,#c4b5fd)]',
  dialName: 'vbr-dial-name text-[11.5px] font-medium max-w-full overflow-hidden text-ellipsis whitespace-nowrap leading-[1.2]',
  dialRemove: 'vbr-dial-remove absolute top-[4px] right-[4px] w-[18px] h-[18px] rounded-full border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.14))] bg-[var(--vault-bg-tertiary,#181826)] text-[var(--vault-text-secondary,#b8b8cc)] text-[12px] leading-none flex items-center justify-center opacity-0 pointer-events-none cursor-pointer transition-[opacity,background,color] duration-[130ms] group-hover/dial:opacity-100 group-hover/dial:pointer-events-auto group-focus-within/dial:opacity-100 group-focus-within/dial:pointer-events-auto hover:bg-[rgba(239,68,68,0.85)] hover:border-[rgba(239,68,68,0.9)] hover:text-[#ffffff]',

  recentRow: 'vbr-recent-row flex flex-wrap gap-[8px] justify-start',
  recentItem: 'vbr-recent-item inline-flex items-center gap-[8px] max-w-[196px] py-[7px] px-[11px] rounded-[10px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] bg-[var(--vault-bg-secondary,rgba(18,18,28,0.72))] text-[var(--vault-text-secondary,#c2c2d6)] text-[12px] font-medium cursor-pointer transition-[background,border-color,color] duration-[140ms] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.08))] hover:border-[var(--vault-accent-border,rgba(139,92,246,0.4))] hover:text-[var(--vault-text-primary,#f4f4f7)]',
  recentBadge: 'vbr-recent-badge w-[20px] h-[20px] rounded-[6px] flex-[0_0_auto] inline-flex items-center justify-center bg-[var(--vault-accent-soft,rgba(139,92,246,0.16))] text-[var(--vault-accent-light,#c4b5fd)] text-[10.5px] font-bold uppercase',
  recentLabel: 'vbr-recent-label overflow-hidden text-ellipsis whitespace-nowrap',

  modalBackdrop: 'vbr-modal-backdrop absolute inset-0 z-[40] bg-[rgba(6,6,12,0.58)] backdrop-blur-[6px] flex items-center justify-center p-[18px]',
  modalCard: 'vbr-modal-card w-[min(360px,100%)] rounded-[14px] bg-[var(--vault-popover-bg,#151522)] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.12))] shadow-[var(--vault-shadow-lg,0_22px_60px_rgba(0,0,0,0.55))] p-[18px] text-[var(--vault-text-primary,#f4f4f7)] text-left box-border',
  modalTitle: 'vbr-modal-title text-[15px] font-bold mt-0 mr-0 mb-[14px] ml-0 tracking-[-0.015em]',
  modalField: 'vbr-modal-field mb-[12px]',
  modalLabel: 'block text-[11.5px] font-semibold text-[var(--vault-text-secondary,#a8a8be)] mb-[5px]',
  modalInput: 'vbr-modal-input w-full h-[36px] px-[11px] rounded-[9px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.12))] bg-[var(--vault-bg-primary,#0b0b12)] text-[var(--vault-text-primary,#f4f4f7)] text-[13px] outline-none box-border focus:border-[var(--vault-accent-border,rgba(139,92,246,0.55))] focus:shadow-[0_0_0_3px_var(--vault-accent-soft,rgba(139,92,246,0.15))]',
  modalError: 'vbr-modal-error min-h-[16px] text-[11.5px] text-[#f87171] mb-[10px]',
  modalActions: 'vbr-modal-actions flex justify-end gap-[8px]',
  modalBtn: 'vbr-modal-btn h-[34px] px-[14px] rounded-[8px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.12))] bg-[var(--vault-surface-raised,rgba(255,255,255,0.05))] text-[var(--vault-text-primary,#f4f4f7)] text-[12.5px] font-semibold cursor-pointer',
  modalBtnPrimary: 'vbr-modal-btn vbr-modal-btn--primary h-[34px] px-[14px] rounded-[8px] border border-solid border-transparent bg-[var(--vault-accent-primary,#8b5cf6)] text-[#ffffff] text-[12.5px] font-semibold cursor-pointer',

  moreWrap: 'vbr-more-wrap relative flex-[0_0_auto]',
  moreMenu: 'vbr-more-menu box-border absolute top-[calc(100%+6px)] right-0 w-[248px] p-[6px] rounded-[11px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.14))] bg-[var(--vault-popover-bg,#171724)] shadow-[0_14px_36px_rgba(0,0,0,0.45)] hidden [&.is-open]:flex flex-col gap-[2px] z-[60]',
  menuItem: 'vbr-menu-item w-full py-[8px] px-[10px] border-none rounded-[7px] bg-transparent text-[var(--vault-text-primary,#f4f4f7)] text-[12.5px] font-medium flex items-center justify-between gap-[10px] cursor-pointer text-left enabled:hover:bg-[var(--vault-surface-raised,rgba(255,255,255,0.08))] disabled:opacity-52 disabled:cursor-default',
  menuItemLeft: 'vbr-menu-item-left inline-flex items-center gap-[8px] min-w-0',
  menuMeta: 'vbr-menu-meta text-[11px] text-[var(--vault-text-muted,#94a3b8)] font-semibold whitespace-nowrap',
  menuSep: 'vbr-menu-sep h-[1px] my-[4px] mx-[6px] bg-[var(--vault-border-subtle,rgba(255,255,255,0.08))]'
};


export function loadSpeedDial() {
  try {
    const raw = localStorage.getItem(SPEED_DIAL_STORAGE_KEY);
    if (!raw) return DEFAULT_SPEED_DIAL.map(item => ({ ...item }));
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_SPEED_DIAL.map(item => ({ ...item }));
    return parsed.filter(item => item && typeof item.name === 'string' && typeof item.url === 'string');
  } catch {
    return DEFAULT_SPEED_DIAL.map(item => ({ ...item }));
  }
}

export function isSpeedDialCustom() {
  try {
    return localStorage.getItem(SPEED_DIAL_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export function saveSpeedDial(items, isIncognito) {
  if (isIncognito) return;
  try {
    localStorage.setItem(SPEED_DIAL_STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

export function loadRecentSites() {
  try {
    const raw = localStorage.getItem(RECENT_SITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(item => item && typeof item.url === 'string' && typeof item.title === 'string').slice(0, 6)
      : [];
  } catch {
    return [];
  }
}

export function saveRecentSites(items, isIncognito) {
  if (isIncognito) return;
  try {
    localStorage.setItem(RECENT_SITES_STORAGE_KEY, JSON.stringify(items.slice(0, 6)));
  } catch {}
}
