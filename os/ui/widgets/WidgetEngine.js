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
import ticker from '../../core/Ticker.js';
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
import { attachPrimaryRenderers } from './renderersPrimary.js';
import { attachProductivityRenderers } from './renderersProductivity.js';
import { attachScheduleRenderers } from './renderersSchedule.js';

export { WIDGET_SIZE_DIMS, WIDGET_CATALOG };

class WidgetEngine {
  constructor() {
    this._initialized = false;
    this._listeners = new Set(); // fn(typesArray)
    this._editingConfigIds = new Set();
    this._calendarOffsets = new Map();
    this._fpsDemand = new Set(); // source keys demanding FPS loop

    // Shared runtime Pomodoro state (persists seamlessly when switching Desktop <-> Phone <-> iPad)
    this._pomo = {
      mode: 'focus',
      running: false,
      remainingSec: 25 * 60,
      totalSec: 25 * 60
    };

    // Real system telemetry state
    this._sys = {
      fps: 60,
      vfsCount: 0,
      fpsFrames: 0,
      fpsLastSample: 0,
      fpsRaf: 0
    };

    this._clockTimer = 0;
  }

  ensureStarted() {
    if (this._initialized) return;
    this._initialized = true;

    const data = this.getWidgetData();
    const fMin = Math.max(1, Math.min(90, Number(data.pomodoro?.focusMin) || 25));
    this._pomo.remainingSec = fMin * 60;
    this._pomo.totalSec = fMin * 60;

    this._refreshVfsCount();
    this._clockTimer = ticker.onSecond(() => this._onSecondTick());

    Store.on('settings:changed', ({ key }) => {
      if (key === 'desktopWidgetData' || key === null) {
        this._emit(['todo', 'mantra', 'countdown', 'exam-countdown', 'pomodoro']);
      } else if (key === 'clock24h' || key === 'clockShowSeconds') {
        this._emit(['clock']);
      } else if (key === 'seriousMode') {
        this._emit(['mantra']);
      }
    });

    const onWinChange = () => this._emit(['system']);
    Store.on('window:created', onWinChange);
    Store.on('window:closed', onWinChange);
    Store.on('window:stateChanged', onWinChange);
    Store.on('window:focused', onWinChange);
    Store.on('vfs:change', () => this._refreshVfsCount());

    soundEngine.subscribeAmbient(() => this._emit(['now-playing']));
    musicEngine.subscribe(() => this._emit(['now-playing']));
    activityTracker.subscribe(() => this._emit(['now-playing', 'stats']));
    socialService.subscribe(() => this._emit(['friends', 'stats', 'mantra']));

    window.addEventListener('online', () => this._emit(['system']));
    window.addEventListener('offline', () => this._emit(['system']));
    document.addEventListener('visibilitychange', () => this._syncFpsLoop());
  }

  subscribe(listener) {
    this.ensureStarted();
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  _emit(types) {
    for (const fn of this._listeners) {
      try { fn(types); } catch {}
    }
  }

  clearWidgetState(id) {
    this._editingConfigIds.delete(id);
    this._calendarOffsets.delete(id);
  }

  setSystemMonitorNeeded(sourceKey, needed) {
    this.ensureStarted();
    if (needed) this._fpsDemand.add(sourceKey);
    else this._fpsDemand.delete(sourceKey);
    this._syncFpsLoop();
  }

  getWidgetData() {
    const raw = settingsManager.get('desktopWidgetData');
    if (raw && typeof raw === 'object') return raw;
    return _clone(DEFAULT_WIDGET_DATA);
  }

  updateWidgetData(mutator) {
    const draft = _clone(this.getWidgetData());
    mutator(draft);
    settingsManager.set('desktopWidgetData', draft);
  }

  _onSecondTick() {
    if (document.hidden) return;
    const changed = ['clock', 'countdown', 'exam-countdown', 'christmas-countdown'];

    if (this._pomo.running) {
      this._pomo.remainingSec = Math.max(0, this._pomo.remainingSec - 1);
      if (this._pomo.remainingSec === 0) {
        this._pomo.running = false;
        soundEngine.playUnlock();
        const data = this.getWidgetData();
        if (this._pomo.mode === 'focus') {
          this.updateWidgetData((d) => {
            if (!d.pomodoro) d.pomodoro = { focusMin: 25, breakMin: 5, completedCount: 0 };
            d.pomodoro.completedCount = (Number(d.pomodoro.completedCount) || 0) + 1;
          });
          this._pomo.mode = 'break';
          const bMin = Math.max(1, Math.min(30, Number(data.pomodoro?.breakMin) || 5));
          this._pomo.totalSec = bMin * 60;
          this._pomo.remainingSec = bMin * 60;
        } else {
          this._pomo.mode = 'focus';
          const fMin = Math.max(1, Math.min(90, Number(data.pomodoro?.focusMin) || 25));
          this._pomo.totalSec = fMin * 60;
          this._pomo.remainingSec = fMin * 60;
        }
      }
      changed.push('pomodoro');
    }

    this._emit(changed);
  }

  _syncFpsLoop() {
    const needsFps = !document.hidden && this._fpsDemand.size > 0;
    if (!needsFps) {
      if (this._sys.fpsRaf) {
        cancelAnimationFrame(this._sys.fpsRaf);
        this._sys.fpsRaf = 0;
      }
      return;
    }
    if (this._sys.fpsRaf) return;
    this._sys.fpsFrames = 0;
    this._sys.fpsLastSample = performance.now();
    const step = (now) => {
      if (document.hidden || this._fpsDemand.size === 0) {
        this._sys.fpsRaf = 0;
        return;
      }
      this._sys.fpsFrames += 1;
      const elapsed = now - this._sys.fpsLastSample;
      if (elapsed >= 1000) {
        this._sys.fps = Math.max(1, Math.min(240, Math.round((this._sys.fpsFrames * 1000) / elapsed)));
        this._sys.fpsFrames = 0;
        this._sys.fpsLastSample = now;
        this._emit(['system']);
      }
      this._sys.fpsRaf = requestAnimationFrame(step);
    };
    this._sys.fpsRaf = requestAnimationFrame(step);
  }

  async _refreshVfsCount() {
    try {
      const desktopFiles = await virtualFS.list('/Desktop').catch(() => []);
      const docsFiles = await virtualFS.list('/Documents').catch(() => []);
      const notesFiles = await virtualFS.list('/Notes').catch(() => []);
      this._sys.vfsCount =
        (Array.isArray(desktopFiles) ? desktopFiles.length : 0) +
        (Array.isArray(docsFiles) ? docsFiles.length : 0) +
        (Array.isArray(notesFiles) ? notesFiles.length : 0);
      this._emit(['system']);
    } catch {}
  }

  /**
   * Render any of the 10 widgets into `body`.
   * @param {string} id
   * @param {string} type
   * @param {'sm'|'md'|'lg'} size
   * @param {HTMLElement} body
   * @param {{ preview?: boolean, surface?: 'desktop'|'phone'|'tablet' }} [options]
   */
  renderWidget(id, type, size, body, options = {}) {
    this.ensureStarted();
    const isPreview = Boolean(options.preview);
    const surface = options.surface || 'desktop';

    switch (type) {
      case 'clock':
        this._renderClock(body, size, surface);
        break;
      case 'now-playing':
        this._renderNowPlaying(body, size, isPreview);
        break;
      case 'friends':
        this._renderFriends(body, size, isPreview);
        break;
      case 'stats':
        this._renderStats(body, size);
        break;
      case 'pomodoro':
        this._renderPomodoro(id, body, size, isPreview);
        break;
      case 'todo':
        this._renderTodo(body, size, isPreview);
        break;
      case 'mantra':
        this._renderMantra(id, body, size, isPreview);
        break;
      case 'countdown':
        this._renderCountdown(id, body, size, isPreview);
        break;
      case 'exam-countdown':
        this._renderExamCountdown(id, body, size, isPreview);
        break;
      case 'calendar':
        this._renderCalendar(id, body, size, isPreview);
        break;
      case 'christmas-countdown':
        this._renderChristmasCountdown(body, size, isPreview);
        break;
      case 'system':
        this._renderSystem(body, size);
        break;
      default:
        body.replaceChildren(el('div', 'vdw-empty', 'Unknown widget'));
    }
  }

  // ── 1. Clock & Bell Schedule ────────────────────────────────────────────

}

attachPrimaryRenderers(WidgetEngine);
attachProductivityRenderers(WidgetEngine);
attachScheduleRenderers(WidgetEngine);


const widgetEngine = new WidgetEngine();
export default widgetEngine;

