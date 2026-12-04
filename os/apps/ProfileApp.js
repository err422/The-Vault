/**
 * @fileoverview Profile & Friends Application for The Vault WebOS.
 *
 * Four structured views inside a dark obsidian WebOS dashboard:
 * 1. My Profile (& Friend Profile Inspector): Customizable banner, avatar,
 *    verified Vault+ Crown, bio, status, pinned favorites, Top Games & Sites,
 *    and automatic Badges & Milestones.
 * 2. Friends & Now Playing: Mutual @username friend requests, live activity
 *    feed with one-click Join, Wave, Invite-to-Play, and Nudges inbox.
 * 3. Weekly Leaderboard: ISO week active playtime rankings across friends.
 * 4. Customize & Privacy: Live header preview, theme/avatar/pin pickers,
 *    granular privacy toggles, @username changer, and history reset.
 *
 * All dynamic user strings are rendered strictly via textContent/DOM nodes.
 *
 * @module os/apps/ProfileApp
 */

import store from '../core/Store.js';
import notificationManager from '../core/NotificationManager.js';
import socialService, {
  AVATARS,
  BANNERS,
  ACCENT_COLORS,
  DEFAULT_PRIVACY,
  getBannerCss,
  isSafeHttpUrl,
  formatDuration,
  formatElapsed,
  formatRelativeTime,
  computeBadges
} from '../services/SocialService.js';
import activityTracker from '../services/ActivityTracker.js';
import {
  AVATAR_CATALOG,
  createAvatarEl,
  createCrownEl,
  createUiIconEl,
  normalizeAvatarId
} from '../ui/IconRegistry.js';

const STYLE_ID = 'vault-profile-app-styles';
const mountedCleanups = new WeakMap();

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .vp-root {
      --vp-accent: #8b5cf6;
      --vp-bg: #0b0814;
      --vp-sidebar: #110d1e;
      --vp-surface: #161126;
      --vp-surface-hover: #1d1733;
      --vp-border: rgba(255, 255, 255, 0.08);
      --vp-border-strong: rgba(255, 255, 255, 0.14);
      --vp-text: #f3f0fa;
      --vp-muted: #9a91b8;
      --vp-subtle: #6e668a;
      display: flex;
      height: 100%;
      width: 100%;
      background: var(--vp-bg);
      color: var(--vp-text);
      font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      font-size: 13px;
      overflow: hidden;
      box-sizing: border-box;
    }
    .vp-root *, .vp-root *::before, .vp-root *::after { box-sizing: border-box; }
    .vp-num { font-variant-numeric: tabular-nums; font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }

    /* Sidebar */
    .vp-sidebar {
      width: 220px;
      flex: 0 0 220px;
      background: var(--vp-sidebar);
      border-right: 1px solid var(--vp-border);
      display: flex;
      flex-direction: column;
      padding: 14px 10px;
      gap: 12px;
      overflow-y: auto;
    }
    .vp-me-tile {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--vp-border);
    }
    .vp-me-avatar {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      background: rgba(139, 92, 246, 0.16);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      flex: none;
    }
    .vp-me-meta { min-width: 0; flex: 1; }
    .vp-me-handle {
      font-weight: 600;
      font-size: 13px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .vp-me-sub {
      font-size: 11px;
      color: var(--vp-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-top: 1px;
    }
    .vp-nav { display: flex; flex-direction: column; gap: 3px; }
    .vp-nav-btn {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      width: 100%;
      padding: 8px 10px;
      border: 1px solid transparent;
      border-radius: 8px;
      background: transparent;
      color: var(--vp-muted);
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      text-align: left;
      transition: background 0.14s, color 0.14s, border-color 0.14s;
    }
    .vp-nav-btn:hover { background: rgba(255, 255, 255, 0.04); color: var(--vp-text); }
    .vp-nav-btn.active {
      background: rgba(255, 255, 255, 0.07);
      border-color: var(--vp-border-strong);
      color: #fff;
      font-weight: 600;
    }
    .vp-nav-left { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .vp-nav-count {
      font-size: 11px;
      font-weight: 600;
      color: var(--vp-text);
      opacity: 0.85;
    }
    .vp-nav-count.alert { color: #f59e0b; }

    .vp-tracker-box {
      margin-top: auto;
      padding: 10px;
      border-top: 1px solid var(--vp-border);
      font-size: 11.5px;
      color: var(--vp-muted);
      line-height: 1.45;
    }
    .vp-tracker-label {
      display: flex;
      align-items: center;
      gap: 6px;
      font-weight: 600;
      color: var(--vp-text);
      margin-bottom: 3px;
    }
    .vp-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      display: inline-block;
      flex: none;
    }
    .vp-dot.online { background: #16a34a; }
    .vp-dot.idle { background: #d97706; }
    .vp-dot.offline { background: #64748b; }

    /* Main Column */
    .vp-main {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .vp-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 11px 20px;
      background: var(--vp-sidebar);
      border-bottom: 1px solid var(--vp-border);
      flex: none;
    }
    .vp-header-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .vp-header-title { font-size: 14px; font-weight: 600; white-space: nowrap; }
    .vp-lookup-form {
      display: flex;
      align-items: center;
      gap: 6px;
      max-width: 290px;
      width: 100%;
    }
    .vp-input, .vp-textarea, .vp-select {
      background: #0c0916;
      border: 1px solid var(--vp-border-strong);
      border-radius: 7px;
      color: var(--vp-text);
      padding: 6px 10px;
      font-size: 12.5px;
      font-family: inherit;
      outline: none;
      transition: border-color 0.14s;
    }
    .vp-input:focus, .vp-textarea:focus, .vp-select:focus { border-color: var(--vp-accent); }
    .vp-lookup-form .vp-input { flex: 1; min-width: 0; height: 30px; }

    .vp-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      height: 30px;
      padding: 0 11px;
      border-radius: 7px;
      border: 1px solid var(--vp-border-strong);
      background: rgba(255, 255, 255, 0.05);
      color: var(--vp-text);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.14s, border-color 0.14s, opacity 0.14s;
    }
    .vp-btn:hover:not(:disabled) { background: rgba(255, 255, 255, 0.1); border-color: rgba(255, 255, 255, 0.22); }
    .vp-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .vp-btn.primary {
      background: var(--vp-accent);
      border-color: transparent;
      color: #fff;
    }
    .vp-btn.primary:hover:not(:disabled) { filter: brightness(1.1); }
    .vp-btn.join {
      background: rgba(22, 163, 74, 0.18);
      border-color: rgba(22, 163, 74, 0.48);
      color: #86efac;
    }
    .vp-btn.join:hover:not(:disabled) { background: rgba(22, 163, 74, 0.28); }
    .vp-btn.danger {
      background: rgba(239, 68, 68, 0.12);
      border-color: rgba(239, 68, 68, 0.35);
      color: #fca5a5;
    }
    .vp-btn.danger:hover:not(:disabled) { background: rgba(239, 68, 68, 0.22); }
    .vp-btn.sm { height: 26px; padding: 0 9px; font-size: 11.5px; }

    .vp-body {
      flex: 1;
      overflow-y: auto;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    /* Notice / Guest Banner */
    .vp-banner-notice {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 14px;
      border-radius: 10px;
      background: rgba(139, 92, 246, 0.1);
      border: 1px solid rgba(139, 92, 246, 0.28);
    }
    .vp-inline-msg {
      padding: 8px 12px;
      border-radius: 7px;
      font-size: 12px;
      border: 1px solid var(--vp-border);
      background: rgba(255, 255, 255, 0.03);
    }
    .vp-inline-msg.error { border-color: rgba(239, 68, 68, 0.4); background: rgba(239, 68, 68, 0.1); color: #fecaca; }
    .vp-inline-msg.success { border-color: rgba(22, 163, 74, 0.4); background: rgba(22, 163, 74, 0.1); color: #bbf7d0; }

    /* Profile Hero Banner */
    .vp-hero {
      position: relative;
      border-radius: 12px;
      border: 1px solid var(--vp-border);
      overflow: hidden;
      background: var(--vp-surface);
    }
    .vp-hero-cover {
      position: relative;
      min-height: 152px;
      padding: 20px;
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }
    .vp-hero-scrim {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(11, 8, 20, 0.94) 0%, rgba(11, 8, 20, 0.48) 55%, rgba(11, 8, 20, 0.14) 100%);
      pointer-events: none;
    }
    .vp-hero-identity {
      position: relative;
      z-index: 1;
      display: flex;
      align-items: flex-end;
      gap: 14px;
      min-width: 0;
      flex: 1;
    }
    .vp-avatar-lg {
      width: 68px;
      height: 68px;
      border-radius: 14px;
      background: rgba(11, 8, 20, 0.72);
      border: 2px solid rgba(255, 255, 255, 0.18);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      flex: none;
    }
    .vp-hero-text { min-width: 0; flex: 1; }
    .vp-name-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .vp-display-name { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; color: #fff; }
    .vp-handle-text { font-size: 13px; color: var(--vp-muted); font-weight: 500; }
    .vp-crown {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 11px;
      font-weight: 700;
      color: #fbbf24;
      background: rgba(245, 158, 11, 0.14);
      border: 1px solid rgba(245, 158, 11, 0.4);
      border-radius: 6px;
      padding: 1px 6px;
    }
    .vp-status-line {
      margin-top: 4px;
      font-size: 12.5px;
      color: #d6cff0;
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .vp-bio-line {
      margin-top: 6px;
      font-size: 12.5px;
      color: var(--vp-muted);
      line-height: 1.45;
      max-width: 620px;
    }
    .vp-hero-actions {
      position: relative;
      z-index: 1;
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    /* KPI Strip (single elevation, hairline dividers) */
    .vp-stats-strip {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      border-top: 1px solid var(--vp-border);
      background: var(--vp-surface);
    }
    .vp-stat-cell {
      padding: 12px 16px;
      border-right: 1px solid var(--vp-border);
    }
    .vp-stat-cell:last-child { border-right: none; }
    .vp-stat-label { font-size: 11px; color: var(--vp-muted); text-transform: uppercase; letter-spacing: 0.04em; }
    .vp-stat-value { font-size: 18px; font-weight: 700; margin-top: 3px; color: #fff; }

    /* Sections */
    .vp-section {
      background: var(--vp-surface);
      border: 1px solid var(--vp-border);
      border-radius: 10px;
      overflow: hidden;
    }
    .vp-section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 11px 16px;
      border-bottom: 1px solid var(--vp-border);
    }
    .vp-section-title { font-size: 13px; font-weight: 600; color: #fff; }
    .vp-section-sub { font-size: 11.5px; color: var(--vp-muted); }

    /* Pinned Strip */
    .vp-pinned-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .vp-pinned-item {
      padding: 12px 14px;
      border-right: 1px solid var(--vp-border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      min-width: 0;
    }
    .vp-pinned-item:last-child { border-right: none; }
    .vp-pinned-info { min-width: 0; flex: 1; }
    .vp-pinned-title { font-weight: 600; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .vp-pinned-meta { font-size: 11px; color: var(--vp-muted); margin-top: 2px; }

    /* Two-column Top Games / Sites */
    .vp-two-col {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
    .vp-rank-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 9px 16px;
      border-bottom: 1px solid var(--vp-border);
      transition: background 0.12s;
    }
    .vp-rank-row:last-child { border-bottom: none; }
    .vp-rank-row:hover { background: rgba(255, 255, 255, 0.025); }
    .vp-rank-idx { width: 20px; font-size: 11.5px; color: var(--vp-subtle); text-align: right; flex: none; }
    .vp-rank-main { flex: 1; min-width: 0; }
    .vp-rank-title { font-weight: 600; font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .vp-rank-meta { font-size: 11px; color: var(--vp-muted); margin-top: 2px; }
    .vp-bar-track {
      height: 4px;
      background: rgba(255, 255, 255, 0.07);
      border-radius: 2px;
      margin-top: 5px;
      overflow: hidden;
    }
    .vp-bar-fill {
      height: 100%;
      background: var(--vp-accent);
      border-radius: 2px;
    }
    .vp-rank-right { display: flex; align-items: center; gap: 8px; flex: none; }
    .vp-duration { font-size: 12px; font-weight: 600; color: #e2dcf7; }

    /* Badges Grid */
    .vp-badges-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
    }
    .vp-badge-cell {
      padding: 12px 14px;
      border-right: 1px solid var(--vp-border);
      border-bottom: 1px solid var(--vp-border);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .vp-badge-cell.locked { opacity: 0.62; }
    .vp-badge-top { display: flex; align-items: center; gap: 8px; }
    .vp-badge-icon { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; flex: none; }
    .vp-badge-name { font-weight: 600; font-size: 12.5px; color: #fff; }
    .vp-badge-desc { font-size: 11.5px; color: var(--vp-muted); line-height: 1.35; }
    .vp-badge-prog { font-size: 11px; color: var(--vp-muted); display: flex; justify-content: space-between; }

    /* Friend & Nudge Rows */
    .vp-list-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 16px;
      border-bottom: 1px solid var(--vp-border);
      flex-wrap: wrap;
    }
    .vp-list-row:last-child { border-bottom: none; }
    .vp-list-row:hover { background: rgba(255, 255, 255, 0.025); }
    .vp-friend-left { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
    .vp-avatar-sm {
      width: 36px;
      height: 36px;
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid var(--vp-border);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      flex: none;
    }
    .vp-friend-info { min-width: 0; flex: 1; }
    .vp-friend-name {
      display: flex;
      align-items: center;
      gap: 6px;
      font-weight: 600;
      font-size: 13px;
    }
    .vp-friend-act {
      font-size: 11.5px;
      color: var(--vp-muted);
      margin-top: 2px;
      display: flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .vp-row-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }

    /* Leaderboard Table */
    .vp-table { width: 100%; border-collapse: collapse; }
    .vp-table th {
      text-align: left;
      padding: 9px 14px;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--vp-subtle);
      border-bottom: 1px solid var(--vp-border);
      font-weight: 600;
    }
    .vp-table td {
      padding: 10px 14px;
      border-bottom: 1px solid var(--vp-border);
      vertical-align: middle;
    }
    .vp-table tr:last-child td { border-bottom: none; }
    .vp-table tbody tr { cursor: pointer; transition: background 0.12s; }
    .vp-table tbody tr:hover { background: rgba(255, 255, 255, 0.035); }
    .vp-table tbody tr.is-self { background: rgba(139, 92, 246, 0.1); }
    .vp-rank-medal { font-weight: 700; font-size: 13px; }
    .vp-rank-medal.r1 { color: #fbbf24; }
    .vp-rank-medal.r2 { color: #cbd5e1; }
    .vp-rank-medal.r3 { color: #d97706; }

    /* Customize Form */
    .vp-form-pad { padding: 16px; display: flex; flex-direction: column; gap: 16px; }
    .vp-field-label { display: flex; justify-content: space-between; font-size: 12px; font-weight: 600; margin-bottom: 6px; color: #e2dcf7; }
    .vp-avatar-grid { display: flex; flex-wrap: wrap; gap: 6px; }
    .vp-avatar-opt {
      width: 42px;
      height: 42px;
      padding: 3px;
      border-radius: 10px;
      border: 1px solid var(--vp-border);
      background: rgba(255, 255, 255, 0.03);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      transition: border-color 0.14s, background 0.14s, transform 0.14s;
    }
    .vp-avatar-opt:hover { border-color: rgba(255, 255, 255, 0.28); transform: translateY(-1px); }
    .vp-avatar-opt.selected { border-color: var(--vp-accent); background: rgba(139, 92, 246, 0.22); }
    .vp-banner-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 8px; }
    .vp-banner-opt {
      height: 44px;
      border-radius: 8px;
      border: 2px solid transparent;
      cursor: pointer;
      display: flex;
      align-items: flex-end;
      padding: 4px 8px;
      font-size: 11px;
      font-weight: 600;
      color: #fff;
      text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8);
    }
    .vp-banner-opt.selected { border-color: #fff; }
    .vp-accent-grid { display: flex; flex-wrap: wrap; gap: 8px; }
    .vp-accent-opt {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 5px 10px;
      border-radius: 7px;
      border: 1px solid var(--vp-border);
      background: rgba(255, 255, 255, 0.03);
      color: var(--vp-text);
      font-size: 12px;
      cursor: pointer;
    }
    .vp-accent-opt.selected { border-color: #fff; background: rgba(255, 255, 255, 0.09); }
    .vp-accent-swatch { width: 12px; height: 12px; border-radius: 3px; }

    .vp-toggle-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 0;
      border-bottom: 1px solid var(--vp-border);
    }
    .vp-toggle-row:last-child { border-bottom: none; }
    .vp-empty {
      padding: 26px 18px;
      text-align: center;
      color: var(--vp-muted);
      font-size: 12.5px;
      line-height: 1.5;
    }

    @media (max-width: 720px) {
      .vp-root { flex-direction: column; }
      .vp-sidebar { width: 100%; flex: none; flex-direction: row; align-items: center; border-right: none; border-bottom: 1px solid var(--vp-border); padding: 8px 10px; }
      .vp-me-tile, .vp-tracker-box { display: none; }
      .vp-nav { flex-direction: row; overflow-x: auto; }
      .vp-stats-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .vp-pinned-grid { grid-template-columns: 1fr; }
      .vp-pinned-item { border-right: none; border-bottom: 1px solid var(--vp-border); }
      .vp-two-col { grid-template-columns: 1fr; }
    }
  `;
  document.head.appendChild(style);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function createVaultPlusCrown() {
  const crown = el('span', 'vp-crown');
  crown.append(createCrownEl({ size: 12 }), el('span', '', 'Vault+'));
  crown.title = 'Verified Vault+ Member';
  return crown;
}

export const AppManifest = {
  id: 'profile',
  name: 'Profile & Friends',
  icon: 'profile',
  category: 'Social',
  version: '1.0.0',
  singleton: true,
  defaultSize: { width: 980, height: 640 },
  minSize: { width: 620, height: 440 },

  mount(containerEl, context) {
    mountedCleanups.get(containerEl)?.();
    injectStyles();
    containerEl.replaceChildren();

    // App-local UI state
    let activeTab = context?.launchOptions?.tab || 'profile';
    let inspectedData = null; // null = viewing own profile, else { uid, username, profile, isVaultPlus, presence, online, visibilityBlocked, isFriend, isSelf }
    let lookupError = '';
    let lookupLoading = false;
    let friendFormMsg = { type: '', text: '' };
    let customizeDraft = null;
    let customizeMsg = { type: '', text: '' };
    let usernameMsg = { type: '', text: '' };
    let confirmRemoveUid = null;
    let confirmResetStats = false;
    let catalogGames = [];

    // Load game catalog once for optional pinned favorite suggestions
    fetch('Data/games.json')
      .then(r => r.ok ? r.json() : [])
      .then(list => {
        if (Array.isArray(list)) {
          catalogGames = list
            .filter(g => g && g.title && isSafeHttpUrl(g.url))
            .slice(0, 30)
            .map(g => ({ key: g.title.toLowerCase().replace(/[^a-z0-9]+/g, '_'), title: g.title, url: g.url, type: 'game' }));
        }
      })
      .catch(() => {});

    // Root DOM skeleton
    const root = el('div', 'vp-root');
    const sidebar = el('aside', 'vp-sidebar');
    const main = el('div', 'vp-main');

    // Header
    const header = el('header', 'vp-header');
    const headerLeft = el('div', 'vp-header-left');
    const lookupForm = el('form', 'vp-lookup-form');
    const lookupInput = el('input', 'vp-input');
    lookupInput.type = 'text';
    lookupInput.placeholder = 'Look up @username...';
    lookupInput.setAttribute('aria-label', 'Look up user by username');
    const lookupBtn = el('button', 'vp-btn', 'Look Up');
    lookupBtn.type = 'submit';
    lookupForm.append(lookupInput, lookupBtn);
    header.append(headerLeft, lookupForm);

    const body = el('div', 'vp-body');
    main.append(header, body);
    root.append(sidebar, main);
    containerEl.appendChild(root);

    let socialSnap = socialService.getSnapshot();
    let activitySnap = activityTracker.getStatusSnapshot();

    const syncDraftFromProfile = (force = false) => {
      const p = socialSnap.myProfile;
      if (!p) {
        customizeDraft = null;
        return;
      }
      if (!customizeDraft || force) {
        customizeDraft = {
          displayName: p.displayName || p.username || '',
          avatar: normalizeAvatarId(p.avatar),
          banner: p.banner || 'nebula',
          accentColor: p.accentColor || '#8b5cf6',
          bio: p.bio || '',
          customStatus: p.customStatus || '',
          pinnedItems: (p.pinnedItems || []).map(item => ({ ...item })),
          privacy: { ...(p.privacy || DEFAULT_PRIVACY) }
        };
      }
    };

    const inspectUserByUid = async (uid, fallbackUsername = '') => {
      if (!uid) return;
      if (uid === socialSnap.uid) {
        inspectedData = null;
        activeTab = 'profile';
        render();
        return;
      }
      lookupLoading = true;
      lookupError = '';
      activeTab = 'profile';
      render();
      try {
        inspectedData = await socialService.fetchUserProfile(uid, fallbackUsername);
      } catch (err) {
        lookupError = err?.message || 'Could not load that profile.';
        inspectedData = null;
      } finally {
        lookupLoading = false;
        render();
      }
    };

    lookupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const raw = lookupInput.value.trim();
      if (!raw) return;
      lookupLoading = true;
      lookupError = '';
      activeTab = 'profile';
      render();
      try {
        const res = await socialService.lookupUserByUsername(raw);
        inspectedData = res.isSelf ? null : res;
        lookupInput.value = '';
      } catch (err) {
        lookupError = err?.message || 'User not found.';
      } finally {
        lookupLoading = false;
        render();
      }
    });

    if (context?.launchOptions?.inspectUid) {
      inspectUserByUid(context.launchOptions.inspectUid);
    }

    const openSignIn = () => {
      if (window.authSystem?.showModal) {
        window.authSystem.showModal();
      } else {
        notificationManager.notify({
          title: 'Sign In',
          message: 'Click "Sign In" in the top-right corner of the menu bar.',
          type: 'info'
        });
      }
    };

    // ── Sidebar renderer ───────────────────────────────────────────
    const renderSidebar = () => {
      sidebar.replaceChildren();
      const me = socialSnap.myProfile;
      const accent = me?.accentColor || '#8b5cf6';
      root.style.setProperty('--vp-accent', accent);

      // Identity tile
      const tile = el('div', 'vp-me-tile');
      const meAv = el('div', 'vp-me-avatar');
      meAv.appendChild(createAvatarEl(me?.avatar || 'av_cipher', { size: 34 }));
      tile.appendChild(meAv);
      const meta = el('div', 'vp-me-meta');
      const handleRow = el('div', 'vp-me-handle');
      handleRow.appendChild(el('span', '', socialSnap.isLoggedIn ? `@${me?.username || 'user'}` : 'Guest Mode'));
      if (socialSnap.myVaultPlus) {
        const crownMark = createCrownEl({ size: 13 });
        crownMark.title = 'Verified Vault+ Member';
        handleRow.appendChild(crownMark);
      }
      const subText = !socialSnap.isLoggedIn
        ? 'Local tracking only'
        : (me?.privacy?.showNowPlaying === 'hidden'
          ? 'Appearing Offline'
          : (activitySnap.activeActivity ? activitySnap.activeActivity.title : 'Online'));
      meta.append(handleRow, el('div', 'vp-me-sub', subText));
      tile.appendChild(meta);
      sidebar.appendChild(tile);

      // Navigation tabs
      const nav = el('nav', 'vp-nav');
      const navItems = [
        { id: 'profile',     icon: 'user',    label: 'My Profile',  count: '' },
        { id: 'friends',     icon: 'users',   label: 'Friends',     count: socialSnap.unreadCount > 0 ? String(socialSnap.unreadCount) : (socialSnap.onlineFriendsCount > 0 ? `${socialSnap.onlineFriendsCount} on` : ''), alert: socialSnap.unreadCount > 0 },
        { id: 'leaderboard', icon: 'trophy',  label: 'Leaderboard', count: '' },
        { id: 'customize',   icon: 'palette', label: 'Customize',   count: '' }
      ];

      for (const item of navItems) {
        const btn = el('button', `vp-nav-btn${activeTab === item.id ? ' active' : ''}`);
        btn.type = 'button';
        const left = el('span', 'vp-nav-left');
        left.append(createUiIconEl(item.icon, { size: 15 }), el('span', '', item.label));
        btn.appendChild(left);
        if (item.count) {
          btn.appendChild(el('span', `vp-nav-count vp-num${item.alert ? ' alert' : ''}`, item.count));
        }
        btn.addEventListener('click', () => {
          activeTab = item.id;
          if (item.id === 'profile') {
            inspectedData = null;
            lookupError = '';
          }
          if (item.id === 'customize') {
            syncDraftFromProfile(true);
            customizeMsg = { type: '', text: '' };
          }
          render();
        });
        nav.appendChild(btn);
      }
      sidebar.appendChild(nav);

      // Live tracker readout
      const tracker = el('div', 'vp-tracker-box');
      const act = activitySnap.activeActivity;
      const lbl = el('div', 'vp-tracker-label');
      const dotClass = activitySnap.isCounting ? 'online' : (act ? 'idle' : 'offline');
      lbl.append(el('span', `vp-dot ${dotClass}`), el('span', '', activitySnap.isCounting ? 'Tracking Active' : (act ? 'Paused (Unfocused/Idle)' : 'Tracker Ready')));
      tracker.appendChild(lbl);
      tracker.appendChild(el('div', '', act ? `${act.type === 'game' ? 'Playing' : 'Browsing'} ${act.title}` : 'Open a game or site in Browser to log playtime.'));
      sidebar.appendChild(tracker);
    };

    // ── Header renderer ────────────────────────────────────────────
    const renderHeader = () => {
      headerLeft.replaceChildren();
      if (activeTab === 'profile' && inspectedData) {
        const backBtn = el('button', 'vp-btn sm', '← My Profile');
        backBtn.type = 'button';
        backBtn.addEventListener('click', () => {
          inspectedData = null;
          lookupError = '';
          render();
        });
        headerLeft.append(backBtn, el('span', 'vp-header-title', `@${inspectedData.username}`));
      } else {
        const titles = {
          profile: 'My Profile',
          friends: 'Friends & Now Playing',
          leaderboard: 'Weekly Friends Leaderboard',
          customize: 'Customize & Privacy'
        };
        headerLeft.appendChild(el('span', 'vp-header-title', titles[activeTab] || 'Profile & Friends'));
      }
    };

    // ── Tab 1: Profile & Friend Inspector ──────────────────────────
    const renderProfileView = () => {
      if (lookupLoading) {
        body.appendChild(el('div', 'vp-empty', 'Loading profile...'));
        return;
      }
      if (lookupError) {
        body.appendChild(el('div', 'vp-inline-msg error', lookupError));
      }

      // Inspecting someone else whose profile is Friends Only
      if (inspectedData && inspectedData.visibilityBlocked) {
        const privSection = el('section', 'vp-section');
        const pad = el('div', 'vp-form-pad');
        const titleRow = el('div', 'vp-name-row');
        titleRow.appendChild(el('span', 'vp-display-name', `@${inspectedData.username}`));
        if (inspectedData.isVaultPlus) titleRow.appendChild(createVaultPlusCrown());
        pad.appendChild(titleRow);
        pad.appendChild(el('div', 'vp-bio-line', 'This profile is set to Friends Only. Send a friend request to view their stats, pinned favorites, and Now Playing status.'));

        const actions = el('div', 'vp-row-actions');
        const alreadySent = socialSnap.sentRequests.some(r => r.toUid === inspectedData.uid);
        const incoming = socialSnap.incomingRequests.find(r => r.fromUid === inspectedData.uid);

        if (incoming) {
          const accBtn = el('button', 'vp-btn primary', 'Accept Friend Request');
          accBtn.type = 'button';
          accBtn.addEventListener('click', async () => {
            await socialService.acceptFriendRequest(inspectedData.uid);
            await inspectUserByUid(inspectedData.uid, inspectedData.username);
          });
          actions.appendChild(accBtn);
        } else if (alreadySent) {
          actions.appendChild(el('span', 'vp-section-sub', 'Friend request pending...'));
        } else if (socialSnap.isLoggedIn) {
          const addBtn = el('button', 'vp-btn primary', 'Send Friend Request');
          addBtn.type = 'button';
          addBtn.addEventListener('click', async () => {
            try {
              await socialService.sendFriendRequestToUid(inspectedData.uid, inspectedData.username);
              notificationManager.notify({ title: 'Request Sent', message: `Sent friend request to @${inspectedData.username}.`, type: 'success' });
              render();
            } catch (err) {
              notificationManager.notify({ title: 'Could Not Add', message: err.message, type: 'warning' });
            }
          });
          actions.appendChild(addBtn);
        } else {
          const signBtn = el('button', 'vp-btn primary', 'Sign In to Add Friend');
          signBtn.type = 'button';
          signBtn.addEventListener('click', openSignIn);
          actions.appendChild(signBtn);
        }

        pad.appendChild(actions);
        privSection.appendChild(pad);
        body.appendChild(privSection);
        return;
      }

      const isInspecting = !!inspectedData;
      const liveFriend = isInspecting ? socialSnap.friendsList.find(f => f.uid === inspectedData.uid) : null;
      const profile = isInspecting
        ? (liveFriend?.profile || inspectedData.profile)
        : (socialSnap.isLoggedIn
          ? socialSnap.myProfile
          : {
              uid: null,
              username: 'guest',
              displayName: 'Guest Player',
              avatar: 'av_cipher',
              banner: 'nebula',
              accentColor: '#8b5cf6',
              bio: 'Playing locally in Guest Mode. Sign in to save stats to the cloud and connect with friends.',
              customStatus: '',
              privacy: DEFAULT_PRIVACY,
              pinnedItems: [],
              stats: activitySnap.localStats
            });

      if (!profile) {
        body.appendChild(el('div', 'vp-empty', 'Loading your profile...'));
        return;
      }

      const isVaultPlus = isInspecting ? (liveFriend ? liveFriend.isVaultPlus : inspectedData.isVaultPlus) : socialSnap.myVaultPlus;
      const presence = isInspecting ? (liveFriend ? liveFriend.presence : inspectedData.presence) : null;
      const isOnline = isInspecting ? (liveFriend ? liveFriend.online : inspectedData.online) : (socialSnap.isLoggedIn && profile.privacy?.showNowPlaying !== 'hidden');

      if (!isInspecting && !socialSnap.isLoggedIn) {
        const notice = el('div', 'vp-banner-notice');
        const msgWrap = el('div');
        msgWrap.append(
          el('div', 'vp-section-title', 'Guest Mode — On-Device Tracking Only'),
          el('div', 'vp-section-sub', 'Sign in with an account to unlock friends, cloud sync, custom profiles, and the weekly leaderboard.')
        );
        const signBtn = el('button', 'vp-btn primary', 'Sign In');
        signBtn.type = 'button';
        signBtn.addEventListener('click', openSignIn);
        notice.append(msgWrap, signBtn);
        body.appendChild(notice);
      }

      // Hero Banner Card
      const hero = el('section', 'vp-hero');
      const cover = el('div', 'vp-hero-cover');
      cover.style.background = getBannerCss(profile.banner);
      cover.appendChild(el('div', 'vp-hero-scrim'));

      const ident = el('div', 'vp-hero-identity');
      const av = el('div', 'vp-avatar-lg');
      av.appendChild(createAvatarEl(profile.avatar || 'av_cipher', { size: 64 }));
      av.style.borderColor = profile.accentColor || '#8b5cf6';
      ident.appendChild(av);

      const textCol = el('div', 'vp-hero-text');
      const nameRow = el('div', 'vp-name-row');
      nameRow.appendChild(el('span', 'vp-display-name', profile.displayName || profile.username));
      nameRow.appendChild(el('span', 'vp-handle-text', `@${profile.username}`));
      if (isVaultPlus) nameRow.appendChild(createVaultPlusCrown());
      textCol.appendChild(nameRow);

      // Status / Live Activity line
      const statusLine = el('div', 'vp-status-line');
      if (isInspecting) {
        statusLine.appendChild(el('span', `vp-dot ${isOnline ? 'online' : 'offline'}`));
        if (isOnline && presence && (presence.state === 'playing' || presence.state === 'browsing')) {
          const verb = presence.state === 'playing' ? 'Playing' : 'Browsing';
          const elapsed = formatElapsed(presence.startedAt);
          statusLine.appendChild(el('span', '', `${verb} ${presence.title}${elapsed ? ` · ${elapsed}` : ''}`));
        } else {
          statusLine.appendChild(el('span', '', isOnline ? 'Online' : 'Offline'));
        }
      } else {
        const myAct = activitySnap.activeActivity;
        const hidden = profile.privacy?.showNowPlaying === 'hidden';
        statusLine.appendChild(el('span', `vp-dot ${hidden ? 'offline' : (myAct ? 'online' : 'online')}`));
        if (hidden) {
          statusLine.appendChild(el('span', '', 'Appearing Offline'));
        } else if (myAct) {
          statusLine.appendChild(el('span', '', `${myAct.type === 'game' ? 'Playing' : 'Browsing'} ${myAct.title}`));
        } else {
          statusLine.appendChild(el('span', '', socialSnap.isLoggedIn ? 'Online' : 'Local Session'));
        }
      }
      if (profile.customStatus) {
        statusLine.appendChild(el('span', '', `· "${profile.customStatus}"`));
      }
      textCol.appendChild(statusLine);

      if (profile.bio) {
        textCol.appendChild(el('div', 'vp-bio-line', profile.bio));
      }
      ident.appendChild(textCol);

      // Action buttons in hero
      const heroActions = el('div', 'vp-hero-actions');
      if (!isInspecting && socialSnap.isLoggedIn) {
        const editBtn = el('button', 'vp-btn', 'Customize Profile');
        editBtn.type = 'button';
        editBtn.addEventListener('click', () => {
          activeTab = 'customize';
          syncDraftFromProfile(true);
          render();
        });
        heroActions.appendChild(editBtn);
      } else if (isInspecting) {
        const isMutual = !!liveFriend;
        if (isOnline && presence?.url && isSafeHttpUrl(presence.url)) {
          const joinBtn = el('button', 'vp-btn join');
          joinBtn.type = 'button';
          joinBtn.append(el('span', '', 'Join Now'), createUiIconEl('arrow-up-right', { size: 13 }));
          joinBtn.addEventListener('click', () => {
            socialService.joinActivityUrl(presence.url, presence.title, presence.type === 'game' ? 'game' : 'site');
          });
          heroActions.appendChild(joinBtn);
        }
        if (isMutual) {
          const cd = socialService.getNudgeCooldownRemaining(inspectedData.uid);
          const waveBtn = el('button', 'vp-btn');
          waveBtn.type = 'button';
          if (cd > 0) {
            waveBtn.textContent = `Waved (${cd}s)`;
          } else {
            waveBtn.append(createUiIconEl('wave', { size: 13 }), el('span', '', 'Wave'));
          }
          waveBtn.disabled = cd > 0;
          waveBtn.addEventListener('click', async () => {
            try {
              await socialService.sendWave(inspectedData.uid);
              notificationManager.notify({ title: 'Wave Sent', message: `Waved at @${profile.username}!`, type: 'success' });
              render();
            } catch (err) {
              notificationManager.notify({ title: 'Wave', message: err.message, type: 'warning' });
            }
          });
          heroActions.appendChild(waveBtn);

          if (activitySnap.activeActivity && isSafeHttpUrl(activitySnap.activeActivity.url)) {
            const invBtn = el('button', 'vp-btn primary', 'Invite to Play');
            invBtn.type = 'button';
            invBtn.disabled = cd > 0;
            invBtn.addEventListener('click', async () => {
              try {
                await socialService.sendInvite(inspectedData.uid, activitySnap.activeActivity);
                notificationManager.notify({ title: 'Invite Sent', message: `Invited @${profile.username} to ${activitySnap.activeActivity.title}.`, type: 'success' });
                render();
              } catch (err) {
                notificationManager.notify({ title: 'Invite', message: err.message, type: 'warning' });
              }
            });
            heroActions.appendChild(invBtn);
          }
        } else if (socialSnap.isLoggedIn) {
          const alreadySent = socialSnap.sentRequests.some(r => r.toUid === inspectedData.uid);
          const addBtn = el('button', 'vp-btn primary', alreadySent ? 'Request Sent' : '+ Add Friend');
          addBtn.type = 'button';
          addBtn.disabled = alreadySent;
          addBtn.addEventListener('click', async () => {
            try {
              const res = await socialService.sendFriendRequestToUid(inspectedData.uid, profile.username);
              notificationManager.notify({
                title: res.status === 'accepted' ? 'Now Friends' : 'Request Sent',
                message: res.status === 'accepted' ? `You and @${profile.username} are now friends!` : `Friend request sent to @${profile.username}.`,
                type: 'success'
              });
              render();
            } catch (err) {
              notificationManager.notify({ title: 'Add Friend', message: err.message, type: 'warning' });
            }
          });
          heroActions.appendChild(addBtn);
        }
      }

      cover.append(ident, heroActions);
      hero.appendChild(cover);

      // 4-Stat KPI Strip
      const stats = profile.stats || {};
      const strip = el('div', 'vp-stats-strip');
      const kpis = [
        { label: 'Total Playtime', value: formatDuration(stats.totalSeconds || 0) },
        { label: 'This Week',      value: formatDuration(stats.weeklySeconds || 0) },
        { label: 'Current Streak', value: `${stats.currentStreak || 0}d` },
        isInspecting
          ? { label: 'Best Streak', value: `${stats.longestStreak || 0}d` }
          : { label: 'Friends', value: String(socialSnap.friendsList.length) }
      ];
      for (const kpi of kpis) {
        const cell = el('div', 'vp-stat-cell');
        cell.append(el('div', 'vp-stat-label', kpi.label), el('div', 'vp-stat-value vp-num', kpi.value));
        strip.appendChild(cell);
      }
      hero.appendChild(strip);
      body.appendChild(hero);

      // Pinned Favorites Strip
      const pins = profile.pinnedItems || [];
      if (pins.length > 0 || !isInspecting) {
        const pinSec = el('section', 'vp-section');
        const pHead = el('div', 'vp-section-head');
        pHead.append(
          el('span', 'vp-section-title', 'Pinned Favorites'),
          el('span', 'vp-section-sub', `${pins.length} / 3 pinned`)
        );
        pinSec.appendChild(pHead);

        if (pins.length === 0) {
          pinSec.appendChild(el('div', 'vp-empty', 'Pin up to 3 favorite games or sites in Customize to showcase them on your profile.'));
        } else {
          const grid = el('div', 'vp-pinned-grid');
          for (const pin of pins) {
            const card = el('div', 'vp-pinned-item');
            const info = el('div', 'vp-pinned-info');
            info.append(
              el('div', 'vp-pinned-title', pin.title),
              el('div', 'vp-pinned-meta', pin.type === 'game' ? 'Pinned Game' : 'Pinned Site')
            );
            const launchBtn = el('button', 'vp-btn sm');
            launchBtn.type = 'button';
            launchBtn.append(el('span', '', 'Launch'), createUiIconEl('arrow-up-right', { size: 12 }));
            launchBtn.addEventListener('click', () => {
              socialService.joinActivityUrl(pin.url, pin.title, pin.type);
            });
            card.append(info, launchBtn);
            grid.appendChild(card);
          }
          pinSec.appendChild(grid);
        }
        body.appendChild(pinSec);
      }

      // Two-Column Top Games & Most Visited Sites
      const twoCol = el('div', 'vp-two-col');

      // Column 1: Top Played Games
      const gamesSec = el('section', 'vp-section');
      const gHead = el('div', 'vp-section-head');
      const gamesList = Object.values(stats.games || {})
        .filter(g => g && typeof g.title === 'string')
        .sort((a, b) => (b.seconds || 0) - (a.seconds || 0))
        .slice(0, 8);
      gHead.append(el('span', 'vp-section-title', 'Most Played Games'), el('span', 'vp-section-sub vp-num', `${gamesList.length} tracked`));
      gamesSec.appendChild(gHead);

      if (gamesList.length === 0) {
        gamesSec.appendChild(el('div', 'vp-empty', 'No games tracked yet. Launch a game from Vault Games or Vault Hub to start recording active playtime.'));
      } else {
        const maxSec = Math.max(1, gamesList[0].seconds || 1);
        gamesList.forEach((g, idx) => {
          const row = el('div', 'vp-rank-row');
          row.appendChild(el('span', 'vp-rank-idx vp-num', `#${idx + 1}`));
          const mainCol = el('div', 'vp-rank-main');
          mainCol.appendChild(el('div', 'vp-rank-title', g.title));
          const sess = Math.max(1, Number(g.sessions) || 1);
          mainCol.appendChild(el('div', 'vp-rank-meta', `${sess} ${sess === 1 ? 'session' : 'sessions'} · ${formatRelativeTime(g.lastPlayedAt)}`));
          const barTrack = el('div', 'vp-bar-track');
          const barFill = el('div', 'vp-bar-fill');
          barFill.style.width = `${Math.max(4, Math.round(((g.seconds || 0) / maxSec) * 100))}%`;
          barFill.style.background = profile.accentColor || '#8b5cf6';
          barTrack.appendChild(barFill);
          mainCol.appendChild(barTrack);

          const rightCol = el('div', 'vp-rank-right');
          rightCol.appendChild(el('span', 'vp-duration vp-num', formatDuration(g.seconds || 0)));
          if (isSafeHttpUrl(g.url)) {
            const playBtn = el('button', 'vp-btn sm', 'Play');
            playBtn.type = 'button';
            playBtn.addEventListener('click', () => socialService.joinActivityUrl(g.url, g.title, 'game'));
            rightCol.appendChild(playBtn);
          }
          row.append(mainCol, rightCol);
          gamesSec.appendChild(row);
        });
      }

      // Column 2: Most Visited Sites
      const sitesSec = el('section', 'vp-section');
      const sHead = el('div', 'vp-section-head');
      const hideSitesForVisitor = isInspecting && profile.privacy?.showSites === false;
      const sitesList = hideSitesForVisitor
        ? []
        : Object.values(stats.sites || {})
            .filter(s => s && typeof s.title === 'string')
            .sort((a, b) => (b.seconds || 0) - (a.seconds || 0))
            .slice(0, 8);
      sHead.append(el('span', 'vp-section-title', 'Most Visited Sites'), el('span', 'vp-section-sub vp-num', hideSitesForVisitor ? 'Private' : `${sitesList.length} tracked`));
      sitesSec.appendChild(sHead);

      if (hideSitesForVisitor) {
        sitesSec.appendChild(el('div', 'vp-empty', `@${profile.username} keeps their visited sites private.`));
      } else if (sitesList.length === 0) {
        sitesSec.appendChild(el('div', 'vp-empty', 'No websites tracked yet. Browse websites inside Vault Browser to see your top destinations.'));
      } else {
        const maxSec = Math.max(1, sitesList[0].seconds || 1);
        sitesList.forEach((s, idx) => {
          const row = el('div', 'vp-rank-row');
          row.appendChild(el('span', 'vp-rank-idx vp-num', `#${idx + 1}`));
          const mainCol = el('div', 'vp-rank-main');
          mainCol.appendChild(el('div', 'vp-rank-title', s.title || s.host));
          const visits = Math.max(1, Number(s.visits) || 1);
          mainCol.appendChild(el('div', 'vp-rank-meta', `${s.host || ''} · ${visits} ${visits === 1 ? 'visit' : 'visits'} · ${formatRelativeTime(s.lastVisitedAt)}`));
          const barTrack = el('div', 'vp-bar-track');
          const barFill = el('div', 'vp-bar-fill');
          barFill.style.width = `${Math.max(4, Math.round(((s.seconds || 0) / maxSec) * 100))}%`;
          barFill.style.background = profile.accentColor || '#8b5cf6';
          barTrack.appendChild(barFill);
          mainCol.appendChild(barTrack);

          const rightCol = el('div', 'vp-rank-right');
          rightCol.appendChild(el('span', 'vp-duration vp-num', formatDuration(s.seconds || 0)));
          if (isSafeHttpUrl(s.url)) {
            const openBtn = el('button', 'vp-btn sm', 'Open');
            openBtn.type = 'button';
            openBtn.addEventListener('click', () => socialService.joinActivityUrl(s.url, s.title || s.host, 'site'));
            rightCol.appendChild(openBtn);
          }
          row.append(mainCol, rightCol);
          sitesSec.appendChild(row);
        });
      }

      twoCol.append(gamesSec, sitesSec);
      body.appendChild(twoCol);

      // Badges & Milestones Grid
      const badgeSec = el('section', 'vp-section');
      const badges = computeBadges(profile, isInspecting ? 0 : socialSnap.friendsList.length, isVaultPlus);
      const earnedCount = badges.filter(b => b.earned).length;
      const bHead = el('div', 'vp-section-head');
      bHead.append(el('span', 'vp-section-title', 'Badges & Milestones'), el('span', 'vp-section-sub vp-num', `${earnedCount} / ${badges.length} unlocked`));
      badgeSec.appendChild(bHead);

      const bGrid = el('div', 'vp-badges-grid');
      for (const b of badges) {
        const cell = el('div', `vp-badge-cell${b.earned ? '' : ' locked'}`);
        const top = el('div', 'vp-badge-top');
        const bIconWrap = el('span', 'vp-badge-icon');
        if (b.icon === 'crown-gold') {
          bIconWrap.appendChild(createCrownEl({ size: 17 }));
        } else {
          bIconWrap.appendChild(createUiIconEl(b.icon, {
            size: 17,
            color: b.earned ? (profile.accentColor || '#c084fc') : '#94a3b8'
          }));
        }
        top.append(bIconWrap, el('span', 'vp-badge-name', b.name));
        cell.appendChild(top);
        cell.appendChild(el('div', 'vp-badge-desc', b.description));

        const progRow = el('div', 'vp-badge-prog vp-num');
        progRow.append(el('span', '', b.progressText), el('span', '', `${b.progressPct}%`));
        cell.appendChild(progRow);

        const track = el('div', 'vp-bar-track');
        const fill = el('div', 'vp-bar-fill');
        fill.style.width = `${b.progressPct}%`;
        fill.style.background = b.isGold ? '#f59e0b' : (b.earned ? (profile.accentColor || '#8b5cf6') : '#64748b');
        track.appendChild(fill);
        cell.appendChild(track);
        bGrid.appendChild(cell);
      }
      badgeSec.appendChild(bGrid);
      body.appendChild(badgeSec);
    };

    // ── Tab 2: Friends & Now Playing ───────────────────────────────
    const renderFriendsView = () => {
      if (!socialSnap.isLoggedIn) {
        const sec = el('section', 'vp-section');
        const empty = el('div', 'vp-empty');
        empty.appendChild(el('div', 'vp-section-title', 'Sign in to add friends & see Now Playing'));
        empty.appendChild(el('p', '', 'Connect with friends by @username, jump into their active games in one click, and send quick waves or invites.'));
        const btn = el('button', 'vp-btn primary', 'Sign In');
        btn.type = 'button';
        btn.addEventListener('click', openSignIn);
        empty.appendChild(btn);
        sec.appendChild(empty);
        body.appendChild(sec);
        return;
      }

      // Add Friend Bar
      const addSec = el('section', 'vp-section');
      const addHead = el('div', 'vp-section-head');
      addHead.append(el('span', 'vp-section-title', 'Add Friend by @username'), el('span', 'vp-section-sub', 'Mutual consent required · Emails stay private'));
      addSec.appendChild(addHead);

      const addBody = el('div', 'vp-form-pad');
      const form = el('form');
      form.style.cssText = 'display:flex; gap:8px; flex-wrap:wrap;';
      const input = el('input', 'vp-input');
      input.type = 'text';
      input.placeholder = 'Enter @username (e.g. alex_plays)';
      input.style.flex = '1';
      input.style.minWidth = '180px';
      const sendBtn = el('button', 'vp-btn primary', 'Send Request');
      sendBtn.type = 'submit';
      form.append(input, sendBtn);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const handle = input.value.trim();
        if (!handle) return;
        sendBtn.disabled = true;
        friendFormMsg = { type: '', text: '' };
        try {
          const res = await socialService.sendFriendRequestByUsername(handle);
          input.value = '';
          friendFormMsg = {
            type: 'success',
            text: res.status === 'accepted'
              ? `You and @${res.username} are now mutual friends!`
              : `Friend request sent to @${res.username}.`
          };
        } catch (err) {
          friendFormMsg = { type: 'error', text: err?.message || 'Could not send friend request.' };
        } finally {
          sendBtn.disabled = false;
          render();
        }
      });
      addBody.appendChild(form);
      if (friendFormMsg.text) {
        addBody.appendChild(el('div', `vp-inline-msg ${friendFormMsg.type}`, friendFormMsg.text));
      }
      addSec.appendChild(addBody);
      body.appendChild(addSec);

      // Recent Nudges (Waves & Invites)
      if (socialSnap.nudges.length > 0) {
        const nudgeSec = el('section', 'vp-section');
        const nHead = el('div', 'vp-section-head');
        nHead.append(el('span', 'vp-section-title', 'Recent Nudges'), el('span', 'vp-section-sub vp-num', `${socialSnap.nudges.length} active`));
        nudgeSec.appendChild(nHead);

        for (const n of socialSnap.nudges) {
          const row = el('div', 'vp-list-row');
          const left = el('div', 'vp-friend-left');
          const nAv = el('div', 'vp-avatar-sm');
          if (n.type === 'invite') {
            nAv.appendChild(createUiIconEl('gamepad', { size: 18, color: '#c084fc' }));
          } else {
            nAv.appendChild(createAvatarEl(n.fromAvatar || 'av_cipher', { size: 36 }));
          }
          left.appendChild(nAv);
          const info = el('div', 'vp-friend-info');
          info.appendChild(el('div', 'vp-friend-name', n.type === 'invite'
            ? `@${n.fromUsername} invited you to play "${n.title || 'Game'}"`
            : `@${n.fromUsername} waved at you!`));
          info.appendChild(el('div', 'vp-friend-act', formatRelativeTime(n.createdAt)));
          left.appendChild(info);

          const actions = el('div', 'vp-row-actions');
          if (n.type === 'invite' && isSafeHttpUrl(n.url)) {
            const joinBtn = el('button', 'vp-btn sm join');
            joinBtn.type = 'button';
            joinBtn.append(el('span', '', 'Join'), createUiIconEl('arrow-up-right', { size: 12 }));
            joinBtn.addEventListener('click', () => {
              socialService.joinActivityUrl(n.url, n.title || 'Game', 'game');
              socialService.dismissNudge(n.id);
            });
            actions.appendChild(joinBtn);
          } else {
            const waveBack = el('button', 'vp-btn sm');
            waveBack.type = 'button';
            waveBack.append(createUiIconEl('wave', { size: 13 }), el('span', '', 'Wave Back'));
            waveBack.addEventListener('click', async () => {
              try {
                await socialService.sendWave(n.fromUid);
                await socialService.dismissNudge(n.id);
                notificationManager.notify({ title: 'Waved Back', message: `Waved back at @${n.fromUsername}!`, type: 'success' });
              } catch (err) {
                notificationManager.notify({ title: 'Wave', message: err.message, type: 'warning' });
              }
            });
            actions.appendChild(waveBack);
          }
          const dismissBtn = el('button', 'vp-btn sm', 'Dismiss');
          dismissBtn.type = 'button';
          dismissBtn.addEventListener('click', () => socialService.dismissNudge(n.id));
          actions.appendChild(dismissBtn);

          row.append(left, actions);
          nudgeSec.appendChild(row);
        }
        body.appendChild(nudgeSec);
      }

      // Incoming & Sent Requests
      if (socialSnap.incomingRequests.length > 0 || socialSnap.sentRequests.length > 0) {
        const reqSec = el('section', 'vp-section');
        const rHead = el('div', 'vp-section-head');
        rHead.append(
          el('span', 'vp-section-title', 'Friend Requests'),
          el('span', 'vp-section-sub vp-num', `${socialSnap.incomingRequests.length} incoming · ${socialSnap.sentRequests.length} sent`)
        );
        reqSec.appendChild(rHead);

        for (const req of socialSnap.incomingRequests) {
          const row = el('div', 'vp-list-row');
          const left = el('div', 'vp-friend-left');
          const reqAv = el('div', 'vp-avatar-sm');
          reqAv.appendChild(createAvatarEl(req.fromAvatar || 'av_cipher', { size: 36 }));
          left.appendChild(reqAv);
          const info = el('div', 'vp-friend-info');
          info.append(
            el('div', 'vp-friend-name', `@${req.fromUsername}`),
            el('div', 'vp-friend-act', `Incoming request · ${formatRelativeTime(req.createdAt)}`)
          );
          left.appendChild(info);

          const actions = el('div', 'vp-row-actions');
          const acc = el('button', 'vp-btn sm primary', 'Accept');
          acc.type = 'button';
          acc.addEventListener('click', () => socialService.acceptFriendRequest(req.fromUid));
          const dec = el('button', 'vp-btn sm', 'Decline');
          dec.type = 'button';
          dec.addEventListener('click', () => socialService.declineFriendRequest(req.fromUid));
          actions.append(acc, dec);
          row.append(left, actions);
          reqSec.appendChild(row);
        }

        for (const sent of socialSnap.sentRequests) {
          const row = el('div', 'vp-list-row');
          const left = el('div', 'vp-friend-left');
          const sentAv = el('div', 'vp-avatar-sm');
          sentAv.appendChild(createUiIconEl('mail', { size: 17, color: '#a78bfa' }));
          left.appendChild(sentAv);
          const info = el('div', 'vp-friend-info');
          info.append(
            el('div', 'vp-friend-name', `@${sent.toUsername}`),
            el('div', 'vp-friend-act', `Sent · Waiting for acceptance`)
          );
          left.appendChild(info);

          const cancelBtn = el('button', 'vp-btn sm', 'Cancel');
          cancelBtn.type = 'button';
          cancelBtn.addEventListener('click', () => socialService.cancelFriendRequest(sent.toUid));
          row.append(left, cancelBtn);
          reqSec.appendChild(row);
        }

        body.appendChild(reqSec);
      }

      // Mutual Friends & Now Playing List
      const listSec = el('section', 'vp-section');
      const lHead = el('div', 'vp-section-head');
      lHead.append(
        el('span', 'vp-section-title', 'Mutual Friends & Now Playing'),
        el('span', 'vp-section-sub vp-num', `${socialSnap.onlineFriendsCount} online · ${socialSnap.friendsList.length} total`)
      );
      listSec.appendChild(lHead);

      if (socialSnap.friendsList.length === 0) {
        listSec.appendChild(el('div', 'vp-empty', 'No friends yet. Enter a friend’s @username above to send your first request.'));
      } else {
        const myAct = activitySnap.activeActivity;
        const canInviteNow = !!(myAct && isSafeHttpUrl(myAct.url));

        for (const f of socialSnap.friendsList) {
          const p = f.profile;
          const row = el('div', 'vp-list-row');

          const left = el('div', 'vp-friend-left');
          const fAv = el('div', 'vp-avatar-sm');
          fAv.appendChild(createAvatarEl(p?.avatar || 'av_cipher', { size: 36 }));
          left.appendChild(fAv);
          const info = el('div', 'vp-friend-info');

          const nameLine = el('div', 'vp-friend-name');
          nameLine.appendChild(el('span', '', p?.displayName || p?.username || 'Friend'));
          nameLine.appendChild(el('span', 'vp-handle-text', `@${p?.username || 'user'}`));
          if (f.isVaultPlus) nameLine.appendChild(createVaultPlusCrown());
          info.appendChild(nameLine);

          const actLine = el('div', 'vp-friend-act');
          actLine.appendChild(el('span', `vp-dot ${f.online ? 'online' : 'offline'}`));
          if (f.online && f.presence && (f.presence.state === 'playing' || f.presence.state === 'browsing')) {
            const verb = f.presence.state === 'playing' ? 'Playing' : 'Browsing';
            const elap = formatElapsed(f.presence.startedAt);
            actLine.appendChild(el('span', '', `${verb} ${f.presence.title}${elap ? ` · ${elap}` : ''}`));
          } else if (f.online) {
            actLine.appendChild(el('span', '', p?.customStatus ? `Online · "${p.customStatus}"` : 'Online'));
          } else {
            actLine.appendChild(el('span', '', p?.customStatus ? `Offline · "${p.customStatus}"` : 'Offline'));
          }
          info.appendChild(actLine);
          left.appendChild(info);

          const actions = el('div', 'vp-row-actions');

          if (f.online && f.presence?.url && isSafeHttpUrl(f.presence.url)) {
            const joinBtn = el('button', 'vp-btn sm join');
            joinBtn.type = 'button';
            joinBtn.append(el('span', '', 'Join'), createUiIconEl('arrow-up-right', { size: 12 }));
            joinBtn.addEventListener('click', () => {
              socialService.joinActivityUrl(f.presence.url, f.presence.title, f.presence.type === 'game' ? 'game' : 'site');
            });
            actions.appendChild(joinBtn);
          }

          const viewBtn = el('button', 'vp-btn sm', 'Profile');
          viewBtn.type = 'button';
          viewBtn.addEventListener('click', () => inspectUserByUid(f.uid, p?.username));
          actions.appendChild(viewBtn);

          const cd = socialService.getNudgeCooldownRemaining(f.uid);
          const waveBtn = el('button', 'vp-btn sm');
          waveBtn.type = 'button';
          if (cd > 0) {
            waveBtn.textContent = `${cd}s`;
          } else {
            waveBtn.append(createUiIconEl('wave', { size: 13 }), el('span', '', 'Wave'));
          }
          waveBtn.disabled = cd > 0;
          waveBtn.addEventListener('click', async () => {
            try {
              await socialService.sendWave(f.uid);
              notificationManager.notify({ title: 'Wave Sent', message: `Waved at @${p?.username}!`, type: 'success' });
              render();
            } catch (err) {
              notificationManager.notify({ title: 'Wave', message: err.message, type: 'warning' });
            }
          });
          actions.appendChild(waveBtn);

          if (canInviteNow) {
            const invBtn = el('button', 'vp-btn sm primary', 'Invite');
            invBtn.type = 'button';
            invBtn.disabled = cd > 0;
            invBtn.title = `Invite @${p?.username} to join ${myAct.title}`;
            invBtn.addEventListener('click', async () => {
              try {
                await socialService.sendInvite(f.uid, myAct);
                notificationManager.notify({ title: 'Invite Sent', message: `Invited @${p?.username} to ${myAct.title}.`, type: 'success' });
                render();
              } catch (err) {
                notificationManager.notify({ title: 'Invite', message: err.message, type: 'warning' });
              }
            });
            actions.appendChild(invBtn);
          }

          const remBtn = el('button', `vp-btn sm${confirmRemoveUid === f.uid ? ' danger' : ''}`, confirmRemoveUid === f.uid ? 'Confirm Remove?' : 'Remove');
          remBtn.type = 'button';
          remBtn.addEventListener('click', async () => {
            if (confirmRemoveUid !== f.uid) {
              confirmRemoveUid = f.uid;
              render();
              return;
            }
            confirmRemoveUid = null;
            await socialService.removeFriend(f.uid);
            notificationManager.notify({ title: 'Friend Removed', message: `Removed @${p?.username} from your friends list.`, type: 'info' });
          });
          actions.appendChild(remBtn);

          row.append(left, actions);
          listSec.appendChild(row);
        }
      }
      body.appendChild(listSec);
    };

    // ── Tab 3: Weekly Friends Leaderboard ──────────────────────────
    const renderLeaderboardView = () => {
      if (!socialSnap.isLoggedIn) {
        const sec = el('section', 'vp-section');
        const empty = el('div', 'vp-empty');
        empty.appendChild(el('div', 'vp-section-title', 'Weekly Friends Leaderboard'));
        empty.appendChild(el('p', '', 'Sign in and add friends to compare active weekly playtime and daily streaks.'));
        const btn = el('button', 'vp-btn primary', 'Sign In');
        btn.type = 'button';
        btn.addEventListener('click', openSignIn);
        empty.appendChild(btn);
        sec.appendChild(empty);
        body.appendChild(sec);
        return;
      }

      const lb = socialService.getWeeklyLeaderboard();
      const sec = el('section', 'vp-section');
      const head = el('div', 'vp-section-head');
      head.append(
        el('span', 'vp-section-title', `Week of ${lb.weekRangeLabel}`),
        el('span', 'vp-section-sub', 'Active focused time · Resets Mondays')
      );
      sec.appendChild(head);

      const table = el('table', 'vp-table');
      const thead = el('thead');
      const hr = el('tr');
      ['Rank', 'Player', 'Top Game / Site', 'Streak', 'This Week'].forEach((label, i) => {
        const th = el('th', '', label);
        if (i >= 3) th.style.textAlign = 'right';
        hr.appendChild(th);
      });
      thead.appendChild(hr);
      table.appendChild(thead);

      const tbody = el('tbody');
      for (const row of lb.rows) {
        const tr = el('tr', row.isSelf ? 'is-self' : '');
        tr.addEventListener('click', () => {
          if (row.isSelf) {
            inspectedData = null;
            activeTab = 'profile';
            render();
          } else {
            inspectUserByUid(row.uid, row.username);
          }
        });

        const tdRank = el('td');
        const rClass = row.rank === 1 ? 'r1' : (row.rank === 2 ? 'r2' : (row.rank === 3 ? 'r3' : ''));
        tdRank.appendChild(el('span', `vp-rank-medal vp-num ${rClass}`, `#${row.rank}`));

        const tdPlayer = el('td');
        const pWrap = el('div', 'vp-friend-left');
        const lbAv = el('div', 'vp-avatar-sm');
        lbAv.appendChild(createAvatarEl(row.avatar || 'av_cipher', { size: 36 }));
        pWrap.appendChild(lbAv);
        const pInfo = el('div', 'vp-friend-info');
        const pName = el('div', 'vp-friend-name');
        pName.appendChild(el('span', '', row.isSelf ? `${row.displayName} (You)` : row.displayName));
        pName.appendChild(el('span', 'vp-handle-text', `@${row.username}`));
        if (row.isVaultPlus) pName.appendChild(createVaultPlusCrown());
        pInfo.appendChild(pName);

        const pSub = el('div', 'vp-friend-act');
        if (row.online && row.presence?.state === 'playing') {
          pSub.append(el('span', 'vp-dot online'), el('span', '', `Playing ${row.presence.title}`));
        } else if (row.online && row.presence?.state === 'browsing') {
          pSub.append(el('span', 'vp-dot online'), el('span', '', `Browsing ${row.presence.title}`));
        } else {
          pSub.appendChild(el('span', '', `All-time: ${formatDuration(row.totalSeconds)}`));
        }
        pInfo.appendChild(pSub);
        pWrap.appendChild(pInfo);
        tdPlayer.appendChild(pWrap);

        const tdTop = el('td', '', row.topItem);
        const tdStreak = el('td', 'vp-num', `${row.currentStreak}d`);
        tdStreak.style.textAlign = 'right';
        const tdWeek = el('td', 'vp-num');
        tdWeek.style.textAlign = 'right';
        tdWeek.style.fontWeight = '700';
        tdWeek.textContent = formatDuration(row.weeklySeconds);

        tr.append(tdRank, tdPlayer, tdTop, tdStreak, tdWeek);
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      sec.appendChild(table);
      body.appendChild(sec);
    };

    // ── Tab 4: Customize & Privacy ─────────────────────────────────
    const renderCustomizeView = () => {
      if (!socialSnap.isLoggedIn) {
        const sec = el('section', 'vp-section');
        const empty = el('div', 'vp-empty');
        empty.appendChild(el('div', 'vp-section-title', 'Sign in to customize your profile'));
        empty.appendChild(el('p', '', 'Pick an avatar, banner gradient, accent color, bio, pinned favorites, and privacy settings.'));
        const btn = el('button', 'vp-btn primary', 'Sign In');
        btn.type = 'button';
        btn.addEventListener('click', openSignIn);
        empty.appendChild(btn);
        sec.appendChild(empty);
        body.appendChild(sec);
        return;
      }

      syncDraftFromProfile(false);
      if (!customizeDraft) return;
      const me = socialSnap.myProfile;

      // Live Mini-Preview
      const previewHero = el('section', 'vp-hero');
      const pCover = el('div', 'vp-hero-cover');
      pCover.style.minHeight = '112px';
      pCover.style.background = getBannerCss(customizeDraft.banner);
      pCover.appendChild(el('div', 'vp-hero-scrim'));

      const pIdent = el('div', 'vp-hero-identity');
      const pAv = el('div', 'vp-avatar-lg');
      pAv.style.width = '54px';
      pAv.style.height = '54px';
      pAv.style.borderColor = customizeDraft.accentColor;
      pAv.appendChild(createAvatarEl(customizeDraft.avatar, { size: 50 }));
      pIdent.appendChild(pAv);

      const pText = el('div', 'vp-hero-text');
      const pNameRow = el('div', 'vp-name-row');
      pNameRow.append(
        el('span', 'vp-display-name', customizeDraft.displayName || me.username),
        el('span', 'vp-handle-text', `@${me.username}`)
      );
      if (socialSnap.myVaultPlus) pNameRow.appendChild(createVaultPlusCrown());
      pText.appendChild(pNameRow);
      if (customizeDraft.customStatus) {
        pText.appendChild(el('div', 'vp-status-line', `"${customizeDraft.customStatus}"`));
      }
      if (customizeDraft.bio) {
        pText.appendChild(el('div', 'vp-bio-line', customizeDraft.bio));
      }
      pIdent.appendChild(pText);
      pCover.appendChild(pIdent);
      previewHero.appendChild(pCover);
      body.appendChild(previewHero);

      // Appearance & Identity Section
      const appSec = el('section', 'vp-section');
      const aHead = el('div', 'vp-section-head');
      aHead.append(el('span', 'vp-section-title', 'Identity & Appearance'), el('span', 'vp-section-sub', 'Live preview above'));
      appSec.appendChild(aHead);

      const pad = el('div', 'vp-form-pad');

      // Display Name & Custom Status row
      const row1 = el('div', 'vp-two-col');
      const dnWrap = el('div');
      dnWrap.appendChild(el('div', 'vp-field-label', 'Display Name'));
      const dnInput = el('input', 'vp-input');
      dnInput.style.width = '100%';
      dnInput.maxLength = 40;
      dnInput.value = customizeDraft.displayName;
      dnInput.addEventListener('input', () => {
        customizeDraft.displayName = dnInput.value;
        pNameRow.firstChild.textContent = dnInput.value || me.username;
      });
      dnWrap.appendChild(dnInput);

      const stWrap = el('div');
      const stLbl = el('div', 'vp-field-label');
      const stCount = el('span', 'vp-section-sub vp-num', `${customizeDraft.customStatus.length}/60`);
      stLbl.append(el('span', '', 'Custom Status'), stCount);
      stWrap.appendChild(stLbl);
      const stInput = el('input', 'vp-input');
      stInput.style.width = '100%';
      stInput.maxLength = 60;
      stInput.placeholder = 'e.g. Grinding Slope high score';
      stInput.value = customizeDraft.customStatus;
      stInput.addEventListener('input', () => {
        customizeDraft.customStatus = stInput.value;
        stCount.textContent = `${stInput.value.length}/60`;
      });
      stWrap.appendChild(stInput);
      row1.append(dnWrap, stWrap);
      pad.appendChild(row1);

      // Bio
      const bioWrap = el('div');
      const bioLbl = el('div', 'vp-field-label');
      const bioCount = el('span', 'vp-section-sub vp-num', `${customizeDraft.bio.length}/160`);
      bioLbl.append(el('span', '', 'Bio'), bioCount);
      bioWrap.appendChild(bioLbl);
      const bioArea = el('textarea', 'vp-textarea');
      bioArea.rows = 2;
      bioArea.maxLength = 160;
      bioArea.style.width = '100%';
      bioArea.style.resize = 'vertical';
      bioArea.placeholder = 'Tell your friends about your favorite games or classes...';
      bioArea.value = customizeDraft.bio;
      bioArea.addEventListener('input', () => {
        customizeDraft.bio = bioArea.value;
        bioCount.textContent = `${bioArea.value.length}/160`;
      });
      bioWrap.appendChild(bioArea);
      pad.appendChild(bioWrap);

      // Avatar Picker
      const avWrap = el('div');
      avWrap.appendChild(el('div', 'vp-field-label', 'Avatar'));
      const avGrid = el('div', 'vp-avatar-grid');
      const currentAvatarId = normalizeAvatarId(customizeDraft.avatar);
      for (const av of AVATAR_CATALOG) {
        const b = el('button', `vp-avatar-opt${currentAvatarId === av.id ? ' selected' : ''}`);
        b.type = 'button';
        b.title = av.name;
        b.setAttribute('aria-label', av.name);
        b.appendChild(createAvatarEl(av.id, { size: 34 }));
        b.addEventListener('click', () => {
          customizeDraft.avatar = av.id;
          render();
        });
        avGrid.appendChild(b);
      }
      avWrap.appendChild(avGrid);
      pad.appendChild(avWrap);

      // Banner Picker
      const banWrap = el('div');
      banWrap.appendChild(el('div', 'vp-field-label', 'Profile Banner'));
      const banGrid = el('div', 'vp-banner-grid');
      for (const ban of BANNERS) {
        const b = el('button', `vp-banner-opt${customizeDraft.banner === ban.id ? ' selected' : ''}`, ban.name);
        b.type = 'button';
        b.style.background = ban.css;
        b.addEventListener('click', () => {
          customizeDraft.banner = ban.id;
          render();
        });
        banGrid.appendChild(b);
      }
      banWrap.appendChild(banGrid);
      pad.appendChild(banWrap);

      // Accent Picker
      const accWrap = el('div');
      accWrap.appendChild(el('div', 'vp-field-label', 'Profile Accent Color'));
      const accGrid = el('div', 'vp-accent-grid');
      for (const acc of ACCENT_COLORS) {
        const b = el('button', `vp-accent-opt${customizeDraft.accentColor.toLowerCase() === acc.hex.toLowerCase() ? ' selected' : ''}`);
        b.type = 'button';
        const sw = el('span', 'vp-accent-swatch');
        sw.style.background = acc.hex;
        b.append(sw, el('span', '', acc.name));
        b.addEventListener('click', () => {
          customizeDraft.accentColor = acc.hex;
          render();
        });
        accGrid.appendChild(b);
      }
      accWrap.appendChild(accGrid);
      pad.appendChild(accWrap);
      appSec.appendChild(pad);
      body.appendChild(appSec);

      // Pinned Favorites Manager
      const pinSec = el('section', 'vp-section');
      const pinHead = el('div', 'vp-section-head');
      pinHead.append(el('span', 'vp-section-title', 'Pinned Favorites (Up to 3)'), el('span', 'vp-section-sub vp-num', `${customizeDraft.pinnedItems.length} / 3`));
      pinSec.appendChild(pinHead);
      const pinPad = el('div', 'vp-form-pad');

      if (customizeDraft.pinnedItems.length > 0) {
        for (const item of customizeDraft.pinnedItems) {
          const row = el('div', 'vp-toggle-row');
          const lbl = el('span');
          lbl.style.cssText = 'display:inline-flex;align-items:center;gap:8px;min-width:0;';
          lbl.append(
            createUiIconEl(item.type === 'game' ? 'gamepad' : 'globe', { size: 15, color: '#c4b5fd' }),
            el('span', '', item.title)
          );
          row.appendChild(lbl);
          const rm = el('button', 'vp-btn sm', 'Unpin');
          rm.type = 'button';
          rm.addEventListener('click', () => {
            customizeDraft.pinnedItems = customizeDraft.pinnedItems.filter(p => p.url !== item.url);
            render();
          });
          row.appendChild(rm);
          pinPad.appendChild(row);
        }
      }

      // Picker from tracked games/sites + catalog fallback
      const trackedCandidates = [
        ...Object.entries(me.stats?.games || {}).map(([k, g]) => ({ key: k, title: g.title, url: g.url, type: 'game' })),
        ...Object.entries(me.stats?.sites || {}).map(([k, s]) => ({ key: k, title: s.title || s.host, url: s.url, type: 'site' })),
        ...catalogGames
      ].filter((item, idx, arr) => isSafeHttpUrl(item.url) && arr.findIndex(x => x.url === item.url) === idx);

      if (customizeDraft.pinnedItems.length < 3 && trackedCandidates.length > 0) {
        const addRow = el('div');
        addRow.style.cssText = 'display:flex; gap:8px; flex-wrap:wrap;';
        const sel = el('select', 'vp-select');
        sel.style.flex = '1';
        for (const cand of trackedCandidates.slice(0, 40)) {
          if (customizeDraft.pinnedItems.some(p => p.url === cand.url)) continue;
          const opt = el('option', '', `${cand.type === 'game' ? '[Game]' : '[Site]'} ${cand.title}`);
          opt.value = cand.url;
          sel.appendChild(opt);
        }
        const addPinBtn = el('button', 'vp-btn', '+ Pin Item');
        addPinBtn.type = 'button';
        addPinBtn.addEventListener('click', () => {
          const chosen = trackedCandidates.find(c => c.url === sel.value);
          if (chosen && customizeDraft.pinnedItems.length < 3) {
            customizeDraft.pinnedItems.push(chosen);
            render();
          }
        });
        if (sel.options.length > 0) {
          addRow.append(sel, addPinBtn);
          pinPad.appendChild(addRow);
        }
      }
      pinSec.appendChild(pinPad);
      body.appendChild(pinSec);

      // Privacy Controls
      const privSec = el('section', 'vp-section');
      const privHead = el('div', 'vp-section-head');
      privHead.append(el('span', 'vp-section-title', 'Privacy Controls'), el('span', 'vp-section-sub', 'Enforced by Firebase security rules'));
      privSec.appendChild(privHead);
      const privPad = el('div', 'vp-form-pad');

      const addSelectToggle = (title, desc, value, options, onChange) => {
        const row = el('div', 'vp-toggle-row');
        const txt = el('div');
        txt.append(el('div', 'vp-section-title', title), el('div', 'vp-section-sub', desc));
        const select = el('select', 'vp-select');
        for (const opt of options) {
          const o = el('option', '', opt.label);
          o.value = opt.value;
          if (opt.value === value) o.selected = true;
          select.appendChild(o);
        }
        select.addEventListener('change', () => onChange(select.value));
        row.append(txt, select);
        privPad.appendChild(row);
      };

      const addBoolToggle = (title, desc, checked, onChange) => {
        const row = el('div', 'vp-toggle-row');
        const txt = el('div');
        txt.append(el('div', 'vp-section-title', title), el('div', 'vp-section-sub', desc));
        const btn = el('button', `vp-btn sm${checked ? ' primary' : ''}`, checked ? 'Enabled' : 'Disabled');
        btn.type = 'button';
        btn.addEventListener('click', () => {
          onChange(!checked);
          render();
        });
        row.append(txt, btn);
        privPad.appendChild(row);
      };

      addSelectToggle(
        'Profile Visibility',
        'Control who can view your full profile when looking up your @username.',
        customizeDraft.privacy.profileVisibility,
        [
          { value: 'friends', label: 'Mutual Friends Only' },
          { value: 'public', label: 'Anyone with @username' }
        ],
        (v) => { customizeDraft.privacy.profileVisibility = v; }
      );

      addSelectToggle(
        'Now Playing Status',
        'Choose who can see your real-time game or website activity.',
        customizeDraft.privacy.showNowPlaying,
        [
          { value: 'friends', label: 'Mutual Friends Only' },
          { value: 'everyone', label: 'Everyone' },
          { value: 'hidden', label: 'Appear Offline (Hidden)' }
        ],
        (v) => { customizeDraft.privacy.showNowPlaying = v; }
      );

      addBoolToggle(
        'Allow One-Click Join',
        'Include a Join button on your Now Playing status so friends can launch the same game or site.',
        customizeDraft.privacy.allowJoin,
        (v) => { customizeDraft.privacy.allowJoin = v; }
      );

      addBoolToggle(
        'Show Most Visited Sites on Profile',
        'Display your top visited websites alongside your Most Played Games.',
        customizeDraft.privacy.showSites,
        (v) => { customizeDraft.privacy.showSites = v; }
      );

      privSec.appendChild(privPad);
      body.appendChild(privSec);

      // Save Bar
      const saveRow = el('div');
      saveRow.style.cssText = 'display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;';
      const saveStatus = el('div');
      if (customizeMsg.text) {
        saveStatus.appendChild(el('div', `vp-inline-msg ${customizeMsg.type}`, customizeMsg.text));
      }
      const saveBtn = el('button', 'vp-btn primary', 'Save Profile & Privacy');
      saveBtn.type = 'button';
      saveBtn.addEventListener('click', async () => {
        saveBtn.disabled = true;
        customizeMsg = { type: '', text: '' };
        try {
          await socialService.updateMyProfile(customizeDraft);
          customizeMsg = { type: 'success', text: 'Profile and privacy settings saved.' };
          notificationManager.notify({ title: 'Profile Updated', message: 'Your profile changes are live.', type: 'success' });
        } catch (err) {
          customizeMsg = { type: 'error', text: err?.message || 'Could not save changes.' };
        } finally {
          saveBtn.disabled = false;
          render();
        }
      });
      saveRow.append(saveStatus, saveBtn);
      body.appendChild(saveRow);

      // Account Tools: Change @username & Clear Stats
      const acctSec = el('section', 'vp-section');
      const acHead = el('div', 'vp-section-head');
      acHead.append(el('span', 'vp-section-title', 'Username & Tracked Data'), el('span', 'vp-section-sub', `@${me.username}`));
      acctSec.appendChild(acHead);
      const acPad = el('div', 'vp-form-pad');

      const uForm = el('form');
      uForm.style.cssText = 'display:flex; gap:8px; flex-wrap:wrap; align-items:center;';
      const uInput = el('input', 'vp-input');
      uInput.type = 'text';
      uInput.placeholder = 'New @username (3–20 chars)';
      uInput.maxLength = 20;
      uInput.style.flex = '1';
      uInput.style.minWidth = '180px';
      const uBtn = el('button', 'vp-btn', 'Change @username');
      uBtn.type = 'submit';
      uForm.append(uInput, uBtn);
      uForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nextHandle = uInput.value.trim().replace(/^@+/, '');
        if (!nextHandle) return;
        if (!window.AuthCore?.changeUsername) {
          usernameMsg = { type: 'error', text: 'Username service unavailable.' };
          render();
          return;
        }
        uBtn.disabled = true;
        try {
          const res = await window.AuthCore.changeUsername(nextHandle);
          if (res?.success) {
            uInput.value = '';
            usernameMsg = { type: 'success', text: `Username updated to @${res.username}.` };
          } else {
            usernameMsg = { type: 'error', text: res?.message || 'Could not update username.' };
          }
        } catch (err) {
          usernameMsg = { type: 'error', text: err?.message || 'Could not update username.' };
        } finally {
          uBtn.disabled = false;
          render();
        }
      });
      acPad.appendChild(uForm);
      if (usernameMsg.text) {
        acPad.appendChild(el('div', `vp-inline-msg ${usernameMsg.type}`, usernameMsg.text));
      }

      const resetRow = el('div', 'vp-toggle-row');
      const resetTxt = el('div');
      resetTxt.append(
        el('div', 'vp-section-title', 'Clear Tracked Playtime & Visited Sites'),
        el('div', 'vp-section-sub', 'Resets your total hours, weekly hours, streaks, and top titles to zero.')
      );
      const resetBtn = el('button', `vp-btn sm danger`, confirmResetStats ? 'Click Again to Confirm Reset' : 'Reset Stats');
      resetBtn.type = 'button';
      resetBtn.addEventListener('click', async () => {
        if (!confirmResetStats) {
          confirmResetStats = true;
          render();
          return;
        }
        confirmResetStats = false;
        await socialService.clearTrackedStats();
        notificationManager.notify({ title: 'Stats Reset', message: 'Your tracked playtime and site history have been cleared.', type: 'info' });
        render();
      });
      resetRow.append(resetTxt, resetBtn);
      acPad.appendChild(resetRow);

      acctSec.appendChild(acPad);
      body.appendChild(acctSec);
    };

    const render = () => {
      renderSidebar();
      renderHeader();
      body.replaceChildren();
      if (activeTab === 'profile') renderProfileView();
      else if (activeTab === 'friends') renderFriendsView();
      else if (activeTab === 'leaderboard') renderLeaderboardView();
      else if (activeTab === 'customize') renderCustomizeView();
    };

    const unsubSocial = socialService.subscribe((snap) => {
      socialSnap = snap;
      // Avoid blowing away unsaved form edits while user is actively typing in Customize
      if (activeTab !== 'customize') {
        render();
      } else {
        renderSidebar();
      }
    });

    const unsubActivity = activityTracker.subscribe((snap) => {
      activitySnap = snap;
      if (activeTab !== 'customize') {
        renderSidebar();
      }
    });

    const unsubRelaunch = store.on('app:relaunch', (payload) => {
      if (payload?.appId !== 'profile') return;
      const opts = payload.options || {};
      if (opts.inspectUid) {
        inspectUserByUid(opts.inspectUid);
      } else if (opts.tab) {
        activeTab = opts.tab;
        if (opts.tab === 'profile') inspectedData = null;
        if (opts.tab === 'customize') syncDraftFromProfile(true);
        render();
      }
    });

    render();

    mountedCleanups.set(containerEl, () => {
      unsubSocial();
      unsubActivity();
      if (typeof unsubRelaunch === 'function') unsubRelaunch();
      containerEl.replaceChildren();
    });
  },

  unmount(containerEl) {
    mountedCleanups.get(containerEl)?.();
    mountedCleanups.delete(containerEl);
  }
};

export default AppManifest;
