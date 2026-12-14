import soundEngine from '../../core/SoundEngine.js';

const STUDIO_STYLE_ID = 'vault-avatar-studio-styles';

export const QUICK_SWATCHES = [
  '#f8fafc', '#94a3b8', '#0f172a', '#ef4444', '#f97316', '#fbbf24',
  '#34d399', '#22d3ee', '#38bdf8', '#6366f1', '#a855f7', '#f472b6'
];

export const MONO_PALETTES = [
  { bg1: '#8b5cf6', bg2: '#1e1b4b', fg: '#ffffff' },
  { bg1: '#38bdf8', bg2: '#0c2340', fg: '#ffffff' },
  { bg1: '#f43f5e', bg2: '#2d0b1a', fg: '#ffffff' },
  { bg1: '#10b981', bg2: '#07241e', fg: '#ffffff' },
  { bg1: '#f59e0b', bg2: '#2b1608', fg: '#ffffff' },
  { bg1: '#ec4899', bg2: '#1f0d2b', fg: '#ffffff' },
  { bg1: '#e2e8f0', bg2: '#475569', fg: '#0f172a' },
  { bg1: '#fbbf24', bg2: '#09090b', fg: '#fef08a' }
];

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function clickSfx() {
  try { soundEngine.playClick(); } catch {}
}

export const VAS_CLS = {
  root: 'vas-root flex flex-col gap-[12px] text-[var(--vault-text-primary,#f1f5f9)] text-[12.5px] box-border [&_*,&]:box-border',
  mono: 'vas-mono font-[var(--vault-font-mono,ui-monospace,SFMono-Regular,Menlo,monospace)] tabular-nums',
  previewStrip: 'vas-preview-strip flex items-center justify-between flex-wrap gap-[12px] py-[12px] px-[14px] rounded-[10px] bg-[var(--vault-input-bg,rgba(255,255,255,0.035))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))]',
  previewSizes: 'vas-preview-sizes flex items-end gap-[16px]',
  previewSlot: 'vas-preview-slot flex flex-col items-center gap-[5px]',
  previewLabel: 'vas-preview-label text-[10.5px] text-[var(--vault-text-muted,#94a3b8)]',
  tabs: 'vas-tabs flex flex-wrap gap-[4px] p-[3px] rounded-[9px] bg-[var(--vault-input-bg,rgba(255,255,255,0.04))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]',
  tab: 'vas-tab flex-1 min-w-[92px] py-[7px] px-[10px] border-0 rounded-[6px] bg-transparent text-[var(--vault-text-secondary,#94a3b8)] text-[12px] font-semibold cursor-pointer transition-[background,color] duration-140 ease-in-out whitespace-nowrap hover:text-[var(--vault-text-primary,#fff)] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.05))] [&.is-active]:bg-[var(--vault-accent-primary,#8b5cf6)] [&.is-active]:text-white',
  subtabs: 'vas-subtabs flex flex-wrap gap-[4px]',
  btn: 'vas-btn py-[5px] px-[10px] rounded-[6px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.1))] bg-[var(--vault-input-bg,rgba(255,255,255,0.04))] text-[var(--vault-text-secondary,#cbd5e1)] text-[11.5px] font-medium cursor-pointer transition-[background,color,border-color] duration-120 ease-in-out whitespace-nowrap hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.09))] hover:text-[var(--vault-text-primary,#fff)] [&.is-active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.22))] [&.is-active]:border-[var(--vault-accent-border,rgba(139,92,246,0.5))] [&.is-active]:text-[var(--vault-accent-primary,#c4b5fd)] [&.is-active]:font-semibold [&.is-primary]:bg-[var(--vault-accent-primary,#8b5cf6)] [&.is-primary]:border-transparent [&.is-primary]:text-white [&.is-primary]:font-semibold [&.is-danger]:hover:border-[rgba(244,63,94,0.5)] [&.is-danger]:hover:text-[#fb7185] disabled:opacity-40 disabled:cursor-not-allowed',
  presetGrid: 'vas-preset-grid grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-[8px]',
  presetItem: 'vas-preset-item flex flex-col items-center gap-[4px] py-[6px] px-[4px] rounded-[9px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] bg-[var(--vault-card-bg,rgba(255,255,255,0.025))] cursor-pointer transition-[transform,border-color,background] duration-120 ease-in-out text-[var(--vault-text-secondary,#cbd5e1)] hover:-translate-y-px hover:border-white/[0.24] [&.is-selected]:border-[var(--vault-accent-primary,#8b5cf6)] [&.is-selected]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.18))] [&.is-selected]:text-[var(--vault-text-primary,#fff)]',
  presetName: 'vas-preset-name text-[10px] max-w-full overflow-hidden text-ellipsis whitespace-nowrap',
  section: 'vas-section flex flex-col gap-[8px] p-[12px] rounded-[10px] bg-[var(--vault-card-bg,rgba(255,255,255,0.025))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]',
  secTitle: 'vas-sec-title text-[11px] font-bold tracking-[0.04em] uppercase text-[var(--vault-text-muted,#94a3b8)]',
  row: 'vas-row flex items-center gap-[8px] flex-wrap',
  input: 'vas-input flex-1 min-w-0 py-[7px] px-[10px] rounded-[7px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.14))] bg-[var(--vault-input-bg,rgba(0,0,0,0.24))] text-[var(--vault-text-primary,#fff)] text-[12.5px] outline-none focus:border-[var(--vault-accent-primary,#8b5cf6)]',
  sliderRow: 'vas-slider-row grid grid-cols-[72px_1fr_44px] items-center gap-[8px] text-[11.5px] text-[var(--vault-text-secondary,#cbd5e1)]',
  range: 'vas-range w-full [accent-color:var(--vault-accent-primary,#8b5cf6)] cursor-pointer',
  swatches: 'vas-swatches flex flex-wrap gap-[5px] items-center',
  swatch: 'vas-swatch w-[20px] h-[20px] rounded-[5px] border-[1.5px] border-solid border-white/[0.22] cursor-pointer p-0 hover:scale-110',
  colorIn: 'vas-color-in w-[26px] h-[24px] p-0 border border-solid border-white/20 rounded-[5px] bg-transparent cursor-pointer',
  codGrid: 'vas-cod-grid grid grid-cols-[244px_minmax(0,1fr)] gap-[12px] items-start max-[720px]:grid-cols-1',
  canvasCol: 'vas-canvas-col flex flex-col gap-[8px]',
  emblemStage: 'vas-emblem-stage w-[240px] h-[240px] rounded-[14px] overflow-hidden relative border-[1.5px] border-solid border-[var(--vault-border-default,rgba(255,255,255,0.18))] bg-[#0d0a1a] cursor-grab touch-none outline-none focus:border-[var(--vault-accent-primary,#8b5cf6)] active:cursor-grabbing [&_svg]:w-full [&_svg]:h-full [&_svg]:block',
  gridOverlay: "vas-grid-overlay absolute inset-0 pointer-events-none [background-image:linear-gradient(to_right,rgba(255,255,255,0.09)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.09)_1px,transparent_1px)] [background-size:24px_24px] after:content-[''] after:absolute after:inset-0 after:[background:linear-gradient(to_right,transparent_calc(50%-0.5px),rgba(56,189,248,0.35)_50%,transparent_calc(50%+0.5px)),linear-gradient(to_bottom,transparent_calc(50%-0.5px),rgba(56,189,248,0.35)_50%,transparent_calc(50%+0.5px))]",
  layers: 'vas-layers flex flex-col gap-[4px] max-h-[158px] overflow-y-auto',
  layerRow: 'vas-layer-row flex items-center justify-between gap-[6px] py-[5px] px-[7px] rounded-[7px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] bg-[var(--vault-input-bg,rgba(255,255,255,0.03))] cursor-pointer text-[11.5px] [&.is-selected]:border-[var(--vault-accent-primary,#8b5cf6)] [&.is-selected]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.18))]',
  layerDot: 'vas-layer-dot w-[11px] h-[11px] rounded-[3px] border border-solid border-white/30 shrink-0',
  layerName: 'vas-layer-name flex-1 overflow-hidden text-ellipsis whitespace-nowrap',
  layerActs: 'vas-layer-acts flex gap-[2px]',
  miniIcon: 'vas-mini-icon border-0 bg-white/[0.06] text-[var(--vault-text-secondary,#cbd5e1)] rounded-[4px] py-[2px] px-[5px] text-[10.5px] cursor-pointer hover:bg-white/[0.14] hover:text-white',
  stickerGrid: 'vas-sticker-grid grid grid-cols-[repeat(auto-fill,minmax(46px,1fr))] gap-[5px] max-h-[142px] overflow-y-auto pr-[2px]',
  stickerBtn: 'vas-sticker-btn h-[44px] flex items-center justify-center rounded-[7px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] bg-[var(--vault-input-bg,rgba(255,255,255,0.035))] text-[var(--vault-text-primary,#f1f5f9)] cursor-pointer transition-[border-color,background] duration-110 ease-in-out hover:border-[var(--vault-accent-primary,#8b5cf6)] hover:bg-[var(--vault-accent-soft,rgba(139,92,246,0.18))]',
  framesGrid: 'vas-frames-grid grid grid-cols-[repeat(auto-fill,minmax(126px,1fr))] gap-[9px]',
  frameCard: 'vas-frame-card flex flex-col items-center gap-[6px] py-[10px] px-[8px] rounded-[10px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] bg-[var(--vault-card-bg,rgba(255,255,255,0.025))] cursor-pointer text-[var(--vault-text-primary,#f1f5f9)] transition-[border-color,background] duration-120 ease-in-out hover:border-white/[0.24] [&.is-selected]:border-[var(--vault-accent-primary,#8b5cf6)] [&.is-selected]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.18))]',
  frameTitle: 'vas-frame-title text-[11.5px] font-semibold',
  frameDesc: 'vas-frame-desc text-[10px] text-[var(--vault-text-muted,#94a3b8)] text-center',
  note: 'vas-note text-[11px] text-[var(--vault-text-muted,#94a3b8)]'
};

function injectStudioStyles() {
  /* Styles imported statically via CSS module */
}

/**
 * Mounts the full Avatar & Call of Duty Emblem Studio into `containerEl`.
 */
