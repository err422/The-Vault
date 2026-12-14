/**
 * ============================================================================
 *  FocusPomodoroApp.js — Focus Pomodoro & Procedural Ambient Soundscape Studio
 * ============================================================================
 *  Installable Vault Original mini-app featuring customizable Focus / Break
 *  timers, SVG progress ring, session streak counter, and 100% Web Audio
 *  procedural ambient soundscapes (zero external MP3 dependencies).
 * ============================================================================
 */

import { getUiIconSvg } from '../ui/IconRegistry.js';

const STORAGE_KEY = 'vault_focus_pomodoro_v1';
const VPOMO_TAB_CLASS =
  'vpomo-tab py-[6px] px-[13px] rounded-[7px] border-0 bg-transparent text-[#9e9eb2] text-[12px] font-semibold cursor-pointer whitespace-nowrap [transition:background_150ms_cubic-bezier(0.16,1,0.3,1),color_150ms] hover:text-[#f4f4f7] [&.active]:bg-[var(--vault-accent-primary,#8b5cf6)] [&.active]:text-white';
const VPOMO_ADJ_BTN_CLASS =
  'vpomo-adj-btn w-[24px] h-[24px] rounded-[6px] border border-solid border-[rgba(255,255,255,0.10)] bg-[rgba(255,255,255,0.04)] text-[#d4d4e0] text-[13px] font-semibold cursor-pointer inline-flex items-center justify-center transition-[background,border-color] duration-[140ms] hover:bg-[rgba(255,255,255,0.10)] hover:border-[rgba(255,255,255,0.22)]';
const VPOMO_BTN_CLASS =
  'vpomo-btn inline-flex items-center justify-center gap-[7px] py-[9px] px-[18px] rounded-[9px] border border-solid border-[rgba(255,255,255,0.10)] bg-[rgba(255,255,255,0.05)] text-[#f4f4f7] text-[13px] font-semibold cursor-pointer whitespace-nowrap [transition:transform_120ms,background_150ms,border-color_150ms] hover:bg-[rgba(255,255,255,0.10)] active:[transform:scale(0.97)]';
const VPOMO_BTN_PRIMARY_CLASS =
  'vpomo-btn vpomo-btn--primary inline-flex items-center justify-center gap-[7px] py-[9px] px-[18px] rounded-[9px] border border-solid border-[var(--vault-accent-primary,#8b5cf6)] bg-[var(--vault-accent-primary,#8b5cf6)] text-white min-w-[124px] text-[13px] font-semibold cursor-pointer whitespace-nowrap [transition:transform_120ms,background_150ms,border-color_150ms] hover:[filter:brightness(1.08)] active:[transform:scale(0.97)]';
const VPOMO_SOUND_CARD_CLASS =
  'vpomo-sound-card text-left py-[10px] px-[11px] rounded-[9px] border border-solid border-[rgba(255,255,255,0.08)] bg-[rgba(20,20,30,0.85)] text-[#f4f4f7] cursor-pointer [transition:border-color_150ms,background_150ms,transform_140ms] hover:border-[rgba(255,255,255,0.22)] hover:[transform:translateY(-1px)] [&.active]:border-[var(--vault-accent-primary,#8b5cf6)] [&.active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.16))]';

const MODES = {
  focus: { label: 'Focus', defaultMin: 25, accent: '#f59e0b' },
  short: { label: 'Short Break', defaultMin: 5, accent: '#10b981' },
  long:  { label: 'Long Break', defaultMin: 15, accent: '#38bdf8' }
};

const SOUNDSCAPES = [
  { id: 'off',       label: 'Silent',     desc: 'Pure quiet focus' },
  { id: 'brown',     label: 'Brown Noise', desc: 'Deep warm low-end static' },
  { id: 'rain',      label: 'Soft Rain',   desc: 'Gentle window rain shimmer' },
  { id: 'fireplace', label: 'Fireplace',   desc: 'Warm low hearth rumble' },
  { id: 'drone',     label: 'Warm Pad',    desc: 'Calm harmonic ambient chord' }
];

function injectStyles() {
  /* Styles imported statically via CSS module */
}

function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      focusMin: Math.max(5, Math.min(90, Number(raw.focusMin) || 25)),
      shortMin: Math.max(1, Math.min(30, Number(raw.shortMin) || 5)),
      longMin:  Math.max(5, Math.min(45, Number(raw.longMin) || 15)),
      completed: Math.max(0, Number(raw.completed) || 0),
      volume: Math.max(0, Math.min(100, Number(raw.volume ?? 45)))
    };
  } catch {
    return { focusMin: 25, shortMin: 5, longMin: 15, completed: 0, volume: 45 };
  }
}

function saveState(st) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
  } catch {}
}

class ProceduralAmbientEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.activeNodes = [];
    this.mode = 'off';
    this.volume = 0.45;
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume * 0.42;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setVolume(pct) {
    this.volume = Math.max(0, Math.min(1, pct / 100));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume * 0.42, this.ctx.currentTime, 0.05);
    }
  }

  stopSoundscape() {
    for (const node of this.activeNodes) {
      try { node.stop?.(); } catch {}
      try { node.disconnect?.(); } catch {}
    }
    this.activeNodes = [];
    this.mode = 'off';
  }

  setMode(modeId) {
    this.stopSoundscape();
    if (!modeId || modeId === 'off') return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    this.mode = modeId;

    if (modeId === 'brown' || modeId === 'rain' || modeId === 'fireplace') {
      const bufferSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        if (modeId === 'brown') {
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 3.2;
        } else if (modeId === 'rain') {
          data[i] = white * 0.48;
        } else {
          const crackle = Math.random() > 0.9985 ? (Math.random() * 2 - 1) * 1.6 : 0;
          data[i] = ((lastOut + 0.03 * white) / 1.03) * 2.5 + crackle;
          lastOut = (lastOut + 0.03 * white) / 1.03;
        }
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      if (modeId === 'brown') {
        filter.type = 'lowpass';
        filter.frequency.value = 340;
      } else if (modeId === 'rain') {
        filter.type = 'bandpass';
        filter.frequency.value = 1150;
        filter.Q.value = 0.6;
      } else {
        filter.type = 'lowpass';
        filter.frequency.value = 620;
      }

      src.connect(filter);
      filter.connect(this.master);
      src.start();
      this.activeNodes.push(src, filter);
    } else if (modeId === 'drone') {
      const freqs = [130.81, 196.0, 246.94, 293.66];
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 480;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.14;
      filter.connect(subGain);
      subGain.connect(this.master);
      this.activeNodes.push(filter, subGain);

      for (const f of freqs) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = f;
        osc.detune.value = (Math.random() - 0.5) * 8;
        osc.connect(filter);
        osc.start();
        this.activeNodes.push(osc);
      }
    }
  }

  playBell() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, now + idx * 0.11);
      g.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.11 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.9);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.95);
    });
  }

  destroy() {
    this.stopSoundscape();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

const cleanupMap = new WeakMap();

export const AppManifest = {
  id: 'focus-pomodoro',
  name: 'Focus Pomodoro',
  icon: 'focus-pomodoro',
  category: 'Productivity',
  version: '1.0.0',
  singleton: true,
  defaultSize: { width: 540, height: 610 },
  minSize: { width: 420, height: 500 },

  mount(containerEl) {
    injectStyles();
    const persisted = loadState();
    const audio = new ProceduralAmbientEngine();
    audio.setVolume(persisted.volume);

    let activeMode = 'focus';
    let running = false;
    let soundMode = 'off';
    let remainingSec = persisted.focusMin * 60;
    let totalSec = remainingSec;
    let tickTimer = null;

    const getModeMinutes = (mode) => {
      if (mode === 'focus') return persisted.focusMin;
      if (mode === 'short') return persisted.shortMin;
      return persisted.longMin;
    };

    const setModeMinutes = (mode, delta) => {
      if (mode === 'focus') persisted.focusMin = Math.max(5, Math.min(90, persisted.focusMin + delta));
      else if (mode === 'short') persisted.shortMin = Math.max(1, Math.min(30, persisted.shortMin + delta));
      else persisted.longMin = Math.max(5, Math.min(45, persisted.longMin + delta));
      saveState(persisted);
      if (!running) {
        totalSec = getModeMinutes(activeMode) * 60;
        remainingSec = totalSec;
      }
      render();
    };

    const formatMMSS = (sec) => {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    const stopTimer = () => {
      running = false;
      clearInterval(tickTimer);
      tickTimer = null;
    };

    const switchMode = (mode) => {
      stopTimer();
      activeMode = mode;
      totalSec = getModeMinutes(mode) * 60;
      remainingSec = totalSec;
      render();
    };

    const toggleRun = () => {
      if (running) {
        stopTimer();
        render();
        return;
      }
      if (remainingSec <= 0) {
        totalSec = getModeMinutes(activeMode) * 60;
        remainingSec = totalSec;
      }
      running = true;
      tickTimer = setInterval(() => {
        remainingSec -= 1;
        if (remainingSec <= 0) {
          remainingSec = 0;
          stopTimer();
          audio.playBell();
          if (activeMode === 'focus') {
            persisted.completed += 1;
            saveState(persisted);
          }
        }
        updateClockOnly();
      }, 1000);
      render();
    };

    const updateClockOnly = () => {
      const timeEl = containerEl.querySelector('#vpomo-time-val');
      const arcEl = containerEl.querySelector('#vpomo-arc');
      const streakEl = containerEl.querySelector('#vpomo-streak-num');
      if (timeEl) timeEl.textContent = formatMMSS(remainingSec);
      if (arcEl) {
        const C = 2 * Math.PI * 96;
        const progress = totalSec > 0 ? Math.max(0, Math.min(1, remainingSec / totalSec)) : 0;
        arcEl.style.strokeDashoffset = String(C * (1 - progress));
      }
      if (streakEl) streakEl.textContent = String(persisted.completed);
      if (!running) render();
    };

    const render = () => {
      const C = 2 * Math.PI * 96;
      const progress = totalSec > 0 ? Math.max(0, Math.min(1, remainingSec / totalSec)) : 0;
      const accent = MODES[activeMode].accent;

      containerEl.innerHTML = `
        <div class="vpomo-root flex flex-col h-full bg-[#0a0a10] text-[#f4f4f7] font-sans overflow-y-auto py-[20px] px-[22px] gap-[20px] box-border">
          <div class="vpomo-top flex items-center justify-between gap-[12px] flex-wrap">
            <div class="vpomo-tabs inline-flex p-[3px] rounded-[10px] bg-[rgba(255,255,255,0.04)] border border-solid border-[rgba(255,255,255,0.08)] gap-[2px]" role="tablist">
              ${Object.entries(MODES).map(([id, m]) => `
                <button type="button" class="${VPOMO_TAB_CLASS} ${activeMode === id ? 'active' : ''}" data-mode="${id}">${m.label}</button>
              `).join('')}
            </div>
            <div class="vpomo-streak text-[12px] text-[#9e9eb2] tabular-nums [&_strong]:text-[#f4f4f7] [&_strong]:font-[650]">Completed today · <strong id="vpomo-streak-num">${persisted.completed}</strong></div>
          </div>

          <div class="vpomo-stage flex flex-col items-center justify-center gap-[18px] pt-[12px] pb-[4px]">
            <div class="vpomo-ring-wrap relative w-[216px] h-[216px] flex items-center justify-center">
              <svg class="vpomo-ring-svg absolute inset-0 [transform:rotate(-90deg)]" viewBox="0 0 216 216" width="216" height="216" aria-hidden="true">
                <circle cx="108" cy="108" r="96" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="7"/>
                <circle id="vpomo-arc" cx="108" cy="108" r="96" fill="none" stroke="${accent}" stroke-width="7" stroke-linecap="round"
                  stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${(C * (1 - progress)).toFixed(2)}" style="transition:stroke-dashoffset 280ms ease;"/>
              </svg>
              <div class="vpomo-time-inner relative z-[1] text-center flex flex-col items-center gap-[4px]">
                <div id="vpomo-time-val" class="vpomo-time text-[46px] font-bold tracking-[-0.03em] tabular-nums leading-none text-[#f8fafc]">${formatMMSS(remainingSec)}</div>
                <div class="vpomo-mode-label text-[12px] text-[#9e9eb2] font-medium">${MODES[activeMode].label}</div>
                <div class="vpomo-adjust inline-flex items-center gap-[8px] mt-[2px]">
                  <button type="button" class="${VPOMO_ADJ_BTN_CLASS}" id="vpomo-minus" title="Decrease duration" ${running ? 'disabled' : ''}>-</button>
                  <span style="font-size:11px;color:#8f8fa3;font-variant-numeric:tabular-nums;">${getModeMinutes(activeMode)} min</span>
                  <button type="button" class="${VPOMO_ADJ_BTN_CLASS}" id="vpomo-plus" title="Increase duration" ${running ? 'disabled' : ''}>+</button>
                </div>
              </div>
            </div>

            <div class="vpomo-controls flex items-center gap-[10px]">
              <button type="button" class="${VPOMO_BTN_PRIMARY_CLASS}" id="vpomo-toggle">
                ${running ? 'Pause' : 'Start Focus'}
              </button>
              <button type="button" class="${VPOMO_BTN_CLASS}" id="vpomo-reset" title="Reset timer">
                ${getUiIconSvg('refresh', { size: 14 })}<span>Reset</span>
              </button>
            </div>
          </div>

          <div class="vpomo-divider h-[1px] bg-[rgba(255,255,255,0.07)] w-full"></div>

          <div>
            <div class="vpomo-sound-head flex items-center justify-between gap-[12px] mb-[10px]">
              <div class="vpomo-sound-title text-[13px] font-[650] text-[#f4f4f7]">Ambient Soundscape</div>
              <label class="vpomo-vol flex items-center gap-[8px] text-[11.5px] text-[#9e9eb2] tabular-nums">
                ${getUiIconSvg(persisted.volume === 0 ? 'volume-x' : 'volume', { size: 13 })}
                <input type="range" id="vpomo-vol" class="w-[96px] [accent-color:var(--vault-accent-primary,#8b5cf6)] cursor-pointer" min="0" max="100" value="${persisted.volume}">
                <span id="vpomo-vol-txt">${persisted.volume}%</span>
              </label>
            </div>
            <div class="vpomo-sound-grid grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-[8px]">
              ${SOUNDSCAPES.map(sc => `
                <button type="button" class="${VPOMO_SOUND_CARD_CLASS} ${soundMode === sc.id ? 'active' : ''}" data-sound="${sc.id}">
                  <div class="vpomo-sound-name text-[12px] font-semibold text-[#f4f4f7]">${sc.label}</div>
                  <div class="vpomo-sound-desc text-[10.5px] text-[#8f8fa3] mt-[2px] leading-[1.3]">${sc.desc}</div>
                </button>
              `).join('')}
            </div>
          </div>
        </div>
      `;

      containerEl.querySelectorAll('[data-mode]').forEach(btn => {
        btn.addEventListener('click', () => switchMode(btn.dataset.mode));
      });
      containerEl.querySelector('#vpomo-toggle')?.addEventListener('click', toggleRun);
      containerEl.querySelector('#vpomo-reset')?.addEventListener('click', () => {
        stopTimer();
        totalSec = getModeMinutes(activeMode) * 60;
        remainingSec = totalSec;
        render();
      });
      containerEl.querySelector('#vpomo-minus')?.addEventListener('click', () => setModeMinutes(activeMode, -1));
      containerEl.querySelector('#vpomo-plus')?.addEventListener('click', () => setModeMinutes(activeMode, 1));
      containerEl.querySelectorAll('[data-sound]').forEach(btn => {
        btn.addEventListener('click', () => {
          soundMode = btn.dataset.sound;
          audio.setMode(soundMode);
          render();
        });
      });
      const volInput = containerEl.querySelector('#vpomo-vol');
      const volTxt = containerEl.querySelector('#vpomo-vol-txt');
      volInput?.addEventListener('input', (e) => {
        persisted.volume = Number(e.target.value) || 0;
        if (volTxt) volTxt.textContent = `${persisted.volume}%`;
        audio.setVolume(persisted.volume);
        saveState(persisted);
      });
    };

    render();

    cleanupMap.set(containerEl, () => {
      stopTimer();
      audio.destroy();
    });
  },

  unmount(containerEl) {
    cleanupMap.get(containerEl)?.();
    cleanupMap.delete(containerEl);
  }
};

export default AppManifest;
