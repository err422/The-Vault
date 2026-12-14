import settingsManager from '../../core/SettingsManager.js';
import musicEngine, {
  RADIO_GENRES,
  RADIO_STATIONS,
  PROCEDURAL_BEATS,
  HOLIDAY_RADIO_STATIONS,
  HOLIDAY_PROCEDURAL_BEATS,
  STARTER_COLLECTIONS,
} from '../../core/MusicEngine.js';
import { isHolidayEnabled } from '../../core/HolidayManager.js';
import { getUiIconSvg } from '../../ui/IconRegistry.js';
import { escapeHtml, formatTime, sourceLabel, renderArtworkMarkup, VM_CLS } from './helpers.js';

export function createPrimaryViews(ctx) {
  const { state } = ctx;
    const renderPlaylistSelectHtml = (trackId, playlists) => {
      if (!playlists.length) return '';
      return `<select class="${VM_CLS.select}" data-vm-add-pl="${escapeHtml(trackId)}" title="Add to custom playlist" onclick="event.stopPropagation()">
        <option value="">+ Playlist</option>
        ${playlists.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join('')}
      </select>`;
    };

    // ── Track Lookup Helper ──────────────────────────────────────────────
    const findTrackById = (id, state) => {
      const pools = [
        RADIO_STATIONS,
        HOLIDAY_RADIO_STATIONS,
        PROCEDURAL_BEATS,
        HOLIDAY_PROCEDURAL_BEATS,
        state.savedLinks || [],
        state.localTracks || [],
        state.queue || []
      ];
      for (const list of pools) {
        const hit = list.find((t) => t.id === id);
        if (hit) return hit;
      }
      for (const pl of (state.playlists || [])) {
        const hit = (pl.items || []).find((t) => t.id === id);
        if (hit) return hit;
      }
      return null;
    };

    // ── Section Renderers ────────────────────────────────────────────────
    const renderHero = (st) => {
      const tr = st.currentTrack;
      const isFav = (st.favorites || []).includes(tr.id);
      const statusPart = st.isBuffering
        ? 'Connecting...'
        : (tr.source === 'radio'
          ? (st.radioStatus === 'backup' ? 'Backup Relay' : st.radioStatus === 'offline' ? 'Offline' : st.isPlaying ? 'Live' : 'Ready')
          : (st.isPlaying ? 'Playing' : 'Paused'));

      return `
        ${st.needsResume ? `
          <div class="${VM_CLS.banner} vm-banner--warn">
            <span>Playback paused by browser power or autoplay rules. Tap Resume to continue.</span>
            <div class="${VM_CLS.bannerActions}">
              <button type="button" class="${VM_CLS.btn} vm-btn--sm vm-btn--primary" data-vm-act="resume">Tap to Resume</button>
            </div>
          </div>
        ` : ''}
        ${st.statusMessage ? `
          <div class="${VM_CLS.banner} ${st.radioStatus === 'offline' ? 'vm-banner--warn' : ''}">
            <span>${escapeHtml(st.statusMessage)}</span>
            <div class="${VM_CLS.bannerActions}">
              ${tr.source === 'radio' ? `<button type="button" class="${VM_CLS.btn} vm-btn--sm" data-vm-act="retry">Retry</button><button type="button" class="${VM_CLS.btn} vm-btn--sm vm-btn--accent" data-vm-act="next">Next Station</button>` : ''}
            </div>
          </div>
        ` : ''}
        ${st.needsAudioSync && (st.tabCaptureSupported || st.micCaptureSupported) ? `
          <div class="${VM_CLS.banner}">
            <span>Real-beat visualizer is waiting for live audio on this stream. Sync Tab Audio or Mic to react strictly to the beat.</span>
            <div class="${VM_CLS.bannerActions}">
              ${st.tabCaptureSupported ? `<button type="button" class="${VM_CLS.btn} vm-btn--sm vm-btn--accent" data-vm-act="toggle-tab-capture">Sync Tab Audio</button>` : ''}
              ${st.micCaptureSupported ? `<button type="button" class="${VM_CLS.btn} vm-btn--sm" data-vm-act="toggle-mic-capture">Mic Beat Sync</button>` : ''}
            </div>
          </div>
        ` : ''}

        <section class="${VM_CLS.hero}">
          <div class="${VM_CLS.heroArtWrap}">${renderArtworkMarkup(tr)}</div>
          <div class="${VM_CLS.heroInfo}">
            <div>
              <div class="${VM_CLS.heroMetaLine}">${escapeHtml(sourceLabel(tr.source))} · ${escapeHtml(statusPart)}${st.audioCaptureMode === 'tab' ? ' · Tab FFT' : st.audioCaptureMode === 'mic' ? ' · Mic FFT' : ''}${st.ambientEnabled ? ' · Ambient On' : ''}${st.sleepMode !== 'off' ? ` · Sleep ${st.sleepMode === 'end' ? 'End of Track' : formatTime(st.sleepRemainingSec)}` : ''}</div>
              <h1 class="${VM_CLS.heroTitle}">${escapeHtml(tr.title)}</h1>
              <div class="${VM_CLS.heroArtist}">${escapeHtml(tr.artist || 'Vault Music')}</div>
            </div>

            <div class="${VM_CLS.visWrap}">
              <canvas class="${VM_CLS.visCanvas}" data-vm-vis-canvas></canvas>
              <button type="button" class="${VM_CLS.visModeBtn}" data-vm-act="toggle-vis">${state.visMode === 'bars' ? 'Spectrum' : 'Waveform'}</button>
            </div>

            <div class="${VM_CLS.heroActions}">
              <button type="button" class="${VM_CLS.btn} vm-btn--primary" data-vm-act="toggle-play">
                ${getUiIconSvg(st.isPlaying ? 'pause' : 'play', { size: 14 })}
                <span>${st.isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button type="button" class="${VM_CLS.btn} ${isFav ? 'is-active' : ''}" data-vm-act="fav-current">
                ${getUiIconSvg(isFav ? 'heart-filled' : 'heart', { size: 14 })}
                <span>${isFav ? 'Saved' : 'Favorite'}</span>
              </button>
              <button type="button" class="${VM_CLS.btn}" data-vm-act="open-zen">
                ${getUiIconSvg('maximize-2', { size: 14 })}
                <span>Zen Mode</span>
              </button>
              <button type="button" class="${VM_CLS.btn} ${st.ambientEnabled ? 'is-active' : ''}" data-vm-act="toggle-ambient">
                ${getUiIconSvg('cloud-rain', { size: 14 })}
                <span>Ambience</span>
              </button>
              <button type="button" class="${VM_CLS.btn} ${settingsManager.get('bgVisualizerEnabled') ? 'is-active' : ''}" data-vm-act="toggle-bg-viz">
                ${getUiIconSvg('waveform', { size: 14 })}
                <span>${settingsManager.get('bgVisualizerEnabled') ? 'Backdrop On' : 'Backdrop'}</span>
              </button>
              ${(tr.source === 'soundcloud' || st.tabCaptureActive || st.needsAudioSync) && (st.tabCaptureSupported || st.micCaptureSupported) ? `
                <button type="button" class="${VM_CLS.btn} ${st.tabCaptureActive ? 'is-active' : ''}" data-vm-act="toggle-tab-capture">
                  ${getUiIconSvg('radio', { size: 14 })}
                  <span>${st.tabCaptureActive ? (st.audioCaptureMode === 'mic' ? 'Mic Sync On' : 'Tab Sync On') : 'Sync Beat'}</span>
                </button>
              ` : ''}
            </div>
          </div>
        </section>
      `;
    };

    const renderHomeView = (st) => `
      ${renderHero(st)}

      <div class="${VM_CLS.secHead}">
        <h2 class="${VM_CLS.secTitle}">Starter Playlists</h2>
        <span class="${VM_CLS.secSub}">Instant real-beat FFT · Lofi, Hip-Hop, Synthwave, Indie, Study & Chill</span>
      </div>
      <div class="${VM_CLS.grid}">
        ${STARTER_COLLECTIONS.map((col) => `
          <div class="${VM_CLS.card}" data-vm-play-starter="${escapeHtml(col.id)}">
            <div class="${VM_CLS.cardArt}">
              ${renderArtworkMarkup(col)}
              <button type="button" class="${VM_CLS.cardPlay}" aria-label="Play ${escapeHtml(col.name)}">${getUiIconSvg('play', { size: 14 })}</button>
            </div>
            <div>
              <div class="${VM_CLS.cardTitle}">${escapeHtml(col.name)}</div>
              <div class="${VM_CLS.cardSub}">${escapeHtml(col.genre)} · ${escapeHtml(col.subtitle)}</div>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="${VM_CLS.secHead}">
        <h2 class="${VM_CLS.secTitle}">Live Beat-Ready Stations</h2>
        <button type="button" class="${VM_CLS.btn} vm-btn--sm" data-vm-nav="streams">Paste SoundCloud Link</button>
      </div>
      <div class="${VM_CLS.list}">
        ${[RADIO_STATIONS[3], RADIO_STATIONS[1], RADIO_STATIONS[0], RADIO_STATIONS[9]].map((item) => `
          <div class="${VM_CLS.row} ${st.currentTrack?.id === item.id ? 'is-active' : ''}" data-vm-play-id="${escapeHtml(item.id)}">
            <div class="${VM_CLS.rowThumb}">${renderArtworkMarkup(item)}</div>
            <div class="${VM_CLS.rowInfo}">
              <div class="${VM_CLS.rowTitle}">${escapeHtml(item.title)}</div>
              <div class="${VM_CLS.rowSub}">${escapeHtml(item.artist)}</div>
            </div>
            <div class="${VM_CLS.rowActions}">
              ${renderPlaylistSelectHtml(item.id, st.playlists)}
              <button type="button" class="${VM_CLS.btn} vm-btn--sm" data-vm-queue-id="${escapeHtml(item.id)}">Queue</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    const renderStreamsView = (st) => {
      const externalSaved = (st.savedLinks || []).filter((t) => t.source === 'soundcloud');
      return `
        <div class="${VM_CLS.secHead}">
          <h2 class="${VM_CLS.secTitle}">SoundCloud</h2>
          <span class="${VM_CLS.secSub}">Paste any SoundCloud track or playlist link</span>
        </div>

        <div class="${VM_CLS.panel}">
          <form class="${VM_CLS.inputRow}" data-vm-link-form>
            <input class="${VM_CLS.input}" name="url" type="url" placeholder="https://soundcloud.com/artist/track-name" required />
            <input class="${VM_CLS.input}" name="title" type="text" placeholder="Optional custom title" style="max-width:210px;" />
            <button type="submit" class="${VM_CLS.btn} vm-btn--accent">Add & Play</button>
          </form>
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-top:12px;">
            <span style="font-size:11.5px;color:rgba(244,244,248,0.52);">SoundCloud tracks play seamlessly in the background. Click Sync Beat (Tab Audio or Mic) for real-time wallpaper reactivity.</span>
            <div style="display:flex;gap:8px;">
              <button type="button" class="${VM_CLS.btn} vm-btn--sm" data-vm-open-browser="https://soundcloud.com">
                ${getUiIconSvg('external', { size: 12 })}
                <span>Open SoundCloud</span>
              </button>
            </div>
          </div>
          ${state.linkFeedback.text ? `<div class="${VM_CLS.feedback} ${state.linkFeedback.type === 'error' ? 'is-error' : 'is-ok'}">${escapeHtml(state.linkFeedback.text)}</div>` : ''}
        </div>

        <div class="${VM_CLS.secHead}">
          <h2 class="${VM_CLS.secTitle}">Saved SoundCloud Links</h2>
          <span class="${VM_CLS.secSub}">${externalSaved.length} synced to Vault account</span>
        </div>
        ${externalSaved.length ? `
          <div class="${VM_CLS.list}">
            ${externalSaved.map((item) => `
              <div class="${VM_CLS.row} ${st.currentTrack?.id === item.id ? 'is-active' : ''}" data-vm-play-id="${escapeHtml(item.id)}">
                <div class="${VM_CLS.rowThumb}">${renderArtworkMarkup(item)}</div>
                <div class="${VM_CLS.rowInfo}">
                  <div class="${VM_CLS.rowTitle}">${escapeHtml(item.title)}</div>
                  <div class="${VM_CLS.rowSub}">${escapeHtml(sourceLabel(item.source))} · ${escapeHtml(item.artist || item.url)}</div>
                </div>
                <div class="${VM_CLS.rowActions}">
                  ${renderPlaylistSelectHtml(item.id, st.playlists)}
                  <button type="button" class="${VM_CLS.btn} vm-btn--sm" data-vm-queue-id="${escapeHtml(item.id)}">Queue</button>
                  <button type="button" class="${VM_CLS.btn} vm-btn--sm vm-btn--icon" data-vm-del-link="${escapeHtml(item.id)}" title="Remove">${getUiIconSvg('trash', { size: 13 })}</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="${VM_CLS.panel}" style="text-align:center;color:rgba(244,244,248,0.58);font-size:13px;">
            No saved SoundCloud links yet. Paste any track or playlist link above to play and sync it to your library.
          </div>
        `}
      `;
    };

    const renderRadioView = (st) => {
      const customStations = (st.savedLinks || []).filter((t) => t.source === 'radio');
      const holidayStations = isHolidayEnabled() ? HOLIDAY_RADIO_STATIONS : [];
      const allStations = [...holidayStations, ...customStations, ...RADIO_STATIONS];
      const filtered = state.activeRadioGenre === 'all'
        ? allStations
        : allStations.filter((s) => (s.genre || 'lofi') === state.activeRadioGenre);

      return `
        <div class="${VM_CLS.secHead}">
          <h2 class="${VM_CLS.secTitle}">Live Internet Radio</h2>
          <span class="${VM_CLS.secSub}">Automatic backup relay failover · 7s health watchdog</span>
        </div>

        <div class="${VM_CLS.tabs}">
          ${RADIO_GENRES.map((g) => `
            <button type="button" class="${VM_CLS.tab} ${state.activeRadioGenre === g.id ? 'is-active' : ''}" data-vm-radio-genre="${escapeHtml(g.id)}">${escapeHtml(g.label)}</button>
          `).join('')}
        </div>

        <div class="${VM_CLS.grid}">
          ${filtered.map((station) => {
            const active = st.currentTrack?.id === station.id;
            const statusText = active
              ? (st.radioStatus === 'live' ? 'Live' : st.radioStatus === 'backup' ? 'Backup Relay' : st.radioStatus === 'offline' ? 'Offline' : 'Connecting...')
              : station.artist;
            return `
              <div class="${VM_CLS.card} ${active ? 'is-playing' : ''}" data-vm-play-id="${escapeHtml(station.id)}">
                <div class="${VM_CLS.cardArt}">
                  ${renderArtworkMarkup(station)}
                  <button type="button" class="${VM_CLS.cardPlay}" aria-label="Play ${escapeHtml(station.title)}">
                    ${getUiIconSvg(active && st.isPlaying ? 'pause' : 'play', { size: 14 })}
                  </button>
                </div>
                <div>
                  <div class="${VM_CLS.cardTitle}">${escapeHtml(station.title)}</div>
                  <div class="${VM_CLS.cardSub}">${escapeHtml(statusText)}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="${VM_CLS.secHead}">
          <h2 class="${VM_CLS.secTitle}">Add Custom Stream URL</h2>
          <span class="${VM_CLS.secSub}">Direct HTTPS Icecast / MP3 / AAC radio URLs</span>
        </div>
        <div class="${VM_CLS.panel}">
          <form class="${VM_CLS.inputRow}" data-vm-radio-form>
            <input class="${VM_CLS.input}" name="name" type="text" placeholder="Station name" style="max-width:200px;" />
            <input class="${VM_CLS.input}" name="url" type="url" placeholder="https://ice1.somafm.com/groovesalad-128-mp3" required />
            <button type="submit" class="${VM_CLS.btn} vm-btn--accent">Save & Tune In</button>
          </form>
          ${state.radioCustomFeedback.text ? `<div class="${VM_CLS.feedback} ${state.radioCustomFeedback.type === 'error' ? 'is-error' : 'is-ok'}">${escapeHtml(state.radioCustomFeedback.text)}</div>` : ''}
        </div>
      `;
    };

    const renderBeatsView = (st) => {
      const beats = isHolidayEnabled()
        ? [...HOLIDAY_PROCEDURAL_BEATS, ...PROCEDURAL_BEATS]
        : PROCEDURAL_BEATS;
      return `
      <div class="${VM_CLS.secHead}">
        <h2 class="${VM_CLS.secTitle}">Procedural Focus Beats</h2>
        <span class="${VM_CLS.secSub}">100% offline Web Audio synth grooves · Full EQ & live FFT</span>
      </div>
      <div class="${VM_CLS.grid}">
        ${beats.map((beat) => {
          const active = st.currentTrack?.id === beat.id;
          return `
            <div class="${VM_CLS.card} ${active ? 'is-playing' : ''}" data-vm-play-id="${escapeHtml(beat.id)}">
              <div class="${VM_CLS.cardArt}">
                ${renderArtworkMarkup(beat)}
                <button type="button" class="${VM_CLS.cardPlay}" aria-label="Play ${escapeHtml(beat.title)}">
                  ${getUiIconSvg(active && st.isPlaying ? 'pause' : 'play', { size: 14 })}
                </button>
              </div>
              <div>
                <div class="${VM_CLS.cardTitle}">${escapeHtml(beat.title)}</div>
                <div class="${VM_CLS.cardSub}" style="font-variant-numeric:tabular-nums;">${escapeHtml(beat.bpm)} BPM · ${escapeHtml(beat.artist.replace('Vault Studio · ', ''))}</div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    };


  return {
    renderPlaylistSelectHtml,
    findTrackById,
    renderHero,
    renderHomeView,
    renderStreamsView,
    renderRadioView,
    renderBeatsView,
  };
}

