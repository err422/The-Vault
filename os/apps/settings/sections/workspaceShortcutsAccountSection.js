import settingsManager, {
  TAB_APPEARANCE_PRESETS,
  formatComboLabel
} from '../../../core/SettingsManager.js';
import store from '../../../core/Store.js';
import deviceModeManager from '../../../core/DeviceModeManager.js';
import { VAULTOS_VERSION, VAULTOS_RELEASE_DATE } from '../../../core/Version.js';
import firebaseSync from '../../../services/FirebaseSync.js';
import shortcutManager from '../../../core/ShortcutManager.js';
import { getUiIconSvg, getAvatarSvg } from '../../../ui/IconRegistry.js';
import {
  DEFAULT_GOOGLE_SITES_URL,
  DEFAULT_REDIRECT_URL,
  PANIC_DESTINATION_PRESETS,
  REDIRECT_DESTINATION_PRESETS,
  isTouchPreferredDevice,
  buildAboutBlankBookmarklet,
  syncSettingsToPrebootStorage
} from '../../../core/cloakEngine.js';
import { escapeHtml, renderSwitch, VSET_CLS } from '../constants.js';

export function buildWorkspaceSection(s, state) {
        const isCustomTab = s.tabAppearancePreset === 'custom';
        const abMode = s.aboutBlankMode || 'normal';
        const isTouch = isTouchPreferredDevice();
        const redirectUrl = s.aboutBlankRedirectUrl || DEFAULT_REDIRECT_URL;
        const sitesUrl = s.googleSitesUrl || DEFAULT_GOOGLE_SITES_URL;
        const panicUrl = s.quickSwitchUrl || DEFAULT_REDIRECT_URL;
        const decoyMode = s.decoyMode === 'graphing' ? 'graphing' : 'docs';
        const decoyCombo = shortcutManager.getCombo('system.decoy') || 'Ctrl+Shift+D';
        const bookmarkletHref = buildAboutBlankBookmarklet(syncSettingsToPrebootStorage(s));

        return `
          <div class="${VSET_CLS.header}">
            <h2 class="${VSET_CLS.headerH2}">Privacy &amp; Cloak</h2>
            <p class="${VSET_CLS.headerP}">Disguise this browser tab, launch in about:blank or standalone launchers, protect against accidental tab close, and configure your Quick Switch panic hotkey.</p>
          </div>

          <div class="${VSET_CLS.group}" data-search="tab cloak appearance disguise title favicon google docs classroom drive slides canvas schoology clever khan academy gmail calendar search custom">
            <div class="${VSET_CLS.groupLabel}">Tab Cloak</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Browser Tab Disguise &amp; Favicon</div>
                  <div class="${VSET_CLS.rowDesc}">Applies immediately and saves locally so returning visits cloak in &lt;head&gt; before first paint.</div>
                </div>
                <div class="${VSET_CLS.accentRow}">
                  ${TAB_APPEARANCE_PRESETS.map(p => `
                    <button type="button" class="${VSET_CLS.accentChip} ${s.tabAppearancePreset === p.id ? 'active' : ''}" data-tab-preset-id="${p.id}">
                      ${p.icon ? `<img src="${escapeHtml(p.icon)}" alt="" style="width:14px;height:14px;border-radius:3px;object-fit:contain;flex-shrink:0;">` : ''}
                      <span>${escapeHtml(p.shortName || p.name)}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
              ${isCustomTab ? `
                <div class="${VSET_CLS.rowStack}">
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                    <div>
                      <label style="font-size:11px;font-weight:600;color:var(--vault-text-secondary);display:block;margin-bottom:4px;">Custom Tab Title</label>
                      <input type="text" id="vset-tab-title" class="${VSET_CLS.input}" style="width:100%;box-sizing:border-box;" placeholder="e.g. Biology Notes - Docs" value="${escapeHtml(s.tabAppearanceTitle || '')}">
                    </div>
                    <div>
                      <label style="font-size:11px;font-weight:600;color:var(--vault-text-secondary);display:block;margin-bottom:4px;">Website or Favicon URL (auto-fetches icon)</label>
                      <input type="text" id="vset-tab-icon" class="${VSET_CLS.input}" style="width:100%;box-sizing:border-box;" placeholder="desmos.com or https://.../icon.png" value="${escapeHtml(s.tabAppearanceIcon || '')}">
                    </div>
                  </div>
                  <div style="display:flex;align-items:center;gap:10px;">
                    <button type="button" id="vset-tab-save" class="${VSET_CLS.btnPrimary}">Apply Custom Cloak</button>
                    <span id="vset-tab-msg" class="${VSET_CLS.statusMsg}" style="margin:0;"></span>
                  </div>
                </div>
              ` : ''}
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="about blank launcher blob url download local html google sites mirror redirect popup preboot gate">
            <div class="${VSET_CLS.groupLabel}">about:blank &amp; Alternative Launchers</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Default Launch Mode ${isTouch ? '<span style="font-size:10.5px;font-family:var(--vault-font-mono);color:#fbbf24;margin-left:6px;">Desktop-best</span>' : ''}</div>
                  <div class="${VSET_CLS.rowDesc}">Normal stays in this tab, Manual keeps 1-click launchers handy, and Auto-Launch opens an about:blank tab on visit.</div>
                </div>
                <div class="${VSET_CLS.segmented}">
                  <button type="button" class="${VSET_CLS.segBtn} ${abMode === 'normal' ? 'active' : ''}" data-ab-mode="normal">Normal</button>
                  <button type="button" class="${VSET_CLS.segBtn} ${abMode === 'manual' ? 'active' : ''}" data-ab-mode="manual">Manual</button>
                  <button type="button" class="${VSET_CLS.segBtn} ${abMode === 'auto' ? 'active' : ''}" data-ab-mode="auto">Auto</button>
                </div>
              </div>

              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Quick Launch &amp; Offline File</div>
                  <div class="${VSET_CLS.rowDesc}">Pop VaultOS into a cloaked tab right now, download a standalone local .html launcher, or open the Google Sites mirror.</div>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:8px;">
                  <button type="button" id="vset-launch-aboutblank" class="${VSET_CLS.btnPrimary}">Launch about:blank</button>
                  <button type="button" id="vset-launch-blob" class="${VSET_CLS.btn}">Open Blob Tab</button>
                  <button type="button" id="vset-download-local-html" class="${VSET_CLS.btn}">
                    ${getUiIconSvg('download', { size: 13 })}
                    <span>Download Local .html</span>
                  </button>
                  <button type="button" id="vset-open-google-sites" class="${VSET_CLS.btn}">
                    ${getUiIconSvg('external', { size: 12 })}
                    <span>Google Sites Mirror</span>
                  </button>
                </div>
                <div id="vset-cloak-launch-msg" class="${VSET_CLS.statusMsg}" style="margin:0;"></div>
              </div>

              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Redirect Original Tab After Launch</div>
                  <div class="${VSET_CLS.rowDesc}">Where this tab navigates after opening an about:blank or Blob cloaked tab.</div>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:6px;">
                  ${REDIRECT_DESTINATION_PRESETS.map(p => `
                    <button type="button" class="${VSET_CLS.accentChip} ${redirectUrl === p.url ? 'active' : ''}" data-ab-redirect-preset="${escapeHtml(p.url)}">${escapeHtml(p.label)}</button>
                  `).join('')}
                </div>
                <div style="display:flex;gap:8px;">
                  <input type="url" id="vset-ab-redirect-url" class="${VSET_CLS.input}" style="flex:1;" value="${escapeHtml(redirectUrl)}">
                  <button type="button" id="vset-ab-redirect-save" class="${VSET_CLS.btn}">Save Redirect</button>
                </div>
              </div>

              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Google Sites Mirror URL</div>
                  <div class="${VSET_CLS.rowDesc}">Default mirror link used across the Pre-Boot Gate, Control Center, and Lock Screen.</div>
                </div>
                <div style="display:flex;gap:8px;">
                  <input type="url" id="vset-google-sites-url" class="${VSET_CLS.input}" style="flex:1;" value="${escapeHtml(sitesUrl)}">
                  <button type="button" id="vset-google-sites-save" class="${VSET_CLS.btn}">Save</button>
                  <button type="button" id="vset-google-sites-copy" class="${VSET_CLS.btn}">Copy</button>
                </div>
              </div>

              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">One-Click about:blank Bookmarklet</div>
                  <div class="${VSET_CLS.rowDesc}">Drag the button onto your browser bookmarks bar (or copy the code) to open VaultOS cloaked from any page.</div>
                </div>
                <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                  <a id="vset-bookmarklet-drag" href="${escapeHtml(bookmarkletHref)}" draggable="true" class="${VSET_CLS.btnPrimary}" style="text-decoration:none;cursor:grab;" title="Drag this button onto your bookmarks bar">Study Portal</a>
                  <button type="button" id="vset-bookmarklet-copy" class="${VSET_CLS.btn}">Copy Code</button>
                </div>
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="boss key decoy screen google docs essay graphing calculator panic mute freeze">
            <div class="${VSET_CLS.groupLabel}">Boss Key Decoy Screen &amp; Panic Freeze</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Active Decoy Overlay</div>
                  <div class="${VSET_CLS.rowDesc}">Press <code style="font-family:var(--vault-font-mono);">${escapeHtml(formatComboLabel(decoyCombo))}</code> to instantly mute audio, freeze open windows, and show your disguise. Press again or click the top-right corner badge to return.</div>
                </div>
                <div class="${VSET_CLS.segmented}">
                  <button type="button" class="${VSET_CLS.segBtn} ${decoyMode === 'docs' ? 'active' : ''}" data-decoy-mode="docs">Google Docs</button>
                  <button type="button" class="${VSET_CLS.segBtn} ${decoyMode === 'graphing' ? 'active' : ''}" data-decoy-mode="graphing">Graphing Calc</button>
                </div>
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Test Decoy Overlay Now</div>
                  <div class="${VSET_CLS.rowDesc}">Previews your chosen overlay without losing any open games, notes, or tabs.</div>
                </div>
                <div style="display:flex;gap:8px;">
                  <button type="button" id="vset-test-decoy-docs" class="${VSET_CLS.btn}">Preview Docs</button>
                  <button type="button" id="vset-test-decoy-graph" class="${VSET_CLS.btn}">Preview Calc</button>
                </div>
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="anti close protection confirm before closing sync cloak firebase preboot setup gate rerun">
            <div class="${VSET_CLS.groupLabel}">Tab Protection &amp; Pre-Boot Gate</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Anti-Close Protection</div>
                  <div class="${VSET_CLS.rowDesc}">Shows a browser confirmation dialog before closing this tab to prevent accidental exits.</div>
                </div>
                ${renderSwitch('vset-anticlose-enabled', Boolean(s.antiCloseEnabled), 'Anti-Close Protection')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Sync Cloak &amp; Launch Settings to Account</div>
                  <div class="${VSET_CLS.rowDesc}">Device-local by default. Turn on to sync tab cloak, panic key, and launcher settings to your Firebase account.</div>
                </div>
                ${renderSwitch('vset-cloak-sync-account', Boolean(s.cloakSyncToAccount), 'Sync Cloak to Account')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Pre-Boot Setup Gate</div>
                  <div class="${VSET_CLS.rowDesc}">Re-open the 3-step pre-boot setup screen (also accessible anytime via <code style="font-family:var(--vault-font-mono);">?setup=1</code>).</div>
                </div>
                <button type="button" id="vset-rerun-preboot-gate" class="${VSET_CLS.btn}">Re-run Setup Gate</button>
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="quick switch panic key shortcut workspace redirect url focus hotkey classroom docs canvas drive">
            <div class="${VSET_CLS.groupLabel}">Quick Switch Panic Key</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Enable Panic Key Shortcut</div>
                  <div class="${VSET_CLS.rowDesc}">Pressing your assigned key immediately replaces this tab with your destination URL.</div>
                </div>
                ${renderSwitch('vset-quickswitch-enabled', Boolean(s.quickSwitchEnabled), 'Enable Quick Switch Shortcut')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Assigned Shortcut</div>
                  <div class="${VSET_CLS.rowDesc}">Click Record Key and press any key or combo (e.g. Shift+Esc, Backquote, Shift+X).</div>
                </div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="${VSET_CLS.monoVal}" id="vset-quickswitch-combo-label" style="padding:5px 10px;border-radius:6px;background:var(--vault-bg-secondary);border:1px solid var(--vault-border-default);">${escapeHtml(formatComboLabel(s.quickSwitchCombo || 'Shift+Escape'))}</span>
                  <button type="button" id="vset-quickswitch-record" class="${state.recordingQuickSwitch ? VSET_CLS.btnRecording : VSET_CLS.btn}">
                    ${getUiIconSvg('keyboard', { size: 14 })}
                    <span>${state.recordingQuickSwitch ? 'Press a key...' : 'Record Key'}</span>
                  </button>
                </div>
              </div>
              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Panic Destination URL</div>
                  <div class="${VSET_CLS.rowDesc}">Quick-pick a study site or enter any custom https:// URL.</div>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:6px;">
                  ${PANIC_DESTINATION_PRESETS.map(p => `
                    <button type="button" class="${VSET_CLS.accentChip} ${panicUrl === p.url ? 'active' : ''}" data-panic-dest-preset="${escapeHtml(p.url)}">${escapeHtml(p.label)}</button>
                  `).join('')}
                </div>
                <div style="display:flex;gap:8px;">
                  <input type="url" id="vset-quickswitch-url" class="${VSET_CLS.input}" style="flex:1;" value="${escapeHtml(panicUrl)}">
                  <button type="button" id="vset-quickswitch-save-url" class="${VSET_CLS.btnPrimary}">Save URL</button>
                  <button type="button" id="vset-quickswitch-test" class="${VSET_CLS.btn}" title="Opens destination URL in this tab">Test Switch</button>
                </div>
                <div id="vset-quickswitch-msg" class="${VSET_CLS.statusMsg}"></div>
              </div>
            </div>
          </div>
        `;
}

export function buildShortcutsSection(s, state) {
        const defs = shortcutManager.getDefinitions();
        const categories = [];
        const byCat = new Map();
        for (const def of defs) {
          if (!byCat.has(def.category)) {
            byCat.set(def.category, []);
            categories.push(def.category);
          }
          byCat.get(def.category).push(def);
        }
        return `
          <div class="${VSET_CLS.header}">
            <h2 class="${VSET_CLS.headerH2}">Keyboard Shortcuts</h2>
            <p class="${VSET_CLS.headerP}">Global VaultOS keybindings automatically relay out of proxied Vault Browser tabs, Web Apps, and same-origin frames. Click any binding to record a new key combo.</p>
          </div>

          <div class="${VSET_CLS.group}" data-search="keyboard shortcuts keybinder reset defaults iframe relay">
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Cross-Iframe Shortcut Relay</div>
                  <div class="${VSET_CLS.rowDesc}">Active for Vault Browser Compatibility tabs, standalone Web Apps, and local frames. External third-party iframes also include a slim top Focus-Escape Strip.</div>
                  ${state.shortcutStatusMsg ? `<div class="${VSET_CLS.kbdConflict}">${escapeHtml(state.shortcutStatusMsg)}</div>` : ''}
                </div>
                <button type="button" id="vset-shortcuts-reset-all" class="${VSET_CLS.btn}">Reset All Defaults</button>
              </div>
            </div>
          </div>

          ${categories.map((cat) => `
            <div class="${VSET_CLS.group}" data-search="keyboard shortcut ${escapeHtml(cat.toLowerCase())} ${byCat.get(cat).map(d => d.label.toLowerCase()).join(' ')}">
              <div class="${VSET_CLS.groupLabel}">${escapeHtml(cat)}</div>
              <div class="${VSET_CLS.panel}">
                ${byCat.get(cat).map((def) => {
                  const isRec = state.recordingShortcutId === def.id;
                  return `
                    <div class="${VSET_CLS.row}">
                      <div class="${VSET_CLS.rowInfo}">
                        <div class="${VSET_CLS.rowTitle}">${escapeHtml(def.label)}</div>
                        <div class="${VSET_CLS.rowDesc}">${escapeHtml(def.description)}</div>
                      </div>
                      <div class="${VSET_CLS.kbdControls}">
                        <button type="button" class="${VSET_CLS.kbdBtn} ${def.isCustom ? 'is-custom' : ''} ${isRec ? 'is-recording' : ''}" data-shortcut-bind="${escapeHtml(def.id)}" title="Click and press a key combination (Esc to cancel)">
                          ${isRec ? 'Press keys...' : escapeHtml(formatComboLabel(def.combo))}
                        </button>
                        ${def.isCustom ? `<button type="button" class="${VSET_CLS.btn}" data-shortcut-reset="${escapeHtml(def.id)}" style="padding:5px 9px;font-size:11px;">Reset</button>` : ''}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `).join('')}
        `;
      }

export function buildAccountSection(s) {
      // Account & Backup
      const session = store.getState('session') || {};
      const isLoggedIn = Boolean(session.isLoggedIn);
      return `
        <div class="${VSET_CLS.header}">
          <h2 class="${VSET_CLS.headerH2}">Account &amp; Backup</h2>
          <p class="${VSET_CLS.headerP}">Cloud profile sync, Lock Screen, Setup Wizard rerun, JSON backup/import, and safe resets.</p>
        </div>

        <div class="${VSET_CLS.group}" data-search="account profile sign in sign out lock screen cloud sync guest">
          <div class="${VSET_CLS.groupLabel}">Session &amp; Security</div>
          <div class="${VSET_CLS.panel}">
            <div class="${VSET_CLS.row}">
              <div class="${VSET_CLS.flexRow}">
                <div class="${VSET_CLS.avatarSlot}">${getAvatarSvg(session.avatar || 'av_cipher', { size: 46, frame: session.avatarFrame || 'none' })}</div>
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}" id="vset-acc-name"></div>
                  <div class="${VSET_CLS.rowDesc}" id="vset-acc-email"></div>
                </div>
              </div>
              <div class="${VSET_CLS.btnGroup}">
                <button type="button" id="vset-edit-avatar" class="${VSET_CLS.btn}">
                  ${getUiIconSvg('palette', { size: 13 })}
                  <span>Edit Picture</span>
                </button>
                <button type="button" id="vset-lock-now" class="${VSET_CLS.btn}">
                  ${getUiIconSvg('lock', { size: 13 })}
                  <span>Lock Screen</span>
                </button>
                ${isLoggedIn
                  ? `<button type="button" id="vset-signout-btn" class="${VSET_CLS.btnDanger}">Sign Out</button>`
                  : `<button type="button" id="vset-signin-btn" class="${VSET_CLS.btnPrimary}">Sign In to Sync</button>`}
              </div>
            </div>
            <div class="${VSET_CLS.row}">
              <div class="${VSET_CLS.rowInfo}">
                <div class="${VSET_CLS.rowTitle}">Device Onboarding</div>
                <div class="${VSET_CLS.rowDesc}">Replay setup &amp; live tour for this device (${deviceModeManager.getDeviceBucket() === 'mobile' ? (deviceModeManager.isTablet() ? 'iPadOS' : 'Mobile') : 'Desktop'}), or reset all synced onboarding flags.</div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
                <button type="button" id="vset-rerun-setup" class="${VSET_CLS.btnPrimary}">Replay Onboarding</button>
                <button type="button" id="vset-reset-all-onboarding-acc" class="${VSET_CLS.btnDanger}">Reset All</button>
              </div>
            </div>
          </div>
        </div>

        <div class="${VSET_CLS.group}" data-search="export import json backup restore settings file">
          <div class="${VSET_CLS.groupLabel}">Backup &amp; Portability</div>
          <div class="${VSET_CLS.panel}">
            <div class="${VSET_CLS.row}">
              <div class="${VSET_CLS.rowInfo}">
                <div class="${VSET_CLS.rowTitle}">Export / Import Settings JSON</div>
                <div class="${VSET_CLS.rowDesc}">Download your entire VaultOS config as a portable JSON file or restore one from another machine.</div>
              </div>
              <div style="display:flex;gap:8px;">
                <button type="button" id="vset-export-btn" class="${VSET_CLS.btn}">
                  ${getUiIconSvg('download', { size: 13 })}
                  <span>Export JSON</span>
                </button>
                <button type="button" id="vset-import-btn" class="${VSET_CLS.btn}">
                  ${getUiIconSvg('upload', { size: 13 })}
                  <span>Import JSON</span>
                </button>
                <input type="file" id="vset-import-file" accept=".json,application/json" style="display:none;">
              </div>
            </div>
            <div class="${VSET_CLS.row}" id="vset-import-status-row" style="display:none;padding-top:0;">
              <div id="vset-import-status" class="${VSET_CLS.statusMsg}" style="margin:0;"></div>
            </div>
          </div>
        </div>

        <div class="${VSET_CLS.group}" data-search="legal terms privacy policy">
          <div class="${VSET_CLS.groupLabel}">Legal &amp; Privacy</div>
          <div class="${VSET_CLS.panel}">
            <div class="${VSET_CLS.row}">
              <div class="${VSET_CLS.rowInfo}">
                <div class="${VSET_CLS.rowTitle}">Terms &amp; Privacy Policy</div>
                <div class="${VSET_CLS.rowDesc}">Review how VaultOS stores local preferences and Firebase account data.</div>
              </div>
              <div style="display:flex;align-items:center;gap:10px;">
                <button type="button" id="vset-legal-btn" class="${VSET_CLS.btn}">View Terms</button>
                <a href="terms.html" target="_blank" rel="noopener noreferrer" style="font-size:12px;color:var(--vault-accent-light);text-decoration:underline;">Full Page</a>
              </div>
            </div>
          </div>
        </div>

        <div class="${VSET_CLS.group}" data-search="reset defaults factory wipe clear danger">
          <div class="${VSET_CLS.groupLabel}">Reset Zone</div>
          <div class="${VSET_CLS.panel}" style="border-color:rgba(239,68,68,0.28);">
            <div class="${VSET_CLS.row}">
              <div class="${VSET_CLS.rowInfo}">
                <div class="${VSET_CLS.rowTitle}">Reset Settings Only</div>
                <div class="${VSET_CLS.rowDesc}">Restores theme, dock, workspace, and startup preferences to defaults without deleting your VirtualFS files.</div>
              </div>
              <button type="button" id="vset-reset-settings-btn" class="${VSET_CLS.btn}">Reset Settings</button>
            </div>
            <div class="${VSET_CLS.row}">
              <div class="${VSET_CLS.rowInfo}">
                <div class="${VSET_CLS.rowTitle}" style="color:#f87171;">Factory Reset WebOS</div>
                <div class="${VSET_CLS.rowDesc}">Nuclear option: wipes all virtual files, local settings, and reloads VaultOS from scratch.</div>
              </div>
              <button type="button" id="vset-factory-reset-btn" class="${VSET_CLS.btnDanger}">Factory Reset</button>
            </div>
          </div>
        </div>
      `;
}
