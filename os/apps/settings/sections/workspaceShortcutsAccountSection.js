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
import { escapeHtml, renderSwitch } from '../constants.js';

export function buildWorkspaceSection(s, state) {
        const isCustomTab = s.tabAppearancePreset === 'custom';
        return `
          <div class="vset-header">
            <h2>Workspace &amp; Focus</h2>
            <p>Customize how this browser tab appears in your tab bar, or set up a keyboard shortcut to jump to another workspace.</p>
          </div>

          <div class="vset-group" data-search="tab appearance label title favicon google docs classroom canvas wikipedia focus">
            <div class="vset-group-label">Tab Appearance</div>
            <div class="vset-panel">
              <div class="vset-row vset-row--stack">
                <div class="vset-row-info">
                  <div class="vset-row-title">Browser Tab Label &amp; Icon</div>
                  <div class="vset-row-desc">Choose a clean preset or custom title and favicon for this browser tab.</div>
                </div>
                <div class="vset-accent-row">
                  ${TAB_APPEARANCE_PRESETS.map(p => `
                    <button type="button" class="vset-accent-chip ${s.tabAppearancePreset === p.id ? 'active' : ''}" data-tab-preset-id="${p.id}">
                      <span>${p.name}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
              ${isCustomTab ? `
                <div class="vset-row vset-row--stack">
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                    <div>
                      <label style="font-size:11px;font-weight:600;color:var(--vault-text-secondary);display:block;margin-bottom:4px;">Custom Tab Title</label>
                      <input type="text" id="vset-tab-title" class="vset-input" style="width:100%;box-sizing:border-box;" placeholder="e.g. Study Notes" value="${escapeHtml(s.tabAppearanceTitle || '')}">
                    </div>
                    <div>
                      <label style="font-size:11px;font-weight:600;color:var(--vault-text-secondary);display:block;margin-bottom:4px;">Custom Favicon URL (optional)</label>
                      <input type="url" id="vset-tab-icon" class="vset-input" style="width:100%;box-sizing:border-box;" placeholder="https://..." value="${escapeHtml(s.tabAppearanceIcon || '')}">
                    </div>
                  </div>
                  <div style="display:flex;align-items:center;gap:10px;">
                    <button type="button" id="vset-tab-save" class="vset-btn vset-btn--primary">Apply Custom Style</button>
                    <span id="vset-tab-msg" class="vset-status-msg" style="margin:0;"></span>
                  </div>
                </div>
              ` : ''}
            </div>
          </div>

          <div class="vset-group" data-search="quick switch shortcut workspace redirect url focus hotkey">
            <div class="vset-group-label">Quick Workspace Switch</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Enable Quick Switch Shortcut</div>
                  <div class="vset-row-desc">Pressing your assigned key immediately opens your destination URL in this tab.</div>
                </div>
                ${renderSwitch('vset-quickswitch-enabled', Boolean(s.quickSwitchEnabled), 'Enable Quick Switch Shortcut')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Assigned Shortcut</div>
                  <div class="vset-row-desc">Click Record Key and press any key or combo (e.g. Backquote, Escape, Shift+X).</div>
                </div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="vset-mono-val" id="vset-quickswitch-combo-label" style="padding:5px 10px;border-radius:6px;background:var(--vault-bg-secondary);border:1px solid var(--vault-border-default);">${escapeHtml(formatComboLabel(s.quickSwitchCombo || 'Backquote'))}</span>
                  <button type="button" id="vset-quickswitch-record" class="vset-btn ${state.recordingQuickSwitch ? 'vset-btn--recording' : ''}">
                    ${getUiIconSvg('keyboard', { size: 14 })}
                    <span>${state.recordingQuickSwitch ? 'Press a key...' : 'Record Key'}</span>
                  </button>
                </div>
              </div>
              <div class="vset-row vset-row--stack">
                <div class="vset-row-info">
                  <div class="vset-row-title">Destination URL</div>
                  <div class="vset-row-desc">Must start with https:// or http:// (defaults to Google Classroom).</div>
                </div>
                <div style="display:flex;gap:8px;">
                  <input type="url" id="vset-quickswitch-url" class="vset-input" style="flex:1;" value="${escapeHtml(s.quickSwitchUrl || 'https://classroom.google.com')}">
                  <button type="button" id="vset-quickswitch-save-url" class="vset-btn vset-btn--primary">Save URL</button>
                  <button type="button" id="vset-quickswitch-test" class="vset-btn" title="Opens destination URL in this tab">Test Switch</button>
                </div>
                <div id="vset-quickswitch-msg" class="vset-status-msg"></div>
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
          <div class="vset-header">
            <h2>Keyboard Shortcuts</h2>
            <p>Global VaultOS keybindings automatically relay out of proxied Vault Browser tabs, Web Apps, and same-origin frames. Click any binding to record a new key combo.</p>
          </div>

          <div class="vset-group" data-search="keyboard shortcuts keybinder reset defaults iframe relay">
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Cross-Iframe Shortcut Relay</div>
                  <div class="vset-row-desc">Active for Vault Browser Compatibility tabs, standalone Web Apps, and local frames. External third-party iframes also include a slim top Focus-Escape Strip.</div>
                  ${state.shortcutStatusMsg ? `<div class="vset-kbd-conflict">${escapeHtml(state.shortcutStatusMsg)}</div>` : ''}
                </div>
                <button type="button" id="vset-shortcuts-reset-all" class="vset-btn">Reset All Defaults</button>
              </div>
            </div>
          </div>

          ${categories.map((cat) => `
            <div class="vset-group" data-search="keyboard shortcut ${escapeHtml(cat.toLowerCase())} ${byCat.get(cat).map(d => d.label.toLowerCase()).join(' ')}">
              <div class="vset-group-label">${escapeHtml(cat)}</div>
              <div class="vset-panel">
                ${byCat.get(cat).map((def) => {
                  const isRec = state.recordingShortcutId === def.id;
                  return `
                    <div class="vset-row">
                      <div class="vset-row-info">
                        <div class="vset-row-title">${escapeHtml(def.label)}</div>
                        <div class="vset-row-desc">${escapeHtml(def.description)}</div>
                      </div>
                      <div class="vset-kbd-controls">
                        <button type="button" class="vset-kbd-btn ${def.isCustom ? 'is-custom' : ''} ${isRec ? 'is-recording' : ''}" data-shortcut-bind="${escapeHtml(def.id)}" title="Click and press a key combination (Esc to cancel)">
                          ${isRec ? 'Press keys...' : escapeHtml(formatComboLabel(def.combo))}
                        </button>
                        ${def.isCustom ? `<button type="button" class="vset-btn" data-shortcut-reset="${escapeHtml(def.id)}" style="padding:5px 9px;font-size:11px;">Reset</button>` : ''}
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
        <div class="vset-header">
          <h2>Account &amp; Backup</h2>
          <p>Cloud profile sync, Lock Screen, Setup Wizard rerun, JSON backup/import, and safe resets.</p>
        </div>

        <div class="vset-group" data-search="account profile sign in sign out lock screen cloud sync guest">
          <div class="vset-group-label">Session &amp; Security</div>
          <div class="vset-panel">
            <div class="vset-row">
              <div class="vset-flex-row">
                <div class="vset-avatar-slot">${getAvatarSvg(session.avatar || 'av_cipher', { size: 46, frame: session.avatarFrame || 'none' })}</div>
                <div class="vset-row-info">
                  <div class="vset-row-title" id="vset-acc-name"></div>
                  <div class="vset-row-desc" id="vset-acc-email"></div>
                </div>
              </div>
              <div class="vset-btn-group">
                <button type="button" id="vset-edit-avatar" class="vset-btn">
                  ${getUiIconSvg('palette', { size: 13 })}
                  <span>Edit Picture</span>
                </button>
                <button type="button" id="vset-lock-now" class="vset-btn">
                  ${getUiIconSvg('lock', { size: 13 })}
                  <span>Lock Screen</span>
                </button>
                ${isLoggedIn
                  ? `<button type="button" id="vset-signout-btn" class="vset-btn vset-btn--danger">Sign Out</button>`
                  : `<button type="button" id="vset-signin-btn" class="vset-btn vset-btn--primary">Sign In to Sync</button>`}
              </div>
            </div>
            <div class="vset-row">
              <div class="vset-row-info">
                <div class="vset-row-title">Device Onboarding</div>
                <div class="vset-row-desc">Replay setup &amp; live tour for this device (${deviceModeManager.getDeviceBucket() === 'mobile' ? (deviceModeManager.isTablet() ? 'iPadOS' : 'Mobile') : 'Desktop'}), or reset all synced onboarding flags.</div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
                <button type="button" id="vset-rerun-setup" class="vset-btn vset-btn--primary">Replay Onboarding</button>
                <button type="button" id="vset-reset-all-onboarding-acc" class="vset-btn vset-btn--danger">Reset All</button>
              </div>
            </div>
          </div>
        </div>

        <div class="vset-group" data-search="export import json backup restore settings file">
          <div class="vset-group-label">Backup &amp; Portability</div>
          <div class="vset-panel">
            <div class="vset-row">
              <div class="vset-row-info">
                <div class="vset-row-title">Export / Import Settings JSON</div>
                <div class="vset-row-desc">Download your entire VaultOS config as a portable JSON file or restore one from another machine.</div>
              </div>
              <div style="display:flex;gap:8px;">
                <button type="button" id="vset-export-btn" class="vset-btn">
                  ${getUiIconSvg('download', { size: 13 })}
                  <span>Export JSON</span>
                </button>
                <button type="button" id="vset-import-btn" class="vset-btn">
                  ${getUiIconSvg('upload', { size: 13 })}
                  <span>Import JSON</span>
                </button>
                <input type="file" id="vset-import-file" accept=".json,application/json" style="display:none;">
              </div>
            </div>
            <div class="vset-row" id="vset-import-status-row" style="display:none;padding-top:0;">
              <div id="vset-import-status" class="vset-status-msg" style="margin:0;"></div>
            </div>
          </div>
        </div>

        <div class="vset-group" data-search="legal terms privacy policy">
          <div class="vset-group-label">Legal &amp; Privacy</div>
          <div class="vset-panel">
            <div class="vset-row">
              <div class="vset-row-info">
                <div class="vset-row-title">Terms &amp; Privacy Policy</div>
                <div class="vset-row-desc">Review how VaultOS stores local preferences and Firebase account data.</div>
              </div>
              <div style="display:flex;align-items:center;gap:10px;">
                <button type="button" id="vset-legal-btn" class="vset-btn">View Terms</button>
                <a href="terms.html" target="_blank" rel="noopener noreferrer" style="font-size:12px;color:var(--vault-accent-light);text-decoration:underline;">Full Page</a>
              </div>
            </div>
          </div>
        </div>

        <div class="vset-group" data-search="reset defaults factory wipe clear danger">
          <div class="vset-group-label">Reset Zone</div>
          <div class="vset-panel" style="border-color:rgba(239,68,68,0.28);">
            <div class="vset-row">
              <div class="vset-row-info">
                <div class="vset-row-title">Reset Settings Only</div>
                <div class="vset-row-desc">Restores theme, dock, workspace, and startup preferences to defaults without deleting your VirtualFS files.</div>
              </div>
              <button type="button" id="vset-reset-settings-btn" class="vset-btn">Reset Settings</button>
            </div>
            <div class="vset-row">
              <div class="vset-row-info">
                <div class="vset-row-title" style="color:#f87171;">Factory Reset WebOS</div>
                <div class="vset-row-desc">Nuclear option: wipes all virtual files, local settings, and reloads VaultOS from scratch.</div>
              </div>
              <button type="button" id="vset-factory-reset-btn" class="vset-btn vset-btn--danger">Factory Reset</button>
            </div>
          </div>
        </div>
      `;
}
