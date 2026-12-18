/**
 * displaySystemSection.js - Renders the Display & Audio and System Settings tabs,
 * including live BootRunner diagnostics and CompactCodec / localStorage cache telemetry.
 */
import deviceModeManager from '../../../core/DeviceModeManager.js';
import store from '../../../core/Store.js';
import cacheManager from '../../../core/CacheManager.js';
import firebaseSync from '../../../services/FirebaseSync.js';
import { VAULTOS_VERSION_LABEL, VAULTOS_RELEASE_DATE } from '../../../core/Version.js';
import { getUiIconSvg, getAppIconSvg } from '../../../ui/IconRegistry.js';
import { STARTUP_APP_CHOICES, escapeHtml, renderSwitch, VSET_CLS } from '../constants.js';

export function buildDisplaySection(s) {
        return `
          <div class="${VSET_CLS.header}">
            <h2 class="${VSET_CLS.headerH2}">Display &amp; Audio</h2>
            <p class="${VSET_CLS.headerP}">Saved screen dimming, Night Light warmth, top-bar clock format, synthesized UI audio, and quiet mode.</p>
          </div>

          <div class="${VSET_CLS.group}" data-search="brightness dim night light warmth blue light overlay display">
            <div class="${VSET_CLS.groupLabel}">Display Comfort</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Display Brightness</div>
                  <div class="${VSET_CLS.rowDesc}">Uses a safe dimming overlay so windows and menus never glitch, and remembers your level across reloads.</div>
                </div>
                <div class="${VSET_CLS.sliderWrap}">
                  <input type="range" id="vset-brightness" class="${VSET_CLS.slider}" min="35" max="100" step="1" value="${s.brightness ?? 100}">
                  <span class="${VSET_CLS.monoVal}" id="vset-brightness-val">${s.brightness ?? 100}%</span>
                </div>
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Night Light Warmth</div>
                  <div class="${VSET_CLS.rowDesc}">Adds a warm amber filter for 2am study sessions (or 2am coding sessions).</div>
                </div>
                <div class="${VSET_CLS.sliderWrap}">
                  <input type="range" id="vset-nightlight" class="${VSET_CLS.slider}" min="0" max="80" step="1" value="${s.nightLight ?? 0}">
                  <span class="${VSET_CLS.monoVal}" id="vset-nightlight-val">${s.nightLight ?? 0}%</span>
                </div>
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="clock time 24 hour 12 hour seconds date top bar">
            <div class="${VSET_CLS.groupLabel}">Top Bar Clock</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">24-Hour Clock Format</div>
                  <div class="${VSET_CLS.rowDesc}">Show 14:30 instead of 2:30 PM in the menu bar and lock screen.</div>
                </div>
                ${renderSwitch('vset-clock-24h', Boolean(s.clock24h), '24-Hour Clock')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Show Seconds</div>
                  <div class="${VSET_CLS.rowDesc}">Tick every second live in the top bar clock.</div>
                </div>
                ${renderSwitch('vset-clock-sec', Boolean(s.clockShowSeconds), 'Show Seconds')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Show Date</div>
                  <div class="${VSET_CLS.rowDesc}">Display weekday and date alongside the clock.</div>
                </div>
                ${renderSwitch('vset-clock-date', s.clockShowDate !== false, 'Show Date')}
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="sound audio clicks chimes volume mute do not disturb dnd notifications">
            <div class="${VSET_CLS.groupLabel}">UI Audio &amp; Notifications</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Synthesized UI Sound Effects</div>
                  <div class="${VSET_CLS.rowDesc}">Subtle Web Audio API clicks, toggles, window swooshes, and lock chimes (zero external MP3 bloat).</div>
                </div>
                ${renderSwitch('vset-sound-enabled', s.soundEnabled !== false, 'Synthesized UI Sounds')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">UI Sound Volume</div>
                  <div class="${VSET_CLS.rowDesc}">Adjust master volume for system clicks and chimes.</div>
                </div>
                <div class="${VSET_CLS.sliderWrap}">
                  <input type="range" id="vset-sound-vol" class="${VSET_CLS.slider}" min="0" max="100" step="5" value="${Math.round(Number(s.soundVolume ?? 55))}">
                  <span class="${VSET_CLS.monoVal}" id="vset-sound-vol-val">${Math.round(Number(s.soundVolume ?? 55))}%</span>
                  <button type="button" id="vset-sound-test" class="${VSET_CLS.btn}" style="padding:5px 9px;">Test</button>
                </div>
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Do Not Disturb</div>
                  <div class="${VSET_CLS.rowDesc}">Suppresses pop-up notification banners until you turn it back off.</div>
                </div>
                ${renderSwitch('vset-dnd', Boolean(s.dndEnabled), 'Do Not Disturb')}
              </div>
            </div>
          </div>
        `;
}

export function buildSystemSection(s, state) {
        const startupSet = new Set(Array.isArray(s.startupApps) ? s.startupApps : []);
        return `
          <div class="${VSET_CLS.header}">
            <h2 class="${VSET_CLS.headerH2}">System &amp; Startup</h2>
            <p class="${VSET_CLS.headerP}">Performance controls, Potato Mode, window snapping, boot behavior, startup apps, and interactive tours.</p>
          </div>

          <div class="${VSET_CLS.potatoBanner} ${s.potatoMode ? 'active' : ''}" data-search="potato mode fps performance chromebook lag rescue">
            <div class="${VSET_CLS.rowInfo}">
              <div class="${VSET_CLS.rowTitle}">Potato Mode (1-Click FPS Rescue)</div>
              <div class="${VSET_CLS.rowDesc}">
                ${s.potatoMode
                  ? 'Active — stars disabled, glass set to solid opaque, reduced motion ON, dock bounce OFF. Toggle off anytime to restore your exact previous look.'
                  : 'Running VaultOS on a 2016 school Chromebook held together by prayers? Flip this to kill blur, stars, and animations in one click.'}
              </div>
            </div>
            ${renderSwitch('vset-potato-mode', Boolean(s.potatoMode), 'Potato Mode')}
          </div>

          <div class="${VSET_CLS.group}" data-search="reduced motion animation window snapping alt arrow fullscreen">
            <div class="${VSET_CLS.groupLabel}">Motion &amp; Window Behavior</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Reduced Motion</div>
                  <div class="${VSET_CLS.rowDesc}">Kills all CSS window/menu animations, freezes the starfield, and disables dock hover bounce.</div>
                </div>
                ${renderSwitch('vset-reduced-motion', Boolean(s.reducedMotion), 'Reduced Motion')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Window Snapping &amp; Shortcuts</div>
                  <div class="${VSET_CLS.rowDesc}">Drag windows to screen edges or press Alt+Left, Alt+Right, Alt+Up (maximize), and Alt+Down (restore).</div>
                </div>
                ${renderSwitch('vset-window-snap', s.windowSnapping !== false, 'Window Snapping')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Auto Fullscreen on Click</div>
                  <div class="${VSET_CLS.rowDesc}">Automatically enter browser fullscreen on your next click anywhere in VaultOS.</div>
                </div>
                ${renderSwitch('vset-auto-fs', Boolean(s.autoFullscreenOnClick), 'Auto Fullscreen on Click')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Hold Esc to Exit Fullscreen</div>
                  <div class="${VSET_CLS.rowDesc}">Require holding Escape (~1.2s) to leave fullscreen so quick Esc taps can pause apps or dismiss menus without dropping fullscreen.</div>
                </div>
                ${renderSwitch('vset-hold-esc-fs', s.holdEscToExitFullscreen !== false, 'Hold Esc to Exit Fullscreen')}
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="serious mode study mode focus hide ugs activity hub quotes quips jokes humor teacher demo clean professional">
            <div class="${VSET_CLS.groupLabel}">Focus &amp; Tone</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Study Mode</div>
                  <div class="${VSET_CLS.rowDesc}">Hides Activity Hub and Obsidian Casino across your Desktop, Dock, and Launcher without deleting your pins. Handier than panic-closing tabs.</div>
                </div>
                ${renderSwitch('vset-study-mode', Boolean(s.studyMode), 'Study Mode')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Serious Mode</div>
                  <div class="${VSET_CLS.rowDesc}">Replaces VaultOS quips with plain, teacher-safe status lines across the Lock Screen, New Tab, Boot screen, and loaders.</div>
                </div>
                ${renderSwitch('vset-serious-mode', Boolean(s.seriousMode), 'Serious Mode')}
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="boot skip animation startup apps restore open windows reload">
            <div class="${VSET_CLS.groupLabel}">Boot &amp; Startup</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Skip Retro Boot Screen</div>
                  <div class="${VSET_CLS.rowDesc}">Go straight to the desktop on return visits. Add ?boot=1 to the URL anytime if you want the 1999 BIOS back.</div>
                </div>
                ${renderSwitch('vset-skip-boot', Boolean(s.skipBootAnimation), 'Skip Boot Animation')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Restore Open Windows</div>
                  <div class="${VSET_CLS.rowDesc}">Reopen whatever you had running last time you closed VaultOS.</div>
                </div>
                ${renderSwitch('vset-restore-wins', Boolean(s.restoreOpenWindows), 'Restore Open Windows')}
              </div>
              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Auto-Open Apps on Startup</div>
                  <div class="${VSET_CLS.rowDesc}">Pick apps that automatically launch every time VaultOS boots.</div>
                </div>
                <div class="${VSET_CLS.appGrid}">
                  ${STARTUP_APP_CHOICES.map(app => `
                    <label class="${VSET_CLS.appTile} ${startupSet.has(app.id) ? 'selected' : ''}">
                      <input type="checkbox" class="vset-startup-chk" value="${app.id}" ${startupSet.has(app.id) ? 'checked' : ''} style="accent-color:var(--vault-accent-primary);">
                      ${getAppIconSvg(app.id, { size: 20 })}
                      <span>${app.name}</span>
                    </label>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="storage quota tour guide walkthrough browser onboarding version build reset debug console developer">
            <div class="${VSET_CLS.groupLabel}">Build, Storage &amp; Onboarding</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}" id="vset-version-tap-row" style="cursor:pointer;" title="VaultOS Build Info">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">${escapeHtml(VAULTOS_VERSION_LABEL)}</div>
                  <div class="${VSET_CLS.rowDesc}" style="font-variant-numeric:tabular-nums;">Release ${escapeHtml(VAULTOS_RELEASE_DATE)} · Active cloud profile: ${deviceModeManager.getDeviceBucket() === 'mobile' ? (deviceModeManager.isTablet() ? 'iPadOS / Mobile' : 'Mobile') : 'Desktop'}</div>
                </div>
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Show Debug Console Icon</div>
                  <div class="${VSET_CLS.rowDesc}">Unhide the Vault Debug Console shortcut on your Desktop, Launcher, and Mobile Home Screen.</div>
                </div>
                ${renderSwitch('vset-show-debug-icon', Boolean(s.showDebugAppOnDesktop), 'Show Debug Console Icon')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Virtual Storage Usage</div>
                  <div class="${VSET_CLS.rowDesc}" id="vset-storage-val">${escapeHtml(state.quotaEstimate)}</div>
                </div>
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">VaultOS Onboarding &amp; Tours</div>
                  <div class="${VSET_CLS.rowDesc}">Replay setup and tour for this device, open the Browser guide, or reset all onboarding flags in Firebase.</div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
                  <button type="button" id="vset-replay-os-tour" class="${VSET_CLS.btnPrimary}">Replay Onboarding</button>
                  <button type="button" id="vset-replay-browser-tour" class="${VSET_CLS.btn}">Browser Tour</button>
                  <button type="button" id="vset-reset-all-onboarding" class="${VSET_CLS.btnDanger}">Reset All</button>
                </div>
              </div>
            </div>
          </div>

          ${(() => {
            // Pull live boot & cache telemetry so you can actually see if _rev cache hit or hit Firebase.
            const report = store.getState('system.bootReport');
            const tel = firebaseSync.getLastSyncTelemetry?.() || { source: 'idle', rev: 0, bytes: 0 };
            const health = cacheManager.inspectHealth();
            const sourceLabels = {
              cache: 'Local Cache Hit (0 full cloud reads)',
              'offline-cache': 'Offline Local Cache',
              cloud: 'Synced from Firebase Cloud',
              guest: 'Guest Session (local only)',
              error: 'Cloud Unavailable (local fallback)',
              idle: 'Not synced yet'
            };
            const sourceText = sourceLabels[tel.source] || tel.source;
            const cacheKb = (health.totalBytes / 1024).toFixed(1);
            const revText = tel.rev ? new Date(tel.rev).toLocaleString() : 'None';
            const checks = Array.isArray(report?.tasks) ? report.tasks : [];
            const statusClass = (st) =>
              st === 'ok' ? 'text-emerald-400'
              : st === 'warn' ? 'text-amber-400'
              : st === 'fail' ? 'text-rose-400'
              : 'text-vault-muted';
            return `
          <div class="${VSET_CLS.group}" data-search="boot diagnostics cache firebase sync rev telemetry clear refresh compact codec">
            <div class="${VSET_CLS.groupLabel}">Boot &amp; Cache Diagnostics</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Cloud Sync &amp; Local Cache</div>
                  <div class="${VSET_CLS.rowDesc} tabular-nums">
                    ${escapeHtml(sourceText)} · ${health.vaultCacheEntries} cached (${cacheKb} KB) · Rev: ${escapeHtml(revText)}
                  </div>
                </div>
                <div class="flex items-center gap-2 flex-wrap justify-end">
                  <button type="button" id="vset-force-cloud-pull" class="${VSET_CLS.btnPrimary}">Force Cloud Refresh</button>
                  <button type="button" id="vset-clear-local-cache" class="${VSET_CLS.btnDanger}">Clear Cache</button>
                </div>
              </div>
              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Last Boot Sequence${report ? ` (${report.completed}/${report.total} checks in ${report.bootMs}ms)` : ''}</div>
                  <div class="${VSET_CLS.rowDesc}">Real wall-clock timings from BootRunner on this session.</div>
                </div>
                ${checks.length ? `
                  <div class="w-full rounded-lg border border-vault-border-subtle bg-black/20 px-3 py-2 font-mono text-[11px] flex flex-col gap-1">
                    ${checks.map((c) => `
                      <div class="flex items-center justify-between gap-2 min-w-0">
                        <span class="truncate text-vault-text">${escapeHtml(c.label)}${c.detail ? ` <span class="text-vault-muted">· ${escapeHtml(c.detail)}</span>` : ''}</span>
                        <span class="shrink-0 tabular-nums ${statusClass(c.status)}">${typeof c.durationMs === 'number' ? `${c.durationMs}ms ` : ''}[${String(c.status || 'ok').toUpperCase()}]</span>
                      </div>
                    `).join('')}
                  </div>
                ` : '<div class="text-xs text-vault-muted">No boot report recorded for this session.</div>'}
              </div>
            </div>
          </div>`;
          })()}
        `;
}
