/**
 * ============================================================================
 *  TouchWidgets.js — Interactive Obsidian Widgets for Phone OS & iPadOS
 * ============================================================================
 *
 *  Four live-data widgets rendered strictly via safe DOM APIs (zero raw
 *  HTML interpolation of dynamic strings, zero emojis):
 *    1. Clock & Date (+ active Bell Schedule countdown if configured)
 *    2. Now Playing (Active game/site resume + SoundEngine Focus Audio player)
 *    3. Friends Online (live SocialService presence + 1-click Join)
 *    4. Playtime & Daily Stats (live ActivityTracker metrics)
 * ============================================================================
 */

import appRegistry from '../core/AppRegistry.js';
import settingsManager from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import socialService, { formatDuration, isSafeHttpUrl } from '../services/SocialService.js';
import activityTracker from '../services/ActivityTracker.js';
import { loadActiveSchedule, loadDayOverride, evaluateSchedule } from '../services/BellScheduleService.js';
import { createAvatarEl, createUiIconEl } from './IconRegistry.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

export class TouchWidgetDeck {
  constructor(mountEl) {
    this._mount = mountEl;
    this._clockRefs = null;
    this._nowPlayingEl = null;
    this._friendsEl = null;
    this._statsEl = null;
    this._timer = null;
    this._unsubs = [];

    this._build();
  }

  _build() {
    this._mount.replaceChildren();

    const clockCard = el('section', 'vtw-card vtw-clock');
    clockCard.setAttribute('aria-label', 'Clock and Date');
    const clockTop = el('div', 'vtw-card-head');
    clockTop.append(
      el('span', 'vtw-card-kicker', 'Clock'),
      createUiIconEl('clock', { size: 14 })
    );
    const clockTime = el('div', 'vtw-clock-time', '12:00');
    const clockDate = el('div', 'vtw-clock-date', '');
    const clockBell = el('div', 'vtw-clock-bell', '');
    clockCard.append(clockTop, clockTime, clockDate, clockBell);
    this._clockRefs = { time: clockTime, date: clockDate, bell: clockBell };

    this._nowPlayingEl = el('section', 'vtw-card vtw-nowplaying');
    this._nowPlayingEl.setAttribute('aria-label', 'Now Playing');

    this._friendsEl = el('section', 'vtw-card vtw-friends');
    this._friendsEl.setAttribute('aria-label', 'Friends Online');

    this._statsEl = el('section', 'vtw-card vtw-stats');
    this._statsEl.setAttribute('aria-label', 'Playtime and Daily Stats');

    this._mount.append(clockCard, this._nowPlayingEl, this._friendsEl, this._statsEl);

    this.updateClock();
    this.renderNowPlaying();
    this.renderFriends();
    this.renderStats();

    this._timer = setInterval(() => this.updateClock(), 1000);
    this._unsubs.push(soundEngine.subscribeAmbient(() => this.renderNowPlaying()));
    this._unsubs.push(activityTracker.subscribe(() => {
      this.renderNowPlaying();
      this.renderStats();
    }));
    this._unsubs.push(socialService.subscribe(() => {
      this.renderFriends();
      this.renderStats();
    }));
  }

  updateClock() {
    if (!this._clockRefs) return;
    const now = new Date();
    const use24 = Boolean(settingsManager.get('clock24h'));
    this._clockRefs.time.textContent = now.toLocaleTimeString([], {
      hour: use24 ? '2-digit' : 'numeric',
      minute: '2-digit',
      hour12: !use24
    });
    this._clockRefs.date.textContent = now.toLocaleDateString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });

    try {
      const sched = loadActiveSchedule();
      const override = loadDayOverride();
      const res = evaluateSchedule(sched, override, now);
      if (res && (res.status === 'active' || res.status === 'ending' || res.status === 'passing')) {
        this._clockRefs.bell.textContent = `${res.headline} · ${res.countdown}`;
        this._clockRefs.bell.classList.add('is-live');
      } else {
        this._clockRefs.bell.textContent = sched?.schoolName ? `${sched.schoolName} · Off hours` : 'VaultOS Live';
        this._clockRefs.bell.classList.remove('is-live');
      }
    } catch {
      this._clockRefs.bell.textContent = 'VaultOS Live';
      this._clockRefs.bell.classList.remove('is-live');
    }
  }

  renderNowPlaying() {
    if (!this._nowPlayingEl) return;
    const ambient = soundEngine.getAmbientState();
    const act = activityTracker.getCurrentActivity();
    this._nowPlayingEl.replaceChildren();

    const head = el('div', 'vtw-card-head');
    const kicker = el('span', 'vtw-card-kicker', ambient.playing ? 'Focus Audio' : (act ? 'Active Session' : 'Now Playing'));
    const eq = el('span', `vtw-eq${ambient.playing ? ' is-playing' : ''}`);
    eq.append(el('i'), el('i'), el('i'));
    head.append(kicker, eq);

    const title = el('div', 'vtw-np-title', ambient.track.title);
    const subText = act
      ? `${act.type === 'game' ? 'Playing' : 'Browsing'} ${act.title}`
      : ambient.track.subtitle;
    const sub = el('div', 'vtw-np-sub', subText);

    const controls = el('div', 'vtw-np-controls');
    const prevBtn = el('button', 'vtw-np-btn');
    prevBtn.type = 'button';
    prevBtn.setAttribute('aria-label', 'Previous soundscape');
    prevBtn.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/></svg>';
    prevBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      soundEngine.prevAmbientTrack();
    });

    const playBtn = el('button', 'vtw-np-btn vtw-np-btn--primary');
    playBtn.type = 'button';
    playBtn.setAttribute('aria-label', ambient.playing ? 'Pause Focus Audio' : 'Play Focus Audio');
    playBtn.innerHTML = ambient.playing
      ? '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>'
      : '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><polygon points="7 5 19 12 7 19 7 5"/></svg>';
    playBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      soundEngine.toggleAmbient();
    });

    const nextBtn = el('button', 'vtw-np-btn');
    nextBtn.type = 'button';
    nextBtn.setAttribute('aria-label', 'Next soundscape');
    nextBtn.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>';
    nextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      soundEngine.nextAmbientTrack();
    });

    controls.append(prevBtn, playBtn, nextBtn);

    if (act && isSafeHttpUrl(act.url)) {
      const resumeBtn = el('button', 'vtw-np-resume', 'Resume');
      resumeBtn.type = 'button';
      resumeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        appRegistry.launch('browser', { url: act.url, title: act.title, source: act.type });
      });
      controls.appendChild(resumeBtn);
    }

    this._nowPlayingEl.append(head, title, sub, controls);
  }

  renderFriends() {
    if (!this._friendsEl) return;
    const snap = socialService.getSnapshot();
    this._friendsEl.replaceChildren();

    const head = el('div', 'vtw-card-head');
    const countLabel = snap.isLoggedIn ? `${snap.onlineFriendsCount} Online` : 'Friends';
    head.append(el('span', 'vtw-card-kicker', countLabel), createUiIconEl('users', { size: 14 }));

    const body = el('div', 'vtw-friends-list');

    if (!snap.isLoggedIn) {
      const note = el('div', 'vtw-empty-note', 'Sign in to see live friend activity and join in one tap.');
      const openBtn = el('button', 'vtw-inline-cta', 'Open Profile');
      openBtn.type = 'button';
      openBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        appRegistry.launch('profile', { tab: 'friends' });
      });
      body.append(note, openBtn);
    } else if (snap.onlineFriends.length === 0) {
      const note = el('div', 'vtw-empty-note', snap.friendsList.length === 0
        ? 'Add friends by @username to see who is playing.'
        : 'All quiet right now. No friends online.');
      const openBtn = el('button', 'vtw-inline-cta', 'Friends Roster');
      openBtn.type = 'button';
      openBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        appRegistry.launch('profile', { tab: 'friends' });
      });
      body.append(note, openBtn);
    } else {
      for (const f of snap.onlineFriends.slice(0, 2)) {
        const row = el('div', 'vtw-friend-row');
        const left = el('div', 'vtw-friend-left');
        const avWrap = el('div', 'vtw-friend-av');
        avWrap.appendChild(createAvatarEl(f.profile?.avatar || 'av_cipher', {
          size: 26,
          frame: f.profile?.avatarFrame || 'none',
          status: f.presence?.state === 'playing' ? 'playing' : 'online'
        }));
        const info = el('div', 'vtw-friend-info');
        info.append(
          el('div', 'vtw-friend-name', `@${f.profile?.username || 'friend'}`),
          el('div', 'vtw-friend-act', f.presence?.title || 'Online')
        );
        left.append(avWrap, info);
        left.addEventListener('click', (e) => {
          e.stopPropagation();
          soundEngine.playClick();
          appRegistry.launch('profile', { tab: 'profile', inspectUid: f.uid });
        });
        row.appendChild(left);

        if (f.presence?.url && isSafeHttpUrl(f.presence.url)) {
          const joinBtn = el('button', 'vtw-join-btn', 'Join');
          joinBtn.type = 'button';
          joinBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            soundEngine.playClick();
            socialService.joinActivityUrl(f.presence.url, f.presence.title, f.presence.type === 'game' ? 'game' : 'site');
          });
          row.appendChild(joinBtn);
        }
        body.appendChild(row);
      }
    }

    this._friendsEl.onclick = () => {
      soundEngine.playClick();
      appRegistry.launch('profile', { tab: 'friends' });
    };
    this._friendsEl.append(head, body);
  }

  renderStats() {
    if (!this._statsEl) return;
    const socialSnap = socialService.getSnapshot();
    const localStats = activityTracker.getLocalStats();
    const stats = socialSnap.myProfile?.stats || localStats || {};

    const weeklySec = Number(stats.weeklySeconds) || 0;
    const totalSec = Number(stats.totalSeconds) || 0;
    const streak = Number(stats.currentStreak) || 0;

    const gamesArr = Object.values(stats.games || {}).sort((a, b) => (b.seconds || 0) - (a.seconds || 0));
    const sitesArr = Object.values(stats.sites || {}).sort((a, b) => (b.seconds || 0) - (a.seconds || 0));
    const topItem = gamesArr[0] || sitesArr[0] || null;

    this._statsEl.replaceChildren();

    const head = el('div', 'vtw-card-head');
    head.append(el('span', 'vtw-card-kicker', 'Playtime'), createUiIconEl('activity', { size: 14 }));

    const metrics = el('div', 'vtw-stats-grid');
    const m1 = el('div', 'vtw-stat-cell');
    m1.append(
      el('div', 'vtw-stat-val', formatDuration(weeklySec || totalSec)),
      el('div', 'vtw-stat-lbl', weeklySec > 0 ? 'This Week' : 'Total Time')
    );
    const m2 = el('div', 'vtw-stat-cell');
    m2.append(
      el('div', 'vtw-stat-val', `${streak}d`),
      el('div', 'vtw-stat-lbl', 'Streak')
    );
    metrics.append(m1, m2);

    const foot = el(
      'div',
      'vtw-stats-foot',
      topItem ? `Top: ${topItem.title}` : 'Launch Games or Browser to log playtime'
    );

    this._statsEl.onclick = () => {
      soundEngine.playClick();
      appRegistry.launch('profile', { tab: 'profile' });
    };
    this._statsEl.append(head, metrics, foot);
  }

  destroy() {
    if (this._timer) clearInterval(this._timer);
    while (this._unsubs.length) {
      try { this._unsubs.pop()(); } catch {}
    }
  }
}
