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
import { escapeHtml, renderSwitch, VSET_CLS } from '../constants.js';

export function buildWorkspaceSection(s, state) {
        const isCustomTab = s.tabAppearancePreset === 'custom';
        return `
          <div class="${VSET_CLS.header}">
            <h2 class="${VSET_CLS.headerH2}">Workspace &amp; Focus</h2>
            <p class="${VSET_CLS.headerP}">Customize how this browser tab appears in your tab bar, or set up a keyboard shortcut to jump to another workspace.</p>
          </div>

          <div class="${VSET_CLS.group}" data-search="tab appearance label title favicon google docs classroom canvas wikipedia focus">
            <div class="${VSET_CLS.groupLabel}">Tab Appearance</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Browser Tab Label &amp; Icon</div>
                  <div class="${VSET_CLS.rowDesc}">Choose a clean preset or custom title and favicon for this browser tab.</div>
                </div>
                <div class="${VSET_CLS.accentRow}">
                  ${TAB_APPEARANCE_PRESETS.map(p => `
                    <button type="button" class="${VSET_CLS.accentChip} ${s.tabAppearancePreset === p.id ? 'active' : ''}" data-tab-preset-id="${p.id}">
                      <span>${p.name}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
              ${isCustomTab ? `
                <div class="${VSET_CLS.rowStack}">
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                    <div>
                      <label style="font-size:11px;font-weight:600;color:var(--vault-text-secondary);display:block;margin-bottom:4px;">Custom Tab Title</label>
                      <input type="text" id="vset-tab-title" class="${VSET_CLS.input}" style="width:100%;box-sizing:border-box;" placeholder="e.g. Study Notes" value="${escapeHtml(s.tabAppearanceTitle || '')}">
                    </div>
                    <div>
                      <label style="font-size:11px;font-weight:600;color:var(--vault-text-secondary);display:block;margin-bottom:4px;">Custom Favicon URL (optional)</label>
                      <input type="url" id="vset-tab-icon" class="${VSET_CLS.input}" style="width:100%;box-sizing:border-box;" placeholder="https://..." value="${escapeHtml(s.tabAppearanceIcon || '')}">
                    </div>
                  </div>
                  <div style="display:flex;align-items:center;gap:10px;">
                    <button type="button" id="vset-tab-save" class="${VSET_CLS.btnPrimary}">Apply Custom Style</button>
                    <span id="vset-tab-msg" class="${VSET_CLS.statusMsg}" style="margin:0;"></span>
                  </div>
                </div>
              ` : ''}
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="quick switch shortcut workspace redirect url focus hotkey">
            <div class="${VSET_CLS.groupLabel}">Quick Workspace Switch</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Enable Quick Switch Shortcut</div>
                  <div class="${VSET_CLS.rowDesc}">Pressing your assigned key immediately opens your destination URL in this tab.</div>
                </div>
                ${renderSwitch('vset-quickswitch-enabled', Boolean(s.quickSwitchEnabled), 'Enable Quick Switch Shortcut')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Assigned Shortcut</div>
                  <div class="${VSET_CLS.rowDesc}">Click Record Key and press any key or combo (e.g. Backquote, Escape, Shift+X).</div>
                </div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="${VSET_CLS.monoVal}" id="vset-quickswitch-combo-label" style="padding:5px 10px;border-radius:6px;background:var(--vault-bg-secondary);border:1px solid var(--vault-border-default);">${escapeHtml(formatComboLabel(s.quickSwitchCombo || 'Backquote'))}</span>
                  <button type="button" id="vset-quickswitch-record" class="${state.recordingQuickSwitch ? VSET_CLS.btnRecording : VSET_CLS.btn}">
                    ${getUiIconSvg('keyboard', { size: 14 })}
                    <span>${state.recordingQuickSwitch ? 'Press a key...' : 'Record Key'}</span>
                  </button>
                </div>
              </div>
              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Destination URL</div>
                  <div class="${VSET_CLS.rowDesc}">Must start with https:// or http:// (defaults to Google Classroom).</div>
                </div>
                <div style="display:flex;gap:8px;">
                  <input type="url" id="vset-quickswitch-url" class="${VSET_CLS.input}" style="flex:1;" value="${escapeHtml(s.quickSwitchUrl || 'https://classroom.google.com')}">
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
