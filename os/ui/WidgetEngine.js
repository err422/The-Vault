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

import Store from '../core/Store.js';
import settingsManager, { DEFAULT_WIDGET_DATA } from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import musicEngine from '../core/MusicEngine.js';
import appRegistry from '../core/AppRegistry.js';
import windowManager from '../core/WindowManager.js';
import virtualFS from '../core/VirtualFS.js';
import socialService, { formatDuration, isSafeHttpUrl } from '../services/SocialService.js';
import activityTracker from '../services/ActivityTracker.js';
import { loadActiveSchedule, loadDayOverride, evaluateSchedule } from '../services/BellScheduleService.js';
import { createAvatarEl, createUiIconEl } from './IconRegistry.js';
import { getLoadingQuip } from './LoadingQuips.js';

export const WIDGET_SIZE_DIMS = {
  sm: { w: 184, h: 184, label: 'S', name: 'Small' },
  md: { w: 376, h: 184, label: 'M', name: 'Medium' },
  lg: { w: 376, h: 376, label: 'L', name: 'Large' }
};

export const WIDGET_CATALOG = [
  {
    type: 'clock',
    category: 'Live & Social',
    name: 'Clock & Bell',
    desc: 'Live time, date, and school bell schedule countdown.',
    icon: 'clock',
    defaultSize: 'sm'
  },
  {
    type: 'now-playing',
    category: 'Live & Social',
    name: 'Vault Music · Now Playing',
    desc: 'Live playback controls for YouTube, SoundCloud, Radio, Local tracks, and Focus Beats.',
    icon: 'music',
    defaultSize: 'md'
  },
  {
    type: 'friends',
    category: 'Live & Social',
    name: 'Friends Online',
    desc: 'See friends currently online or active and jump in with one click.',
    icon: 'users',
    defaultSize: 'md'
  },
  {
    type: 'stats',
    category: 'Live & Social',
    name: 'Activity & Daily Stats',
    desc: 'Weekly active time, daily streak, and most-used app or site.',
    icon: 'activity',
    defaultSize: 'sm'
  },
  {
    type: 'system',
    category: 'Live & Social',
    name: 'System Monitor',
    desc: 'Live frame rate, open windows, runtime memory, and storage count.',
    icon: 'monitor',
    defaultSize: 'sm'
  },
  {
    type: 'pomodoro',
    category: 'Study & Productivity',
    name: 'Pomodoro Timer',
    desc: 'Focus and break interval timer with session counter and chime.',
    icon: 'target',
    defaultSize: 'sm'
  },
  {
    type: 'todo',
    category: 'Study & Productivity',
    name: 'Daily To-Do List',
    desc: 'Quick checklist with inline add, toggle, and cloud-synced tasks.',
    icon: 'check-circle',
    defaultSize: 'md'
  },
  {
    type: 'countdown',
    category: 'Study & Productivity',
    name: 'Event Countdown',
    desc: 'Live countdown to an upcoming exam, break, or personal milestone.',
    icon: 'flame',
    defaultSize: 'sm'
  },
  {
    type: 'exam-countdown',
    category: 'Study & Productivity',
    name: 'Exam & Assignment Countdown',
    desc: 'Track multiple upcoming exams, quizzes, and due dates with class color tags.',
    icon: 'graduation-cap',
    defaultSize: 'md'
  },
  {
    type: 'mantra',
    category: 'Study & Productivity',
    name: 'Greeting & Mantra',
    desc: 'Time-aware personal greeting paired with your custom focus quote.',
    icon: 'sparkles',
    defaultSize: 'sm'
  },
  {
    type: 'calendar',
    category: 'Study & Productivity',
    name: 'Mini Calendar',
    desc: 'Clean month grid with today highlight and month navigation.',
    icon: 'calendar',
    defaultSize: 'sm'
  }
];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function _clone(obj) {
  try { return JSON.parse(JSON.stringify(obj)); } catch { return obj; }
}

function _getGreetingForHour(hour) {
  if (hour < 5) return 'Late night focus';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 21) return 'Good evening';
  return 'Good night';
}

function _getActiveDisplayName() {
  const socialSnap = socialService.getSnapshot?.();
  const profileName = socialSnap?.myProfile?.displayName || socialSnap?.myProfile?.username;
  if (profileName) return profileName;
  if (window.AuthCore?.currentUsername) return window.AuthCore.currentUsername;
  return '';
}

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
    this._clockTimer = window.setInterval(() => this._onSecondTick(), 1000);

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
    const changed = ['clock', 'countdown', 'exam-countdown'];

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
      case 'system':
        this._renderSystem(body, size);
        break;
      default:
        body.replaceChildren(el('div', 'vdw-empty', 'Unknown widget'));
    }
  }

  // ── 1. Clock & Bell Schedule ────────────────────────────────────────────

  _renderClock(body, size, surface) {
    const now = new Date();
    const use24 = Boolean(settingsManager.get('clock24h'));
    const showSec = Boolean(settingsManager.get('clockShowSeconds'));
    const timeOpts = {
      hour: use24 ? '2-digit' : 'numeric',
      minute: '2-digit',
      hour12: !use24
    };
    if (showSec) timeOpts.second = '2-digit';

    const timeStr = now.toLocaleTimeString([], timeOpts);
    const dateStr = now.toLocaleDateString([], {
      weekday: size === 'sm' ? 'short' : 'long',
      month: 'short',
      day: 'numeric'
    });

    let bellLine = surface === 'desktop' ? 'VaultOS Desktop' : 'VaultOS Live';
    let bellSub = '';
    let isBellLive = false;
    try {
      const sched = loadActiveSchedule();
      const override = loadDayOverride();
      const res = evaluateSchedule(sched, override, now);
      if (res && (res.status === 'active' || res.status === 'ending' || res.status === 'passing')) {
        bellLine = `${res.headline} · ${res.countdown}`;
        bellSub = res.subtext || (sched?.schoolName || '');
        isBellLive = true;
      } else if (sched?.schoolName) {
        bellLine = `${sched.schoolName} · Off hours`;
      }
    } catch {}

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    head.append(el('span', 'vdw-kicker', 'Clock'), createUiIconEl('clock', { size: 13 }));

    const main = el('div', 'vdw-clock-main');
    main.append(
      el('div', `vdw-clock-time${size !== 'sm' ? ' vdw-clock-time--lg' : ''}`, timeStr),
      el('div', 'vdw-clock-date', dateStr)
    );

    const bell = el('div', `vdw-clock-bell${isBellLive ? ' is-live' : ''}`, bellLine);
    body.append(head, main, bell);

    if (size === 'lg' && bellSub) {
      body.appendChild(el('div', 'vdw-muted-line', bellSub));
    }
  }

  // ── 2. Vault Music · Now Playing ───────────────────────────────────────

  _renderNowPlaying(body, size, isPreview) {
    const ms = musicEngine.getState();
    const tr = ms.currentTrack;
    const act = activityTracker.getCurrentActivity();
    body.replaceChildren();

    const sourceTag = tr?.source === 'youtube'
      ? 'YouTube'
      : tr?.source === 'soundcloud'
        ? 'SoundCloud'
        : tr?.source === 'radio'
          ? (ms.radioStatus === 'backup' ? 'Radio · Backup' : ms.radioStatus === 'offline' ? 'Radio · Offline' : 'Live Radio')
          : tr?.source === 'local'
            ? 'Local Audio'
            : 'Focus Beats';

    const head = el('div', 'vdw-head');
    const kicker = el('span', 'vdw-kicker', ms.needsResume ? 'Tap to Resume' : (ms.isPlaying ? sourceTag : 'Vault Music'));
    const eq = el('span', `vdw-eq${ms.isPlaying ? ' is-playing' : ''}`);
    eq.append(el('i'), el('i'), el('i'));
    head.append(kicker, eq);

    const metaRow = el('div', 'vdw-np-meta');
    metaRow.style.display = 'flex';
    metaRow.style.alignItems = 'center';
    metaRow.style.gap = '10px';
    metaRow.style.cursor = isPreview ? 'default' : 'pointer';
    if (!isPreview) {
      metaRow.title = 'Open Vault Music Studio';
      metaRow.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        appRegistry.launch('music');
      });
    }

    if (size !== 'sm') {
      const thumb = el('div', '');
      thumb.style.cssText = 'width:44px;height:44px;border-radius:8px;overflow:hidden;flex:none;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.1);display:flex;align-items:center;justify-content:center;';
      if (tr?.artwork) {
        const img = document.createElement('img');
        img.src = tr.artwork;
        img.alt = tr.title || 'Artwork';
        img.referrerPolicy = 'no-referrer';
        img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
        img.addEventListener('error', () => thumb.replaceChildren(createUiIconEl('disc', { size: 20 })));
        thumb.appendChild(img);
      } else {
        thumb.appendChild(createUiIconEl('disc', { size: 20 }));
      }
      metaRow.appendChild(thumb);
    }

    const textCol = el('div', '');
    textCol.style.minWidth = '0';
    textCol.style.flex = '1';
    textCol.append(
      el('div', 'vdw-np-title', tr?.title || 'Vault Music'),
      el('div', 'vdw-np-sub', ms.radioStatus === 'offline'
        ? 'Station offline · Retry or skip'
        : (tr?.artist || (act ? `${act.type === 'game' ? 'Playing' : 'Browsing'} ${act.title}` : 'Obsidian Audio Studio')))
    );
    metaRow.appendChild(textCol);

    const controls = el('div', 'vdw-np-controls');
    const prevBtn = el('button', 'vdw-ctrl-btn');
    prevBtn.type = 'button';
    prevBtn.setAttribute('aria-label', 'Previous track');
    prevBtn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/></svg>';
    if (!isPreview) prevBtn.addEventListener('click', (e) => { e.stopPropagation(); musicEngine.prev(); });

    const playBtn = el('button', 'vdw-ctrl-btn vdw-ctrl-btn--primary');
    playBtn.type = 'button';
    playBtn.setAttribute('aria-label', ms.isPlaying ? 'Pause' : 'Play');
    playBtn.innerHTML = ms.isPlaying
      ? '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>'
      : '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><polygon points="7 5 19 12 7 19 7 5"/></svg>';
    if (!isPreview) {
      playBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (ms.needsResume) musicEngine.resume();
        else if (ms.radioStatus === 'offline') musicEngine.retryCurrentTrack();
        else musicEngine.togglePlay();
      });
    }

    const nextBtn = el('button', 'vdw-ctrl-btn');
    nextBtn.type = 'button';
    nextBtn.setAttribute('aria-label', 'Next track');
    nextBtn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>';
    if (!isPreview) nextBtn.addEventListener('click', (e) => { e.stopPropagation(); musicEngine.next(); });

    controls.append(prevBtn, playBtn, nextBtn);

    if (size !== 'sm') {
      const openBtn = el('button', 'vdw-action-btn', ms.needsResume ? 'Resume' : (ms.radioStatus === 'offline' ? 'Retry' : 'Studio'));
      openBtn.type = 'button';
      if (!isPreview) {
        openBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          soundEngine.playClick();
          if (ms.needsResume) musicEngine.resume();
          else if (ms.radioStatus === 'offline') musicEngine.retryCurrentTrack();
          else appRegistry.launch('music');
        });
      }
      controls.appendChild(openBtn);
    }

    body.append(head, metaRow, controls);

    if (size === 'lg') {
      const volRow = el('div', 'vdw-vol-row');
      volRow.appendChild(el('span', 'vdw-muted-line', `Volume · ${ms.muted ? 0 : ms.volume}%${ms.ambientEnabled ? ' · Ambience On' : ''}`));
      const slider = document.createElement('input');
      slider.type = 'range';
      slider.className = 'vdw-range';
      slider.min = '0';
      slider.max = '100';
      slider.value = String(ms.muted ? 0 : ms.volume);
      slider.setAttribute('aria-label', 'Vault Music volume');
      if (isPreview) {
        slider.disabled = true;
      } else {
        slider.addEventListener('input', () => {
          musicEngine.setVolume(Number(slider.value));
        });
      }
      volRow.appendChild(slider);

      const ambBtn = el('button', 'vdw-action-btn', ms.ambientEnabled ? 'Ambient Soundscape: On' : 'Enable Ambient Soundscape');
      ambBtn.type = 'button';
      ambBtn.style.marginTop = '8px';
      if (!isPreview) {
        ambBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          musicEngine.toggleAmbientChannel();
        });
      }
      body.append(volRow, ambBtn);
    }
  }

  // ── 3. Friends Online ───────────────────────────────────────────────────

  _renderFriends(body, size, isPreview) {
    const snap = socialService.getSnapshot();
    body.replaceChildren();

    const head = el('div', 'vdw-head');
    head.append(
      el('span', 'vdw-kicker', snap.isLoggedIn ? `${snap.onlineFriendsCount} Online` : 'Friends'),
      createUiIconEl('users', { size: 13 })
    );

    const list = el('div', 'vdw-list');
    const maxItems = size === 'lg' ? 6 : 2;

    if (!snap.isLoggedIn) {
      list.appendChild(el('div', 'vdw-empty', 'Sign in to see friends playing and join in one click.'));
      const btn = el('button', 'vdw-action-btn', 'Open Profile');
      btn.type = 'button';
      if (!isPreview) {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          soundEngine.playClick();
          appRegistry.launch('profile', { tab: 'friends' });
        });
      }
      list.appendChild(btn);
    } else if (snap.onlineFriends.length === 0) {
      list.appendChild(el(
        'div',
        'vdw-empty',
        snap.friendsList.length === 0 ? 'Add friends by @username to see live activity.' : 'No friends online right now.'
      ));
      const btn = el('button', 'vdw-action-btn', 'Friends Roster');
      btn.type = 'button';
      if (!isPreview) {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          soundEngine.playClick();
          appRegistry.launch('profile', { tab: 'friends' });
        });
      }
      list.appendChild(btn);
    } else {
      for (const f of snap.onlineFriends.slice(0, maxItems)) {
        const row = el('div', 'vdw-friend-row');
        const left = el('div', 'vdw-friend-left');
        left.appendChild(createAvatarEl(f.profile?.avatar || 'av_cipher', {
          size: 26,
          frame: f.profile?.avatarFrame || 'none',
          status: f.presence?.state === 'playing' ? 'playing' : 'online'
        }));
        const info = el('div', 'vdw-friend-info');
        info.append(
          el('div', 'vdw-friend-name', `@${f.profile?.username || 'friend'}`),
          el('div', 'vdw-friend-sub', f.presence?.title || 'Online')
        );
        left.appendChild(info);
        if (!isPreview) {
          left.addEventListener('click', (e) => {
            e.stopPropagation();
            soundEngine.playClick();
            appRegistry.launch('profile', { tab: 'profile', inspectUid: f.uid });
          });
        }
        row.appendChild(left);

        if (f.presence?.url && isSafeHttpUrl(f.presence.url)) {
          const joinBtn = el('button', 'vdw-join-btn', 'Join');
          joinBtn.type = 'button';
          if (!isPreview) {
            joinBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              soundEngine.playClick();
              socialService.joinActivityUrl(f.presence.url, f.presence.title, f.presence.type === 'game' ? 'game' : 'site');
            });
          }
          row.appendChild(joinBtn);
        }
        list.appendChild(row);
      }
    }

    body.append(head, list);
  }

  // ── 4. Playtime & Daily Stats ───────────────────────────────────────────

  _renderStats(body, size) {
    const socialSnap = socialService.getSnapshot();
    const localStats = activityTracker.getLocalStats();
    const stats = socialSnap.myProfile?.stats || localStats || {};

    const weeklySec = Number(stats.weeklySeconds) || 0;
    const totalSec = Number(stats.totalSeconds) || 0;
    const streak = Number(stats.currentStreak) || 0;

    const gamesArr = Object.values(stats.games || {}).sort((a, b) => (b.seconds || 0) - (a.seconds || 0));
    const sitesArr = Object.values(stats.sites || {}).sort((a, b) => (b.seconds || 0) - (a.seconds || 0));
    const topItems = [...gamesArr, ...sitesArr].sort((a, b) => (b.seconds || 0) - (a.seconds || 0));

    body.replaceChildren();
    const head = el('div', 'vdw-head');
    head.append(el('span', 'vdw-kicker', 'Activity'), createUiIconEl('activity', { size: 13 }));

    const grid = el('div', 'vdw-kpi-grid');
    const c1 = el('div', 'vdw-kpi');
    c1.append(
      el('div', 'vdw-kpi__val', formatDuration(weeklySec || totalSec)),
      el('div', 'vdw-kpi__lbl', weeklySec > 0 ? 'This Week' : 'Total Time')
    );
    const c2 = el('div', 'vdw-kpi');
    c2.append(
      el('div', 'vdw-kpi__val', `${streak}d`),
      el('div', 'vdw-kpi__lbl', 'Streak')
    );
    grid.append(c1, c2);

    if (size !== 'sm') {
      const c3 = el('div', 'vdw-kpi');
      c3.append(
        el('div', 'vdw-kpi__val', formatDuration(totalSec)),
        el('div', 'vdw-kpi__lbl', 'All-Time')
      );
      grid.appendChild(c3);
    }

    body.append(head, grid);

    if (size === 'lg' && topItems.length > 0) {
      const topList = el('div', 'vdw-sublist');
      for (const item of topItems.slice(0, 4)) {
        const row = el('div', 'vdw-sublist__row');
        row.append(
          el('span', 'vdw-sublist__name', item.title || 'Session'),
          el('span', 'vdw-sublist__val', formatDuration(item.seconds || 0))
        );
        topList.appendChild(row);
      }
      body.appendChild(topList);
    } else {
      body.appendChild(el(
        'div',
        'vdw-muted-line',
        topItems[0] ? `Top: ${topItems[0].title}` : 'Open apps or Browser to log activity'
      ));
    }
  }

  // ── 5. Pomodoro & Focus Timer ───────────────────────────────────────────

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
    if (document.getElementById('vdw-exam-widget-styles')) return;
    const s = document.createElement('style');
    s.id = 'vdw-exam-widget-styles';
    s.textContent = `
      .vdw-exam-list { display:flex; flex-direction:column; gap:6px; overflow-y:auto; flex:1; min-height:0; padding-right:2px; }
      .vdw-exam-row { display:flex; align-items:center; gap:8px; padding:6px 8px; border-radius:9px; background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.08); }
      .vdw-exam-bar { width:3px; align-self:stretch; border-radius:3px; flex-shrink:0; }
      .vdw-exam-info { flex:1; min-width:0; display:flex; flex-direction:column; gap:1px; }
      .vdw-exam-title { font-size:12px; font-weight:600; color:var(--vault-text-primary, #f8fafc); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .vdw-exam-course { font-size:10px; color:var(--vault-text-muted, #94a3b8); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .vdw-exam-time { font-size:11px; font-weight:700; font-variant-numeric:tabular-nums; padding:2px 6px; border-radius:6px; background:rgba(139,92,246,0.18); color:#ddd6fe; flex-shrink:0; }
      .vdw-exam-time.is-urgent { background:rgba(245,158,11,0.22); color:#fde68a; }
      .vdw-exam-time.is-due { background:rgba(239,68,68,0.22); color:#fecaca; }
      .vdw-exam-del { width:20px; height:20px; border:none; border-radius:6px; background:transparent; color:var(--vault-text-muted, #94a3b8); cursor:pointer; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; }
      .vdw-exam-del:hover { background:rgba(239,68,68,0.18); color:#fca5a5; }
      .vdw-exam-colors { display:flex; gap:6px; align-items:center; }
      .vdw-exam-swatch { width:16px; height:16px; border-radius:50%; border:2px solid transparent; cursor:pointer; padding:0; }
      .vdw-exam-swatch.active { border-color:#ffffff; transform:scale(1.1); }
    `;
    document.head.appendChild(s);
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
      const colorRow = el('div', 'vdw-exam-colors');
      for (const hex of palette) {
        const sw = el('button', `vdw-exam-swatch${hex === pickedColor ? ' active' : ''}`);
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
    const list = el('div', 'vdw-exam-list');

    for (const item of sorted.slice(0, maxItems)) {
      const dueMs = Date.parse(item.dueIso);
      const diffMs = Number.isFinite(dueMs) ? dueMs - now : 0;
      let badgeText = 'Due';
      let badgeCls = 'vdw-exam-time';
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

      const row = el('div', 'vdw-exam-row');
      const bar = el('span', 'vdw-exam-bar');
      bar.style.background = item.color || '#8b5cf6';

      const info = el('div', 'vdw-exam-info');
      const dateStr = Number.isFinite(dueMs)
        ? new Date(dueMs).toLocaleDateString([], { month: 'short', day: 'numeric' })
        : '';
      info.append(
        el('div', 'vdw-exam-title', item.title),
        el('div', 'vdw-exam-course', `${item.course || 'Study'}${dateStr ? ` · ${dateStr}` : ''}`)
      );

      row.append(bar, info, el('span', badgeCls, badgeText));

      if (!isPreview) {
        const del = el('button', 'vdw-exam-del');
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

const widgetEngine = new WidgetEngine();
export default widgetEngine;
