import { getAppIconSvg } from '../../ui/IconRegistry.js';
import { UGS_DOC_URL, UGS_DISCORD_URL, UGS_REPO_URL } from '../ugs-hub/catalogService.js';

export const SVG_SEARCH = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
export const SVG_SHUFFLE = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>`;
export const SVG_STAR = (filled) => `<svg width="13" height="13" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
export const SVG_POPOUT = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;
export const SVG_BACK = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>`;
export const SVG_RELOAD = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>`;
export const SVG_FULLSCREEN = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;
export const SVG_MORE = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>`;
export const SVG_GLOBE = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
export const SVG_SWAP = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`;

export const LETTERS = ['ALL', '#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')];

export const HUB_CLS = {
  btn: 'vg-btn appearance-none border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.11))] bg-[var(--vault-surface-raised,rgba(255,255,255,0.045))] text-[var(--vault-text-primary,#e4e4ee)] [font-family:inherit] text-[12.5px] font-medium h-[34px] px-[12px] rounded-[8px] cursor-pointer inline-flex items-center gap-[6px] whitespace-nowrap shrink-0 box-border transition-[background-color,border-color,color] duration-140 ease-in-out hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.09))] hover:border-[var(--vault-border-strong,rgba(255,255,255,0.2))]',
  btnAccent: 'vg-btn vg-btn--accent appearance-none border border-solid border-[rgba(196,181,253,0.34)] bg-[#8b5cf6] text-white [font-family:inherit] text-[12.5px] font-semibold h-[34px] px-[12px] rounded-[8px] cursor-pointer inline-flex items-center gap-[6px] whitespace-nowrap shrink-0 box-border transition-[background-color,border-color,color] duration-140 ease-in-out hover:bg-[#7c3aed] hover:border-[rgba(221,214,254,0.52)]',
  playerBtn: 'vg-btn appearance-none border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.11))] bg-[var(--vault-surface-raised,rgba(255,255,255,0.045))] text-[var(--vault-text-primary,#e4e4ee)] [font-family:inherit] text-[12.5px] font-medium h-[34px] px-[12px] rounded-[8px] cursor-pointer inline-flex items-center gap-[6px] whitespace-nowrap shrink-0 box-border transition-[background-color,border-color,color] duration-140 ease-in-out hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.09))] hover:border-[var(--vault-border-strong,rgba(255,255,255,0.2))] in-data-[shell-mode=phone]:min-h-[40px] in-data-[shell-mode=phone]:min-w-[40px] in-data-[shell-mode=phone]:px-[10px] in-data-[shell-mode=phone]:justify-center in-data-[touch-layout=tablet-slideover]:min-h-[40px] in-data-[touch-layout=tablet-slideover]:min-w-[40px] in-data-[touch-layout=tablet-slideover]:px-[10px] in-data-[touch-layout=tablet-slideover]:justify-center max-[640px]:min-h-[40px] max-[640px]:min-w-[40px] max-[640px]:px-[10px] max-[640px]:justify-center',
  card: 'vg-card [content-visibility:auto] [contain-intrinsic-size:auto_64px] flex items-center gap-[11px] py-[10px] px-[11px] bg-[var(--vault-surface-base,rgba(18,19,28,0.84))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.075))] rounded-[10px] cursor-pointer text-left min-w-0 box-border transition-[background-color,border-color,transform] duration-140 ease-in-out hover:bg-[var(--vault-surface-hover,rgba(25,27,40,0.94))] hover:border-[rgba(139,92,246,0.46)] hover:-translate-y-px',
  cardBadge: "vg-card-badge w-[38px] h-[38px] rounded-[8px] flex items-center justify-center font-[var(--vault-font-display,'Plus_Jakarta_Sans',sans-serif)] text-[12.5px] font-bold tracking-[-0.02em] shrink-0 border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] box-border",
  cardInfo: 'vg-card-info flex-1 min-w-0 flex flex-col gap-[3px]',
  cardTitle: 'vg-card-title text-[13px] font-semibold text-[var(--vault-text-primary,#f4f4f7)] whitespace-nowrap overflow-hidden text-ellipsis',
  cardMetaRow: 'vg-card-meta flex items-center gap-[6px] min-w-0',
  cardProviderTag: 'vg-provider-tag text-[10.5px] font-medium font-[var(--vault-font-mono,monospace)] tracking-[0.01em]',
  cardSwitchWrap: 'vg-card-switch inline-flex items-center gap-[2px] p-[1.5px] rounded-[5px] bg-[rgba(6,7,12,0.72)] border border-solid border-[rgba(255,255,255,0.09)]',
  cardSwitchBtn: 'vg-card-switch-btn appearance-none border-0 bg-transparent text-[10px] font-semibold font-[var(--vault-font-mono,monospace)] leading-none px-[5px] py-[3px] rounded-[3.5px] text-[var(--vault-text-muted,#8d8ea4)] cursor-pointer transition-[background-color,color] duration-120 ease-in-out hover:text-white',
  cardActions: 'vg-card-actions flex items-center gap-[2px] shrink-0',
  iconBtn: 'vg-icon-btn appearance-none border-0 bg-transparent text-[var(--vault-text-muted,#9696ac)] w-[28px] h-[28px] rounded-[6px] inline-flex items-center justify-center cursor-pointer transition-[background-color,color] duration-120 ease-in-out hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.08))] hover:text-[var(--vault-text-primary,#f4f4f7)] [&.is-fav]:text-[#f59e0b]',
  spinner: 'vg-spinner w-[28px] h-[28px] rounded-full border-[2.5px] border-solid border-[rgba(139,92,246,0.22)] border-t-[#8b5cf6] animate-[spin_0.8s_linear_infinite] box-border',
};

export function buildActivityHubHtml(defaultProvider = 'ugs') {
  const hideCompactSpan = '[&_span]:in-data-[shell-mode=phone]:hidden [&_span]:in-data-[touch-layout=tablet-slideover]:hidden [&_span]:max-[640px]:hidden';
  const hideCompactBtn = 'in-data-[shell-mode=phone]:hidden in-data-[touch-layout=tablet-slideover]:hidden max-[640px]:hidden';

  return `
    <div class="vg-root flex flex-col h-full bg-[var(--vault-window-content-bg,#0a0b10)] text-[var(--vault-text-primary,#f4f4f7)] font-[var(--vault-font-sans,'DM_Sans',-apple-system,BlinkMacSystemFont,'Segoe_UI',sans-serif)] relative overflow-hidden">
      <header class="vg-header flex items-center justify-between gap-[12px] py-[11px] px-[18px] bg-[var(--vault-surface-base,rgba(14,15,22,0.96))] border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] shrink-0 flex-wrap in-data-[shell-mode=phone]:py-[10px] in-data-[shell-mode=phone]:px-[12px] in-data-[shell-mode=phone]:gap-[8px] in-data-[touch-layout=tablet-slideover]:py-[10px] in-data-[touch-layout=tablet-slideover]:px-[12px] in-data-[touch-layout=tablet-slideover]:gap-[8px]">
        <div class="vg-brand flex items-center gap-[10px] min-w-0 shrink-0">
          ${getAppIconSvg('games', { size: 28, variant: 'tile' })}
          <div>
            <div class="vg-brand-title font-[var(--vault-font-display,'Plus_Jakarta_Sans',sans-serif)] text-[15px] font-bold tracking-[-0.015em] text-[var(--vault-text-primary,#f4f4f7)] whitespace-nowrap">Activity Hub</div>
            <div class="vg-meta-line flex items-center gap-[7px] text-[12px] text-[var(--vault-text-muted,#9696ac)] tabular-nums whitespace-nowrap">
              <span id="vg-count">Loading catalog...</span>
              <span aria-hidden="true">·</span>
              <button type="button" class="vg-credit-trigger appearance-none border-0 bg-transparent text-[#a78bfa] [font:inherit] font-medium p-0 cursor-pointer underline decoration-[rgba(167,139,250,0.4)] underline-offset-[3px] transition-[color] duration-140 ease-in-out hover:text-[#c4b5fd]" id="vg-credits-btn">UGS &amp; Zen.ggs</button>
            </div>
          </div>
        </div>

        <div class="vg-search-wrap flex-[1_1_220px] max-w-[380px] relative flex items-center">
          <span class="vg-search-icon absolute left-[11px] text-[var(--vault-text-muted,#9696ac)] pointer-events-none inline-flex">${SVG_SEARCH}</span>
          <input type="text" id="vg-search" class="vg-search-input w-full h-[36px] px-[34px] bg-[var(--vault-surface-sunken,rgba(8,8,14,0.85))] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.1))] rounded-[8px] text-[var(--vault-text-primary,#f4f4f7)] text-[13px] [font-family:inherit] box-border transition-[border-color] duration-140 ease-in-out focus:outline-none focus:border-[rgba(139,92,246,0.58)]" placeholder="Search catalog... (press /)" autocomplete="off" spellcheck="false" />
          <button type="button" id="vg-search-clear" class="vg-search-clear absolute right-[6px] w-[24px] h-[24px] border-0 bg-transparent text-[var(--vault-text-muted,#9696ac)] rounded-[5px] cursor-pointer hidden [&.visible]:inline-flex items-center justify-center text-[15px] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.08))] hover:text-[var(--vault-text-primary,#f4f4f7)]" aria-label="Clear search">×</button>
        </div>

        <div class="vg-toolbar-right flex items-center gap-[8px] shrink-0 flex-wrap in-data-[shell-mode=phone]:w-full in-data-[shell-mode=phone]:justify-between in-data-[touch-layout=tablet-slideover]:w-full in-data-[touch-layout=tablet-slideover]:justify-between">
          <div class="vg-seg inline-flex items-center gap-[2px] p-[3px] bg-[var(--vault-surface-sunken,rgba(8,8,14,0.78))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] rounded-[8px]" role="tablist" aria-label="Library view">
            <button type="button" class="vg-seg-btn active appearance-none border-0 bg-transparent text-[var(--vault-text-secondary,#9b9cb0)] [font-family:inherit] text-[12px] font-medium h-[28px] px-[10px] rounded-[6px] cursor-pointer whitespace-nowrap transition-[background-color,color] duration-140 ease-in-out hover:text-[var(--vault-text-primary,#f4f4f7)] [&.active]:bg-[rgba(139,92,246,0.22)] [&.active]:text-[#c4b5fd] [&.active]:font-semibold" data-view="all" role="tab" aria-selected="true">All</button>
            <button type="button" class="vg-seg-btn appearance-none border-0 bg-transparent text-[var(--vault-text-secondary,#9b9cb0)] [font-family:inherit] text-[12px] font-medium h-[28px] px-[10px] rounded-[6px] cursor-pointer whitespace-nowrap transition-[background-color,color] duration-140 ease-in-out hover:text-[var(--vault-text-primary,#f4f4f7)] [&.active]:bg-[rgba(139,92,246,0.22)] [&.active]:text-[#c4b5fd] [&.active]:font-semibold" data-view="favorites" role="tab" aria-selected="false">Favorites</button>
            <button type="button" class="vg-seg-btn appearance-none border-0 bg-transparent text-[var(--vault-text-secondary,#9b9cb0)] [font-family:inherit] text-[12px] font-medium h-[28px] px-[10px] rounded-[6px] cursor-pointer whitespace-nowrap transition-[background-color,color] duration-140 ease-in-out hover:text-[var(--vault-text-primary,#f4f4f7)] [&.active]:bg-[rgba(139,92,246,0.22)] [&.active]:text-[#c4b5fd] [&.active]:font-semibold" data-view="recent" role="tab" aria-selected="false">Recent</button>
          </div>

          <div class="vg-pref-wrap inline-flex items-center gap-[5px] pl-[8px] pr-[3px] py-[3px] bg-[var(--vault-surface-sunken,rgba(8,8,14,0.78))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] rounded-[8px]" title="Default source when a game is available on both UGS and Zen.ggs">
            <span class="text-[11px] text-[var(--vault-text-muted,#8e8fa6)] font-medium whitespace-nowrap in-data-[shell-mode=phone]:hidden">Prefer</span>
            <button type="button" class="vg-default-prov-btn ${defaultProvider === 'ugs' ? 'active' : ''} appearance-none border-0 bg-transparent text-[var(--vault-text-secondary,#9b9cb0)] [font-family:inherit] text-[11.5px] font-semibold h-[26px] px-[8px] rounded-[5px] cursor-pointer whitespace-nowrap transition-[background-color,color] duration-140 ease-in-out hover:text-white [&.active]:bg-[rgba(16,185,129,0.20)] [&.active]:text-[#34d399]" data-default-provider="ugs" aria-pressed="${defaultProvider === 'ugs'}">UGS</button>
            <button type="button" class="vg-default-prov-btn ${defaultProvider === 'zen' ? 'active' : ''} appearance-none border-0 bg-transparent text-[var(--vault-text-secondary,#9b9cb0)] [font-family:inherit] text-[11.5px] font-semibold h-[26px] px-[8px] rounded-[5px] cursor-pointer whitespace-nowrap transition-[background-color,color] duration-140 ease-in-out hover:text-white [&.active]:bg-[rgba(139,92,246,0.24)] [&.active]:text-[#c4b5fd]" data-default-provider="zen" aria-pressed="${defaultProvider === 'zen'}">Zen</button>
          </div>

          <button type="button" class="${HUB_CLS.btn}" id="vg-random-btn" title="Open a random item">
            ${SVG_SHUFFLE}
            <span class="in-data-[shell-mode=phone]:hidden">Random</span>
          </button>
        </div>
      </header>

      <nav class="vg-alpha-bar flex items-center gap-[3px] py-[8px] px-[18px] bg-[var(--vault-surface-base,rgba(11,12,18,0.94))] border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.065))] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden shrink-0" id="vg-alpha-bar" aria-label="Filter by starting letter">
        ${LETTERS.map((l) => `<button type="button" class="vg-alpha-btn appearance-none border border-solid border-transparent bg-transparent text-[var(--vault-text-muted,#9696ac)] font-[var(--vault-font-mono,monospace)] text-[11.5px] font-medium min-w-[28px] h-[26px] px-[7px] rounded-[6px] cursor-pointer whitespace-nowrap shrink-0 box-border transition-[background-color,color,border-color] duration-120 ease-in-out hover:not-disabled:bg-[var(--vault-surface-hover,rgba(255,255,255,0.06))] hover:not-disabled:text-[var(--vault-text-primary,#f4f4f7)] [&.active]:bg-[rgba(139,92,246,0.18)] [&.active]:border-[rgba(139,92,246,0.44)] [&.active]:text-[#c4b5fd] disabled:opacity-28 disabled:cursor-default ${l === 'ALL' ? 'active' : ''}" data-letter="${l}">${l === 'ALL' ? 'All' : l}</button>`).join('')}
      </nav>

      <div class="vg-library flex-1 overflow-y-auto p-[18px] flex flex-col gap-[14px]" id="vg-library">
        <div class="vg-source-strip flex items-center justify-between gap-[12px] flex-wrap py-[10px] px-[14px] bg-[rgba(139,92,246,0.07)] border border-solid border-[rgba(139,92,246,0.22)] rounded-[10px] text-[12px] text-[var(--vault-text-secondary,#c8cbd8)]">
          <span id="vg-sync-status">Unified library combining <strong>UGS</strong> &amp; <strong>Zen.ggs</strong> — duplicates merged automatically; switch source on any dual-source item.</span>
          <div class="flex items-center gap-[12px] flex-wrap [&_a]:text-[#a78bfa] [&_a]:no-underline [&_a]:font-medium [&_a]:whitespace-nowrap [&_a]:hover:underline">
            <a href="${UGS_DOC_URL}" target="_blank" rel="noopener noreferrer">UGS Doc</a>
            <a href="${UGS_REPO_URL}" target="_blank" rel="noopener noreferrer">UGS Mirror</a>
          </div>
        </div>

        <div id="vg-daily-bar" class="flex flex-col gap-[8px]"></div>

        <div class="vg-grid grid grid-cols-[repeat(auto-fill,minmax(225px,1fr))] gap-[10px]" id="vg-grid"></div>
        <div class="vg-state flex-1 min-h-[240px] flex flex-col items-center justify-center text-center gap-[10px] py-[36px] px-[20px] text-[var(--vault-text-muted,#9696ac)] [&[hidden]]:hidden [&_h3]:m-0 [&_h3]:font-[var(--vault-font-display,'Plus_Jakarta_Sans',sans-serif)] [&_h3]:text-[16px] [&_h3]:font-semibold [&_h3]:text-[var(--vault-text-primary,#f4f4f7)] [&_p]:m-0 [&_p]:max-w-[420px] [&_p]:text-[13px] [&_p]:leading-[1.55]" id="vg-state" hidden></div>
        <div class="vg-load-more-wrap flex justify-center pt-[8px] pb-[18px] [&[hidden]]:hidden" id="vg-load-more-wrap" hidden>
          <button type="button" class="${HUB_CLS.btn}" id="vg-load-more-btn">Load More Items</button>
        </div>
      </div>

      <section class="vg-player absolute inset-0 bg-[#06070b] hidden [&.active]:flex flex-col z-20" id="vg-player" aria-label="Activity viewer">
        <div class="vg-player-bar flex items-center justify-between gap-[10px] py-[8px] px-[12px] bg-[rgba(14,15,22,0.98)] border-b border-solid border-white/[0.085] shrink-0 relative z-[5] in-data-[shell-mode=phone]:py-[6px] in-data-[shell-mode=phone]:px-[10px] in-data-[shell-mode=phone]:gap-[6px] in-data-[touch-layout=tablet-slideover]:py-[6px] in-data-[touch-layout=tablet-slideover]:px-[10px] in-data-[touch-layout=tablet-slideover]:gap-[6px] max-[640px]:py-[6px] max-[640px]:px-[10px] max-[640px]:gap-[6px]">
          <div class="vg-player-left flex items-center gap-[8px] min-w-0 flex-auto">
            <button type="button" class="${HUB_CLS.playerBtn} ${hideCompactSpan}" id="vg-back-btn">
              ${SVG_BACK}
              <span>Library</span>
            </button>
            <span class="vg-player-title font-[var(--vault-font-display,'Plus_Jakarta_Sans',sans-serif)] text-[14px] font-semibold text-[#f4f4f7] whitespace-nowrap overflow-hidden text-ellipsis min-w-0" id="vg-player-title"></span>
            <div class="vg-player-source-slot flex items-center shrink-0" id="vg-player-source-slot"></div>
          </div>

          <div class="vg-player-actions flex items-center gap-[6px] shrink-0">
            <button type="button" class="${HUB_CLS.playerBtn} ${hideCompactSpan} [&[hidden]]:hidden" id="vg-player-boost" title="Perf Boost (UGS): caps Retina DPR to 1x and enables WebGL high-performance hints">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
              <span>Boost: On</span>
            </button>
            <button type="button" class="${HUB_CLS.playerBtn} ${hideCompactSpan}" id="vg-player-fav" title="Toggle Favorite">
              ${SVG_STAR(false)}
              <span>Favorite</span>
            </button>
            <button type="button" class="${HUB_CLS.playerBtn} ${hideCompactBtn}" id="vg-player-reload" title="Reload game">
              ${SVG_RELOAD}
              <span>Reload</span>
            </button>
            <button type="button" class="${HUB_CLS.playerBtn} ${hideCompactSpan}" id="vg-player-fs" title="Fullscreen">
              ${SVG_FULLSCREEN}
              <span>Fullscreen</span>
            </button>
            <button type="button" class="${HUB_CLS.playerBtn} ${hideCompactBtn} [&[hidden]]:hidden" id="vg-player-browser" title="Open in Vault Browser (uses WebBridge compat proxy)" hidden>
              ${SVG_GLOBE}
              <span>Browser</span>
            </button>
            <button type="button" class="${HUB_CLS.btnAccent} ${hideCompactBtn}" id="vg-player-popout" title="Open in a new tab">
              ${SVG_POPOUT}
              <span>Pop Out</span>
            </button>
            <div class="vg-more-wrap relative hidden shrink-0 in-data-[shell-mode=phone]:inline-flex in-data-[touch-layout=tablet-slideover]:inline-flex max-[640px]:inline-flex">
              <button type="button" class="${HUB_CLS.playerBtn}" id="vg-player-more-btn" title="More actions" aria-label="More player actions" aria-haspopup="menu" aria-expanded="false">
                ${SVG_MORE}
              </button>
              <div class="vg-more-menu absolute top-[calc(100%+6px)] right-0 min-w-[184px] p-[6px] rounded-[12px] bg-[rgba(16,17,26,0.98)] border border-solid border-white/[0.12] shadow-[0_18px_42px_rgba(0,0,0,0.58)] hidden [&.open]:flex flex-col gap-[4px] z-40" id="vg-player-more-menu" role="menu">
                <button type="button" class="vg-more-item flex items-center gap-[10px] w-full min-h-[40px] py-[8px] px-[10px] border-0 rounded-[8px] bg-transparent text-[#c4b5fd] [font-family:inherit] text-[13px] font-medium cursor-pointer text-left whitespace-nowrap hover:bg-white/[0.08] active:bg-white/[0.08] [&[hidden]]:hidden" id="vg-more-switch" role="menuitem" hidden>
                  ${SVG_SWAP}
                  <span id="vg-more-switch-label">Switch Source</span>
                </button>
                <button type="button" class="vg-more-item flex items-center gap-[10px] w-full min-h-[40px] py-[8px] px-[10px] border-0 rounded-[8px] bg-transparent text-[#f4f4f7] [font-family:inherit] text-[13px] font-medium cursor-pointer text-left whitespace-nowrap hover:bg-white/[0.08] active:bg-white/[0.08]" id="vg-more-reload" role="menuitem">
                  ${SVG_RELOAD}
                  <span>Reload</span>
                </button>
                <button type="button" class="vg-more-item flex items-center gap-[10px] w-full min-h-[40px] py-[8px] px-[10px] border-0 rounded-[8px] bg-transparent text-[#f4f4f7] [font-family:inherit] text-[13px] font-medium cursor-pointer text-left whitespace-nowrap hover:bg-white/[0.08] active:bg-white/[0.08] [&[hidden]]:hidden" id="vg-more-browser" role="menuitem" hidden>
                  ${SVG_GLOBE}
                  <span>Open in Vault Browser</span>
                </button>
                <button type="button" class="vg-more-item flex items-center gap-[10px] w-full min-h-[40px] py-[8px] px-[10px] border-0 rounded-[8px] bg-transparent text-[#c4b5fd] [font-family:inherit] text-[13px] font-medium cursor-pointer text-left whitespace-nowrap hover:bg-white/[0.08] active:bg-white/[0.08]" id="vg-more-popout" role="menuitem">
                  ${SVG_POPOUT}
                  <span>Pop Out in New Tab</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="vg-player-stage flex-1 relative bg-black overflow-hidden" id="vg-player-stage">
          <iframe
            id="vg-player-ugs-iframe"
            class="vg-player-iframe absolute inset-0 w-full h-full border-0 block bg-black [&[hidden]]:hidden"
            sandbox="allow-scripts allow-forms allow-pointer-lock allow-modals allow-popups"
            allow="fullscreen; gamepad; autoplay; clipboard-write"
            referrerpolicy="no-referrer"
            title="Activity Viewer (UGS)"
            hidden
          ></iframe>
          <iframe
            id="vg-player-zen-iframe"
            class="vg-player-iframe absolute inset-0 w-full h-full border-0 block bg-black [&[hidden]]:hidden"
            sandbox="allow-scripts allow-same-origin allow-forms allow-pointer-lock allow-modals allow-popups allow-popups-to-escape-sandbox allow-downloads"
            allow="fullscreen; gamepad; autoplay; clipboard-write"
            referrerpolicy="no-referrer"
            title="Activity Viewer (Zen.ggs)"
            hidden
          ></iframe>
          <div class="vg-player-overlay absolute inset-0 bg-[rgba(8,9,14,0.92)] hidden [&.visible]:flex flex-col items-center justify-center gap-[12px] p-[24px] text-center z-10" id="vg-player-overlay"></div>
        </div>
      </section>

      <div class="vg-modal-backdrop absolute inset-0 bg-[rgba(4,5,10,0.68)] backdrop-blur-[6px] hidden [&.open]:flex items-center justify-center p-[20px] z-30" id="vg-credits-modal" role="dialog" aria-modal="true" aria-labelledby="vg-credits-heading">
        <div class="vg-modal w-full max-w-[460px] bg-[var(--vault-surface-elevated,#12131d)] border border-solid border-[var(--vault-border-strong,rgba(255,255,255,0.14))] rounded-[12px] p-[22px] flex flex-col gap-[14px] box-border [&_h3]:m-0 [&_h3]:font-[var(--vault-font-display,'Plus_Jakarta_Sans',sans-serif)] [&_h3]:text-[16px] [&_h3]:font-bold [&_h3]:text-[var(--vault-text-primary,#f4f4f7)] [&_p]:m-0 [&_p]:text-[13px] [&_p]:leading-[1.6] [&_p]:text-[var(--vault-text-secondary,#b4b5c6)]">
          <h3 id="vg-credits-heading">Activity Hub Sources &amp; Attribution</h3>
          <p>
            Activity Hub combines the standalone HTML5 <strong>UGS</strong> community archive (streamed via jsDelivr) with the sandboxed <strong>Zen.ggs</strong> catalog into one deduplicated library. When a title exists in both sources, only one card appears and you can switch providers anytime.
          </p>
          <div class="vg-modal-links flex flex-col gap-[8px] py-[12px] border-t border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] [&_a]:text-[#a78bfa] [&_a]:text-[13px] [&_a]:no-underline [&_a]:flex [&_a]:items-center [&_a]:justify-between [&_a]:py-[6px] [&_a]:px-[8px] [&_a]:rounded-[6px] [&_a]:transition-[background-color] [&_a]:duration-120 [&_a]:ease-in-out [&_a]:hover:bg-[rgba(139,92,246,0.10)]">
            <a href="${UGS_DOC_URL}" target="_blank" rel="noopener noreferrer">
              <span>UGS Community Index Doc</span>
              ${SVG_POPOUT}
            </a>
            <a href="${UGS_DISCORD_URL}" target="_blank" rel="noopener noreferrer">
              <span>UGS Community Discord</span>
              ${SVG_POPOUT}
            </a>
            <a href="${UGS_REPO_URL}" target="_blank" rel="noopener noreferrer">
              <span>bubbls/ugs-singlefile Archive</span>
              ${SVG_POPOUT}
            </a>
          </div>
          <div class="vg-modal-footer flex justify-end">
            <button type="button" class="${HUB_CLS.btn}" id="vg-credits-close">Close</button>
          </div>
        </div>
      </div>
    </div>
  `;
}
