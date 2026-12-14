import settingsManager from '../../core/SettingsManager.js';
import musicEngine, { EQ_BANDS_META, EQ_PRESETS } from '../../core/MusicEngine.js';
import { BG_VISUALIZER_STYLES, BG_VISUALIZER_COLOR_MODES } from '../../ui/BackgroundVisualizerEngine.js';
import { getUiIconSvg } from '../../ui/IconRegistry.js';
import { isHolidayEnabled } from '../../core/HolidayManager.js';
import { escapeHtml, formatTime, formatBytes, sourceLabel, renderArtworkMarkup, VM_CLS } from './helpers.js';

export function createSecondaryViews(ctx) {
  const { state, renderPlaylistSelectHtml, findTrackById } = ctx;
    const renderLibraryView = (st) => {
      const local = st.localTracks || [];
      const playlists = st.playlists || [];
      const favTracks = (st.favorites || []).map((id) => findTrackById(id, st)).filter(Boolean);

      return `
        <div class="${VM_CLS.secHead}">
          <h2 class="${VM_CLS.secTitle}">Local Audio Library</h2>
          <span class="${VM_CLS.secSub}">Stored persistently in browser IndexedDB · Full 5-Band EQ</span>
        </div>

        <div class="${VM_CLS.dropzone}" data-vm-dropzone>
          <input type="file" accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a" multiple style="display:none;" data-vm-file-input />
          <div style="margin-bottom:8px;color:rgba(244,244,248,0.82);">${getUiIconSvg('upload', { size: 22 })}</div>
          <div style="font-size:13.5px;font-weight:700;color:#ffffff;">Drop MP3, WAV, OGG, or FLAC files here</div>
          <div style="font-size:12px;color:rgba(244,244,248,0.54);margin-top:4px;">Or click to browse local tracks — saved offline in IndexedDB</div>
          ${state.uploadFeedback.text ? `<div class="${VM_CLS.feedback} ${state.uploadFeedback.type === 'error' ? 'is-error' : 'is-ok'}">${escapeHtml(state.uploadFeedback.text)}</div>` : ''}
        </div>

        ${local.length ? `
          <div class="${VM_CLS.list}" style="margin-bottom:22px;">
            ${local.map((tr) => `
              <div class="${VM_CLS.row} ${st.currentTrack?.id === tr.id ? 'is-active' : ''}" data-vm-play-id="${escapeHtml(tr.id)}">
                <div class="${VM_CLS.rowThumb}">${renderArtworkMarkup(tr)}</div>
                <div class="${VM_CLS.rowInfo}">
                  <div class="${VM_CLS.rowTitle}">${escapeHtml(tr.title)}</div>
                  <div class="${VM_CLS.rowSub}">${escapeHtml(tr.artist)} · ${escapeHtml(tr.formatLabel || 'AUDIO')} · ${tr.duration ? formatTime(tr.duration) : 'Local'} · ${formatBytes(tr.sizeBytes)}</div>
                </div>
                <div class="${VM_CLS.rowActions}">
                  ${renderPlaylistSelectHtml(tr.id, playlists)}
                  <button type="button" class="${VM_CLS.btn} vm-btn--sm" data-vm-queue-id="${escapeHtml(tr.id)}">Queue</button>
                  <button type="button" class="${VM_CLS.btn} vm-btn--sm vm-btn--icon" data-vm-del-local="${escapeHtml(tr.id)}" title="Delete local file">${getUiIconSvg('trash', { size: 13 })}</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="${VM_CLS.secHead}">
          <h2 class="${VM_CLS.secTitle}">Custom Mixed Playlists</h2>
          <span class="${VM_CLS.secSub}">Mix SoundCloud, Local files, Focus Beats & Radio in one queue</span>
        </div>
        <div class="${VM_CLS.panel}">
          <form class="${VM_CLS.inputRow}" data-vm-pl-form>
            <input class="${VM_CLS.input}" name="name" type="text" placeholder="New playlist name (e.g. Late Night Grind)" required />
            <input class="${VM_CLS.input}" name="desc" type="text" placeholder="Short vibe note (optional)" style="max-width:220px;" />
            <button type="submit" class="${VM_CLS.btn} vm-btn--accent">Create Playlist</button>
          </form>
        </div>

        ${playlists.length ? `
          <div class="${VM_CLS.grid}" style="margin-bottom:22px;">
            ${playlists.map((pl) => `
              <div class="${VM_CLS.card}" data-vm-open-pl="${escapeHtml(pl.id)}">
                <div class="${VM_CLS.cardArt}">
                  ${renderArtworkMarkup({ artwork: pl.items?.[0]?.artwork || '', accent: pl.accent, title: pl.name })}
                  <button type="button" class="${VM_CLS.cardPlay}" data-vm-play-pl="${escapeHtml(pl.id)}" aria-label="Play ${escapeHtml(pl.name)}">${getUiIconSvg('play', { size: 14 })}</button>
                </div>
                <div>
                  <div class="${VM_CLS.cardTitle}">${escapeHtml(pl.name)}</div>
                  <div class="${VM_CLS.cardSub}" style="font-variant-numeric:tabular-nums;">${(pl.items || []).length} tracks${pl.description ? ` · ${escapeHtml(pl.description)}` : ''}</div>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${favTracks.length ? `
          <div class="${VM_CLS.secHead}">
            <h2 class="${VM_CLS.secTitle}">Favorites</h2>
            <span class="${VM_CLS.secSub}">${favTracks.length} saved</span>
          </div>
          <div class="${VM_CLS.list}">
            ${favTracks.map((tr) => `
              <div class="${VM_CLS.row} ${st.currentTrack?.id === tr.id ? 'is-active' : ''}" data-vm-play-id="${escapeHtml(tr.id)}">
                <div class="${VM_CLS.rowThumb}">${renderArtworkMarkup(tr)}</div>
                <div class="${VM_CLS.rowInfo}">
                  <div class="${VM_CLS.rowTitle}">${escapeHtml(tr.title)}</div>
                  <div class="${VM_CLS.rowSub}">${escapeHtml(sourceLabel(tr.source))} · ${escapeHtml(tr.artist || 'Vault Music')}</div>
                </div>
                <div class="${VM_CLS.rowActions}">
                  <button type="button" class="${VM_CLS.btn} vm-btn--sm" data-vm-queue-id="${escapeHtml(tr.id)}">Queue</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      `;
    };

    const renderPlaylistDetailView = (st) => {
      const pl = (st.playlists || []).find((p) => p.id === state.activePlaylistId);
      if (!pl) return renderLibraryView(st);
      const items = pl.items || [];
      return `
        <div class="${VM_CLS.secHead}">
          <div>
            <h2 class="${VM_CLS.secTitle}">${escapeHtml(pl.name)}</h2>
            <span class="${VM_CLS.secSub}">${items.length} mixed tracks${pl.description ? ` · ${escapeHtml(pl.description)}` : ''}</span>
          </div>
          <div style="display:flex;gap:8px;">
            ${items.length ? `<button type="button" class="${VM_CLS.btn} vm-btn--primary vm-btn--sm" data-vm-play-pl="${escapeHtml(pl.id)}">Play All</button>` : ''}
            <button type="button" class="${VM_CLS.btn} vm-btn--sm" data-vm-del-pl="${escapeHtml(pl.id)}">Delete Playlist</button>
          </div>
        </div>
        ${items.length ? `
          <div class="${VM_CLS.list}">
            ${items.map((tr) => `
              <div class="${VM_CLS.row} ${st.currentTrack?.id === tr.id ? 'is-active' : ''}" data-vm-play-pl-track="${escapeHtml(pl.id)}::${escapeHtml(tr.id)}">
                <div class="${VM_CLS.rowThumb}">${renderArtworkMarkup(tr)}</div>
                <div class="${VM_CLS.rowInfo}">
                  <div class="${VM_CLS.rowTitle}">${escapeHtml(tr.title)}</div>
                  <div class="${VM_CLS.rowSub}">${escapeHtml(sourceLabel(tr.source))} · ${escapeHtml(tr.artist || '')}</div>
                </div>
                <div class="${VM_CLS.rowActions}">
                  <button type="button" class="${VM_CLS.btn} vm-btn--sm vm-btn--icon" data-vm-rm-pl-track="${escapeHtml(pl.id)}::${escapeHtml(tr.id)}" title="Remove from playlist">${getUiIconSvg('close', { size: 13 })}</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="${VM_CLS.panel}" style="text-align:center;color:rgba(244,244,248,0.58);font-size:13px;">
            This playlist is empty. Use the "+ Playlist" selector on any SoundCloud, Local, Focus Beat, or Radio track to add songs here.
          </div>
        `}
      `;
    };

    const renderStudioView = (st) => {
      const amb = st.ambientLevels || { rain: 42, vinyl: 28, fireplace: 0, brown: 0 };
      const layers = [
        { key: 'rain', label: 'Midnight Rain', sub: 'Filtered rainfall wash' },
        { key: 'vinyl', label: 'Vinyl Crackle', sub: 'Warm analog dust & tape floor' },
        { key: 'fireplace', label: 'Fireplace Hearth', sub: 'Soft low hearth rumble & embers' },
        { key: 'brown', label: 'Deep Brown Noise', sub: 'Velvet low-frequency focus mask' }
      ];
      return `
        <div class="${VM_CLS.secHead}">
          <h2 class="${VM_CLS.secTitle}">Sound Studio, EQ & Ambience</h2>
          <span class="${VM_CLS.secSub}">Policy-safe separation · Synced to your Vault account</span>
        </div>

        <div class="${VM_CLS.studioGrid}">
          <div class="${VM_CLS.panel}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <div>
                <div style="font-size:14.5px;font-weight:700;color:#ffffff;">5-Band Graphic EQ</div>
                <div style="font-size:11.5px;color:rgba(244,244,248,0.54);margin-top:2px;">
                  ${st.eqApplies ? 'Active on current Web Audio stream' : 'Applies to Local files, Focus Beats & CORS Radio (SoundCloud audio stays unmodified)'}
                </div>
              </div>
            </div>

            <div class="${VM_CLS.tabs}" style="margin-top:12px;margin-bottom:4px;">
              ${Object.values(EQ_PRESETS).map((p) => `
                <button type="button" class="${VM_CLS.tab} ${st.eqPreset === p.id ? 'is-active' : ''}" data-vm-eq-preset="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>
              `).join('')}
            </div>

            <div class="${VM_CLS.eqBands}">
              ${EQ_BANDS_META.map((band, idx) => {
                const g = st.eqBands[idx] || 0;
                return `
                  <div class="${VM_CLS.eqCol}">
                    <span class="${VM_CLS.eqVal}">${g > 0 ? `+${g}` : g} dB</span>
                    <input class="${VM_CLS.eqSlider}" type="range" min="-12" max="12" step="1" value="${g}" data-vm-eq-band="${idx}" aria-label="${band.label} EQ gain" />
                    <span class="${VM_CLS.eqFreq}">${band.label}</span>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="${VM_CLS.panel}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
              <div>
                <div style="font-size:14.5px;font-weight:700;color:#ffffff;">Ambient Soundscape Channel</div>
                <div style="font-size:11.5px;color:rgba(244,244,248,0.54);margin-top:2px;">Independent Web Audio room ambience — runs separately from SoundCloud</div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                ${isHolidayEnabled() ? `
                  <button type="button" class="${VM_CLS.btn} vm-btn--sm ${musicEngine.isCozyHearthActive?.() ? 'vm-btn--accent' : ''}" data-vm-act="toggle-cozy-hearth" title="Winter Hearth celesta lofi + crackling fireplace">
                    ${getUiIconSvg('flame', { size: 12 })} Cozy Hearth
                  </button>
                ` : ''}
                <button type="button" class="${VM_CLS.btn} vm-btn--sm ${st.ambientEnabled ? 'vm-btn--accent' : ''}" data-vm-act="toggle-ambient">
                  ${st.ambientEnabled ? 'Active' : 'Off'}
                </button>
              </div>
            </div>

            ${layers.map((layer) => `
              <div class="${VM_CLS.ambRow}">
                <div class="${VM_CLS.ambHead}">
                  <span>${layer.label} <span style="font-weight:400;color:rgba(244,244,248,0.48);">· ${layer.sub}</span></span>
                  <span style="font-variant-numeric:tabular-nums;">${amb[layer.key] || 0}%</span>
                </div>
                <input class="${VM_CLS.range}" type="range" min="0" max="100" value="${amb[layer.key] || 0}" data-vm-amb-layer="${layer.key}" aria-label="${layer.label} level" />
              </div>
            `).join('')}
          </div>
        </div>

        <div class="${VM_CLS.panel}">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
            <div>
              <div style="font-size:14.5px;font-weight:700;color:#ffffff;">Sleep Timer</div>
              <div style="font-size:12px;color:rgba(244,244,248,0.54);margin-top:2px;">
                ${st.sleepMode === 'off' ? 'Automatically pause playback and ambient soundscapes' : (st.sleepMode === 'end' ? 'Will stop cleanly at the end of the current track' : `Stopping in <strong data-vm-sleep-readout style="font-variant-numeric:tabular-nums;color:#fff;">${formatTime(st.sleepRemainingSec)}</strong>`)}
              </div>
            </div>
            <div class="${VM_CLS.tabs}" style="margin:0;">
              ${[
                { id: 'off', label: 'Off' },
                { id: '15', label: '15 min' },
                { id: '30', label: '30 min' },
                { id: '60', label: '60 min' },
                { id: 'end', label: 'End of Track' }
              ].map((opt) => `
                <button type="button" class="${VM_CLS.tab} ${st.sleepMode === opt.id ? 'is-active' : ''}" data-vm-sleep="${opt.id}">${opt.label}</button>
              `).join('')}
            </div>
          </div>
        </div>

        ${(() => {
          const bgOn = Boolean(settingsManager.get('bgVisualizerEnabled'));
          const bgStyle = settingsManager.get('bgVisualizerStyle') || 'bars';
          const bgInt = Math.max(20, Math.min(100, Math.round(Number(settingsManager.get('bgVisualizerIntensity') ?? 70) || 70)));
          const bgCol = settingsManager.get('bgVisualizerColorMode') || 'accent';
          const bgShaders = settingsManager.get('bgVisualizerReactShaders') !== false;
          const sigText = st.audioSignalMode === 'tab-fft'
            ? 'Tab Audio Real FFT'
            : (st.audioSignalMode === 'mic-fft'
              ? 'Mic Real-Beat FFT'
              : (st.audioSignalMode === 'native-fft'
                ? 'Native Real FFT'
                : (st.audioSignalMode === 'needs-capture' ? 'Waiting for Beat Sync' : 'Idle')));
          return `
            <div class="${VM_CLS.secHead}" style="margin-top:22px;">
              <h2 class="${VM_CLS.secTitle}">Audio-Reactive Background</h2>
              <span class="${VM_CLS.secSub}">${escapeHtml(sigText)} · Real beat FFT only</span>
            </div>
            <div class="${VM_CLS.panel}" style="display:flex;flex-direction:column;gap:14px;">
              <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
                <div>
                  <div style="font-size:13.5px;font-weight:700;color:#fff;">Wallpaper Visualizer Layer</div>
                  <div style="font-size:12px;color:rgba(244,244,248,0.54);margin-top:2px;">Reacts strictly to real live frequencies and kick transients behind icons, widgets, and live shaders.</div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="${VM_CLS.btn} vm-btn--sm ${bgOn ? 'vm-btn--accent' : ''}" data-vm-act="toggle-bg-viz">
                    ${bgOn ? 'Visualizer On' : 'Enable Visualizer'}
                  </button>
                  <button type="button" class="${VM_CLS.btn} vm-btn--sm ${bgShaders ? 'is-active' : ''}" data-vm-act="toggle-bg-shaders">
                    ${bgShaders ? 'Shader Pulse On' : 'Shader Pulse Off'}
                  </button>
                </div>
              </div>

              <div class="${VM_CLS.tabs}" style="margin:0;">
                ${BG_VISUALIZER_STYLES.map((opt) => `
                  <button type="button" class="${VM_CLS.tab} ${bgStyle === opt.id ? 'is-active' : ''}" data-vm-bg-style="${opt.id}">${opt.name}</button>
                `).join('')}
              </div>

              <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
                <div class="${VM_CLS.tabs}" style="margin:0;">
                  ${BG_VISUALIZER_COLOR_MODES.map((cm) => `
                    <button type="button" class="${VM_CLS.tab} ${bgCol === cm.id ? 'is-active' : ''}" data-vm-bg-color="${cm.id}">${cm.label}</button>
                  `).join('')}
                </div>
                <div style="display:flex;align-items:center;gap:10px;min-width:190px;flex:1;max-width:260px;">
                  <span style="font-size:11.5px;color:rgba(244,244,248,0.62);white-space:nowrap;">Intensity</span>
                  <input class="${VM_CLS.range}" type="range" min="20" max="100" step="5" value="${bgInt}" data-vm-bg-intensity style="flex:1;" />
                  <span data-vm-bg-int-val style="font-size:11.5px;font-variant-numeric:tabular-nums;color:rgba(244,244,248,0.78);min-width:34px;text-align:right;">${bgInt}%</span>
                </div>
              </div>

              ${(st.tabCaptureSupported || st.micCaptureSupported) ? `
                <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);">
                  <div style="font-size:12px;color:rgba(244,244,248,0.62);flex:1;min-width:220px;">
                    ${st.audioCaptureMode === 'tab'
                      ? 'Tab Audio Capture is active — live browser audio drives real-time beat FFT (zero echo).'
                      : (st.audioCaptureMode === 'mic'
                        ? 'Mic Beat Sync is active — room audio drives real-time beat FFT (zero echo).'
                        : 'Local uploads, Focus Beats, and Live Radio use native FFT automatically. For SoundCloud or external music, use Tab Audio Capture or Mic Beat Sync.')}
                    ${st.tabCaptureError ? `<div style="color:#fda4af;margin-top:4px;">${escapeHtml(st.tabCaptureError)}</div>` : ''}
                  </div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    ${st.tabCaptureSupported ? `
                      <button type="button" class="${VM_CLS.btn} vm-btn--sm ${st.audioCaptureMode === 'tab' ? 'vm-btn--accent' : ''}" data-vm-act="toggle-tab-capture">
                        ${st.audioCaptureMode === 'tab' ? 'Stop Tab Sync' : 'Capture Tab Audio'}
                      </button>
                    ` : ''}
                    ${st.micCaptureSupported ? `
                      <button type="button" class="${VM_CLS.btn} vm-btn--sm ${st.audioCaptureMode === 'mic' ? 'vm-btn--accent' : ''}" data-vm-act="toggle-mic-capture">
                        ${st.audioCaptureMode === 'mic' ? 'Stop Mic Sync' : 'Mic Beat Sync'}
                      </button>
                    ` : ''}
                  </div>
                </div>
              ` : ''}
            </div>
          `;
        })()}
      `;
    };

    // ── Master Render ────────────────────────────────────────────────────

  return {
    renderLibraryView,
    renderPlaylistDetailView,
    renderStudioView,
  };
}

