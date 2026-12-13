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
 *    5. Workspace & Focus — Tab Appearance presets + custom title/icon, Quick Switch key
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
  WALLPAPER_CATEGORIES,
  WALLPAPERS,
  AMBIENT_WALLPAPERS,
  BUILT_IN_PRESETS,
  DEFAULT_DOCK_PINNED_APPS,
  ACCENTS,
  FONT_PRESETS,
  TAB_APPEARANCE_PRESETS,
  sanitizeWallpaperUrl,
  isVideoWallpaperUrl,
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
import { VAULTOS_VERSION, VAULTOS_VERSION_LABEL, VAULTOS_RELEASE_DATE } from '../core/Version.js';
import firebaseSync from '../services/FirebaseSync.js';
import onboardingEngine from '../ui/OnboardingEngine.js';
import { showBrowserGuide } from '../ui/BrowserGuide.js';
import liveWallpaperEngine from '../ui/LiveWallpaperEngine.js';
import { BG_VISUALIZER_STYLES, BG_VISUALIZER_COLOR_MODES } from '../ui/BackgroundVisualizerEngine.js';
import musicEngine from '../core/MusicEngine.js';
import shortcutManager, { normalizeKeyEventToCombo } from '../core/ShortcutManager.js';
import { getUiIconSvg, getAvatarSvg, getAppIconSvg } from '../ui/IconRegistry.js';

const NAV_SECTIONS = [
  { id: 'appearance', label: 'Appearance', icon: 'palette' },
  { id: 'desktop',    label: 'Desktop & Dock', icon: 'monitor' },
  { id: 'display',    label: 'Display & Audio', icon: 'sliders' },
  { id: 'shortcuts',  label: 'Keyboard Shortcuts', icon: 'keyboard' },
  { id: 'system',     label: 'System & Startup', icon: 'bolt' },
  { id: 'workspace',  label: 'Workspace & Focus', icon: 'shield' },
  { id: 'account',    label: 'Account & Backup', icon: 'user' }
];

const STARTUP_APP_CHOICES = [
  { id: 'vault-hub', name: 'Vault Hub' },
  { id: 'games', name: 'Activity Hub' },
  { id: 'browser', name: 'Vault Browser' },
  { id: 'notes', name: 'Notes' },
  { id: 'terminal', name: 'Terminal' },
  { id: 'file-explorer', name: 'Files' },
  { id: 'calculator', name: 'Calculator' },
  { id: 'vault-math', name: 'VaultMath Studio' },
  { id: 'system-monitor', name: 'System Monitor' }
];

const DOCK_APP_CHOICES = [
  { id: 'file-explorer', name: 'File Explorer' },
  { id: 'browser', name: 'Vault Browser' },
  { id: 'games', name: 'Activity Hub' },
  { id: 'profile', name: 'Profile' },
  { id: 'terminal', name: 'Terminal' },
  { id: 'notes', name: 'Notes' },
  { id: 'vault-math', name: 'VaultMath' },
  { id: 'calculator', name: 'Calculator' },
  { id: 'system-monitor', name: 'System Monitor' },
  { id: 'settings', name: 'Settings' },
  { id: 'vault-hub', name: 'Vault Hub' }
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
      flex-wrap: nowrap;
      align-items: stretch;
      gap: 10px;
      min-width: 0;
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
    .vset-kbd-controls {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }
    .vset-kbd-btn {
      min-width: 112px;
      height: 30px;
      padding: 0 11px;
      border-radius: 7px;
      border: 1px solid var(--vault-border-default);
      background: rgba(255, 255, 255, 0.04);
      color: var(--vault-text-primary);
      font-family: var(--vault-font-mono, monospace);
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
    }
    .vset-kbd-btn:hover {
      border-color: var(--vault-accent-border);
      background: var(--vault-surface-hover);
    }
    .vset-kbd-btn.is-custom {
      border-color: var(--vault-accent-border);
      color: var(--vault-accent-light);
    }
    .vset-kbd-btn.is-recording {
      border-color: var(--vault-accent-primary);
      background: var(--vault-accent-soft);
      color: #ffffff;
    }
    .vset-kbd-conflict {
      margin-top: 4px;
      font-size: 11px;
      color: #fbbf24;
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

    /* Categorized Wallpaper Gallery */
    .vset-wp-tabs {
      display: flex;
      align-items: center;
      gap: 4px;
      overflow-x: auto;
      padding-bottom: 2px;
      scrollbar-width: none;
    }
    .vset-wp-tabs::-webkit-scrollbar {
      display: none;
    }
    .vset-wp-tab {
      white-space: nowrap;
      flex-shrink: 0;
      padding: 6px 11px;
      border-radius: 7px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--vault-text-secondary);
      font-size: 12px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
    }
    .vset-wp-tab:hover {
      background: var(--vault-surface-hover);
      color: var(--vault-text-primary);
    }
    .vset-wp-tab.active {
      background: var(--vault-accent-soft);
      border-color: var(--vault-accent-border);
      color: var(--vault-text-primary);
    }
    .vset-wp-gallery {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
    }
    .vset-wp-tile {
      display: flex;
      flex-direction: column;
      gap: 7px;
      padding: 6px;
      border-radius: 10px;
      border: 1.5px solid var(--vault-border-subtle);
      background: var(--vault-bg-secondary);
      cursor: pointer;
      text-align: left;
      font-family: inherit;
      min-width: 0;
      width: 100%;
      box-sizing: border-box;
      overflow: hidden;
      transition: border-color 140ms ease, transform 140ms ease, box-shadow 140ms ease, background 140ms ease;
    }
    .vset-wp-tile:hover {
      transform: translateY(-1px);
      border-color: var(--vault-border-strong);
      background: var(--vault-surface-hover);
    }
    .vset-wp-tile.active {
      border-color: var(--vault-accent-primary);
      box-shadow: 0 0 0 1px var(--vault-accent-primary);
    }
    .vset-wp-thumb {
      position: relative;
      width: 100%;
      aspect-ratio: 16 / 9;
      border-radius: 7px;
      overflow: hidden;
      border: 1px solid rgba(255, 255, 255, 0.08);
      background-size: cover;
      background-position: center;
    }
    .vset-wp-img,
    .vset-wp-live-canvas {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      transition: transform 240ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease;
    }
    .vset-wp-live-canvas {
      opacity: 0;
    }
    .vset-wp-live-canvas.is-live-ready {
      opacity: 1;
    }
    .vset-wp-tile:hover .vset-wp-img,
    .vset-wp-tile:hover .vset-wp-live-canvas {
      transform: scale(1.035);
    }
    .vset-wp-peek-btn {
      position: absolute;
      bottom: 6px;
      right: 6px;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 8px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(8, 9, 14, 0.72);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      color: #f8fafc;
      font-size: 10.5px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      opacity: 0;
      transform: translateY(2px);
      transition: opacity 140ms ease, transform 140ms ease, background 140ms ease, border-color 140ms ease;
      z-index: 2;
    }
    .vset-wp-tile:hover .vset-wp-peek-btn,
    .vset-wp-tile:focus-within .vset-wp-peek-btn,
    .vset-wp-tile.active .vset-wp-peek-btn {
      opacity: 1;
      transform: translateY(0);
    }
    @media (hover: none) {
      .vset-wp-peek-btn {
        opacity: 0.92;
        transform: translateY(0);
      }
    }
    .vset-wp-peek-btn:hover {
      background: var(--vault-accent-primary);
      border-color: var(--vault-accent-primary);
      color: #ffffff;
    }
    .vset-wp-check {
      position: absolute;
      top: 6px;
      right: 6px;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: var(--vault-accent-primary);
      color: #ffffff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
      z-index: 2;
    }
    .vset-peek-bar {
      position: fixed;
      left: 50%;
      bottom: calc(28px + var(--safe-bottom, 0px));
      transform: translateX(-50%);
      z-index: 99990;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 10px 8px 16px;
      border-radius: 14px;
      background: rgba(11, 12, 18, 0.86);
      backdrop-filter: blur(22px) saturate(1.3);
      -webkit-backdrop-filter: blur(22px) saturate(1.3);
      border: 1px solid rgba(255, 255, 255, 0.14);
      box-shadow: 0 18px 48px rgba(0, 0, 0, 0.58);
      color: #f8fafc;
      font-family: var(--vault-font-sans);
      max-width: calc(100vw - 24px);
    }
    [data-theme="light"] .vset-peek-bar {
      background: rgba(255, 255, 255, 0.88);
      border-color: rgba(15, 23, 42, 0.12);
      color: #0f172a;
    }
    .vset-peek-label {
      font-size: 12.5px;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 220px;
    }
    .vset-peek-sub {
      font-size: 11px;
      font-weight: 500;
      opacity: 0.65;
      margin-left: 6px;
    }
    .vset-peek-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }
    .vset-wp-meta {
      padding: 0 3px 2px;
      min-width: 0;
    }
    .vset-wp-title {
      font-size: 12px;
      font-weight: 600;
      color: var(--vault-text-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1.3;
    }
    .vset-wp-sub {
      font-size: 10.5px;
      color: var(--vault-text-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-top: 2px;
      line-height: 1.3;
    }
    .vset-accent-suggest {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding: 9px 12px;
      border-radius: 9px;
      background: var(--vault-bg-secondary);
      border: 1px solid var(--vault-accent-border);
    }
    .vset-accent-suggest-info {
      display: flex;
      align-items: center;
      gap: 9px;
      font-size: 12px;
      color: var(--vault-text-primary);
      min-width: 0;
    }
    .vset-accent-suggest-actions {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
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

    /* Ambient wallpaper & preset grids */
    .vset-ambient-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 9px;
    }
    .vset-ambient-card {
      padding: 10px;
      border-radius: 10px;
      border: 1.5px solid var(--vault-border-subtle);
      background: var(--vault-bg-secondary);
      color: var(--vault-text-primary);
      text-align: left;
      cursor: pointer;
      font-family: inherit;
      transition: border-color 140ms ease, transform 140ms ease;
    }
    .vset-ambient-card:hover {
      border-color: var(--vault-border-strong);
      transform: translateY(-1px);
    }
    .vset-ambient-card.active {
      border-color: var(--vault-accent-primary);
      box-shadow: 0 0 0 1px var(--vault-accent-primary);
    }
    .vset-ambient-swatch {
      height: 30px;
      border-radius: 6px;
      margin-bottom: 7px;
      border: 1px solid rgba(255, 255, 255, 0.08);
    }
    .vset-ambient-name {
      font-size: 12px;
      font-weight: 600;
    }
    .vset-ambient-desc {
      font-size: 10.5px;
      color: var(--vault-text-muted);
      margin-top: 2px;
      line-height: 1.35;
    }

    .vset-preset-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
    }
    .vset-preset-card {
      padding: 12px;
      border-radius: 10px;
      border: 1px solid var(--vault-border-subtle);
      background: var(--vault-bg-secondary);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 10px;
    }
    .vset-preset-name {
      font-size: 13px;
      font-weight: 700;
      color: var(--vault-text-primary);
    }
    .vset-preset-desc {
      font-size: 11px;
      color: var(--vault-text-secondary);
      line-height: 1.4;
      margin-top: 3px;
    }

    .vset-custom-presets {
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .vset-custom-preset-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 10px;
      border-radius: 9px;
      border: 1px solid var(--vault-border-subtle);
      background: var(--vault-bg-secondary);
    }

    .vset-dock-order-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .vset-dock-order-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 7px 10px;
      border-radius: 9px;
      border: 1px solid var(--vault-border-subtle);
      background: var(--vault-bg-secondary);
    }
    .vset-dock-order-left {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
      font-size: 12px;
      font-weight: 500;
    }
    .vset-dock-order-btns {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .vset-mini-btn {
      padding: 3px 8px;
      border-radius: 6px;
      border: 1px solid var(--vault-border-default);
      background: transparent;
      color: var(--vault-text-secondary);
      font-size: 11px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
    }
    .vset-mini-btn:hover:not(:disabled) {
      background: var(--vault-surface-hover);
      color: var(--vault-text-primary);
    }
    .vset-mini-btn:disabled {
      opacity: 0.35;
      cursor: default;
    }

    .vset-nav-chevron {
      display: none;
      margin-left: auto;
      opacity: 0.45;
      font-size: 16px;
      line-height: 1;
    }
    .vset-mobile-topbar {
      display: none;
    }
    .vset-custom-wp-row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
      width: 100%;
      min-width: 0;
    }
    .vset-custom-wp-row .vset-input {
      flex: 1 1 180px;
      min-width: 0;
    }

    @media (max-width: 640px) {
      .vset-sidebar { width: 170px; }
      .vset-wp-gallery { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      .vset-theme-grid,
      .vset-ambient-grid,
      .vset-preset-grid { grid-template-columns: 1fr; }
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
  version: VAULTOS_VERSION,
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
    let searchDebounceTimer = null;
    let activeWpCategory = 'all';
    let suggestedAccentPrompt = null;
    let videoLoadError = '';
    let recordingQuickSwitch = false;
    let quickSwitchKeyHandler = null;
    let recordingShortcutId = null;
    let shortcutKeyHandler = null;
    let shortcutStatusMsg = '';
    let activePeekBar = null;
    let peekKeyHandler = null;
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
                <span class="vset-nav-chevron" aria-hidden="true">&rsaquo;</span>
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

    const stopRecordingQuickSwitch = () => {
      if (!recordingQuickSwitch) return;
      recordingQuickSwitch = false;
      settingsManager.setRecordingQuickSwitch(false);
      if (quickSwitchKeyHandler) {
        window.removeEventListener('keydown', quickSwitchKeyHandler, true);
        quickSwitchKeyHandler = null;
      }
    };

    const stopRecordingShortcut = () => {
      if (!recordingShortcutId) return;
      recordingShortcutId = null;
      shortcutManager.setRecording(false);
      if (shortcutKeyHandler) {
        window.removeEventListener('keydown', shortcutKeyHandler, true);
        shortcutKeyHandler = null;
      }
    };

    const closePeek = ({ commit = false, prevSnapshot = null, rerender = true } = {}) => {
      if (peekKeyHandler) {
        window.removeEventListener('keydown', peekKeyHandler, true);
        peekKeyHandler = null;
      }
      if (activePeekBar) {
        activePeekBar.remove();
        activePeekBar = null;
      }
      const winEl = rootEl.closest('.vault-window');
      if (winEl) {
        winEl.style.opacity = '';
        winEl.style.pointerEvents = '';
      }
      if (!commit && prevSnapshot) {
        settingsManager.setMany(prevSnapshot);
      }
      if (rerender) {
        render();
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

          <div class="vset-group" data-search="wallpaper background gallery live animated dynamic time of day sakura ocean black hole planet tokyo campfire liquid obsidian topo synthwave video mp4 webm artwork landscape mountain cosmic space abstract 3d night city zen daylight alabaster dim scrim readability url gradient speed performance eco balanced ultra auto pause accent tint">
            <div class="vset-group-label">Wallpaper Gallery</div>
            <div class="vset-panel">
              <div class="vset-row vset-row--stack">
                <div class="vset-wp-tabs" role="tablist" aria-label="Wallpaper categories">
                  ${WALLPAPER_CATEGORIES.map(cat => `
                    <button type="button" role="tab" aria-selected="${activeWpCategory === cat.id ? 'true' : 'false'}" class="vset-wp-tab ${activeWpCategory === cat.id ? 'active' : ''}" data-wp-cat="${cat.id}">${cat.label}</button>
                  `).join('')}
                </div>
                <div class="vset-wp-gallery">
                  ${WALLPAPERS.filter(wp => {
                    if (activeWpCategory === 'all') return true;
                    if (activeWpCategory === 'live') return wp.kind === 'live';
                    if (activeWpCategory === 'artwork') return wp.kind === 'artwork';
                    return wp.category === activeWpCategory;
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
                ${suggestedAccentPrompt ? `
                  <div class="vset-accent-suggest" role="status">
                    <div class="vset-accent-suggest-info">
                      <span class="vset-accent-swatch" style="background:${suggestedAccentPrompt.accentHex};"></span>
                      <span>Pair <strong>${escapeHtml(suggestedAccentPrompt.wallpaperName)}</strong> with <strong>${escapeHtml(suggestedAccentPrompt.accentName)}</strong> accent?</span>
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

                if (isLiveOrVideo || activeWpCategory === 'live') {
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

                if (isPhotoActive || activeWpCategory === 'artwork') {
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
                <div id="vset-custom-wp-msg" class="vset-status-msg ${videoLoadError ? 'error' : ''}">${escapeHtml(videoLoadError || (isVideoWallpaperUrl(s.customWallpaperUrl || '') ? 'Looping custom video wallpaper active.' : ''))}</div>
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

      if (sectionId === 'desktop') {
        const modePref = deviceModeManager.getPreference();
        const activeMode = deviceModeManager.getMode();
        const activeModeLabel = SHELL_MODES.find((m) => m.id === activeMode)?.label || 'Desktop';
        const activeWidgets = Array.isArray(s.desktopWidgets) ? s.desktopWidgets : [];
        const dockPinned = Array.isArray(s.dockPinnedApps) && s.dockPinnedApps.length > 0
          ? s.dockPinnedApps
          : [...DEFAULT_DOCK_PINNED_APPS];
        const pinnedSet = new Set(dockPinned);
        const orderedChoices = [
          ...dockPinned.map((id) => DOCK_APP_CHOICES.find((c) => c.id === id)).filter(Boolean),
          ...DOCK_APP_CHOICES.filter((c) => !pinnedSet.has(c.id))
        ];
        const customPresets = Array.isArray(s.workspacePresets) ? s.workspacePresets : [];
        const dockPos = s.dockPosition || 'bottom';
        const topBarStyle = s.topBarStyle || 'full';
        const topBarDensity = s.topBarDensity || 'standard';
        const greetingAlign = s.desktopGreetingAlign === 'center' ? 'center' : 'left';

        return `
          <div class="vset-header">
            <h2>Desktop &amp; Dock</h2>
            <p>Desktop widgets, custom greeting header, Dock position &amp; apps, Top Menu Bar style, and saved Workspace Presets.</p>
          </div>

          <div class="vset-group" data-search="desktop widgets studio gallery edit sonoma clock pomodoro todo calendar countdown friends stats mantra system">
            <div class="vset-group-label">Desktop Widgets Studio</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Wallpaper Widgets (${activeWidgets.length} placed)</div>
                  <div class="vset-row-desc">Add, drag with snap guides, resize (S / M / L), or remove interactive frosted-glass widgets directly on your desktop. You can also right-click the desktop &rarr; Edit Widgets.</div>
                </div>
                <button type="button" id="vset-edit-widgets-btn" class="vset-btn vset-btn--primary">
                  ${getUiIconSvg('layout', { size: 14 })}
                  <span>Edit Widgets</span>
                </button>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="desktop greeting header banner title subtitle wallpaper alignment welcome">
            <div class="vset-group-label">Desktop Greeting Header</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Show Greeting on Wallpaper</div>
                  <div class="vset-row-desc">Display a clean time-aware or custom headline across the top of your desktop wallpaper.</div>
                </div>
                ${renderSwitch('vset-greeting-enabled', Boolean(s.desktopGreetingEnabled), 'Show Greeting on Wallpaper')}
              </div>
              <div class="vset-row vset-row--stack">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                  <div>
                    <div class="vset-row-desc" style="margin:0 0 5px;">Custom Title (blank = auto time greeting)</div>
                    <input type="text" id="vset-greeting-title" class="vset-input" maxlength="60" placeholder="Good morning, Explorer" value="${escapeHtml(s.desktopGreetingTitle || '')}">
                  </div>
                  <div>
                    <div class="vset-row-desc" style="margin:0 0 5px;">Subtitle / Daily Note</div>
                    <input type="text" id="vset-greeting-sub" class="vset-input" maxlength="90" placeholder="Focus mode · Make something cool." value="${escapeHtml(s.desktopGreetingSubtitle || '')}">
                  </div>
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Header Alignment</div>
                  <div class="vset-row-desc">Place the greeting on the left side or centered over your wallpaper.</div>
                </div>
                <div class="vset-segmented">
                  ${['left', 'center'].map(al => `
                    <button type="button" class="vset-seg-btn ${greetingAlign === al ? 'active' : ''}" data-greeting-align="${al}" style="text-transform:capitalize;">${al}</button>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="workspace presets study focus cyber studio minimal calm save custom share code export import sync">
            <div class="vset-group-label">Workspace Presets &amp; Share Codes</div>
            <div class="vset-panel">
              <div class="vset-row vset-row--stack">
                <div class="vset-row-info">
                  <div class="vset-row-title">One-Click Desktop Presets</div>
                  <div class="vset-row-desc">Switch your entire desktop theme, ambient backdrop, Dock layout, Top Bar, and widget set in one click.</div>
                </div>
                <div class="vset-preset-grid">
                  ${BUILT_IN_PRESETS.map(p => `
                    <div class="vset-preset-card">
                      <div>
                        <div class="vset-preset-name">${escapeHtml(p.name)}</div>
                        <div class="vset-preset-desc">${escapeHtml(p.desc)}</div>
                      </div>
                      <button type="button" class="vset-btn" data-apply-preset="${p.id}" style="align-self:flex-start;">Apply Preset</button>
                    </div>
                  `).join('')}
                </div>
              </div>
              <div class="vset-row vset-row--stack">
                <div class="vset-row-info">
                  <div class="vset-row-title">Your Saved Presets</div>
                  <div class="vset-row-desc">Snapshot your current wallpaper, widgets, Dock, and Top Bar so you can jump back anytime (synced to Firebase when signed in).</div>
                </div>
                <div style="display:flex;gap:8px;">
                  <input type="text" id="vset-new-preset-name" class="vset-input" style="flex:1;" maxlength="36" placeholder="Name your current setup (e.g. Late Night Coding)...">
                  <button type="button" id="vset-save-preset-btn" class="vset-btn vset-btn--primary">Save Current</button>
                </div>
                ${customPresets.length > 0 ? `
                  <div class="vset-custom-presets">
                    ${customPresets.map(cp => `
                      <div class="vset-custom-preset-row">
                        <div class="vset-row-title" style="font-size:12.5px;">${escapeHtml(cp.name)}</div>
                        <div style="display:flex;gap:6px;">
                          <button type="button" class="vset-mini-btn" data-apply-preset="${escapeHtml(cp.id)}">Apply</button>
                          <button type="button" class="vset-mini-btn" data-delete-preset="${escapeHtml(cp.id)}" style="color:#f87171;">Delete</button>
                        </div>
                      </div>
                    `).join('')}
                  </div>
                ` : `<div class="vset-row-desc">No custom presets saved yet.</div>`}
              </div>
              <div class="vset-row vset-row--stack">
                <div class="vset-row-info">
                  <div class="vset-row-title">Shareable Desktop Setup Code</div>
                  <div class="vset-row-desc">Copy a compact code to share your desktop personalization with friends or move between devices.</div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" id="vset-copy-share-code" class="vset-btn">Copy My Setup Code</button>
                  <input type="text" id="vset-import-share-input" class="vset-input" style="flex:1;min-width:180px;" placeholder="Paste VAULT-SETUP-1:... code here">
                  <button type="button" id="vset-import-share-btn" class="vset-btn vset-btn--primary">Apply Code</button>
                </div>
                <div id="vset-share-status" class="vset-status-msg"></div>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="dock position bottom left right auto hide always visible icon size magnification hover pinned apps order">
            <div class="vset-group-label">Floating Dock</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Dock Position</div>
                  <div class="vset-row-desc">Anchor the desktop Dock along the bottom, left, or right edge of your screen.</div>
                </div>
                <div class="vset-segmented">
                  ${['bottom', 'left', 'right'].map(pos => `
                    <button type="button" class="vset-seg-btn ${dockPos === pos ? 'active' : ''}" data-dock-pos="${pos}" style="text-transform:capitalize;">${pos}</button>
                  `).join('')}
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Dock Auto-Hide</div>
                  <div class="vset-row-desc">Hide the dock to maximize screen space; brush the dock edge to peek. Turn OFF to keep it always visible.</div>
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
              <div class="vset-row vset-row--stack">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
                  <div class="vset-row-info">
                    <div class="vset-row-title">Pinned Dock Apps &amp; Order</div>
                    <div class="vset-row-desc">Choose which apps stay pinned to the Desktop Dock and arrange their exact order.</div>
                  </div>
                  <button type="button" id="vset-dock-reset-pinned" class="vset-mini-btn">Reset Default</button>
                </div>
                <div class="vset-dock-order-list">
                  ${orderedChoices.map(app => {
                    const idx = dockPinned.indexOf(app.id);
                    const isPin = idx !== -1;
                    return `
                      <div class="vset-dock-order-row">
                        <label class="vset-dock-order-left" style="cursor:pointer;">
                          <input type="checkbox" class="vset-dock-pin-chk" value="${app.id}" ${isPin ? 'checked' : ''} style="accent-color:var(--vault-accent-primary);">
                          ${getAppIconSvg(app.id, { size: 18 })}
                          <span>${escapeHtml(app.name)}</span>
                        </label>
                        <div class="vset-dock-order-btns">
                          <button type="button" class="vset-mini-btn" data-dock-move="up" data-dock-app="${app.id}" ${!isPin || idx === 0 ? 'disabled' : ''} title="Move earlier">Up</button>
                          <button type="button" class="vset-mini-btn" data-dock-move="down" data-dock-app="${app.id}" ${!isPin || idx === dockPinned.length - 1 ? 'disabled' : ''} title="Move later">Down</button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="top menu bar style floating minimal full density compact standard comfortable">
            <div class="vset-group-label">Top Menu Bar</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Menu Bar Style</div>
                  <div class="vset-row-desc">Switch between edge-to-edge Full bar, Floating rounded bar, or transparent Minimal bar.</div>
                </div>
                <div class="vset-segmented">
                  ${[
                    { id: 'full', label: 'Full' },
                    { id: 'floating', label: 'Floating' },
                    { id: 'minimal', label: 'Minimal' }
                  ].map(st => `
                    <button type="button" class="vset-seg-btn ${topBarStyle === st.id ? 'active' : ''}" data-topbar-style="${st.id}">${st.label}</button>
                  `).join('')}
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Menu Bar Density</div>
                  <div class="vset-row-desc">Adjust top bar height and spacing from Compact (28px) to Comfortable (36px).</div>
                </div>
                <div class="vset-segmented">
                  ${['compact', 'standard', 'comfortable'].map(dn => `
                    <button type="button" class="vset-seg-btn ${topBarDensity === dn ? 'active' : ''}" data-topbar-density="${dn}" style="text-transform:capitalize;">${dn}</button>
                  `).join('')}
                </div>
              </div>
            </div>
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
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Hold Esc to Exit Fullscreen</div>
                  <div class="vset-row-desc">Require holding Escape (~1.2s) to leave fullscreen so quick Esc taps can pause apps or dismiss menus without dropping fullscreen.</div>
                </div>
                ${renderSwitch('vset-hold-esc-fs', s.holdEscToExitFullscreen !== false, 'Hold Esc to Exit Fullscreen')}
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="serious mode study mode focus hide ugs activity hub quotes quips jokes humor teacher demo clean professional">
            <div class="vset-group-label">Personality &amp; Study Focus</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Study Mode</div>
                  <div class="vset-row-desc">One-click distraction blocker that hides Activity Hub and UGS Hub across your Desktop, Dock, and Launcher without removing your pins.</div>
                </div>
                ${renderSwitch('vset-study-mode', Boolean(s.studyMode), 'Study Mode')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Serious Mode</div>
                  <div class="vset-row-desc">Swap playful VaultOS quips across the Browser New Tab, Lock Screen, Boot screen, Desktop, and loading screens for calm professional copy. Great for teachers or demos.</div>
                </div>
                ${renderSwitch('vset-serious-mode', Boolean(s.seriousMode), 'Serious Mode')}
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

          <div class="vset-group" data-search="storage quota tour guide walkthrough browser onboarding version build reset debug console developer">
            <div class="vset-group-label">Build, Storage &amp; Onboarding</div>
            <div class="vset-panel">
              <div class="vset-row" id="vset-version-tap-row" style="cursor:pointer;" title="VaultOS Build Info">
                <div class="vset-row-info">
                  <div class="vset-row-title">${escapeHtml(VAULTOS_VERSION_LABEL)}</div>
                  <div class="vset-row-desc" style="font-variant-numeric:tabular-nums;">Release ${escapeHtml(VAULTOS_RELEASE_DATE)} · Active cloud profile: ${deviceModeManager.getDeviceBucket() === 'mobile' ? (deviceModeManager.isTablet() ? 'iPadOS / Mobile' : 'Mobile') : 'Desktop'}</div>
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Show Debug Console Icon</div>
                  <div class="vset-row-desc">Unhide the Vault Debug Console shortcut on your Desktop, Launcher, and Mobile Home Screen.</div>
                </div>
                ${renderSwitch('vset-show-debug-icon', Boolean(s.showDebugAppOnDesktop), 'Show Debug Console Icon')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Virtual Storage Usage</div>
                  <div class="vset-row-desc" id="vset-storage-val">${escapeHtml(quotaEstimate)}</div>
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">VaultOS Onboarding &amp; Tours</div>
                  <div class="vset-row-desc">Replay setup and tour for this device, open the Browser guide, or reset all onboarding flags in Firebase.</div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
                  <button type="button" id="vset-replay-os-tour" class="vset-btn vset-btn--primary">Replay Onboarding</button>
                  <button type="button" id="vset-replay-browser-tour" class="vset-btn">Browser Tour</button>
                  <button type="button" id="vset-reset-all-onboarding" class="vset-btn vset-btn--danger">Reset All</button>
                </div>
              </div>
            </div>
          </div>
        `;
      }

      if (sectionId === 'workspace') {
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
                  <button type="button" id="vset-quickswitch-record" class="vset-btn ${recordingQuickSwitch ? 'vset-btn--recording' : ''}">
                    ${getUiIconSvg('keyboard', { size: 14 })}
                    <span>${recordingQuickSwitch ? 'Press a key...' : 'Record Key'}</span>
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

      if (sectionId === 'shortcuts') {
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
                  ${shortcutStatusMsg ? `<div class="vset-kbd-conflict">${escapeHtml(shortcutStatusMsg)}</div>` : ''}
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
                  const isRec = recordingShortcutId === def.id;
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

      mainEl.querySelectorAll('[data-wp-cat]').forEach(tab => {
        tab.addEventListener('click', () => {
          activeWpCategory = tab.dataset.wpCat || 'all';
          soundEngine.playClick();
          render();
        });
      });

      const startPeek = (wpId) => {
        const wp = WALLPAPERS.find(w => w.id === wpId);
        if (!wp) return;
        if (activePeekBar || peekKeyHandler) {
          closePeek({ commit: true, rerender: false });
        }
        const prevSnapshot = {
          wallpaper: settingsManager.get('wallpaper'),
          customWallpaperUrl: settingsManager.get('customWallpaperUrl') || ''
        };
        settingsManager.setMany({ wallpaper: wpId, customWallpaperUrl: '' });
        soundEngine.playClick();

        const winEl = rootEl.closest('.vault-window');
        if (winEl) {
          winEl.style.transition = 'opacity 180ms ease';
          winEl.style.opacity = '0';
          winEl.style.pointerEvents = 'none';
        }

        document.querySelectorAll('.vset-peek-bar').forEach(el => el.remove());
        const bar = document.createElement('div');
        bar.className = 'vset-peek-bar';
        bar.setAttribute('role', 'dialog');
        bar.setAttribute('aria-label', `Previewing ${wp.name}`);
        bar.innerHTML = `
          <div class="vset-peek-label">${escapeHtml(wp.name)}<span class="vset-peek-sub">Full-screen peek</span></div>
          <div class="vset-peek-actions">
            <button type="button" class="vset-btn vset-btn--primary" id="vset-peek-keep" style="padding:5px 11px;font-size:11.5px;">Keep Wallpaper</button>
            <button type="button" class="vset-btn" id="vset-peek-back" style="padding:5px 10px;font-size:11.5px;">Back</button>
          </div>
        `;
        bar.querySelector('#vset-peek-keep').addEventListener('click', () => {
          soundEngine.playToggle(true);
          closePeek({ commit: true });
        });
        bar.querySelector('#vset-peek-back').addEventListener('click', () => {
          soundEngine.playClick();
          closePeek({ commit: false, prevSnapshot });
        });
        peekKeyHandler = (ev) => {
          if (ev.key === 'Escape') {
            ev.preventDefault();
            ev.stopPropagation();
            closePeek({ commit: false, prevSnapshot });
          }
        };
        window.addEventListener('keydown', peekKeyHandler, true);
        document.body.appendChild(bar);
        activePeekBar = bar;
      };

      mainEl.querySelectorAll('[data-wp-peek]').forEach(peekBtn => {
        peekBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          startPeek(peekBtn.dataset.wpPeek);
        });
      });

      const selectWallpaperTile = (wpId) => {
        settingsManager.setMany({ wallpaper: wpId, customWallpaperUrl: '' });
        const wp = WALLPAPERS.find(w => w.id === wpId);
        const currentAccent = settingsManager.get('accent');
        if (wp && wp.suggestedAccent && wp.suggestedAccent !== currentAccent) {
          const acc = ACCENTS.find(a => a.id === wp.suggestedAccent);
          suggestedAccentPrompt = acc
            ? { wallpaperName: wp.name, accentId: acc.id, accentName: acc.name, accentHex: acc.primary }
            : null;
        } else {
          suggestedAccentPrompt = null;
        }
        soundEngine.playClick();
        render();
      };

      mainEl.querySelectorAll('[data-wp-id]').forEach(card => {
        card.addEventListener('click', (e) => {
          if (e.target.closest('[data-wp-peek]')) return;
          selectWallpaperTile(card.dataset.wpId);
        });
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            if (e.target.closest('[data-wp-peek]')) return;
            e.preventDefault();
            selectWallpaperTile(card.dataset.wpId);
          }
        });
      });

      mainEl.querySelector('#vset-apply-suggested-accent')?.addEventListener('click', () => {
        if (!suggestedAccentPrompt) return;
        settingsManager.set('accent', suggestedAccentPrompt.accentId);
        suggestedAccentPrompt = null;
        soundEngine.playToggle(true);
        render();
      });

      mainEl.querySelector('#vset-dismiss-suggested-accent')?.addEventListener('click', () => {
        suggestedAccentPrompt = null;
        soundEngine.playClick();
        render();
      });

      const liveSpeedEl = mainEl.querySelector('#vset-live-speed');
      const liveSpeedVal = mainEl.querySelector('#vset-live-speed-val');
      liveSpeedEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (liveSpeedVal) liveSpeedVal.textContent = `${v.toFixed(1)}x`;
        settingsManager.set('liveWallpaperSpeed', v);
      });

      mainEl.querySelectorAll('[data-live-quality]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('liveWallpaperQuality', btn.dataset.liveQuality);
          soundEngine.playClick();
          render();
        });
      });

      const liveAutoPauseEl = mainEl.querySelector('#vset-live-autopause');
      liveAutoPauseEl?.addEventListener('change', (e) => {
        settingsManager.set('liveWallpaperAutoPause', e.target.checked);
        soundEngine.playToggle(e.target.checked);
      });

      const liveAccentEl = mainEl.querySelector('#vset-live-accent');
      liveAccentEl?.addEventListener('change', (e) => {
        settingsManager.set('liveWallpaperMatchAccent', e.target.checked);
        soundEngine.playToggle(e.target.checked);
      });

      const livingPhotoEl = mainEl.querySelector('#vset-living-photo');
      livingPhotoEl?.addEventListener('change', (e) => {
        settingsManager.set('livingPhotoMotion', e.target.checked);
        soundEngine.playToggle(e.target.checked);
      });

      const wpDimEl = mainEl.querySelector('#vset-wp-dim');
      const wpDimVal = mainEl.querySelector('#vset-wp-dim-val');
      wpDimEl?.addEventListener('input', (e) => {
        const pct = Math.max(0, Math.min(70, Math.round(Number(e.target.value) || 0)));
        if (wpDimVal) wpDimVal.textContent = pct === 0 ? 'Off' : `${pct}%`;
        settingsManager.set('wallpaperDim', pct);
      });

      const wpInput = mainEl.querySelector('#vset-custom-wp-input');
      const wpMsg = mainEl.querySelector('#vset-custom-wp-msg');
      mainEl.querySelector('#vset-custom-wp-apply')?.addEventListener('click', () => {
        const raw = (wpInput?.value || '').trim();
        videoLoadError = '';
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
        suggestedAccentPrompt = null;
        settingsManager.set('customWallpaperUrl', safe);
        soundEngine.playClick();
        render();
      });
      mainEl.querySelector('#vset-custom-wp-clear')?.addEventListener('click', () => {
        videoLoadError = '';
        settingsManager.set('customWallpaperUrl', '');
        soundEngine.playClick();
        render();
      });

      // Audio-Reactive Background bindings
      mainEl.querySelector('#vset-bg-viz-enabled')?.addEventListener('change', (e) => {
        settingsManager.set('bgVisualizerEnabled', e.target.checked);
        soundEngine.playToggle(e.target.checked);
      });

      mainEl.querySelectorAll('[data-bg-viz-style]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.setMany({ bgVisualizerStyle: btn.dataset.bgVizStyle, bgVisualizerEnabled: true });
          soundEngine.playClick();
          render();
        });
      });

      const bgVizIntEl = mainEl.querySelector('#vset-bg-viz-intensity');
      const bgVizIntVal = mainEl.querySelector('#vset-bg-viz-intensity-val');
      bgVizIntEl?.addEventListener('input', (e) => {
        const pct = Math.max(20, Math.min(100, Math.round(Number(e.target.value) || 70)));
        if (bgVizIntVal) bgVizIntVal.textContent = `${pct}%`;
        settingsManager.set('bgVisualizerIntensity', pct);
      });

      mainEl.querySelectorAll('[data-bg-viz-color]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('bgVisualizerColorMode', btn.dataset.bgVizColor);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelector('#vset-bg-viz-shaders')?.addEventListener('change', (e) => {
        settingsManager.set('bgVisualizerReactShaders', e.target.checked);
        soundEngine.playToggle(e.target.checked);
      });

      mainEl.querySelector('#vset-bg-viz-tabcap')?.addEventListener('click', async () => {
        soundEngine.playClick();
        await musicEngine.toggleTabAudioCapture();
        render();
      });

      mainEl.querySelector('#vset-bg-viz-miccap')?.addEventListener('click', async () => {
        soundEngine.playClick();
        await musicEngine.toggleMicAudioCapture();
        render();
      });

      // Ambient Animated Wallpaper bindings
      mainEl.querySelectorAll('[data-ambient-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('ambientWallpaper', btn.dataset.ambientId);
          soundEngine.playClick();
          render();
        });
      });

      const ambientIntEl = mainEl.querySelector('#vset-ambient-intensity');
      const ambientIntVal = mainEl.querySelector('#vset-ambient-intensity-val');
      ambientIntEl?.addEventListener('input', (e) => {
        const pct = Number(e.target.value);
        if (ambientIntVal) ambientIntVal.textContent = `${pct}%`;
        settingsManager.set('ambientIntensity', pct / 100);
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
      mainEl.querySelector('#vset-edit-widgets-btn')?.addEventListener('click', () => {
        soundEngine.playClick();
        if (context?.instanceId) {
          windowManager.minimizeWindow(context.instanceId);
        }
        store.emit('desktop:editWidgets');
      });

      bindToggle('vset-greeting-enabled', 'desktopGreetingEnabled');
      mainEl.querySelector('#vset-greeting-title')?.addEventListener('input', (e) => {
        settingsManager.set('desktopGreetingTitle', e.target.value);
      });
      mainEl.querySelector('#vset-greeting-sub')?.addEventListener('input', (e) => {
        settingsManager.set('desktopGreetingSubtitle', e.target.value);
      });
      mainEl.querySelectorAll('[data-greeting-align]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('desktopGreetingAlign', btn.dataset.greetingAlign);
          soundEngine.playClick();
          render();
        });
      });

      // Workspace Presets & Share Codes
      mainEl.querySelectorAll('[data-apply-preset]').forEach(btn => {
        btn.addEventListener('click', () => {
          const ok = settingsManager.applyWorkspacePreset(btn.dataset.applyPreset);
          if (ok) {
            soundEngine.playUnlock();
            notificationManager.notify({
              title: 'Preset Applied',
              message: 'Updated your desktop theme, backdrop, Dock, Top Bar, and widgets.',
              type: 'success',
              duration: 2600
            });
            render();
          }
        });
      });

      mainEl.querySelector('#vset-save-preset-btn')?.addEventListener('click', () => {
        const nameInput = mainEl.querySelector('#vset-new-preset-name');
        const created = settingsManager.saveCustomPreset(nameInput?.value || '');
        soundEngine.playSnap();
        notificationManager.notify({
          title: 'Preset Saved',
          message: `Saved "${created.name}" to your presets.`,
          type: 'success',
          duration: 2400
        });
        render();
      });

      mainEl.querySelectorAll('[data-delete-preset]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.deleteCustomPreset(btn.dataset.deletePreset);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelector('#vset-copy-share-code')?.addEventListener('click', async () => {
        const code = settingsManager.exportShareCode();
        const msg = mainEl.querySelector('#vset-share-status');
        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(code);
            soundEngine.playSnap();
            if (msg) {
              msg.classList.remove('error');
              msg.textContent = 'Copied your VAULT-SETUP-1 share code to clipboard.';
            }
          } else {
            const inp = mainEl.querySelector('#vset-import-share-input');
            if (inp) { inp.value = code; inp.select(); }
            if (msg) {
              msg.classList.remove('error');
              msg.textContent = 'Setup code placed in the box above — press Ctrl+C to copy.';
            }
          }
        } catch {
          const inp = mainEl.querySelector('#vset-import-share-input');
          if (inp) { inp.value = code; inp.select(); }
          if (msg) {
            msg.classList.remove('error');
            msg.textContent = 'Setup code placed in the box above — press Ctrl+C to copy.';
          }
        }
      });

      mainEl.querySelector('#vset-import-share-btn')?.addEventListener('click', () => {
        const raw = mainEl.querySelector('#vset-import-share-input')?.value || '';
        const msg = mainEl.querySelector('#vset-share-status');
        const res = settingsManager.importShareCode(raw);
        if (!res.ok) {
          if (msg) {
            msg.classList.add('error');
            msg.textContent = res.error || 'Could not apply share code.';
          }
          return;
        }
        soundEngine.playUnlock();
        notificationManager.notify({
          title: 'Desktop Setup Imported',
          message: 'Applied shared VaultOS personalization code.',
          type: 'success',
          duration: 2600
        });
        render();
      });

      // Dock Position & Pinned Apps Order
      mainEl.querySelectorAll('[data-dock-pos]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('dockPosition', btn.dataset.dockPos);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelectorAll('.vset-dock-pin-chk').forEach(chk => {
        chk.addEventListener('change', () => {
          const current = Array.isArray(settingsManager.get('dockPinnedApps'))
            ? [...settingsManager.get('dockPinnedApps')]
            : [...DEFAULT_DOCK_PINNED_APPS];
          const appId = chk.value;
          if (chk.checked) {
            if (!current.includes(appId)) current.push(appId);
          } else if (current.length > 1) {
            const idx = current.indexOf(appId);
            if (idx !== -1) current.splice(idx, 1);
          }
          settingsManager.set('dockPinnedApps', current);
          soundEngine.playToggle(chk.checked);
          render();
        });
      });

      mainEl.querySelectorAll('[data-dock-move]').forEach(btn => {
        btn.addEventListener('click', () => {
          const current = Array.isArray(settingsManager.get('dockPinnedApps'))
            ? [...settingsManager.get('dockPinnedApps')]
            : [...DEFAULT_DOCK_PINNED_APPS];
          const appId = btn.dataset.dockApp;
          const idx = current.indexOf(appId);
          if (idx === -1) return;
          const dir = btn.dataset.dockMove === 'up' ? -1 : 1;
          const nextIdx = idx + dir;
          if (nextIdx < 0 || nextIdx >= current.length) return;
          [current[idx], current[nextIdx]] = [current[nextIdx], current[idx]];
          settingsManager.set('dockPinnedApps', current);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelector('#vset-dock-reset-pinned')?.addEventListener('click', () => {
        settingsManager.set('dockPinnedApps', [...DEFAULT_DOCK_PINNED_APPS]);
        soundEngine.playClick();
        render();
      });

      // Top Menu Bar Style & Density
      mainEl.querySelectorAll('[data-topbar-style]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('topBarStyle', btn.dataset.topbarStyle);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelectorAll('[data-topbar-density]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('topBarDensity', btn.dataset.topbarDensity);
          soundEngine.playClick();
          render();
        });
      });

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
      bindToggle('vset-hold-esc-fs', 'holdEscToExitFullscreen');
      bindToggle('vset-study-mode', 'studyMode');
      bindToggle('vset-serious-mode', 'seriousMode');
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
        onboardingEngine.replayCurrentDevice();
      });

      const handleResetAllOnboarding = () => {
        soundEngine.playClick();
        showConfirmModal({
          title: 'Reset All Onboarding Flags?',
          body: 'This resets Desktop, Mobile/iPadOS, and Browser Guide onboarding flags in Firebase and on this browser so you can experience them fresh.',
          confirmLabel: 'Reset All',
          danger: true,
          onConfirm: async () => {
            await firebaseSync.resetAllOnboarding();
            notificationManager.notify({
              title: 'Onboarding Reset',
              message: 'Desktop, Mobile, and Browser onboarding flags cleared across your account.',
              type: 'success'
            });
          }
        });
      };

      mainEl.querySelector('#vset-reset-all-onboarding')?.addEventListener('click', handleResetAllOnboarding);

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

      // Workspace & Focus bindings
      mainEl.querySelectorAll('[data-tab-preset-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('tabAppearancePreset', btn.dataset.tabPresetId);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelector('#vset-tab-save')?.addEventListener('click', () => {
        const title = (mainEl.querySelector('#vset-tab-title')?.value || '').trim();
        const iconRaw = (mainEl.querySelector('#vset-tab-icon')?.value || '').trim();
        const msg = mainEl.querySelector('#vset-tab-msg');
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
          tabAppearancePreset: 'custom',
          tabAppearanceTitle: title || 'Documents',
          tabAppearanceIcon: safeIcon
        });
        soundEngine.playClick();
        if (msg) {
          msg.classList.remove('error');
          msg.textContent = 'Tab style applied.';
        }
      });

      bindToggle('vset-quickswitch-enabled', 'quickSwitchEnabled');

      mainEl.querySelector('#vset-quickswitch-record')?.addEventListener('click', () => {
        if (recordingQuickSwitch) {
          stopRecordingQuickSwitch();
          render();
          return;
        }
        recordingQuickSwitch = true;
        settingsManager.setRecordingQuickSwitch(true);
        soundEngine.playClick();
        render();

        quickSwitchKeyHandler = (e) => {
          e.preventDefault();
          e.stopPropagation();
          const combo = eventToKeyCombo(e);
          if (!combo) return;
          stopRecordingQuickSwitch();
          settingsManager.set('quickSwitchCombo', combo);
          soundEngine.playSnap();
          render();
        };
        window.addEventListener('keydown', quickSwitchKeyHandler, true);
      });

      mainEl.querySelector('#vset-quickswitch-save-url')?.addEventListener('click', () => {
        const raw = (mainEl.querySelector('#vset-quickswitch-url')?.value || '').trim();
        const msg = mainEl.querySelector('#vset-quickswitch-msg');
        const safe = sanitizeHttpUrl(raw);
        if (!safe) {
          if (msg) {
            msg.textContent = 'Please enter a valid http:// or https:// URL.';
            msg.classList.add('error');
          }
          return;
        }
        settingsManager.set('quickSwitchUrl', safe);
        soundEngine.playClick();
        if (msg) {
          msg.classList.remove('error');
          msg.textContent = 'Destination URL saved.';
        }
      });

      mainEl.querySelector('#vset-quickswitch-test')?.addEventListener('click', () => {
        const safe = sanitizeHttpUrl(settingsManager.get('quickSwitchUrl')) || 'https://classroom.google.com';
        showConfirmModal({
          title: 'Test Quick Switch?',
          body: `This will navigate the current browser tab to ${safe}. Continue?`,
          confirmLabel: 'Open Now',
          danger: false,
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
        await onboardingEngine.replayCurrentDevice();
      });

      mainEl.querySelector('#vset-reset-all-onboarding-acc')?.addEventListener('click', handleResetAllOnboarding);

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
          body: 'This resets themes, dock, starfield, workspace, and startup settings back to VaultOS defaults. Your VirtualFS files and account stay untouched.',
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

      // Debug Console 5x version tap unlock + Desktop icon visibility toggle
      let versionTapCount = 0;
      let versionTapTimer = null;
      mainEl.querySelector('#vset-version-tap-row')?.addEventListener('click', () => {
        versionTapCount++;
        clearTimeout(versionTapTimer);
        if (versionTapCount >= 5) {
          versionTapCount = 0;
          soundEngine.playUnlock();
          if (appRegistry.hasApp('vault-debug')) {
            appRegistry.launch('vault-debug');
          }
          return;
        }
        versionTapTimer = setTimeout(() => { versionTapCount = 0; }, 2400);
      });

      mainEl.querySelector('#vset-show-debug-icon')?.addEventListener('change', (e) => {
        const checked = Boolean(e.target.checked);
        settingsManager.set('showDebugAppOnDesktop', checked);
        soundEngine.playToggle(checked);
      });

      // Keyboard Shortcuts keybinder handlers
      mainEl.querySelector('#vset-shortcuts-reset-all')?.addEventListener('click', () => {
        stopRecordingShortcut();
        shortcutStatusMsg = '';
        shortcutManager.resetAll();
        soundEngine.playClick();
        render();
      });

      mainEl.querySelectorAll('[data-shortcut-reset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          stopRecordingShortcut();
          shortcutStatusMsg = '';
          shortcutManager.resetCombo(btn.dataset.shortcutReset);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelectorAll('[data-shortcut-bind]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const actionId = btn.dataset.shortcutBind;
          if (recordingShortcutId === actionId) {
            stopRecordingShortcut();
            render();
            return;
          }
          stopRecordingQuickSwitch();
          stopRecordingShortcut();
          shortcutStatusMsg = '';
          recordingShortcutId = actionId;
          shortcutManager.setRecording(true);
          soundEngine.playClick();
          render();

          shortcutKeyHandler = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) {
              stopRecordingShortcut();
              render();
              return;
            }
            const combo = normalizeKeyEventToCombo(e);
            if (!combo) return;
            const conflict = shortcutManager.findConflict(combo, actionId);
            if (conflict) {
              shortcutStatusMsg = `"${formatComboLabel(combo)}" is already bound to ${conflict.label}. Pick a different combo or reset that shortcut first.`;
              stopRecordingShortcut();
              render();
              return;
            }
            shortcutManager.setCombo(actionId, combo);
            shortcutStatusMsg = '';
            soundEngine.playToggle(true);
            stopRecordingShortcut();
            render();
          };
          window.addEventListener('keydown', shortcutKeyHandler, true);
        });
      });
    };

    const render = ({ resetScroll = false } = {}) => {
      const s = settingsManager.getAll();
      const q = searchQuery.trim().toLowerCase();
      const prevScroll = resetScroll ? 0 : mainEl.scrollTop;

      // Update sidebar active state
      containerEl.querySelectorAll('.vset-nav-btn').forEach(btn => {
        btn.classList.toggle('active', !q && btn.dataset.sec === activeSection);
      });

      if (!q) {
        const activeMeta = NAV_SECTIONS.find(sec => sec.id === activeSection);
        mainEl.innerHTML = `
          <div class="vset-mobile-topbar">
            <button type="button" class="vset-mobile-back" id="vset-mobile-back" aria-label="Back to Settings">
              <span aria-hidden="true">&lsaquo;</span>
              <span>Settings</span>
            </button>
            <div class="vset-mobile-topbar-title">${escapeHtml(activeMeta?.label || 'Settings')}</div>
            <div class="vset-mobile-topbar-spacer" aria-hidden="true"></div>
          </div>
          ${buildSectionHtml(activeSection, s)}
        `;
        mainEl.querySelector('#vset-mobile-back')?.addEventListener('click', () => {
          soundEngine.playClick();
          rootEl.classList.remove('vset-mobile-detail');
        });
        bindSectionHandlers();
        if (mainEl.querySelector('.vset-wp-live-canvas')) {
          liveWallpaperEngine.attachPreviewTiles(mainEl);
        } else {
          liveWallpaperEngine.detachPreviewTiles();
        }
        mainEl.scrollTop = prevScroll;
        return;
      }

      // Live search across ALL 6 sections simultaneously (debounced at input)!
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
          : `<div style="padding:32px 12px;text-align:center;color:var(--vault-text-muted);font-size:13px;">No settings matched "${escapeHtml(searchQuery.trim())}". Try "stars", "dock", "shortcut", or "potato".</div>`}
      `;

      mainEl.querySelector('#vset-clear-search')?.addEventListener('click', () => {
        searchQuery = '';
        if (searchInput) searchInput.value = '';
        render({ resetScroll: true });
      });

      bindSectionHandlers();
      if (mainEl.querySelector('.vset-wp-live-canvas')) {
        liveWallpaperEngine.attachPreviewTiles(mainEl);
      } else {
        liveWallpaperEngine.detachPreviewTiles();
      }
      mainEl.scrollTop = prevScroll;
    };

    // Sidebar clicks
    containerEl.querySelectorAll('.vset-nav-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        stopRecordingQuickSwitch();
        stopRecordingShortcut();
        searchQuery = '';
        if (searchDebounceTimer) {
          clearTimeout(searchDebounceTimer);
          searchDebounceTimer = null;
        }
        if (searchInput) searchInput.value = '';
        activeSection = btn.dataset.sec;
        rootEl.classList.add('vset-mobile-detail');
        soundEngine.playClick();
        render({ resetScroll: true });
      });
    });

    // Debounced live search input (140ms) to keep typing responsive
    searchInput?.addEventListener('input', (e) => {
      searchQuery = e.target.value || '';
      if (searchQuery.trim()) rootEl.classList.add('vset-mobile-detail');
      if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(() => {
        searchDebounceTimer = null;
        render({ resetScroll: true });
      }, 140);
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

    const unsubVideoErr = store.on('live-wallpaper:videoError', () => {
      videoLoadError = 'Could not load that video URL. Make sure it points directly to a playable .mp4 or .webm file.';
      if (activeSection === 'appearance') render();
    });

    render({ resetScroll: true });

    return () => {
      stopRecordingQuickSwitch();
      stopRecordingShortcut();
      if (searchDebounceTimer) {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = null;
      }
      closePeek({ commit: true, rerender: false });
      liveWallpaperEngine.detachPreviewTiles();
      document.querySelectorAll('.vset-peek-bar').forEach(el => el.remove());
      unsubReset?.();
      unsubExport?.();
      unsubClose?.();
      unsubSession?.();
      unsubShellMode?.();
      unsubVideoErr?.();
    };
  }
};

export default AppManifest;
