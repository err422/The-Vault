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

}

export function attachPrimaryRenderers(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(TargetClass.prototype, key, Object.getOwnPropertyDescriptor(_Mixin.prototype, key));
  }
}
