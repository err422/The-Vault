import settingsManager, {
  THEMES,
  WALLPAPER_CATEGORIES,
  WALLPAPERS,
  AMBIENT_WALLPAPERS,
  ACCENTS,
  FONT_PRESETS,
  isVideoWallpaperUrl
} from '../../../core/SettingsManager.js';
import { BG_VISUALIZER_STYLES, BG_VISUALIZER_COLOR_MODES } from '../../../ui/BackgroundVisualizerEngine.js';
import musicEngine from '../../../core/MusicEngine.js';
import { isHolidaySeason, getChristmasCountdown } from '../../../core/HolidayManager.js';
import { getUiIconSvg } from '../../../ui/IconRegistry.js';
import { escapeHtml, renderSwitch, VSET_CLS } from '../constants.js';

export function buildAppearanceSection(s, state) {
        const activeHex = settingsManager.getActiveAccentHex();
        return `
          <div class="${VSET_CLS.header}">
            <h2 class="${VSET_CLS.headerH2}">Appearance</h2>
            <p class="${VSET_CLS.headerP}">Themes, live accent tinting, wallpapers, starfield physics, glass blur, typography, and global UI scale.</p>
          </div>

          <div class="${VSET_CLS.group}" data-search="theme dark obsidian light alabaster amoled midnight color mode">
            <div class="${VSET_CLS.groupLabel}">OS Theme</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.themeGrid}">
                ${THEMES.map(t => `
                  <button type="button" class="${VSET_CLS.themeCard} ${s.theme === t.id ? 'active' : ''}" data-theme-val="${t.id}">
                    <div class="${VSET_CLS.themeSwatch}" style="background:${t.previewBg};color:${t.id === 'light' ? '#7c3aed' : '#c4b5fd'};">
                      ${getUiIconSvg(t.id === 'light' ? 'sun' : 'moon', { size: 18 })}
                    </div>
                    <div class="${VSET_CLS.themeName}">${t.name}</div>
                    <div class="${VSET_CLS.themeDesc}">${t.description}</div>
                  </button>
                `).join('')}
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="accent color custom hex tint picker purple cyan emerald rose amber">
            <div class="${VSET_CLS.groupLabel}">Accent Color</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.accentRow}">
                  ${ACCENTS.map(acc => `
                    <button type="button" class="${VSET_CLS.accentChip} ${s.accent === acc.id ? 'active' : ''}" data-accent-id="${acc.id}">
                      <span class="${VSET_CLS.accentSwatch}" style="background:${acc.primary};"></span>
                      <span>${acc.name}</span>
                    </button>
                  `).join('')}
                  <div class="${VSET_CLS.customColorWrap}" title="Custom Hex Accent Color">
                    <input type="color" id="vset-custom-accent-picker" class="${VSET_CLS.colorPicker}" value="${activeHex}" aria-label="Custom accent color picker">
                    <input type="text" id="vset-custom-accent-hex" class="${VSET_CLS.input}" value="${activeHex}" maxlength="7" style="width:76px;padding:4px 7px;font-family:var(--vault-font-mono);font-size:11.5px;" aria-label="Custom accent hex code">
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="wallpaper studio vault locker boot screen cosmetics borders trails dynamic time of day auto light dark theme dawn dusk night">
            <div class="${VSET_CLS.groupLabel}">Personalization &amp; Time-of-Day</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Vault Locker — Boot Themes, Borders &amp; Crates</div>
                  <div class="${VSET_CLS.rowDesc}">Customize your BIOS boot screen style &amp; greeting, focused window borders, cursor trails, and Trade-Up Contracts in one dedicated app.</div>
                </div>
                <div class="${VSET_CLS.rowCtrl}">
                  <button type="button" id="vset-open-vault-locker" class="${VSET_CLS.btnPrimary}">Open Locker</button>
                </div>
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Dynamic Time-of-Day Wallpaper Lighting</div>
                  <div class="${VSET_CLS.rowDesc}">Subtly shifts desktop atmosphere across Dawn, Day, Dusk, and Night based on your local clock.</div>
                </div>
                ${renderSwitch('vset-dynamic-tod', Boolean(s.dynamicTimeLighting), 'Dynamic Time-of-Day Wallpaper Lighting')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Auto Light / Dark Theme by Time of Day</div>
                  <div class="${VSET_CLS.rowDesc}">Automatically uses Warm Paper Light Mode during daytime (7 AM – 7 PM) and Dark Obsidian at night.</div>
                </div>
                ${renderSwitch('vset-auto-daynight', Boolean(s.autoDayNightTheme), 'Auto Light / Dark Theme')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Custom Background Creator ${s.customWallpaperEnabled ? '<span class="ml-1.5 text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">Active</span>' : ''}</div>
                  <div class="${VSET_CLS.rowDesc}">Build custom Fluid, Mesh, Topography, or Three.js 3D desktops with custom colors, particles, click FX, audio reactivity, and share codes.</div>
                </div>
                <div class="${VSET_CLS.rowCtrl}">
                  <button type="button" id="vset-open-wallpaper-studio" class="${VSET_CLS.btn}">Open Studio</button>
                </div>
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="wallpaper background gallery live animated dynamic time of day sakura ocean black hole planet tokyo campfire liquid obsidian topo synthwave video mp4 webm artwork landscape mountain cosmic space abstract 3d night city zen daylight alabaster dim scrim readability url gradient speed performance eco balanced ultra auto pause accent tint">
            <div class="${VSET_CLS.groupLabel}">Wallpaper Gallery</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.wpTabs}" role="tablist" aria-label="Wallpaper categories">
                  ${WALLPAPER_CATEGORIES.map(cat => `
                    <button type="button" role="tab" aria-selected="${state.activeWpCategory === cat.id ? 'true' : 'false'}" class="${VSET_CLS.wpTab} ${state.activeWpCategory === cat.id ? 'active' : ''}" data-wp-cat="${cat.id}">${cat.label}</button>
                  `).join('')}
                </div>
                <div class="${VSET_CLS.wpGallery}">
                  ${WALLPAPERS.filter(wp => {
                    if (state.activeWpCategory === 'all') return true;
                    if (state.activeWpCategory === 'live') return wp.kind === 'live';
                    if (state.activeWpCategory === 'artwork') return wp.kind === 'artwork';
                    return wp.category === state.activeWpCategory;
                  }).map(wp => {
                    const isActive = s.wallpaper === wp.id && !s.customWallpaperUrl;
                    const thumbBg = wp.kind === 'artwork'
                      ? (wp.fallbackBg || '#0b0c12')
                      : (wp.kind === 'live' ? (wp.previewBg || wp.value) : wp.value);
                    return `
                      <div class="${VSET_CLS.wpTile} ${isActive ? 'active' : ''}" role="button" tabindex="0" data-wp-id="${wp.id}" aria-pressed="${isActive ? 'true' : 'false'}">
                        <div class="${VSET_CLS.wpThumb}" style="background:${thumbBg};">
                          ${wp.kind === 'artwork' ? `<img src="${wp.value}" alt="${escapeHtml(wp.name)}" loading="lazy" referrerpolicy="no-referrer" class="${VSET_CLS.wpImg}" onerror="this.style.display='none'">` : ''}
                          ${wp.kind === 'live' ? `<canvas class="${VSET_CLS.wpLiveCanvas}" data-live-scene="${wp.sceneId}" aria-hidden="true"></canvas>` : ''}
                          ${isActive ? `<span class="${VSET_CLS.wpCheck}" aria-hidden="true">${getUiIconSvg('check', { size: 12 })}</span>` : ''}
                          <button type="button" class="${VSET_CLS.wpPeekBtn}" data-wp-peek="${wp.id}" title="Peek full-screen behind desktop" aria-label="Peek ${escapeHtml(wp.name)} full-screen">
                            ${getUiIconSvg('eye', { size: 11 })}
                            <span>Peek</span>
                          </button>
                        </div>
                        <div class="${VSET_CLS.wpMeta}">
                          <div class="${VSET_CLS.wpTitle}">${escapeHtml(wp.name)}</div>
                          <div class="${VSET_CLS.wpSub}">${escapeHtml(wp.subtitle || '')}</div>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
                ${state.suggestedAccentPrompt ? `
                  <div class="${VSET_CLS.accentSuggest}" role="status">
                    <div class="${VSET_CLS.accentSuggestInfo}">
                      <span class="${VSET_CLS.accentSwatch}" style="background:${state.suggestedAccentPrompt.accentHex};"></span>
                      <span>Pair <strong>${escapeHtml(state.suggestedAccentPrompt.wallpaperName)}</strong> with <strong>${escapeHtml(state.suggestedAccentPrompt.accentName)}</strong> accent?</span>
                    </div>
                    <div class="${VSET_CLS.accentSuggestActions}">
                      <button type="button" id="vset-apply-suggested-accent" class="${VSET_CLS.btnPrimary}" style="padding:5px 10px;font-size:11.5px;">Apply Accent</button>
                      <button type="button" id="vset-dismiss-suggested-accent" class="${VSET_CLS.btn}" style="padding:5px 10px;font-size:11.5px;">Dismiss</button>
                    </div>
                  </div>
                ` : ''}
              </div>
              ${(() => {
                const activeWpObj = WALLPAPERS.find(w => w.id === s.wallpaper);
                const isLiveOrVideo = isVideoWallpaperUrl(s.customWallpaperUrl || '') || (!s.customWallpaperUrl && activeWpObj?.kind === 'live');
                const isPhotoActive = (Boolean(s.customWallpaperUrl) && !isVideoWallpaperUrl(s.customWallpaperUrl)) || (!s.customWallpaperUrl && activeWpObj?.kind === 'artwork');
                let html = '';

                if (isLiveOrVideo || state.activeWpCategory === 'live') {
                  const liveQuality = ['auto', 'eco', 'balanced', 'ultra'].includes(s.liveWallpaperQuality) ? s.liveWallpaperQuality : 'auto';
                  const liveSpeed = Number(s.liveWallpaperSpeed ?? 1.0);
                  html += `
                    <div class="${VSET_CLS.row}">
                      <div class="${VSET_CLS.rowInfo}">
                        <div class="${VSET_CLS.rowTitle}">Live Animation Speed</div>
                        <div class="${VSET_CLS.rowDesc}">Adjust GPU shader motion and video playback speed from calm (0.4x) to lively (2.0x).</div>
                      </div>
                      <div class="${VSET_CLS.sliderWrap}">
                        <input type="range" id="vset-live-speed" class="${VSET_CLS.slider}" min="0.4" max="2.0" step="0.1" value="${liveSpeed.toFixed(1)}">
                        <span class="${VSET_CLS.monoVal}" id="vset-live-speed-val">${liveSpeed.toFixed(1)}x</span>
                      </div>
                    </div>
                    <div class="${VSET_CLS.row}">
                      <div class="${VSET_CLS.rowInfo}">
                        <div class="${VSET_CLS.rowTitle}">GPU Render Quality</div>
                        <div class="${VSET_CLS.rowDesc}">Auto scales Retina sharpness to your GPU live. Eco (24 FPS) saves battery on Chromebooks; Ultra locks full Retina.</div>
                      </div>
                      <div class="${VSET_CLS.segmented}">
                        ${[
                          { id: 'auto', label: 'Auto' },
                          { id: 'eco', label: 'Eco' },
                          { id: 'balanced', label: 'Balanced' },
                          { id: 'ultra', label: 'Ultra' }
                        ].map(q => `
                          <button type="button" class="${VSET_CLS.segBtn} ${liveQuality === q.id ? 'active' : ''}" data-live-quality="${q.id}">${q.label}</button>
                        `).join('')}
                      </div>
                    </div>
                    <div class="${VSET_CLS.row}">
                      <div class="${VSET_CLS.rowInfo}">
                        <div class="${VSET_CLS.rowTitle}">Auto-Pause on Maximized Windows</div>
                        <div class="${VSET_CLS.rowDesc}">Freezes live shaders cleanly while a window fills the screen or in Potato Mode, keeping the last frame crisp behind glass.</div>
                      </div>
                      ${renderSwitch('vset-live-autopause', s.liveWallpaperAutoPause !== false, 'Auto-Pause on Maximized Windows')}
                    </div>
                    <div class="${VSET_CLS.row}">
                      <div class="${VSET_CLS.rowInfo}">
                        <div class="${VSET_CLS.rowTitle}">Harmonize Shader with Accent Color</div>
                        <div class="${VSET_CLS.rowDesc}">Subtly blends your active VaultOS accent into live shader highlights, auroras, and metallic rims.</div>
                      </div>
                      ${renderSwitch('vset-live-accent', s.liveWallpaperMatchAccent !== false, 'Harmonize Shader with Accent Color')}
                    </div>
                  `;
                }

                if (isPhotoActive || state.activeWpCategory === 'artwork') {
                  html += `
                    <div class="${VSET_CLS.row}">
                      <div class="${VSET_CLS.rowInfo}">
                        <div class="${VSET_CLS.rowTitle}">Living Photo Motion</div>
                        <div class="${VSET_CLS.rowDesc}">Adds gentle GPU-composited pointer parallax and slow breathing depth to static photography wallpapers.</div>
                      </div>
                      ${renderSwitch('vset-living-photo', s.livingPhotoMotion !== false, 'Living Photo Motion')}
                    </div>
                  `;
                }

                return html;
              })()}
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Wallpaper Dim</div>
                  <div class="${VSET_CLS.rowDesc}">Softly dim bright or detailed wallpapers across Desktop, iPadOS, and Phone for crisp icon and widget readability.</div>
                </div>
                <div class="${VSET_CLS.sliderWrap}">
                  <input type="range" id="vset-wp-dim" class="${VSET_CLS.slider}" min="0" max="70" step="5" value="${Math.max(0, Math.min(70, Math.round(Number(s.wallpaperDim ?? 0))))}">
                  <span class="${VSET_CLS.monoVal}" id="vset-wp-dim-val">${Math.round(Number(s.wallpaperDim ?? 0)) === 0 ? 'Off' : `${Math.round(Number(s.wallpaperDim ?? 0))}%`}</span>
                </div>
              </div>
              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Custom Image or Video URL</div>
                  <div class="${VSET_CLS.rowDesc}">Paste any direct https:// image URL or looping .mp4 / .webm video URL (append #video for extensionless video streams).</div>
                </div>
                <div class="${VSET_CLS.customWpRow}">
                  <input type="url" id="vset-custom-wp-input" class="${VSET_CLS.input} flex-[1_1_180px] min-w-0" placeholder="https://example.com/wallpaper.jpg or .mp4" value="${escapeHtml(s.customWallpaperUrl || '')}">
                  <button type="button" id="vset-custom-wp-apply" class="${VSET_CLS.btnPrimary}">Apply</button>
                  ${s.customWallpaperUrl ? `<button type="button" id="vset-custom-wp-clear" class="${VSET_CLS.btn}">Clear</button>` : ''}
                </div>
                <div id="vset-custom-wp-msg" class="${VSET_CLS.statusMsg} ${state.videoLoadError ? 'error' : ''}">${escapeHtml(state.videoLoadError || (isVideoWallpaperUrl(s.customWallpaperUrl || '') ? 'Looping custom video wallpaper active.' : ''))}</div>
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="audio visualizer music reactive background spectrum bars halo ribbons aurora beat shader tab capture">
            <div class="${VSET_CLS.groupLabel}">Audio-Reactive Background</div>
            <div class="${VSET_CLS.panel}">
              ${(() => {
                const bgVizOn = Boolean(s.bgVisualizerEnabled);
                const bgVizStyle = ['bars', 'halo', 'ribbons', 'aurora'].includes(s.bgVisualizerStyle) ? s.bgVisualizerStyle : 'bars';
                const bgVizInt = Math.max(20, Math.min(100, Math.round(Number(s.bgVisualizerIntensity ?? 70) || 70)));
                const bgVizColor = ['accent', 'album', 'mono', 'prism'].includes(s.bgVisualizerColorMode) ? s.bgVisualizerColorMode : 'accent';
                const bgVizShaders = s.bgVisualizerReactShaders !== false;
                const ms = musicEngine.getState();
                const signalLabel = ms.audioSignalMode === 'tab-fft'
                  ? 'Tab Audio Real FFT'
                  : (ms.audioSignalMode === 'mic-fft'
                    ? 'Mic Real-Beat FFT'
                    : (ms.audioSignalMode === 'native-fft'
                      ? 'Native Real FFT'
                      : (ms.audioSignalMode === 'needs-capture' ? 'Waiting for Beat Sync' : 'Idle (Play music to react)')));
                const vizPreviews = {
                  bars: 'linear-gradient(180deg, rgba(10,10,18,0.9) 42%, rgba(139,92,246,0.55) 100%)',
                  halo: 'radial-gradient(circle at 50% 50%, rgba(139,92,246,0.08) 28%, rgba(139,92,246,0.68) 46%, rgba(56,189,248,0.22) 60%, rgba(10,10,18,0.95) 78%)',
                  ribbons: 'linear-gradient(135deg, rgba(10,10,18,0.95) 15%, rgba(139,92,246,0.48) 48%, rgba(236,72,153,0.42) 68%, rgba(10,10,18,0.95) 92%)',
                  aurora: 'radial-gradient(ellipse at 25% 78%, rgba(56,189,248,0.52), transparent 55%), radial-gradient(ellipse at 72% 64%, rgba(139,92,246,0.58), transparent 58%), #090a14'
                };
                return `
                  <div class="${VSET_CLS.row}">
                    <div class="${VSET_CLS.rowInfo}">
                      <div class="${VSET_CLS.rowTitle}">Enable Audio Visualizer Overlay</div>
                      <div class="${VSET_CLS.rowDesc}">Layer a 60fps music-reactive visualizer over any wallpaper behind icons and widgets. Automatically sleeps at 0% GPU when paused.</div>
                    </div>
                    ${renderSwitch('vset-bg-viz-enabled', bgVizOn, 'Enable Audio Visualizer Overlay')}
                  </div>
                  <div class="${VSET_CLS.rowStack}">
                    <div class="${VSET_CLS.rowInfo}">
                      <div class="${VSET_CLS.rowTitle}">Visualizer Style</div>
                      <div class="${VSET_CLS.rowDesc}">Choose how sound energy renders across your wallpaper.</div>
                    </div>
                    <div class="${VSET_CLS.ambientGrid}">
                      ${BG_VISUALIZER_STYLES.map((stOpt) => `
                        <button type="button" class="${VSET_CLS.ambientCard} ${bgVizStyle === stOpt.id ? 'active' : ''}" data-bg-viz-style="${stOpt.id}">
                          <div class="${VSET_CLS.ambientSwatch}" style="background:${vizPreviews[stOpt.id]};"></div>
                          <div class="${VSET_CLS.ambientName}">${stOpt.name}</div>
                          <div class="${VSET_CLS.ambientDesc}">${stOpt.subtitle}</div>
                        </button>
                      `).join('')}
                    </div>
                  </div>
                  <div class="${VSET_CLS.row}">
                    <div class="${VSET_CLS.rowInfo}">
                      <div class="${VSET_CLS.rowTitle}">Visualizer Intensity</div>
                      <div class="${VSET_CLS.rowDesc}">Control amplitude, bloom strength, and shader pulse depth.</div>
                    </div>
                    <div class="${VSET_CLS.sliderWrap}">
                      <input type="range" id="vset-bg-viz-intensity" class="${VSET_CLS.slider}" min="20" max="100" step="5" value="${bgVizInt}">
                      <span class="${VSET_CLS.monoVal}" id="vset-bg-viz-intensity-val" style="font-variant-numeric:tabular-nums;">${bgVizInt}%</span>
                    </div>
                  </div>
                  <div class="${VSET_CLS.row}">
                    <div class="${VSET_CLS.rowInfo}">
                      <div class="${VSET_CLS.rowTitle}">Color Palette</div>
                      <div class="${VSET_CLS.rowDesc}">Match your OS accent, pull from the active track artwork, or use studio monochrome or prism hues.</div>
                    </div>
                    <div class="${VSET_CLS.segmented}" role="group" aria-label="Visualizer Color Mode">
                      ${BG_VISUALIZER_COLOR_MODES.map((cm) => `
                        <button type="button" class="${VSET_CLS.segBtn} ${bgVizColor === cm.id ? 'active' : ''}" data-bg-viz-color="${cm.id}">${cm.label}</button>
                      `).join('')}
                    </div>
                  </div>
                  <div class="${VSET_CLS.row}">
                    <div class="${VSET_CLS.rowInfo}">
                      <div class="${VSET_CLS.rowTitle}">Pulse Live Shaders &amp; Living Photos</div>
                      <div class="${VSET_CLS.rowDesc}">Feed bass energy and kick-drum transients into WebGL live wallpapers and photo motion for subtle light and depth breathing.</div>
                    </div>
                    ${renderSwitch('vset-bg-viz-shaders', bgVizShaders, 'Pulse Live Shaders')}
                  </div>
                  <div class="${VSET_CLS.row}">
                    <div class="${VSET_CLS.rowInfo}">
                      <div class="${VSET_CLS.rowTitle}">Live Beat Analysis · ${escapeHtml(signalLabel)}</div>
                      <div class="${VSET_CLS.rowDesc}">Local files, Focus Beats, and Live Radio react natively with 1024-pt Web Audio FFT. For SoundCloud or external music, use Tab Audio Capture or Mic Beat Sync (zero echo).</div>
                      ${ms.tabCaptureError ? `<div class="${VSET_CLS.statusMsg} error" style="margin-top:6px;">${escapeHtml(ms.tabCaptureError)}</div>` : ''}
                    </div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                      ${ms.tabCaptureSupported ? `
                        <button type="button" id="vset-bg-viz-tabcap" class="${ms.audioCaptureMode === 'tab' ? VSET_CLS.btnPrimary : VSET_CLS.btn}">
                          ${ms.audioCaptureMode === 'tab' ? 'Stop Tab Sync' : 'Capture Tab Audio'}
                        </button>
                      ` : ''}
                      ${ms.micCaptureSupported ? `
                        <button type="button" id="vset-bg-viz-miccap" class="${ms.audioCaptureMode === 'mic' ? VSET_CLS.btnPrimary : VSET_CLS.btn}">
                          ${ms.audioCaptureMode === 'mic' ? 'Stop Mic Sync' : 'Mic Beat Sync'}
                        </button>
                      ` : ''}
                    </div>
                  </div>
                `;
              })()}
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="ambient animated wallpaper aurora waves rain glass bokeh cyber horizon obsidian matrix motion">
            <div class="${VSET_CLS.groupLabel}">Animated Ambient Scenes (Desktop)</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Live Wallpaper Backdrop</div>
                  <div class="${VSET_CLS.rowDesc}">Subtle canvas atmosphere behind your desktop icons and widgets. Automatically pauses in Potato Mode or Reduced Motion.</div>
                </div>
                <div class="${VSET_CLS.ambientGrid}">
                  ${AMBIENT_WALLPAPERS.map(aw => `
                    <button type="button" class="${VSET_CLS.ambientCard} ${(s.ambientWallpaper || 'none') === aw.id ? 'active' : ''}" data-ambient-id="${aw.id}">
                      <div class="${VSET_CLS.ambientSwatch}" style="background:${aw.preview};"></div>
                      <div class="${VSET_CLS.ambientName}">${aw.name}</div>
                      <div class="${VSET_CLS.ambientDesc}">${aw.desc}</div>
                    </button>
                  `).join('')}
                </div>
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Ambient Scene Intensity</div>
                  <div class="${VSET_CLS.rowDesc}">Control how prominent the animated backdrop appears behind windows and widgets.</div>
                </div>
                <div class="${VSET_CLS.sliderWrap}">
                  <input type="range" id="vset-ambient-intensity" class="${VSET_CLS.slider}" min="30" max="100" step="5" value="${Math.round(Number(s.ambientIntensity ?? 0.72) * 100)}">
                  <span class="${VSET_CLS.monoVal}" id="vset-ambient-intensity-val">${Math.round(Number(s.ambientIntensity ?? 0.72) * 100)}%</span>
                </div>
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="starfield stars density speed twinkle shooting accent background">
            <div class="${VSET_CLS.groupLabel}">Starfield Studio</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Enable Starfield Layer</div>
                  <div class="${VSET_CLS.rowDesc}">Floating cosmic star layer drifting across your desktop wallpaper.</div>
                </div>
                ${renderSwitch('vset-stars-enabled', s.starsEnabled !== false, 'Enable Starfield')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Star Density</div>
                  <div class="${VSET_CLS.rowDesc}">How crowded the night sky gets (lower = friendlier on school Chromebooks).</div>
                </div>
                <div class="${VSET_CLS.sliderWrap}">
                  <input type="range" id="vset-stars-density" class="${VSET_CLS.slider}" min="30" max="220" step="5" value="${s.starDensity ?? 115}">
                  <span class="${VSET_CLS.monoVal}" id="vset-stars-density-val">${s.starDensity ?? 115}</span>
                </div>
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Star Drift Speed</div>
                  <div class="${VSET_CLS.rowDesc}">Control how fast the starfield pans and twinkles.</div>
                </div>
                <div class="${VSET_CLS.sliderWrap}">
                  <input type="range" id="vset-stars-speed" class="${VSET_CLS.slider}" min="0.4" max="2.5" step="0.1" value="${s.starSpeed ?? 1.0}">
                  <span class="${VSET_CLS.monoVal}" id="vset-stars-speed-val">${Number(s.starSpeed ?? 1.0).toFixed(1)}x</span>
                </div>
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Twinkle Animation</div>
                  <div class="${VSET_CLS.rowDesc}">Subtle shimmer on stars across the background.</div>
                </div>
                ${renderSwitch('vset-stars-twinkle', s.starsTwinkle !== false, 'Twinkle Animation')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Shooting Stars</div>
                  <div class="${VSET_CLS.rowDesc}">Occasional meteor streaks gliding across the desktop.</div>
                </div>
                ${renderSwitch('vset-stars-shooting', s.shootingStars !== false, 'Shooting Stars')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Tint Stars with Accent Color</div>
                  <div class="${VSET_CLS.rowDesc}">Color-matches the starfield and meteors to your active OS accent.</div>
                </div>
                ${renderSwitch('vset-stars-accent', Boolean(s.starsMatchAccent), 'Tint Stars with Accent Color')}
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="glass blur frosted transparency font family typeface ui scale zoom">
            <div class="${VSET_CLS.groupLabel}">Glass, Typography &amp; Scale</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Glass Blur Strength</div>
                  <div class="${VSET_CLS.rowDesc}">Slide from 0px (Solid Opaque, max FPS) to 28px (Heavy Frosted Glass).</div>
                </div>
                <div class="${VSET_CLS.sliderWrap}">
                  <input type="range" id="vset-glass-blur" class="${VSET_CLS.slider}" min="0" max="28" step="2" value="${s.glassBlur ?? 18}">
                  <span class="${VSET_CLS.monoVal}" id="vset-glass-blur-val">${s.glassBlur === 0 ? 'Solid' : `${s.glassBlur ?? 18}px`}</span>
                </div>
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Reduce Transparency</div>
                  <div class="${VSET_CLS.rowDesc}">Disable stacked backdrop blur across windows, top bar, dock, and popovers for sharper contrast and faster GPU performance.</div>
                </div>
                ${renderSwitch('vset-reduce-transparency', Boolean(s.reduceTransparency), 'Reduce Transparency')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Monochrome Window Controls</div>
                  <div class="${VSET_CLS.rowDesc}">Render titlebar traffic lights in understated precision graphite instead of classic red, amber, and green.</div>
                </div>
                ${renderSwitch('vset-mono-controls', Boolean(s.monochromeWindowControls), 'Monochrome Window Controls')}
              </div>
              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Interface Font</div>
                  <div class="${VSET_CLS.rowDesc}">Switch the global UI typeface across menus, windows, and apps.</div>
                </div>
                <div class="${VSET_CLS.segmented}" style="width:fit-content;flex-wrap:wrap;">
                  ${FONT_PRESETS.map(f => `
                    <button type="button" class="${VSET_CLS.segBtn} ${s.fontFamily === f.id ? 'active' : ''}" data-font-id="${f.id}">${f.name}</button>
                  `).join('')}
                </div>
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Global UI Scale</div>
                  <div class="${VSET_CLS.rowDesc}">Adjust overall interface size from compact (90%) to roomy (115%).</div>
                </div>
                <div class="${VSET_CLS.sliderWrap}">
                  <input type="range" id="vset-ui-scale" class="${VSET_CLS.slider}" min="90" max="115" step="5" value="${s.uiScale ?? 100}">
                  <span class="${VSET_CLS.monoVal}" id="vset-ui-scale-val">${s.uiScale ?? 100}%</span>
                </div>
              </div>
            </div>
          </div>

          ${(() => {
            const inSeason = isHolidaySeason();
            const cd = getChristmasCountdown();
            const holidayMaster = s.holidayModeEnabled !== false;
            const holidaySnow = s.holidaySnowEnabled !== false;
            const holidayLights = s.holidayLightsEnabled !== false;
            const statusPill = inSeason
              ? (holidayMaster
                ? `<span class="ml-1.5 text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">Active · ${escapeHtml(cd.badge)}</span>`
                : `<span class="ml-1.5 text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300">Paused</span>`)
              : `<span class="ml-1.5 text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300">Auto-activates in December</span>`;
            return `
              <div class="${VSET_CLS.group}" data-search="holiday christmas december winter snow snowfall fairy lights festive seasonal lounge">
                <div class="${VSET_CLS.groupLabel}">Seasonal &amp; Holiday Edition</div>
                <div class="${VSET_CLS.panel}">
                  <div class="${VSET_CLS.row}">
                    <div class="${VSET_CLS.rowInfo}">
                      <div class="${VSET_CLS.rowTitle}">December Holiday Edition ${statusPill}</div>
                      <div class="${VSET_CLS.rowDesc}">Enables the Winter Lounge, frosted seasonal accents, and December atmosphere automatically during December (or preview mode).</div>
                    </div>
                    ${renderSwitch('vset-holiday-mode', holidayMaster, 'December Holiday Edition')}
                  </div>
                  <div class="${VSET_CLS.row}">
                    <div class="${VSET_CLS.rowInfo}">
                      <div class="${VSET_CLS.rowTitle}">Animated Desktop Snowfall</div>
                      <div class="${VSET_CLS.rowDesc}">Gentle depth-layered snow drifting behind windows with mouse breeze. Auto-pauses in Potato Mode or Reduced Motion.</div>
                    </div>
                    ${renderSwitch('vset-holiday-snow', holidaySnow, 'Animated Desktop Snowfall')}
                  </div>
                  <div class="${VSET_CLS.row}">
                    <div class="${VSET_CLS.rowInfo}">
                      <div class="${VSET_CLS.rowTitle}">Top-Bar Fairy String Lights</div>
                      <div class="${VSET_CLS.rowDesc}">Delicate interactive fairy lights draped along the top menu bar with soft pendulum sway and celesta chimes.</div>
                    </div>
                    ${renderSwitch('vset-holiday-lights', holidayLights, 'Top-Bar Fairy String Lights')}
                  </div>
                </div>
              </div>
            `;
          })()}
        `;
}
