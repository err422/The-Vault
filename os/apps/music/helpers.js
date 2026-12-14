import musicEngine from '../../core/MusicEngine.js';
import { getUiIconSvg } from '../../ui/IconRegistry.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatTime(sec) {
  const n = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(n / 60);
  const s = n % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatBytes(bytes) {
  const b = Number(bytes) || 0;
  if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

export function sourceLabel(source) {
  if (source === 'youtube') return 'YouTube';
  if (source === 'soundcloud') return 'SoundCloud';
  if (source === 'radio') return 'Live Radio';
  if (source === 'local') return 'Local File';
  if (source === 'beat') return 'Focus Beat';
  return 'Audio';
}

export const VM_CLS = {
  app: "vm-app @container relative flex flex-col w-full h-full min-h-0 bg-[#08080c] text-[#f4f4f8] font-[var(--vault-font-sans,'Plus_Jakarta_Sans',-apple-system,BlinkMacSystemFont,sans-serif)] overflow-hidden [--vm-accent:#8b5cf6] box-border [&_*,&]:box-border",
  body: 'vm-body flex-1 min-h-0 grid grid-cols-[204px_minmax(0,1fr)] overflow-hidden relative @max-[720px]:grid-cols-1 @max-[720px]:grid-rows-[auto_minmax(0,1fr)]',
  sidebar: 'vm-sidebar bg-[#0d0d15] border-r border-solid border-white/[0.08] flex flex-col py-[16px] px-[12px] gap-[16px] overflow-y-auto @max-[720px]:flex-row @max-[720px]:items-center @max-[720px]:py-[8px] @max-[720px]:px-[10px] @max-[720px]:gap-[6px] @max-[720px]:border-r-0 @max-[720px]:border-b @max-[720px]:overflow-x-auto @max-[720px]:overflow-y-hidden',
  brand: 'vm-brand flex items-center gap-[9px] pt-[2px] px-[8px] pb-[6px] @max-[720px]:hidden',
  brandMark: 'vm-brand-mark w-[28px] h-[28px] rounded-[8px] bg-[linear-gradient(145deg,rgba(244,63,94,0.28),rgba(168,85,247,0.22))] border border-solid border-white/[0.14] flex items-center justify-center text-[#fda4af] flex-none',
  brandTitle: 'vm-brand-title text-[14px] font-bold tracking-[-0.02em] text-white',
  nav: 'vm-nav flex flex-col gap-[2px] @max-[720px]:flex-row @max-[720px]:gap-[4px]',
  navBtn: 'vm-nav-btn flex items-center gap-[10px] w-full py-[8px] px-[10px] border-0 rounded-[8px] bg-transparent text-[rgba(244,244,248,0.68)] text-[13px] font-semibold cursor-pointer text-left transition-[background,color] duration-140 ease-in-out hover:bg-white/[0.06] hover:text-white [&.is-active]:bg-white/10 [&.is-active]:text-white [&.is-active_svg]:text-[var(--vm-accent)] @max-[720px]:w-auto @max-[720px]:whitespace-nowrap @max-[720px]:py-[7px] @max-[720px]:px-[11px] @max-[720px]:text-[12px]',
  sideSecLabel: 'vm-side-sec-label pt-[6px] px-[10px] pb-[4px] text-[11px] font-bold uppercase tracking-[0.06em] text-[rgba(244,244,248,0.38)] @max-[720px]:hidden',
  sidePlaylists: 'vm-side-playlists flex flex-col gap-[2px] min-h-0 @max-[720px]:hidden',
  sidePlBtn: 'vm-side-pl-btn flex items-center justify-between gap-[8px] w-full py-[6px] px-[10px] border-0 rounded-[7px] bg-transparent text-[rgba(244,244,248,0.72)] text-[12.5px] font-medium cursor-pointer text-left hover:bg-white/[0.07] hover:text-white [&.is-active]:bg-white/[0.07] [&.is-active]:text-white',
  sidePlName: 'vm-side-pl-name overflow-hidden text-ellipsis whitespace-nowrap',
  sidePlCount: 'vm-side-pl-count text-[11px] text-[rgba(244,244,248,0.4)] tabular-nums',
  main: 'vm-main relative min-w-0 min-h-0 overflow-y-auto pt-[22px] px-[26px] pb-[28px] [background:radial-gradient(ellipse_70%_42%_at_22%_0%,color-mix(in_srgb,var(--vm-accent)_18%,transparent),transparent_72%),#08080c] @max-[720px]:pt-[16px] @max-[720px]:px-[14px] @max-[720px]:pb-[20px]',
  banner: 'vm-banner flex items-center justify-between gap-[12px] py-[11px] px-[14px] mb-[18px] rounded-[10px] bg-white/5 border border-solid border-white/[0.12] text-[12.5px] text-[rgba(244,244,248,0.9)] [&.vm-banner--warn]:bg-[rgba(245,158,11,0.1)] [&.vm-banner--warn]:border-[rgba(245,158,11,0.34)]',
  bannerActions: 'vm-banner-actions flex items-center gap-[8px] flex-none',
  hero: 'vm-hero grid grid-cols-[184px_minmax(0,1fr)] gap-[22px] p-[20px] rounded-[16px] bg-[linear-gradient(135deg,rgba(255,255,255,0.055),rgba(255,255,255,0.02))] border border-solid border-white/[0.09] mb-[24px] relative overflow-hidden @max-[720px]:grid-cols-1 @max-[720px]:gap-[14px] @max-[720px]:p-[14px]',
  heroArtWrap: 'vm-hero-art-wrap relative w-[184px] h-[184px] rounded-[12px] overflow-hidden bg-[#12121d] border border-solid border-white/10 shadow-[0_18px_40px_rgba(0,0,0,0.55)] flex-none @max-[720px]:w-[120px] @max-[720px]:h-[120px]',
  artImg: 'vm-art-img w-full h-full object-cover block',
  artFallback: 'vm-art-fallback w-full h-full flex items-center justify-center',
  heroInfo: 'vm-hero-info min-w-0 flex flex-col justify-between gap-[10px]',
  heroMetaLine: 'vm-hero-meta-line text-[12px] font-semibold text-[rgba(244,244,248,0.58)] tracking-[0.01em]',
  heroTitle: 'vm-hero-title text-[clamp(20px,2.4cqi,28px)] font-extrabold tracking-[-0.025em] leading-[1.15] text-white mt-[2px] mb-[4px] overflow-hidden text-ellipsis line-clamp-2',
  heroArtist: 'vm-hero-artist text-[14px] text-[rgba(244,244,248,0.72)] overflow-hidden text-ellipsis whitespace-nowrap',
  visWrap: 'vm-vis-wrap relative w-full h-[62px] rounded-[10px] bg-[rgba(5,5,10,0.55)] border border-solid border-white/[0.07] overflow-hidden',
  visCanvas: 'vm-vis-canvas w-full h-full block',
  visModeBtn: 'vm-vis-mode-btn absolute top-[6px] right-[8px] border-0 bg-[rgba(12,12,20,0.78)] text-[rgba(244,244,248,0.74)] text-[10.5px] font-semibold py-[3px] px-[7px] rounded-[5px] cursor-pointer hover:text-white hover:bg-white/[0.14]',
  heroActions: 'vm-hero-actions flex items-center flex-wrap gap-[8px]',
  btn: 'vm-btn inline-flex items-center justify-center gap-[7px] h-[34px] px-[14px] rounded-[8px] border border-solid border-white/[0.12] bg-white/[0.06] text-[#f4f4f8] text-[12.5px] font-semibold cursor-pointer transition-[background,border-color,transform] duration-140 ease-in-out hover:bg-white/[0.12] hover:border-white/20 active:scale-[0.98] [&.vm-btn--primary]:bg-white [&.vm-btn--primary]:text-[#08080c] [&.vm-btn--primary]:border-transparent [&.vm-btn--primary]:hover:bg-[#e8e8f0] [&.vm-btn--primary]:hover:border-transparent [&.vm-btn--accent]:bg-[var(--vm-accent)] [&.vm-btn--accent]:text-white [&.vm-btn--accent]:border-transparent [&.vm-btn--accent]:hover:brightness-110 [&.vm-btn--sm]:h-[28px] [&.vm-btn--sm]:px-[10px] [&.vm-btn--sm]:text-[11.5px] [&.vm-btn--icon]:w-[32px] [&.vm-btn--icon]:h-[32px] [&.vm-btn--icon]:p-0 [&.is-active]:bg-[color-mix(in_srgb,var(--vm-accent)_24%,rgba(255,255,255,0.08))] [&.is-active]:border-[color-mix(in_srgb,var(--vm-accent)_55%,transparent)] [&.is-active]:text-white',
  secHead: 'vm-sec-head flex items-baseline justify-between gap-[12px] mt-[22px] mb-[12px] first:mt-0',
  secTitle: 'vm-sec-title text-[17px] font-bold tracking-[-0.02em] text-white m-0',
  secSub: 'vm-sec-sub text-[12.5px] text-[rgba(244,244,248,0.56)]',
  grid: 'vm-grid grid grid-cols-[repeat(auto-fill,minmax(172px,1fr))] gap-[14px]',
  card: 'vm-card bg-white/[0.032] border border-solid border-white/[0.075] rounded-[12px] p-[12px] flex flex-col gap-[10px] cursor-pointer transition-[background,border-color,transform] duration-150 ease-in-out hover:bg-white/[0.065] hover:border-white/[0.16] hover:-translate-y-[2px] [&.is-playing]:border-[color-mix(in_srgb,var(--vm-accent)_65%,transparent)] [&.is-playing]:bg-[color-mix(in_srgb,var(--vm-accent)_11%,rgba(255,255,255,0.03))]',
  cardArt: 'vm-card-art relative w-full aspect-square rounded-[9px] overflow-hidden bg-[#12121d]',
  cardPlay: 'vm-card-play absolute right-[8px] bottom-[8px] w-[34px] h-[34px] rounded-full border-0 bg-[rgba(10,10,16,0.85)] text-white flex items-center justify-center shadow-[0_6px_16px_rgba(0,0,0,0.45)] cursor-pointer',
  cardTitle: 'vm-card-title text-[13.5px] font-bold text-white overflow-hidden text-ellipsis whitespace-nowrap',
  cardSub: 'vm-card-sub text-[11.5px] text-[rgba(244,244,248,0.58)] overflow-hidden text-ellipsis line-clamp-2 leading-[1.38]',
  list: 'vm-list flex flex-col border border-solid border-white/[0.075] rounded-[12px] overflow-hidden bg-white/[0.02]',
  row: 'vm-row flex items-center gap-[12px] py-[10px] px-[14px] border-b border-solid border-white/[0.055] last:border-b-0 cursor-pointer transition-[background] duration-120 ease-in-out hover:bg-white/5 [&.is-active]:bg-[color-mix(in_srgb,var(--vm-accent)_14%,rgba(255,255,255,0.03))]',
  rowThumb: 'vm-row-thumb w-[40px] h-[40px] rounded-[7px] overflow-hidden flex-none bg-[#141422]',
  rowInfo: 'vm-row-info min-w-0 flex-1',
  rowTitle: 'vm-row-title text-[13px] font-semibold text-white overflow-hidden text-ellipsis whitespace-nowrap',
  rowSub: 'vm-row-sub text-[11.5px] text-[rgba(244,244,248,0.56)] overflow-hidden text-ellipsis whitespace-nowrap tabular-nums',
  rowActions: 'vm-row-actions flex items-center gap-[5px] flex-none',
  panel: 'vm-panel bg-white/[0.032] border border-solid border-white/[0.08] rounded-[14px] p-[18px] mb-[18px]',
  inputRow: 'vm-input-row flex gap-[8px] flex-wrap',
  input: 'vm-input flex-1 min-w-[180px] h-[36px] px-[12px] rounded-[8px] border border-solid border-white/[0.13] bg-[rgba(6,6,11,0.72)] text-white text-[13px] outline-none focus:border-[var(--vm-accent)]',
  select: 'vm-select h-[30px] px-[8px] rounded-[7px] border border-solid border-white/[0.12] bg-[#12121d] text-[#f4f4f8] text-[11.5px] cursor-pointer',
  feedback: 'vm-feedback mt-[10px] text-[12px] leading-[1.45] text-[rgba(244,244,248,0.76)] [&.is-error]:text-[#fca5a5] [&.is-ok]:text-[#86efac]',
  dropzone: 'vm-dropzone border-[1.5px] border-dashed border-white/[0.18] rounded-[14px] py-[24px] px-[18px] text-center bg-white/[0.02] transition-[border-color,background] duration-140 ease-in-out cursor-pointer mb-[18px] hover:border-[var(--vm-accent)] hover:bg-[color-mix(in_srgb,var(--vm-accent)_9%,transparent)] [&.is-dragover]:border-[var(--vm-accent)] [&.is-dragover]:bg-[color-mix(in_srgb,var(--vm-accent)_9%,transparent)]',
  tabs: 'vm-tabs flex items-center gap-[6px] flex-wrap mb-[14px]',
  tab: 'vm-tab h-[30px] px-[12px] rounded-[7px] border border-solid border-white/10 bg-transparent text-[rgba(244,244,248,0.7)] text-[12px] font-semibold cursor-pointer hover:bg-white/[0.07] hover:text-white [&.is-active]:bg-white [&.is-active]:text-[#08080c] [&.is-active]:border-transparent',
  studioGrid: 'vm-studio-grid grid grid-cols-[repeat(auto-fit,minmax(290px,1fr))] gap-[16px]',
  eqBands: 'vm-eq-bands grid grid-cols-5 gap-[10px] mt-[16px]',
  eqCol: 'vm-eq-col flex flex-col items-center gap-[8px] py-[10px] px-[6px] rounded-[10px] bg-white/[0.025] border border-solid border-white/[0.06]',
  eqVal: 'vm-eq-val text-[11px] font-bold text-[rgba(244,244,248,0.85)] tabular-nums',
  eqSlider: 'vm-eq-slider [writing-mode:vertical-lr] [direction:rtl] w-[24px] h-[112px] [accent-color:var(--vm-accent)] cursor-pointer',
  eqFreq: 'vm-eq-freq text-[11px] text-[rgba(244,244,248,0.54)] tabular-nums',
  ambRow: 'vm-amb-row flex flex-col gap-[6px] py-[10px] border-b border-solid border-white/[0.06] last:border-b-0',
  ambHead: 'vm-amb-head flex justify-between text-[12.5px] font-semibold',
  range: 'vm-range w-full [accent-color:var(--vm-accent)] cursor-pointer',
  queueDrawer: 'vm-queue-drawer absolute top-0 right-0 bottom-0 w-[min(320px,88vw)] bg-[rgba(13,13,21,0.97)] border-l border-solid border-white/10 backdrop-blur-[18px] flex flex-col z-25 shadow-[-16px_0_40px_rgba(0,0,0,0.55)]',
  queueHead: 'vm-queue-head flex items-center justify-between py-[14px] px-[16px] border-b border-solid border-white/[0.08] font-bold text-[13.5px]',
  queueList: 'vm-queue-list flex-1 overflow-y-auto p-[8px]',
  transport: 'vm-transport h-[76px] flex-none bg-[#10101a] border-t border-solid border-white/[0.09] grid grid-cols-[minmax(160px,1fr)_minmax(240px,1.4fr)_minmax(150px,0.9fr)] items-center gap-[14px] px-[18px] z-30 @max-[720px]:h-auto @max-[720px]:py-[10px] @max-[720px]:px-[12px] @max-[720px]:grid-cols-[1fr_auto] @max-[720px]:grid-rows-[auto_auto] @max-[720px]:gap-[8px]',
  trLeft: 'vm-tr-left flex items-center gap-[11px] min-w-0 @max-[720px]:col-start-1 @max-[720px]:row-start-1',
  trThumb: 'vm-tr-thumb w-[46px] h-[46px] rounded-[8px] overflow-hidden flex-none bg-[#181826] border border-solid border-white/[0.09]',
  trMeta: 'vm-tr-meta min-w-0 flex-1',
  trTitle: 'vm-tr-title text-[13px] font-bold text-white overflow-hidden text-ellipsis whitespace-nowrap',
  trSub: 'vm-tr-sub text-[11.5px] text-[rgba(244,244,248,0.58)] overflow-hidden text-ellipsis whitespace-nowrap',
  trCenter: 'vm-tr-center flex flex-col items-center gap-[6px] min-w-0 @max-[720px]:col-span-full @max-[720px]:row-start-2',
  trControls: 'vm-tr-controls flex items-center gap-[8px]',
  iconBtn: 'vm-icon-btn w-[30px] h-[30px] rounded-full border-0 bg-transparent text-[rgba(244,244,248,0.74)] inline-flex items-center justify-center cursor-pointer transition-[color,background,transform] duration-120 hover:text-white hover:bg-white/[0.09] [&.is-active]:text-[var(--vm-accent)]',
  playMain: 'vm-play-main w-[36px] h-[36px] rounded-full border-0 bg-white text-[#08080c] inline-flex items-center justify-center cursor-pointer transition-transform duration-120 ease-in-out hover:scale-105 active:scale-95',
  progressRow: 'vm-progress-row w-full flex items-center gap-[8px] text-[11px] text-[rgba(244,244,248,0.54)] tabular-nums',
  progressInput: 'vm-progress-input flex-1 h-[4px] [accent-color:var(--vm-accent)] cursor-pointer',
  trRight: 'vm-tr-right flex items-center justify-end gap-[6px] @max-[720px]:col-start-2 @max-[720px]:row-start-1',
  volSlider: 'vm-vol-slider w-[78px] [accent-color:var(--vm-accent)] cursor-pointer @max-[720px]:hidden',
  zen: 'vm-zen absolute inset-0 z-40 [background:radial-gradient(circle_at_50%_38%,color-mix(in_srgb,var(--vm-accent)_26%,#0d0d16),#050508_74%)] flex flex-col items-center justify-center p-[28px] gap-[20px] text-center',
  zenClose: 'vm-zen-close absolute top-[16px] right-[16px]',
  zenArt: 'vm-zen-art w-[min(260px,44vmin)] h-[min(260px,44vmin)] rounded-[18px] overflow-hidden shadow-[0_28px_70px_rgba(0,0,0,0.72)] border border-solid border-white/[0.14]',
  zenCanvas: 'vm-zen-canvas w-[min(560px,88%)] h-[92px] block'
};

export function renderArtworkMarkup(track, cls = VM_CLS.artImg) {
  const art = track?.artwork || '';
  const accent = track?.accent || '#8b5cf6';
  const fallbackSvg = `<div class="${VM_CLS.artFallback}" style="background:radial-gradient(circle at 30% 25%, ${escapeHtml(accent)}55, #12121d 75%);">${getUiIconSvg('disc', { size: 28, color: 'rgba(255,255,255,0.75)' })}</div>`;
  if (!art) return fallbackSvg;
  return `<img class="${cls}" src="${escapeHtml(art)}" alt="${escapeHtml(track?.title || 'Artwork')}" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';"><div class="${VM_CLS.artFallback}" style="display:none;background:radial-gradient(circle at 30% 25%, ${escapeHtml(accent)}55, #12121d 75%);">${getUiIconSvg('disc', { size: 28, color: 'rgba(255,255,255,0.75)' })}</div>`;
}

export function drawCanvas(appCtx, canvas, accentHex, isZen = false) {
  const { state, freqData, waveData } = appCtx;
      if (!canvas || !canvas.isConnected) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w < 10 || h < 10) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const { active } = musicEngine.getVisualizerData(freqData, waveData);

      if (state.visMode === 'wave') {
        ctx.beginPath();
        const slice = w / waveData.length;
        for (let i = 0; i < waveData.length; i++) {
          const v = (waveData[i] - 128) / 128;
          const y = h / 2 + v * (h * (isZen ? 0.42 : 0.38));
          if (i === 0) ctx.moveTo(0, y);
          else ctx.lineTo(i * slice, y);
        }
        ctx.strokeStyle = active ? accentHex : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = isZen ? 2.4 : 1.9;
        ctx.stroke();
      } else {
        const count = isZen ? 48 : 36;
        const gap = 3;
        const barW = Math.max(2, (w - gap * (count - 1)) / count);
        for (let i = 0; i < count; i++) {
          const val = freqData[i] / 255;
          const barH = Math.max(3, val * (h - 8));
          const x = i * (barW + gap);
          const y = h - barH - 2;
          ctx.fillStyle = active ? accentHex : 'rgba(255,255,255,0.2)';
          ctx.globalAlpha = active ? (0.45 + val * 0.55) : 0.3;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(x, y, barW, barH, 2);
          else ctx.rect(x, y, barW, barH);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    export function createVisLoop(appCtx) {
      const { root, state } = appCtx;
      const runVisLoop = () => {
        if (!root.isConnected) return;
        const st = musicEngine.getState();
        const accent = st.currentTrack?.accent || '#8b5cf6';
        const heroCanvas = root.querySelector('[data-vm-vis-canvas]');
        const zenCanvas = root.querySelector('[data-vm-zen-canvas]');
        if (heroCanvas) drawCanvas(appCtx, heroCanvas, accent, false);
        if (zenCanvas) drawCanvas(appCtx, zenCanvas, accent, true);
        state.visRaf = requestAnimationFrame(runVisLoop);
      };
      return runVisLoop;
    }

