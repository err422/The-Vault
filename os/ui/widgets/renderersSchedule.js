/**
 * ============================================================================
 *  WidgetEngine.js — Shared 10-Widget Renderer & Live State Engine
 * ============================================================================
 *  Single source of truth for all 10 VaultOS widgets across Desktop, iPadOS,
 *  Phone OS, and the Live Preview Stage inside the iOS-style Widget Gallery.
 *  Shares cloud-synced `desktopWidgetData`, live Pomodoro timer, Bell Schedule,
 *  Focus Audio, Social presence, Activity stats, and lazy FPS telemetry.
 * ============================================================================
 */

import Store from '../../core/Store.js';
import settingsManager, { DEFAULT_WIDGET_DATA } from '../../core/SettingsManager.js';
import soundEngine from '../../core/SoundEngine.js';
import musicEngine from '../../core/MusicEngine.js';
import appRegistry from '../../core/AppRegistry.js';
import windowManager from '../../core/WindowManager.js';
import virtualFS from '../../core/VirtualFS.js';
import socialService, { formatDuration, isSafeHttpUrl } from '../../services/SocialService.js';
import activityTracker from '../../services/ActivityTracker.js';
import { loadActiveSchedule, loadDayOverride, evaluateSchedule } from '../../services/BellScheduleService.js';
import { createAvatarEl, createUiIconEl } from '../IconRegistry.js';
import { getLoadingQuip } from '../LoadingQuips.js';

import { WIDGET_SIZE_DIMS, WIDGET_CATALOG, el, _clone, _getGreetingForHour, _getActiveDisplayName } from './catalog.js';
import holidayManager, { getChristmasCountdown } from '../../core/HolidayManager.js';

class _Mixin {
  _renderChristmasCountdown(body, size, isPreview) {
    const cd = getChristmasCountdown();
    const pad = (n) => String(n).padStart(2, '0');
    const hearthPlaying = Boolean(musicEngine.isCozyHearthActive?.());

    body.replaceChildren();

    const head = el('div', 'vdw-xmas-head');
    const kicker = el('span', 'vdw-xmas-kicker');
    kicker.append(createUiIconEl('snowflake', { size: 12 }), document.createTextNode('Christmas'));
    head.append(kicker, el('span', 'vdw-xmas-badge', cd.badge));
    body.appendChild(head);

    if (cd.isChristmasDay) {
      body.appendChild(el('div', 'vdw-xmas-merry', 'Merry Christmas'));
      body.appendChild(el('div', 'vdw-xmas-sub', cd.subtitle));
    } else if (size === 'sm') {
      const hero = el('div', 'vdw-xmas-hero');
      hero.append(
        el('span', 'vdw-xmas-big-num', String(cd.days)),
        el('span', 'vdw-xmas-big-lbl', cd.days === 1 ? 'day left' : 'days left')
      );
      body.appendChild(hero);

      const grid = el('div', 'vdw-xmas-grid vdw-xmas-grid--sm');
      for (const u of [
        { v: pad(cd.hours), l: 'Hr' },
        { v: pad(cd.minutes), l: 'Min' },
        { v: pad(cd.seconds), l: 'Sec' }
      ]) {
        const cell = el('div', 'vdw-xmas-cell');
        cell.append(el('span', 'vdw-xmas-cell-val', u.v), el('span', 'vdw-xmas-cell-lbl', u.l));
        grid.appendChild(cell);
      }
      body.appendChild(grid);
    } else {
      if (size === 'lg') {
        const hero = el('div', 'vdw-xmas-hero');
        hero.append(
          el('span', 'vdw-xmas-big-num', String(cd.days)),
          el('span', 'vdw-xmas-big-lbl', cd.days === 1 ? 'night until Dec 25' : 'nights until Dec 25')
        );
        body.appendChild(hero);
      }

      const grid = el('div', 'vdw-xmas-grid');
      for (const u of [
        { v: String(cd.days), l: 'Days' },
        { v: pad(cd.hours), l: 'Hrs' },
        { v: pad(cd.minutes), l: 'Min' },
        { v: pad(cd.seconds), l: 'Sec' }
      ]) {
        const cell = el('div', 'vdw-xmas-cell');
        cell.append(el('span', 'vdw-xmas-cell-val', u.v), el('span', 'vdw-xmas-cell-lbl', u.l));
        grid.appendChild(cell);
      }
      body.appendChild(grid);

      if (size === 'lg') {
        body.appendChild(el('div', 'vdw-xmas-sub', cd.subtitle));
      }
    }

    const foot = el('div', 'vdw-xmas-foot');
    const footRow = el('div', 'vdw-xmas-foot-row');
    footRow.append(
      el('span', '', size === 'sm' ? 'Dec 1 → 25' : cd.subtitle),
      el('span', '', `${Math.round(cd.progressPct)}%`)
    );
    const track = el('div', 'vh-progress-track');
    const fill = el('div', 'vh-progress-fill');
    fill.style.width = `${cd.progressPct}%`;
    track.appendChild(fill);
    foot.append(footRow, track);

    if (size !== 'sm' && !isPreview) {
      const ctaRow = el('div', 'vdw-xmas-cta-row');
      const hearthBtn = el('button', 'vdw-xmas-mini-btn');
      hearthBtn.type = 'button';
      hearthBtn.append(
        createUiIconEl('flame', { size: 12 }),
        document.createTextNode(hearthPlaying ? 'Pause Hearth' : 'Cozy Hearth')
      );
      hearthBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const playing = musicEngine.toggleCozyHearthPreset?.();
        soundEngine.playHolidayChime?.(playing ? 4 : 1);
        this._renderChristmasCountdown(body, size, false);
      });

      const flurryBtn = el('button', 'vdw-xmas-mini-btn');
      flurryBtn.type = 'button';
      flurryBtn.append(
        createUiIconEl('snowflake', { size: 12 }),
        document.createTextNode('Flurry')
      );
      flurryBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playHolidayChime?.(6);
        holidayManager.triggerSnowFlurry(1.25);
      });

      ctaRow.append(hearthBtn, flurryBtn);
      foot.appendChild(ctaRow);
    }

    body.appendChild(foot);
  }

  _renderCountdown(id, body, size, isPreview) {
    const data = this.getWidgetData();
    const cfg = data.countdown || { title: 'Next Milestone', targetIso: '' };
    const isEditing = !isPreview && this._editingConfigIds.has(id);

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    head.appendChild(el('span', 'vdw-kicker', 'Countdown'));

    if (!isPreview) {
      const editBtn = el('button', 'vdw-mini-icon-btn');
      editBtn.type = 'button';
      editBtn.title = 'Set target event';
      editBtn.appendChild(createUiIconEl(isEditing ? 'close' : 'edit', { size: 12 }));
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        if (isEditing) this._editingConfigIds.delete(id);
        else this._editingConfigIds.add(id);
        this._renderCountdown(id, body, size, false);
      });
      head.appendChild(editBtn);
    } else {
      head.appendChild(createUiIconEl('flame', { size: 13 }));
    }

    if (isEditing) {
      const form = el('form', 'vdw-inline-form');
      const titleInput = document.createElement('input');
      titleInput.type = 'text';
      titleInput.maxLength = 48;
      titleInput.placeholder = 'Event or exam name';
      titleInput.value = cfg.title || '';
      titleInput.className = 'vdw-input';

      const dateInput = document.createElement('input');
      dateInput.type = 'datetime-local';
      dateInput.className = 'vdw-input';
      if (cfg.targetIso) {
        const d = new Date(cfg.targetIso);
        if (!Number.isNaN(d.getTime())) {
          const pad = (n) => String(n).padStart(2, '0');
          dateInput.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
        }
      }

      const saveBtn = el('button', 'vdw-action-btn vdw-action-btn--primary', 'Set Countdown');
      saveBtn.type = 'submit';
      form.append(titleInput, dateInput, saveBtn);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        soundEngine.playClick();
        const iso = dateInput.value ? new Date(dateInput.value).toISOString() : '';
        this.updateWidgetData((d) => {
          d.countdown = {
            title: titleInput.value.trim() || 'Upcoming Event',
            targetIso: iso
          };
        });
        this._editingConfigIds.delete(id);
      });
      body.append(head, form);
      return;
    }

    const titleEl = el('div', 'vdw-cd-title', cfg.title || 'Next Milestone');
    const targetMs = cfg.targetIso ? Date.parse(cfg.targetIso) : NaN;

    if (!Number.isFinite(targetMs)) {
      const empty = el('div', 'vdw-empty', 'Set an exam, trip, or project deadline.');
      const setBtn = el('button', 'vdw-action-btn', 'Pick Date');
      setBtn.type = 'button';
      if (!isPreview) {
        setBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          soundEngine.playClick();
          this._editingConfigIds.add(id);
          this._renderCountdown(id, body, size, false);
        });
      }
      body.append(head, titleEl, empty, setBtn);
      return;
    }

    const diffMs = targetMs - Date.now();
    if (diffMs <= 0) {
      body.append(
        head,
        titleEl,
        el('div', 'vdw-cd-reached', 'Arrived'),
        el('div', 'vdw-muted-line', new Date(targetMs).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }))
      );
      return;
    }

    const totalSec = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSec / 86400);
    const hrs = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;

    const grid = el('div', 'vdw-cd-grid');
    const units = size === 'sm'
      ? [{ v: days, l: 'D' }, { v: hrs, l: 'H' }, { v: mins, l: 'M' }]
      : [{ v: days, l: 'Days' }, { v: hrs, l: 'Hrs' }, { v: mins, l: 'Min' }, { v: secs, l: 'Sec' }];

    for (const u of units) {
      const cell = el('div', 'vdw-cd-cell');
      cell.append(
        el('div', 'vdw-cd-num', String(u.v).padStart(2, '0')),
        el('div', 'vdw-cd-unit', u.l)
      );
      grid.appendChild(cell);
    }

    const targetLabel = new Date(targetMs).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    body.append(head, titleEl, grid, el('div', 'vdw-muted-line', targetLabel));
  }

  // ── 8b. Multi-Item Exam & Assignment Countdown ──────────────────────────

  _ensureExamStyles() {
    /* Styles imported statically via CSS module */
  }

  _renderExamCountdown(id, body, size, isPreview) {
    this._ensureExamStyles();
    const data = this.getWidgetData();
    const exams = Array.isArray(data.exams) ? data.exams : [];
    const isAdding = !isPreview && this._editingConfigIds.has(id);

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    head.appendChild(el('span', 'vdw-kicker', 'Exams & Due Dates'));

    if (!isPreview) {
      const addBtn = el('button', 'vdw-mini-icon-btn');
      addBtn.type = 'button';
      addBtn.title = isAdding ? 'Close form' : 'Add exam or assignment';
      addBtn.appendChild(createUiIconEl(isAdding ? 'close' : 'plus', { size: 12 }));
      addBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        if (isAdding) this._editingConfigIds.delete(id);
        else this._editingConfigIds.add(id);
        this._renderExamCountdown(id, body, size, false);
      });
      head.appendChild(addBtn);
    } else {
      head.appendChild(createUiIconEl('graduation-cap', { size: 13 }));
    }

    if (isAdding) {
      const form = el('form', 'vdw-inline-form');
      const titleInput = document.createElement('input');
      titleInput.type = 'text';
      titleInput.maxLength = 64;
      titleInput.required = true;
      titleInput.placeholder = 'Exam or assignment (e.g. AP Chem Test)';
      titleInput.className = 'vdw-input';

      const courseInput = document.createElement('input');
      courseInput.type = 'text';
      courseInput.maxLength = 32;
      courseInput.placeholder = 'Class (e.g. Chemistry)';
      courseInput.className = 'vdw-input';

      const dateInput = document.createElement('input');
      dateInput.type = 'datetime-local';
      dateInput.className = 'vdw-input';
      const defDate = new Date(Date.now() + 3 * 86400000);
      const pad = (n) => String(n).padStart(2, '0');
      dateInput.value = `${defDate.getFullYear()}-${pad(defDate.getMonth() + 1)}-${pad(defDate.getDate())}T09:00`;

      const palette = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#ef4444'];
      let pickedColor = palette[0];
      const colorRow = el('div', 'vdw-exam-colors flex gap-[6px] items-center');
      for (const hex of palette) {
        const sw = el('button', `vdw-exam-swatch w-[16px] h-[16px] rounded-full border-2 border-solid border-transparent cursor-pointer p-0 box-border [&.active]:border-white [&.active]:scale-110${hex === pickedColor ? ' active' : ''}`);
        sw.type = 'button';
        sw.style.background = hex;
        sw.title = hex;
        sw.addEventListener('click', (e) => {
          e.stopPropagation();
          pickedColor = hex;
          colorRow.querySelectorAll('.vdw-exam-swatch').forEach((n) => n.classList.toggle('active', n === sw));
        });
        colorRow.appendChild(sw);
      }

      const saveBtn = el('button', 'vdw-action-btn vdw-action-btn--primary', 'Add Exam');
      saveBtn.type = 'submit';
      form.append(titleInput, courseInput, dateInput, colorRow, saveBtn);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = titleInput.value.trim();
        if (!title) return;
        soundEngine.playClick();
        const dueIso = dateInput.value ? new Date(dateInput.value).toISOString() : new Date(Date.now() + 86400000).toISOString();
        this.updateWidgetData((d) => {
          if (!Array.isArray(d.exams)) d.exams = [];
          d.exams.push({
            id: `ex-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
            title,
            course: courseInput.value.trim() || 'Study',
            dueIso,
            color: pickedColor
          });
        });
        this._editingConfigIds.delete(id);
      });
      body.append(head, form);
      return;
    }

    const now = Date.now();
    const sorted = [...exams].sort((a, b) => {
      const ta = Date.parse(a.dueIso) || Infinity;
      const tb = Date.parse(b.dueIso) || Infinity;
      return ta - tb;
    });

    if (sorted.length === 0) {
      const empty = el('div', 'vdw-empty', 'No upcoming exams or assignments yet.');
      const btn = el('button', 'vdw-action-btn', 'Add First Exam');
      btn.type = 'button';
      if (!isPreview) {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          soundEngine.playClick();
          this._editingConfigIds.add(id);
          this._renderExamCountdown(id, body, size, false);
        });
      }
      body.append(head, empty, btn);
      return;
    }

    const maxItems = size === 'sm' ? 2 : (size === 'md' ? 3 : 6);
    const list = el('div', 'vdw-exam-list flex flex-col gap-[6px] overflow-y-auto flex-1 min-h-0 pr-[2px]');

    for (const item of sorted.slice(0, maxItems)) {
      const dueMs = Date.parse(item.dueIso);
      const diffMs = Number.isFinite(dueMs) ? dueMs - now : 0;
      let badgeText = 'Due';
      let badgeCls = 'vdw-exam-time text-[11px] font-bold tabular-nums py-[2px] px-[6px] rounded-[6px] bg-[rgba(139,92,246,0.18)] text-[#ddd6fe] shrink-0 [&.is-urgent]:bg-[rgba(245,158,11,0.22)] [&.is-urgent]:text-[#fde68a] [&.is-due]:bg-[rgba(239,68,68,0.22)] [&.is-due]:text-[#fecaca]';
      if (!Number.isFinite(dueMs)) {
        badgeText = 'TBD';
      } else if (diffMs <= 0) {
        badgeText = 'Past';
        badgeCls += ' is-due';
      } else {
        const hrsTotal = Math.floor(diffMs / 3600000);
        const days = Math.floor(hrsTotal / 24);
        const hrs = hrsTotal % 24;
        const mins = Math.max(1, Math.floor((diffMs % 3600000) / 60000));
        if (days >= 2) badgeText = `${days}d ${hrs}h`;
        else if (days === 1) { badgeText = `1d ${hrs}h`; badgeCls += ' is-urgent'; }
        else if (hrs >= 1) { badgeText = `${hrs}h ${mins}m`; badgeCls += ' is-urgent'; }
        else { badgeText = `${mins}m`; badgeCls += ' is-due'; }
      }

      const row = el('div', 'vdw-exam-row flex items-center gap-[8px] py-[6px] px-[8px] rounded-[9px] bg-white/5 border border-solid border-white/[0.08] box-border');
      const bar = el('span', 'vdw-exam-bar w-[3px] self-stretch rounded-[3px] shrink-0');
      bar.style.background = item.color || '#8b5cf6';

      const info = el('div', 'vdw-exam-info flex-1 min-w-0 flex flex-col gap-[1px]');
      const dateStr = Number.isFinite(dueMs)
        ? new Date(dueMs).toLocaleDateString([], { month: 'short', day: 'numeric' })
        : '';
      info.append(
        el('div', 'vdw-exam-title text-[12px] font-semibold text-[var(--vault-text-primary,#f8fafc)] whitespace-nowrap overflow-hidden text-ellipsis', item.title),
        el('div', 'vdw-exam-course text-[10px] text-[var(--vault-text-muted,#94a3b8)] whitespace-nowrap overflow-hidden text-ellipsis', `${item.course || 'Study'}${dateStr ? ` · ${dateStr}` : ''}`)
      );

      row.append(bar, info, el('span', badgeCls, badgeText));

      if (!isPreview) {
        const del = el('button', 'vdw-exam-del w-[20px] h-[20px] border-0 rounded-[6px] bg-transparent text-[var(--vault-text-muted,#94a3b8)] cursor-pointer inline-flex items-center justify-center shrink-0 hover:bg-[rgba(239,68,68,0.18)] hover:text-[#fca5a5]');
        del.type = 'button';
        del.title = 'Remove';
        del.appendChild(createUiIconEl('close', { size: 11 }));
        del.addEventListener('click', (e) => {
          e.stopPropagation();
          soundEngine.playClick();
          this.updateWidgetData((d) => {
            d.exams = (d.exams || []).filter((x) => x.id !== item.id);
          });
        });
        row.appendChild(del);
      }

      list.appendChild(row);
    }

    body.append(head, list);
  }

  // ── 9. Mini Calendar ────────────────────────────────────────────────────

  _renderCalendar(id, body, size, isPreview) {
    const offset = this._calendarOffsets.get(id) || 0;
    const today = new Date();
    const viewDate = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const monthLabel = viewDate.toLocaleDateString([], { month: size === 'sm' ? 'short' : 'long', year: 'numeric' });

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    const titleBtn = el('button', 'vdw-kicker-btn', monthLabel);
    titleBtn.type = 'button';
    titleBtn.title = 'Jump to current month';
    if (!isPreview) {
      titleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        this._calendarOffsets.set(id, 0);
        this._renderCalendar(id, body, size, false);
      });
    }

    const nav = el('div', 'vdw-cal-nav');
    const prev = el('button', 'vdw-mini-icon-btn', '<');
    prev.type = 'button';
    prev.setAttribute('aria-label', 'Previous month');
    if (!isPreview) {
      prev.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        this._calendarOffsets.set(id, offset - 1);
        this._renderCalendar(id, body, size, false);
      });
    }
    const next = el('button', 'vdw-mini-icon-btn', '>');
    next.type = 'button';
    next.setAttribute('aria-label', 'Next month');
    if (!isPreview) {
      next.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        this._calendarOffsets.set(id, offset + 1);
        this._renderCalendar(id, body, size, false);
      });
    }
    nav.append(prev, next);
    head.append(titleBtn, nav);

    const grid = el('div', 'vdw-cal-grid');
    for (const d of ['S', 'M', 'T', 'W', 'T', 'F', 'S']) {
      grid.appendChild(el('div', 'vdw-cal-dow', d));
    }

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let i = 0; i < firstDay; i++) {
      grid.appendChild(el('div', 'vdw-cal-day is-empty', ''));
    }

    const isCurrentMonth = year === today.getFullYear() && month === today.getMonth();
    for (let day = 1; day <= daysInMonth; day++) {
      const isToday = isCurrentMonth && day === today.getDate();
      grid.appendChild(el('div', `vdw-cal-day${isToday ? ' is-today' : ''}`, String(day)));
    }

    body.append(head, grid);
  }

  // ── 10. System Monitor (Real Telemetry Only) ────────────────────────────

  _renderSystem(body, size) {
    const wins = windowManager.getWindows?.() || [];
    const activeWins = wins.filter((w) => w.state !== 'minimized' && !w.minimized).length;
    const online = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;

    let memVal = `${navigator.hardwareConcurrency || 4} cores`;
    let memLbl = 'CPU Threads';
    if (performance?.memory?.usedJSHeapSize) {
      const mb = Math.round(performance.memory.usedJSHeapSize / (1024 * 1024));
      memVal = `${mb} MB`;
      memLbl = 'JS Heap';
    }

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    head.append(
      el('span', 'vdw-kicker', 'System'),
      el('span', `vdw-net-dot${online ? ' is-online' : ''}`, online ? 'Online' : 'Offline')
    );

    const grid = el('div', 'vdw-sys-grid');
    const items = [
      { v: `${this._sys.fps}`, l: 'FPS' },
      { v: `${activeWins}/${wins.length}`, l: 'Windows' },
      { v: memVal, l: memLbl },
      { v: `${this._sys.vfsCount}`, l: 'Vault Files' }
    ];

    for (const m of items) {
      const cell = el('div', 'vdw-sys-cell');
      cell.append(el('div', 'vdw-sys-val', m.v), el('div', 'vdw-sys-lbl', m.l));
      grid.appendChild(cell);
    }

    body.append(head, grid);

    if (size === 'lg') {
      const barWrap = el('div', 'vdw-sys-meter');
      const pct = Math.min(100, Math.round((this._sys.fps / 60) * 100));
      barWrap.appendChild(el('div', 'vdw-muted-line', `Frame pacing · ${this._sys.fps} Hz`));
      const track = el('div', 'vdw-meter-track');
      const fill = el('div', 'vdw-meter-fill');
      fill.style.width = `${pct}%`;
      track.appendChild(fill);
      barWrap.appendChild(track);
      body.appendChild(barWrap);
    }
  }
}

export function attachScheduleRenderers(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(TargetClass.prototype, key, Object.getOwnPropertyDescriptor(_Mixin.prototype, key));
  }
}
