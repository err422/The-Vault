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
  if (document.getElementById('vault-pomo-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-pomo-styles';
  s.textContent = `
    .vpomo-root {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: #0a0a10;
      color: #f4f4f7;
      font-family: var(--vault-font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
      overflow-y: auto;
      padding: 20px 22px;
      gap: 20px;
      box-sizing: border-box;
    }
    .vpomo-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .vpomo-tabs {
      display: inline-flex;
      padding: 3px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.08);
      gap: 2px;
    }
    .vpomo-tab {
      padding: 6px 13px;
      border-radius: 7px;
      border: none;
      background: transparent;
      color: #9e9eb2;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1), color 150ms;
    }
    .vpomo-tab:hover { color: #f4f4f7; }
    .vpomo-tab.active {
      background: var(--vault-accent-primary, #8b5cf6);
      color: #ffffff;
    }
    .vpomo-streak {
      font-size: 12px;
      color: #9e9eb2;
      font-variant-numeric: tabular-nums;
    }
    .vpomo-streak strong {
      color: #f4f4f7;
      font-weight: 650;
    }
    .vpomo-stage {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 18px;
      padding: 12px 0 4px;
    }
    .vpomo-ring-wrap {
      position: relative;
      width: 216px;
      height: 216px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .vpomo-ring-svg {
      position: absolute;
      inset: 0;
      transform: rotate(-90deg);
    }
    .vpomo-time-inner {
      position: relative;
      z-index: 1;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
    }
    .vpomo-time {
      font-size: 46px;
      font-weight: 700;
      letter-spacing: -0.03em;
      font-variant-numeric: tabular-nums;
      line-height: 1;
      color: #f8fafc;
    }
    .vpomo-mode-label {
      font-size: 12px;
      color: #9e9eb2;
      font-weight: 500;
    }
    .vpomo-adjust {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-top: 2px;
    }
    .vpomo-adj-btn {
      width: 24px;
      height: 24px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.10);
      background: rgba(255, 255, 255, 0.04);
      color: #d4d4e0;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: background 140ms, border-color 140ms;
    }
    .vpomo-adj-btn:hover {
      background: rgba(255, 255, 255, 0.10);
      border-color: rgba(255, 255, 255, 0.22);
    }
    .vpomo-controls {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .vpomo-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      padding: 9px 18px;
      border-radius: 9px;
      border: 1px solid rgba(255, 255, 255, 0.10);
      background: rgba(255, 255, 255, 0.05);
      color: #f4f4f7;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: transform 120ms, background 150ms, border-color 150ms;
    }
    .vpomo-btn:hover { background: rgba(255, 255, 255, 0.10); }
    .vpomo-btn:active { transform: scale(0.97); }
    .vpomo-btn--primary {
      background: var(--vault-accent-primary, #8b5cf6);
      border-color: var(--vault-accent-primary, #8b5cf6);
      color: #ffffff;
      min-width: 124px;
    }
    .vpomo-btn--primary:hover {
      background: var(--vault-accent-primary, #8b5cf6);
      filter: brightness(1.08);
    }
    .vpomo-divider {
      height: 1px;
      background: rgba(255, 255, 255, 0.07);
      width: 100%;
    }
    .vpomo-sound-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 10px;
    }
    .vpomo-sound-title {
      font-size: 13px;
      font-weight: 650;
      color: #f4f4f7;
    }
    .vpomo-vol {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 11.5px;
      color: #9e9eb2;
      font-variant-numeric: tabular-nums;
    }
    .vpomo-vol input {
      width: 96px;
      accent-color: var(--vault-accent-primary, #8b5cf6);
      cursor: pointer;
    }
    .vpomo-sound-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
      gap: 8px;
    }
    .vpomo-sound-card {
      text-align: left;
      padding: 10px 11px;
      border-radius: 9px;
      border: 1px solid rgba(255, 255, 255, 0.08);
      background: rgba(20, 20, 30, 0.85);
      color: #f4f4f7;
      cursor: pointer;
      transition: border-color 150ms, background 150ms, transform 140ms;
    }
    .vpomo-sound-card:hover {
      border-color: rgba(255, 255, 255, 0.22);
      transform: translateY(-1px);
    }
    .vpomo-sound-card.active {
      border-color: var(--vault-accent-primary, #8b5cf6);
      background: var(--vault-accent-soft, rgba(139, 92, 246, 0.16));
    }
    .vpomo-sound-name {
      font-size: 12px;
      font-weight: 600;
      color: #f4f4f7;
    }
    .vpomo-sound-desc {
      font-size: 10.5px;
      color: #8f8fa3;
      margin-top: 2px;
      line-height: 1.3;
    }
  `;
  document.head.appendChild(s);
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
        <div class="vpomo-root">
          <div class="vpomo-top">
            <div class="vpomo-tabs" role="tablist">
              ${Object.entries(MODES).map(([id, m]) => `
                <button type="button" class="vpomo-tab ${activeMode === id ? 'active' : ''}" data-mode="${id}">${m.label}</button>
              `).join('')}
            </div>
            <div class="vpomo-streak">Completed today · <strong id="vpomo-streak-num">${persisted.completed}</strong></div>
          </div>

          <div class="vpomo-stage">
            <div class="vpomo-ring-wrap">
              <svg class="vpomo-ring-svg" viewBox="0 0 216 216" width="216" height="216" aria-hidden="true">
                <circle cx="108" cy="108" r="96" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="7"/>
                <circle id="vpomo-arc" cx="108" cy="108" r="96" fill="none" stroke="${accent}" stroke-width="7" stroke-linecap="round"
                  stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${(C * (1 - progress)).toFixed(2)}" style="transition:stroke-dashoffset 280ms ease;"/>
              </svg>
              <div class="vpomo-time-inner">
                <div id="vpomo-time-val" class="vpomo-time">${formatMMSS(remainingSec)}</div>
                <div class="vpomo-mode-label">${MODES[activeMode].label}</div>
                <div class="vpomo-adjust">
                  <button type="button" class="vpomo-adj-btn" id="vpomo-minus" title="Decrease duration" ${running ? 'disabled' : ''}>-</button>
                  <span style="font-size:11px;color:#8f8fa3;font-variant-numeric:tabular-nums;">${getModeMinutes(activeMode)} min</span>
                  <button type="button" class="vpomo-adj-btn" id="vpomo-plus" title="Increase duration" ${running ? 'disabled' : ''}>+</button>
                </div>
              </div>
            </div>

            <div class="vpomo-controls">
              <button type="button" class="vpomo-btn vpomo-btn--primary" id="vpomo-toggle">
                ${running ? 'Pause' : 'Start Focus'}
              </button>
              <button type="button" class="vpomo-btn" id="vpomo-reset" title="Reset timer">
                ${getUiIconSvg('refresh', { size: 14 })}<span>Reset</span>
              </button>
            </div>
          </div>

          <div class="vpomo-divider"></div>

          <div>
            <div class="vpomo-sound-head">
              <div class="vpomo-sound-title">Ambient Soundscape</div>
              <label class="vpomo-vol">
                ${getUiIconSvg(persisted.volume === 0 ? 'volume-x' : 'volume', { size: 13 })}
                <input type="range" id="vpomo-vol" min="0" max="100" value="${persisted.volume}">
                <span id="vpomo-vol-txt">${persisted.volume}%</span>
              </label>
            </div>
            <div class="vpomo-sound-grid">
              ${SOUNDSCAPES.map(sc => `
                <button type="button" class="vpomo-sound-card ${soundMode === sc.id ? 'active' : ''}" data-sound="${sc.id}">
                  <div class="vpomo-sound-name">${sc.label}</div>
                  <div class="vpomo-sound-desc">${sc.desc}</div>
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
