/**
 * uiPrimitives.js - Shared VaultOS Obsidian UI component class primitives,
 * shimmer skeleton loaders, and clean empty-state builders so every app
 * feels like part of the same OS instead of five different side projects.
 */

export const UI = Object.freeze({
  // Buttons (consistent 8px radius, crisp 1px border, adaptive theme tokens)
  btn: 'appearance-none inline-flex items-center justify-center gap-1.5 h-[32px] px-3 rounded-[8px] text-[12px] font-semibold font-[inherit] border border-solid border-[var(--vault-border-default)] bg-[var(--vault-surface-elevated)] text-[var(--vault-text-primary)] hover:bg-[var(--vault-surface-hover)] hover:border-[var(--vault-border-strong,var(--vault-border-default))] active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed transition-[background,border-color,transform] duration-150 cursor-pointer whitespace-nowrap',
  btnSm: 'appearance-none inline-flex items-center justify-center gap-1 h-[28px] px-2.5 rounded-[8px] text-[11.5px] font-semibold font-[inherit] border border-solid border-[var(--vault-border-default)] bg-[var(--vault-surface-elevated)] text-[var(--vault-text-primary)] hover:bg-[var(--vault-surface-hover)] active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed transition-[background,border-color,transform] duration-150 cursor-pointer whitespace-nowrap',
  btnPrimary: 'appearance-none inline-flex items-center justify-center gap-1.5 h-[32px] px-3 rounded-[8px] text-[12px] font-semibold font-[inherit] border border-solid border-[var(--vault-accent-primary)] bg-[var(--vault-accent-primary)] text-white hover:brightness-[1.08] active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed transition-[background,border-color,transform,filter] duration-150 cursor-pointer whitespace-nowrap',
  btnDanger: 'appearance-none inline-flex items-center justify-center gap-1.5 h-[32px] px-3 rounded-[8px] text-[12px] font-semibold font-[inherit] border border-solid border-rose-500/40 bg-rose-500/15 text-rose-300 in-data-[theme=light]:text-rose-700 hover:bg-rose-500/25 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed transition-[background,border-color,transform] duration-150 cursor-pointer whitespace-nowrap',
  btnGhost: 'appearance-none inline-flex items-center justify-center gap-1.5 h-[32px] px-2.5 rounded-[8px] text-[12px] font-semibold font-[inherit] border border-solid border-transparent bg-transparent text-[var(--vault-text-secondary)] hover:bg-[var(--vault-surface-hover)] hover:text-[var(--vault-text-primary)] active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed transition-[background,color,transform] duration-150 cursor-pointer whitespace-nowrap',

  // Inputs (consistent 8px radius, adaptive surface & focus ring)
  input: 'w-full h-[34px] px-3 rounded-[8px] text-[12.5px] font-[inherit] bg-[var(--vault-input-bg)] border border-solid border-[var(--vault-border-default)] text-[var(--vault-text-primary)] placeholder:text-[var(--vault-text-muted)] focus:border-[var(--vault-accent-primary)] box-border transition-[border-color,background] duration-150',

  // Tabs & Chips
  tab: 'appearance-none px-3 py-1.5 rounded-[8px] text-[12px] font-semibold font-[inherit] border border-solid border-transparent bg-transparent text-[var(--vault-text-secondary)] hover:text-[var(--vault-text-primary)] hover:bg-[var(--vault-surface-hover)] transition-[background,color,border-color] duration-150 whitespace-nowrap cursor-pointer',
  tabActive: 'appearance-none px-3 py-1.5 rounded-[8px] text-[12px] font-semibold font-[inherit] border border-solid border-[var(--vault-accent-border)] bg-[var(--vault-accent-soft)] text-[var(--vault-text-primary)] whitespace-nowrap cursor-pointer',
  chip: 'appearance-none px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium font-[inherit] border border-solid border-[var(--vault-border-default)] bg-[var(--vault-card-bg)] text-[var(--vault-text-secondary)] hover:bg-[var(--vault-surface-hover)] hover:text-[var(--vault-text-primary)] transition-[background,color,border-color] duration-150 cursor-pointer text-left',
  chipActive: 'appearance-none px-2.5 py-1.5 rounded-[8px] text-[12px] font-semibold font-[inherit] border border-solid border-[var(--vault-accent-border)] bg-[var(--vault-accent-soft)] text-[var(--vault-text-primary)] cursor-pointer text-left',

  // Surfaces & Elevation (unified 12px cards, 14px modals/popovers, --vault-shadow-*)
  card: 'rounded-[12px] border border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-card-bg)] p-3.5',
  modalBackdrop: 'fixed inset-0 z-[9500] bg-[var(--vault-surface-overlay)] flex items-center justify-center p-4',
  modalPanel: 'w-full max-w-[420px] rounded-[14px] border border-solid border-[var(--vault-border-default)] bg-[var(--vault-popover-bg)] text-[var(--vault-text-primary)] shadow-[var(--vault-shadow-lg,0_20px_50px_rgba(0,0,0,0.65))] p-4 flex flex-col gap-3',
  popover: 'rounded-[14px] border border-solid border-[var(--vault-border-default)] bg-[var(--vault-popover-bg)] text-[var(--vault-text-primary)] shadow-[var(--vault-shadow-lg,0_18px_44px_rgba(0,0,0,0.62))]',

  // Empty states & skeleton containers
  emptyWrap: 'flex flex-col items-center justify-center text-center py-10 px-6 gap-2.5 text-[var(--vault-text-muted)]',
  emptyIcon: 'w-11 h-11 rounded-[12px] border border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-surface-raised)] flex items-center justify-center text-[var(--vault-text-secondary)] mb-1',
});

function _esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Render a clean, uniform empty state with optional monochrome icon and primary CTA button.
 */
export function renderEmptyState({ iconSvg = '', title = 'Nothing here yet', subtitle = '', actionId = '', actionLabel = '' } = {}) {
  return `
    <div class="${UI.emptyWrap}">
      ${iconSvg ? `<div class="${UI.emptyIcon}">${iconSvg}</div>` : ''}
      <div class="text-[14px] font-semibold text-[var(--vault-text-primary)]">${_esc(title)}</div>
      ${subtitle ? `<div class="text-[12.5px] text-[var(--vault-text-muted)] max-w-[300px] leading-relaxed">${_esc(subtitle)}</div>` : ''}
      ${actionLabel ? `<button type="button" ${actionId ? `id="${_esc(actionId)}"` : ''} class="${UI.btnPrimary} mt-1.5">${_esc(actionLabel)}</button>` : ''}
    </div>
  `;
}

/**
 * Render a shimmer skeleton grid for catalog/card loaders (Vault Hub, UGS Hub, App Store).
 */
export function renderSkeletonCards(count = 8) {
  const items = [];
  for (let i = 0; i < count; i++) {
    items.push(`
      <div class="rounded-[12px] border border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-card-bg)] p-3 flex flex-col gap-2.5">
        <div class="vault-skeleton w-full h-[92px]"></div>
        <div class="vault-skeleton h-[14px] w-[72%]"></div>
        <div class="vault-skeleton h-[11px] w-[46%]"></div>
      </div>
    `);
  }
  return `<div class="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-3 p-1">${items.join('')}</div>`;
}

export default UI;
