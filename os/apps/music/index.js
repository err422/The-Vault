/**
 * music/index.js - Vault Music studio UI (SoundCloud, Live Radio, local uploads, Focus Beats,
 * 5-band EQ, real-FFT visualizer, and ambient mixer).
 * Audio playback actually lives in `MusicEngine.js` so music keeps playing when you close this window.
 */
import store from '../../core/Store.js';
import appRegistry from '../../core/AppRegistry.js';
import settingsManager from '../../core/SettingsManager.js';
import soundEngine from '../../core/SoundEngine.js';
import notificationManager from '../../core/NotificationManager.js';
import musicEngine, { STARTER_COLLECTIONS } from '../../core/MusicEngine.js';
import { getUiIconSvg } from '../../ui/IconRegistry.js';
import { escapeHtml, formatTime, sourceLabel, renderArtworkMarkup, createVisLoop, VM_CLS } from './helpers.js';
import { createPrimaryViews } from './viewsPrimary.js';
import { createSecondaryViews } from './viewsSecondary.js';
import { bindDynamicInputs } from './inputHandlers.js';

const MusicApp = {
  id: 'music',
  name: 'Vault Music',
  icon: 'music',
  category: 'Entertainment',
  description: 'Obsidian audio studio with SoundCloud, Live Radio, Local uploads, Focus Beats, 5-band EQ, real-FFT visualizer & ambient mixer.',
  defaultSize: { width: 980, height: 660 },
  minSize: { width: 340, height: 420 },
  singleton: true,

  mount(container, { instanceId }) {
    musicEngine.init();

    const state = {
      activeTab: 'home',
      activePlaylistId: null,
      activeRadioGenre: 'all',
      visMode: 'bars',
      queueOpen: false,
      zenOpen: false,
      linkFeedback: { text: '', type: '' },
      radioCustomFeedback: { text: '', type: '' },
      uploadFeedback: { text: '', type: '' },
      visRaf: 0,
    };

    const freqData = new Uint8Array(64);
    const waveData = new Uint8Array(128);

    const root = document.createElement('div');
    root.className = VM_CLS.app;
    container.replaceChildren(root);

    // ── Video Dock Rect Sync (Zero-Reparent Persistent YouTube Host) ─────
    const syncVideoDock = () => {
      if (!root.isConnected) {
        musicEngine.setVideoDockRect(null, false);
        return;
      }
      const winEl = root.closest('.vault-window, .vts-window');
      const isHidden =
        !root.offsetParent ||
        (winEl && (winEl.classList.contains('minimized') || winEl.style.display === 'none'));
      if (isHidden) {
        musicEngine.setVideoDockRect(null, false);
        return;
      }
      const slot = root.querySelector('[data-vm-video-slot]');
      if (!slot) {
        musicEngine.setVideoDockRect(null, true);
        return;
      }
      const r = slot.getBoundingClientRect();
      const z = winEl ? Number(window.getComputedStyle(winEl).zIndex) || 200 : 200;
      musicEngine.setVideoDockRect(
        { left: r.left, top: r.top, width: r.width, height: r.height, zIndex: z },
        true
      );
    };

    // ── Real-Time 60fps Canvas Visualizer Loop ───────────────────────────

    const ctx = {
      root,
      state,
      freqData,
      waveData,
      render: () => render(),
      findTrackById: (id, st) => primaryViews.findTrackById(id, st),
      renderPlaylistSelectHtml: (id, pls) => primaryViews.renderPlaylistSelectHtml(id, pls),
    };
    const runVisLoop = createVisLoop(ctx);
    const primaryViews = createPrimaryViews(ctx);
    const {
      findTrackById,
      renderHero,
      renderHomeView,
      renderStreamsView,
      renderRadioView,
      renderBeatsView,
    } = primaryViews;
    const {
      renderLibraryView,
      renderPlaylistDetailView,
      renderStudioView,
    } = createSecondaryViews(ctx);

    // ── Lightweight Live Time Updater (avoids full DOM re-render every 500ms) ──
    const updateTimeNodes = () => {
      const st = musicEngine.getState();
      const curEl = root.querySelector('[data-vm-cur-time]');
      const durEl = root.querySelector('[data-vm-dur-time]');
      const progEl = root.querySelector('[data-vm-progress]');
      const sleepBadge = root.querySelector('[data-vm-sleep-readout]');

      if (curEl) curEl.textContent = st.currentTrack?.isLive ? 'LIVE' : formatTime(st.currentTime);
      if (durEl) durEl.textContent = st.currentTrack?.isLive ? formatTime(st.currentTime) : (st.duration > 0 ? formatTime(st.duration) : '--:--');
      if (progEl && document.activeElement !== progEl) {
        if (st.currentTrack?.isLive || !st.duration) {
          progEl.max = '100';
          progEl.value = st.isPlaying ? '100' : '0';
          progEl.disabled = true;
        } else {
          progEl.disabled = false;
          progEl.max = String(Math.max(1, Math.round(st.duration)));
          progEl.value = String(Math.round(st.currentTime));
        }
      }
      if (sleepBadge && st.sleepRemainingSec > 0) {
        sleepBadge.textContent = formatTime(st.sleepRemainingSec);
      }
    };

    // ── Playlist Picker Helper ───────────────────────────────────────────

    const render = () => {
      const st = musicEngine.getState();
      const tr = st.currentTrack;
      root.style.setProperty('--vm-accent', tr?.accent || '#8b5cf6');

      const mainScroll = root.querySelector('.vm-main');
      const prevScrollTop = mainScroll ? mainScroll.scrollTop : 0;

      let viewHtml = '';
      if (state.activeTab === 'home') viewHtml = renderHomeView(st);
      else if (state.activeTab === 'streams') viewHtml = renderStreamsView(st);
      else if (state.activeTab === 'radio') viewHtml = renderRadioView(st);
      else if (state.activeTab === 'beats') viewHtml = renderBeatsView(st);
      else if (state.activeTab === 'library') viewHtml = renderLibraryView(st);
      else if (state.activeTab === 'studio') viewHtml = renderStudioView(st);
      else if (state.activeTab === 'playlist') viewHtml = renderPlaylistDetailView(st);

      const navItems = [
        { id: 'home', label: 'Home', icon: 'home' },
        { id: 'streams', label: 'SoundCloud', icon: 'link' },
        { id: 'radio', label: 'Live Radio', icon: 'radio' },
        { id: 'beats', label: 'Focus Beats', icon: 'waveform' },
        { id: 'library', label: 'Library', icon: 'list-music' },
        { id: 'studio', label: 'Sound & EQ', icon: 'sliders' }
      ];

      root.innerHTML = `
        <div class="${VM_CLS.body}">
          <aside class="${VM_CLS.sidebar}">
            <div class="${VM_CLS.brand}">
              <div class="${VM_CLS.brandMark}">${getUiIconSvg('music', { size: 15 })}</div>
              <span class="${VM_CLS.brandTitle}">Vault Music</span>
            </div>
            <nav class="${VM_CLS.nav}">
              ${navItems.map((n) => `
                <button type="button" class="${VM_CLS.navBtn} ${state.activeTab === n.id ? 'is-active' : ''}" data-vm-nav="${n.id}">
                  ${getUiIconSvg(n.icon, { size: 15 })}
                  <span>${n.label}</span>
                </button>
              `).join('')}
            </nav>

            ${(st.playlists || []).length ? `
              <div>
                <div class="${VM_CLS.sideSecLabel}">Playlists</div>
                <div class="${VM_CLS.sidePlaylists}">
                  ${st.playlists.map((pl) => `
                    <button type="button" class="${VM_CLS.sidePlBtn} ${state.activeTab === 'playlist' && state.activePlaylistId === pl.id ? 'is-active' : ''}" data-vm-open-pl="${escapeHtml(pl.id)}">
                      <span class="${VM_CLS.sidePlName}">${escapeHtml(pl.name)}</span>
                      <span class="${VM_CLS.sidePlCount}">${(pl.items || []).length}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
            ` : ''}
          </aside>

          <main class="${VM_CLS.main}">
            ${viewHtml}
          </main>

          ${state.queueOpen ? `
            <aside class="${VM_CLS.queueDrawer}">
              <div class="${VM_CLS.queueHead}">
                <span>Up Next (${st.queue.length})</span>
                <button type="button" class="${VM_CLS.iconBtn}" data-vm-act="toggle-queue" aria-label="Close queue">${getUiIconSvg('close', { size: 15 })}</button>
              </div>
              <div class="${VM_CLS.queueList}">
                ${st.queue.map((qItem, idx) => `
                  <div class="${VM_CLS.row} ${idx === st.queueIndex ? 'is-active' : ''}" data-vm-play-qidx="${idx}">
                    <div class="${VM_CLS.rowThumb}">${renderArtworkMarkup(qItem)}</div>
                    <div class="${VM_CLS.rowInfo}">
                      <div class="${VM_CLS.rowTitle}">${escapeHtml(qItem.title)}</div>
                      <div class="${VM_CLS.rowSub}">${escapeHtml(sourceLabel(qItem.source))}</div>
                    </div>
                    ${st.queue.length > 1 ? `<button type="button" class="${VM_CLS.iconBtn}" data-vm-rm-qidx="${idx}" title="Remove">${getUiIconSvg('close', { size: 13 })}</button>` : ''}
                  </div>
                `).join('')}
              </div>
            </aside>
          ` : ''}
        </div>

        <footer class="${VM_CLS.transport}">
          <div class="${VM_CLS.trLeft}">
            <div class="${VM_CLS.trThumb}">${renderArtworkMarkup(tr)}</div>
            <div class="${VM_CLS.trMeta}">
              <div class="${VM_CLS.trTitle}">${escapeHtml(tr.title)}</div>
              <div class="${VM_CLS.trSub}">${escapeHtml(tr.artist || sourceLabel(tr.source))}</div>
            </div>
          </div>

          <div class="${VM_CLS.trCenter}">
            <div class="${VM_CLS.trControls}">
              <button type="button" class="${VM_CLS.iconBtn} ${st.shuffle ? 'is-active' : ''}" data-vm-act="shuffle" title="Shuffle">${getUiIconSvg('shuffle', { size: 14 })}</button>
              <button type="button" class="${VM_CLS.iconBtn}" data-vm-act="prev" title="Previous">${getUiIconSvg('skip-back', { size: 15 })}</button>
              <button type="button" class="${VM_CLS.playMain}" data-vm-act="toggle-play" title="${st.isPlaying ? 'Pause' : 'Play'}">
                ${getUiIconSvg(st.isPlaying ? 'pause' : 'play', { size: 15 })}
              </button>
              <button type="button" class="${VM_CLS.iconBtn}" data-vm-act="next" title="Next">${getUiIconSvg('skip-forward', { size: 15 })}</button>
              <button type="button" class="${VM_CLS.iconBtn} ${st.repeat !== 'off' ? 'is-active' : ''}" data-vm-act="repeat" title="Repeat: ${st.repeat}">
                ${getUiIconSvg('repeat', { size: 14 })}
              </button>
            </div>
            <div class="${VM_CLS.progressRow}">
              <span data-vm-cur-time>${tr.isLive ? 'LIVE' : formatTime(st.currentTime)}</span>
              <input class="${VM_CLS.progressInput}" type="range" min="0" max="${tr.isLive || !st.duration ? 100 : Math.max(1, Math.round(st.duration))}" value="${tr.isLive || !st.duration ? (st.isPlaying ? 100 : 0) : Math.round(st.currentTime)}" ${tr.isLive || !st.duration ? 'disabled' : ''} data-vm-progress aria-label="Playback position" />
              <span data-vm-dur-time>${tr.isLive ? formatTime(st.currentTime) : (st.duration > 0 ? formatTime(st.duration) : '--:--')}</span>
            </div>
          </div>

          <div class="${VM_CLS.trRight}">
            <button type="button" class="${VM_CLS.iconBtn} ${state.queueOpen ? 'is-active' : ''}" data-vm-act="toggle-queue" title="Up Next Queue">${getUiIconSvg('list-music', { size: 15 })}</button>
            <button type="button" class="${VM_CLS.iconBtn}" data-vm-act="open-zen" title="Zen Mode">${getUiIconSvg('maximize-2', { size: 14 })}</button>
            <button type="button" class="${VM_CLS.iconBtn}" data-vm-act="mute" title="${st.muted ? 'Unmute' : 'Mute'}">${getUiIconSvg(st.muted || st.volume === 0 ? 'volume-x' : 'volume', { size: 15 })}</button>
            <input class="${VM_CLS.volSlider}" type="range" min="0" max="100" value="${st.muted ? 0 : st.volume}" data-vm-volume aria-label="Music volume" />
          </div>
        </footer>

        ${state.zenOpen ? `
          <div class="${VM_CLS.zen}">
            <button type="button" class="${VM_CLS.btn} vm-btn--sm ${VM_CLS.zenClose}" data-vm-act="close-zen">
              ${getUiIconSvg('minimize-2', { size: 13 })}
              <span>Exit Zen</span>
            </button>
            <div class="${VM_CLS.zenArt}">${renderArtworkMarkup(tr)}</div>
            <div>
              <div style="font-size:12px;color:rgba(244,244,248,0.55);margin-bottom:4px;">${escapeHtml(sourceLabel(tr.source))}${st.ambientEnabled ? ' · Ambient Soundscape Active' : ''}</div>
              <div style="font-size:24px;font-weight:800;letter-spacing:-0.025em;color:#fff;">${escapeHtml(tr.title)}</div>
              <div style="font-size:14px;color:rgba(244,244,248,0.7);margin-top:4px;">${escapeHtml(tr.artist || '')}</div>
            </div>
            <canvas class="${VM_CLS.zenCanvas}" data-vm-zen-canvas></canvas>
            <div class="${VM_CLS.trControls}">
              <button type="button" class="${VM_CLS.iconBtn}" data-vm-act="prev">${getUiIconSvg('skip-back', { size: 18 })}</button>
              <button type="button" class="${VM_CLS.playMain}" style="width:46px;height:46px;" data-vm-act="toggle-play">
                ${getUiIconSvg(st.isPlaying ? 'pause' : 'play', { size: 18 })}
              </button>
              <button type="button" class="${VM_CLS.iconBtn}" data-vm-act="next">${getUiIconSvg('skip-forward', { size: 18 })}</button>
            </div>
          </div>
        ` : ''}
      `;

      const nextScroll = root.querySelector('.vm-main');
      if (nextScroll) {
        nextScroll.scrollTop = prevScrollTop;
        nextScroll.addEventListener('scroll', syncVideoDock, { passive: true });
      }

      bindDynamicInputs(ctx);
      requestAnimationFrame(syncVideoDock);
    };

    // ── Bind Forms, File Drops & Sliders ─────────────────────────────────

    // ── Delegated Click Handler ──────────────────────────────────────────
    const onRootClick = async (e) => {
      const target = e.target.closest('button, [data-vm-play-starter], [data-vm-play-id], [data-vm-open-pl], [data-vm-play-pl-track], [data-vm-play-qidx]');
      if (!target) return;

      const st = musicEngine.getState();

      // Action buttons
      const act = target.dataset.vmAct;
      if (act) {
        e.stopPropagation();
        if (act === 'toggle-play') musicEngine.togglePlay();
        else if (act === 'resume') musicEngine.resume();
        else if (act === 'retry') musicEngine.retryCurrentTrack();
        else if (act === 'next') musicEngine.next();
        else if (act === 'prev') musicEngine.prev();
        else if (act === 'shuffle') musicEngine.toggleShuffle();
        else if (act === 'repeat') musicEngine.cycleRepeat();
        else if (act === 'mute') musicEngine.toggleMute();
        else if (act === 'fav-current') musicEngine.toggleFavorite(st.currentTrack?.id);
        else if (act === 'toggle-video') {
          musicEngine.toggleShowVideo();
          if (state.activeTab !== 'home') state.activeTab = 'home';
          render();
        }
        else if (act === 'toggle-vis') {
          state.visMode = state.visMode === 'bars' ? 'wave' : 'bars';
          render();
        }
        else if (act === 'toggle-ambient') musicEngine.toggleAmbientChannel();
        else if (act === 'toggle-cozy-hearth') {
          musicEngine.toggleCozyHearthPreset();
          render();
        }
        else if (act === 'toggle-bg-viz') {
          const next = !settingsManager.get('bgVisualizerEnabled');
          settingsManager.set('bgVisualizerEnabled', next);
          soundEngine.playToggle(next);
          render();
        }
        else if (act === 'toggle-bg-shaders') {
          const next = settingsManager.get('bgVisualizerReactShaders') === false;
          settingsManager.set('bgVisualizerReactShaders', next);
          soundEngine.playToggle(next);
          render();
        }
        else if (act === 'toggle-tab-capture') {
          soundEngine.playClick();
          await musicEngine.toggleTabAudioCapture();
          render();
        }
        else if (act === 'toggle-mic-capture') {
          soundEngine.playClick();
          await musicEngine.toggleMicAudioCapture();
          render();
        }
        else if (act === 'toggle-queue') {
          state.queueOpen = !state.queueOpen;
          render();
        }
        else if (act === 'open-zen') {
          state.zenOpen = true;
          render();
        }
        else if (act === 'close-zen') {
          state.zenOpen = false;
          render();
        }
        return;
      }

      if (target.dataset.vmBgStyle) {
        soundEngine.playClick();
        settingsManager.setMany({ bgVisualizerStyle: target.dataset.vmBgStyle, bgVisualizerEnabled: true });
        render();
        return;
      }

      if (target.dataset.vmBgColor) {
        soundEngine.playClick();
        settingsManager.set('bgVisualizerColorMode', target.dataset.vmBgColor);
        render();
        return;
      }

      if (target.dataset.vmNav) {
        soundEngine.playClick();
        state.activeTab = target.dataset.vmNav;
        render();
        return;
      }

      if (target.dataset.vmRadioGenre) {
        soundEngine.playClick();
        state.activeRadioGenre = target.dataset.vmRadioGenre;
        render();
        return;
      }

      if (target.dataset.vmEqPreset) {
        soundEngine.playClick();
        musicEngine.setEqPreset(target.dataset.vmEqPreset);
        return;
      }

      if (target.dataset.vmSleep) {
        soundEngine.playClick();
        musicEngine.setSleepTimer(target.dataset.vmSleep);
        return;
      }

      if (target.dataset.vmOpenBrowser) {
        soundEngine.playClick();
        appRegistry.launch('browser', { url: target.dataset.vmOpenBrowser });
        return;
      }

      if (target.dataset.vmQueueId) {
        e.stopPropagation();
        const tr = findTrackById(target.dataset.vmQueueId, st);
        if (tr) {
          musicEngine.addToQueue(tr);
          notificationManager.notify({ title: 'Queued', message: `Added "${tr.title}" to Up Next.`, type: 'info', duration: 2000 });
        }
        return;
      }

      if (target.dataset.vmDelLink) {
        e.stopPropagation();
        musicEngine.removeSavedLink(target.dataset.vmDelLink);
        return;
      }

      if (target.dataset.vmDelLocal) {
        e.stopPropagation();
        await musicEngine.deleteLocalTrack(target.dataset.vmDelLocal);
        return;
      }

      if (target.dataset.vmDelPl) {
        e.stopPropagation();
        musicEngine.deletePlaylist(target.dataset.vmDelPl);
        state.activeTab = 'library';
        state.activePlaylistId = null;
        render();
        return;
      }

      if (target.dataset.vmRmPlTrack) {
        e.stopPropagation();
        const [plId, trId] = target.dataset.vmRmPlTrack.split('::');
        musicEngine.removeTrackFromPlaylist(plId, trId);
        return;
      }

      if (target.dataset.vmPlayPl) {
        e.stopPropagation();
        const pl = (st.playlists || []).find((p) => p.id === target.dataset.vmPlayPl);
        if (pl?.items?.length) musicEngine.playCollection(pl.items, 0);
        return;
      }

      if (target.dataset.vmOpenPl) {
        soundEngine.playClick();
        state.activePlaylistId = target.dataset.vmOpenPl;
        state.activeTab = 'playlist';
        render();
        return;
      }

      if (target.dataset.vmPlayPlTrack) {
        const [plId, trId] = target.dataset.vmPlayPlTrack.split('::');
        const pl = (st.playlists || []).find((p) => p.id === plId);
        if (pl?.items?.length) {
          const idx = Math.max(0, pl.items.findIndex((t) => t.id === trId));
          musicEngine.playCollection(pl.items, idx);
        }
        return;
      }

      if (target.dataset.vmRmQidx !== undefined) {
        e.stopPropagation();
        musicEngine.removeFromQueue(Number(target.dataset.vmRmQidx));
        return;
      }

      if (target.dataset.vmPlayQidx !== undefined) {
        const idx = Number(target.dataset.vmPlayQidx);
        if (st.queue[idx]) {
          musicEngine.playCollection(st.queue, idx);
        }
        return;
      }

      if (target.dataset.vmPlayStarter) {
        const col = STARTER_COLLECTIONS.find((c) => c.id === target.dataset.vmPlayStarter);
        if (col) {
          musicEngine.playCollection(col.items, 0);
        }
        return;
      }

      if (target.dataset.vmPlayId) {
        const tr = findTrackById(target.dataset.vmPlayId, st);
        if (tr) {
          if (st.currentTrack?.id === tr.id) {
            musicEngine.togglePlay();
          } else {
            musicEngine.playTrack(tr);
          }
        }
      }
    };

    root.addEventListener('click', onRootClick);

    // ── Subscriptions & Window Lifecycle Tracking ────────────────────────
    const unsubs = [
      musicEngine.subscribe(() => render()),
      store.on('settings:changed', ({ key }) => {
        if (key === null || (typeof key === 'string' && key.startsWith('bgVisualizer'))) {
          render();
        }
      }),
      store.on('music:timeUpdate', updateTimeNodes),
      store.on('window:stateChanged', syncVideoDock),
      store.on('window:focused', syncVideoDock),
      store.on('window:closed', (data) => {
        if (data?.instanceId === instanceId) {
          musicEngine.setVideoDockRect(null, false);
        }
      })
    ];

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncVideoDock) : null;
    if (ro) ro.observe(root);

    render();
    state.visRaf = requestAnimationFrame(runVisLoop);

    return () => {
      cancelAnimationFrame(state.visRaf);
      ro?.disconnect();
      root.removeEventListener('click', onRootClick);
      for (const u of unsubs) {
        try { u(); } catch {}
      }
      // Hand any active YouTube video smoothly to the persistent corner Mini-PiP!
      musicEngine.setVideoDockRect(null, false);
    };
  }
};

export default MusicApp;

