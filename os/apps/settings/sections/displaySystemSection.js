import deviceModeManager from '../../../core/DeviceModeManager.js';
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
            <div class="${VSET_CLS.groupLabel}">Personality &amp; Study Focus</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Study Mode</div>
                  <div class="${VSET_CLS.rowDesc}">One-click distraction blocker that hides Activity Hub and UGS Hub across your Desktop, Dock, and Launcher without removing your pins.</div>
                </div>
                ${renderSwitch('vset-study-mode', Boolean(s.studyMode), 'Study Mode')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Serious Mode</div>
                  <div class="${VSET_CLS.rowDesc}">Swap playful VaultOS quips across the Browser New Tab, Lock Screen, Boot screen, Desktop, and loading screens for calm professional copy. Great for teachers or demos.</div>
                </div>
                ${renderSwitch('vset-serious-mode', Boolean(s.seriousMode), 'Serious Mode')}
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="boot skip animation startup apps restore open windows reload">
            <div class="${VSET_CLS.groupLabel}">Boot &amp; Startup Session</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Skip Retro Boot Animation</div>
                  <div class="${VSET_CLS.rowDesc}">Jump straight into the desktop on return visits (add ?boot=1 to the URL anytime if you miss the 1999 BIOS).</div>
                </div>
                ${renderSwitch('vset-skip-boot', Boolean(s.skipBootAnimation), 'Skip Boot Animation')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Restore Open Windows on Reload</div>
                  <div class="${VSET_CLS.rowDesc}">Remember which apps were open and reopen them in place next time you load VaultOS.</div>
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
        `;
}
