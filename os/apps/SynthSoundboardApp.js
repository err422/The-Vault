/**
 * ============================================================================
 *  SynthSoundboardApp.js — Vault Synth & Meme Soundboard Studio
 * ============================================================================
 *  Installable Vault Original mini-app: 16 zero-latency Web Audio synthesized
 *  FX & meme soundboard pads + playable 13-key polyphonic mini synth keyboard
 *  + real-time oscilloscope visualizer. Zero external audio dependencies.
 * ============================================================================
 */

const VSYN_WAVE_BTN_CLASS =
  'py-[4px] px-[10px] rounded-[6px] border-0 bg-transparent text-[#9e9eb2] text-[11px] font-semibold cursor-pointer [&.active]:bg-[var(--vault-accent-primary,#8b5cf6)] [&.active]:text-white';
const VSYN_PAD_CLASS =
  'vsyn-pad relative py-[12px] px-[11px] rounded-[10px] border border-solid border-[rgba(255,255,255,0.09)] bg-[rgba(20,20,30,0.88)] text-[#f4f4f7] text-left cursor-pointer [transition:transform_90ms_cubic-bezier(0.16,1,0.3,1),border-color_140ms,background_140ms] select-none hover:border-[rgba(255,255,255,0.22)] hover:bg-[rgba(28,28,42,0.94)] active:[transform:scale(0.96)] active:border-[var(--pad-col,#8b5cf6)] active:bg-[rgba(139,92,246,0.22)] [&.firing]:[transform:scale(0.96)] [&.firing]:border-[var(--pad-col,#8b5cf6)] [&.firing]:bg-[rgba(139,92,246,0.22)]';
const VSYN_KEY_BASE_CLASS =
  'vsyn-key flex-1 rounded-[7px] border border-solid border-[rgba(255,255,255,0.10)] text-[10.5px] font-semibold flex items-end justify-center pb-[8px] cursor-pointer [transition:transform_80ms,background_100ms] select-none active:[transform:translateY(2px)] active:bg-[var(--vault-accent-primary,#8b5cf6)] active:text-white [&.firing]:[transform:translateY(2px)] [&.firing]:bg-[var(--vault-accent-primary,#8b5cf6)] [&.firing]:text-white';

const PADS = [
  { id: 'airhorn',  label: 'Airhorn',      sub: 'Classic blast',     key: '1', color: '#ef4444' },
  { id: 'boom',     label: 'Vine Boom',    sub: 'Dramatic sub thud', key: '2', color: '#8b5cf6' },
  { id: 'rimshot',  label: 'Ba-Dum-Tss',   sub: 'Instant punchline', key: '3', color: '#f59e0b' },
  { id: 'trombone', label: 'Sad Trombone', sub: 'Wah-wah-waaaah',    key: '4', color: '#38bdf8' },
  { id: 'laser',    label: 'Laser Zap',    sub: 'Sci-fi FM sweep',   key: 'Q', color: '#22d3ee' },
  { id: 'powerup',  label: 'Power Up',     sub: '8-bit arpeggio',    key: 'W', color: '#10b981' },
  { id: 'coin',     label: 'Coin Ping',    sub: 'Arcade chime',      key: 'E', color: '#fbbf24' },
  { id: 'glitch',   label: 'Glitch Drop',  sub: 'Stutter bass',      key: 'R', color: '#ec4899' },
  { id: 'maj7',     label: 'Lo-Fi Maj7',   sub: 'Warm Rhodes chord', key: 'A', color: '#a855f7' },
  { id: 'min9',     label: 'Chill Min9',   sub: 'Late-night pad',    key: 'S', color: '#6366f1' },
  { id: 'kick',     label: '808 Kick',     sub: 'Punchy sub',        key: 'D', color: '#f43f5e' },
  { id: 'snare',    label: 'Crisp Snare',  sub: 'Tight studio snap', key: 'F', color: '#fb923c' },
  { id: 'hihat',    label: 'Hi-Hat',       sub: 'Metallic tick',     key: 'Z', color: '#94a3b8' },
  { id: 'clap',     label: 'Studio Clap',  sub: 'Multi-tap clap',    key: 'X', color: '#e879f9' },
  { id: 'sonar',    label: 'Sonar Ping',   sub: 'Deep radar tone',   key: 'C', color: '#14b8a6' },
  { id: 'fanfare',  label: 'Win Fanfare',  sub: 'Victory stab',      key: 'V', color: '#34d399' }
];

const SYNTH_NOTES = [
  { note: 'C4',  freq: 261.63, sharp: false },
  { note: 'C#4', freq: 277.18, sharp: true },
  { note: 'D4',  freq: 293.66, sharp: false },
  { note: 'D#4', freq: 311.13, sharp: true },
  { note: 'E4',  freq: 329.63, sharp: false },
  { note: 'F4',  freq: 349.23, sharp: false },
  { note: 'F#4', freq: 369.99, sharp: true },
  { note: 'G4',  freq: 392.00, sharp: false },
  { note: 'G#4', freq: 415.30, sharp: true },
  { note: 'A4',  freq: 440.00, sharp: false },
  { note: 'A#4', freq: 466.16, sharp: true },
  { note: 'B4',  freq: 493.88, sharp: false },
  { note: 'C5',  freq: 523.25, sharp: false }
];

function injectStyles() {
  /* Styles imported statically via CSS module */
}

const cleanupMap = new WeakMap();

export const AppManifest = {
  id: 'synth-soundboard',
  name: 'Synth & Soundboard',
  icon: 'synth-soundboard',
  category: 'Entertainment',
  version: '1.0.0',
  singleton: true,
  defaultSize: { width: 680, height: 590 },
  minSize: { width: 460, height: 460 },

  mount(containerEl) {
    injectStyles();
    let ctx = null;
    let master = null;
    let analyser = null;
    let waveform = 'sawtooth';
    let masterVol = 0.7;
    let pitchRatio = 1.0;
    let rafId = null;

    const ensureAudio = () => {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = masterVol;
        analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        master.connect(analyser);
        analyser.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    };

    const noiseBuffer = (ac, dur) => {
      const len = Math.floor(ac.sampleRate * dur);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return buf;
    };

    const triggerPad = (id) => {
      const ac = ensureAudio();
      if (!ac) return;
      const now = ac.currentTime;
      const p = pitchRatio;

      const tone = (type, f1, f2, dur, startOffset = 0, gainPeak = 0.25) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(f1 * p, now + startOffset);
        if (f2 && f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2 * p), now + startOffset + dur);
        g.gain.setValueAtTime(0.0001, now + startOffset);
        g.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);
        osc.connect(g);
        g.connect(master);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + dur + 0.02);
      };

      const burst = (dur, filterFreq, filterType, startOffset = 0, gainPeak = 0.3) => {
        const src = ac.createBufferSource();
        src.buffer = noiseBuffer(ac, dur);
        const f = ac.createBiquadFilter();
        f.type = filterType;
        f.frequency.value = filterFreq;
        const g = ac.createGain();
        g.gain.setValueAtTime(gainPeak, now + startOffset);
        g.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);
        src.connect(f);
        f.connect(g);
        g.connect(master);
        src.start(now + startOffset);
      };

      switch (id) {
        case 'airhorn':
          [392, 493.88, 587.33, 594].forEach(f => tone('sawtooth', f * 0.92, f, 0.55, 0, 0.14));
          break;
        case 'boom':
          tone('sine', 135, 34, 0.85, 0, 0.55);
          tone('triangle', 95, 28, 0.55, 0, 0.28);
          burst(0.18, 220, 'lowpass', 0, 0.25);
          break;
        case 'rimshot':
          tone('sine', 170, 75, 0.12, 0, 0.35);
          burst(0.09, 1400, 'highpass', 0.13, 0.26);
          tone('sine', 150, 65, 0.11, 0.13, 0.22);
          burst(0.45, 5200, 'highpass', 0.29, 0.24);
          break;
        case 'trombone':
          tone('sawtooth', 293.66, 288, 0.26, 0.0, 0.18);
          tone('sawtooth', 277.18, 272, 0.26, 0.28, 0.18);
          tone('sawtooth', 261.63, 256, 0.26, 0.56, 0.18);
          tone('sawtooth', 246.94, 210, 0.68, 0.84, 0.20);
          break;
        case 'laser':
          tone('sawtooth', 1480, 140, 0.28, 0, 0.24);
          tone('sine', 920, 90, 0.24, 0.02, 0.16);
          break;
        case 'powerup':
          [330, 392, 494, 587, 659, 784].forEach((f, i) => tone('square', f, f, 0.09, i * 0.055, 0.13));
          break;
        case 'coin':
          tone('square', 987.77, 987.77, 0.09, 0, 0.14);
          tone('square', 1318.51, 1318.51, 0.34, 0.09, 0.16);
          break;
        case 'glitch':
          [0, 0.06, 0.12, 0.19].forEach((t, i) => tone('sawtooth', 260 - i * 45, 55, 0.055, t, 0.22));
          break;
        case 'maj7':
          [261.63, 329.63, 392.0, 493.88].forEach(f => tone('triangle', f, f, 0.85, 0, 0.13));
          break;
        case 'min9':
          [220, 261.63, 329.63, 392, 493.88].forEach(f => tone('sine', f, f, 0.95, 0, 0.12));
          break;
        case 'kick':
          tone('sine', 155, 42, 0.28, 0, 0.52);
          break;
        case 'snare':
          burst(0.16, 1800, 'highpass', 0, 0.34);
          tone('triangle', 210, 110, 0.1, 0, 0.25);
          break;
        case 'hihat':
          burst(0.06, 6800, 'highpass', 0, 0.24);
          break;
        case 'clap':
          [0, 0.015, 0.032].forEach(t => burst(0.11, 1450, 'bandpass', t, 0.26));
          break;
        case 'sonar':
          tone('sine', 880, 876, 0.9, 0, 0.24);
          break;
        case 'fanfare':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone('triangle', f, f, 0.55, i * 0.045, 0.16));
          break;
      }

      const btn = containerEl.querySelector(`[data-pad="${id}"]`);
      if (btn) {
        btn.classList.add('firing');
        setTimeout(() => btn.classList.remove('firing'), 140);
      }
    };

    const triggerNote = (freq, btnEl) => {
      const ac = ensureAudio();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const filt = ac.createBiquadFilter();
      const g = ac.createGain();
      osc.type = waveform;
      osc.frequency.setValueAtTime(freq * pitchRatio, now);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(2400, now);
      filt.frequency.exponentialRampToValueAtTime(620, now + 0.45);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.22, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
      osc.connect(filt);
      filt.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 0.56);
      if (btnEl) {
        btnEl.classList.add('firing');
        setTimeout(() => btnEl.classList.remove('firing'), 140);
      }
    };

    containerEl.innerHTML = `
      <div class="vsyn-root flex flex-col h-full bg-[#0a0a10] text-[#f4f4f7] font-sans overflow-y-auto py-[16px] px-[18px] gap-[14px] box-border">
        <div class="vsyn-head flex items-center justify-between gap-[12px] flex-wrap">
          <div>
            <div style="font-size:15px;font-weight:700;letter-spacing:-0.015em;">Synth &amp; Soundboard</div>
            <div style="font-size:11.5px;color:#8f8fa3;">Tap pads or press keyboard shortcuts (1-4, Q-R, A-F, Z-V)</div>
          </div>
          <div class="vsyn-controls flex items-center gap-[12px] flex-wrap text-[11.5px] text-[#9e9eb2]">
            <div class="vsyn-seg inline-flex p-[2px] rounded-[8px] bg-[rgba(255,255,255,0.04)] border border-solid border-[rgba(255,255,255,0.08)]" id="vsyn-wave-seg">
              ${['sine', 'triangle', 'sawtooth', 'square'].map(w => `
                <button type="button" data-wave="${w}" class="${VSYN_WAVE_BTN_CLASS} ${waveform === w ? 'active' : ''}">${w[0].toUpperCase() + w.slice(1)}</button>
              `).join('')}
            </div>
            <label style="display:inline-flex;align-items:center;gap:6px;">
              Pitch
              <input type="range" id="vsyn-pitch" min="0.6" max="1.6" step="0.05" value="1" style="width:74px;accent-color:var(--vault-accent-primary,#8b5cf6);">
            </label>
            <label style="display:inline-flex;align-items:center;gap:6px;">
              Vol
              <input type="range" id="vsyn-vol" min="0" max="100" value="70" style="width:74px;accent-color:var(--vault-accent-primary,#8b5cf6);">
            </label>
          </div>
        </div>

        <canvas id="vsyn-scope" class="vsyn-scope w-full h-[54px] rounded-[10px] bg-[rgba(14,14,22,0.92)] border border-solid border-[rgba(255,255,255,0.08)] block" width="620" height="54"></canvas>

        <div class="vsyn-grid grid grid-cols-4 max-[560px]:grid-cols-2 gap-[8px]">
          ${PADS.map(p => `
            <button type="button" class="${VSYN_PAD_CLASS}" data-pad="${p.id}" style="--pad-col:${p.color};">
              <div class="vsyn-pad-top flex items-center justify-between gap-[6px]">
                <span class="vsyn-pad-name text-[12.5px] font-[650]">${p.label}</span>
                <span class="vsyn-pad-key font-mono text-[10px] text-[#8f8fa3]">${p.key}</span>
              </div>
              <div class="vsyn-pad-sub text-[10.5px] text-[#8f8fa3] mt-[3px]">${p.sub}</div>
            </button>
          `).join('')}
        </div>

        <div>
          <div style="font-size:11.5px;font-weight:600;color:#8f8fa3;margin-bottom:6px;">Mini Poly Synth (C4 – C5)</div>
          <div class="vsyn-keys flex gap-[4px] h-[82px] items-stretch">
            ${SYNTH_NOTES.map(n => `
              <button type="button" class="${VSYN_KEY_BASE_CLASS} ${n.sharp ? 'sharp bg-[rgba(10,10,16,0.96)] text-[#8f8fa3] h-[68%]' : 'bg-[rgba(26,26,38,0.92)] text-[#d4d4e0]'}" data-freq="${n.freq}">${n.note}</button>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    containerEl.querySelectorAll('[data-pad]').forEach(btn => {
      btn.addEventListener('pointerdown', () => triggerPad(btn.dataset.pad));
    });
    containerEl.querySelectorAll('[data-freq]').forEach(btn => {
      btn.addEventListener('pointerdown', () => triggerNote(Number(btn.dataset.freq), btn));
    });
    containerEl.querySelectorAll('[data-wave]').forEach(btn => {
      btn.addEventListener('click', () => {
        waveform = btn.dataset.wave;
        containerEl.querySelectorAll('[data-wave]').forEach(b => b.classList.toggle('active', b === btn));
      });
    });
    containerEl.querySelector('#vsyn-pitch')?.addEventListener('input', (e) => {
      pitchRatio = Number(e.target.value) || 1;
    });
    containerEl.querySelector('#vsyn-vol')?.addEventListener('input', (e) => {
      masterVol = (Number(e.target.value) || 0) / 100;
      if (master && ctx) master.gain.setTargetAtTime(masterVol, ctx.currentTime, 0.03);
    });

    const keyMap = new Map(PADS.map(p => [p.key.toLowerCase(), p.id]));
    const onKeyDown = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const winEl = containerEl.closest('.vault-window');
      if (winEl && !winEl.classList.contains('focused') && !winEl.classList.contains('active')) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const padId = keyMap.get(e.key.toLowerCase());
      if (padId) triggerPad(padId);
    };
    window.addEventListener('keydown', onKeyDown);

    // Live oscilloscope visualizer
    const scopeCanvas = containerEl.querySelector('#vsyn-scope');
    const sCtx = scopeCanvas?.getContext('2d');
    const drawScope = () => {
      rafId = requestAnimationFrame(drawScope);
      if (!sCtx || !scopeCanvas) return;
      const w = scopeCanvas.width;
      const h = scopeCanvas.height;
      sCtx.clearRect(0, 0, w, h);
      sCtx.strokeStyle = 'rgba(255,255,255,0.06)';
      sCtx.beginPath();
      sCtx.moveTo(0, h / 2);
      sCtx.lineTo(w, h / 2);
      sCtx.stroke();

      if (!analyser) return;
      const data = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(data);
      sCtx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--vault-accent-primary').trim() || '#8b5cf6';
      sCtx.lineWidth = 2;
      sCtx.beginPath();
      for (let i = 0; i < data.length; i++) {
        const x = (i / (data.length - 1)) * w;
        const y = (data[i] / 128 - 1) * (h * 0.42) + h / 2;
        if (i === 0) sCtx.moveTo(x, y);
        else sCtx.lineTo(x, y);
      }
      sCtx.stroke();
    };
    drawScope();

    cleanupMap.set(containerEl, () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
    });
  },

  unmount(containerEl) {
    cleanupMap.get(containerEl)?.();
    cleanupMap.delete(containerEl);
  }
};

export default AppManifest;
