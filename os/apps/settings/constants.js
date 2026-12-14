export const NAV_SECTIONS = [
  { id: 'appearance', label: 'Appearance', icon: 'palette' },
  { id: 'desktop',    label: 'Desktop & Dock', icon: 'monitor' },
  { id: 'display',    label: 'Display & Audio', icon: 'sliders' },
  { id: 'shortcuts',  label: 'Keyboard Shortcuts', icon: 'keyboard' },
  { id: 'system',     label: 'System & Startup', icon: 'bolt' },
  { id: 'workspace',  label: 'Workspace & Focus', icon: 'shield' },
  { id: 'account',    label: 'Account & Backup', icon: 'user' }
];

export const STARTUP_APP_CHOICES = [
  { id: 'vault-hub', name: 'Vault Hub' },
  { id: 'games', name: 'Activity Hub' },
  { id: 'browser', name: 'Vault Browser' },
  { id: 'notes', name: 'Notes' },
  { id: 'terminal', name: 'Terminal' },
  { id: 'file-explorer', name: 'Files' },
  { id: 'calculator', name: 'Calculator' },
  { id: 'vault-math', name: 'VaultMath Studio' },
  { id: 'system-monitor', name: 'System Monitor' }
];

export const DOCK_APP_CHOICES = [
  { id: 'file-explorer', name: 'File Explorer' },
  { id: 'browser', name: 'Vault Browser' },
  { id: 'games', name: 'Activity Hub' },
  { id: 'profile', name: 'Profile' },
  { id: 'terminal', name: 'Terminal' },
  { id: 'notes', name: 'Notes' },
  { id: 'vault-math', name: 'VaultMath' },
  { id: 'calculator', name: 'Calculator' },
  { id: 'system-monitor', name: 'System Monitor' },
  { id: 'settings', name: 'Settings' },
  { id: 'vault-hub', name: 'Vault Hub' }
];

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const VSET_CLS = {
  root: 'vset-root flex h-full bg-[var(--vault-bg-secondary)] text-[var(--vault-text-primary)] font-[var(--vault-font-sans)] overflow-hidden relative',
  sidebar: 'vset-sidebar box-border w-[224px] max-[640px]:w-[170px] shrink-0 bg-[var(--vault-bg-tertiary)] border-0 border-r border-solid border-[var(--vault-border-subtle)] py-[14px] px-[10px] flex flex-col gap-[6px] overflow-y-auto',
  sidebarTitle: 'vset-sidebar-title text-[13px] font-bold tracking-[-0.01em] text-[var(--vault-text-primary)] pt-[2px] px-[10px] pb-[6px]',
  searchWrap: 'vset-search-wrap relative mx-[2px] mb-[8px]',
  searchIcon: 'vset-search-icon absolute left-[10px] top-1/2 -translate-y-1/2 text-[var(--vault-text-muted)] pointer-events-none inline-flex',
  searchInput: 'vset-search-input w-full box-border py-[7px] pr-[10px] pl-[30px] rounded-[8px] border border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-surface-raised)] text-[var(--vault-text-primary)] text-[12px] font-[inherit] outline-none transition-[border-color,background] duration-[140ms] ease-out focus:border-[var(--vault-accent-border)] focus:bg-[var(--vault-surface-hover)] placeholder:text-[var(--vault-text-muted)]',
  navBtn: 'vset-nav-btn flex items-center gap-[10px] w-full py-[8px] px-[11px] rounded-[8px] border border-solid border-transparent bg-transparent text-[var(--vault-text-secondary)] text-[12.5px] font-medium font-[inherit] cursor-pointer text-left transition-[background,color,border-color] duration-[140ms] ease-out hover:bg-[var(--vault-surface-hover)] hover:text-[var(--vault-text-primary)] [&.active]:bg-[var(--vault-accent-soft)] [&.active]:border-[var(--vault-accent-border)] [&.active]:text-[var(--vault-text-primary)] [&.active]:font-semibold',
  navIcon: 'vset-nav-icon inline-flex items-center text-inherit opacity-90',
  navChevron: 'vset-nav-chevron hidden ml-auto opacity-45 text-[16px] leading-none',
  sidebarFoot: 'vset-sidebar-foot mt-auto pt-[10px] px-[10px] pb-[2px] border-0 border-t border-solid border-[var(--vault-border-subtle)] text-[10.5px] text-[var(--vault-text-muted)] leading-[1.45]',

  main: 'vset-main flex-1 overflow-y-auto pt-[24px] px-[28px] pb-[36px] bg-[var(--vault-bg-primary)]',
  mobileTopbar: 'vset-mobile-topbar hidden',
  header: 'vset-header mb-[20px] pb-[14px] border-0 border-b border-solid border-[var(--vault-border-subtle)]',
  headerH2: 'm-0 text-[19px] font-bold tracking-[-0.02em] text-[var(--vault-text-primary)]',
  headerP: 'mt-[4px] mx-0 mb-0 text-[12.5px] text-[var(--vault-text-secondary)]',

  group: 'vset-group mb-[22px]',
  groupLabel: 'vset-group-label text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--vault-text-muted)] mt-0 mr-0 mb-[10px] ml-[2px]',
  panel: 'vset-panel bg-[var(--vault-surface-raised)] border border-solid border-[var(--vault-border-subtle)] rounded-[12px] overflow-hidden',
  row: 'vset-row flex items-center justify-between gap-[16px] py-[13px] px-[16px] border-0 border-b border-solid border-[var(--vault-border-subtle)] last:border-b-0',
  rowStack: 'vset-row vset-row--stack flex flex-col flex-nowrap items-stretch justify-between gap-[10px] min-w-0 py-[13px] px-[16px] border-0 border-b border-solid border-[var(--vault-border-subtle)] last:border-b-0',
  rowInfo: 'vset-row-info min-w-0 flex-1',
  rowTitle: 'vset-row-title text-[13px] font-semibold text-[var(--vault-text-primary)] leading-[1.3]',
  rowDesc: 'vset-row-desc text-[11.5px] text-[var(--vault-text-secondary)] mt-[2px] leading-[1.4]',
  monoVal: 'vset-mono-val font-[var(--vault-font-mono)] text-[11.5px] font-semibold tabular-nums text-[var(--vault-accent-light)]',

  kbdControls: 'vset-kbd-controls flex items-center gap-[6px] shrink-0',
  kbdBtn: 'vset-kbd-btn min-w-[112px] h-[30px] px-[11px] rounded-[7px] border border-solid border-[var(--vault-border-default)] bg-[rgba(255,255,255,0.04)] text-[var(--vault-text-primary)] font-[var(--vault-font-mono,monospace)] text-[11.5px] font-semibold cursor-pointer inline-flex items-center justify-center transition-[border-color,background,color] duration-[140ms] ease-out hover:border-[var(--vault-accent-border)] hover:bg-[var(--vault-surface-hover)] [&.is-custom]:border-[var(--vault-accent-border)] [&.is-custom]:text-[var(--vault-accent-light)] [&.is-recording]:border-[var(--vault-accent-primary)] [&.is-recording]:bg-[var(--vault-accent-soft)] [&.is-recording]:text-[#ffffff]',
  kbdConflict: 'vset-kbd-conflict mt-[4px] text-[11px] text-[#fbbf24]',

  themeGrid: 'vset-theme-grid grid grid-cols-3 max-[640px]:grid-cols-1 gap-[10px] p-[14px]',
  themeCard: 'vset-theme-card box-border py-[13px] px-[12px] rounded-[10px] border-[1.5px] border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-bg-secondary)] cursor-pointer text-left transition-[border-color,transform,box-shadow] duration-[140ms] ease-out font-[inherit] hover:border-[var(--vault-border-strong)] hover:-translate-y-[1px] [&.active]:border-[var(--vault-accent-primary)] [&.active]:shadow-[0_0_0_1px_var(--vault-accent-primary)]',
  themeSwatch: 'vset-theme-swatch h-[38px] rounded-[7px] mb-[9px] border border-solid border-[rgba(128,128,128,0.22)] flex items-center justify-center',
  themeName: 'vset-theme-name text-[12.5px] font-semibold text-[var(--vault-text-primary)]',
  themeDesc: 'vset-theme-desc text-[11px] text-[var(--vault-text-secondary)] mt-[2px]',

  accentRow: 'vset-accent-row flex flex-wrap items-center gap-[8px]',
  flexRow: 'vset-flex-row flex items-center gap-[14px] min-w-0',
  avatarSlot: 'vset-avatar-slot w-[46px] h-[46px] rounded-[11px] overflow-visible shrink-0 flex items-center justify-center',
  btnGroup: 'vset-btn-group flex gap-[8px] flex-wrap',

  accentChip: 'vset-accent-chip inline-flex items-center gap-[7px] py-[6px] px-[11px] rounded-[8px] border border-solid border-[var(--vault-border-subtle)] bg-transparent text-[var(--vault-text-primary)] text-[12px] font-medium font-[inherit] cursor-pointer transition-[background,border-color] duration-[140ms] ease-out hover:bg-[var(--vault-surface-hover)] [&.active]:border-[var(--vault-accent-primary)] [&.active]:bg-[var(--vault-accent-soft)] [&.active]:font-semibold',
  accentSwatch: 'vset-accent-swatch w-[12px] h-[12px] rounded-full shrink-0',
  customColorWrap: 'vset-custom-color-wrap inline-flex items-center gap-[6px] py-[4px] px-[8px] rounded-[8px] border border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-bg-secondary)]',
  colorPicker: 'vset-color-picker w-[24px] h-[24px] border-none p-0 bg-transparent cursor-pointer',

  wpTabs: 'vset-wp-tabs flex items-center gap-[4px] overflow-x-auto pb-[2px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
  wpTab: 'vset-wp-tab whitespace-nowrap shrink-0 py-[6px] px-[11px] rounded-[7px] border border-solid border-transparent bg-transparent text-[var(--vault-text-secondary)] text-[12px] font-semibold font-[inherit] cursor-pointer transition-[background,color,border-color] duration-[140ms] ease-out hover:bg-[var(--vault-surface-hover)] hover:text-[var(--vault-text-primary)] [&.active]:bg-[var(--vault-accent-soft)] [&.active]:border-[var(--vault-accent-border)] [&.active]:text-[var(--vault-text-primary)]',
  wpGallery: 'vset-wp-gallery grid grid-cols-[repeat(3,minmax(0,1fr))] max-[640px]:grid-cols-[repeat(2,minmax(0,1fr))] gap-[12px] max-[640px]:gap-[10px] w-full min-w-0 box-border',
  wpTile: 'vset-wp-tile group/wptile flex flex-col gap-[7px] p-[6px] rounded-[10px] border-[1.5px] border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-bg-secondary)] cursor-pointer text-left font-[inherit] min-w-0 w-full box-border overflow-hidden transition-[border-color,transform,box-shadow,background] duration-[140ms] ease-out hover:-translate-y-[1px] hover:border-[var(--vault-border-strong)] hover:bg-[var(--vault-surface-hover)] [&.active]:border-[var(--vault-accent-primary)] [&.active]:shadow-[0_0_0_1px_var(--vault-accent-primary)]',
  wpThumb: 'vset-wp-thumb relative w-full aspect-[16/9] rounded-[7px] overflow-hidden border border-solid border-[rgba(255,255,255,0.08)] bg-cover bg-center',
  wpImg: 'vset-wp-img w-full h-full object-cover block transition-[transform,opacity] duration-[240ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/wptile:scale-[1.035]',
  wpLiveCanvas: 'vset-wp-live-canvas w-full h-full object-cover block opacity-0 [&.is-live-ready]:opacity-100 transition-[transform,opacity] duration-[240ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/wptile:scale-[1.035]',
  wpPeekBtn: 'vset-wp-peek-btn absolute bottom-[6px] right-[6px] inline-flex items-center gap-[4px] py-[4px] px-[8px] rounded-[6px] border border-solid border-[rgba(255,255,255,0.16)] bg-[rgba(8,9,14,0.72)] backdrop-blur-[10px] text-[#f8fafc] text-[10.5px] font-semibold font-[inherit] cursor-pointer opacity-0 translate-y-[2px] transition-[opacity,transform,background,border-color] duration-[140ms] ease-out z-[2] group-hover/wptile:opacity-100 group-hover/wptile:translate-y-0 group-focus-within/wptile:opacity-100 group-focus-within/wptile:translate-y-0 group-[.active]/wptile:opacity-100 group-[.active]/wptile:translate-y-0 [@media(hover:none)]:opacity-92 [@media(hover:none)]:translate-y-0 hover:bg-[var(--vault-accent-primary)] hover:border-[var(--vault-accent-primary)] hover:text-[#ffffff]',
  wpCheck: 'vset-wp-check absolute top-[6px] right-[6px] w-[20px] h-[20px] rounded-full bg-[var(--vault-accent-primary)] text-[#ffffff] inline-flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.45)] z-[2]',
  wpMeta: 'vset-wp-meta pt-0 px-[3px] pb-[2px] min-w-0',
  wpTitle: 'vset-wp-title text-[12px] font-semibold text-[var(--vault-text-primary)] whitespace-nowrap overflow-hidden text-ellipsis leading-[1.3]',
  wpSub: 'vset-wp-sub text-[10.5px] text-[var(--vault-text-muted)] whitespace-nowrap overflow-hidden text-ellipsis mt-[2px] leading-[1.3]',

  peekBar: 'vset-peek-bar fixed left-1/2 bottom-[calc(28px+var(--safe-bottom,0px))] -translate-x-1/2 z-[99990] flex items-center gap-[12px] py-[8px] pr-[10px] pl-[16px] rounded-[14px] bg-[rgba(11,12,18,0.86)] [backdrop-filter:blur(22px)_saturate(1.3)] border border-solid border-[rgba(255,255,255,0.14)] shadow-[0_18px_48px_rgba(0,0,0,0.58)] text-[#f8fafc] font-[var(--vault-font-sans)] max-w-[calc(100vw-24px)] in-data-[theme=light]:bg-[rgba(255,255,255,0.88)] in-data-[theme=light]:border-[rgba(15,23,42,0.12)] in-data-[theme=light]:text-[#0f172a]',
  peekLabel: 'vset-peek-label text-[12.5px] font-semibold whitespace-nowrap overflow-hidden text-ellipsis max-w-[220px]',
  peekSub: 'vset-peek-sub text-[11px] font-medium opacity-65 ml-[6px]',
  peekActions: 'vset-peek-actions flex items-center gap-[6px] shrink-0',

  accentSuggest: 'vset-accent-suggest flex items-center justify-between gap-[12px] flex-wrap py-[9px] px-[12px] rounded-[9px] bg-[var(--vault-bg-secondary)] border border-solid border-[var(--vault-accent-border)]',
  accentSuggestInfo: 'vset-accent-suggest-info flex items-center gap-[9px] text-[12px] text-[var(--vault-text-primary)] min-w-0',
  accentSuggestActions: 'vset-accent-suggest-actions inline-flex items-center gap-[6px] shrink-0',

  segmented: 'vset-segmented inline-flex gap-[4px] p-[3px] rounded-[8px] bg-[var(--vault-bg-secondary)] border border-solid border-[var(--vault-border-subtle)]',
  segBtn: 'vset-seg-btn py-[5px] px-[12px] rounded-[6px] border-none bg-transparent text-[var(--vault-text-secondary)] text-[12px] font-semibold font-[inherit] cursor-pointer transition-[background,color] duration-[140ms] ease-out [&.active]:bg-[var(--vault-accent-primary)] [&.active]:text-[#ffffff]',
  input: 'vset-input py-[7px] px-[11px] rounded-[8px] border border-solid border-[var(--vault-border-default)] bg-[var(--vault-bg-secondary)] text-[var(--vault-text-primary)] text-[12px] font-[inherit] outline-none focus:border-[var(--vault-accent-primary)]',

  btn: 'vset-btn inline-flex items-center justify-center gap-[6px] py-[7px] px-[13px] rounded-[8px] border border-solid border-[var(--vault-border-default)] bg-[var(--vault-surface-raised)] text-[var(--vault-text-primary)] text-[12px] font-semibold font-[inherit] cursor-pointer transition-[background,border-color,transform] duration-[140ms] ease-out hover:bg-[var(--vault-surface-hover)] hover:border-[var(--vault-border-strong)] active:scale-[0.98]',
  btnPrimary: 'vset-btn vset-btn--primary inline-flex items-center justify-center gap-[6px] py-[7px] px-[13px] rounded-[8px] border border-solid border-[var(--vault-accent-primary)] bg-[var(--vault-accent-primary)] text-[#ffffff] text-[12px] font-semibold font-[inherit] cursor-pointer transition-[background,border-color,transform,filter] duration-[140ms] ease-out hover:brightness-[1.08] active:scale-[0.98]',
  btnDanger: 'vset-btn vset-btn--danger inline-flex items-center justify-center gap-[6px] py-[7px] px-[13px] rounded-[8px] border border-solid border-[rgba(239,68,68,0.45)] bg-[rgba(239,68,68,0.14)] text-[#f87171] text-[12px] font-semibold font-[inherit] cursor-pointer transition-[background,border-color,transform,color] duration-[140ms] ease-out hover:bg-[rgba(239,68,68,0.24)] hover:border-[rgba(239,68,68,0.7)] hover:text-[#fecaca] active:scale-[0.98]',
  btnRecording: 'vset-btn vset-btn--recording inline-flex items-center justify-center gap-[6px] py-[7px] px-[13px] rounded-[8px] border border-solid border-[#f59e0b] bg-[rgba(245,158,11,0.18)] text-[#fbbf24] text-[12px] font-semibold font-[inherit] cursor-pointer transition-[background,border-color,transform] duration-[140ms] ease-out hover:bg-[var(--vault-surface-hover)] hover:border-[var(--vault-border-strong)] active:scale-[0.98]',

  sliderWrap: 'vset-slider-wrap flex items-center gap-[12px] min-w-[190px]',
  slider: 'vset-slider flex-1 accent-[var(--vault-accent-primary)] cursor-pointer',

  appGrid: 'vset-app-grid grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-[8px]',
  appTile: 'vset-app-tile flex items-center gap-[9px] py-[8px] px-[10px] rounded-[9px] border border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-bg-secondary)] text-[var(--vault-text-primary)] text-[12px] font-medium cursor-pointer transition-[border-color,background] duration-[140ms] ease-out [&.selected]:border-[var(--vault-accent-border)] [&.selected]:bg-[var(--vault-accent-soft)]',

  potatoBanner: 'vset-potato-banner flex items-center justify-between gap-[16px] py-[15px] px-[16px] rounded-[12px] border border-solid border-[var(--vault-border-default)] bg-[var(--vault-surface-raised)] mb-[18px] [&.active]:border-[rgba(245,158,11,0.55)] [&.active]:bg-[rgba(245,158,11,0.08)]',

  modalBackdrop: 'vset-modal-backdrop absolute inset-0 bg-[rgba(5,5,10,0.72)] backdrop-blur-[8px] flex items-center justify-center z-[40] p-[20px]',
  modalCard: 'vset-modal-card w-full max-w-[390px] bg-[var(--vault-bg-tertiary)] border border-solid border-[var(--vault-border-default)] rounded-[14px] p-[20px] shadow-[0_24px_60px_rgba(0,0,0,0.65)]',
  modalH3: 'mt-0 mr-0 mb-[8px] ml-0 text-[16px] text-[var(--vault-text-primary)]',
  modalP: 'mt-0 mr-0 mb-[18px] ml-0 text-[12.5px] leading-[1.5] text-[var(--vault-text-secondary)]',
  modalActions: 'vset-modal-actions flex justify-end gap-[8px]',

  statusMsg: 'vset-status-msg text-[11.5px] min-h-[16px] mt-[6px] text-[var(--vault-accent-light)] [&.error]:text-[#f87171]',
  searchResultsBar: 'vset-search-results-bar flex items-center justify-between mb-[16px] py-[9px] px-[12px] rounded-[9px] bg-[var(--vault-accent-soft)] border border-solid border-[var(--vault-accent-border)] text-[12px] text-[var(--vault-text-primary)]',

  ambientGrid: 'vset-ambient-grid grid grid-cols-3 max-[640px]:grid-cols-1 gap-[9px]',
  ambientCard: 'vset-ambient-card p-[10px] rounded-[10px] border-[1.5px] border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-bg-secondary)] text-[var(--vault-text-primary)] text-left cursor-pointer font-[inherit] transition-[border-color,transform] duration-[140ms] ease-out hover:border-[var(--vault-border-strong)] hover:-translate-y-[1px] [&.active]:border-[var(--vault-accent-primary)] [&.active]:shadow-[0_0_0_1px_var(--vault-accent-primary)]',
  ambientSwatch: 'vset-ambient-swatch h-[30px] rounded-[6px] mb-[7px] border border-solid border-[rgba(255,255,255,0.08)]',
  ambientName: 'vset-ambient-name text-[12px] font-semibold',
  ambientDesc: 'vset-ambient-desc text-[10.5px] text-[var(--vault-text-muted)] mt-[2px] leading-[1.35]',

  presetGrid: 'vset-preset-grid grid grid-cols-3 max-[640px]:grid-cols-1 gap-[10px]',
  presetCard: 'vset-preset-card p-[12px] rounded-[10px] border border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-bg-secondary)] flex flex-col justify-between gap-[10px]',
  presetName: 'vset-preset-name text-[13px] font-bold text-[var(--vault-text-primary)]',
  presetDesc: 'vset-preset-desc text-[11px] text-[var(--vault-text-secondary)] leading-[1.4] mt-[3px]',

  customPresets: 'vset-custom-presets flex flex-col gap-[7px]',
  customPresetRow: 'vset-custom-preset-row flex items-center justify-between gap-[10px] py-[8px] px-[10px] rounded-[9px] border border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-bg-secondary)]',

  dockOrderList: 'vset-dock-order-list flex flex-col gap-[6px]',
  dockOrderRow: 'vset-dock-order-row flex items-center justify-between gap-[10px] py-[7px] px-[10px] rounded-[9px] border border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-bg-secondary)]',
  dockOrderLeft: 'vset-dock-order-left flex items-center gap-[9px] min-w-0 text-[12px] font-medium',
  dockOrderBtns: 'vset-dock-order-btns inline-flex items-center gap-[4px]',
  miniBtn: 'vset-mini-btn py-[3px] px-[8px] rounded-[6px] border border-solid border-[var(--vault-border-default)] bg-transparent text-[var(--vault-text-secondary)] text-[11px] font-semibold font-[inherit] cursor-pointer enabled:hover:bg-[var(--vault-surface-hover)] enabled:hover:text-[var(--vault-text-primary)] disabled:opacity-35 disabled:cursor-default',

  customWpRow: 'vset-custom-wp-row flex gap-[8px] flex-wrap items-center w-full min-w-0'
};

export function renderSwitch(id, checked, ariaLabel) {
  return `
    <label class="vset-switch relative inline-flex items-center w-[40px] h-[22px] shrink-0 cursor-pointer">
      <input type="checkbox" id="${id}" class="peer absolute opacity-0 w-0 h-0" ${checked ? 'checked' : ''} aria-label="${escapeHtml(ariaLabel)}">
      <span class="vset-switch-track absolute inset-0 rounded-full bg-[var(--vault-surface-hover)] border border-solid border-[var(--vault-border-default)] transition-[background,border-color] duration-[150ms] ease-out after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:w-[16px] after:h-[16px] after:rounded-full after:bg-[var(--vault-text-secondary)] after:transition-[transform,background] after:duration-[150ms] after:ease-[cubic-bezier(0.22,1,0.36,1)] peer-checked:bg-[var(--vault-accent-primary)] peer-checked:border-[var(--vault-accent-primary)] peer-checked:after:translate-x-[18px] peer-checked:after:bg-[#ffffff] peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--vault-accent-light)] peer-focus-visible:outline-offset-2"></span>
    </label>
  `;
}
