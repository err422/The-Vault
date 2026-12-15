/**
 * lockScreenWidgets.js - Lock Screen Bell Schedule card, Now Playing chip, and Customize popover.
 * Updates countdown text in-place on each tick instead of rebuilding the DOM, otherwise the
 * day-override <select> slams shut in your face every second while you're trying to pick a day.
 */

import {
  loadActiveSchedule,
  loadDayOverride,
  saveDayOverride,
  evaluateSchedule,
  formatTime12h,
} from '../../services/BellScheduleService.js';
import { SETTINGS_STORAGE_KEY, readSettings, escapeHtml } from './lockScreenHelpers.js';

export const DEFAULT_LOCK_PREFS = {
  lockShowBell: true,
  lockBellDetail: 'upnext', // 'countdown' | 'upnext' | 'mini'
  lockClockFont: 'sans',    // 'sans' | 'mono' | 'serif'
  lockClockSize: 'default', // 'compact' | 'default' | 'large'
  lockShowQuip: true,
  lockShowNowPlaying: true,
  lockBackdropBlur: 0,      // 0..24 px
  lockGreeting: '',
};

export function readLockPrefs() {
  const s = readSettings();
  return {
    lockShowBell: s.lockShowBell !== undefined ? Boolean(s.lockShowBell) : DEFAULT_LOCK_PREFS.lockShowBell,
    lockBellDetail: ['countdown', 'upnext', 'mini'].includes(s.lockBellDetail) ? s.lockBellDetail : DEFAULT_LOCK_PREFS.lockBellDetail,
    lockClockFont: ['sans', 'mono', 'serif'].includes(s.lockClockFont) ? s.lockClockFont : DEFAULT_LOCK_PREFS.lockClockFont,
    lockClockSize: ['compact', 'default', 'large'].includes(s.lockClockSize) ? s.lockClockSize : DEFAULT_LOCK_PREFS.lockClockSize,
    lockShowQuip: s.lockShowQuip !== undefined ? Boolean(s.lockShowQuip) : DEFAULT_LOCK_PREFS.lockShowQuip,
    lockShowNowPlaying: s.lockShowNowPlaying !== undefined ? Boolean(s.lockShowNowPlaying) : DEFAULT_LOCK_PREFS.lockShowNowPlaying,
    lockBackdropBlur: Math.max(0, Math.min(24, Number(s.lockBackdropBlur) || 0)),
    lockGreeting: typeof s.lockGreeting === 'string' ? s.lockGreeting.slice(0, 60) : '',
  };
}

export function saveLockPrefs(patch) {
  const cur = readSettings();
  const next = { ...cur, ...patch };
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return readLockPrefs();
}

export function applyLockVisualPrefs(overlay, prefs) {
  if (!overlay) return;

  // Backdrop blur / dim
  if (prefs.lockBackdropBlur > 0) {
    overlay.style.backdropFilter = `blur(${prefs.lockBackdropBlur}px) saturate(1.15)`;
    overlay.style.webkitBackdropFilter = `blur(${prefs.lockBackdropBlur}px) saturate(1.15)`;
    overlay.style.background = 'rgba(7, 7, 14, 0.24)';
  } else {
    overlay.style.backdropFilter = '';
    overlay.style.webkitBackdropFilter = '';
    overlay.style.background = '';
  }

  // Clock font & size
  const timeEl = overlay.querySelector('#vdesk-time');
  if (timeEl) {
    const fontMap = {
      sans: "var(--vault-font-sans, 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif)",
      mono: "var(--vault-font-mono, 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace)",
      serif: "Georgia, 'Iowan Old Style', 'Palatino Linotype', serif",
    };
    const sizeMap = {
      compact: 'clamp(36px, 5vw, 50px)',
      default: 'clamp(44px, 6.4vw, 66px)',
      large: 'clamp(56px, 8.2vw, 84px)',
    };
    timeEl.style.fontFamily = fontMap[prefs.lockClockFont] || fontMap.sans;
    timeEl.style.fontSize = sizeMap[prefs.lockClockSize] || sizeMap.default;
  }

  // Greeting
  const greetEl = overlay.querySelector('#vdesk-greeting');
  if (greetEl) {
    const clean = (prefs.lockGreeting || '').trim();
    greetEl.textContent = clean;
    greetEl.style.display = clean ? '' : 'none';
  }

  // Quip visibility
  const quipEl = overlay.querySelector('#vdesk-quip');
  if (quipEl) {
    quipEl.style.display = prefs.lockShowQuip ? '' : 'none';
  }
}

export function renderLockBellCard(hostEl, prefs, now = new Date(), { onPrefsChange = null } = {}) {
  if (!hostEl) return;
  if (!prefs.lockShowBell) {
    hostEl.style.display = 'none';
    hostEl.dataset.structKey = '';
    hostEl.replaceChildren();
    return;
  }

  hostEl.style.display = '';
  const schedule = loadActiveSchedule();
  const dayOverride = loadDayOverride();
  const ev = evaluateSchedule(schedule, dayOverride, now);

  const dotColor =
    ev.status === 'active' ? '#22c55e'
    : ev.status === 'ending' || ev.status === 'passing' ? '#f59e0b'
    : '#94a3b8';

  const mode = prefs.lockBellDetail || 'upnext';
  const dayKeys = Object.keys(schedule.dayTypes || {});
  const countdownText = ev.countdown === '—' ? '--:--' : ev.countdown;
  const nextLine = ev.nextText || ev.caption || '';

  // Compute the 3-period slice key so we only rebuild DOM when structure changes
  let slice = [];
  if (mode === 'mini' && Array.isArray(ev.periods) && ev.periods.length > 0) {
    if (ev.activePeriodIndex >= 0) {
      const start = Math.max(0, Math.min(ev.activePeriodIndex, ev.periods.length - 3));
      slice = ev.periods.slice(start, start + 3);
    } else {
      const nextIdx = ev.periods.findIndex((p) => p.endAt > now);
      slice = nextIdx >= 0 ? ev.periods.slice(nextIdx, nextIdx + 3) : ev.periods.slice(-3);
    }
  }
  const sliceKey = slice.map((p) => `${p.index}:${p.name}`).join(',');
  const structKey = `${schedule.id}|${dayOverride}|${mode}|${ev.dayKey}|${ev.activePeriodIndex}|${ev.progress > 0 ? 1 : 0}|${sliceKey}`;

  // Fast in-place update on 1-second ticks so the <select> dropdown is never destroyed or closed
  if (hostEl.dataset.structKey === structKey && hostEl.firstElementChild) {
    const dotEl = hostEl.querySelector('#vdesk-bell-dot');
    if (dotEl) {
      dotEl.style.background = dotColor;
      dotEl.style.boxShadow = `0 0 8px ${dotColor}`;
    }
    const hlEl = hostEl.querySelector('#vdesk-bell-headline');
    if (hlEl) hlEl.textContent = ev.headline;
    const cdEl = hostEl.querySelector('#vdesk-bell-countdown');
    if (cdEl) cdEl.textContent = countdownText;
    const prEl = hostEl.querySelector('#vdesk-bell-progress');
    if (prEl) prEl.style.width = `${Math.round(ev.progress)}%`;
    const nxEl = hostEl.querySelector('#vdesk-bell-next');
    if (nxEl) nxEl.textContent = nextLine;
    const dlEl = hostEl.querySelector('#vdesk-bell-daylbl');
    if (dlEl) dlEl.textContent = ev.dayLabel || '';
    return;
  }

  hostEl.dataset.structKey = structKey;

  let extraHtml = '';
  if (mode === 'upnext' || mode === 'mini') {
    extraHtml += `
      <div class="flex items-center justify-between gap-2 text-[11px] text-[rgba(226,226,238,0.74)] mt-1">
        <span id="vdesk-bell-next" class="truncate">${escapeHtml(nextLine)}</span>
        <span id="vdesk-bell-daylbl" class="shrink-0 text-[10px] uppercase tracking-[0.04em] text-[rgba(200,200,220,0.62)]">${escapeHtml(ev.dayLabel || '')}</span>
      </div>
    `;
  }

  if (mode === 'mini' && slice.length) {
    extraHtml += `
      <div class="mt-2 pt-1.5 border-0 border-t border-solid border-white/10 flex flex-col gap-1">
        ${slice.map((p) => {
          const isNow = p.index === ev.activePeriodIndex;
          return `
            <div class="flex items-center justify-between gap-2 text-[11px] ${isNow ? 'text-white font-semibold' : 'text-[rgba(216,216,230,0.7)]'}">
              <span class="truncate">${isNow ? '• ' : ''}${escapeHtml(p.name)}</span>
              <span class="font-mono tabular-nums shrink-0 text-[10.5px] opacity-85">${escapeHtml(formatTime12h(p.start))} - ${escapeHtml(formatTime12h(p.end))}</span>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  const daySelectHtml = (mode === 'mini' && dayKeys.length > 1) ? `
    <div class="mt-1.5 flex items-center justify-between gap-2 text-[10.5px] text-[rgba(200,200,220,0.68)]">
      <span class="truncate">${escapeHtml(schedule.schoolName || 'Bell Schedule')}</span>
      <select id="vdesk-bell-day-sel" aria-label="Bell schedule day override" class="bg-[#181826] border border-solid border-white/18 rounded-[6px] text-white text-[10.5px] px-1.5 py-0.5 outline-none cursor-pointer">
        <option value="auto" class="bg-[#141422] text-white" ${dayOverride === 'auto' ? 'selected' : ''}>Auto</option>
        ${dayKeys.map((k) => `<option value="${escapeHtml(k)}" class="bg-[#141422] text-white" ${dayOverride === k ? 'selected' : ''}>${escapeHtml(schedule.dayTypes[k]?.label || k)}</option>`).join('')}
      </select>
    </div>
  ` : '';

  hostEl.innerHTML = `
    <div class="w-[min(316px,92vw)] mx-auto mb-[16px] px-3.5 py-2.5 rounded-[14px] bg-[rgba(12,12,22,0.56)] border border-solid border-white/14 [backdrop-filter:blur(16px)_saturate(1.35)] shadow-[0_12px_32px_rgba(0,0,0,0.42)] text-left text-[#f4f4f7]">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <span id="vdesk-bell-dot" class="w-[7px] h-[7px] rounded-full shrink-0" style="background:${dotColor};box-shadow:0 0 8px ${dotColor};"></span>
          <span id="vdesk-bell-headline" class="text-[12.5px] font-semibold truncate text-white">${escapeHtml(ev.headline)}</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <span id="vdesk-bell-countdown" class="font-mono tabular-nums text-[14px] font-bold text-white tracking-[-0.02em]">${escapeHtml(countdownText)}</span>
          <button type="button" id="vdesk-bell-cycle" title="Switch card detail" aria-label="Switch bell card detail" class="appearance-none w-5 h-5 rounded-full bg-white/10 hover:bg-white/20 border-0 text-white/80 text-[10px] inline-flex items-center justify-center cursor-pointer">${mode === 'mini' ? '−' : '+'}</button>
        </div>
      </div>
      ${ev.progress > 0 ? `
        <div class="mt-1.5 h-[3px] w-full rounded-full bg-white/12 overflow-hidden">
          <div id="vdesk-bell-progress" class="h-full rounded-full bg-[var(--vault-accent-primary,#8b5cf6)] transition-[width] duration-300" style="width:${Math.round(ev.progress)}%"></div>
        </div>
      ` : ''}
      ${extraHtml}
      ${daySelectHtml}
    </div>
  `;

  hostEl.querySelector('#vdesk-bell-cycle')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const nextDetail = mode === 'mini' ? 'upnext' : 'mini';
    const updated = saveLockPrefs({ lockBellDetail: nextDetail });
    if (typeof onPrefsChange === 'function') onPrefsChange(updated);
    else renderLockBellCard(hostEl, updated, new Date(), { onPrefsChange });
  });

  const daySel = hostEl.querySelector('#vdesk-bell-day-sel');
  if (daySel) {
    daySel.addEventListener('click', (e) => e.stopPropagation());
    daySel.addEventListener('pointerdown', (e) => e.stopPropagation());
    daySel.addEventListener('mousedown', (e) => e.stopPropagation());
    daySel.addEventListener('change', (e) => {
      e.stopPropagation();
      saveDayOverride(e.target.value);
      hostEl.dataset.structKey = '';
      renderLockBellCard(hostEl, prefs, new Date(), { onPrefsChange });
    });
  }
}

export function renderLockNowPlaying(hostEl, prefs) {
  if (!hostEl) return;
  const track = window.VaultMusic?.getCurrentTrack?.() || window.VaultMusic?.getState?.()?.currentTrack || null;
  const isPlaying = Boolean(window.VaultMusic?.isPlaying?.() || window.VaultMusic?.getState?.()?.isPlaying);
  if (!prefs.lockShowNowPlaying || !track || !isPlaying) {
    hostEl.style.display = 'none';
    hostEl.replaceChildren();
    return;
  }
  hostEl.style.display = '';
  const title = track.title || track.name || 'Playing Audio';
  const artist = track.artist || '';
  hostEl.innerHTML = `
    <div class="inline-flex items-center gap-2 max-w-[min(300px,88vw)] mx-auto mb-[12px] px-3 py-1 rounded-full bg-[rgba(12,12,22,0.52)] border border-solid border-white/14 [backdrop-filter:blur(14px)] text-[11.5px] text-white/90">
      <span class="w-2 h-2 rounded-full bg-[var(--vault-accent-primary,#8b5cf6)] animate-pulse shrink-0"></span>
      <span class="truncate font-medium">${escapeHtml(title)}${artist ? ` · ${escapeHtml(artist)}` : ''}</span>
    </div>
  `;
}

export function mountLockCustomizePopover(overlay, toggleBtn, onPrefsChange) {
  if (!overlay || !toggleBtn) return () => {};

  const pop = document.createElement('div');
  pop.id = 'vdesk-customize-popover';
  pop.className = 'hidden fixed top-[52px] right-[20px] z-[200010] w-[min(286px,calc(100vw-24px))] rounded-[14px] p-3.5 bg-[rgba(14,14,24,0.94)] border border-solid border-white/16 [backdrop-filter:blur(22px)_saturate(1.4)] shadow-[0_22px_54px_rgba(0,0,0,0.68)] text-[#f4f4f7] text-[12px] flex-col gap-3';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Customize Lock Screen');
  pop.addEventListener('click', (e) => e.stopPropagation());
  overlay.appendChild(pop);

  const renderPop = () => {
    const p = readLockPrefs();
    const segBtn = (active) =>
      `appearance-none flex-1 py-1 px-2 rounded-[7px] text-[11px] font-semibold border border-solid cursor-pointer transition ${
        active
          ? 'bg-[var(--vault-accent-primary,#8b5cf6)] border-transparent text-white'
          : 'bg-white/[0.06] border-white/10 text-white/75 hover:bg-white/[0.12]'
      }`;

    pop.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="text-[12.5px] font-bold text-white">Lock Screen</span>
        <button type="button" id="vlc-close" aria-label="Close customize panel" class="appearance-none bg-transparent border-0 text-white/65 hover:text-white cursor-pointer text-[14px] px-1">×</button>
      </div>

      <label class="flex items-center justify-between gap-2 cursor-pointer">
        <span class="text-white/85 font-medium">Bell Schedule Card</span>
        <input type="checkbox" id="vlc-bell" ${p.lockShowBell ? 'checked' : ''} class="accent-[var(--vault-accent-primary,#8b5cf6)] cursor-pointer" />
      </label>

      ${p.lockShowBell ? `
        <div class="flex flex-col gap-1">
          <span class="text-[10.5px] uppercase tracking-[0.06em] text-white/55 font-semibold">Bell Card Content</span>
          <div class="flex gap-1">
            <button type="button" data-bell-detail="countdown" class="${segBtn(p.lockBellDetail === 'countdown')}">Timer</button>
            <button type="button" data-bell-detail="upnext" class="${segBtn(p.lockBellDetail === 'upnext')}">+ Up Next</button>
            <button type="button" data-bell-detail="mini" class="${segBtn(p.lockBellDetail === 'mini')}">Schedule</button>
          </div>
        </div>
      ` : ''}

      <div class="flex flex-col gap-1">
        <span class="text-[10.5px] uppercase tracking-[0.06em] text-white/55 font-semibold">Clock Font</span>
        <div class="flex gap-1">
          <button type="button" data-clock-font="sans" class="${segBtn(p.lockClockFont === 'sans')}">Sans</button>
          <button type="button" data-clock-font="mono" class="${segBtn(p.lockClockFont === 'mono')}">Mono</button>
          <button type="button" data-clock-font="serif" class="${segBtn(p.lockClockFont === 'serif')}">Serif</button>
        </div>
      </div>

      <div class="flex flex-col gap-1">
        <span class="text-[10.5px] uppercase tracking-[0.06em] text-white/55 font-semibold">Clock Size</span>
        <div class="flex gap-1">
          <button type="button" data-clock-size="compact" class="${segBtn(p.lockClockSize === 'compact')}">Small</button>
          <button type="button" data-clock-size="default" class="${segBtn(p.lockClockSize === 'default')}">Medium</button>
          <button type="button" data-clock-size="large" class="${segBtn(p.lockClockSize === 'large')}">Large</button>
        </div>
      </div>

      <label class="flex flex-col gap-1">
        <div class="flex items-center justify-between text-[11px]">
          <span class="text-white/80 font-medium">Wallpaper Blur</span>
          <span class="font-mono text-white/60" id="vlc-blur-val">${p.lockBackdropBlur}px</span>
        </div>
        <input type="range" id="vlc-blur" min="0" max="24" step="2" value="${p.lockBackdropBlur}" class="w-full accent-[var(--vault-accent-primary,#8b5cf6)] cursor-pointer" />
      </label>

      <label class="flex items-center justify-between gap-2 cursor-pointer">
        <span class="text-white/85 font-medium">Show Lock Quips</span>
        <input type="checkbox" id="vlc-quip" ${p.lockShowQuip ? 'checked' : ''} class="accent-[var(--vault-accent-primary,#8b5cf6)] cursor-pointer" />
      </label>

      <label class="flex items-center justify-between gap-2 cursor-pointer">
        <span class="text-white/85 font-medium">Show Now Playing</span>
        <input type="checkbox" id="vlc-np" ${p.lockShowNowPlaying ? 'checked' : ''} class="accent-[var(--vault-accent-primary,#8b5cf6)] cursor-pointer" />
      </label>

      <label class="flex flex-col gap-1">
        <span class="text-[10.5px] uppercase tracking-[0.06em] text-white/55 font-semibold">Custom Greeting</span>
        <input type="text" id="vlc-greet" maxlength="60" value="${escapeHtml(p.lockGreeting)}" placeholder="Optional line above clock..." class="w-full px-2.5 py-1.5 rounded-[8px] bg-white/[0.07] border border-solid border-white/14 text-white text-[12px] outline-none focus:border-[var(--vault-accent-primary,#8b5cf6)] box-border" />
      </label>
    `;

    const commit = (patch) => {
      const next = saveLockPrefs(patch);
      onPrefsChange(next);
      renderPop();
    };

    pop.querySelector('#vlc-close')?.addEventListener('click', () => {
      pop.classList.add('hidden');
      pop.classList.remove('flex');
    });
    pop.querySelector('#vlc-bell')?.addEventListener('change', (e) => commit({ lockShowBell: e.target.checked }));
    pop.querySelector('#vlc-quip')?.addEventListener('change', (e) => commit({ lockShowQuip: e.target.checked }));
    pop.querySelector('#vlc-np')?.addEventListener('change', (e) => commit({ lockShowNowPlaying: e.target.checked }));
    pop.querySelectorAll('[data-bell-detail]').forEach((b) =>
      b.addEventListener('click', () => commit({ lockBellDetail: b.dataset.bellDetail }))
    );
    pop.querySelectorAll('[data-clock-font]').forEach((b) =>
      b.addEventListener('click', () => commit({ lockClockFont: b.dataset.clockFont }))
    );
    pop.querySelectorAll('[data-clock-size]').forEach((b) =>
      b.addEventListener('click', () => commit({ lockClockSize: b.dataset.clockSize }))
    );
    pop.querySelector('#vlc-blur')?.addEventListener('input', (e) => {
      const v = Number(e.target.value) || 0;
      const lbl = pop.querySelector('#vlc-blur-val');
      if (lbl) lbl.textContent = `${v}px`;
      const next = saveLockPrefs({ lockBackdropBlur: v });
      onPrefsChange(next);
    });
    pop.querySelector('#vlc-greet')?.addEventListener('input', (e) => {
      const next = saveLockPrefs({ lockGreeting: e.target.value });
      onPrefsChange(next);
    });
  };

  const onToggle = (e) => {
    e.stopPropagation();
    const opening = pop.classList.contains('hidden');
    if (opening) {
      renderPop();
      pop.classList.remove('hidden');
      pop.classList.add('flex');
    } else {
      pop.classList.add('hidden');
      pop.classList.remove('flex');
    }
  };
  const onDocClick = (e) => {
    if (!pop.classList.contains('hidden') && !pop.contains(e.target) && !toggleBtn.contains(e.target)) {
      pop.classList.add('hidden');
      pop.classList.remove('flex');
    }
  };
  const onKey = (e) => {
    if (e.key === 'Escape' && !pop.classList.contains('hidden')) {
      pop.classList.add('hidden');
      pop.classList.remove('flex');
    }
  };

  toggleBtn.addEventListener('click', onToggle);
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onKey);

  return () => {
    toggleBtn.removeEventListener('click', onToggle);
    document.removeEventListener('click', onDocClick);
    document.removeEventListener('keydown', onKey);
    pop.remove();
  };
}
