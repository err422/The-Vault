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
import { getUiIconSvg } from '../../../ui/IconRegistry.js';
import { escapeHtml, renderSwitch } from '../constants.js';

export function buildAppearanceSection(s, state) {
        const activeHex = settingsManager.getActiveAccentHex();
        return `
          <div class="vset-header">
            <h2>Appearance</h2>
            <p>Themes, live accent tinting, wallpapers, starfield physics, glass blur, typography, and global UI scale.</p>
          </div>

          <div class="vset-group" data-search="theme dark obsidian light alabaster amoled midnight color mode">
            <div class="vset-group-label">OS Theme</div>
            <div class="vset-panel">
              <div class="vset-theme-grid">
                ${THEMES.map(t => `
                  <button type="button" class="vset-theme-card ${s.theme === t.id ? 'active' : ''}" data-theme-val="${t.id}">
                    <div class="vset-theme-swatch" style="background:${t.previewBg};color:${t.id === 'light' ? '#7c3aed' : '#c4b5fd'};">
                      ${getUiIconSvg(t.id === 'light' ? 'sun' : 'moon', { size: 18 })}
                    </div>
                    <div class="vset-theme-name">${t.name}</div>
                    <div class="vset-theme-desc">${t.description}</div>
                  </button>
                `).join('')}
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="accent color custom hex tint picker purple cyan emerald rose amber">
            <div class="vset-group-label">Accent Color</div>
            <div class="vset-panel">
              <div class="vset-row vset-row--stack">
                <div class="vset-accent-row">
                  ${ACCENTS.map(acc => `
                    <button type="button" class="vset-accent-chip ${s.accent === acc.id ? 'active' : ''}" data-accent-id="${acc.id}">
                      <span class="vset-accent-swatch" style="background:${acc.primary};"></span>
                      <span>${acc.name}</span>
                    </button>
                  `).join('')}
                  <div class="vset-custom-color-wrap" title="Custom Hex Accent Color">
                    <input type="color" id="vset-custom-accent-picker" class="vset-color-picker" value="${activeHex}" aria-label="Custom accent color picker">
                    <input type="text" id="vset-custom-accent-hex" class="vset-input" value="${activeHex}" maxlength="7" style="width:76px;padding:4px 7px;font-family:var(--vault-font-mono);font-size:11.5px;" aria-label="Custom accent hex code">
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="wallpaper background gallery live animated dynamic time of day sakura ocean black hole planet tokyo campfire liquid obsidian topo synthwave video mp4 webm artwork landscape mountain cosmic space abstract 3d night city zen daylight alabaster dim scrim readability url gradient speed performance eco balanced ultra auto pause accent tint">
            <div class="vset-group-label">Wallpaper Gallery</div>
            <div class="vset-panel">
              <div class="vset-row vset-row--stack">
                <div class="vset-wp-tabs" role="tablist" aria-label="Wallpaper categories">
                  ${WALLPAPER_CATEGORIES.map(cat => `
                    <button type="button" role="tab" aria-selected="${state.activeWpCategory === cat.id ? 'true' : 'false'}" class="vset-wp-tab ${state.activeWpCategory === cat.id ? 'active' : ''}" data-wp-cat="${cat.id}">${cat.label}</button>
                  `).join('')}
                </div>
                <div class="vset-wp-gallery">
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
                      <div class="vset-wp-tile ${isActive ? 'active' : ''}" role="button" tabindex="0" data-wp-id="${wp.id}" aria-pressed="${isActive ? 'true' : 'false'}">
                        <div class="vset-wp-thumb" style="background:${thumbBg};">
                          ${wp.kind === 'artwork' ? `<img src="${wp.value}" alt="${escapeHtml(wp.name)}" loading="lazy" referrerpolicy="no-referrer" class="vset-wp-img" onerror="this.style.display='none'">` : ''}
                          ${wp.kind === 'live' ? `<canvas class="vset-wp-live-canvas" data-live-scene="${wp.sceneId}" aria-hidden="true"></canvas>` : ''}
                          ${isActive ? `<span class="vset-wp-check" aria-hidden="true">${getUiIconSvg('check', { size: 12 })}</span>` : ''}
                          <button type="button" class="vset-wp-peek-btn" data-wp-peek="${wp.id}" title="Peek full-screen behind desktop" aria-label="Peek ${escapeHtml(wp.name)} full-screen">
                            ${getUiIconSvg('eye', { size: 11 })}
                            <span>Peek</span>
                          </button>
                        </div>
                        <div class="vset-wp-meta">
                          <div class="vset-wp-title">${escapeHtml(wp.name)}</div>
                          <div class="vset-wp-sub">${escapeHtml(wp.subtitle || '')}</div>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
                ${state.suggestedAccentPrompt ? `
                  <div class="vset-accent-suggest" role="status">
                    <div class="vset-accent-suggest-info">
                      <span class="vset-accent-swatch" style="background:${state.suggestedAccentPrompt.accentHex};"></span>
                      <span>Pair <strong>${escapeHtml(state.suggestedAccentPrompt.wallpaperName)}</strong> with <strong>${escapeHtml(state.suggestedAccentPrompt.accentName)}</strong> accent?</span>
                    </div>
                    <div class="vset-accent-suggest-actions">
                      <button type="button" id="vset-apply-suggested-accent" class="vset-btn vset-btn--primary" style="padding:5px 10px;font-size:11.5px;">Apply Accent</button>
                      <button type="button" id="vset-dismiss-suggested-accent" class="vset-btn" style="padding:5px 10px;font-size:11.5px;">Dismiss</button>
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
                    <div class="vset-row">
                      <div class="vset-row-info">
                        <div class="vset-row-title">Live Animation Speed</div>
                        <div class="vset-row-desc">Adjust GPU shader motion and video playback speed from calm (0.4x) to lively (2.0x).</div>
                      </div>
                      <div class="vset-slider-wrap">
                        <input type="range" id="vset-live-speed" class="vset-slider" min="0.4" max="2.0" step="0.1" value="${liveSpeed.toFixed(1)}">
                        <span class="vset-mono-val" id="vset-live-speed-val">${liveSpeed.toFixed(1)}x</span>
                      </div>
                    </div>
                    <div class="vset-row">
                      <div class="vset-row-info">
                        <div class="vset-row-title">GPU Render Quality</div>
                        <div class="vset-row-desc">Auto scales Retina sharpness to your GPU live. Eco (24 FPS) saves battery on Chromebooks; Ultra locks full Retina.</div>
                      </div>
                      <div class="vset-segmented">
                        ${[
                          { id: 'auto', label: 'Auto' },
                          { id: 'eco', label: 'Eco' },
                          { id: 'balanced', label: 'Balanced' },
                          { id: 'ultra', label: 'Ultra' }
                        ].map(q => `
                          <button type="button" class="vset-seg-btn ${liveQuality === q.id ? 'active' : ''}" data-live-quality="${q.id}">${q.label}</button>
                        `).join('')}
                      </div>
                    </div>
                    <div class="vset-row">
                      <div class="vset-row-info">
                        <div class="vset-row-title">Auto-Pause on Maximized Windows</div>
                        <div class="vset-row-desc">Freezes live shaders cleanly while a window fills the screen or in Potato Mode, keeping the last frame crisp behind glass.</div>
                      </div>
                      ${renderSwitch('vset-live-autopause', s.liveWallpaperAutoPause !== false, 'Auto-Pause on Maximized Windows')}
                    </div>
                    <div class="vset-row">
                      <div class="vset-row-info">
                        <div class="vset-row-title">Harmonize Shader with Accent Color</div>
                        <div class="vset-row-desc">Subtly blends your active VaultOS accent into live shader highlights, auroras, and metallic rims.</div>
                      </div>
                      ${renderSwitch('vset-live-accent', s.liveWallpaperMatchAccent !== false, 'Harmonize Shader with Accent Color')}
                    </div>
                  `;
                }

                if (isPhotoActive || state.activeWpCategory === 'artwork') {
                  html += `
                    <div class="vset-row">
                      <div class="vset-row-info">
                        <div class="vset-row-title">Living Photo Motion</div>
                        <div class="vset-row-desc">Adds gentle GPU-composited pointer parallax and slow breathing depth to static photography wallpapers.</div>
                      </div>
                      ${renderSwitch('vset-living-photo', s.livingPhotoMotion !== false, 'Living Photo Motion')}
                    </div>
                  `;
                }

                return html;
              })()}
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Wallpaper Dim</div>
                  <div class="vset-row-desc">Softly dim bright or detailed wallpapers across Desktop, iPadOS, and Phone for crisp icon and widget readability.</div>
                </div>
                <div class="vset-slider-wrap">
                  <input type="range" id="vset-wp-dim" class="vset-slider" min="0" max="70" step="5" value="${Math.max(0, Math.min(70, Math.round(Number(s.wallpaperDim ?? 0))))}">
                  <span class="vset-mono-val" id="vset-wp-dim-val">${Math.round(Number(s.wallpaperDim ?? 0)) === 0 ? 'Off' : `${Math.round(Number(s.wallpaperDim ?? 0))}%`}</span>
                </div>
              </div>
              <div class="vset-row vset-row--stack">
                <div class="vset-row-info">
                  <div class="vset-row-title">Custom Image or Video URL</div>
                  <div class="vset-row-desc">Paste any direct https:// image URL or looping .mp4 / .webm video URL (append #video for extensionless video streams).</div>
                </div>
                <div class="vset-custom-wp-row">
                  <input type="url" id="vset-custom-wp-input" class="vset-input" placeholder="https://example.com/wallpaper.jpg or .mp4" value="${escapeHtml(s.customWallpaperUrl || '')}">
                  <button type="button" id="vset-custom-wp-apply" class="vset-btn vset-btn--primary">Apply</button>
                  ${s.customWallpaperUrl ? `<button type="button" id="vset-custom-wp-clear" class="vset-btn">Clear</button>` : ''}
                </div>
                <div id="vset-custom-wp-msg" class="vset-status-msg ${state.videoLoadError ? 'error' : ''}">${escapeHtml(state.videoLoadError || (isVideoWallpaperUrl(s.customWallpaperUrl || '') ? 'Looping custom video wallpaper active.' : ''))}</div>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="audio visualizer music reactive background spectrum bars halo ribbons aurora beat shader tab capture">
            <div class="vset-group-label">Audio-Reactive Background</div>
            <div class="vset-panel">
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
                  <div class="vset-row">
                    <div class="vset-row-info">
                      <div class="vset-row-title">Enable Audio Visualizer Overlay</div>
                      <div class="vset-row-desc">Layer a 60fps music-reactive visualizer over any wallpaper behind icons and widgets. Automatically sleeps at 0% GPU when paused.</div>
                    </div>
                    ${renderSwitch('vset-bg-viz-enabled', bgVizOn, 'Enable Audio Visualizer Overlay')}
                  </div>
                  <div class="vset-row vset-row--stack">
                    <div class="vset-row-info">
                      <div class="vset-row-title">Visualizer Style</div>
                      <div class="vset-row-desc">Choose how sound energy renders across your wallpaper.</div>
                    </div>
                    <div class="vset-ambient-grid">
                      ${BG_VISUALIZER_STYLES.map((stOpt) => `
                        <button type="button" class="vset-ambient-card ${bgVizStyle === stOpt.id ? 'active' : ''}" data-bg-viz-style="${stOpt.id}">
                          <div class="vset-ambient-swatch" style="background:${vizPreviews[stOpt.id]};"></div>
                          <div class="vset-ambient-name">${stOpt.name}</div>
                          <div class="vset-ambient-desc">${stOpt.subtitle}</div>
                        </button>
                      `).join('')}
                    </div>
                  </div>
                  <div class="vset-row">
                    <div class="vset-row-info">
                      <div class="vset-row-title">Visualizer Intensity</div>
                      <div class="vset-row-desc">Control amplitude, bloom strength, and shader pulse depth.</div>
                    </div>
                    <div class="vset-slider-wrap">
                      <input type="range" id="vset-bg-viz-intensity" class="vset-slider" min="20" max="100" step="5" value="${bgVizInt}">
                      <span class="vset-mono-val" id="vset-bg-viz-intensity-val" style="font-variant-numeric:tabular-nums;">${bgVizInt}%</span>
                    </div>
                  </div>
                  <div class="vset-row">
                    <div class="vset-row-info">
                      <div class="vset-row-title">Color Palette</div>
                      <div class="vset-row-desc">Match your OS accent, pull from the active track artwork, or use studio monochrome or prism hues.</div>
                    </div>
                    <div class="vset-seg" role="group" aria-label="Visualizer Color Mode">
                      ${BG_VISUALIZER_COLOR_MODES.map((cm) => `
                        <button type="button" class="vset-seg-btn ${bgVizColor === cm.id ? 'active' : ''}" data-bg-viz-color="${cm.id}">${cm.label}</button>
                      `).join('')}
                    </div>
                  </div>
                  <div class="vset-row">
                    <div class="vset-row-info">
                      <div class="vset-row-title">Pulse Live Shaders &amp; Living Photos</div>
                      <div class="vset-row-desc">Feed bass energy and kick-drum transients into WebGL live wallpapers and photo motion for subtle light and depth breathing.</div>
                    </div>
                    ${renderSwitch('vset-bg-viz-shaders', bgVizShaders, 'Pulse Live Shaders')}
                  </div>
                  <div class="vset-row">
                    <div class="vset-row-info">
                      <div class="vset-row-title">Live Beat Analysis · ${escapeHtml(signalLabel)}</div>
                      <div class="vset-row-desc">Local files, Focus Beats, and Live Radio react natively with 1024-pt Web Audio FFT. For SoundCloud or external music, use Tab Audio Capture or Mic Beat Sync (zero echo).</div>
                      ${ms.tabCaptureError ? `<div class="vset-status-msg error" style="margin-top:6px;">${escapeHtml(ms.tabCaptureError)}</div>` : ''}
                    </div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                      ${ms.tabCaptureSupported ? `
                        <button type="button" id="vset-bg-viz-tabcap" class="vset-btn ${ms.audioCaptureMode === 'tab' ? 'vset-btn--primary' : ''}">
                          ${ms.audioCaptureMode === 'tab' ? 'Stop Tab Sync' : 'Capture Tab Audio'}
                        </button>
                      ` : ''}
                      ${ms.micCaptureSupported ? `
                        <button type="button" id="vset-bg-viz-miccap" class="vset-btn ${ms.audioCaptureMode === 'mic' ? 'vset-btn--primary' : ''}">
                          ${ms.audioCaptureMode === 'mic' ? 'Stop Mic Sync' : 'Mic Beat Sync'}
                        </button>
                      ` : ''}
                    </div>
                  </div>
                `;
              })()}
            </div>
          </div>

          <div class="vset-group" data-search="ambient animated wallpaper aurora waves rain glass bokeh cyber horizon obsidian matrix motion">
            <div class="vset-group-label">Animated Ambient Scenes (Desktop)</div>
            <div class="vset-panel">
              <div class="vset-row vset-row--stack">
                <div class="vset-row-info">
                  <div class="vset-row-title">Live Wallpaper Backdrop</div>
                  <div class="vset-row-desc">Subtle canvas atmosphere behind your desktop icons and widgets. Automatically pauses in Potato Mode or Reduced Motion.</div>
                </div>
                <div class="vset-ambient-grid">
                  ${AMBIENT_WALLPAPERS.map(aw => `
                    <button type="button" class="vset-ambient-card ${(s.ambientWallpaper || 'none') === aw.id ? 'active' : ''}" data-ambient-id="${aw.id}">
                      <div class="vset-ambient-swatch" style="background:${aw.preview};"></div>
                      <div class="vset-ambient-name">${aw.name}</div>
                      <div class="vset-ambient-desc">${aw.desc}</div>
                    </button>
                  `).join('')}
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Ambient Scene Intensity</div>
                  <div class="vset-row-desc">Control how prominent the animated backdrop appears behind windows and widgets.</div>
                </div>
                <div class="vset-slider-wrap">
                  <input type="range" id="vset-ambient-intensity" class="vset-slider" min="30" max="100" step="5" value="${Math.round(Number(s.ambientIntensity ?? 0.72) * 100)}">
                  <span class="vset-mono-val" id="vset-ambient-intensity-val">${Math.round(Number(s.ambientIntensity ?? 0.72) * 100)}%</span>
                </div>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="starfield stars density speed twinkle shooting accent background">
            <div class="vset-group-label">Starfield Studio</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Enable Starfield Layer</div>
                  <div class="vset-row-desc">Floating cosmic star layer drifting across your desktop wallpaper.</div>
                </div>
                ${renderSwitch('vset-stars-enabled', s.starsEnabled !== false, 'Enable Starfield')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Star Density</div>
                  <div class="vset-row-desc">How crowded the night sky gets (lower = friendlier on school Chromebooks).</div>
                </div>
                <div class="vset-slider-wrap">
                  <input type="range" id="vset-stars-density" class="vset-slider" min="30" max="220" step="5" value="${s.starDensity ?? 115}">
                  <span class="vset-mono-val" id="vset-stars-density-val">${s.starDensity ?? 115}</span>
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Star Drift Speed</div>
                  <div class="vset-row-desc">Control how fast the starfield pans and twinkles.</div>
                </div>
                <div class="vset-slider-wrap">
                  <input type="range" id="vset-stars-speed" class="vset-slider" min="0.4" max="2.5" step="0.1" value="${s.starSpeed ?? 1.0}">
                  <span class="vset-mono-val" id="vset-stars-speed-val">${Number(s.starSpeed ?? 1.0).toFixed(1)}x</span>
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Twinkle Animation</div>
                  <div class="vset-row-desc">Subtle shimmer on stars across the background.</div>
                </div>
                ${renderSwitch('vset-stars-twinkle', s.starsTwinkle !== false, 'Twinkle Animation')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Shooting Stars</div>
                  <div class="vset-row-desc">Occasional meteor streaks gliding across the desktop.</div>
                </div>
                ${renderSwitch('vset-stars-shooting', s.shootingStars !== false, 'Shooting Stars')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Tint Stars with Accent Color</div>
                  <div class="vset-row-desc">Color-matches the starfield and meteors to your active OS accent.</div>
                </div>
                ${renderSwitch('vset-stars-accent', Boolean(s.starsMatchAccent), 'Tint Stars with Accent Color')}
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="glass blur frosted transparency font family typeface ui scale zoom">
            <div class="vset-group-label">Glass, Typography &amp; Scale</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Glass Blur Strength</div>
                  <div class="vset-row-desc">Slide from 0px (Solid Opaque, max FPS) to 28px (Heavy Frosted Glass).</div>
                </div>
                <div class="vset-slider-wrap">
                  <input type="range" id="vset-glass-blur" class="vset-slider" min="0" max="28" step="2" value="${s.glassBlur ?? 18}">
                  <span class="vset-mono-val" id="vset-glass-blur-val">${s.glassBlur === 0 ? 'Solid' : `${s.glassBlur ?? 18}px`}</span>
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Monochrome Window Controls</div>
                  <div class="vset-row-desc">Render titlebar traffic lights in understated precision graphite instead of classic red, amber, and green.</div>
                </div>
                ${renderSwitch('vset-mono-controls', Boolean(s.monochromeWindowControls), 'Monochrome Window Controls')}
              </div>
              <div class="vset-row vset-row--stack">
                <div class="vset-row-info">
                  <div class="vset-row-title">Interface Font</div>
                  <div class="vset-row-desc">Switch the global UI typeface across menus, windows, and apps.</div>
                </div>
                <div class="vset-segmented" style="width:fit-content;flex-wrap:wrap;">
                  ${FONT_PRESETS.map(f => `
                    <button type="button" class="vset-seg-btn ${s.fontFamily === f.id ? 'active' : ''}" data-font-id="${f.id}">${f.name}</button>
                  `).join('')}
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Global UI Scale</div>
                  <div class="vset-row-desc">Adjust overall interface size from compact (90%) to roomy (115%).</div>
                </div>
                <div class="vset-slider-wrap">
                  <input type="range" id="vset-ui-scale" class="vset-slider" min="90" max="115" step="5" value="${s.uiScale ?? 100}">
                  <span class="vset-mono-val" id="vset-ui-scale-val">${s.uiScale ?? 100}%</span>
                </div>
              </div>
            </div>
          </div>
        `;
}
