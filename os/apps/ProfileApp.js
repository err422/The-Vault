/**
 * @fileoverview Profile & Friends Application for The Vault WebOS.
 *
 * Precision Obsidian social workbench synchronized to active VaultOS themes:
 * 1. My Profile (& Friend Profile Inspector): Full-bleed cover banner (gradients,
 *    geometric patterns, or custom HTTPS image URL) with overlapping framed avatar,
 *    verified Vault+ Crown, live presence, bio, 4-column tabular KPI strip, Pinned
 *    Favorites, Top Games & Visited Sites with quick-launch empty states, and
 *    Badges & Milestones with Unlocked filter.
 * 2. Friends & Now Playing: Segmented filter tabs (All, Online, Playing, Requests),
 *    Nudge Inbox (Waves & Invites), Live Now Playing spotlight cards with 1-click Join,
 *    and mutual friends roster with live cooldowns.
 * 3. Weekly Leaderboard: Elevated Top 3 Podium cards + high-density tabular ranked table.
 * 4. Customize & Privacy: Live updating profile preview above 4 clean sub-tabs
 *    (Identity, Avatar & Emblem, Banner & Style, Privacy & Account) paired with a
 *    sticky unsaved-changes Save bar.
 *
 * All dynamic user strings are rendered strictly via textContent/DOM nodes.
 *
 * @module os/apps/ProfileApp
 */

import store from '../core/Store.js';
import AppRegistry from '../core/AppRegistry.js';
import notificationManager from '../core/NotificationManager.js';
import soundEngine from '../core/SoundEngine.js';
import socialService, {
  BANNERS,
  BANNER_PATTERNS,
  ACCENT_COLORS,
  DEFAULT_PRIVACY,
  normalizeBannerValue,
  parseBanner,
  applyBannerToElement,
  isSafeHttpUrl,
  formatDuration,
  formatElapsed,
  formatRelativeTime,
  computeBadges
} from '../services/SocialService.js';
import activityTracker from '../services/ActivityTracker.js';
import {
  createAvatarEl,
  createCrownEl,
  createUiIconEl,
  normalizeAvatarId,
  normalizeAvatarFrame
} from '../ui/IconRegistry.js';
import { mountAvatarStudio } from '../ui/AvatarStudio.js';

const STYLE_ID = 'vault-profile-app-styles-v2';
const mountedCleanups = new WeakMap();

function clickSfx() {
  try { soundEngine.playClick(); } catch {}
}

function injectStyles() {
  const legacy = document.getElementById('vault-profile-app-styles');
  if (legacy) legacy.remove();
  if (document.getElementById(STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .vp-root {
      --vp-accent: var(--vault-accent-primary, #8b5cf6);
      --vp-bg: var(--vault-bg-deep, #0b0c10);
      --vp-sidebar: var(--vault-surface-base, rgba(16, 17, 23, 0.94));
      --vp-surface: var(--vault-surface-elevated, rgba(22, 24, 32, 0.88));
      --vp-surface-2: var(--vault-input-bg, rgba(255, 255, 255, 0.035));
      --vp-surface-hover: var(--vault-surface-hover, rgba(255, 255, 255, 0.06));
      --vp-border: var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
      --vp-border-strong: var(--vault-border-default, rgba(255, 255, 255, 0.14));
      --vp-text: var(--vault-text-primary, #f3f4f6);
      --vp-muted: var(--vault-text-secondary, #a1a1aa);
      --vp-subtle: var(--vault-text-muted, #71717a);
      display: flex;
      height: 100%;
      width: 100%;
      min-height: 0;
      min-width: 0;
      background: var(--vp-bg);
      color: var(--vp-text);
      font-family: var(--vault-font-sans, 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
      font-size: 13px;
      line-height: 1.45;
      overflow: hidden;
      box-sizing: border-box;
    }
    [data-theme="light"] .vp-root {
      --vp-bg: #f4f5f8;
      --vp-sidebar: #ffffff;
      --vp-surface: #ffffff;
      --vp-surface-2: #f1f3f7;
      --vp-surface-hover: rgba(15, 23, 42, 0.045);
      --vp-border: rgba(15, 23, 42, 0.09);
      --vp-border-strong: rgba(15, 23, 42, 0.16);
      --vp-text: #0f172a;
      --vp-muted: #475569;
      --vp-subtle: #64748b;
    }
    [data-theme="amoled"] .vp-root {
      --vp-bg: #000000;
      --vp-sidebar: #06070a;
      --vp-surface: #0b0c10;
      --vp-surface-2: rgba(255, 255, 255, 0.04);
      --vp-surface-hover: rgba(255, 255, 255, 0.07);
      --vp-border: rgba(255, 255, 255, 0.10);
      --vp-border-strong: rgba(255, 255, 255, 0.18);
    }

    .vp-root *, .vp-root *::before, .vp-root *::after { box-sizing: border-box; }
    .vp-num {
      font-variant-numeric: tabular-nums;
      font-family: var(--vault-font-mono, 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace);
    }

    /* ── Slim Left Navigation Rail ─────────────────────────────── */
    .vp-sidebar {
      width: 212px;
      flex: 0 0 212px;
      min-height: 0;
      background: var(--vp-sidebar);
      border-right: 1px solid var(--vp-border);
      display: flex;
      flex-direction: column;
      padding: 14px 10px 12px;
      gap: 12px;
      overflow-y: auto;
    }
    .vp-me-tile {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 9px 10px;
      border-radius: 10px;
      background: var(--vp-surface-2);
      border: 1px solid var(--vp-border);
      cursor: pointer;
      text-align: left;
      width: 100%;
      color: inherit;
      flex-shrink: 0;
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  border-color 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vp-me-tile:hover {
      background: var(--vp-surface-hover);
      border-color: var(--vp-border-strong);
    }
    .vp-me-avatar {
      width: 38px;
      height: 38px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex: 0 0 38px;
      overflow: visible;
    }
    .vp-me-meta { min-width: 0; flex: 1; }
    .vp-me-handle {
      font-weight: 650;
      font-size: 13px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      display: flex;
      align-items: center;
      gap: 5px;
      color: var(--vp-text);
    }
    .vp-me-sub {
      font-size: 11px;
      color: var(--vp-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-top: 1px;
    }

    .vp-nav {
      display: flex;
      flex-direction: column;
      gap: 3px;
      flex-shrink: 0;
    }
    .vp-nav-btn {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      width: 100%;
      height: 35px;
      padding: 0 10px;
      border: 1px solid transparent;
      border-radius: 8px;
      background: transparent;
      color: var(--vp-muted);
      font-size: 13px;
      font-weight: 500;
      font-family: inherit;
      cursor: pointer;
      text-align: left;
      white-space: nowrap;
      transition: background 140ms, color 140ms, border-color 140ms;
    }
    .vp-nav-btn:hover {
      background: var(--vp-surface-hover);
      color: var(--vp-text);
    }
    .vp-nav-btn.active {
      background: var(--vp-surface-2);
      border-color: var(--vp-border-strong);
      color: var(--vp-text);
      font-weight: 600;
    }
    .vp-nav-left {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
    }
    .vp-nav-count {
      font-size: 11px;
      font-weight: 600;
      color: var(--vp-muted);
    }
    .vp-nav-count.alert { color: #f59e0b; }

    .vp-tracker-box {
      margin-top: auto;
      flex-shrink: 0;
      padding: 11px 10px 2px;
      border-top: 1px solid var(--vp-border);
      font-size: 11.5px;
      color: var(--vp-muted);
      line-height: 1.45;
    }
    .vp-tracker-label {
      display: flex;
      align-items: center;
      gap: 7px;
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
    .vp-dot.playing { background: #22c55e; }
    .vp-dot.idle { background: #d97706; }
    .vp-dot.offline { background: #64748b; }

    /* ── Main Shell (Strict Flex-Scroll Containment) ───────────── */
    .vp-main {
      flex: 1 1 auto;
      min-width: 0;
      min-height: 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      position: relative;
      background: var(--vp-bg);
    }
    .vp-header {
      flex: 0 0 auto;
      height: 50px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 0 22px;
      background: var(--vp-sidebar);
      border-bottom: 1px solid var(--vp-border);
    }
    .vp-header-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .vp-header-title {
      font-size: 14px;
      font-weight: 650;
      letter-spacing: -0.01em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .vp-lookup-form {
      display: flex;
      align-items: center;
      gap: 6px;
      max-width: 300px;
      width: 100%;
    }
    .vp-lookup-form .vp-input { flex: 1; min-width: 0; height: 32px; }

    /* Scroll Viewport — block flow prevents flexbox vertical squashing! */
    .vp-body {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overflow-x: hidden;
      display: block;
      padding: 20px 24px 30px;
    }
    .vp-stack {
      display: flex;
      flex-direction: column;
      gap: 18px;
      width: 100%;
      max-width: 1040px;
      margin: 0 auto;
    }
    .vp-stack > * {
      flex-shrink: 0;
    }

    /* ── Inputs & Buttons ──────────────────────────────────────── */
    .vp-input, .vp-textarea, .vp-select {
      background: var(--vp-surface-2);
      border: 1px solid var(--vp-border-strong);
      border-radius: 8px;
      color: var(--vp-text);
      padding: 7px 11px;
      font-size: 12.5px;
      font-family: inherit;
      outline: none;
      transition: border-color 140ms, background 140ms;
    }
    .vp-input:focus, .vp-textarea:focus, .vp-select:focus {
      border-color: var(--vp-accent);
    }
    .vp-select option {
      background: #14161f;
      color: #f3f4f6;
    }
    [data-theme="light"] .vp-select option {
      background: #ffffff;
      color: #0f172a;
    }

    .vp-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      height: 32px;
      padding: 0 12px;
      border-radius: 8px;
      border: 1px solid var(--vp-border-strong);
      background: var(--vp-surface-2);
      color: var(--vp-text);
      font-size: 12px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
      transition: background 140ms, border-color 140ms, opacity 140ms, transform 120ms;
    }
    .vp-btn:hover:not(:disabled) {
      background: var(--vp-surface-hover);
      border-color: var(--vp-border-strong);
    }
    .vp-btn:active:not(:disabled) { transform: scale(0.98); }
    .vp-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .vp-btn.primary {
      background: var(--vp-accent);
      border-color: transparent;
      color: #ffffff;
    }
    .vp-btn.primary:hover:not(:disabled) { filter: brightness(1.08); }
    .vp-btn.join {
      background: rgba(22, 163, 74, 0.16);
      border-color: rgba(22, 163, 74, 0.44);
      color: #4ade80;
    }
    [data-theme="light"] .vp-btn.join {
      background: rgba(22, 163, 74, 0.12);
      color: #15803d;
    }
    .vp-btn.join:hover:not(:disabled) { background: rgba(22, 163, 74, 0.25); }
    .vp-btn.danger {
      background: rgba(239, 68, 68, 0.12);
      border-color: rgba(239, 68, 68, 0.36);
      color: #f87171;
    }
    [data-theme="light"] .vp-btn.danger { color: #dc2626; }
    .vp-btn.danger:hover:not(:disabled) { background: rgba(239, 68, 68, 0.20); }
    .vp-btn.ghost {
      background: transparent;
      border-color: transparent;
      color: var(--vp-muted);
    }
    .vp-btn.ghost:hover:not(:disabled) {
      background: var(--vp-surface-hover);
      color: var(--vp-text);
    }
    .vp-btn.sm { height: 28px; padding: 0 10px; font-size: 11.5px; }

    /* ── Notices & Inline Feedback ─────────────────────────────── */
    .vp-banner-notice {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 13px 16px;
      border-radius: 10px;
      background: var(--vp-surface);
      border: 1px solid var(--vp-border-strong);
    }
    .vp-inline-msg {
      padding: 9px 12px;
      border-radius: 8px;
      font-size: 12px;
      border: 1px solid var(--vp-border);
      background: var(--vp-surface-2);
      color: var(--vp-text);
    }
    .vp-inline-msg.error {
      border-color: rgba(239, 68, 68, 0.42);
      background: rgba(239, 68, 68, 0.10);
      color: #fca5a5;
    }
    [data-theme="light"] .vp-inline-msg.error { color: #b91c1c; }
    .vp-inline-msg.success {
      border-color: rgba(22, 163, 74, 0.42);
      background: rgba(22, 163, 74, 0.10);
      color: #86efac;
    }
    [data-theme="light"] .vp-inline-msg.success { color: #15803d; }

    /* ── Structural Sections (Single-Elevation Depth) ─────────── */
    .vp-section {
      border-radius: 12px;
      border: 1px solid var(--vp-border);
      background: var(--vp-surface);
      display: flex;
      flex-direction: column;
    }
    .vp-section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      border-bottom: 1px solid var(--vp-border);
      min-height: 44px;
    }
    .vp-section-head-right {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }
    .vp-section-title {
      font-size: 13px;
      font-weight: 650;
      letter-spacing: -0.01em;
      color: var(--vp-text);
    }
    .vp-section-sub {
      font-size: 11.5px;
      color: var(--vp-muted);
    }
    .vp-form-pad {
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    /* ── Overlapping Profile Hero Showcase ─────────────────────── */
    .vp-hero {
      border-radius: 12px;
      border: 1px solid var(--vp-border);
      background: var(--vp-surface);
      display: flex;
      flex-direction: column;
      overflow: visible;
    }
    .vp-hero-banner {
      position: relative;
      height: 152px;
      border-radius: 11px 11px 0 0;
      overflow: hidden;
      background-size: cover;
      background-position: center;
      border-bottom: 1px solid var(--vp-border);
    }
    .vp-hero-banner.compact {
      height: 104px;
    }
    .vp-banner-img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      pointer-events: none;
    }
    .vp-hero-scrim {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        to top,
        rgba(9, 10, 15, 0.72) 0%,
        rgba(9, 10, 15, 0.18) 55%,
        rgba(9, 10, 15, 0.04) 100%
      );
      pointer-events: none;
    }
    .vp-hero-lower {
      position: relative;
      padding: 0 22px 18px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .vp-hero-lower.compact {
      padding: 0 18px 14px;
      gap: 8px;
    }
    .vp-hero-top-row {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }
    .vp-hero-avatar-anchor {
      margin-top: -44px;
      position: relative;
      z-index: 2;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 20px;
      padding: 4px;
      background: var(--vp-surface);
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.34);
      overflow: visible;
      flex: none;
    }
    .vp-hero-avatar-anchor.compact {
      margin-top: -34px;
      border-radius: 16px;
      padding: 3px;
    }
    .vp-hero-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      padding-top: 12px;
    }
    .vp-hero-identity {
      display: flex;
      flex-direction: column;
      gap: 5px;
      min-width: 0;
    }
    .vp-name-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .vp-display-name {
      font-size: 21px;
      font-weight: 700;
      letter-spacing: -0.025em;
      color: var(--vp-text);
      line-height: 1.2;
    }
    .vp-display-name.compact {
      font-size: 17px;
    }
    .vp-handle-text {
      font-size: 12.5px;
      color: var(--vp-muted);
      font-weight: 500;
    }
    .vp-crown {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 11px;
      font-weight: 700;
      color: #f59e0b;
    }
    .vp-status-line {
      display: flex;
      align-items: center;
      gap: 7px;
      flex-wrap: wrap;
      font-size: 12.5px;
      color: var(--vp-muted);
    }
    .vp-bio-line {
      font-size: 13px;
      color: var(--vp-text);
      opacity: 0.88;
      line-height: 1.55;
      max-width: 68ch;
      margin-top: 2px;
    }

    /* 4-Column Tabular KPI Strip */
    .vp-stats-strip {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      border-top: 1px solid var(--vp-border);
      background: var(--vp-surface-2);
      border-radius: 0 0 11px 11px;
    }
    .vp-stat-cell {
      padding: 13px 18px;
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }
    .vp-stat-cell + .vp-stat-cell {
      border-left: 1px solid var(--vp-border);
    }
    .vp-stat-label {
      font-size: 11px;
      font-weight: 500;
      color: var(--vp-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .vp-stat-value {
      font-size: 18px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--vp-text);
      line-height: 1.25;
    }

    /* ── Compact Actionable Empty States ───────────────────────── */
    .vp-empty-compact {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 14px 16px;
      flex-wrap: wrap;
    }
    .vp-empty-compact-text {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      flex: 1;
    }
    .vp-empty-compact-title {
      font-size: 12.5px;
      font-weight: 600;
      color: var(--vp-text);
    }
    .vp-empty-compact-sub {
      font-size: 12px;
      color: var(--vp-muted);
    }
    .vp-empty-center {
      padding: 28px 20px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      color: var(--vp-muted);
    }
    .vp-empty-center p {
      margin: 0;
      max-width: 44ch;
      font-size: 12.5px;
      line-height: 1.5;
    }

    /* ── Pinned Favorites ──────────────────────────────────────── */
    .vp-pinned-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 10px;
      padding: 14px 16px;
    }
    .vp-pinned-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 9px;
      background: var(--vp-surface-2);
      border: 1px solid var(--vp-border);
      transition: border-color 140ms, background 140ms;
    }
    .vp-pinned-item:hover {
      border-color: var(--vp-border-strong);
      background: var(--vp-surface-hover);
    }
    .vp-pinned-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      flex: 1;
    }
    .vp-pinned-icon {
      width: 30px;
      height: 30px;
      border-radius: 7px;
      background: var(--vp-surface);
      border: 1px solid var(--vp-border);
      display: flex;
      align-items: center;
      justify-content: center;
      flex: none;
      color: var(--vp-accent);
    }
    .vp-pinned-info { min-width: 0; flex: 1; }
    .vp-pinned-title {
      font-weight: 600;
      font-size: 12.5px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--vp-text);
    }
    .vp-pinned-meta {
      font-size: 11px;
      color: var(--vp-muted);
    }

    /* ── Two-Column Split (Games & Sites) ─────────────────────── */
    .vp-two-col {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
      align-items: start;
    }
    .vp-rank-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 11px 16px;
      border-bottom: 1px solid var(--vp-border);
      transition: background 120ms;
    }
    .vp-rank-row:last-child { border-bottom: none; }
    .vp-rank-row:hover { background: var(--vp-surface-hover); }
    .vp-rank-idx {
      width: 24px;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--vp-subtle);
      flex: none;
    }
    .vp-rank-main {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .vp-rank-title {
      font-weight: 600;
      font-size: 12.5px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--vp-text);
    }
    .vp-rank-meta {
      font-size: 11px;
      color: var(--vp-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .vp-rank-right {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }
    .vp-duration {
      font-size: 12px;
      font-weight: 600;
      color: var(--vp-text);
    }
    .vp-bar-track {
      height: 4px;
      width: 100%;
      border-radius: 999px;
      background: var(--vp-surface-2);
      overflow: hidden;
    }
    .vp-bar-fill {
      height: 100%;
      border-radius: 999px;
      background: var(--vp-accent);
      transition: width 220ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    /* ── Badges & Milestones Grid ──────────────────────────────── */
    .vp-badges-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1px;
      background: var(--vp-border);
      border-radius: 0 0 11px 11px;
      overflow: hidden;
    }
    .vp-badge-cell {
      background: var(--vp-surface);
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .vp-badge-cell.locked {
      opacity: 0.68;
    }
    .vp-badge-top {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .vp-badge-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: none;
    }
    .vp-badge-name {
      font-size: 12.5px;
      font-weight: 650;
      color: var(--vp-text);
    }
    .vp-badge-desc {
      font-size: 11.5px;
      color: var(--vp-muted);
      line-height: 1.4;
      flex: 1;
    }
    .vp-badge-prog {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11px;
      color: var(--vp-subtle);
      margin-top: 2px;
    }

    /* ── Segmented Controls (Filters & Sub-Tabs) ──────────────── */
    .vp-seg-bar {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 3px;
      border-radius: 9px;
      background: var(--vp-surface-2);
      border: 1px solid var(--vp-border);
      flex-shrink: 0;
    }
    .vp-seg-bar.full {
      display: flex;
      width: 100%;
    }
    .vp-seg-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      height: 28px;
      padding: 0 12px;
      border: 1px solid transparent;
      border-radius: 6px;
      background: transparent;
      color: var(--vp-muted);
      font-size: 12px;
      font-weight: 500;
      font-family: inherit;
      cursor: pointer;
      white-space: nowrap;
      transition: background 140ms, color 140ms, border-color 140ms;
    }
    .vp-seg-bar.full .vp-seg-btn {
      flex: 1;
      height: 32px;
    }
    .vp-seg-btn:hover { color: var(--vp-text); }
    .vp-seg-btn.active {
      background: var(--vp-surface);
      border-color: var(--vp-border-strong);
      color: var(--vp-text);
      font-weight: 600;
    }
    .vp-seg-count {
      font-size: 11px;
      color: var(--vp-subtle);
    }
    .vp-seg-btn.active .vp-seg-count { color: var(--vp-accent); }

    /* ── Friends Toolbar, Now Playing Spotlight & Roster ──────── */
    .vp-friends-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .vp-add-friend-inline {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: 1;
      min-width: 240px;
      max-width: 340px;
    }
    .vp-add-friend-inline .vp-input {
      flex: 1;
      min-width: 0;
      height: 34px;
    }
    .vp-add-friend-inline .vp-btn { height: 34px; }

    .vp-spotlight-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
      gap: 12px;
      padding: 14px 16px;
    }
    .vp-spotlight-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 14px;
      border-radius: 10px;
      background: var(--vp-surface-2);
      border: 1px solid var(--vp-border);
      transition: border-color 140ms, background 140ms;
    }
    .vp-spotlight-card:hover {
      border-color: var(--vp-border-strong);
      background: var(--vp-surface-hover);
    }

    .vp-list-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 11px 16px;
      border-bottom: 1px solid var(--vp-border);
      transition: background 120ms;
    }
    .vp-list-row:last-child { border-bottom: none; }
    .vp-list-row:hover { background: var(--vp-surface-hover); }
    .vp-friend-left {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
      flex: 1;
    }
    .vp-friend-left.clickable { cursor: pointer; }
    .vp-avatar-sm {
      width: 38px;
      height: 38px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex: 0 0 38px;
      overflow: visible;
    }
    .vp-friend-info { min-width: 0; flex: 1; }
    .vp-friend-name {
      display: flex;
      align-items: center;
      gap: 6px;
      font-weight: 600;
      font-size: 13px;
      color: var(--vp-text);
      flex-wrap: wrap;
    }
    .vp-friend-act {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11.5px;
      color: var(--vp-muted);
      margin-top: 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .vp-row-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
      flex-wrap: wrap;
    }

    /* ── Weekly Leaderboard: Top 3 Podium + Ranked Table ──────── */
    .vp-lb-summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 13px 16px;
      border-radius: 11px;
      border: 1px solid var(--vp-border);
      background: var(--vp-surface);
      flex-wrap: wrap;
    }
    .vp-podium-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
      align-items: end;
    }
    .vp-podium-card {
      border-radius: 12px;
      border: 1px solid var(--vp-border);
      background: var(--vp-surface);
      padding: 16px;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 8px;
      cursor: pointer;
      transition: transform 160ms cubic-bezier(0.16, 1, 0.3, 1),
                  border-color 140ms, background 140ms;
    }
    .vp-podium-card:hover {
      transform: translateY(-2px);
      border-color: var(--vp-border-strong);
      background: var(--vp-surface-hover);
    }
    .vp-podium-card.rank-1 {
      padding: 20px 16px 18px;
      border-color: rgba(245, 158, 11, 0.36);
      background: linear-gradient(180deg, rgba(245, 158, 11, 0.08) 0%, var(--vp-surface) 58%);
    }
    .vp-podium-card.rank-2 {
      border-color: rgba(148, 163, 184, 0.28);
    }
    .vp-podium-card.rank-3 {
      border-color: rgba(217, 119, 6, 0.26);
    }
    .vp-podium-rank {
      font-size: 11.5px;
      font-weight: 700;
      letter-spacing: 0.02em;
    }
    .vp-podium-rank.r1 { color: #f59e0b; }
    .vp-podium-rank.r2 { color: #94a3b8; }
    .vp-podium-rank.r3 { color: #d97706; }
    .vp-podium-name {
      font-size: 13.5px;
      font-weight: 650;
      color: var(--vp-text);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      max-width: 100%;
    }
    .vp-podium-hours {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--vp-text);
      margin-top: 2px;
    }
    .vp-podium-sub {
      font-size: 11px;
      color: var(--vp-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
    }

    .vp-table {
      width: 100%;
      border-collapse: collapse;
    }
    .vp-table th {
      text-align: left;
      font-size: 11px;
      font-weight: 600;
      color: var(--vp-subtle);
      padding: 10px 16px;
      border-bottom: 1px solid var(--vp-border);
      white-space: nowrap;
    }
    .vp-table td {
      padding: 10px 16px;
      border-bottom: 1px solid var(--vp-border);
      vertical-align: middle;
    }
    .vp-table tbody tr {
      cursor: pointer;
      transition: background 120ms;
    }
    .vp-table tbody tr:last-child td { border-bottom: none; }
    .vp-table tbody tr:hover { background: var(--vp-surface-hover); }
    .vp-table tbody tr.is-self {
      background: rgba(139, 92, 246, 0.08);
    }
    .vp-rank-medal {
      font-weight: 700;
      font-size: 12.5px;
      color: var(--vp-muted);
    }
    .vp-rank-medal.r1 { color: #f59e0b; }
    .vp-rank-medal.r2 { color: #94a3b8; }
    .vp-rank-medal.r3 { color: #d97706; }

    /* ── Customize Forms, Pickers & Switch Controls ───────────── */
    .vp-field-label {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 12px;
      font-weight: 600;
      color: var(--vp-text);
      margin-bottom: 6px;
    }
    .vp-banner-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(145px, 1fr));
      gap: 9px;
    }
    .vp-banner-opt {
      position: relative;
      height: 58px;
      border-radius: 9px;
      border: 1px solid var(--vp-border-strong);
      color: #f8fafc;
      font-size: 11.5px;
      font-weight: 600;
      font-family: inherit;
      padding: 8px 10px;
      cursor: pointer;
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.75);
      overflow: hidden;
      transition: transform 130ms, border-color 130ms, box-shadow 130ms;
    }
    .vp-banner-opt:hover { transform: translateY(-1px); border-color: rgba(255, 255, 255, 0.36); }
    .vp-banner-opt.selected {
      border-color: var(--vp-accent);
      box-shadow: 0 0 0 2px var(--vp-accent);
    }

    .vp-accent-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
      gap: 8px;
    }
    .vp-accent-opt {
      display: flex;
      align-items: center;
      gap: 8px;
      height: 36px;
      padding: 0 10px;
      border-radius: 8px;
      border: 1px solid var(--vp-border);
      background: var(--vp-surface-2);
      color: var(--vp-text);
      font-size: 12px;
      font-weight: 500;
      font-family: inherit;
      cursor: pointer;
      transition: border-color 140ms, background 140ms;
    }
    .vp-accent-opt:hover { background: var(--vp-surface-hover); }
    .vp-accent-opt.selected {
      border-color: var(--vp-accent);
      background: var(--vp-surface-hover);
      font-weight: 600;
    }
    .vp-accent-swatch {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      flex: none;
    }

    .vp-toggle-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 12px 0;
      border-bottom: 1px solid var(--vp-border);
    }
    .vp-toggle-row:first-child { padding-top: 2px; }
    .vp-toggle-row:last-child { border-bottom: none; padding-bottom: 2px; }
    .vp-toggle-copy {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }

    /* Native Switch Toggle */
    .vp-switch {
      position: relative;
      width: 38px;
      height: 22px;
      border-radius: 999px;
      border: 1px solid var(--vp-border-strong);
      background: var(--vp-surface-2);
      cursor: pointer;
      flex: none;
      padding: 0;
      transition: background 150ms, border-color 150ms;
    }
    .vp-switch::after {
      content: '';
      position: absolute;
      top: 2px;
      left: 2px;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: var(--vp-muted);
      transition: transform 160ms cubic-bezier(0.16, 1, 0.3, 1), background 150ms;
    }
    .vp-switch[aria-checked="true"] {
      background: var(--vp-accent);
      border-color: transparent;
    }
    .vp-switch[aria-checked="true"]::after {
      transform: translateX(16px);
      background: #ffffff;
    }

    /* ── Sticky Unsaved-Changes Save Bar ──────────────────────── */
    .vp-save-bar {
      flex: 0 0 auto;
      display: none;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 11px 22px;
      background: var(--vp-sidebar);
      border-top: 1px solid var(--vp-border-strong);
      box-shadow: 0 -8px 24px rgba(0, 0, 0, 0.24);
      z-index: 5;
    }
    .vp-save-bar.visible {
      display: flex;
      animation: vp-savebar-in 170ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes vp-savebar-in {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .vp-save-bar-left {
      display: flex;
      align-items: center;
      gap: 9px;
      font-size: 12.5px;
      font-weight: 500;
      color: var(--vp-text);
    }
    .vp-save-bar-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    @media (max-width: 820px) {
      .vp-sidebar { width: 184px; flex-basis: 184px; }
      .vp-two-col { grid-template-columns: 1fr; }
      .vp-stats-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .vp-stat-cell:nth-child(3) { border-left: none; border-top: 1px solid var(--vp-border); }
      .vp-stat-cell:nth-child(4) { border-top: 1px solid var(--vp-border); }
      .vp-badges-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .vp-podium-grid { grid-template-columns: 1fr; }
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

export function isDraftDirty(draft, savedProfile) {
  if (!draft || !savedProfile) return false;
  if ((draft.displayName || '').trim() !== (savedProfile.displayName || savedProfile.username || '').trim()) return true;
  if ((draft.customStatus || '').trim() !== (savedProfile.customStatus || '').trim()) return true;
  if ((draft.bio || '').trim() !== (savedProfile.bio || '').trim()) return true;
  if (normalizeAvatarId(draft.avatar) !== normalizeAvatarId(savedProfile.avatar)) return true;
  if (normalizeAvatarFrame(draft.avatarFrame) !== normalizeAvatarFrame(savedProfile.avatarFrame)) return true;
  if (normalizeBannerValue(draft.banner) !== normalizeBannerValue(savedProfile.banner)) return true;
  if ((draft.accentColor || '#8b5cf6').toLowerCase() !== (savedProfile.accentColor || '#8b5cf6').toLowerCase()) return true;

  const dp = draft.privacy || DEFAULT_PRIVACY;
  const sp = savedProfile.privacy || DEFAULT_PRIVACY;
  if (dp.profileVisibility !== sp.profileVisibility) return true;
  if (dp.showNowPlaying !== sp.showNowPlaying) return true;
  if (Boolean(dp.allowJoin) !== Boolean(sp.allowJoin)) return true;
  if (Boolean(dp.showSites) !== Boolean(sp.showSites)) return true;

  const dPins = (draft.pinnedItems || []).map(p => p.url).join('|');
  const sPins = (savedProfile.pinnedItems || []).map(p => p.url).join('|');
  if (dPins !== sPins) return true;

  return false;
}

export const AppManifest = {
  id: 'profile',
  name: 'Profile & Friends',
  icon: 'profile',
  category: 'Social',
  version: '2.0.0',
  singleton: true,
  defaultSize: { width: 980, height: 680 },
  minSize: { width: 760, height: 520 },

  mount(containerEl, context) {
    mountedCleanups.get(containerEl)?.();
    injectStyles();
    containerEl.replaceChildren();

    // App-local state
    let activeTab = context?.launchOptions?.tab || 'profile';
    let customizeSubTab = 'identity'; // 'identity' | 'avatar' | 'banner' | 'privacy'
    let friendsFilter = 'all'; // 'all' | 'online' | 'playing' | 'requests'
    let badgesFilter = 'all'; // 'all' | 'unlocked'
    let inspectedData = null;
    let lookupError = '';
    let lookupLoading = false;
    let friendFormMsg = { type: '', text: '' };
    let customizeDraft = null;
    let customizeMsg = { type: '', text: '' };
    let bannerUrlMsg = { type: '', text: '' };
    let failedBannerUrl = '';
    let usernameMsg = { type: '', text: '' };
    let confirmRemoveUid = null;
    let confirmResetStats = false;
    let isSavingProfile = false;
    let catalogGames = [];

    // Live refs for zero-refocus updates in Customize preview
    let previewRefs = null;

    fetch('Data/games.json')
      .then(r => (r.ok ? r.json() : []))
      .then(list => {
        if (Array.isArray(list)) {
          catalogGames = list
            .filter(g => g && g.title && isSafeHttpUrl(g.url))
            .slice(0, 30)
            .map(g => ({
              key: g.title.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
              title: g.title,
              url: g.url,
              type: 'game'
            }));
        }
      })
      .catch(() => {});

    // Root DOM Skeleton
    const root = el('div', 'vp-root');
    const sidebar = el('aside', 'vp-sidebar');
    const main = el('div', 'vp-main');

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
    const stack = el('div', 'vp-stack');
    body.appendChild(stack);

    // Sticky Unsaved-Changes Save Bar
    const saveBar = el('div', 'vp-save-bar');
    const saveBarLeft = el('div', 'vp-save-bar-left');
    const saveBarDot = el('span', 'vp-dot idle');
    const saveBarText = el('span', '', 'You have unsaved profile changes');
    saveBarLeft.append(saveBarDot, saveBarText);

    const saveBarActions = el('div', 'vp-save-bar-actions');
    const discardBtn = el('button', 'vp-btn ghost', 'Discard');
    discardBtn.type = 'button';
    const saveChangesBtn = el('button', 'vp-btn primary', 'Save Changes');
    saveChangesBtn.type = 'button';
    saveBarActions.append(discardBtn, saveChangesBtn);
    saveBar.append(saveBarLeft, saveBarActions);

    main.append(header, body, saveBar);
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
          avatarFrame: normalizeAvatarFrame(p.avatarFrame),
          banner: normalizeBannerValue(p.banner),
          accentColor: p.accentColor || '#8b5cf6',
          bio: p.bio || '',
          customStatus: p.customStatus || '',
          pinnedItems: (p.pinnedItems || []).map(item => ({ ...item })),
          privacy: { ...(p.privacy || DEFAULT_PRIVACY) }
        };
      }
    };

    const updateSaveBar = () => {
      const dirty = activeTab === 'customize' && socialSnap.isLoggedIn && isDraftDirty(customizeDraft, socialSnap.myProfile);
      saveBar.classList.toggle('visible', dirty);
      saveChangesBtn.disabled = isSavingProfile;
      discardBtn.disabled = isSavingProfile;
      saveChangesBtn.textContent = isSavingProfile ? 'Saving...' : 'Save Changes';
    };

    const saveProfileDraft = async () => {
      if (!customizeDraft || isSavingProfile) return;
      isSavingProfile = true;
      customizeMsg = { type: '', text: '' };
      updateSaveBar();
      try {
        await socialService.updateMyProfile(customizeDraft);
        syncDraftFromProfile(true);
        customizeMsg = { type: 'success', text: 'Profile and privacy settings saved.' };
        notificationManager.notify({
          title: 'Profile Updated',
          message: 'Your profile changes are live across VaultOS.',
          type: 'success'
        });
      } catch (err) {
        customizeMsg = { type: 'error', text: err?.message || 'Could not save changes.' };
        notificationManager.notify({
          title: 'Save Failed',
          message: customizeMsg.text,
          type: 'error'
        });
      } finally {
        isSavingProfile = false;
        render();
      }
    };

    discardBtn.addEventListener('click', () => {
      clickSfx();
      syncDraftFromProfile(true);
      customizeMsg = { type: '', text: '' };
      bannerUrlMsg = { type: '', text: '' };
      render();
    });

    saveChangesBtn.addEventListener('click', () => {
      clickSfx();
      saveProfileDraft();
    });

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
      clickSfx();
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
      clickSfx();
      if (window.authSystem?.showModal) {
        window.authSystem.showModal();
      } else {
        notificationManager.notify({
          title: 'Sign In',
          message: 'Click your profile badge in the top-right menu bar to sign in.',
          type: 'info'
        });
      }
    };

    const goCustomize = (subTab = 'identity') => {
      clickSfx();
      activeTab = 'customize';
      customizeSubTab = subTab;
      syncDraftFromProfile(false);
      customizeMsg = { type: '', text: '' };
      render();
    };

    // ── Sidebar Renderer ───────────────────────────────────────────
    const renderSidebar = () => {
      sidebar.replaceChildren();
      const me = socialSnap.myProfile;
      const accent = (activeTab === 'customize' && customizeDraft?.accentColor) || me?.accentColor || '';
      if (accent) root.style.setProperty('--vp-accent', accent);
      else root.style.removeProperty('--vp-accent');

      const tile = el('button', 'vp-me-tile');
      tile.type = 'button';
      tile.title = 'View My Profile';
      tile.addEventListener('click', () => {
        clickSfx();
        activeTab = 'profile';
        inspectedData = null;
        lookupError = '';
        render();
      });

      const meAv = el('div', 'vp-me-avatar');
      const myLiveStatus = !socialSnap.isLoggedIn
        ? null
        : (me?.privacy?.showNowPlaying === 'hidden'
          ? 'offline'
          : (activitySnap.activeActivity ? 'playing' : 'online'));
      meAv.appendChild(createAvatarEl(me?.avatar || 'av_cipher', {
        size: 36,
        frame: me?.avatarFrame || 'none',
        status: myLiveStatus
      }));
      tile.appendChild(meAv);

      const meta = el('div', 'vp-me-meta');
      const handleRow = el('div', 'vp-me-handle');
      handleRow.appendChild(el('span', '', socialSnap.isLoggedIn ? `@${me?.username || 'user'}` : 'Guest Mode'));
      if (socialSnap.myVaultPlus) {
        const crownMark = createCrownEl({ size: 12 });
        crownMark.title = 'Verified Vault+ Member';
        handleRow.appendChild(crownMark);
      }
      const subText = !socialSnap.isLoggedIn
        ? 'Local session'
        : (me?.privacy?.showNowPlaying === 'hidden'
          ? 'Appearing Offline'
          : (activitySnap.activeActivity ? activitySnap.activeActivity.title : 'Online'));
      meta.append(handleRow, el('div', 'vp-me-sub', subText));
      tile.appendChild(meta);
      sidebar.appendChild(tile);

      const nav = el('nav', 'vp-nav');
      const pendingAlert = socialSnap.unreadCount > 0;
      const navItems = [
        { id: 'profile', icon: 'user', label: 'My Profile', count: '' },
        {
          id: 'friends',
          icon: 'users',
          label: 'Friends',
          count: pendingAlert
            ? String(socialSnap.unreadCount)
            : (socialSnap.onlineFriendsCount > 0 ? `${socialSnap.onlineFriendsCount} on` : ''),
          alert: pendingAlert
        },
        { id: 'leaderboard', icon: 'trophy', label: 'Leaderboard', count: '' },
        { id: 'customize', icon: 'palette', label: 'Customize', count: '' }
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
          clickSfx();
          activeTab = item.id;
          if (item.id === 'profile') {
            inspectedData = null;
            lookupError = '';
          }
          if (item.id === 'customize') {
            syncDraftFromProfile(false);
            customizeMsg = { type: '', text: '' };
          }
          render();
        });
        nav.appendChild(btn);
      }
      sidebar.appendChild(nav);

      const tracker = el('div', 'vp-tracker-box');
      const act = activitySnap.activeActivity;
      const lbl = el('div', 'vp-tracker-label');
      const dotClass = activitySnap.isCounting ? 'online' : (act ? 'idle' : 'offline');
      lbl.append(
        el('span', `vp-dot ${dotClass}`),
        el('span', '', activitySnap.isCounting ? 'Tracking Active' : (act ? 'Tracking Paused' : 'Tracker Ready'))
      );
      tracker.appendChild(lbl);
      tracker.appendChild(el('div', '', act
        ? `${act.type === 'game' ? 'Playing' : 'Browsing'} ${act.title}`
        : 'Launch a game or browse a site to log playtime.'));
      sidebar.appendChild(tracker);
    };

    // ── Header Renderer ────────────────────────────────────────────
    const renderHeader = () => {
      headerLeft.replaceChildren();
      if (activeTab === 'profile' && inspectedData) {
        const backBtn = el('button', 'vp-btn sm', '← My Profile');
        backBtn.type = 'button';
        backBtn.addEventListener('click', () => {
          clickSfx();
          inspectedData = null;
          lookupError = '';
          render();
        });
        headerLeft.append(backBtn, el('span', 'vp-header-title', `@${inspectedData.username}`));
      } else {
        const titles = {
          profile: 'My Profile',
          friends: 'Friends & Now Playing',
          leaderboard: 'Weekly Leaderboard',
          customize: 'Customize & Privacy'
        };
        headerLeft.appendChild(el('span', 'vp-header-title', titles[activeTab] || 'Profile & Friends'));
      }
    };

    // ── Tab 1: My Profile & Friend Inspector ───────────────────────
    const renderProfileView = () => {
      if (lookupLoading) {
        const sec = el('section', 'vp-section');
        sec.appendChild(el('div', 'vp-empty-center', 'Loading profile...'));
        stack.appendChild(sec);
        return;
      }
      if (lookupError) {
        stack.appendChild(el('div', 'vp-inline-msg error', lookupError));
      }

      if (inspectedData && inspectedData.visibilityBlocked) {
        const privSection = el('section', 'vp-section');
        const pad = el('div', 'vp-form-pad');
        const titleRow = el('div', 'vp-name-row');
        titleRow.appendChild(el('span', 'vp-display-name', `@${inspectedData.username}`));
        if (inspectedData.isVaultPlus) titleRow.appendChild(createVaultPlusCrown());
        pad.appendChild(titleRow);
        pad.appendChild(el('div', 'vp-bio-line', 'This profile is set to Mutual Friends Only. Send a friend request to view their stats, pinned favorites, and Now Playing status.'));

        const actions = el('div', 'vp-row-actions');
        const alreadySent = socialSnap.sentRequests.some(r => r.toUid === inspectedData.uid);
        const incoming = socialSnap.incomingRequests.find(r => r.fromUid === inspectedData.uid);

        if (incoming) {
          const accBtn = el('button', 'vp-btn primary', 'Accept Friend Request');
          accBtn.type = 'button';
          accBtn.addEventListener('click', async () => {
            clickSfx();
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
            clickSfx();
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
        stack.appendChild(privSection);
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
              avatarFrame: 'none',
              banner: 'pat_grid',
              accentColor: '#8b5cf6',
              bio: 'Playing locally in Guest Mode. Sign in to sync your profile, custom emblem, and friends across VaultOS.',
              customStatus: '',
              privacy: DEFAULT_PRIVACY,
              pinnedItems: [],
              stats: activitySnap.localStats
            });

      if (!profile) {
        const sec = el('section', 'vp-section');
        sec.appendChild(el('div', 'vp-empty-center', 'Loading your profile...'));
        stack.appendChild(sec);
        return;
      }

      const isVaultPlus = isInspecting
        ? (liveFriend ? liveFriend.isVaultPlus : inspectedData.isVaultPlus)
        : socialSnap.myVaultPlus;
      const presence = isInspecting ? (liveFriend ? liveFriend.presence : inspectedData.presence) : null;
      const isOnline = isInspecting
        ? (liveFriend ? liveFriend.online : inspectedData.online)
        : (socialSnap.isLoggedIn && profile.privacy?.showNowPlaying !== 'hidden');

      if (!isInspecting && !socialSnap.isLoggedIn) {
        const notice = el('div', 'vp-banner-notice');
        const msgWrap = el('div');
        msgWrap.append(
          el('div', 'vp-section-title', 'Guest Mode — Local Tracking Only'),
          el('div', 'vp-section-sub', 'Sign in to unlock custom banners, Emblem Studio, mutual friends, and the weekly leaderboard.')
        );
        const signBtn = el('button', 'vp-btn primary', 'Sign In');
        signBtn.type = 'button';
        signBtn.addEventListener('click', openSignIn);
        notice.append(msgWrap, signBtn);
        stack.appendChild(notice);
      }

      // ── Overlapping Hero Showcase ─────────────────────────────
      const hero = el('section', 'vp-hero');

      const banner = el('div', 'vp-hero-banner');
      applyBannerToElement(banner, profile.banner);
      banner.appendChild(el('div', 'vp-hero-scrim'));
      hero.appendChild(banner);

      const lower = el('div', 'vp-hero-lower');
      const topRow = el('div', 'vp-hero-top-row');

      const avAnchor = el('div', 'vp-hero-avatar-anchor');
      const heroStatus = isInspecting
        ? (isOnline ? (presence?.state === 'playing' ? 'playing' : 'online') : 'offline')
        : (profile.privacy?.showNowPlaying === 'hidden'
          ? 'offline'
          : (activitySnap.activeActivity ? 'playing' : 'online'));
      avAnchor.appendChild(createAvatarEl(profile.avatar || 'av_cipher', {
        size: 84,
        frame: profile.avatarFrame || 'none',
        status: heroStatus
      }));

      const heroActions = el('div', 'vp-hero-actions');
      if (!isInspecting && socialSnap.isLoggedIn) {
        const editBtn = el('button', 'vp-btn', 'Edit Profile');
        editBtn.type = 'button';
        editBtn.addEventListener('click', () => goCustomize('identity'));
        heroActions.appendChild(editBtn);

        const bannerBtn = el('button', 'vp-btn ghost', 'Change Banner');
        bannerBtn.type = 'button';
        bannerBtn.addEventListener('click', () => goCustomize('banner'));
        heroActions.appendChild(bannerBtn);
      } else if (isInspecting) {
        const isMutual = !!liveFriend;
        if (isOnline && presence?.url && isSafeHttpUrl(presence.url)) {
          const joinBtn = el('button', 'vp-btn join');
          joinBtn.type = 'button';
          joinBtn.append(el('span', '', 'Join Now'), createUiIconEl('arrow-up-right', { size: 13 }));
          joinBtn.addEventListener('click', () => {
            clickSfx();
            socialService.joinActivityUrl(presence.url, presence.title, presence.type === 'game' ? 'game' : 'site');
          });
          heroActions.appendChild(joinBtn);
        }
        if (isMutual) {
          const cd = socialService.getNudgeCooldownRemaining(inspectedData.uid);
          const waveBtn = el('button', 'vp-btn');
          waveBtn.type = 'button';
          if (cd > 0) waveBtn.textContent = `Waved (${cd}s)`;
          else waveBtn.append(createUiIconEl('wave', { size: 13 }), el('span', '', 'Wave'));
          waveBtn.disabled = cd > 0;
          waveBtn.addEventListener('click', async () => {
            clickSfx();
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
              clickSfx();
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
          const addBtn = el('button', 'vp-btn primary', alreadySent ? 'Request Sent' : 'Add Friend');
          addBtn.type = 'button';
          addBtn.disabled = alreadySent;
          addBtn.addEventListener('click', async () => {
            clickSfx();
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

      topRow.append(avAnchor, heroActions);
      lower.appendChild(topRow);

      const ident = el('div', 'vp-hero-identity');
      const nameRow = el('div', 'vp-name-row');
      nameRow.appendChild(el('span', 'vp-display-name', profile.displayName || profile.username));
      nameRow.appendChild(el('span', 'vp-handle-text', `@${profile.username}`));
      if (isVaultPlus) nameRow.appendChild(createVaultPlusCrown());
      ident.appendChild(nameRow);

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
        statusLine.appendChild(el('span', `vp-dot ${hidden ? 'offline' : 'online'}`));
        if (hidden) statusLine.appendChild(el('span', '', 'Appearing Offline'));
        else if (myAct) statusLine.appendChild(el('span', '', `${myAct.type === 'game' ? 'Playing' : 'Browsing'} ${myAct.title}`));
        else statusLine.appendChild(el('span', '', socialSnap.isLoggedIn ? 'Online' : 'Local Session'));
      }
      if (profile.customStatus) {
        statusLine.appendChild(el('span', '', `· "${profile.customStatus}"`));
      }
      ident.appendChild(statusLine);

      if (profile.bio) {
        ident.appendChild(el('div', 'vp-bio-line', profile.bio));
      }
      lower.appendChild(ident);
      hero.appendChild(lower);

      // 4-Column Tabular KPI Strip
      const stats = profile.stats || {};
      const strip = el('div', 'vp-stats-strip');
      const kpis = [
        { label: 'Total Playtime', value: formatDuration(stats.totalSeconds || 0) },
        { label: 'This Week', value: formatDuration(stats.weeklySeconds || 0) },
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
      stack.appendChild(hero);

      // ── Pinned Favorites Showcase ─────────────────────────────
      const pins = profile.pinnedItems || [];
      if (pins.length > 0 || !isInspecting) {
        const pinSec = el('section', 'vp-section');
        const pHead = el('div', 'vp-section-head');
        pHead.appendChild(el('span', 'vp-section-title', 'Pinned Favorites'));
        const pRight = el('div', 'vp-section-head-right');
        pRight.appendChild(el('span', 'vp-section-sub vp-num', `${pins.length} / 3 pinned`));
        if (!isInspecting && socialSnap.isLoggedIn && pins.length > 0) {
          const editPinsBtn = el('button', 'vp-btn sm ghost', 'Edit');
          editPinsBtn.type = 'button';
          editPinsBtn.addEventListener('click', () => goCustomize('identity'));
          pRight.appendChild(editPinsBtn);
        }
        pHead.appendChild(pRight);
        pinSec.appendChild(pHead);

        if (pins.length === 0) {
          const compact = el('div', 'vp-empty-compact');
          const txt = el('div', 'vp-empty-compact-text');
          txt.append(
            el('div', 'vp-empty-compact-title', 'Showcase your top 3 picks'),
            el('div', 'vp-empty-compact-sub', 'Pin favorite games or study sites so friends can jump in from your profile.')
          );
          compact.appendChild(txt);
          if (socialSnap.isLoggedIn) {
            const pinBtn = el('button', 'vp-btn sm', 'Pin Favorites');
            pinBtn.type = 'button';
            pinBtn.addEventListener('click', () => goCustomize('identity'));
            compact.appendChild(pinBtn);
          }
          pinSec.appendChild(compact);
        } else {
          const grid = el('div', 'vp-pinned-grid');
          for (const pin of pins) {
            const card = el('div', 'vp-pinned-item');
            const left = el('div', 'vp-pinned-left');
            const iconBox = el('div', 'vp-pinned-icon');
            iconBox.appendChild(createUiIconEl(pin.type === 'game' ? 'gamepad' : 'globe', { size: 15 }));
            const info = el('div', 'vp-pinned-info');
            info.append(
              el('div', 'vp-pinned-title', pin.title),
              el('div', 'vp-pinned-meta', pin.type === 'game' ? 'Pinned Game' : 'Pinned Site')
            );
            left.append(iconBox, info);

            const launchBtn = el('button', 'vp-btn sm');
            launchBtn.type = 'button';
            launchBtn.append(el('span', '', 'Launch'), createUiIconEl('arrow-up-right', { size: 12 }));
            launchBtn.addEventListener('click', () => {
              clickSfx();
              socialService.joinActivityUrl(pin.url, pin.title, pin.type);
            });
            card.append(left, launchBtn);
            grid.appendChild(card);
          }
          pinSec.appendChild(grid);
        }
        stack.appendChild(pinSec);
      }

      // ── Two-Column Top Games & Most Visited Sites ─────────────
      const twoCol = el('div', 'vp-two-col');

      // Games Column
      const gamesSec = el('section', 'vp-section');
      const gamesList = Object.values(stats.games || {})
        .filter(g => g && typeof g.title === 'string')
        .sort((a, b) => (b.seconds || 0) - (a.seconds || 0))
        .slice(0, 6);
      const gHead = el('div', 'vp-section-head');
      gHead.append(el('span', 'vp-section-title', 'Most Played Games'), el('span', 'vp-section-sub vp-num', `${gamesList.length} tracked`));
      gamesSec.appendChild(gHead);

      if (gamesList.length === 0) {
        const empty = el('div', 'vp-empty-compact');
        const txt = el('div', 'vp-empty-compact-text');
        txt.append(
          el('div', 'vp-empty-compact-title', 'No games logged yet'),
          el('div', 'vp-empty-compact-sub', isInspecting
            ? `@${profile.username} hasn’t logged game playtime yet.`
            : 'Launch a game to start recording playtime automatically.')
        );
        empty.appendChild(txt);
        if (!isInspecting) {
          const launchGames = el('button', 'vp-btn sm', 'Open Games');
          launchGames.type = 'button';
          launchGames.addEventListener('click', () => {
            clickSfx();
            AppRegistry.launch('games');
          });
          empty.appendChild(launchGames);
        }
        gamesSec.appendChild(empty);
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
          barFill.style.background = profile.accentColor || 'var(--vp-accent)';
          barTrack.appendChild(barFill);
          mainCol.appendChild(barTrack);

          const rightCol = el('div', 'vp-rank-right');
          rightCol.appendChild(el('span', 'vp-duration vp-num', formatDuration(g.seconds || 0)));
          if (isSafeHttpUrl(g.url)) {
            const playBtn = el('button', 'vp-btn sm', 'Play');
            playBtn.type = 'button';
            playBtn.addEventListener('click', () => {
              clickSfx();
              socialService.joinActivityUrl(g.url, g.title, 'game');
            });
            rightCol.appendChild(playBtn);
          }
          row.append(mainCol, rightCol);
          gamesSec.appendChild(row);
        });
      }

      // Sites Column
      const sitesSec = el('section', 'vp-section');
      const hideSitesForVisitor = isInspecting && profile.privacy?.showSites === false;
      const sitesList = hideSitesForVisitor
        ? []
        : Object.values(stats.sites || {})
            .filter(s => s && typeof s.title === 'string')
            .sort((a, b) => (b.seconds || 0) - (a.seconds || 0))
            .slice(0, 6);
      const sHead = el('div', 'vp-section-head');
      sHead.append(
        el('span', 'vp-section-title', 'Most Visited Sites'),
        el('span', 'vp-section-sub vp-num', hideSitesForVisitor ? 'Private' : `${sitesList.length} tracked`)
      );
      sitesSec.appendChild(sHead);

      if (hideSitesForVisitor) {
        const empty = el('div', 'vp-empty-compact');
        const txt = el('div', 'vp-empty-compact-text');
        txt.append(
          el('div', 'vp-empty-compact-title', 'Sites hidden'),
          el('div', 'vp-empty-compact-sub', `@${profile.username} keeps their visited websites private.`)
        );
        empty.appendChild(txt);
        sitesSec.appendChild(empty);
      } else if (sitesList.length === 0) {
        const empty = el('div', 'vp-empty-compact');
        const txt = el('div', 'vp-empty-compact-text');
        txt.append(
          el('div', 'vp-empty-compact-title', 'No sites logged yet'),
          el('div', 'vp-empty-compact-sub', isInspecting
            ? `@${profile.username} hasn’t logged browser activity yet.`
            : 'Browse inside Vault Browser to see your top destinations.')
        );
        empty.appendChild(txt);
        if (!isInspecting) {
          const launchBrowser = el('button', 'vp-btn sm', 'Open Browser');
          launchBrowser.type = 'button';
          launchBrowser.addEventListener('click', () => {
            clickSfx();
            AppRegistry.launch('browser');
          });
          empty.appendChild(launchBrowser);
        }
        sitesSec.appendChild(empty);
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
          barFill.style.background = profile.accentColor || 'var(--vp-accent)';
          barTrack.appendChild(barFill);
          mainCol.appendChild(barTrack);

          const rightCol = el('div', 'vp-rank-right');
          rightCol.appendChild(el('span', 'vp-duration vp-num', formatDuration(s.seconds || 0)));
          if (isSafeHttpUrl(s.url)) {
            const openBtn = el('button', 'vp-btn sm', 'Open');
            openBtn.type = 'button';
            openBtn.addEventListener('click', () => {
              clickSfx();
              socialService.joinActivityUrl(s.url, s.title || s.host, 'site');
            });
            rightCol.appendChild(openBtn);
          }
          row.append(mainCol, rightCol);
          sitesSec.appendChild(row);
        });
      }

      twoCol.append(gamesSec, sitesSec);
      stack.appendChild(twoCol);

      // ── Badges & Milestones Showcase ──────────────────────────
      const badgeSec = el('section', 'vp-section');
      const badges = computeBadges(profile, isInspecting ? 0 : socialSnap.friendsList.length, isVaultPlus);
      const earnedCount = badges.filter(b => b.earned).length;
      const visibleBadges = badgesFilter === 'unlocked' ? badges.filter(b => b.earned) : badges;

      const bHead = el('div', 'vp-section-head');
      bHead.appendChild(el('span', 'vp-section-title', 'Badges & Milestones'));
      const bRight = el('div', 'vp-section-head-right');
      bRight.appendChild(el('span', 'vp-section-sub vp-num', `${earnedCount} / ${badges.length} unlocked`));

      const bSeg = el('div', 'vp-seg-bar');
      for (const opt of [{ id: 'all', label: 'All' }, { id: 'unlocked', label: 'Unlocked' }]) {
        const btn = el('button', `vp-seg-btn${badgesFilter === opt.id ? ' active' : ''}`, opt.label);
        btn.type = 'button';
        btn.addEventListener('click', () => {
          clickSfx();
          badgesFilter = opt.id;
          render();
        });
        bSeg.appendChild(btn);
      }
      bRight.appendChild(bSeg);
      bHead.appendChild(bRight);
      badgeSec.appendChild(bHead);

      if (visibleBadges.length === 0) {
        const empty = el('div', 'vp-empty-compact');
        const txt = el('div', 'vp-empty-compact-text');
        txt.append(
          el('div', 'vp-empty-compact-title', 'No unlocked milestones yet'),
          el('div', 'vp-empty-compact-sub', 'Log 5 minutes of active playtime to earn your First Steps badge.')
        );
        empty.appendChild(txt);
        badgeSec.appendChild(empty);
      } else {
        const bGrid = el('div', 'vp-badges-grid');
        for (const b of visibleBadges) {
          const cell = el('div', `vp-badge-cell${b.earned ? '' : ' locked'}`);
          const top = el('div', 'vp-badge-top');
          const bIconWrap = el('span', 'vp-badge-icon');
          if (b.icon === 'crown-gold') {
            bIconWrap.appendChild(createCrownEl({ size: 16 }));
          } else {
            bIconWrap.appendChild(createUiIconEl(b.icon, {
              size: 16,
              color: b.earned ? (profile.accentColor || '#a78bfa') : '#71717a'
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
      }
      stack.appendChild(badgeSec);
    };

    // ── Tab 2: Friends & Now Playing ───────────────────────────────
    const renderFriendsView = () => {
      if (!socialSnap.isLoggedIn) {
        const sec = el('section', 'vp-section');
        const empty = el('div', 'vp-empty-center');
        empty.appendChild(el('div', 'vp-section-title', 'Sign in to connect with friends'));
        empty.appendChild(el('p', '', 'Add mutual friends by @username, see what they are playing in real time, join in one click, and exchange waves or game invites.'));
        const btn = el('button', 'vp-btn primary', 'Sign In');
        btn.type = 'button';
        btn.addEventListener('click', openSignIn);
        empty.appendChild(btn);
        sec.appendChild(empty);
        stack.appendChild(sec);
        return;
      }

      const onlineFriends = socialSnap.friendsList.filter(f => f.online);
      const playingFriends = socialSnap.friendsList.filter(
        f => f.online && f.presence && (f.presence.state === 'playing' || f.presence.state === 'browsing')
      );
      const requestsTotal = socialSnap.incomingRequests.length + socialSnap.sentRequests.length;

      // Top Filter Tabs + Inline Add Friend Bar
      const toolbar = el('div', 'vp-friends-toolbar');
      const filterBar = el('div', 'vp-seg-bar');
      const filterDefs = [
        { id: 'all', label: 'All', count: socialSnap.friendsList.length },
        { id: 'online', label: 'Online', count: onlineFriends.length },
        { id: 'playing', label: 'Playing', count: playingFriends.length },
        { id: 'requests', label: 'Requests', count: requestsTotal }
      ];
      for (const f of filterDefs) {
        const btn = el('button', `vp-seg-btn${friendsFilter === f.id ? ' active' : ''}`);
        btn.type = 'button';
        btn.append(el('span', '', f.label), el('span', 'vp-seg-count vp-num', String(f.count)));
        btn.addEventListener('click', () => {
          clickSfx();
          friendsFilter = f.id;
          render();
        });
        filterBar.appendChild(btn);
      }

      const addForm = el('form', 'vp-add-friend-inline');
      const addInput = el('input', 'vp-input');
      addInput.type = 'text';
      addInput.placeholder = 'Add friend by @username...';
      addInput.setAttribute('aria-label', 'Add friend by username');
      const addBtn = el('button', 'vp-btn primary', 'Add Friend');
      addBtn.type = 'submit';
      addForm.append(addInput, addBtn);
      addForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const handle = addInput.value.trim();
        if (!handle) return;
        clickSfx();
        addBtn.disabled = true;
        friendFormMsg = { type: '', text: '' };
        try {
          const res = await socialService.sendFriendRequestByUsername(handle);
          addInput.value = '';
          friendFormMsg = {
            type: 'success',
            text: res.status === 'accepted'
              ? `You and @${res.username} are now mutual friends!`
              : `Friend request sent to @${res.username}.`
          };
        } catch (err) {
          friendFormMsg = { type: 'error', text: err?.message || 'Could not send friend request.' };
        } finally {
          addBtn.disabled = false;
          render();
        }
      });

      toolbar.append(filterBar, addForm);
      stack.appendChild(toolbar);

      if (friendFormMsg.text) {
        stack.appendChild(el('div', `vp-inline-msg ${friendFormMsg.type}`, friendFormMsg.text));
      }

      // Nudge Inbox (Waves & Invites)
      if (socialSnap.nudges.length > 0 && (friendsFilter === 'all' || friendsFilter === 'requests')) {
        const nudgeSec = el('section', 'vp-section');
        const nHead = el('div', 'vp-section-head');
        nHead.append(
          el('span', 'vp-section-title', 'Nudge Inbox'),
          el('span', 'vp-section-sub vp-num', `${socialSnap.nudges.length} active`)
        );
        nudgeSec.appendChild(nHead);

        for (const n of socialSnap.nudges) {
          const row = el('div', 'vp-list-row');
          const left = el('div', 'vp-friend-left');
          const nAv = el('div', 'vp-avatar-sm');
          if (n.type === 'invite') {
            nAv.appendChild(createUiIconEl('gamepad', { size: 18, color: 'var(--vp-accent)' }));
          } else {
            nAv.appendChild(createAvatarEl(n.fromAvatar || 'av_cipher', { size: 36 }));
          }
          left.appendChild(nAv);

          const info = el('div', 'vp-friend-info');
          info.appendChild(el('div', 'vp-friend-name', n.type === 'invite'
            ? `@${n.fromUsername} invited you to play "${n.title || 'Game'}"`
            : `@${n.fromUsername} waved at you`));
          info.appendChild(el('div', 'vp-friend-act', formatRelativeTime(n.createdAt)));
          left.appendChild(info);

          const actions = el('div', 'vp-row-actions');
          if (n.type === 'invite' && isSafeHttpUrl(n.url)) {
            const joinBtn = el('button', 'vp-btn sm join');
            joinBtn.type = 'button';
            joinBtn.append(el('span', '', 'Join'), createUiIconEl('arrow-up-right', { size: 12 }));
            joinBtn.addEventListener('click', () => {
              clickSfx();
              socialService.joinActivityUrl(n.url, n.title || 'Game', 'game');
              socialService.dismissNudge(n.id);
            });
            actions.appendChild(joinBtn);
          } else {
            const waveBack = el('button', 'vp-btn sm');
            waveBack.type = 'button';
            waveBack.append(createUiIconEl('wave', { size: 13 }), el('span', '', 'Wave Back'));
            waveBack.addEventListener('click', async () => {
              clickSfx();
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
          const dismissBtn = el('button', 'vp-btn sm ghost', 'Dismiss');
          dismissBtn.type = 'button';
          dismissBtn.addEventListener('click', () => {
            clickSfx();
            socialService.dismissNudge(n.id);
          });
          actions.appendChild(dismissBtn);

          row.append(left, actions);
          nudgeSec.appendChild(row);
        }
        stack.appendChild(nudgeSec);
      }

      // Friend Requests Panel
      if (friendsFilter === 'requests' || (friendsFilter === 'all' && requestsTotal > 0)) {
        const reqSec = el('section', 'vp-section');
        const rHead = el('div', 'vp-section-head');
        rHead.append(
          el('span', 'vp-section-title', 'Friend Requests'),
          el('span', 'vp-section-sub vp-num', `${socialSnap.incomingRequests.length} incoming · ${socialSnap.sentRequests.length} sent`)
        );
        reqSec.appendChild(rHead);

        if (requestsTotal === 0) {
          const empty = el('div', 'vp-empty-compact');
          const txt = el('div', 'vp-empty-compact-text');
          txt.append(
            el('div', 'vp-empty-compact-title', 'No pending friend requests'),
            el('div', 'vp-empty-compact-sub', 'Enter a friend’s @username in the bar above to send a request.')
          );
          empty.appendChild(txt);
          reqSec.appendChild(empty);
        } else {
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
            acc.addEventListener('click', () => { clickSfx(); socialService.acceptFriendRequest(req.fromUid); });
            const dec = el('button', 'vp-btn sm', 'Decline');
            dec.type = 'button';
            dec.addEventListener('click', () => { clickSfx(); socialService.declineFriendRequest(req.fromUid); });
            actions.append(acc, dec);
            row.append(left, actions);
            reqSec.appendChild(row);
          }

          for (const sent of socialSnap.sentRequests) {
            const row = el('div', 'vp-list-row');
            const left = el('div', 'vp-friend-left');
            const sentAv = el('div', 'vp-avatar-sm');
            sentAv.appendChild(createUiIconEl('mail', { size: 17, color: 'var(--vp-accent)' }));
            left.appendChild(sentAv);
            const info = el('div', 'vp-friend-info');
            info.append(
              el('div', 'vp-friend-name', `@${sent.toUsername}`),
              el('div', 'vp-friend-act', 'Sent · Waiting for acceptance')
            );
            left.appendChild(info);

            const cancelBtn = el('button', 'vp-btn sm', 'Cancel');
            cancelBtn.type = 'button';
            cancelBtn.addEventListener('click', () => { clickSfx(); socialService.cancelFriendRequest(sent.toUid); });
            row.append(left, cancelBtn);
            reqSec.appendChild(row);
          }
        }
        stack.appendChild(reqSec);
        if (friendsFilter === 'requests') return;
      }

      // Live Now Playing Spotlight Cards
      if (playingFriends.length > 0 && (friendsFilter === 'all' || friendsFilter === 'online' || friendsFilter === 'playing')) {
        const spotSec = el('section', 'vp-section');
        const spHead = el('div', 'vp-section-head');
        spHead.append(
          el('span', 'vp-section-title', 'Live Now Playing'),
          el('span', 'vp-section-sub vp-num', `${playingFriends.length} active`)
        );
        spotSec.appendChild(spHead);

        const spGrid = el('div', 'vp-spotlight-grid');
        for (const f of playingFriends) {
          const p = f.profile;
          const card = el('div', 'vp-spotlight-card');
          const left = el('div', 'vp-friend-left clickable');
          left.addEventListener('click', () => {
            clickSfx();
            inspectUserByUid(f.uid, p?.username);
          });

          const fAv = el('div', 'vp-avatar-sm');
          fAv.appendChild(createAvatarEl(p?.avatar || 'av_cipher', {
            size: 38,
            frame: p?.avatarFrame || 'none',
            status: 'playing'
          }));
          left.appendChild(fAv);

          const info = el('div', 'vp-friend-info');
          const nameLine = el('div', 'vp-friend-name');
          nameLine.appendChild(el('span', '', p?.displayName || p?.username || 'Friend'));
          if (f.isVaultPlus) nameLine.appendChild(createVaultPlusCrown());
          info.appendChild(nameLine);

          const verb = f.presence.state === 'playing' ? 'Playing' : 'Browsing';
          const elap = formatElapsed(f.presence.startedAt);
          const actLine = el('div', 'vp-friend-act');
          actLine.append(
            el('span', 'vp-dot playing'),
            el('span', '', `${verb} ${f.presence.title}${elap ? ` · ${elap}` : ''}`)
          );
          info.appendChild(actLine);
          left.appendChild(info);

          card.appendChild(left);
          if (f.presence?.url && isSafeHttpUrl(f.presence.url)) {
            const joinBtn = el('button', 'vp-btn sm join');
            joinBtn.type = 'button';
            joinBtn.append(el('span', '', 'Join'), createUiIconEl('arrow-up-right', { size: 12 }));
            joinBtn.addEventListener('click', () => {
              clickSfx();
              socialService.joinActivityUrl(f.presence.url, f.presence.title, f.presence.type === 'game' ? 'game' : 'site');
            });
            card.appendChild(joinBtn);
          }
          spGrid.appendChild(card);
        }
        spotSec.appendChild(spGrid);
        stack.appendChild(spotSec);
      }

      // Filtered Friends Roster
      const roster = friendsFilter === 'online'
        ? onlineFriends
        : (friendsFilter === 'playing' ? playingFriends : socialSnap.friendsList);

      const listSec = el('section', 'vp-section');
      const lHead = el('div', 'vp-section-head');
      const listTitles = {
        all: 'Mutual Friends',
        online: 'Online Friends',
        playing: 'Currently Playing'
      };
      lHead.append(
        el('span', 'vp-section-title', listTitles[friendsFilter] || 'Mutual Friends'),
        el('span', 'vp-section-sub vp-num', `${socialSnap.onlineFriendsCount} online · ${socialSnap.friendsList.length} total`)
      );
      listSec.appendChild(lHead);

      if (roster.length === 0) {
        const empty = el('div', 'vp-empty-compact');
        const txt = el('div', 'vp-empty-compact-text');
        const msgMap = {
          all: ['No friends yet', 'Add a friend by @username above to see live activity and compete on the leaderboard.'],
          online: ['No friends online right now', 'When your friends open VaultOS, they will appear here automatically.'],
          playing: ['Nobody is in a game right now', 'Launch a game and invite a friend to jump in with you.']
        };
        const [title, sub] = msgMap[friendsFilter] || msgMap.all;
        txt.append(el('div', 'vp-empty-compact-title', title), el('div', 'vp-empty-compact-sub', sub));
        empty.appendChild(txt);
        listSec.appendChild(empty);
      } else {
        const myAct = activitySnap.activeActivity;
        const canInviteNow = !!(myAct && isSafeHttpUrl(myAct.url));

        for (const f of roster) {
          const p = f.profile;
          const row = el('div', 'vp-list-row');

          const left = el('div', 'vp-friend-left clickable');
          left.title = `Inspect @${p?.username || 'friend'}`;
          left.addEventListener('click', () => {
            clickSfx();
            inspectUserByUid(f.uid, p?.username);
          });

          const fAv = el('div', 'vp-avatar-sm');
          const fStatus = f.online
            ? (f.presence?.state === 'playing' ? 'playing' : 'online')
            : 'offline';
          fAv.appendChild(createAvatarEl(p?.avatar || 'av_cipher', {
            size: 38,
            frame: p?.avatarFrame || 'none',
            status: fStatus
          }));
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
              clickSfx();
              socialService.joinActivityUrl(f.presence.url, f.presence.title, f.presence.type === 'game' ? 'game' : 'site');
            });
            actions.appendChild(joinBtn);
          }

          const cd = socialService.getNudgeCooldownRemaining(f.uid);
          const waveBtn = el('button', 'vp-btn sm');
          waveBtn.type = 'button';
          if (cd > 0) waveBtn.textContent = `${cd}s`;
          else waveBtn.append(createUiIconEl('wave', { size: 13 }), el('span', '', 'Wave'));
          waveBtn.disabled = cd > 0;
          waveBtn.addEventListener('click', async () => {
            clickSfx();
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
              clickSfx();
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

          const remBtn = el('button', `vp-btn sm ${confirmRemoveUid === f.uid ? 'danger' : 'ghost'}`, confirmRemoveUid === f.uid ? 'Confirm?' : 'Remove');
          remBtn.type = 'button';
          remBtn.addEventListener('click', async () => {
            clickSfx();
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
      stack.appendChild(listSec);
    };

    // ── Tab 3: Weekly Leaderboard (Top 3 Podium + Ranked Table) ────
    const renderLeaderboardView = () => {
      if (!socialSnap.isLoggedIn) {
        const sec = el('section', 'vp-section');
        const empty = el('div', 'vp-empty-center');
        empty.appendChild(el('div', 'vp-section-title', 'Weekly Friends Leaderboard'));
        empty.appendChild(el('p', '', 'Sign in and add friends to compare active weekly playtime and daily streaks.'));
        const btn = el('button', 'vp-btn primary', 'Sign In');
        btn.type = 'button';
        btn.addEventListener('click', openSignIn);
        empty.appendChild(btn);
        sec.appendChild(empty);
        stack.appendChild(sec);
        return;
      }

      const lb = socialService.getWeeklyLeaderboard();
      const myRow = lb.rows.find(r => r.isSelf);
      const topSec = Math.max(1, lb.rows[0]?.weeklySeconds || 1);

      // Week Summary Strip
      const summary = el('div', 'vp-lb-summary');
      const sLeft = el('div');
      sLeft.append(
        el('div', 'vp-section-title', `Week of ${lb.weekRangeLabel}`),
        el('div', 'vp-section-sub', 'Active focused playtime across mutual friends · Resets Mondays')
      );
      summary.appendChild(sLeft);
      if (myRow) {
        summary.appendChild(el('div', 'vp-section-title vp-num', `Your Rank #${myRow.rank} · ${formatDuration(myRow.weeklySeconds)}`));
      }
      stack.appendChild(summary);

      // Top 3 Podium Cards (ordered 2nd - 1st - 3rd when 3+ players exist)
      const topThree = lb.rows.slice(0, 3);
      if (topThree.length > 0) {
        const podium = el('div', 'vp-podium-grid');
        const ordered = topThree.length === 3 ? [topThree[1], topThree[0], topThree[2]] : topThree;

        for (const row of ordered) {
          const card = el('div', `vp-podium-card rank-${row.rank}`);
          card.addEventListener('click', () => {
            clickSfx();
            if (row.isSelf) {
              inspectedData = null;
              activeTab = 'profile';
              render();
            } else {
              inspectUserByUid(row.uid, row.username);
            }
          });

          const rankLabels = { 1: '1st Place', 2: '2nd Place', 3: '3rd Place' };
          card.appendChild(el('div', `vp-podium-rank vp-num r${row.rank}`, rankLabels[row.rank] || `#${row.rank}`));

          const status = row.online ? (row.presence?.state === 'playing' ? 'playing' : 'online') : null;
          card.appendChild(createAvatarEl(row.avatar || 'av_cipher', {
            size: row.rank === 1 ? 58 : 48,
            frame: row.avatarFrame || 'none',
            status
          }));

          const pName = el('div', 'vp-podium-name');
          pName.appendChild(el('span', '', row.isSelf ? `${row.displayName} (You)` : row.displayName));
          if (row.isVaultPlus) pName.appendChild(createVaultPlusCrown());
          card.appendChild(pName);

          card.appendChild(el('div', 'vp-podium-sub', `@${row.username} · ${row.currentStreak}d streak`));
          card.appendChild(el('div', 'vp-podium-hours vp-num', formatDuration(row.weeklySeconds)));
          card.appendChild(el('div', 'vp-podium-sub', row.topItem || 'No tracked activity yet'));
          podium.appendChild(card);
        }
        stack.appendChild(podium);
      }

      // Full High-Density Ranked Table
      const sec = el('section', 'vp-section');
      const head = el('div', 'vp-section-head');
      head.append(
        el('span', 'vp-section-title', 'Full Standings'),
        el('span', 'vp-section-sub vp-num', `${lb.rows.length} ${lb.rows.length === 1 ? 'player' : 'players'}`)
      );
      sec.appendChild(head);

      const table = el('table', 'vp-table');
      const thead = el('thead');
      const hr = el('tr');
      ['Rank', 'Player', 'Top Game / Site', 'Activity', 'Streak', 'This Week'].forEach((label, i) => {
        const th = el('th', '', label);
        if (i >= 4) th.style.textAlign = 'right';
        hr.appendChild(th);
      });
      thead.appendChild(hr);
      table.appendChild(thead);

      const tbody = el('tbody');
      for (const row of lb.rows) {
        const tr = el('tr', row.isSelf ? 'is-self' : '');
        tr.addEventListener('click', () => {
          clickSfx();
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
        const lbStatus = row.online ? (row.presence?.state === 'playing' ? 'playing' : 'online') : null;
        lbAv.appendChild(createAvatarEl(row.avatar || 'av_cipher', {
          size: 34,
          frame: row.avatarFrame || 'none',
          status: lbStatus
        }));
        pWrap.appendChild(lbAv);

        const pInfo = el('div', 'vp-friend-info');
        const pName = el('div', 'vp-friend-name');
        pName.appendChild(el('span', '', row.isSelf ? `${row.displayName} (You)` : row.displayName));
        pName.appendChild(el('span', 'vp-handle-text', `@${row.username}`));
        if (row.isVaultPlus) pName.appendChild(createVaultPlusCrown());
        pInfo.appendChild(pName);

        const pSub = el('div', 'vp-friend-act');
        if (row.online && row.presence?.state === 'playing') {
          pSub.append(el('span', 'vp-dot playing'), el('span', '', `Playing ${row.presence.title}`));
        } else if (row.online && row.presence?.state === 'browsing') {
          pSub.append(el('span', 'vp-dot online'), el('span', '', `Browsing ${row.presence.title}`));
        } else {
          pSub.appendChild(el('span', '', `All-time ${formatDuration(row.totalSeconds)}`));
        }
        pInfo.appendChild(pSub);
        pWrap.appendChild(pInfo);
        tdPlayer.appendChild(pWrap);

        const tdTop = el('td', '', row.topItem || '—');

        const tdBar = el('td');
        tdBar.style.width = '110px';
        const track = el('div', 'vp-bar-track');
        const fill = el('div', 'vp-bar-fill');
        const pct = row.weeklySeconds > 0 ? Math.max(6, Math.round((row.weeklySeconds / topSec) * 100)) : 0;
        fill.style.width = `${pct}%`;
        track.appendChild(fill);
        tdBar.appendChild(track);

        const tdStreak = el('td', 'vp-num', `${row.currentStreak}d`);
        tdStreak.style.textAlign = 'right';

        const tdWeek = el('td', 'vp-num', formatDuration(row.weeklySeconds));
        tdWeek.style.textAlign = 'right';
        tdWeek.style.fontWeight = '700';

        tr.append(tdRank, tdPlayer, tdTop, tdBar, tdStreak, tdWeek);
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      sec.appendChild(table);
      stack.appendChild(sec);
    };

    // ── Live Preview Sync Helper (Zero-Refocus Keystroke Updates) ──
    const refreshCustomizePreview = () => {
      if (!previewRefs || !customizeDraft) return;
      const me = socialSnap.myProfile;
      root.style.setProperty('--vp-accent', customizeDraft.accentColor || '#8b5cf6');
      applyBannerToElement(previewRefs.banner, customizeDraft.banner);
      previewRefs.avatarAnchor.replaceChildren(createAvatarEl(customizeDraft.avatar, {
        size: 64,
        frame: customizeDraft.avatarFrame || 'none',
        status: 'online'
      }));
      previewRefs.displayName.textContent = customizeDraft.displayName.trim() || me?.username || 'User';
      previewRefs.statusText.textContent = customizeDraft.customStatus.trim()
        ? `Online · "${customizeDraft.customStatus.trim()}"`
        : 'Online';
      const cleanBio = customizeDraft.bio.trim();
      previewRefs.bio.textContent = cleanBio;
      previewRefs.bio.style.display = cleanBio ? '' : 'none';
      updateSaveBar();
    };

    // ── Tab 4: Customize & Privacy (Sub-Tabbed + Live Preview) ─────
    const renderCustomizeView = () => {
      previewRefs = null;
      if (!socialSnap.isLoggedIn) {
        const sec = el('section', 'vp-section');
        const empty = el('div', 'vp-empty-center');
        empty.appendChild(el('div', 'vp-section-title', 'Sign in to customize your profile'));
        empty.appendChild(el('p', '', 'Design a custom emblem or avatar, pick a gradient, pattern, or image banner, pin favorite games, and configure privacy rules.'));
        const btn = el('button', 'vp-btn primary', 'Sign In');
        btn.type = 'button';
        btn.addEventListener('click', openSignIn);
        empty.appendChild(btn);
        sec.appendChild(empty);
        stack.appendChild(sec);
        return;
      }

      syncDraftFromProfile(false);
      if (!customizeDraft) return;
      const me = socialSnap.myProfile;

      if (customizeMsg.text) {
        stack.appendChild(el('div', `vp-inline-msg ${customizeMsg.type}`, customizeMsg.text));
      }

      // Compact Live Profile Preview Card
      const previewHero = el('section', 'vp-hero');
      const pBanner = el('div', 'vp-hero-banner compact');
      const isFailedBanner = failedBannerUrl && customizeDraft.banner === failedBannerUrl;
      applyBannerToElement(pBanner, isFailedBanner ? 'slate' : customizeDraft.banner, {
        onImageError: () => {
          if (failedBannerUrl !== customizeDraft.banner) {
            failedBannerUrl = customizeDraft.banner;
            bannerUrlMsg = { type: 'error', text: 'Image could not be loaded from that URL. Showing obsidian fallback.' };
            render();
          }
        }
      });
      pBanner.appendChild(el('div', 'vp-hero-scrim'));
      previewHero.appendChild(pBanner);

      const pLower = el('div', 'vp-hero-lower compact');
      const pTopRow = el('div', 'vp-hero-top-row');
      const pAvAnchor = el('div', 'vp-hero-avatar-anchor compact');
      pAvAnchor.appendChild(createAvatarEl(customizeDraft.avatar, {
        size: 64,
        frame: customizeDraft.avatarFrame || 'none',
        status: 'online'
      }));
      const pLabel = el('span', 'vp-section-sub', 'Live Profile Preview');
      pLabel.style.paddingTop = '10px';
      pTopRow.append(pAvAnchor, pLabel);
      pLower.appendChild(pTopRow);

      const pIdent = el('div', 'vp-hero-identity');
      const pNameRow = el('div', 'vp-name-row');
      const pDisplayName = el('span', 'vp-display-name compact', customizeDraft.displayName || me.username);
      pNameRow.append(pDisplayName, el('span', 'vp-handle-text', `@${me.username}`));
      if (socialSnap.myVaultPlus) pNameRow.appendChild(createVaultPlusCrown());
      pIdent.appendChild(pNameRow);

      const pStatusLine = el('div', 'vp-status-line');
      pStatusLine.appendChild(el('span', 'vp-dot online'));
      const pStatusText = el('span', '', customizeDraft.customStatus ? `Online · "${customizeDraft.customStatus}"` : 'Online');
      pStatusLine.appendChild(pStatusText);
      pIdent.appendChild(pStatusLine);

      const pBio = el('div', 'vp-bio-line', customizeDraft.bio || '');
      if (!customizeDraft.bio) pBio.style.display = 'none';
      pIdent.appendChild(pBio);

      pLower.appendChild(pIdent);
      previewHero.appendChild(pLower);
      stack.appendChild(previewHero);

      previewRefs = {
        banner: pBanner,
        avatarAnchor: pAvAnchor,
        displayName: pDisplayName,
        statusText: pStatusText,
        bio: pBio
      };

      // Horizontal Sub-Tabs
      const subBar = el('div', 'vp-seg-bar full');
      const subTabs = [
        { id: 'identity', label: 'Identity & Pins' },
        { id: 'avatar', label: 'Avatar & Emblem' },
        { id: 'banner', label: 'Banner & Style' },
        { id: 'privacy', label: 'Privacy & Account' }
      ];
      for (const st of subTabs) {
        const btn = el('button', `vp-seg-btn${customizeSubTab === st.id ? ' active' : ''}`, st.label);
        btn.type = 'button';
        btn.addEventListener('click', () => {
          clickSfx();
          customizeSubTab = st.id;
          render();
        });
        subBar.appendChild(btn);
      }
      stack.appendChild(subBar);

      // ── Sub-Tab 1: Identity & Pinned Favorites ────────────────
      if (customizeSubTab === 'identity') {
        const idSec = el('section', 'vp-section');
        const idHead = el('div', 'vp-section-head');
        idHead.append(el('span', 'vp-section-title', 'Public Identity'), el('span', 'vp-section-sub', 'Shown on your profile card and friends list'));
        idSec.appendChild(idHead);

        const pad = el('div', 'vp-form-pad');
        const row1 = el('div', 'vp-two-col');

        const dnWrap = el('div');
        dnWrap.appendChild(el('div', 'vp-field-label', 'Display Name'));
        const dnInput = el('input', 'vp-input');
        dnInput.style.width = '100%';
        dnInput.maxLength = 40;
        dnInput.value = customizeDraft.displayName;
        dnInput.addEventListener('input', () => {
          customizeDraft.displayName = dnInput.value;
          refreshCustomizePreview();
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
        stInput.placeholder = 'e.g. Studying calc or grinding Slope';
        stInput.value = customizeDraft.customStatus;
        stInput.addEventListener('input', () => {
          customizeDraft.customStatus = stInput.value;
          stCount.textContent = `${stInput.value.length}/60`;
          refreshCustomizePreview();
        });
        stWrap.appendChild(stInput);
        row1.append(dnWrap, stWrap);
        pad.appendChild(row1);

        const bioWrap = el('div');
        const bioLbl = el('div', 'vp-field-label');
        const bioCount = el('span', 'vp-section-sub vp-num', `${customizeDraft.bio.length}/160`);
        bioLbl.append(el('span', '', 'Bio'), bioCount);
        bioWrap.appendChild(bioLbl);
        const bioArea = el('textarea', 'vp-textarea');
        bioArea.rows = 3;
        bioArea.maxLength = 160;
        bioArea.style.width = '100%';
        bioArea.style.resize = 'vertical';
        bioArea.placeholder = 'Tell your friends about your favorite games, music, or classes...';
        bioArea.value = customizeDraft.bio;
        bioArea.addEventListener('input', () => {
          customizeDraft.bio = bioArea.value;
          bioCount.textContent = `${bioArea.value.length}/160`;
          refreshCustomizePreview();
        });
        bioWrap.appendChild(bioArea);
        pad.appendChild(bioWrap);
        idSec.appendChild(pad);
        stack.appendChild(idSec);

        // Pinned Favorites Manager
        const pinSec = el('section', 'vp-section');
        const pinHead = el('div', 'vp-section-head');
        pinHead.append(
          el('span', 'vp-section-title', 'Pinned Favorites'),
          el('span', 'vp-section-sub vp-num', `${customizeDraft.pinnedItems.length} / 3 pinned`)
        );
        pinSec.appendChild(pinHead);
        const pinPad = el('div', 'vp-form-pad');

        if (customizeDraft.pinnedItems.length > 0) {
          for (const item of customizeDraft.pinnedItems) {
            const row = el('div', 'vp-toggle-row');
            const lbl = el('span');
            lbl.style.cssText = 'display:inline-flex;align-items:center;gap:9px;min-width:0;';
            lbl.append(
              createUiIconEl(item.type === 'game' ? 'gamepad' : 'globe', { size: 15, color: 'var(--vp-accent)' }),
              el('span', '', item.title)
            );
            row.appendChild(lbl);
            const rm = el('button', 'vp-btn sm ghost', 'Unpin');
            rm.type = 'button';
            rm.addEventListener('click', () => {
              clickSfx();
              customizeDraft.pinnedItems = customizeDraft.pinnedItems.filter(p => p.url !== item.url);
              render();
            });
            row.appendChild(rm);
            pinPad.appendChild(row);
          }
        } else {
          pinPad.appendChild(el('div', 'vp-section-sub', 'No pinned items yet. Pick up to 3 favorites below to highlight on your profile.'));
        }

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
          sel.style.minWidth = '200px';
          for (const cand of trackedCandidates.slice(0, 40)) {
            if (customizeDraft.pinnedItems.some(p => p.url === cand.url)) continue;
            const opt = el('option', '', `${cand.type === 'game' ? 'Game' : 'Site'} · ${cand.title}`);
            opt.value = cand.url;
            sel.appendChild(opt);
          }
          const addPinBtn = el('button', 'vp-btn', 'Pin Selected');
          addPinBtn.type = 'button';
          addPinBtn.addEventListener('click', () => {
            clickSfx();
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
        stack.appendChild(pinSec);
      }

      // ── Sub-Tab 2: Avatar & Emblem Studio (Full Width) ────────
      if (customizeSubTab === 'avatar') {
        const avSec = el('section', 'vp-section');
        const avHead = el('div', 'vp-section-head');
        avHead.append(
          el('span', 'vp-section-title', 'Avatar & Emblem Studio'),
          el('span', 'vp-section-sub', 'Syncs across Lock Screen, Profile, and Friends')
        );
        avSec.appendChild(avHead);

        const pad = el('div', 'vp-form-pad');
        const studioHost = el('div');
        mountAvatarStudio(studioHost, {
          initialAvatar: customizeDraft.avatar,
          initialFrame: customizeDraft.avatarFrame || 'none',
          displayName: customizeDraft.displayName || me.username,
          onChange: ({ avatar, avatarFrame }) => {
            customizeDraft.avatar = avatar;
            customizeDraft.avatarFrame = avatarFrame;
            refreshCustomizePreview();
          }
        });
        pad.appendChild(studioHost);
        avSec.appendChild(pad);
        stack.appendChild(avSec);
      }

      // ── Sub-Tab 3: Banner & Style (Gradients, Patterns, Image URL, Accent) ──
      if (customizeSubTab === 'banner') {
        const parsedCurrent = parseBanner(customizeDraft.banner);

        // Curated Gradients
        const gradSec = el('section', 'vp-section');
        const gHead = el('div', 'vp-section-head');
        gHead.append(el('span', 'vp-section-title', 'Curated Obsidian Gradients'), el('span', 'vp-section-sub', `${BANNERS.length} presets`));
        gradSec.appendChild(gHead);
        const gPad = el('div', 'vp-form-pad');
        const gradGrid = el('div', 'vp-banner-grid');
        for (const ban of BANNERS) {
          const b = el('button', `vp-banner-opt${customizeDraft.banner === ban.id ? ' selected' : ''}`, ban.name);
          b.type = 'button';
          b.style.background = ban.css;
          b.addEventListener('click', () => {
            clickSfx();
            customizeDraft.banner = ban.id;
            bannerUrlMsg = { type: '', text: '' };
            render();
          });
          gradGrid.appendChild(b);
        }
        gPad.appendChild(gradGrid);
        gradSec.appendChild(gPad);
        stack.appendChild(gradSec);

        // Geometric Patterns
        const patSec = el('section', 'vp-section');
        const pHead = el('div', 'vp-section-head');
        pHead.append(el('span', 'vp-section-title', 'Geometric Patterns'), el('span', 'vp-section-sub', 'Crisp architectural linework'));
        patSec.appendChild(pHead);
        const pPad = el('div', 'vp-form-pad');
        const patGrid = el('div', 'vp-banner-grid');
        for (const pat of BANNER_PATTERNS) {
          const b = el('button', `vp-banner-opt${customizeDraft.banner === pat.id ? ' selected' : ''}`, pat.name);
          b.type = 'button';
          b.style.background = pat.css;
          b.addEventListener('click', () => {
            clickSfx();
            customizeDraft.banner = pat.id;
            bannerUrlMsg = { type: '', text: '' };
            render();
          });
          patGrid.appendChild(b);
        }
        pPad.appendChild(patGrid);
        patSec.appendChild(pPad);
        stack.appendChild(patSec);

        // Custom Cover Image URL
        const imgSec = el('section', 'vp-section');
        const iHead = el('div', 'vp-section-head');
        iHead.append(
          el('span', 'vp-section-title', 'Custom Banner Image URL'),
          el('span', 'vp-section-sub', 'Direct HTTPS image link')
        );
        imgSec.appendChild(iHead);
        const iPad = el('div', 'vp-form-pad');

        const urlForm = el('form');
        urlForm.style.cssText = 'display:flex; gap:8px; flex-wrap:wrap; align-items:center;';
        const urlInput = el('input', 'vp-input');
        urlInput.type = 'url';
        urlInput.placeholder = 'https://example.com/banner.jpg';
        urlInput.style.flex = '1';
        urlInput.style.minWidth = '220px';
        urlInput.value = parsedCurrent.kind === 'image' ? parsedCurrent.imageUrl : '';
        const applyUrlBtn = el('button', 'vp-btn primary', 'Apply Image');
        applyUrlBtn.type = 'submit';
        urlForm.append(urlInput, applyUrlBtn);

        if (parsedCurrent.kind === 'image') {
          const clearBtn = el('button', 'vp-btn ghost', 'Clear');
          clearBtn.type = 'button';
          clearBtn.addEventListener('click', () => {
            clickSfx();
            customizeDraft.banner = 'nebula';
            bannerUrlMsg = { type: '', text: '' };
            render();
          });
          urlForm.appendChild(clearBtn);
        }

        urlForm.addEventListener('submit', (e) => {
          e.preventDefault();
          clickSfx();
          const candidate = urlInput.value.trim();
          if (!candidate) {
            customizeDraft.banner = 'nebula';
            bannerUrlMsg = { type: '', text: '' };
            render();
            return;
          }
          if (!isSafeHttpUrl(candidate)) {
            bannerUrlMsg = { type: 'error', text: 'Enter a valid http:// or https:// image URL.' };
            render();
            return;
          }
          customizeDraft.banner = `url:${candidate}`;
          failedBannerUrl = '';
          bannerUrlMsg = { type: 'success', text: 'Banner preview updated. Click Save Changes below to publish.' };
          render();
        });

        iPad.appendChild(urlForm);
        if (bannerUrlMsg.text) {
          iPad.appendChild(el('div', `vp-inline-msg ${bannerUrlMsg.type}`, bannerUrlMsg.text));
        }
        imgSec.appendChild(iPad);
        stack.appendChild(imgSec);

        // Profile Accent Color
        const accSec = el('section', 'vp-section');
        const aHead = el('div', 'vp-section-head');
        aHead.append(el('span', 'vp-section-title', 'Profile Accent Color'), el('span', 'vp-section-sub', 'Highlights bars, active controls, and buttons'));
        accSec.appendChild(aHead);
        const aPad = el('div', 'vp-form-pad');
        const accGrid = el('div', 'vp-accent-grid');
        for (const acc of ACCENT_COLORS) {
          const b = el('button', `vp-accent-opt${customizeDraft.accentColor.toLowerCase() === acc.hex.toLowerCase() ? ' selected' : ''}`);
          b.type = 'button';
          const sw = el('span', 'vp-accent-swatch');
          sw.style.background = acc.hex;
          b.append(sw, el('span', '', acc.name));
          b.addEventListener('click', () => {
            clickSfx();
            customizeDraft.accentColor = acc.hex;
            render();
          });
          accGrid.appendChild(b);
        }
        aPad.appendChild(accGrid);
        accSec.appendChild(aPad);
        stack.appendChild(accSec);
      }

      // ── Sub-Tab 4: Privacy & Account Tools ────────────────────
      if (customizeSubTab === 'privacy') {
        const privSec = el('section', 'vp-section');
        const privHead = el('div', 'vp-section-head');
        privHead.append(el('span', 'vp-section-title', 'Privacy Controls'), el('span', 'vp-section-sub', 'Enforced by Firebase security rules'));
        privSec.appendChild(privHead);
        const privPad = el('div', 'vp-form-pad');

        const addSelectRow = (title, desc, value, options, onChange) => {
          const row = el('div', 'vp-toggle-row');
          const txt = el('div', 'vp-toggle-copy');
          txt.append(el('div', 'vp-section-title', title), el('div', 'vp-section-sub', desc));
          const select = el('select', 'vp-select');
          for (const opt of options) {
            const o = el('option', '', opt.label);
            o.value = opt.value;
            if (opt.value === value) o.selected = true;
            select.appendChild(o);
          }
          select.addEventListener('change', () => {
            onChange(select.value);
            updateSaveBar();
          });
          row.append(txt, select);
          privPad.appendChild(row);
        };

        const addSwitchRow = (title, desc, checked, onChange) => {
          const row = el('div', 'vp-toggle-row');
          const txt = el('div', 'vp-toggle-copy');
          txt.append(el('div', 'vp-section-title', title), el('div', 'vp-section-sub', desc));
          const sw = el('button', 'vp-switch');
          sw.type = 'button';
          sw.setAttribute('role', 'switch');
          sw.setAttribute('aria-checked', checked ? 'true' : 'false');
          sw.setAttribute('aria-label', title);
          sw.addEventListener('click', () => {
            clickSfx();
            onChange(!checked);
            render();
          });
          row.append(txt, sw);
          privPad.appendChild(row);
        };

        addSelectRow(
          'Profile Visibility',
          'Control who can view your full profile when looking up your @username.',
          customizeDraft.privacy.profileVisibility,
          [
            { value: 'friends', label: 'Mutual Friends Only' },
            { value: 'public', label: 'Anyone with @username' }
          ],
          (v) => { customizeDraft.privacy.profileVisibility = v; }
        );

        addSelectRow(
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

        addSwitchRow(
          'Allow One-Click Join',
          'Include a Join button on your Now Playing status so friends can launch the same game or site.',
          customizeDraft.privacy.allowJoin,
          (v) => { customizeDraft.privacy.allowJoin = v; }
        );

        addSwitchRow(
          'Show Most Visited Sites',
          'Display your top visited websites alongside your Most Played Games.',
          customizeDraft.privacy.showSites,
          (v) => { customizeDraft.privacy.showSites = v; }
        );

        privSec.appendChild(privPad);
        stack.appendChild(privSec);

        // Account Tools: @username & Reset Tracked Data
        const acctSec = el('section', 'vp-section');
        const acHead = el('div', 'vp-section-head');
        acHead.append(el('span', 'vp-section-title', 'Username & Tracked Data'), el('span', 'vp-section-sub vp-num', `@${me.username}`));
        acctSec.appendChild(acHead);
        const acPad = el('div', 'vp-form-pad');

        const uForm = el('form');
        uForm.style.cssText = 'display:flex; gap:8px; flex-wrap:wrap; align-items:center;';
        const uInput = el('input', 'vp-input');
        uInput.type = 'text';
        uInput.placeholder = 'New @username (3–20 characters)';
        uInput.maxLength = 20;
        uInput.style.flex = '1';
        uInput.style.minWidth = '200px';
        const uBtn = el('button', 'vp-btn', 'Change @username');
        uBtn.type = 'submit';
        uForm.append(uInput, uBtn);
        uForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const nextHandle = uInput.value.trim().replace(/^@+/, '');
          if (!nextHandle) return;
          clickSfx();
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
        const resetTxt = el('div', 'vp-toggle-copy');
        resetTxt.append(
          el('div', 'vp-section-title', 'Clear Tracked Playtime & Visited Sites'),
          el('div', 'vp-section-sub', 'Resets your total hours, weekly hours, streaks, and top titles to zero.')
        );
        const resetBtn = el('button', 'vp-btn sm danger', confirmResetStats ? 'Click Again to Confirm' : 'Reset Stats');
        resetBtn.type = 'button';
        resetBtn.addEventListener('click', async () => {
          clickSfx();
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
        stack.appendChild(acctSec);
      }
    };

    const render = () => {
      renderSidebar();
      renderHeader();
      stack.replaceChildren();
      if (activeTab === 'profile') renderProfileView();
      else if (activeTab === 'friends') renderFriendsView();
      else if (activeTab === 'leaderboard') renderLeaderboardView();
      else if (activeTab === 'customize') renderCustomizeView();
      updateSaveBar();
    };

    const unsubSocial = socialService.subscribe((snap) => {
      socialSnap = snap;
      if (activeTab !== 'customize') {
        render();
      } else {
        renderSidebar();
        updateSaveBar();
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
        if (opts.subTab) customizeSubTab = opts.subTab;
        if (opts.tab === 'profile') inspectedData = null;
        if (opts.tab === 'customize') syncDraftFromProfile(false);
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
