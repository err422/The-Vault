/**
 * ============================================================================
 *  2AM DEV JOURNAL — SettingsApp.js (VaultOS Control Center)
 *  What this does: The master control panel where EVERY single toggle, slider,
 *  color picker, and button actually does something real. Zero fake switches.
 *  Zero placebo sliders. Zero browser `confirm()` popups from 2004.
 *
 *  SECTIONS:
 *    1. Appearance      — 3 themes, custom accent hex, wallpapers, Starfield Studio,
 *                         Glass Blur slider, Font presets, UI Scale (90%–115%)
 *    2. Desktop & Dock  — Icon sizes, Snap to Grid + Tidy Up, Dock Auto-Hide,
 *                         Dock icon size slider, Hover magnification
 *    3. Display & Audio — Saved Brightness & Night Light, Top Bar Clock format,
 *                         Synthesized Web Audio UI sounds + volume, Do Not Disturb
 *    4. System & Startup— Potato Mode (FPS rescue), Reduced Motion, Window Snapping,
 *                         Auto-Fullscreen, Skip Boot Animation, Startup Apps,
 *                         Restore Open Windows, Virtual Storage, Tour Replays
 *    5. Privacy & Stealth—Tab Cloak presets + custom title/favicon, Panic Key recorder
 *    6. Account & Backup— Profile + Lock Screen, Setup Wizard rerun, JSON Export/Import,
 *                         Reset Settings vs Factory Reset (in-app confirm modal)
 *
 *  FUTURE-YOU TODO:
 *  - Maybe add per-app audio mixer sliders once we ship a real music player.
 *  - Keep the search bar indexing `data-search` attributes on every setting row!
 * ============================================================================
 * @module os/apps/SettingsApp
 */

import settingsManager, {
  THEMES,
  WALLPAPERS,
  ACCENTS,
  FONT_PRESETS,
  TAB_CLOAK_PRESETS,
  sanitizeWallpaperUrl,
  sanitizeHttpUrl,
  sanitizeHexColor,
  formatComboLabel,
  eventToKeyCombo
} from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import deviceModeManager, { SHELL_MODES } from '../core/DeviceModeManager.js';
import store from '../core/Store.js';
import appRegistry from '../core/AppRegistry.js';
import windowManager from '../core/WindowManager.js';
import notificationManager from '../core/NotificationManager.js';
import firebaseSync from '../services/FirebaseSync.js';
import OnboardingTour from '../ui/OnboardingTour.js';
import { showBrowserGuide } from '../ui/BrowserGuide.js';
import SetupWizard from '../ui/SetupWizard.js';
import { getUiIconSvg, getAvatarSvg, getAppIconSvg } from '../ui/IconRegistry.js';

const NAV_SECTIONS = [
  { id: 'appearance', label: 'Appearance', icon: 'palette' },
  { id: 'desktop',    label: 'Desktop & Dock', icon: 'monitor' },
  { id: 'display',    label: 'Display & Audio', icon: 'sliders' },
  { id: 'system',     label: 'System & Startup', icon: 'bolt' },
  { id: 'stealth',    label: 'Privacy & Stealth', icon: 'shield' },
  { id: 'account',    label: 'Account & Backup', icon: 'user' }
];

const STARTUP_APP_CHOICES = [
  { id: 'vault-hub', name: 'Vault Hub' },
  { id: 'games', name: 'Games' },
  { id: 'browser', name: 'Vault Browser' },
  { id: 'notes', name: 'Notes' },
  { id: 'terminal', name: 'Terminal' },
  { id: 'file-explorer', name: 'Files' },
  { id: 'calculator', name: 'Calculator' },
  { id: 'vault-math', name: 'VaultMath Studio' },
  { id: 'system-monitor', name: 'System Monitor' }
];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function injectSettingsStyles() {
  if (document.getElementById('vault-settings-app-styles')) return;
  const style = document.createElement('style');
  style.id = 'vault-settings-app-styles';
  style.textContent = `
    .vset-root {
      display: flex;
      height: 100%;
      background: var(--vault-bg-secondary);
      color: var(--vault-text-primary);
      font-family: var(--vault-font-sans);
      overflow: hidden;
      position: relative;
    }

    /* Sidebar */
    .vset-sidebar {
      width: 224px;
      flex-shrink: 0;
      background: var(--vault-bg-tertiary);
      border-right: 1px solid var(--vault-border-subtle);
      padding: 14px 10px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      overflow-y: auto;
    }
    .vset-sidebar-title {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: var(--vault-text-primary);
      padding: 2px 10px 6px;
    }
    .vset-search-wrap {
      position: relative;
      margin: 0 2px 8px;
    }
    .vset-search-icon {
      position: absolute;
      left: 10px;
      top: 50%;
      transform: translateY(-50%);
      color: var(--vault-text-muted);
      pointer-events: none;
      display: inline-flex;
    }
    .vset-search-input {
      width: 100%;
      box-sizing: border-box;
      padding: 7px 10px 7px 30px;
      border-radius: 8px;
      border: 1px solid var(--vault-border-subtle);
      background: var(--vault-surface-raised);
      color: var(--vault-text-primary);
      font-size: 12px;
      font-family: inherit;
      outline: none;
      transition: border-color 140ms ease, background 140ms ease;
    }
    .vset-search-input:focus {
      border-color: var(--vault-accent-border);
      background: var(--vault-surface-hover);
    }
    .vset-search-input::placeholder {
      color: var(--vault-text-muted);
    }

    .vset-nav-btn {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      padding: 8px 11px;
      border-radius: 8px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--vault-text-secondary);
      font-size: 12.5px;
      font-weight: 500;
      font-family: inherit;
      cursor: pointer;
      text-align: left;
      transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
    }
    .vset-nav-btn:hover {
      background: var(--vault-surface-hover);
      color: var(--vault-text-primary);
    }
    .vset-nav-btn.active {
      background: var(--vault-accent-soft);
      border-color: var(--vault-accent-border);
      color: var(--vault-text-primary);
      font-weight: 600;
    }
    .vset-nav-icon {
      display: inline-flex;
      align-items: center;
      color: inherit;
      opacity: 0.9;
    }

    .vset-sidebar-foot {
      margin-top: auto;
      padding: 10px 10px 2px;
      border-top: 1px solid var(--vault-border-subtle);
      font-size: 10.5px;
      color: var(--vault-text-muted);
      line-height: 1.45;
    }

    /* Main Content */
    .vset-main {
      flex: 1;
      overflow-y: auto;
      padding: 24px 28px 36px;
      background: var(--vault-bg-primary);
    }
    .vset-header {
      margin-bottom: 20px;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--vault-border-subtle);
    }
    .vset-header h2 {
      margin: 0;
      font-size: 19px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--vault-text-primary);
    }
    .vset-header p {
      margin: 4px 0 0;
      font-size: 12.5px;
      color: var(--vault-text-secondary);
    }

    /* Flat 1px hairline settings group */
    .vset-group {
      margin-bottom: 22px;
    }
    .vset-group-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--vault-text-muted);
      margin: 0 0 10px 2px;
    }
    .vset-panel {
      background: var(--vault-surface-raised);
      border: 1px solid var(--vault-border-subtle);
      border-radius: 12px;
      overflow: hidden;
    }
    .vset-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 13px 16px;
      border-bottom: 1px solid var(--vault-border-subtle);
    }
    .vset-row:last-child {
      border-bottom: none;
    }
    .vset-row--stack {
      flex-direction: column;
      align-items: stretch;
      gap: 10px;
    }
    .vset-row-info {
      min-width: 0;
      flex: 1;
    }
    .vset-row-title {
      font-size: 13px;
      font-weight: 600;
      color: var(--vault-text-primary);
      line-height: 1.3;
    }
    .vset-row-desc {
      font-size: 11.5px;
      color: var(--vault-text-secondary);
      margin-top: 2px;
      line-height: 1.4;
    }
    .vset-mono-val {
      font-family: var(--vault-font-mono);
      font-size: 11.5px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      color: var(--vault-accent-light);
    }

    /* Sleek animated obsidian toggle switch */
    .vset-switch {
      position: relative;
      display: inline-flex;
      align-items: center;
      width: 40px;
      height: 22px;
      flex-shrink: 0;
      cursor: pointer;
    }
    .vset-switch input {
      position: absolute;
      opacity: 0;
      width: 0;
      height: 0;
    }
    .vset-switch-track {
      position: absolute;
      inset: 0;
      border-radius: 999px;
      background: var(--vault-surface-hover);
      border: 1px solid var(--vault-border-default);
      transition: background 150ms ease, border-color 150ms ease;
    }
    .vset-switch-track::after {
      content: '';
      position: absolute;
      top: 2px;
      left: 2px;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: var(--vault-text-secondary);
      transition: transform 150ms cubic-bezier(0.22, 1, 0.36, 1), background 150ms ease;
    }
    .vset-switch input:checked + .vset-switch-track {
      background: var(--vault-accent-primary);
      border-color: var(--vault-accent-primary);
    }
    .vset-switch input:checked + .vset-switch-track::after {
      transform: translateX(18px);
      background: #ffffff;
    }
    .vset-switch input:focus-visible + .vset-switch-track {
      outline: 2px solid var(--vault-accent-light);
      outline-offset: 2px;
    }

    /* Theme cards */
    .vset-theme-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      padding: 14px;
    }
    .vset-theme-card {
      padding: 13px 12px;
      border-radius: 10px;
      border: 1.5px solid var(--vault-border-subtle);
      cursor: pointer;
      text-align: left;
      transition: border-color 140ms ease, transform 140ms ease, box-shadow 140ms ease;
      font-family: inherit;
    }
    .vset-theme-card:hover {
      border-color: var(--vault-border-strong);
      transform: translateY(-1px);
    }
    .vset-theme-card.active {
      border-color: var(--vault-accent-primary);
      box-shadow: 0 0 0 1px var(--vault-accent-primary);
    }
    .vset-theme-swatch {
      height: 38px;
      border-radius: 7px;
      margin-bottom: 9px;
      border: 1px solid rgba(128,128,128,0.22);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .vset-theme-name {
      font-size: 12.5px;
      font-weight: 600;
      color: var(--vault-text-primary);
    }
    .vset-theme-desc {
      font-size: 11px;
      color: var(--vault-text-secondary);
      margin-top: 2px;
    }

    /* Accent swatches + custom hex */
    .vset-accent-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .vset-accent-chip {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 6px 11px;
      border-radius: 8px;
      border: 1px solid var(--vault-border-subtle);
      background: transparent;
      color: var(--vault-text-primary);
      font-size: 12px;
      font-weight: 500;
      font-family: inherit;
      cursor: pointer;
      transition: background 140ms ease, border-color 140ms ease;
    }
    .vset-accent-chip:hover {
      background: var(--vault-surface-hover);
    }
    .vset-accent-chip.active {
      border-color: var(--vault-accent-primary);
      background: var(--vault-accent-soft);
      font-weight: 600;
    }
    .vset-accent-swatch {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .vset-custom-color-wrap {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 8px;
      border-radius: 8px;
      border: 1px solid var(--vault-border-subtle);
      background: var(--vault-bg-secondary);
    }
    .vset-color-picker {
      width: 24px;
      height: 24px;
      border: none;
      padding: 0;
      background: transparent;
      cursor: pointer;
    }

    /* Wallpapers */
    .vset-wp-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
      gap: 10px;
    }
    .vset-wp-card {
      height: 76px;
      border-radius: 9px;
      border: 1.5px solid var(--vault-border-subtle);
      cursor: pointer;
      display: flex;
      align-items: flex-end;
      padding: 7px;
      transition: border-color 140ms ease, transform 140ms ease;
    }
    .vset-wp-card:hover {
      transform: translateY(-1px);
      border-color: var(--vault-border-strong);
    }
    .vset-wp-card.active {
      border-color: var(--vault-accent-primary);
      box-shadow: 0 0 0 1px var(--vault-accent-primary);
    }
    .vset-wp-name {
      font-size: 10.5px;
      font-weight: 600;
      color: #ffffff;
      background: rgba(0, 0, 0, 0.65);
      padding: 2px 6px;
      border-radius: 4px;
    }

    /* Controls & Inputs */
    .vset-segmented {
      display: inline-flex;
      gap: 4px;
      padding: 3px;
      border-radius: 8px;
      background: var(--vault-bg-secondary);
      border: 1px solid var(--vault-border-subtle);
    }
    .vset-seg-btn {
      padding: 5px 12px;
      border-radius: 6px;
      border: none;
      background: transparent;
      color: var(--vault-text-secondary);
      font-size: 12px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      transition: background 140ms ease, color 140ms ease;
    }
    .vset-seg-btn.active {
      background: var(--vault-accent-primary);
      color: #ffffff;
    }
    .vset-input {
      padding: 7px 11px;
      border-radius: 8px;
      border: 1px solid var(--vault-border-default);
      background: var(--vault-bg-secondary);
      color: var(--vault-text-primary);
      font-size: 12px;
      font-family: inherit;
      outline: none;
    }
    .vset-input:focus {
      border-color: var(--vault-accent-primary);
    }
    .vset-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 7px 13px;
      border-radius: 8px;
      border: 1px solid var(--vault-border-default);
      background: var(--vault-surface-raised);
      color: var(--vault-text-primary);
      font-size: 12px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      transition: background 140ms ease, border-color 140ms ease, transform 120ms ease;
    }
    .vset-btn:hover {
      background: var(--vault-surface-hover);
      border-color: var(--vault-border-strong);
    }
    .vset-btn:active {
      transform: scale(0.98);
    }
    .vset-btn--primary {
      background: var(--vault-accent-primary);
      border-color: var(--vault-accent-primary);
      color: #ffffff;
    }
    .vset-btn--primary:hover {
      filter: brightness(1.08);
      background: var(--vault-accent-primary);
    }
    .vset-btn--danger {
      background: rgba(239, 68, 68, 0.14);
      border-color: rgba(239, 68, 68, 0.45);
      color: #f87171;
    }
    .vset-btn--danger:hover {
      background: rgba(239, 68, 68, 0.24);
      border-color: rgba(239, 68, 68, 0.7);
      color: #fecaca;
    }
    .vset-btn--recording {
      background: rgba(245, 158, 11, 0.18);
      border-color: #f59e0b;
      color: #fbbf24;
    }

    .vset-slider-wrap {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 190px;
    }
    .vset-slider {
      flex: 1;
      accent-color: var(--vault-accent-primary);
      cursor: pointer;
    }

    /* Startup apps checklist */
    .vset-app-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
      gap: 8px;
    }
    .vset-app-tile {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 8px 10px;
      border-radius: 9px;
      border: 1px solid var(--vault-border-subtle);
      background: var(--vault-bg-secondary);
      color: var(--vault-text-primary);
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: border-color 140ms ease, background 140ms ease;
    }
    .vset-app-tile.selected {
      border-color: var(--vault-accent-border);
      background: var(--vault-accent-soft);
    }

    /* Potato Mode banner */
    .vset-potato-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 15px 16px;
      border-radius: 12px;
      border: 1px solid var(--vault-border-default);
      background: var(--vault-surface-raised);
      margin-bottom: 18px;
    }
    .vset-potato-banner.active {
      border-color: rgba(245, 158, 11, 0.55);
      background: rgba(245, 158, 11, 0.08);
    }

    /* In-app confirm modal (never window.confirm!) */
    .vset-modal-backdrop {
      position: absolute;
      inset: 0;
      background: rgba(5, 5, 10, 0.72);
      backdrop-filter: blur(8px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 40;
      padding: 20px;
    }
    .vset-modal-card {
      width: 100%;
      max-width: 390px;
      background: var(--vault-bg-tertiary);
      border: 1px solid var(--vault-border-default);
      border-radius: 14px;
      padding: 20px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
    }
    .vset-modal-card h3 {
      margin: 0 0 8px;
      font-size: 16px;
      color: var(--vault-text-primary);
    }
    .vset-modal-card p {
      margin: 0 0 18px;
      font-size: 12.5px;
      line-height: 1.5;
      color: var(--vault-text-secondary);
    }
    .vset-modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }

    .vset-status-msg {
      font-size: 11.5px;
      min-height: 16px;
      margin-top: 6px;
      color: var(--vault-accent-light);
    }
    .vset-status-msg.error {
      color: #f87171;
    }

    .vset-search-results-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 16px;
      padding: 9px 12px;
      border-radius: 9px;
      background: var(--vault-accent-soft);
      border: 1px solid var(--vault-accent-border);
      font-size: 12px;
      color: var(--vault-text-primary);
    }

    @media (max-width: 640px) {
      .vset-sidebar { width: 170px; }
      .vset-theme-grid { grid-template-columns: 1fr; }
    }
  `;
  document.head.appendChild(style);
}

function renderSwitch(id, checked, ariaLabel) {
  return `
    <label class="vset-switch">
      <input type="checkbox" id="${id}" ${checked ? 'checked' : ''} aria-label="${escapeHtml(ariaLabel)}">
      <span class="vset-switch-track"></span>
    </label>
  `;
}

export const AppManifest = {
  id: 'settings',
  name: 'Settings',
  icon: 'settings',
  category: 'System',
  version: '3.0.0',
  singleton: true,
  defaultSize: { width: 840, height: 600 },
  minSize: { width: 520, height: 400 },
  menus: [
    {
      label: 'Settings',
      items: [
        { label: 'Reset Settings to Defaults', action: 'settings:reset' },
        { label: 'Export Settings JSON', action: 'settings:export' },
        { label: 'Close', action: 'settings:close' }
      ]
    }
  ],

  async mount(containerEl, context) {
    injectSettingsStyles();

    let activeSection = context?.section || 'appearance';
    let searchQuery = '';
    let recordingPanic = false;
    let panicKeyHandler = null;
    let quotaEstimate = 'Measuring storage...';

    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate()
        .then((est) => {
          const usedMB = ((est.usage || 0) / (1024 * 1024)).toFixed(1);
          const totalMB = ((est.quota || 0) / (1024 * 1024)).toFixed(0);
          quotaEstimate = `${usedMB} MB used of ${totalMB} MB browser quota`;
          const el = containerEl.querySelector('#vset-storage-val');
          if (el) el.textContent = quotaEstimate;
        })
        .catch(() => { quotaEstimate = 'Storage quota unavailable'; });
    }

    containerEl.innerHTML = `
      <div class="vset-root">
        <aside class="vset-sidebar" aria-label="Settings sections">
          <div class="vset-sidebar-title">Settings</div>
          <div class="vset-search-wrap">
            <span class="vset-search-icon">${getUiIconSvg('search', { size: 13 })}</span>
            <input type="text" id="vset-search-input" class="vset-search-input" placeholder="Search settings..." autocomplete="off">
          </div>
          <nav id="vset-nav-list">
            ${NAV_SECTIONS.map(sec => `
              <button type="button" class="vset-nav-btn ${sec.id === activeSection ? 'active' : ''}" data-sec="${sec.id}">
                <span class="vset-nav-icon">${getUiIconSvg(sec.icon, { size: 15 })}</span>
                <span>${sec.label}</span>
              </button>
            `).join('')}
          </nav>
          <div class="vset-sidebar-foot">
            VaultOS Control Center<br>
            Every switch wired. No fakes.
          </div>
        </aside>

        <main class="vset-main" id="vset-main-content"></main>
      </div>
    `;

    const rootEl = containerEl.querySelector('.vset-root');
    const mainEl = containerEl.querySelector('#vset-main-content');
    const searchInput = containerEl.querySelector('#vset-search-input');

    const stopRecordingPanic = () => {
      if (!recordingPanic) return;
      recordingPanic = false;
      settingsManager.setRecordingPanicKey(false);
      if (panicKeyHandler) {
        window.removeEventListener('keydown', panicKeyHandler, true);
        panicKeyHandler = null;
      }
    };

    const showConfirmModal = ({ title, body, confirmLabel, danger = true, onConfirm }) => {
      rootEl.querySelector('.vset-modal-backdrop')?.remove();
      const backdrop = document.createElement('div');
      backdrop.className = 'vset-modal-backdrop';
      backdrop.innerHTML = `
        <div class="vset-modal-card" role="alertdialog" aria-modal="true">
          <h3>${escapeHtml(title)}</h3>
          <p>${escapeHtml(body)}</p>
          <div class="vset-modal-actions">
            <button type="button" class="vset-btn" id="vset-modal-cancel">Cancel</button>
            <button type="button" class="vset-btn ${danger ? 'vset-btn--danger' : 'vset-btn--primary'}" id="vset-modal-ok">${escapeHtml(confirmLabel)}</button>
          </div>
        </div>
      `;
      backdrop.querySelector('#vset-modal-cancel').addEventListener('click', () => {
        soundEngine.playClick();
        backdrop.remove();
      });
      backdrop.querySelector('#vset-modal-ok').addEventListener('click', () => {
        soundEngine.playClick();
        backdrop.remove();
        onConfirm?.();
      });
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.remove();
      });
      rootEl.appendChild(backdrop);
    };

    const triggerExportJson = () => {
      const json = settingsManager.exportSettingsJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vaultos-settings-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notificationManager.notify({
        title: 'Settings Exported',
        message: 'Saved your VaultOS backup JSON file.',
        type: 'success',
        duration: 2600
      });
    };

    const buildSectionHtml = (sectionId, s) => {
      if (sectionId === 'appearance') {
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

          <div class="vset-group" data-search="wallpaper background image url gradient">
            <div class="vset-group-label">Desktop Wallpaper</div>
            <div class="vset-panel">
              <div class="vset-row vset-row--stack">
                <div class="vset-wp-grid">
                  ${WALLPAPERS.map(wp => `
                    <div class="vset-wp-card ${s.wallpaper === wp.id && !s.customWallpaperUrl ? 'active' : ''}" data-wp-id="${wp.id}" style="background:${wp.value};">
                      <span class="vset-wp-name">${wp.name}</span>
                    </div>
                  `).join('')}
                </div>
                <div style="display:flex;gap:8px;margin-top:4px;">
                  <input type="url" id="vset-custom-wp-input" class="vset-input" style="flex:1;" placeholder="Or paste a custom https:// wallpaper image URL..." value="${escapeHtml(s.customWallpaperUrl || '')}">
                  <button type="button" id="vset-custom-wp-apply" class="vset-btn vset-btn--primary">Apply</button>
                  ${s.customWallpaperUrl ? `<button type="button" id="vset-custom-wp-clear" class="vset-btn">Clear</button>` : ''}
                </div>
                <div id="vset-custom-wp-msg" class="vset-status-msg"></div>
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

      if (sectionId === 'desktop') {
        const modePref = deviceModeManager.getPreference();
        const activeMode = deviceModeManager.getMode();
        const activeModeLabel = SHELL_MODES.find((m) => m.id === activeMode)?.label || 'Desktop';
        return `
          <div class="vset-header">
            <h2>Desktop &amp; Dock</h2>
            <p>Interface form factor, icon sizing, freeform desktop positioning, Tidy Up alignment, and floating dock behavior.</p>
          </div>

          <div class="vset-group" data-search="interface mode form factor auto desktop ipad ipados tablet phone mobile shell layout">
            <div class="vset-group-label">Interface Mode</div>
            <div class="vset-panel">
              <div class="vset-row vset-row--stack">
                <div class="vset-row-info">
                  <div class="vset-row-title">Device Shell Form Factor</div>
                  <div class="vset-row-desc">Automatically adapts between Desktop, iPadOS, and Phone shells — or lock to a specific interface (${modePref === 'auto' ? `Auto active: ${activeModeLabel}` : `Locked to ${activeModeLabel}`}).</div>
                </div>
                <div class="vset-segmented" style="width:fit-content;flex-wrap:wrap;">
                  ${SHELL_MODES.map(m => `
                    <button type="button" class="vset-seg-btn ${modePref === m.id ? 'active' : ''}" data-shell-mode-val="${m.id}">${m.label}</button>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="desktop icon size small medium large snap grid freeform tidy up">
            <div class="vset-group-label">Desktop Icons</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Desktop Icon Size</div>
                  <div class="vset-row-desc">Instantly resizes icon tiles, labels, and column grid spacing.</div>
                </div>
                <div class="vset-segmented">
                  ${['small', 'medium', 'large'].map(sz => `
                    <button type="button" class="vset-seg-btn ${s.desktopIconSize === sz ? 'active' : ''}" data-icon-sz="${sz}" style="text-transform:capitalize;">${sz}</button>
                  `).join('')}
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Snap Icons to Grid</div>
                  <div class="vset-row-desc">Turn OFF for freeform pixel placement anywhere on your desktop.</div>
                </div>
                ${renderSwitch('vset-snap-grid', s.snapToGrid !== false, 'Snap Icons to Grid')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Tidy Up Desktop</div>
                  <div class="vset-row-desc">Re-aligns scattered freeform icons back into clean vertical columns.</div>
                </div>
                <button type="button" id="vset-tidy-btn" class="vset-btn">
                  ${getUiIconSvg('layout', { size: 14 })}
                  <span>Tidy Up Now</span>
                </button>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="dock auto hide always visible icon size magnification hover bounce">
            <div class="vset-group-label">Floating Dock</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Dock Auto-Hide</div>
                  <div class="vset-row-desc">Hide the dock to maximize screen space; hover the bottom edge to peek. Turn OFF to keep it always visible.</div>
                </div>
                ${renderSwitch('vset-dock-autohide', s.dockAutoHide !== false, 'Dock Auto-Hide')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Dock Icon Size</div>
                  <div class="vset-row-desc">Fine-tune dock tile scale from sleek (34px) to chunky (56px).</div>
                </div>
                <div class="vset-slider-wrap">
                  <input type="range" id="vset-dock-size" class="vset-slider" min="34" max="56" step="2" value="${s.dockIconSize ?? 42}">
                  <span class="vset-mono-val" id="vset-dock-size-val">${s.dockIconSize ?? 42}px</span>
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Hover Magnification</div>
                  <div class="vset-row-desc">Lift and scale dock icons on pointer hover (automatically paused when Reduced Motion is ON).</div>
                </div>
                ${renderSwitch('vset-dock-mag', s.dockMagnification !== false, 'Hover Magnification')}
              </div>
            </div>
          </div>
        `;
      }

      if (sectionId === 'display') {
        return `
          <div class="vset-header">
            <h2>Display &amp; Audio</h2>
            <p>Saved screen dimming, Night Light warmth, top-bar clock format, synthesized UI audio, and quiet mode.</p>
          </div>

          <div class="vset-group" data-search="brightness dim night light warmth blue light overlay display">
            <div class="vset-group-label">Display Comfort</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Display Brightness</div>
                  <div class="vset-row-desc">Uses a safe dimming overlay so windows and menus never glitch, and remembers your level across reloads.</div>
                </div>
                <div class="vset-slider-wrap">
                  <input type="range" id="vset-brightness" class="vset-slider" min="35" max="100" step="1" value="${s.brightness ?? 100}">
                  <span class="vset-mono-val" id="vset-brightness-val">${s.brightness ?? 100}%</span>
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Night Light Warmth</div>
                  <div class="vset-row-desc">Adds a warm amber filter for 2am study sessions (or 2am coding sessions).</div>
                </div>
                <div class="vset-slider-wrap">
                  <input type="range" id="vset-nightlight" class="vset-slider" min="0" max="80" step="1" value="${s.nightLight ?? 0}">
                  <span class="vset-mono-val" id="vset-nightlight-val">${s.nightLight ?? 0}%</span>
                </div>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="clock time 24 hour 12 hour seconds date top bar">
            <div class="vset-group-label">Top Bar Clock</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">24-Hour Clock Format</div>
                  <div class="vset-row-desc">Show 14:30 instead of 2:30 PM in the menu bar and lock screen.</div>
                </div>
                ${renderSwitch('vset-clock-24h', Boolean(s.clock24h), '24-Hour Clock')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Show Seconds</div>
                  <div class="vset-row-desc">Tick every second live in the top bar clock.</div>
                </div>
                ${renderSwitch('vset-clock-sec', Boolean(s.clockShowSeconds), 'Show Seconds')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Show Date</div>
                  <div class="vset-row-desc">Display weekday and date alongside the clock.</div>
                </div>
                ${renderSwitch('vset-clock-date', s.clockShowDate !== false, 'Show Date')}
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="sound audio clicks chimes volume mute do not disturb dnd notifications">
            <div class="vset-group-label">UI Audio &amp; Notifications</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Synthesized UI Sound Effects</div>
                  <div class="vset-row-desc">Subtle Web Audio API clicks, toggles, window swooshes, and lock chimes (zero external MP3 bloat).</div>
                </div>
                ${renderSwitch('vset-sound-enabled', s.soundEnabled !== false, 'Synthesized UI Sounds')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">UI Sound Volume</div>
                  <div class="vset-row-desc">Adjust master volume for system clicks and chimes.</div>
                </div>
                <div class="vset-slider-wrap">
                  <input type="range" id="vset-sound-vol" class="vset-slider" min="0" max="100" step="5" value="${Math.round(Number(s.soundVolume ?? 55))}">
                  <span class="vset-mono-val" id="vset-sound-vol-val">${Math.round(Number(s.soundVolume ?? 55))}%</span>
                  <button type="button" id="vset-sound-test" class="vset-btn" style="padding:5px 9px;">Test</button>
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Do Not Disturb</div>
                  <div class="vset-row-desc">Suppresses pop-up notification banners until you turn it back off.</div>
                </div>
                ${renderSwitch('vset-dnd', Boolean(s.dndEnabled), 'Do Not Disturb')}
              </div>
            </div>
          </div>
        `;
      }

      if (sectionId === 'system') {
        const startupSet = new Set(Array.isArray(s.startupApps) ? s.startupApps : []);
        return `
          <div class="vset-header">
            <h2>System &amp; Startup</h2>
            <p>Performance controls, Potato Mode, window snapping, boot behavior, startup apps, and interactive tours.</p>
          </div>

          <div class="vset-potato-banner ${s.potatoMode ? 'active' : ''}" data-search="potato mode fps performance chromebook lag rescue">
            <div class="vset-row-info">
              <div class="vset-row-title">Potato Mode (1-Click FPS Rescue)</div>
              <div class="vset-row-desc">
                ${s.potatoMode
                  ? 'Active — stars disabled, glass set to solid opaque, reduced motion ON, dock bounce OFF. Toggle off anytime to restore your exact previous look.'
                  : 'Running VaultOS on a 2016 school Chromebook held together by prayers? Flip this to kill blur, stars, and animations in one click.'}
              </div>
            </div>
            ${renderSwitch('vset-potato-mode', Boolean(s.potatoMode), 'Potato Mode')}
          </div>

          <div class="vset-group" data-search="reduced motion animation window snapping alt arrow fullscreen">
            <div class="vset-group-label">Motion &amp; Window Behavior</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Reduced Motion</div>
                  <div class="vset-row-desc">Kills all CSS window/menu animations, freezes the starfield, and disables dock hover bounce.</div>
                </div>
                ${renderSwitch('vset-reduced-motion', Boolean(s.reducedMotion), 'Reduced Motion')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Window Snapping &amp; Shortcuts</div>
                  <div class="vset-row-desc">Drag windows to screen edges or press Alt+Left, Alt+Right, Alt+Up (maximize), and Alt+Down (restore).</div>
                </div>
                ${renderSwitch('vset-window-snap', s.windowSnapping !== false, 'Window Snapping')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Auto Fullscreen on Click</div>
                  <div class="vset-row-desc">Automatically enter browser fullscreen on your next click anywhere in VaultOS.</div>
                </div>
                ${renderSwitch('vset-auto-fs', Boolean(s.autoFullscreenOnClick), 'Auto Fullscreen on Click')}
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="boot skip animation startup apps restore open windows reload">
            <div class="vset-group-label">Boot &amp; Startup Session</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Skip Retro Boot Animation</div>
                  <div class="vset-row-desc">Jump straight into the desktop on return visits (add ?boot=1 to the URL anytime if you miss the 1999 BIOS).</div>
                </div>
                ${renderSwitch('vset-skip-boot', Boolean(s.skipBootAnimation), 'Skip Boot Animation')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Restore Open Windows on Reload</div>
                  <div class="vset-row-desc">Remember which apps were open and reopen them in place next time you load VaultOS.</div>
                </div>
                ${renderSwitch('vset-restore-wins', Boolean(s.restoreOpenWindows), 'Restore Open Windows')}
              </div>
              <div class="vset-row vset-row--stack">
                <div class="vset-row-info">
                  <div class="vset-row-title">Auto-Open Apps on Startup</div>
                  <div class="vset-row-desc">Pick apps that automatically launch every time VaultOS boots.</div>
                </div>
                <div class="vset-app-grid">
                  ${STARTUP_APP_CHOICES.map(app => `
                    <label class="vset-app-tile ${startupSet.has(app.id) ? 'selected' : ''}">
                      <input type="checkbox" class="vset-startup-chk" value="${app.id}" ${startupSet.has(app.id) ? 'checked' : ''} style="accent-color:var(--vault-accent-primary);">
                      ${getAppIconSvg(app.id, { size: 20 })}
                      <span>${app.name}</span>
                    </label>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="storage quota tour guide walkthrough browser">
            <div class="vset-group-label">Storage &amp; Guided Tours</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Virtual Storage Usage</div>
                  <div class="vset-row-desc" id="vset-storage-val">${escapeHtml(quotaEstimate)}</div>
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Interactive Spotlight Tours</div>
                  <div class="vset-row-desc">Replay the live spotlight walkthrough for VaultOS or the Vault Browser toolbar.</div>
                </div>
                <div style="display:flex;gap:8px;">
                  <button type="button" id="vset-replay-os-tour" class="vset-btn vset-btn--primary">OS Tour</button>
                  <button type="button" id="vset-replay-browser-tour" class="vset-btn">Browser Tour</button>
                </div>
              </div>
            </div>
          </div>
        `;
      }

      if (sectionId === 'stealth') {
        const isCustomCloak = s.tabCloakPreset === 'custom';
        return `
          <div class="vset-header">
            <h2>Privacy &amp; Stealth</h2>
            <p>Disguise your browser tab title &amp; favicon instantly, or bind a Panic Key for an emergency redirect.</p>
          </div>

          <div class="vset-group" data-search="tab cloak disguise title favicon google docs classroom canvas wikipedia stealth">
            <div class="vset-group-label">Tab Cloaking</div>
            <div class="vset-panel">
              <div class="vset-row vset-row--stack">
                <div class="vset-row-info">
                  <div class="vset-row-title">Browser Tab Disguise</div>
                  <div class="vset-row-desc">Instantly updates the browser tab name and icon. Nobody needs to know you are setting a PB in Slope.</div>
                </div>
                <div class="vset-accent-row">
                  ${TAB_CLOAK_PRESETS.map(p => `
                    <button type="button" class="vset-accent-chip ${s.tabCloakPreset === p.id ? 'active' : ''}" data-cloak-id="${p.id}">
                      <span>${p.name}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
              ${isCustomCloak ? `
                <div class="vset-row vset-row--stack">
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                    <div>
                      <label style="font-size:11px;font-weight:600;color:var(--vault-text-secondary);display:block;margin-bottom:4px;">Custom Tab Title</label>
                      <input type="text" id="vset-cloak-title" class="vset-input" style="width:100%;box-sizing:border-box;" placeholder="e.g. AP History Notes" value="${escapeHtml(s.tabCloakTitle || '')}">
                    </div>
                    <div>
                      <label style="font-size:11px;font-weight:600;color:var(--vault-text-secondary);display:block;margin-bottom:4px;">Custom Favicon URL (optional)</label>
                      <input type="url" id="vset-cloak-icon" class="vset-input" style="width:100%;box-sizing:border-box;" placeholder="https://..." value="${escapeHtml(s.tabCloakIcon || '')}">
                    </div>
                  </div>
                  <div style="display:flex;align-items:center;gap:10px;">
                    <button type="button" id="vset-cloak-save" class="vset-btn vset-btn--primary">Apply Custom Cloak</button>
                    <span id="vset-cloak-msg" class="vset-status-msg" style="margin:0;"></span>
                  </div>
                </div>
              ` : ''}
            </div>
          </div>

          <div class="vset-group" data-search="panic key boss key emergency redirect shortcut url">
            <div class="vset-group-label">Panic Key Redirect</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Enable Panic Key</div>
                  <div class="vset-row-desc">Pressing your Panic Key anywhere immediately replaces this tab with your safe redirect URL.</div>
                </div>
                ${renderSwitch('vset-panic-enabled', Boolean(s.panicKeyEnabled), 'Enable Panic Key')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Assigned Shortcut</div>
                  <div class="vset-row-desc">Click Record Key and press any key or combo (e.g. Backquote, Escape, Shift+X).</div>
                </div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="vset-mono-val" id="vset-panic-combo-label" style="padding:5px 10px;border-radius:6px;background:var(--vault-bg-secondary);border:1px solid var(--vault-border-default);">${escapeHtml(formatComboLabel(s.panicKeyCombo || 'Backquote'))}</span>
                  <button type="button" id="vset-panic-record" class="vset-btn ${recordingPanic ? 'vset-btn--recording' : ''}">
                    ${getUiIconSvg('keyboard', { size: 14 })}
                    <span>${recordingPanic ? 'Press a key...' : 'Record Key'}</span>
                  </button>
                </div>
              </div>
              <div class="vset-row vset-row--stack">
                <div class="vset-row-info">
                  <div class="vset-row-title">Safe Redirect URL</div>
                  <div class="vset-row-desc">Must start with https:// or http:// (defaults to Google Classroom).</div>
                </div>
                <div style="display:flex;gap:8px;">
                  <input type="url" id="vset-panic-url" class="vset-input" style="flex:1;" value="${escapeHtml(s.panicUrl || 'https://classroom.google.com')}">
                  <button type="button" id="vset-panic-save-url" class="vset-btn vset-btn--primary">Save URL</button>
                  <button type="button" id="vset-panic-test" class="vset-btn vset-btn--danger" title="Navigates this tab away immediately">Test Panic</button>
                </div>
                <div id="vset-panic-msg" class="vset-status-msg"></div>
              </div>
            </div>
          </div>
        `;
      }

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
              <div style="display:flex;align-items:center;gap:14px;min-width:0;">
                <div style="width:46px;height:46px;border-radius:11px;overflow:visible;flex-shrink:0;display:flex;align-items:center;justify-content:center;">${getAvatarSvg(session.avatar || 'av_cipher', { size: 46, frame: session.avatarFrame || 'none' })}</div>
                <div class="vset-row-info">
                  <div class="vset-row-title" id="vset-acc-name"></div>
                  <div class="vset-row-desc" id="vset-acc-email"></div>
                </div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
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
                <div class="vset-row-title">Run Setup Wizard Again</div>
                <div class="vset-row-desc">Re-open the cinematic VaultOS setup cards to reconfigure identity, look, workspace, and stealth.</div>
              </div>
              <button type="button" id="vset-rerun-setup" class="vset-btn vset-btn--primary">Launch Setup</button>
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
                <div class="vset-row-desc">Restores theme, dock, stealth, and startup preferences to defaults without deleting your VirtualFS files.</div>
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
    };

    const bindSectionHandlers = () => {
      // Appearance bindings
      mainEl.querySelectorAll('[data-theme-val]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('theme', btn.dataset.themeVal);
          soundEngine.playToggle(true);
          render();
        });
      });

      mainEl.querySelectorAll('[data-accent-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('accent', btn.dataset.accentId);
          soundEngine.playClick();
          render();
        });
      });

      const colorPicker = mainEl.querySelector('#vset-custom-accent-picker');
      const colorHex = mainEl.querySelector('#vset-custom-accent-hex');
      colorPicker?.addEventListener('input', (e) => {
        const hex = sanitizeHexColor(e.target.value);
        if (colorHex) colorHex.value = hex;
        settingsManager.setMany({ accent: 'custom', customAccentHex: hex });
      });
      colorHex?.addEventListener('change', (e) => {
        const hex = sanitizeHexColor(e.target.value);
        e.target.value = hex;
        if (colorPicker) colorPicker.value = hex;
        settingsManager.setMany({ accent: 'custom', customAccentHex: hex });
        render();
      });

      mainEl.querySelectorAll('[data-wp-id]').forEach(card => {
        card.addEventListener('click', () => {
          settingsManager.setMany({ wallpaper: card.dataset.wpId, customWallpaperUrl: '' });
          soundEngine.playClick();
          render();
        });
      });

      const wpInput = mainEl.querySelector('#vset-custom-wp-input');
      const wpMsg = mainEl.querySelector('#vset-custom-wp-msg');
      mainEl.querySelector('#vset-custom-wp-apply')?.addEventListener('click', () => {
        const raw = (wpInput?.value || '').trim();
        if (!raw) {
          settingsManager.set('customWallpaperUrl', '');
          render();
          return;
        }
        const safe = sanitizeWallpaperUrl(raw);
        if (!safe) {
          if (wpMsg) {
            wpMsg.textContent = 'Enter a valid http:// or https:// URL without quotes or parentheses.';
            wpMsg.classList.add('error');
          }
          return;
        }
        settingsManager.set('customWallpaperUrl', safe);
        soundEngine.playClick();
        render();
      });
      mainEl.querySelector('#vset-custom-wp-clear')?.addEventListener('click', () => {
        settingsManager.set('customWallpaperUrl', '');
        soundEngine.playClick();
        render();
      });

      // Starfield bindings
      const bindToggle = (id, key) => {
        const el = mainEl.querySelector(`#${id}`);
        if (!el) return;
        el.addEventListener('change', (e) => {
          settingsManager.set(key, e.target.checked);
          soundEngine.playToggle(e.target.checked);
        });
      };
      bindToggle('vset-stars-enabled', 'starsEnabled');
      bindToggle('vset-stars-twinkle', 'starsTwinkle');
      bindToggle('vset-stars-shooting', 'shootingStars');
      bindToggle('vset-stars-accent', 'starsMatchAccent');

      const densityEl = mainEl.querySelector('#vset-stars-density');
      const densityVal = mainEl.querySelector('#vset-stars-density-val');
      densityEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (densityVal) densityVal.textContent = String(v);
        settingsManager.set('starDensity', v);
      });

      const speedEl = mainEl.querySelector('#vset-stars-speed');
      const speedVal = mainEl.querySelector('#vset-stars-speed-val');
      speedEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (speedVal) speedVal.textContent = `${v.toFixed(1)}x`;
        settingsManager.set('starSpeed', v);
      });

      // Glass blur, Font, UI Scale
      const blurEl = mainEl.querySelector('#vset-glass-blur');
      const blurVal = mainEl.querySelector('#vset-glass-blur-val');
      blurEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (blurVal) blurVal.textContent = v === 0 ? 'Solid' : `${v}px`;
        settingsManager.set('glassBlur', v);
      });
      bindToggle('vset-mono-controls', 'monochromeWindowControls');

      mainEl.querySelectorAll('[data-font-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('fontFamily', btn.dataset.fontId);
          soundEngine.playClick();
          render();
        });
      });

      const scaleEl = mainEl.querySelector('#vset-ui-scale');
      const scaleVal = mainEl.querySelector('#vset-ui-scale-val');
      scaleEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (scaleVal) scaleVal.textContent = `${v}%`;
        settingsManager.set('uiScale', v);
      });

      // Desktop & Dock bindings
      mainEl.querySelectorAll('[data-shell-mode-val]').forEach(btn => {
        btn.addEventListener('click', () => {
          deviceModeManager.setModePreference(btn.dataset.shellModeVal);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelectorAll('[data-icon-sz]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('desktopIconSize', btn.dataset.iconSz);
          soundEngine.playClick();
          render();
        });
      });
      bindToggle('vset-snap-grid', 'snapToGrid');
      bindToggle('vset-dock-autohide', 'dockAutoHide');
      bindToggle('vset-dock-mag', 'dockMagnification');

      mainEl.querySelector('#vset-tidy-btn')?.addEventListener('click', () => {
        store.emit('desktop:tidy');
        soundEngine.playSnap();
        notificationManager.notify({
          title: 'Desktop Tidied',
          message: 'Snapped your scattered icons back into clean columns.',
          type: 'info',
          duration: 2200
        });
      });

      const dockSizeEl = mainEl.querySelector('#vset-dock-size');
      const dockSizeVal = mainEl.querySelector('#vset-dock-size-val');
      dockSizeEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (dockSizeVal) dockSizeVal.textContent = `${v}px`;
        settingsManager.set('dockIconSize', v);
      });

      // Display & Audio bindings
      const brightEl = mainEl.querySelector('#vset-brightness');
      const brightVal = mainEl.querySelector('#vset-brightness-val');
      brightEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (brightVal) brightVal.textContent = `${v}%`;
        settingsManager.set('brightness', v);
      });

      const nlEl = mainEl.querySelector('#vset-nightlight');
      const nlVal = mainEl.querySelector('#vset-nightlight-val');
      nlEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (nlVal) nlVal.textContent = `${v}%`;
        settingsManager.set('nightLight', v);
      });

      bindToggle('vset-clock-24h', 'clock24h');
      bindToggle('vset-clock-sec', 'clockShowSeconds');
      bindToggle('vset-clock-date', 'clockShowDate');
      bindToggle('vset-sound-enabled', 'soundEnabled');
      bindToggle('vset-dnd', 'dndEnabled');

      const volEl = mainEl.querySelector('#vset-sound-vol');
      const volVal = mainEl.querySelector('#vset-sound-vol-val');
      volEl?.addEventListener('input', (e) => {
        const pct = Number(e.target.value);
        if (volVal) volVal.textContent = `${pct}%`;
        settingsManager.set('soundVolume', pct);
      });

      mainEl.querySelector('#vset-sound-test')?.addEventListener('click', () => {
        soundEngine.playUnlock();
      });

      // System & Startup bindings
      const potatoToggle = mainEl.querySelector('#vset-potato-mode');
      potatoToggle?.addEventListener('change', (e) => {
        const enabled = settingsManager.togglePotatoMode(e.target.checked);
        soundEngine.playPotato(enabled);
        notificationManager.notify({
          title: enabled ? 'Potato Mode Engaged' : 'Potato Mode Disabled',
          message: enabled
            ? 'Stars paused, blur zeroed, motion reduced. Maximum Chromebook survivability.'
            : 'Restored your previous visual settings.',
          type: 'info',
          duration: 3000
        });
        render();
      });

      bindToggle('vset-reduced-motion', 'reducedMotion');
      bindToggle('vset-window-snap', 'windowSnapping');
      bindToggle('vset-auto-fs', 'autoFullscreenOnClick');
      bindToggle('vset-skip-boot', 'skipBootAnimation');
      bindToggle('vset-restore-wins', 'restoreOpenWindows');

      mainEl.querySelectorAll('.vset-startup-chk').forEach(chk => {
        chk.addEventListener('change', () => {
          const selected = Array.from(mainEl.querySelectorAll('.vset-startup-chk:checked')).map(c => c.value);
          settingsManager.set('startupApps', selected);
          chk.closest('.vset-app-tile')?.classList.toggle('selected', chk.checked);
          soundEngine.playToggle(chk.checked);
        });
      });

      mainEl.querySelector('#vset-replay-os-tour')?.addEventListener('click', () => {
        soundEngine.playClick();
        OnboardingTour.init(true);
      });

      mainEl.querySelector('#vset-replay-browser-tour')?.addEventListener('click', () => {
        soundEngine.playClick();
        const existing = windowManager.getWindowsByApp('browser');
        if (existing.length > 0) {
          windowManager.focusWindow(existing[0].instanceId);
          setTimeout(() => showBrowserGuide(true), 160);
        } else {
          appRegistry.launch('browser');
          setTimeout(() => showBrowserGuide(true), 420);
        }
      });

      // Privacy & Stealth bindings
      mainEl.querySelectorAll('[data-cloak-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('tabCloakPreset', btn.dataset.cloakId);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelector('#vset-cloak-save')?.addEventListener('click', () => {
        const title = (mainEl.querySelector('#vset-cloak-title')?.value || '').trim();
        const iconRaw = (mainEl.querySelector('#vset-cloak-icon')?.value || '').trim();
        const msg = mainEl.querySelector('#vset-cloak-msg');
        let safeIcon = '';
        if (iconRaw) {
          safeIcon = sanitizeHttpUrl(iconRaw);
          if (!safeIcon) {
            if (msg) {
              msg.textContent = 'Favicon URL must be a valid http:// or https:// URL.';
              msg.classList.add('error');
            }
            return;
          }
        }
        settingsManager.setMany({
          tabCloakPreset: 'custom',
          tabCloakTitle: title || 'Documents',
          tabCloakIcon: safeIcon
        });
        soundEngine.playClick();
        if (msg) {
          msg.classList.remove('error');
          msg.textContent = 'Tab cloak applied.';
        }
      });

      bindToggle('vset-panic-enabled', 'panicKeyEnabled');

      mainEl.querySelector('#vset-panic-record')?.addEventListener('click', () => {
        if (recordingPanic) {
          stopRecordingPanic();
          render();
          return;
        }
        recordingPanic = true;
        settingsManager.setRecordingPanicKey(true);
        soundEngine.playClick();
        render();

        panicKeyHandler = (e) => {
          e.preventDefault();
          e.stopPropagation();
          const combo = eventToKeyCombo(e);
          if (!combo) return;
          stopRecordingPanic();
          settingsManager.set('panicKeyCombo', combo);
          soundEngine.playSnap();
          render();
        };
        window.addEventListener('keydown', panicKeyHandler, true);
      });

      mainEl.querySelector('#vset-panic-save-url')?.addEventListener('click', () => {
        const raw = (mainEl.querySelector('#vset-panic-url')?.value || '').trim();
        const msg = mainEl.querySelector('#vset-panic-msg');
        const safe = sanitizeHttpUrl(raw);
        if (!safe) {
          if (msg) {
            msg.textContent = 'Please enter a valid http:// or https:// URL.';
            msg.classList.add('error');
          }
          return;
        }
        settingsManager.set('panicUrl', safe);
        soundEngine.playClick();
        if (msg) {
          msg.classList.remove('error');
          msg.textContent = 'Panic redirect URL saved.';
        }
      });

      mainEl.querySelector('#vset-panic-test')?.addEventListener('click', () => {
        const safe = sanitizeHttpUrl(settingsManager.get('panicUrl')) || 'https://classroom.google.com';
        showConfirmModal({
          title: 'Test Panic Redirect?',
          body: `This will immediately navigate the current browser tab to ${safe}. Continue?`,
          confirmLabel: 'Redirect Now',
          danger: true,
          onConfirm: () => window.location.replace(safe)
        });
      });

      // Account & Backup bindings
      const session = store.getState('session') || {};
      const accName = mainEl.querySelector('#vset-acc-name');
      const accEmail = mainEl.querySelector('#vset-acc-email');
      if (accName) accName.textContent = session.displayName || 'Guest User';
      if (accEmail) {
        accEmail.textContent = session.isLoggedIn
          ? (session.username ? `@${session.username} · Cloud Sync Active` : (session.email || 'Signed In'))
          : 'Local Guest Session (settings saved on this device)';
      }

      mainEl.querySelector('#vset-edit-avatar')?.addEventListener('click', () => {
        soundEngine.playClick();
        appRegistry.launch('profile', { tab: 'customize' });
      });

      mainEl.querySelector('#vset-lock-now')?.addEventListener('click', () => {
        window.authSystem?.lockScreen?.();
      });

      mainEl.querySelector('#vset-signin-btn')?.addEventListener('click', () => {
        window.authSystem?.showModal?.();
      });

      mainEl.querySelector('#vset-signout-btn')?.addEventListener('click', async () => {
        await firebaseSync.signOut();
        render();
      });

      mainEl.querySelector('#vset-rerun-setup')?.addEventListener('click', async () => {
        soundEngine.playClick();
        const user = window.AuthCore?.currentUser || window.auth?.currentUser || null;
        if (user?.uid && window.database) {
          try {
            const snap = await window.database.ref(`users/${user.uid}/webos`).once('value');
            await SetupWizard.show(user, { ...(snap.val() || {}), setupCompleted: false }, { force: true });
          } catch {
            await SetupWizard.show(user, { setupCompleted: false }, { force: true });
          }
        } else {
          await SetupWizard.show(null, { isGuest: true }, { force: true });
        }
      });

      mainEl.querySelector('#vset-export-btn')?.addEventListener('click', () => {
        soundEngine.playClick();
        triggerExportJson();
      });

      const importFile = mainEl.querySelector('#vset-import-file');
      mainEl.querySelector('#vset-import-btn')?.addEventListener('click', () => {
        soundEngine.playClick();
        importFile?.click();
      });
      importFile?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const statusRow = mainEl.querySelector('#vset-import-status-row');
        const statusEl = mainEl.querySelector('#vset-import-status');
        try {
          const text = await file.text();
          const res = settingsManager.importSettingsJson(text);
          if (statusRow) statusRow.style.display = 'flex';
          if (statusEl) {
            statusEl.classList.toggle('error', !res.ok);
            statusEl.textContent = res.ok
              ? `Imported ${res.count} setting${res.count === 1 ? '' : 's'} successfully.`
              : (res.error || 'Import failed.');
          }
          if (res.ok) {
            soundEngine.playUnlock();
            render();
          }
        } catch {
          if (statusRow) statusRow.style.display = 'flex';
          if (statusEl) {
            statusEl.classList.add('error');
            statusEl.textContent = 'Could not read that file.';
          }
        } finally {
          importFile.value = '';
        }
      });

      mainEl.querySelector('#vset-legal-btn')?.addEventListener('click', () => {
        appRegistry.launch('about', { tab: 'legal' });
      });

      mainEl.querySelector('#vset-reset-settings-btn')?.addEventListener('click', () => {
        showConfirmModal({
          title: 'Reset Settings to Defaults?',
          body: 'This resets themes, dock, starfield, stealth, and startup settings back to VaultOS defaults. Your VirtualFS files and account stay untouched.',
          confirmLabel: 'Reset Settings',
          danger: false,
          onConfirm: () => {
            settingsManager.resetSettingsOnly();
            soundEngine.playClick();
            notificationManager.notify({
              title: 'Settings Restored',
              message: 'All VaultOS preferences are back to factory defaults.',
              type: 'info',
              duration: 2800
            });
            render();
          }
        });
      });

      mainEl.querySelector('#vset-factory-reset-btn')?.addEventListener('click', () => {
        showConfirmModal({
          title: 'Factory Reset VaultOS?',
          body: 'This wipes all VirtualFS files, saved local preferences, and reloads VaultOS fresh. This cannot be undone.',
          confirmLabel: 'Wipe & Reload',
          danger: true,
          onConfirm: () => {
            settingsManager.factoryReset();
          }
        });
      });
    };

    const render = () => {
      const s = settingsManager.getAll();
      const q = searchQuery.trim().toLowerCase();

      // Update sidebar active state
      containerEl.querySelectorAll('.vset-nav-btn').forEach(btn => {
        btn.classList.toggle('active', !q && btn.dataset.sec === activeSection);
      });

      if (!q) {
        mainEl.innerHTML = `
          <button type="button" class="vset-mobile-back" id="vset-mobile-back">&lsaquo; Settings</button>
          ${buildSectionHtml(activeSection, s)}
        `;
        mainEl.querySelector('#vset-mobile-back')?.addEventListener('click', () => {
          soundEngine.playClick();
          rootEl.classList.remove('vset-mobile-detail');
        });
        bindSectionHandlers();
        return;
      }

      // Live search across ALL 6 sections simultaneously!
      const allHtml = NAV_SECTIONS.map(sec => buildSectionHtml(sec.id, s)).join('');
      const temp = document.createElement('div');
      temp.innerHTML = allHtml;

      const matchedNodes = [];
      temp.querySelectorAll('[data-search]').forEach(group => {
        const hay = `${group.dataset.search || ''} ${group.textContent || ''}`.toLowerCase();
        if (hay.includes(q)) {
          matchedNodes.push(group.outerHTML);
        }
      });

      mainEl.innerHTML = `
        <div class="vset-search-results-bar">
          <span>Showing ${matchedNodes.length} matching group${matchedNodes.length === 1 ? '' : 's'} for "${escapeHtml(searchQuery.trim())}"</span>
          <button type="button" class="vset-btn" id="vset-clear-search" style="padding:3px 9px;font-size:11px;">Clear</button>
        </div>
        ${matchedNodes.length > 0
          ? matchedNodes.join('')
          : `<div style="padding:32px 12px;text-align:center;color:var(--vault-text-muted);font-size:13px;">No settings matched "${escapeHtml(searchQuery.trim())}". Try "stars", "dock", "panic", or "potato".</div>`}
      `;

      mainEl.querySelector('#vset-clear-search')?.addEventListener('click', () => {
        searchQuery = '';
        if (searchInput) searchInput.value = '';
        render();
      });

      bindSectionHandlers();
    };

    // Sidebar clicks
    containerEl.querySelectorAll('.vset-nav-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        stopRecordingPanic();
        searchQuery = '';
        if (searchInput) searchInput.value = '';
        activeSection = btn.dataset.sec;
        rootEl.classList.add('vset-mobile-detail');
        soundEngine.playClick();
        render();
      });
    });

    // Live search input
    searchInput?.addEventListener('input', (e) => {
      searchQuery = e.target.value || '';
      if (searchQuery.trim()) rootEl.classList.add('vset-mobile-detail');
      render();
    });

    // Wire TopMenuBar Settings menu actions!
    const unsubReset = store.on('settings:reset', () => {
      showConfirmModal({
        title: 'Reset Settings to Defaults?',
        body: 'Restores all VaultOS preferences to defaults while keeping your VirtualFS files intact.',
        confirmLabel: 'Reset Settings',
        danger: false,
        onConfirm: () => {
          settingsManager.resetSettingsOnly();
          render();
        }
      });
    });

    const unsubExport = store.on('settings:export', () => triggerExportJson());

    const unsubClose = store.on('settings:close', () => {
      if (context?.instanceId) {
        windowManager.closeWindow(context.instanceId);
      }
    });

    const unsubSession = store.subscribe('session', () => {
      if (activeSection === 'account') render();
    });

    const unsubShellMode = store.on('shell:modeChanged', () => {
      if (activeSection === 'desktop') render();
    });

    render();

    return () => {
      stopRecordingPanic();
      unsubReset?.();
      unsubExport?.();
      unsubClose?.();
      unsubSession?.();
      unsubShellMode?.();
    };
  }
};

export default AppManifest;
