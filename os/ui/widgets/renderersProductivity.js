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

class _Mixin {
  _renderPomodoro(id, body, size, isPreview) {
    const data = this.getWidgetData();
    const cfg = data.pomodoro || { focusMin: 25, breakMin: 5, completedCount: 0 };
    const isConfig = !isPreview && this._editingConfigIds.has(id);

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    head.appendChild(el('span', 'vdw-kicker', this._pomo.mode === 'focus' ? 'Focus Timer' : 'Break Timer'));

    if (!isPreview) {
      const cfgBtn = el('button', 'vdw-mini-icon-btn');
      cfgBtn.type = 'button';
      cfgBtn.title = 'Configure intervals';
      cfgBtn.appendChild(createUiIconEl(isConfig ? 'check' : 'sliders', { size: 12 }));
      cfgBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        if (isConfig) this._editingConfigIds.delete(id);
        else this._editingConfigIds.add(id);
        this._renderPomodoro(id, body, size, false);
      });
      head.appendChild(cfgBtn);
    } else {
      head.appendChild(createUiIconEl('target', { size: 13 }));
    }

    if (isConfig) {
      const form = el('form', 'vdw-inline-form');
      const fInput = document.createElement('input');
      fInput.type = 'number';
      fInput.min = '1';
      fInput.max = '90';
      fInput.value = String(cfg.focusMin || 25);
      fInput.className = 'vdw-input';
      const bInput = document.createElement('input');
      bInput.type = 'number';
      bInput.min = '1';
      bInput.max = '30';
      bInput.value = String(cfg.breakMin || 5);
      bInput.className = 'vdw-input';

      const row = el('div', 'vdw-form-grid');
      const g1 = el('label', 'vdw-field');
      g1.append(el('span', '', 'Focus (min)'), fInput);
      const g2 = el('label', 'vdw-field');
      g2.append(el('span', '', 'Break (min)'), bInput);
      row.append(g1, g2);

      const saveBtn = el('button', 'vdw-action-btn vdw-action-btn--primary', 'Save Intervals');
      saveBtn.type = 'submit';
      form.append(row, saveBtn);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const nextF = Math.max(1, Math.min(90, parseInt(fInput.value, 10) || 25));
        const nextB = Math.max(1, Math.min(30, parseInt(bInput.value, 10) || 5));
        this.updateWidgetData((d) => {
          d.pomodoro = { ...(d.pomodoro || {}), focusMin: nextF, breakMin: nextB };
        });
        this._pomo.running = false;
        const mins = this._pomo.mode === 'focus' ? nextF : nextB;
        this._pomo.totalSec = mins * 60;
        this._pomo.remainingSec = mins * 60;
        this._editingConfigIds.delete(id);
        soundEngine.playClick();
        this._emit(['pomodoro']);
      });
      body.append(head, form);
      return;
    }

    const mins = Math.floor(this._pomo.remainingSec / 60);
    const secs = this._pomo.remainingSec % 60;
    const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const progress = this._pomo.totalSec > 0 ? 1 - (this._pomo.remainingSec / this._pomo.totalSec) : 0;
    const radius = size === 'lg' ? 54 : 32;
    const circ = 2 * Math.PI * radius;
    const dashOffset = circ * (1 - Math.max(0, Math.min(1, progress)));

    const center = el('div', `vdw-pomo-center${size === 'md' ? ' vdw-pomo-center--row' : ''}`);
    const ringWrap = el('div', 'vdw-pomo-ring');
    const svgSize = (radius + 6) * 2;
    ringWrap.innerHTML = `<svg width="${svgSize}" height="${svgSize}" viewBox="0 0 ${svgSize} ${svgSize}" aria-hidden="true">
      <circle cx="${svgSize / 2}" cy="${svgSize / 2}" r="${radius}" fill="none" stroke="var(--vault-border-default)" stroke-width="4"/>
      <circle cx="${svgSize / 2}" cy="${svgSize / 2}" r="${radius}" fill="none" stroke="var(--vault-accent-primary)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}" transform="rotate(-90 ${svgSize / 2} ${svgSize / 2})"/>
    </svg>`;
    ringWrap.appendChild(el('span', 'vdw-pomo-time', formatted));

    const side = el('div', 'vdw-pomo-controls');
    const modeRow = el('div', 'vdw-pomo-modes');
    for (const m of ['focus', 'break']) {
      const mb = el('button', `vdw-seg-mini${this._pomo.mode === m ? ' is-active' : ''}`, m === 'focus' ? 'Focus' : 'Break');
      mb.type = 'button';
      if (!isPreview) {
        mb.addEventListener('click', (e) => {
          e.stopPropagation();
          soundEngine.playClick();
          this._pomo.mode = m;
          this._pomo.running = false;
          const dur = m === 'focus' ? (cfg.focusMin || 25) : (cfg.breakMin || 5);
          this._pomo.totalSec = dur * 60;
          this._pomo.remainingSec = dur * 60;
          this._emit(['pomodoro']);
        });
      }
      modeRow.appendChild(mb);
    }

    const actRow = el('div', 'vdw-pomo-btns');
    const toggleBtn = el('button', 'vdw-action-btn vdw-action-btn--primary', this._pomo.running ? 'Pause' : 'Start');
    toggleBtn.type = 'button';
    if (!isPreview) {
      toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        this._pomo.running = !this._pomo.running;
        this._emit(['pomodoro']);
      });
    }

    const resetBtn = el('button', 'vdw-action-btn', 'Reset');
    resetBtn.type = 'button';
    if (!isPreview) {
      resetBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        this._pomo.running = false;
        const dur = this._pomo.mode === 'focus' ? (cfg.focusMin || 25) : (cfg.breakMin || 5);
        this._pomo.totalSec = dur * 60;
        this._pomo.remainingSec = dur * 60;
        this._emit(['pomodoro']);
      });
    }

    actRow.append(toggleBtn, resetBtn);
    side.append(modeRow, actRow);

    if (size !== 'sm') {
      side.appendChild(el('div', 'vdw-muted-line', `${Number(cfg.completedCount) || 0} sessions completed`));
    }

    center.append(ringWrap, side);
    body.append(head, center);
  }

  // ── 6. Daily To-Do Checklist ────────────────────────────────────────────

  _renderTodo(body, size, isPreview) {
    const data = this.getWidgetData();
    const todos = Array.isArray(data.todos) ? data.todos : [];
    const doneCount = todos.filter((t) => t.done).length;

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    head.appendChild(el('span', 'vdw-kicker', `To-Do · ${doneCount}/${todos.length}`));

    if (doneCount > 0 && !isPreview) {
      const clearBtn = el('button', 'vdw-link-btn', 'Clear done');
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        this.updateWidgetData((d) => {
          d.todos = (Array.isArray(d.todos) ? d.todos : []).filter((t) => !t.done);
        });
      });
      head.appendChild(clearBtn);
    } else {
      head.appendChild(createUiIconEl('check-circle', { size: 13 }));
    }

    const addForm = el('form', 'vdw-todo-add');
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 80;
    input.placeholder = 'Add task...';
    input.className = 'vdw-input';
    if (isPreview) input.disabled = true;

    const addBtn = el('button', 'vdw-mini-icon-btn vdw-mini-icon-btn--accent');
    addBtn.type = 'submit';
    addBtn.setAttribute('aria-label', 'Add task');
    addBtn.appendChild(createUiIconEl('plus', { size: 13 }));
    addForm.append(input, addBtn);

    if (!isPreview) {
      addForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        soundEngine.playClick();
        this.updateWidgetData((d) => {
          const list = Array.isArray(d.todos) ? d.todos : [];
          list.unshift({ id: `t-${Date.now().toString(36)}`, text, done: false });
          d.todos = list.slice(0, 30);
        });
      });
    } else {
      addForm.addEventListener('submit', (e) => e.preventDefault());
    }

    const list = el('div', 'vdw-todo-list');
    const maxVisible = size === 'lg' ? 10 : 4;
    if (todos.length === 0) {
      list.appendChild(el('div', 'vdw-empty', 'All caught up. Add a task above.'));
    } else {
      for (const item of todos.slice(0, maxVisible)) {
        const row = el('div', `vdw-todo-row${item.done ? ' is-done' : ''}`);
        const checkBtn = el('button', 'vdw-todo-check');
        checkBtn.type = 'button';
        checkBtn.setAttribute('aria-label', item.done ? 'Mark incomplete' : 'Mark complete');
        if (item.done) checkBtn.appendChild(createUiIconEl('check', { size: 11 }));
        if (!isPreview) {
          checkBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            soundEngine.playClick();
            this.updateWidgetData((d) => {
              const target = (d.todos || []).find((t) => t.id === item.id);
              if (target) target.done = !target.done;
            });
          });
        }

        const textEl = el('span', 'vdw-todo-text', item.text);
        const delBtn = el('button', 'vdw-todo-del');
        delBtn.type = 'button';
        delBtn.setAttribute('aria-label', 'Delete task');
        delBtn.appendChild(createUiIconEl('close', { size: 11 }));
        if (!isPreview) {
          delBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            soundEngine.playClick();
            this.updateWidgetData((d) => {
              d.todos = (d.todos || []).filter((t) => t.id !== item.id);
            });
          });
        }

        row.append(checkBtn, textEl, delBtn);
        list.appendChild(row);
      }
    }

    body.append(head, addForm, list);
  }

  // ── 7. Personal Greeting / Custom Mantra ────────────────────────────────

  _renderMantra(id, body, size, isPreview) {
    const data = this.getWidgetData();
    const cfg = data.mantra || { customGreeting: '', mantra: 'Stay curious. Ship something small today.' };
    const isEditing = !isPreview && this._editingConfigIds.has(id);

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    head.appendChild(el('span', 'vdw-kicker', 'Daily Focus'));

    if (!isPreview) {
      const headActions = el('div', 'vdw-head-actions');
      headActions.style.display = 'flex';
      headActions.style.alignItems = 'center';
      headActions.style.gap = '4px';

      if (!isEditing) {
        const shuffleBtn = el('button', 'vdw-mini-icon-btn');
        shuffleBtn.type = 'button';
        shuffleBtn.title = 'Shuffle VaultOS quote';
        shuffleBtn.appendChild(createUiIconEl('refresh', { size: 11 }));
        shuffleBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          soundEngine.playClick();
          const quoteEl = body.querySelector('.vdw-mantra-quote');
          if (!quoteEl) return;
          quoteEl.style.opacity = '0';
          setTimeout(() => {
            const next = getLoadingQuip('desktop', quoteEl.textContent || '');
            quoteEl.textContent = next;
            quoteEl.style.opacity = '1';
          }, 125);
        });
        headActions.appendChild(shuffleBtn);
      }

      const editBtn = el('button', 'vdw-mini-icon-btn');
      editBtn.type = 'button';
      editBtn.title = isEditing ? 'Cancel edit' : 'Edit mantra';
      editBtn.appendChild(createUiIconEl(isEditing ? 'close' : 'edit', { size: 12 }));
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        if (isEditing) this._editingConfigIds.delete(id);
        else this._editingConfigIds.add(id);
        this._renderMantra(id, body, size, false);
      });
      headActions.appendChild(editBtn);
      head.appendChild(headActions);
    } else {
      head.appendChild(createUiIconEl('sparkles', { size: 13 }));
    }

    if (isEditing) {
      const form = el('form', 'vdw-inline-form');
      const gInput = document.createElement('input');
      gInput.type = 'text';
      gInput.maxLength = 48;
      gInput.placeholder = 'Custom greeting (optional)';
      gInput.value = cfg.customGreeting || '';
      gInput.className = 'vdw-input';

      const mInput = document.createElement('input');
      mInput.type = 'text';
      mInput.maxLength = 140;
      mInput.placeholder = 'Your focus mantra or quote';
      mInput.value = cfg.mantra || '';
      mInput.className = 'vdw-input';

      const saveBtn = el('button', 'vdw-action-btn vdw-action-btn--primary', 'Save');
      saveBtn.type = 'submit';
      form.append(gInput, mInput, saveBtn);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        soundEngine.playClick();
        this.updateWidgetData((d) => {
          d.mantra = {
            customGreeting: gInput.value.trim(),
            mantra: mInput.value.trim() || 'Stay curious. Ship something small today.'
          };
        });
        this._editingConfigIds.delete(id);
      });
      body.append(head, form);
      return;
    }

    const hour = new Date().getHours();
    const name = _getActiveDisplayName();
    const autoGreet = name ? `${_getGreetingForHour(hour)}, ${name}` : _getGreetingForHour(hour);
    const greetText = cfg.customGreeting?.trim() || autoGreet;
    const isDefaultMantra = !cfg.mantra || cfg.mantra === 'Stay curious. Ship something small today.';
    const initialQuote = isDefaultMantra ? getLoadingQuip('desktop') : cfg.mantra;

    const quoteEl = el('div', `vdw-mantra-quote${size === 'lg' ? ' vdw-mantra-quote--lg' : ''}`, initialQuote);
    if (!isPreview) {
      quoteEl.style.cursor = 'pointer';
      quoteEl.style.transition = 'opacity 135ms ease';
      quoteEl.title = 'Click for a fresh quote';
      quoteEl.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        quoteEl.style.opacity = '0';
        setTimeout(() => {
          quoteEl.textContent = getLoadingQuip('desktop', quoteEl.textContent || '');
          quoteEl.style.opacity = '1';
        }, 125);
      });
    }

    const wrap = el('div', 'vdw-mantra-wrap');
    wrap.append(el('div', 'vdw-mantra-greet', greetText), quoteEl);
    body.append(head, wrap);
  }

  // ── 8. Custom Event / Exam Countdown ────────────────────────────────────

}

export function attachProductivityRenderers(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(TargetClass.prototype, key, Object.getOwnPropertyDescriptor(_Mixin.prototype, key));
  }
}
