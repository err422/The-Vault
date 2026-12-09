/**
 * ============================================================================
 *  SynthSoundboardApp.js — Vault Synth & Meme Soundboard Studio
 * ============================================================================
 *  Installable Vault Original mini-app: 16 zero-latency Web Audio synthesized
 *  FX & meme soundboard pads + playable 13-key polyphonic mini synth keyboard
 *  + real-time oscilloscope visualizer. Zero external audio dependencies.
 * ============================================================================
 */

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
  if (document.getElementById('vault-synth-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-synth-styles';
  s.textContent = `
    .vsyn-root {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: #0a0a10;
      color: #f4f4f7;
      font-family: var(--vault-font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
      overflow-y: auto;
      padding: 16px 18px;
      gap: 14px;
      box-sizing: border-box;
    }
    .vsyn-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .vsyn-scope {
      width: 100%;
      height: 54px;
      border-radius: 10px;
      background: rgba(14, 14, 22, 0.92);
      border: 1px solid rgba(255, 255, 255, 0.08);
      display: block;
    }
    .vsyn-controls {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      font-size: 11.5px;
      color: #9e9eb2;
    }
    .vsyn-seg {
      display: inline-flex;
      padding: 2px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.08);
    }
    .vsyn-seg button {
      padding: 4px 10px;
      border-radius: 6px;
      border: none;
      background: transparent;
      color: #9e9eb2;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
    .vsyn-seg button.active {
      background: var(--vault-accent-primary, #8b5cf6);
      color: #ffffff;
    }
    .vsyn-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
    }
    .vsyn-pad {
      position: relative;
      padding: 12px 11px;
      border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.09);
      background: rgba(20, 20, 30, 0.88);
      color: #f4f4f7;
      text-align: left;
      cursor: pointer;
      transition: transform 90ms cubic-bezier(0.16, 1, 0.3, 1), border-color 140ms, background 140ms;
      user-select: none;
    }
    .vsyn-pad:hover {
      border-color: rgba(255, 255, 255, 0.22);
      background: rgba(28, 28, 42, 0.94);
    }
    .vsyn-pad.firing, .vsyn-pad:active {
      transform: scale(0.96);
      border-color: var(--pad-col, #8b5cf6);
      background: rgba(139, 92, 246, 0.22);
    }
    .vsyn-pad-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .vsyn-pad-name { font-size: 12.5px; font-weight: 650; }
    .vsyn-pad-key {
      font-family: var(--vault-font-mono, monospace);
      font-size: 10px;
      color: #8f8fa3;
    }
    .vsyn-pad-sub {
      font-size: 10.5px;
      color: #8f8fa3;
      margin-top: 3px;
    }
    .vsyn-keys {
      display: flex;
      gap: 4px;
      height: 82px;
      align-items: stretch;
    }
    .vsyn-key {
      flex: 1;
      border-radius: 7px;
      border: 1px solid rgba(255, 255, 255, 0.10);
      background: rgba(26, 26, 38, 0.92);
      color: #d4d4e0;
      font-size: 10.5px;
      font-weight: 600;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      padding-bottom: 8px;
      cursor: pointer;
      transition: transform 80ms, background 100ms;
      user-select: none;
    }
    .vsyn-key.sharp {
      background: rgba(10, 10, 16, 0.96);
      color: #8f8fa3;
      height: 68%;
    }
    .vsyn-key:active, .vsyn-key.firing {
      transform: translateY(2px);
      background: var(--vault-accent-primary, #8b5cf6);
      color: #ffffff;
    }
    @media (max-width: 560px) {
      .vsyn-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
  `;
  document.head.appendChild(s);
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
      <div class="vsyn-root">
        <div class="vsyn-head">
          <div>
            <div style="font-size:15px;font-weight:700;letter-spacing:-0.015em;">Synth &amp; Soundboard</div>
            <div style="font-size:11.5px;color:#8f8fa3;">Tap pads or press keyboard shortcuts (1-4, Q-R, A-F, Z-V)</div>
          </div>
          <div class="vsyn-controls">
            <div class="vsyn-seg" id="vsyn-wave-seg">
              ${['sine', 'triangle', 'sawtooth', 'square'].map(w => `
                <button type="button" data-wave="${w}" class="${waveform === w ? 'active' : ''}">${w[0].toUpperCase() + w.slice(1)}</button>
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

        <canvas id="vsyn-scope" class="vsyn-scope" width="620" height="54"></canvas>

        <div class="vsyn-grid">
          ${PADS.map(p => `
            <button type="button" class="vsyn-pad" data-pad="${p.id}" style="--pad-col:${p.color};">
              <div class="vsyn-pad-top">
                <span class="vsyn-pad-name">${p.label}</span>
                <span class="vsyn-pad-key">${p.key}</span>
              </div>
              <div class="vsyn-pad-sub">${p.sub}</div>
            </button>
          `).join('')}
        </div>

        <div>
          <div style="font-size:11.5px;font-weight:600;color:#8f8fa3;margin-bottom:6px;">Mini Poly Synth (C4 – C5)</div>
          <div class="vsyn-keys">
            ${SYNTH_NOTES.map(n => `
              <button type="button" class="vsyn-key ${n.sharp ? 'sharp' : ''}" data-freq="${n.freq}">${n.note}</button>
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
