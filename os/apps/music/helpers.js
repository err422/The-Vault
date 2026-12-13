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

export function renderArtworkMarkup(track, cls = 'vm-art-img') {
  const art = track?.artwork || '';
  const accent = track?.accent || '#8b5cf6';
  const fallbackSvg = `<div class="vm-art-fallback" style="background:radial-gradient(circle at 30% 25%, ${escapeHtml(accent)}55, #12121d 75%);">${getUiIconSvg('disc', { size: 28, color: 'rgba(255,255,255,0.75)' })}</div>`;
  if (!art) return fallbackSvg;
  return `<img class="${cls}" src="${escapeHtml(art)}" alt="${escapeHtml(track?.title || 'Artwork')}" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';"><div class="vm-art-fallback" style="display:none;background:radial-gradient(circle at 30% 25%, ${escapeHtml(accent)}55, #12121d 75%);">${getUiIconSvg('disc', { size: 28, color: 'rgba(255,255,255,0.75)' })}</div>`;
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

