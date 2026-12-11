/**
 * ============================================================================
 *  AppStoreApp.js — Editorial Vault App Store 3.0
 * ============================================================================
 *  Apple App Store–inspired dark obsidian storefront for VaultOS:
 *   - Editorial Today showcase with 16:9 curated hero & collection banners
 *   - Vault Originals (Focus Pomodoro, Pixel Canvas, Synth & Soundboard, Tasks)
 *   - Curated standalone Web Apps (YouTube, Spotify, Discord, Docs, etc.)
 *   - Staff Pick Games & full searchable Data/games.json desktop installer
 *   - Live Custom Web App Builder (any URL + favicon/custom glyph + view mode toggle)
 *   - Rich App Detail pages with sarcastic VaultOS reviews + user review form
 *   - Unified Library manager with Dock/Desktop toggles & in-app Uninstall modal
 * ============================================================================
 */

import store from '../core/Store.js';
import appRegistry from '../core/AppRegistry.js';
import windowManager from '../core/WindowManager.js';
import appPackageManager from '../core/AppPackageManager.js';
import soundEngine from '../core/SoundEngine.js';
import notificationManager from '../core/NotificationManager.js';
import { getUiIconSvg, renderIconInto } from '../ui/IconRegistry.js';
import { getLoadingQuip } from '../ui/LoadingQuips.js';

const HERO_IMG = '/src/assets/images/store_hero_originals_1796778261965.jpg';
const CARD_FOCUS_IMG = '/src/assets/images/store_card_focus_studio_1796778262444.jpg';
const CARD_WEBAPPS_IMG = '/src/assets/images/store_card_web_apps_1796778263211.jpg';
const CARD_ARCADE_IMG = '/src/assets/images/store_card_arcade_picks_1796778262923.jpg';

const NAV_ITEMS = [
  { id: 'today',     label: 'Today',      icon: 'sparkles' },
  { id: 'discover',  label: 'Discover',   icon: 'compass' },
  { id: 'mini-apps', label: 'Mini-Apps',  icon: 'layers' },
  { id: 'web-apps',  label: 'Web Apps',   icon: 'globe' },
  { id: 'games',     label: 'Activity Hub', icon: 'layers' },
  { id: 'create',    label: 'Create App', icon: 'plus-circle' },
  { id: 'library',   label: 'Library',    icon: 'grid' }
];

const BUILDER_GLYPHS = [
  'globe', 'play', 'music', 'message', 'book', 'code',
  'sparkles', 'rocket', 'compass', 'video', 'layers', 'gamepad'
];

const BUILDER_ACCENTS = [
  '#3b82f6', '#8b5cf6', '#ec4899', '#ef4444',
  '#f97316', '#22c55e', '#14b8a6', '#eab308'
];

const BUILDER_CATEGORIES = [
  'Web Apps', 'Productivity', 'Entertainment', 'Social', 'Education', 'Creative', 'Developer', 'Utilities'
];

function _injectStyles() {
  if (document.getElementById('vault-appstore-v3-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-appstore-v3-styles';
  s.textContent = `
    .vas-root {
      position: relative;
      height: 100%;
      width: 100%;
      display: flex;
      background: #09090d;
      color: #f4f4f7;
      font-family: var(--vault-font-sans, -apple-system, BlinkMacSystemFont, 'Inter', sans-serif);
      overflow: hidden;
    }

    /* ── Sidebar ── */
    .vas-sidebar {
      width: 224px;
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      background: #0e0e15;
      border-right: 1px solid rgba(255, 255, 255, 0.07);
      padding: 16px 12px 14px;
      gap: 14px;
      overflow-y: auto;
    }
    .vas-brand {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 2px 6px;
    }
    .vas-brand-title {
      font-size: 14px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: #f8fafc;
    }
    .vas-brand-sub {
      font-size: 10.5px;
      color: #7c7c92;
      display: block;
      margin-top: 1px;
    }
    .vas-search-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }
    .vas-search-ico {
      position: absolute;
      left: 10px;
      color: #78788c;
      pointer-events: none;
      display: inline-flex;
    }
    .vas-search {
      width: 100%;
      height: 34px;
      padding: 0 10px 0 32px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.09);
      background: rgba(255, 255, 255, 0.04);
      color: #f4f4f7;
      font-size: 12.5px;
      outline: none;
      transition: border-color 140ms ease, background 140ms ease;
    }
    .vas-search:focus {
      border-color: rgba(59, 130, 246, 0.55);
      background: rgba(255, 255, 255, 0.07);
    }
    .vas-nav {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .vas-nav-btn {
      width: 100%;
      height: 36px;
      padding: 0 10px;
      border-radius: 8px;
      border: none;
      background: transparent;
      color: #a1a1b5;
      font-size: 13px;
      font-weight: 500;
      display: flex;
      align-items: center;
      gap: 10px;
      cursor: pointer;
      text-align: left;
      transition: background 130ms ease, color 130ms ease;
    }
    .vas-nav-btn:hover {
      background: rgba(255, 255, 255, 0.05);
      color: #f4f4f7;
    }
    .vas-nav-btn.is-active {
      background: rgba(59, 130, 246, 0.16);
      color: #ffffff;
      font-weight: 600;
    }
    .vas-nav-btn.is-active svg {
      color: #60a5fa;
    }
    .vas-nav-count {
      margin-left: auto;
      font-size: 11px;
      color: #7c7c92;
      font-variant-numeric: tabular-nums;
    }
    .vas-nav-btn.is-active .vas-nav-count {
      color: #93c5fd;
    }

    .vas-sidebar-footer {
      margin-top: auto;
      padding: 12px 8px 2px;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .vas-sync-note {
      font-size: 11px;
      color: #8f8fa3;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .vas-sync-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #34d399;
      flex-shrink: 0;
    }
    .vas-sync-dot--local {
      background: #60a5fa;
    }
    .vas-quip {
      font-size: 11px;
      line-height: 1.4;
      color: #67677c;
    }
    .vas-discord-card {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 9px 10px;
      margin-bottom: 6px;
      border-radius: 9px;
      background: linear-gradient(135deg, rgba(88, 101, 242, 0.16), rgba(139, 92, 246, 0.12));
      border: 1px solid rgba(129, 140, 248, 0.30);
      color: #eef2ff;
      text-decoration: none;
      transition: background 140ms ease, border-color 140ms ease, transform 140ms ease;
    }
    .vas-discord-card:hover {
      background: linear-gradient(135deg, rgba(88, 101, 242, 0.28), rgba(139, 92, 246, 0.20));
      border-color: rgba(129, 140, 248, 0.55);
      transform: translateY(-1px);
    }
    .vas-discord-card-ico {
      width: 28px;
      height: 28px;
      border-radius: 7px;
      background: #5865F2;
      color: #ffffff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .vas-discord-card-text {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .vas-discord-card-title {
      font-size: 12px;
      font-weight: 600;
      color: #ffffff;
      line-height: 1.25;
    }
    .vas-discord-card-sub {
      font-size: 10.5px;
      color: #b4bce0;
      line-height: 1.3;
    }

    /* ── Main Content Stage ── */
    .vas-main {
      flex: 1;
      min-width: 0;
      overflow-y: auto;
      overflow-x: hidden;
      padding: 24px 28px 40px;
      scroll-behavior: smooth;
    }
    .vas-container {
      max-width: 1020px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 28px;
    }

    /* ── Responsive Collapse ── */
    @media (max-width: 720px) {
      .vas-root {
        flex-direction: column;
      }
      .vas-sidebar {
        width: 100%;
        border-right: none;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        padding: 10px 12px;
        gap: 10px;
      }
      .vas-brand, .vas-sidebar-footer {
        display: none;
      }
      .vas-nav {
        flex-direction: row;
        overflow-x: auto;
        padding-bottom: 2px;
      }
      .vas-nav-btn {
        width: auto;
        flex-shrink: 0;
        height: 32px;
        padding: 0 11px;
        font-size: 12px;
      }
      .vas-main {
        padding: 16px 16px 32px;
      }
    }

    /* ── Typography & Section Headers ── */
    .vas-page-head {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
      padding-bottom: 14px;
    }
    .vas-page-kicker {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.09em;
      color: #60a5fa;
      margin-bottom: 4px;
    }
    .vas-page-title {
      margin: 0;
      font-size: 28px;
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1.12;
      color: #ffffff;
    }
    .vas-page-sub {
      margin: 5px 0 0;
      font-size: 13.5px;
      color: #9494a8;
    }
    .vas-section-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 14px;
    }
    .vas-section-title {
      margin: 0;
      font-size: 19px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: #f8fafc;
    }
    .vas-section-link {
      border: none;
      background: transparent;
      color: #60a5fa;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      padding: 2px 4px;
    }
    .vas-section-link:hover {
      color: #93c5fd;
      text-decoration: underline;
    }

    /* ── Dominant Editorial Hero ── */
    .vas-hero {
      position: relative;
      width: 100%;
      aspect-ratio: 16 / 7.5;
      min-height: 260px;
      max-height: 390px;
      border-radius: 18px;
      overflow: hidden;
      background: #141422;
      border: 1px solid rgba(255, 255, 255, 0.1);
      display: flex;
      align-items: flex-end;
    }
    .vas-hero-img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 420ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vas-hero:hover .vas-hero-img {
      transform: scale(1.02);
    }
    .vas-hero-scrim {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        90deg,
        rgba(8, 8, 14, 0.92) 0%,
        rgba(8, 8, 14, 0.7) 48%,
        rgba(8, 8, 14, 0.18) 100%
      ),
      linear-gradient(
        0deg,
        rgba(8, 8, 14, 0.88) 0%,
        rgba(8, 8, 14, 0.15) 55%,
        transparent 100%
      );
    }
    .vas-hero-body {
      position: relative;
      z-index: 2;
      padding: 28px 30px;
      max-width: 560px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .vas-hero-kicker {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.11em;
      text-transform: uppercase;
      color: #93c5fd;
    }
    .vas-hero-title {
      margin: 0;
      font-size: clamp(24px, 3vw, 34px);
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1.08;
      color: #ffffff;
    }
    .vas-hero-desc {
      margin: 0;
      font-size: 13.5px;
      line-height: 1.5;
      color: #d4d4e2;
    }
    .vas-hero-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: 6px;
      flex-wrap: wrap;
    }

    /* ── 3-Column Editorial Collection Cards ── */
    .vas-editorial-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
    @media (max-width: 820px) {
      .vas-editorial-grid {
        grid-template-columns: 1fr;
      }
    }
    .vas-ed-card {
      position: relative;
      aspect-ratio: 16 / 10;
      border-radius: 14px;
      overflow: hidden;
      border: 1px solid rgba(255, 255, 255, 0.09);
      background: #141420;
      display: flex;
      align-items: flex-end;
      cursor: pointer;
      text-align: left;
      padding: 0;
    }
    .vas-ed-card-img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 320ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vas-ed-card:hover .vas-ed-card-img {
      transform: scale(1.04);
    }
    .vas-ed-card-scrim {
      position: absolute;
      inset: 0;
      background: linear-gradient(0deg, rgba(8, 8, 14, 0.92) 8%, rgba(8, 8, 14, 0.35) 60%, rgba(8, 8, 14, 0.1) 100%);
    }
    .vas-ed-card-body {
      position: relative;
      z-index: 2;
      padding: 16px 18px;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .vas-ed-card-kicker {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      color: #a5b4fc;
    }
    .vas-ed-card-title {
      font-size: 16px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: #ffffff;
    }
    .vas-ed-card-sub {
      font-size: 12px;
      color: #cbd5e1;
      line-height: 1.35;
    }

    /* ── Uniform App Card Grid ── */
    .vas-app-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 14px;
    }
    .vas-app-card {
      padding: 14px;
      border-radius: 13px;
      background: #12121b;
      border: 1px solid rgba(255, 255, 255, 0.075);
      display: flex;
      align-items: center;
      gap: 13px;
      cursor: pointer;
      transition: background 140ms ease, border-color 140ms ease, transform 140ms ease;
    }
    .vas-app-card:hover {
      background: #171724;
      border-color: rgba(255, 255, 255, 0.15);
      transform: translateY(-1px);
    }
    .vas-app-card-icon {
      width: 52px;
      height: 52px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .vas-app-card-info {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .vas-app-card-name {
      font-size: 14px;
      font-weight: 700;
      color: #f8fafc;
      letter-spacing: -0.01em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .vas-app-card-tagline {
      font-size: 12px;
      color: #9191a6;
      line-height: 1.35;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .vas-app-card-meta {
      font-size: 11px;
      color: #707086;
      font-variant-numeric: tabular-nums;
      margin-top: 2px;
    }

    /* ── Buttons ── */
    .vas-btn {
      height: 32px;
      padding: 0 14px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.06);
      color: #f4f4f7;
      font-size: 12.5px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
      flex-shrink: 0;
      transition: background 130ms ease, border-color 130ms ease, transform 100ms ease;
    }
    .vas-btn:hover {
      background: rgba(255, 255, 255, 0.12);
      border-color: rgba(255, 255, 255, 0.22);
    }
    .vas-btn:active {
      transform: scale(0.97);
    }
    .vas-btn--primary {
      background: #2563eb;
      border-color: rgba(96, 165, 250, 0.45);
      color: #ffffff;
    }
    .vas-btn--primary:hover {
      background: #3b82f6;
    }
    .vas-btn--open {
      background: rgba(59, 130, 246, 0.15);
      border-color: rgba(59, 130, 246, 0.35);
      color: #93c5fd;
    }
    .vas-btn--open:hover {
      background: rgba(59, 130, 246, 0.24);
      color: #ffffff;
    }
    .vas-btn--danger {
      background: rgba(239, 68, 68, 0.12);
      border-color: rgba(239, 68, 68, 0.32);
      color: #fca5a5;
    }
    .vas-btn--danger:hover {
      background: rgba(239, 68, 68, 0.22);
      color: #ffffff;
    }
    .vas-btn--sm {
      height: 28px;
      padding: 0 12px;
      font-size: 12px;
      min-width: 64px;
    }
    .vas-btn--disabled {
      opacity: 0.48;
      pointer-events: none;
    }
    .vas-spin {
      width: 13px;
      height: 13px;
      border-radius: 50%;
      border: 2px solid rgba(255, 255, 255, 0.25);
      border-top-color: #ffffff;
      animation: vasSpin 0.65s linear infinite;
    }
    @keyframes vasSpin {
      to { transform: rotate(360deg); }
    }

    /* ── Category Tabs (Unboxed Underline Style) ── */
    .vas-tabs {
      display: flex;
      align-items: center;
      gap: 4px;
      overflow-x: auto;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      padding-bottom: 0;
    }
    .vas-tab {
      position: relative;
      height: 34px;
      padding: 0 12px;
      border: none;
      background: transparent;
      color: #8c8ca2;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: color 130ms ease;
    }
    .vas-tab:hover {
      color: #e4e4ec;
    }
    .vas-tab.is-active {
      color: #ffffff;
    }
    .vas-tab.is-active::after {
      content: '';
      position: absolute;
      left: 8px;
      right: 8px;
      bottom: 0;
      height: 2px;
      background: #3b82f6;
      border-radius: 2px 2px 0 0;
    }

    /* ── Game Cards ── */
    .vas-game-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 14px;
    }
    .vas-game-card {
      border-radius: 13px;
      background: #12121b;
      border: 1px solid rgba(255, 255, 255, 0.08);
      overflow: hidden;
      display: flex;
      flex-direction: column;
      transition: border-color 140ms ease, transform 140ms ease;
    }
    .vas-game-card:hover {
      border-color: rgba(255, 255, 255, 0.16);
      transform: translateY(-1px);
    }
    .vas-game-art {
      position: relative;
      height: 122px;
      background: linear-gradient(135deg, #1b172c, #0e0e18);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .vas-game-art img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .vas-game-body {
      padding: 12px 14px 14px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex: 1;
    }
    .vas-game-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
    }
    .vas-game-title {
      font-size: 14px;
      font-weight: 700;
      color: #f8fafc;
      line-height: 1.25;
    }
    .vas-game-meta {
      font-size: 11px;
      color: #7c7c92;
      font-variant-numeric: tabular-nums;
    }
    .vas-game-desc {
      font-size: 12px;
      color: #9191a6;
      line-height: 1.4;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      margin-bottom: 4px;
    }
    .vas-game-foot {
      margin-top: auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding-top: 8px;
      border-top: 1px solid rgba(255, 255, 255, 0.05);
    }

    /* ── Rich App Detail Page ── */
    .vas-detail-back {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border: none;
      background: transparent;
      color: #93c5fd;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      padding: 4px 0;
      align-self: flex-start;
    }
    .vas-detail-back:hover {
      color: #ffffff;
    }
    .vas-detail-hero {
      display: flex;
      align-items: center;
      gap: 22px;
      flex-wrap: wrap;
      padding-bottom: 22px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .vas-detail-icon {
      width: 84px;
      height: 84px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .vas-detail-head-info {
      flex: 1;
      min-width: 240px;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .vas-detail-name {
      margin: 0;
      font-size: 26px;
      font-weight: 800;
      letter-spacing: -0.025em;
      color: #ffffff;
    }
    .vas-detail-dev {
      font-size: 13px;
      color: #93c5fd;
      font-weight: 500;
    }
    .vas-detail-meta {
      font-size: 12px;
      color: #8f8fa3;
      font-variant-numeric: tabular-nums;
      margin-top: 2px;
    }
    .vas-detail-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: 10px;
    }
    .vas-detail-grid {
      display: grid;
      grid-template-columns: 1.35fr 1fr;
      gap: 24px;
    }
    @media (max-width: 780px) {
      .vas-detail-grid {
        grid-template-columns: 1fr;
      }
    }
    .vas-panel {
      padding: 20px;
      border-radius: 14px;
      background: #12121b;
      border: 1px solid rgba(255, 255, 255, 0.075);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .vas-panel-title {
      margin: 0;
      font-size: 15px;
      font-weight: 700;
      color: #f8fafc;
    }
    .vas-detail-desc {
      margin: 0;
      font-size: 13.5px;
      line-height: 1.6;
      color: #c8c8d8;
    }
    .vas-highlights {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .vas-highlights li {
      display: flex;
      align-items: flex-start;
      gap: 9px;
      font-size: 13px;
      line-height: 1.45;
      color: #d4d4e0;
    }
    .vas-highlights svg {
      color: #60a5fa;
      margin-top: 2px;
      flex-shrink: 0;
    }

    /* ── Reviews ── */
    .vas-rating-summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }
    .vas-rating-big {
      display: flex;
      align-items: baseline;
      gap: 10px;
    }
    .vas-rating-num {
      font-size: 36px;
      font-weight: 800;
      letter-spacing: -0.03em;
      font-variant-numeric: tabular-nums;
      color: #ffffff;
    }
    .vas-rating-sub {
      font-size: 12px;
      color: #8f8fa3;
      font-variant-numeric: tabular-nums;
    }
    .vas-stars {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      color: #fbbf24;
    }
    .vas-review-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 12px;
    }
    .vas-review-card {
      padding: 15px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.07);
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .vas-review-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 11.5px;
      color: #8f8fa3;
    }
    .vas-review-title {
      font-size: 13.5px;
      font-weight: 700;
      color: #f8fafc;
    }
    .vas-review-body {
      font-size: 12.5px;
      line-height: 1.5;
      color: #b8b8cc;
    }
    .vas-review-form {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 16px;
      border-radius: 12px;
      background: rgba(59, 130, 246, 0.06);
      border: 1px solid rgba(59, 130, 246, 0.22);
    }
    .vas-star-picker {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .vas-star-btn {
      border: none;
      background: transparent;
      color: #64647a;
      cursor: pointer;
      padding: 2px;
      display: inline-flex;
    }
    .vas-star-btn.is-lit {
      color: #fbbf24;
    }

    /* ── Custom Web App Builder ── */
    .vas-builder-grid {
      display: grid;
      grid-template-columns: 1.25fr 0.95fr;
      gap: 20px;
      align-items: start;
    }
    @media (max-width: 780px) {
      .vas-builder-grid {
        grid-template-columns: 1fr;
      }
    }
    .vas-field {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .vas-label {
      font-size: 12px;
      font-weight: 600;
      color: #c4c4d4;
    }
    .vas-input, .vas-select, .vas-textarea {
      width: 100%;
      box-sizing: border-box;
      padding: 9px 12px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.11);
      background: #0d0d15;
      color: #f4f4f7;
      font-size: 13px;
      font-family: inherit;
      outline: none;
    }
    .vas-input:focus, .vas-select:focus, .vas-textarea:focus {
      border-color: rgba(59, 130, 246, 0.55);
    }
    .vas-toggle-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.07);
    }
    .vas-toggle-title {
      font-size: 13px;
      font-weight: 600;
      color: #f4f4f7;
    }
    .vas-toggle-sub {
      font-size: 11.5px;
      color: #8a8aa0;
      margin-top: 2px;
    }
    .vas-seg {
      display: inline-flex;
      border-radius: 8px;
      background: #0b0b12;
      border: 1px solid rgba(255, 255, 255, 0.09);
      padding: 3px;
      gap: 3px;
    }
    .vas-seg-btn {
      flex: 1;
      height: 30px;
      padding: 0 12px;
      border-radius: 6px;
      border: none;
      background: transparent;
      color: #8f8fa3;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .vas-seg-btn.is-active {
      background: rgba(59, 130, 246, 0.22);
      color: #ffffff;
    }
    .vas-glyph-grid {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 6px;
    }
    .vas-glyph-btn {
      height: 36px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.09);
      background: rgba(255, 255, 255, 0.03);
      color: #c4c4d6;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .vas-glyph-btn.is-active {
      border-color: #3b82f6;
      background: rgba(59, 130, 246, 0.18);
      color: #ffffff;
    }
    .vas-swatch-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .vas-swatch {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      border: 2px solid transparent;
      cursor: pointer;
      padding: 0;
    }
    .vas-swatch.is-active {
      border-color: #ffffff;
      transform: scale(1.1);
    }
    .vas-preview-stage {
      padding: 28px 20px;
      border-radius: 12px;
      background: radial-gradient(circle at 30% 20%, rgba(59, 130, 246, 0.22), rgba(14, 14, 24, 0.96) 70%);
      border: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 9px;
    }
    .vas-preview-label {
      font-size: 12px;
      font-weight: 600;
      color: #f8fafc;
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);
    }
    .vas-error {
      font-size: 12px;
      color: #fca5a5;
      padding: 8px 10px;
      border-radius: 8px;
      background: rgba(239, 68, 68, 0.12);
      border: 1px solid rgba(239, 68, 68, 0.26);
    }

    /* ── Library Rows ── */
    .vas-lib-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .vas-lib-row {
      padding: 12px 14px;
      border-radius: 12px;
      background: #12121b;
      border: 1px solid rgba(255, 255, 255, 0.075);
      display: flex;
      align-items: center;
      gap: 13px;
      flex-wrap: wrap;
    }
    .vas-lib-icon {
      width: 40px;
      height: 40px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .vas-lib-info {
      flex: 1;
      min-width: 170px;
      cursor: pointer;
    }
    .vas-lib-name {
      font-size: 13.5px;
      font-weight: 700;
      color: #f8fafc;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .vas-running-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #34d399;
      box-shadow: 0 0 8px rgba(52, 211, 153, 0.75);
    }
    .vas-lib-meta {
      font-size: 11.5px;
      color: #828298;
      margin-top: 2px;
    }
    .vas-lib-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .vas-protected-note {
      font-size: 11.5px;
      color: #7c7c92;
      padding: 0 8px;
    }

    /* ── In-App Uninstall Modal ── */
    .vas-modal-backdrop {
      position: absolute;
      inset: 0;
      z-index: 50;
      background: rgba(4, 4, 9, 0.72);
      backdrop-filter: blur(8px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .vas-modal {
      width: min(380px, 100%);
      padding: 22px;
      border-radius: 15px;
      background: #141420;
      border: 1px solid rgba(255, 255, 255, 0.12);
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.75);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .vas-modal-title {
      margin: 0;
      font-size: 16px;
      font-weight: 700;
      color: #ffffff;
    }
    .vas-modal-desc {
      margin: 0;
      font-size: 13px;
      line-height: 1.5;
      color: #a4a4b8;
    }
    .vas-modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 6px;
    }

    .vas-empty-state {
      padding: 40px 20px;
      text-align: center;
      color: #7e7e94;
      font-size: 13.5px;
    }
  `;
  document.head.appendChild(s);
}

function _renderStarsHtml(rating, size = 12) {
  const full = Math.round(Number(rating) || 5);
  let out = '<span class="vas-stars">';
  for (let i = 1; i <= 5; i++) {
    out += getUiIconSvg(i <= full ? 'star-filled' : 'star', { size });
  }
  out += '</span>';
  return out;
}

const AppStoreApp = {
  id: 'app-store',
  name: 'App Store',
  icon: 'app-store',
  category: 'System',
  defaultSize: { width: 1060, height: 700 },
  minSize: { width: 580, height: 460 },
  singleton: true,

  mount(containerEl) {
    _injectStyles();

    let activeNav = 'today';
    let detailItem = null; // catalog item or game object
    let prevNav = 'today';
    let searchQuery = '';
    let discoverCategory = 'All';
    let gamesCategory = 'All';
    let gamesSearch = '';
    let libraryFilter = 'All';
    let gamesList = [];
    let gamesLoaded = false;
    let installingIds = new Set();
    let uninstallModalTarget = null; // { id, name }
    let reviewFormOpen = false;
    let draftRating = 5;
    let editingCustomId = null;

    // Builder draft state
    let builderState = {
      name: '',
      url: '',
      category: 'Web Apps',
      compatMode: true,
      iconMode: 'favicon',
      glyph: 'globe',
      accent: '#3b82f6',
      error: ''
    };

    const storeQuip = getLoadingQuip('store');

    containerEl.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'vas-root';
    containerEl.appendChild(root);

    // Sidebar
    const sidebar = document.createElement('aside');
    sidebar.className = 'vas-sidebar';

    const brand = document.createElement('div');
    brand.className = 'vas-brand';
    const brandIcon = document.createElement('span');
    renderIconInto(brandIcon, 'app-store', { size: 28 });
    const brandText = document.createElement('div');
    brandText.innerHTML = `<span class="vas-brand-title">Vault Store</span><span class="vas-brand-sub">Editorial Apps &amp; Web</span>`;
    brand.append(brandIcon, brandText);

    const searchWrap = document.createElement('div');
    searchWrap.className = 'vas-search-wrap';
    const searchIco = document.createElement('span');
    searchIco.className = 'vas-search-ico';
    searchIco.innerHTML = getUiIconSvg('search', { size: 14 });
    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'vas-search';
    searchInput.placeholder = 'Search apps & games...';
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value.trim();
      if (searchQuery) {
        detailItem = null;
        ensureGamesLoaded();
      }
      renderMain();
    });
    searchWrap.append(searchIco, searchInput);

    const navEl = document.createElement('nav');
    navEl.className = 'vas-nav';

    const footerEl = document.createElement('div');
    footerEl.className = 'vas-sidebar-footer';

    sidebar.append(brand, searchWrap, navEl, footerEl);

    // Main stage
    const mainEl = document.createElement('main');
    mainEl.className = 'vas-main';

    // Modal layer
    const modalHost = document.createElement('div');
    root.append(sidebar, mainEl, modalHost);

    const ensureGamesLoaded = () => {
      if (gamesLoaded) return;
      appPackageManager.fetchGamesCatalog().then((list) => {
        gamesList = list;
        gamesLoaded = true;
        if (activeNav === 'games' || searchQuery || activeNav === 'today') {
          renderMain();
        }
      });
    };

    const getRunningAppIds = () => {
      try {
        const wins = windowManager.getAllWindows?.() || windowManager.getWindows?.() || [];
        return new Set(wins.map((w) => w.appId));
      } catch {
        return new Set();
      }
    };

    const handleInstallClick = (item, e) => {
      if (e) e.stopPropagation();
      if (installingIds.has(item.id)) return;
      soundEngine.playClick();

      if (appPackageManager.isInstalled(item.id)) {
        appRegistry.launch(item.id);
        return;
      }

      installingIds.add(item.id);
      renderMain();

      setTimeout(() => {
        if (item.section === 'game') {
          appPackageManager.installGame(item._rawGame || {
            id: item.id,
            title: item.name,
            url: item.url,
            icon: item.iconUrl,
            category: item.category,
            description: item.description,
            rating: item.rating
          });
        } else {
          appPackageManager.installApp(item.id);
        }
        installingIds.delete(item.id);
        notificationManager.notify({
          title: `${item.name} Installed`,
          message: 'Added to your Desktop and App Launcher.',
          type: 'success',
          duration: 2800
        });
        renderSidebar();
        renderMain();
      }, 420);
    };

    const openDetail = (item) => {
      soundEngine.playClick();
      if (!detailItem) prevNav = activeNav;
      detailItem = item;
      reviewFormOpen = false;
      draftRating = 5;
      mainEl.scrollTop = 0;
      renderMain();
    };

    const openUninstallModal = (id, name) => {
      if (appPackageManager.isProtected(id)) return;
      soundEngine.playClick();
      uninstallModalTarget = { id, name };
      renderModal();
    };

    const renderModal = () => {
      modalHost.innerHTML = '';
      if (!uninstallModalTarget) return;

      const backdrop = document.createElement('div');
      backdrop.className = 'vas-modal-backdrop';
      backdrop.addEventListener('pointerdown', (e) => {
        if (e.target === backdrop) {
          uninstallModalTarget = null;
          renderModal();
        }
      });

      const modal = document.createElement('div');
      modal.className = 'vas-modal';

      const title = document.createElement('h3');
      title.className = 'vas-modal-title';
      title.textContent = `Uninstall ${uninstallModalTarget.name}?`;

      const desc = document.createElement('p');
      desc.className = 'vas-modal-desc';
      desc.textContent = 'This will close any open windows and remove the app from your Desktop, Dock, and Launcher. You can reinstall it anytime from the Vault App Store.';

      const actions = document.createElement('div');
      actions.className = 'vas-modal-actions';

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'vas-btn';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.addEventListener('click', () => {
        uninstallModalTarget = null;
        renderModal();
      });

      const confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.className = 'vas-btn vas-btn--danger';
      confirmBtn.textContent = 'Uninstall';
      confirmBtn.addEventListener('click', () => {
        const target = uninstallModalTarget;
        uninstallModalTarget = null;
        renderModal();
        if (appPackageManager.uninstallApp(target.id)) {
          notificationManager.notify({
            title: `${target.name} Uninstalled`,
            message: 'Removed from Desktop, Dock, and Launcher.',
            type: 'info',
            duration: 2600
          });
          if (detailItem && detailItem.id === target.id && detailItem.section === 'custom-web') {
            detailItem = null;
          }
          renderSidebar();
          renderMain();
        }
      });

      actions.append(cancelBtn, confirmBtn);
      modal.append(title, desc, actions);
      backdrop.appendChild(modal);
      modalHost.appendChild(backdrop);
    };

    const renderSidebar = () => {
      navEl.innerHTML = '';
      const installedCount = appPackageManager.getAllInstalledIds().length;

      for (const nav of NAV_ITEMS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'vas-nav-btn' + (!searchQuery && !detailItem && activeNav === nav.id ? ' is-active' : '');
        btn.innerHTML = `${getUiIconSvg(nav.icon, { size: 15 })}<span>${nav.label}</span>${nav.id === 'library' ? `<span class="vas-nav-count">${installedCount}</span>` : ''}`;
        btn.addEventListener('click', () => {
          soundEngine.playClick();
          activeNav = nav.id;
          detailItem = null;
          searchQuery = '';
          searchInput.value = '';
          if (nav.id !== 'create') editingCustomId = null;
          if (nav.id === 'games') ensureGamesLoaded();
          mainEl.scrollTop = 0;
          renderSidebar();
          renderMain();
        });
        navEl.appendChild(btn);
      }

      const signedIn = Boolean(window.AuthCore?.currentUser);
      footerEl.innerHTML = `
        <a class="vas-discord-card" href="https://discord.gg/Gd3UAGHhn" target="_blank" rel="noopener noreferrer">
          <span class="vas-discord-card-ico">${getUiIconSvg('discord', { size: 15 })}</span>
          <span class="vas-discord-card-text">
            <span class="vas-discord-card-title">Join our Discord</span>
            <span class="vas-discord-card-sub">Request apps &amp; updates</span>
          </span>
        </a>
        <div class="vas-sync-note">
          <span class="vas-sync-dot ${signedIn ? '' : 'vas-sync-dot--local'}"></span>
          <span>${signedIn ? 'Cloud sync active' : 'Saved locally'}</span>
        </div>
        <div class="vas-quip">${storeQuip}</div>
      `;
    };

    const createActionButton = (item, { small = true } = {}) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const installed = appPackageManager.isInstalled(item.id);
      const installing = installingIds.has(item.id);

      if (installing) {
        btn.className = `vas-btn vas-btn--primary ${small ? 'vas-btn--sm' : ''}`;
        btn.innerHTML = `<span class="vas-spin"></span>`;
      } else if (installed) {
        btn.className = `vas-btn vas-btn--open ${small ? 'vas-btn--sm' : ''}`;
        btn.textContent = 'Open';
      } else {
        btn.className = `vas-btn vas-btn--primary ${small ? 'vas-btn--sm' : ''}`;
        btn.textContent = 'Get';
      }

      btn.addEventListener('click', (e) => handleInstallClick(item, e));
      return btn;
    };

    const createAppCard = (item) => {
      const card = document.createElement('article');
      card.className = 'vas-app-card';
      card.addEventListener('click', () => openDetail(item));

      const iconWrap = document.createElement('div');
      iconWrap.className = 'vas-app-card-icon';
      renderIconInto(iconWrap, item.id, { size: 50 });

      const info = document.createElement('div');
      info.className = 'vas-app-card-info';

      const name = document.createElement('div');
      name.className = 'vas-app-card-name';
      name.textContent = item.name;

      const tagline = document.createElement('div');
      tagline.className = 'vas-app-card-tagline';
      tagline.textContent = item.tagline || item.description || '';

      const meta = document.createElement('div');
      meta.className = 'vas-app-card-meta';
      meta.textContent = `${item.category} · ${Number(item.rating || 4.8).toFixed(1)} ★`;

      info.append(name, tagline, meta);
      card.append(iconWrap, info, createActionButton(item, { small: true }));
      return card;
    };

    const createGameCard = (rawGame) => {
      const item = {
        ...appPackageManager._gameToCatalogItem(rawGame),
        _rawGame: rawGame
      };

      const card = document.createElement('article');
      card.className = 'vas-game-card';

      const art = document.createElement('div');
      art.className = 'vas-game-art';
      art.style.cursor = 'pointer';
      art.addEventListener('click', () => openDetail(item));

      if (rawGame.icon) {
        const img = document.createElement('img');
        img.src = rawGame.icon;
        img.alt = rawGame.title;
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        img.addEventListener('error', () => {
          art.innerHTML = getUiIconSvg('gamepad', { size: 36, color: '#64748b' });
        });
        art.appendChild(img);
      } else {
        art.innerHTML = getUiIconSvg('gamepad', { size: 36, color: '#64748b' });
      }

      const body = document.createElement('div');
      body.className = 'vas-game-body';

      const top = document.createElement('div');
      top.className = 'vas-game-top';
      top.style.cursor = 'pointer';
      top.addEventListener('click', () => openDetail(item));

      const title = document.createElement('div');
      title.className = 'vas-game-title';
      title.textContent = rawGame.title;
      top.appendChild(title);

      const desc = document.createElement('div');
      desc.className = 'vas-game-desc';
      desc.textContent = rawGame.description || 'Interactive web app from Activity Hub.';

      const foot = document.createElement('div');
      foot.className = 'vas-game-foot';

      const meta = document.createElement('span');
      meta.className = 'vas-game-meta';
      meta.textContent = `${rawGame.category} · ${Number(rawGame.rating || 4.6).toFixed(1)} ★`;

      foot.append(meta, createActionButton(item, { small: true }));
      body.append(top, desc, foot);
      card.append(art, body);
      return card;
    };

    // ── VIEW 1: TODAY ────────────────────────────────────────────────────
    const renderTodayView = (wrap) => {
      // Dominant Editorial Hero
      const hero = document.createElement('section');
      hero.className = 'vas-hero';
      hero.innerHTML = `
        <img class="vas-hero-img" src="${HERO_IMG}" alt="Vault Originals Showcase" />
        <div class="vas-hero-scrim"></div>
        <div class="vas-hero-body">
          <div class="vas-hero-kicker">Vault Originals · 4 New Native Apps</div>
          <h1 class="vas-hero-title">Built for focus, art, and late-night chaos.</h1>
          <p class="vas-hero-desc">Install Focus Pomodoro, Pixel Canvas, Synth &amp; Soundboard, and Quick Tasks right onto your VaultOS desktop.</p>
          <div class="vas-hero-actions">
            <button type="button" class="vas-btn vas-btn--primary" data-hero-explore>Explore Originals</button>
            <button type="button" class="vas-btn" data-hero-install-all>Install All 4</button>
          </div>
        </div>
      `;
      hero.querySelector('[data-hero-explore]')?.addEventListener('click', () => {
        soundEngine.playClick();
        activeNav = 'mini-apps';
        renderSidebar();
        renderMain();
      });
      hero.querySelector('[data-hero-install-all]')?.addEventListener('click', () => {
        soundEngine.playClick();
        let added = 0;
        for (const app of appPackageManager.getMiniAppCatalog()) {
          if (!appPackageManager.isInstalled(app.id)) {
            appPackageManager.installApp(app.id);
            added++;
          }
        }
        notificationManager.notify({
          title: added > 0 ? `Installed ${added} Vault Originals` : 'All Originals Installed',
          message: 'Ready on your Desktop and App Launcher.',
          type: 'success',
          duration: 2800
        });
        renderSidebar();
        renderMain();
      });
      wrap.appendChild(hero);

      // 3 Editorial Story Cards
      const edGrid = document.createElement('section');
      edGrid.className = 'vas-editorial-grid';

      const stories = [
        {
          img: CARD_FOCUS_IMG,
          kicker: 'Deep Work',
          title: 'Focus Pomodoro Studio',
          sub: 'Built-in brown noise, soft rain & streak timer.',
          onClick: () => openDetail(appPackageManager.getCatalogItem('focus-pomodoro'))
        },
        {
          img: CARD_WEBAPPS_IMG,
          kicker: 'Custom Builder',
          title: 'Turn Any Site Into an App',
          sub: 'Standalone web windows with custom icons.',
          onClick: () => {
            activeNav = 'create';
            renderSidebar();
            renderMain();
          }
        },
        {
          img: CARD_ARCADE_IMG,
          kicker: 'Staff Picks',
          title: 'Pin Activity Items to Desktop',
          sub: 'Add 38+ standalone catalog items right to your desktop.',
          onClick: () => {
            activeNav = 'games';
            ensureGamesLoaded();
            renderSidebar();
            renderMain();
          }
        }
      ];

      for (const st of stories) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'vas-ed-card';
        btn.innerHTML = `
          <img class="vas-ed-card-img" src="${st.img}" alt="${st.title}" />
          <div class="vas-ed-card-scrim"></div>
          <div class="vas-ed-card-body">
            <span class="vas-ed-card-kicker">${st.kicker}</span>
            <span class="vas-ed-card-title">${st.title}</span>
            <span class="vas-ed-card-sub">${st.sub}</span>
          </div>
        `;
        btn.addEventListener('click', () => {
          soundEngine.playClick();
          st.onClick();
        });
        edGrid.appendChild(btn);
      }
      wrap.appendChild(edGrid);

      // Vault Originals Shelf
      const miniSec = document.createElement('section');
      const miniHead = document.createElement('div');
      miniHead.className = 'vas-section-head';
      miniHead.innerHTML = `<h2 class="vas-section-title">Vault Originals</h2>`;
      const seeMini = document.createElement('button');
      seeMini.type = 'button';
      seeMini.className = 'vas-section-link';
      seeMini.textContent = 'See All';
      seeMini.addEventListener('click', () => {
        activeNav = 'mini-apps';
        renderSidebar();
        renderMain();
      });
      miniHead.appendChild(seeMini);
      const miniGrid = document.createElement('div');
      miniGrid.className = 'vas-app-grid';
      for (const item of appPackageManager.getMiniAppCatalog()) {
        miniGrid.appendChild(createAppCard(item));
      }
      miniSec.append(miniHead, miniGrid);
      wrap.appendChild(miniSec);

      // Essential Web Apps Shelf
      const webSec = document.createElement('section');
      const webHead = document.createElement('div');
      webHead.className = 'vas-section-head';
      webHead.innerHTML = `<h2 class="vas-section-title">Essential Web Apps</h2>`;
      const seeWeb = document.createElement('button');
      seeWeb.type = 'button';
      seeWeb.className = 'vas-section-link';
      seeWeb.textContent = 'Browse All 10';
      seeWeb.addEventListener('click', () => {
        activeNav = 'web-apps';
        renderSidebar();
        renderMain();
      });
      webHead.appendChild(seeWeb);
      const webGrid = document.createElement('div');
      webGrid.className = 'vas-app-grid';
      for (const item of appPackageManager.getCuratedWebAppDefs().slice(0, 6)) {
        webGrid.appendChild(createAppCard(appPackageManager.getCatalogItem(item.id)));
      }
      webSec.append(webHead, webGrid);
      wrap.appendChild(webSec);
    };

    // ── VIEW 2: DISCOVER / MINI-APPS / WEB APPS ──────────────────────────
    const renderCatalogView = (wrap, mode) => {
      let title = 'Discover';
      let kicker = 'Full VaultOS Catalog';
      let subtitle = 'Native mini-apps, curated standalone web apps, and reinstallable core apps.';
      let items = appPackageManager.getAllStoreItems();

      if (mode === 'mini-apps') {
        kicker = 'Vault Originals';
        title = 'Native Mini-Apps';
        subtitle = 'Zero-bloat tools engineered specifically for the VaultOS desktop.';
        items = appPackageManager.getMiniAppCatalog();
      } else if (mode === 'web-apps') {
        kicker = 'Standalone Web Windows';
        title = 'Curated Web Apps';
        subtitle = 'Run your favorite web platforms as dedicated desktop apps with built-in Compatibility View.';
        items = appPackageManager.getCuratedWebAppDefs().map((d) => appPackageManager.getCatalogItem(d.id));
      }

      const head = document.createElement('div');
      head.className = 'vas-page-head';
      head.innerHTML = `
        <div>
          <div class="vas-page-kicker">${kicker}</div>
          <h1 class="vas-page-title">${title}</h1>
          <p class="vas-page-sub">${subtitle}</p>
        </div>
      `;
      if (mode === 'web-apps') {
        const buildBtn = document.createElement('button');
        buildBtn.type = 'button';
        buildBtn.className = 'vas-btn vas-btn--primary';
        buildBtn.innerHTML = `${getUiIconSvg('plus', { size: 14 })}<span>Create Custom Web App</span>`;
        buildBtn.addEventListener('click', () => {
          soundEngine.playClick();
          activeNav = 'create';
          renderSidebar();
          renderMain();
        });
        head.appendChild(buildBtn);
      }
      wrap.appendChild(head);

      // Category Tabs for Discover & Web Apps
      if (mode !== 'mini-apps') {
        const categories = ['All', ...new Set(items.map((i) => i.category))];
        if (!categories.includes(discoverCategory)) discoverCategory = 'All';

        const tabs = document.createElement('div');
        tabs.className = 'vas-tabs';
        for (const cat of categories) {
          const t = document.createElement('button');
          t.type = 'button';
          t.className = 'vas-tab' + (discoverCategory === cat ? ' is-active' : '');
          t.textContent = cat;
          t.addEventListener('click', () => {
            soundEngine.playClick();
            discoverCategory = cat;
            renderMain();
          });
          tabs.appendChild(t);
        }
        wrap.appendChild(tabs);

        if (discoverCategory !== 'All') {
          items = items.filter((i) => i.category === discoverCategory);
        }
      }

      const grid = document.createElement('div');
      grid.className = 'vas-app-grid';
      for (const item of items) {
        grid.appendChild(createAppCard(item));
      }
      wrap.appendChild(grid);
    };

    // ── VIEW 3: GAMES ────────────────────────────────────────────────────
    const renderGamesView = (wrap) => {
      ensureGamesLoaded();

      const head = document.createElement('div');
      head.className = 'vas-page-head';
      head.innerHTML = `
        <div>
          <div class="vas-page-kicker">Activity Hub · Desktop Installer</div>
          <h1 class="vas-page-title">Activity Hub</h1>
          <p class="vas-page-sub">Pin any catalog item directly onto your Desktop, Dock, and App Launcher.</p>
        </div>
      `;

      const localFilter = document.createElement('input');
      localFilter.type = 'search';
      localFilter.className = 'vas-input';
      localFilter.style.width = '220px';
      localFilter.placeholder = 'Filter catalog...';
      localFilter.value = gamesSearch;
      localFilter.addEventListener('input', () => {
        gamesSearch = localFilter.value.trim().toLowerCase();
        renderGamesCatalogGrid();
      });
      head.appendChild(localFilter);
      wrap.appendChild(head);

      if (!gamesLoaded) {
        const loading = document.createElement('div');
        loading.className = 'vas-empty-state';
        loading.textContent = 'Loading Activity Hub catalog...';
        wrap.appendChild(loading);
        return;
      }

      // Staff Picks spotlight (when not filtering)
      if (!gamesSearch && gamesCategory === 'All') {
        const staffPicks = appPackageManager.getStaffPickGames(gamesList);
        if (staffPicks.length) {
          const spSec = document.createElement('section');
          const spHead = document.createElement('div');
          spHead.className = 'vas-section-head';
          spHead.innerHTML = `<h2 class="vas-section-title">Staff Picks</h2>`;
          const spGrid = document.createElement('div');
          spGrid.className = 'vas-game-grid';
          for (const g of staffPicks) {
            spGrid.appendChild(createGameCard(g));
          }
          spSec.append(spHead, spGrid);
          wrap.appendChild(spSec);
        }
      }

      // Genre Filter Tabs
      const genres = ['All', ...new Set(gamesList.map((g) => g.category).filter(Boolean))];
      if (!genres.includes(gamesCategory)) gamesCategory = 'All';

      const catSec = document.createElement('section');
      const catHead = document.createElement('div');
      catHead.className = 'vas-section-head';
      catHead.innerHTML = `<h2 class="vas-section-title">All Activity Catalog (${gamesList.length})</h2>`;

      const tabs = document.createElement('div');
      tabs.className = 'vas-tabs';
      tabs.style.marginBottom = '16px';
      for (const genre of genres) {
        const t = document.createElement('button');
        t.type = 'button';
        t.className = 'vas-tab' + (gamesCategory === genre ? ' is-active' : '');
        t.textContent = genre;
        t.addEventListener('click', () => {
          soundEngine.playClick();
          gamesCategory = genre;
          renderMain();
        });
        tabs.appendChild(t);
      }

      const catalogGrid = document.createElement('div');
      catalogGrid.className = 'vas-game-grid';

      const renderGamesCatalogGrid = () => {
        catalogGrid.innerHTML = '';
        const filtered = gamesList.filter((g) => {
          if (gamesCategory !== 'All' && g.category !== gamesCategory) return false;
          if (gamesSearch) {
            const hay = `${g.title} ${g.category} ${g.description}`.toLowerCase();
            if (!hay.includes(gamesSearch)) return false;
          }
          return true;
        });
        if (!filtered.length) {
          const empty = document.createElement('div');
          empty.className = 'vas-empty-state';
          empty.style.gridColumn = '1 / -1';
          empty.textContent = 'No items matched that filter.';
          catalogGrid.appendChild(empty);
          return;
        }
        for (const g of filtered) {
          catalogGrid.appendChild(createGameCard(g));
        }
      };

      renderGamesCatalogGrid();
      catSec.append(catHead, tabs, catalogGrid);
      wrap.appendChild(catSec);
    };

    // ── VIEW 4: CREATE CUSTOM WEB APP ────────────────────────────────────
    const renderCreateView = (wrap) => {
      const isEdit = Boolean(editingCustomId);
      const head = document.createElement('div');
      head.className = 'vas-page-head';
      head.innerHTML = `
        <div>
          <div class="vas-page-kicker">Custom Web App Builder</div>
          <h1 class="vas-page-title">${isEdit ? 'Edit Custom App' : 'Create a Web App'}</h1>
          <p class="vas-page-sub">Turn any URL into a standalone VaultOS desktop app with its own icon, dock entry, and dedicated window.</p>
        </div>
      `;
      if (isEdit) {
        const cancelEdit = document.createElement('button');
        cancelEdit.type = 'button';
        cancelEdit.className = 'vas-btn';
        cancelEdit.textContent = 'Cancel Edit';
        cancelEdit.addEventListener('click', () => {
          editingCustomId = null;
          builderState = { name: '', url: '', category: 'Web Apps', compatMode: true, iconMode: 'favicon', glyph: 'globe', accent: '#3b82f6', error: '' };
          renderMain();
        });
        head.appendChild(cancelEdit);
      }
      wrap.appendChild(head);

      const grid = document.createElement('div');
      grid.className = 'vas-builder-grid';

      // Left: Form
      const form = document.createElement('form');
      form.className = 'vas-panel';

      const nameField = document.createElement('div');
      nameField.className = 'vas-field';
      nameField.innerHTML = `<label class="vas-label">App Name</label>`;
      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'vas-input';
      nameInput.placeholder = 'e.g., Reddit, Khan Academy, Chess.com';
      nameInput.maxLength = 48;
      nameInput.value = builderState.name;
      nameField.appendChild(nameInput);

      const urlField = document.createElement('div');
      urlField.className = 'vas-field';
      urlField.innerHTML = `<label class="vas-label">Website URL</label>`;
      const urlInput = document.createElement('input');
      urlInput.type = 'text';
      urlInput.className = 'vas-input';
      urlInput.placeholder = 'https://www.chess.com';
      urlInput.value = builderState.url;
      urlField.appendChild(urlInput);

      const catField = document.createElement('div');
      catField.className = 'vas-field';
      catField.innerHTML = `<label class="vas-label">Category</label>`;
      const catSelect = document.createElement('select');
      catSelect.className = 'vas-select';
      for (const c of BUILDER_CATEGORIES) {
        const opt = document.createElement('option');
        opt.value = c;
        opt.textContent = c;
        if (c === builderState.category) opt.selected = true;
        catSelect.appendChild(opt);
      }
      catSelect.addEventListener('change', () => {
        builderState.category = catSelect.value;
        updatePreview();
      });
      catField.appendChild(catSelect);

      // Compatibility View Toggle
      const compatRow = document.createElement('div');
      compatRow.className = 'vas-toggle-row';
      compatRow.innerHTML = `
        <div>
          <div class="vas-toggle-title">Use Compatibility View</div>
          <div class="vas-toggle-sub">Recommended for full web apps that do not allow standard inline embedding.</div>
        </div>
      `;
      const compatCheck = document.createElement('input');
      compatCheck.type = 'checkbox';
      compatCheck.checked = builderState.compatMode;
      compatCheck.style.cssText = 'width:18px;height:18px;accent-color:#3b82f6;cursor:pointer;';
      compatCheck.addEventListener('change', () => {
        builderState.compatMode = compatCheck.checked;
        updatePreview();
      });
      compatRow.appendChild(compatCheck);

      // Icon Mode
      const iconModeField = document.createElement('div');
      iconModeField.className = 'vas-field';
      iconModeField.innerHTML = `<label class="vas-label">App Icon Style</label>`;
      const seg = document.createElement('div');
      seg.className = 'vas-seg';
      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = 'vas-seg-btn' + (builderState.iconMode === 'favicon' ? ' is-active' : '');
      favBtn.textContent = 'Auto Website Favicon';
      const glyphModeBtn = document.createElement('button');
      glyphModeBtn.type = 'button';
      glyphModeBtn.className = 'vas-seg-btn' + (builderState.iconMode === 'glyph' ? ' is-active' : '');
      glyphModeBtn.textContent = 'Custom Icon & Color';
      seg.append(favBtn, glyphModeBtn);
      iconModeField.appendChild(seg);

      // Custom Glyph + Swatches container
      const customIconBox = document.createElement('div');
      customIconBox.style.display = builderState.iconMode === 'glyph' ? 'flex' : 'none';
      customIconBox.style.flexDirection = 'column';
      customIconBox.style.gap = '12px';

      const glyphGrid = document.createElement('div');
      glyphGrid.className = 'vas-glyph-grid';
      for (const g of BUILDER_GLYPHS) {
        const gb = document.createElement('button');
        gb.type = 'button';
        gb.className = 'vas-glyph-btn' + (builderState.glyph === g ? ' is-active' : '');
        gb.innerHTML = getUiIconSvg(g, { size: 17 });
        gb.addEventListener('click', () => {
          builderState.glyph = g;
          glyphGrid.querySelectorAll('.vas-glyph-btn').forEach((el) => el.classList.remove('is-active'));
          gb.classList.add('is-active');
          updatePreview();
        });
        glyphGrid.appendChild(gb);
      }

      const swatchRow = document.createElement('div');
      swatchRow.className = 'vas-swatch-row';
      for (const hex of BUILDER_ACCENTS) {
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.className = 'vas-swatch' + (builderState.accent === hex ? ' is-active' : '');
        sw.style.background = hex;
        sw.addEventListener('click', () => {
          builderState.accent = hex;
          swatchRow.querySelectorAll('.vas-swatch').forEach((el) => el.classList.remove('is-active'));
          sw.classList.add('is-active');
          updatePreview();
        });
        swatchRow.appendChild(sw);
      }

      customIconBox.append(glyphGrid, swatchRow);

      favBtn.addEventListener('click', () => {
        builderState.iconMode = 'favicon';
        favBtn.classList.add('is-active');
        glyphModeBtn.classList.remove('is-active');
        customIconBox.style.display = 'none';
        updatePreview();
      });
      glyphModeBtn.addEventListener('click', () => {
        builderState.iconMode = 'glyph';
        glyphModeBtn.classList.add('is-active');
        favBtn.classList.remove('is-active');
        customIconBox.style.display = 'flex';
        updatePreview();
      });

      const errorBox = document.createElement('div');
      errorBox.className = 'vas-error';
      errorBox.style.display = builderState.error ? 'block' : 'none';
      errorBox.textContent = builderState.error;

      const submitBtn = document.createElement('button');
      submitBtn.type = 'submit';
      submitBtn.className = 'vas-btn vas-btn--primary';
      submitBtn.style.height = '38px';
      submitBtn.textContent = isEdit ? 'Save App Changes' : 'Create & Install to Desktop';

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        soundEngine.playClick();
        const res = isEdit
          ? appPackageManager.updateCustomWebApp(editingCustomId, builderState)
          : appPackageManager.createCustomWebApp(builderState);

        if (res.error) {
          builderState.error = res.error;
          errorBox.style.display = 'block';
          errorBox.textContent = res.error;
          return;
        }

        notificationManager.notify({
          title: isEdit ? `${res.app.name} Updated` : `${res.app.name} Installed`,
          message: isEdit ? 'Your custom web app settings have been saved.' : 'Added to your Desktop and App Launcher.',
          type: 'success',
          duration: 3000
        });
        editingCustomId = null;
        builderState = { name: '', url: '', category: 'Web Apps', compatMode: true, iconMode: 'favicon', glyph: 'globe', accent: '#3b82f6', error: '' };
        renderSidebar();
        renderMain();
      });

      form.append(nameField, urlField, catField, compatRow, iconModeField, customIconBox, errorBox, submitBtn);

      // Right: Live Preview Panel
      const previewPanel = document.createElement('div');
      previewPanel.className = 'vas-panel';
      previewPanel.innerHTML = `<h3 class="vas-panel-title">Live Desktop Preview</h3>`;

      const previewStage = document.createElement('div');
      previewStage.className = 'vas-preview-stage';
      const previewTileHost = document.createElement('div');
      const previewLabel = document.createElement('div');
      previewLabel.className = 'vas-preview-label';
      previewStage.append(previewTileHost, previewLabel);

      const previewMeta = document.createElement('div');
      previewMeta.style.cssText = 'font-size:12px;color:#8c8ca2;line-height:1.5;';

      previewPanel.append(previewStage, previewMeta);

      const updatePreview = () => {
        const displayName = builderState.name.trim() || 'My Web App';
        previewLabel.textContent = displayName;
        previewTileHost.innerHTML = '';

        let host = '';
        try {
          const raw = builderState.url.trim();
          const full = raw && !/^https?:\/\//i.test(raw) ? 'https://' + raw : raw;
          if (full) host = new URL(full).hostname;
        } catch { host = ''; }

        const tile = document.createElement('div');
        tile.style.cssText = `width:58px;height:58px;border-radius:14px;display:flex;align-items:center;justify-content:center;background:linear-gradient(145deg,#1d1930,#0a0814);border:1px solid rgba(255,255,255,0.16);box-shadow:0 10px 24px rgba(0,0,0,0.45),inset 0 1px 0 rgba(255,255,255,0.16);overflow:hidden;position:relative;`;

        const renderGlyphFallback = () => {
          tile.innerHTML = '';
          tile.style.background = `radial-gradient(circle at 25% 20%, ${builderState.accent}55, #11111c 78%)`;
          tile.style.borderColor = `${builderState.accent}88`;
          tile.innerHTML = getUiIconSvg(builderState.glyph || 'globe', { size: 28, color: '#f8fafc' });
        };

        if (builderState.iconMode === 'favicon' && host) {
          const img = document.createElement('img');
          img.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
          img.alt = displayName;
          img.referrerPolicy = 'no-referrer';
          img.style.cssText = 'width:34px;height:34px;object-fit:contain;border-radius:6px;';
          img.addEventListener('error', renderGlyphFallback);
          tile.appendChild(img);
        } else {
          renderGlyphFallback();
        }
        previewTileHost.appendChild(tile);

        previewMeta.textContent = `${builderState.category} · ${builderState.compatMode ? 'Compatibility View Window' : 'Direct Embed Window'}${host ? ' · ' + host.replace(/^www\./, '') : ''}`;
      };

      nameInput.addEventListener('input', () => {
        builderState.name = nameInput.value;
        builderState.error = '';
        errorBox.style.display = 'none';
        updatePreview();
      });
      urlInput.addEventListener('input', () => {
        builderState.url = urlInput.value;
        builderState.error = '';
        errorBox.style.display = 'none';
        updatePreview();
      });

      updatePreview();
      grid.append(form, previewPanel);
      wrap.appendChild(grid);

      // Existing Custom Apps list below
      const customs = appPackageManager.getCustomWebApps();
      if (customs.length) {
        const listSec = document.createElement('section');
        listSec.innerHTML = `<div class="vas-section-head"><h2 class="vas-section-title">Your Custom Web Apps (${customs.length})</h2></div>`;
        const list = document.createElement('div');
        list.className = 'vas-lib-list';

        for (const c of customs) {
          const row = document.createElement('div');
          row.className = 'vas-lib-row';
          const ico = document.createElement('div');
          ico.className = 'vas-lib-icon';
          renderIconInto(ico, c.id, { size: 38 });
          const info = document.createElement('div');
          info.className = 'vas-lib-info';
          info.innerHTML = `<div class="vas-lib-name">${c.name}</div><div class="vas-lib-meta">${c.url} · ${c.compatMode !== false ? 'Compat' : 'Direct'}</div>`;

          const acts = document.createElement('div');
          acts.className = 'vas-lib-actions';

          const openBtn = document.createElement('button');
          openBtn.type = 'button';
          openBtn.className = 'vas-btn vas-btn--open vas-btn--sm';
          openBtn.textContent = 'Open';
          openBtn.addEventListener('click', () => appRegistry.launch(c.id));

          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'vas-btn vas-btn--sm';
          editBtn.textContent = 'Edit';
          editBtn.addEventListener('click', () => {
            editingCustomId = c.id;
            builderState = {
              name: c.name,
              url: c.url,
              category: c.category || 'Web Apps',
              compatMode: c.compatMode !== false,
              iconMode: c.iconMode || 'favicon',
              glyph: c.glyph || 'globe',
              accent: c.accent || '#3b82f6',
              error: ''
            };
            mainEl.scrollTop = 0;
            renderMain();
          });

          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'vas-btn vas-btn--danger vas-btn--sm';
          delBtn.textContent = 'Uninstall';
          delBtn.addEventListener('click', () => openUninstallModal(c.id, c.name));

          acts.append(openBtn, editBtn, delBtn);
          row.append(ico, info, acts);
          list.appendChild(row);
        }

        listSec.appendChild(list);
        wrap.appendChild(listSec);
      }
    };

    // ── VIEW 5: LIBRARY ──────────────────────────────────────────────────
    const renderLibraryView = (wrap) => {
      const installedIds = appPackageManager.getAllInstalledIds();
      const runningIds = getRunningAppIds();
      const items = installedIds
        .map((id) => appPackageManager.getCatalogItem(id))
        .filter(Boolean);

      const head = document.createElement('div');
      head.className = 'vas-page-head';
      head.innerHTML = `
        <div>
          <div class="vas-page-kicker">Installed Packages</div>
          <h1 class="vas-page-title">Library</h1>
          <p class="vas-page-sub" style="font-variant-numeric:tabular-nums;">${items.length} installed · ${runningIds.size} running · Only App Store and Settings are protected.</p>
        </div>
      `;
      wrap.appendChild(head);

      const filters = ['All', 'Running', 'Originals', 'Web Apps', 'Custom', 'Activity Hub', 'System'];
      const tabs = document.createElement('div');
      tabs.className = 'vas-tabs';
      for (const f of filters) {
        const t = document.createElement('button');
        t.type = 'button';
        t.className = 'vas-tab' + (libraryFilter === f ? ' is-active' : '');
        t.textContent = f;
        t.addEventListener('click', () => {
          soundEngine.playClick();
          libraryFilter = f;
          renderMain();
        });
        tabs.appendChild(t);
      }
      wrap.appendChild(tabs);

      const filtered = items.filter((it) => {
        if (libraryFilter === 'All') return true;
        if (libraryFilter === 'Running') return runningIds.has(it.id);
        if (libraryFilter === 'Originals') return it.section === 'mini-app';
        if (libraryFilter === 'Web Apps') return it.section === 'web-app';
        if (libraryFilter === 'Custom') return it.section === 'custom-web';
        if (libraryFilter === 'Activity Hub') return it.section === 'game';
        if (libraryFilter === 'System') return it.section === 'builtin';
        return true;
      });

      if (!filtered.length) {
        const empty = document.createElement('div');
        empty.className = 'vas-empty-state';
        empty.textContent = 'No installed apps in this category yet.';
        wrap.appendChild(empty);
        return;
      }

      const list = document.createElement('div');
      list.className = 'vas-lib-list';

      for (const item of filtered) {
        const row = document.createElement('div');
        row.className = 'vas-lib-row';

        const ico = document.createElement('div');
        ico.className = 'vas-lib-icon';
        renderIconInto(ico, item.id, { size: 38 });
        ico.addEventListener('click', () => openDetail(item));

        const info = document.createElement('div');
        info.className = 'vas-lib-info';
        info.addEventListener('click', () => openDetail(item));
        const isRunning = runningIds.has(item.id);
        const typeLabel =
          item.section === 'mini-app' ? 'Vault Original' :
          item.section === 'web-app' ? 'Web App' :
          item.section === 'custom-web' ? 'Custom Web App' :
          item.section === 'game' ? 'Installed Game' : 'Built-In';
        info.innerHTML = `
          <div class="vas-lib-name">
            <span>${item.name}</span>
            ${isRunning ? '<span class="vas-running-dot" title="Currently running"></span>' : ''}
          </div>
          <div class="vas-lib-meta">${typeLabel} · ${item.category} · ${item.size || '1.0 MB'}</div>
        `;

        const acts = document.createElement('div');
        acts.className = 'vas-lib-actions';

        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'vas-btn vas-btn--open vas-btn--sm';
        openBtn.textContent = isRunning ? 'Focus' : 'Open';
        openBtn.addEventListener('click', () => {
          soundEngine.playClick();
          appRegistry.launch(item.id);
        });

        const dockBtn = document.createElement('button');
        dockBtn.type = 'button';
        dockBtn.className = 'vas-btn vas-btn--sm';
        const pinned = appPackageManager.isPinnedToDock(item.id);
        dockBtn.textContent = pinned ? 'Pinned' : 'Pin Dock';
        dockBtn.addEventListener('click', () => {
          soundEngine.playClick();
          appPackageManager.togglePinToDock(item.id);
          renderMain();
        });

        const deskBtn = document.createElement('button');
        deskBtn.type = 'button';
        deskBtn.className = 'vas-btn vas-btn--sm';
        const onDesk = appPackageManager.isOnDesktop(item.id);
        deskBtn.textContent = onDesk ? 'On Desktop' : 'Add Desktop';
        deskBtn.addEventListener('click', () => {
          soundEngine.playClick();
          appPackageManager.toggleDesktopIcon(item.id);
          renderMain();
        });

        acts.append(openBtn, dockBtn, deskBtn);

        if (item.section === 'custom-web') {
          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'vas-btn vas-btn--sm';
          editBtn.textContent = 'Edit';
          editBtn.addEventListener('click', () => {
            const raw = appPackageManager.getCustomWebApps().find((c) => c.id === item.id);
            if (!raw) return;
            editingCustomId = raw.id;
            builderState = {
              name: raw.name,
              url: raw.url,
              category: raw.category || 'Web Apps',
              compatMode: raw.compatMode !== false,
              iconMode: raw.iconMode || 'favicon',
              glyph: raw.glyph || 'globe',
              accent: raw.accent || '#3b82f6',
              error: ''
            };
            activeNav = 'create';
            renderSidebar();
            renderMain();
          });
          acts.appendChild(editBtn);
        }

        if (appPackageManager.isProtected(item.id)) {
          const note = document.createElement('span');
          note.className = 'vas-protected-note';
          note.textContent = 'System Essential';
          acts.appendChild(note);
        } else {
          const unBtn = document.createElement('button');
          unBtn.type = 'button';
          unBtn.className = 'vas-btn vas-btn--danger vas-btn--sm';
          unBtn.textContent = 'Uninstall';
          unBtn.addEventListener('click', () => openUninstallModal(item.id, item.name));
          acts.appendChild(unBtn);
        }

        row.append(ico, info, acts);
        list.appendChild(row);
      }

      wrap.appendChild(list);
    };

    // ── VIEW 6: LIVE SEARCH RESULTS ──────────────────────────────────────
    const renderSearchView = (wrap) => {
      const q = searchQuery.toLowerCase();
      const catalogMatches = appPackageManager.getAllStoreItems().filter((it) => {
        const hay = `${it.name} ${it.category} ${it.tagline} ${it.description} ${it.developer}`.toLowerCase();
        return hay.includes(q);
      });
      const customMatches = appPackageManager.getCustomWebApps()
        .map((c) => appPackageManager.getCatalogItem(c.id))
        .filter((it) => it && `${it.name} ${it.url} ${it.category}`.toLowerCase().includes(q));
      const gameMatches = gamesList.filter((g) => `${g.title} ${g.category} ${g.description}`.toLowerCase().includes(q));

      const head = document.createElement('div');
      head.className = 'vas-page-head';
      head.innerHTML = `
        <div>
          <div class="vas-page-kicker">Store Search</div>
          <h1 class="vas-page-title">Results for "${searchQuery}"</h1>
          <p class="vas-page-sub" style="font-variant-numeric:tabular-nums;">${catalogMatches.length + customMatches.length} apps · ${gameMatches.length} catalog items</p>
        </div>
      `;
      wrap.appendChild(head);

      if (catalogMatches.length + customMatches.length > 0) {
        const sec = document.createElement('section');
        sec.innerHTML = `<div class="vas-section-head"><h2 class="vas-section-title">Apps &amp; Web Wrappers</h2></div>`;
        const grid = document.createElement('div');
        grid.className = 'vas-app-grid';
        for (const it of [...catalogMatches, ...customMatches]) {
          grid.appendChild(createAppCard(it));
        }
        sec.appendChild(grid);
        wrap.appendChild(sec);
      }

      if (gameMatches.length > 0) {
        const sec = document.createElement('section');
        sec.innerHTML = `<div class="vas-section-head"><h2 class="vas-section-title">Activity Hub Items</h2></div>`;
        const grid = document.createElement('div');
        grid.className = 'vas-game-grid';
        for (const g of gameMatches.slice(0, 18)) {
          grid.appendChild(createGameCard(g));
        }
        sec.appendChild(grid);
        wrap.appendChild(sec);
      }

      if (!catalogMatches.length && !customMatches.length && !gameMatches.length) {
        const empty = document.createElement('div');
        empty.className = 'vas-empty-state';
        empty.innerHTML = `<p>Nothing matched "${searchQuery}".</p>`;
        const buildCta = document.createElement('button');
        buildCta.type = 'button';
        buildCta.className = 'vas-btn vas-btn--primary';
        buildCta.style.marginTop = '12px';
        buildCta.textContent = 'Create it in the Custom Web App Builder';
        buildCta.addEventListener('click', () => {
          builderState.name = searchQuery;
          searchQuery = '';
          searchInput.value = '';
          activeNav = 'create';
          renderSidebar();
          renderMain();
        });
        empty.appendChild(buildCta);
        wrap.appendChild(empty);
      }
    };

    // ── VIEW 7: RICH APP DETAIL PAGE ─────────────────────────────────────
    const renderDetailView = (wrap) => {
      const item = detailItem;
      const installed = appPackageManager.isInstalled(item.id);
      const protectedApp = appPackageManager.isProtected(item.id);
      const reviews = appPackageManager.getCombinedReviews(item.id);

      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'vas-detail-back';
      backBtn.innerHTML = `${getUiIconSvg('arrow-left', { size: 14 })}<span>Back</span>`;
      backBtn.addEventListener('click', () => {
        soundEngine.playClick();
        detailItem = null;
        activeNav = prevNav || 'today';
        renderSidebar();
        renderMain();
      });
      wrap.appendChild(backBtn);

      // Contiguous Detail Header
      const hero = document.createElement('section');
      hero.className = 'vas-detail-hero';

      const iconWrap = document.createElement('div');
      iconWrap.className = 'vas-detail-icon';
      if (item.section === 'game' && item.iconUrl && !installed) {
        const img = document.createElement('img');
        img.src = item.iconUrl;
        img.alt = item.name;
        img.referrerPolicy = 'no-referrer';
        img.style.cssText = 'width:80px;height:80px;border-radius:18px;object-fit:cover;border:1px solid rgba(255,255,255,0.14);';
        img.addEventListener('error', () => renderIconInto(iconWrap, 'games', { size: 78 }));
        iconWrap.appendChild(img);
      } else {
        renderIconInto(iconWrap, item.id, { size: 78 });
      }

      const info = document.createElement('div');
      info.className = 'vas-detail-head-info';
      info.innerHTML = `
        <h1 class="vas-detail-name">${item.name}</h1>
        <div class="vas-detail-dev">${item.developer || 'VaultOS'}</div>
        <div class="vas-detail-meta">${item.category} · v${item.version || '1.0'} · ${item.size || '1.0 MB'} · ${Number(item.rating || 4.8).toFixed(1)} ★ (${(item.ratingCount || 120).toLocaleString()})</div>
      `;

      const actions = document.createElement('div');
      actions.className = 'vas-detail-actions';
      actions.appendChild(createActionButton(item, { small: false }));

      if (installed) {
        const dockBtn = document.createElement('button');
        dockBtn.type = 'button';
        dockBtn.className = 'vas-btn';
        dockBtn.textContent = appPackageManager.isPinnedToDock(item.id) ? 'Pinned to Dock' : 'Pin to Dock';
        dockBtn.addEventListener('click', () => {
          soundEngine.playClick();
          appPackageManager.togglePinToDock(item.id);
          renderMain();
        });

        const deskBtn = document.createElement('button');
        deskBtn.type = 'button';
        deskBtn.className = 'vas-btn';
        deskBtn.textContent = appPackageManager.isOnDesktop(item.id) ? 'On Desktop' : 'Add to Desktop';
        deskBtn.addEventListener('click', () => {
          soundEngine.playClick();
          appPackageManager.toggleDesktopIcon(item.id);
          renderMain();
        });

        actions.append(dockBtn, deskBtn);

        if (protectedApp) {
          const prot = document.createElement('span');
          prot.className = 'vas-protected-note';
          prot.textContent = 'System Essential';
          actions.appendChild(prot);
        } else {
          const unBtn = document.createElement('button');
          unBtn.type = 'button';
          unBtn.className = 'vas-btn vas-btn--danger';
          unBtn.textContent = 'Uninstall';
          unBtn.addEventListener('click', () => openUninstallModal(item.id, item.name));
          actions.appendChild(unBtn);
        }
      }

      info.appendChild(actions);
      hero.append(iconWrap, info);
      wrap.appendChild(hero);

      // Overview + Highlights Grid
      const detailGrid = document.createElement('div');
      detailGrid.className = 'vas-detail-grid';

      const overviewPanel = document.createElement('div');
      overviewPanel.className = 'vas-panel';
      overviewPanel.innerHTML = `
        <h2 class="vas-panel-title">About ${item.name}</h2>
        <p class="vas-detail-desc">${item.description || item.tagline || ''}</p>
      `;

      const highlightsPanel = document.createElement('div');
      highlightsPanel.className = 'vas-panel';
      highlightsPanel.innerHTML = `<h2 class="vas-panel-title">Highlights</h2>`;
      const ul = document.createElement('ul');
      ul.className = 'vas-highlights';
      const listPoints = Array.isArray(item.highlights) && item.highlights.length
        ? item.highlights
        : ['Runs cleanly inside a VaultOS desktop window', 'Instant launch from Desktop, Dock, and Launcher'];
      for (const pt of listPoints) {
        const li = document.createElement('li');
        li.innerHTML = `${getUiIconSvg('check', { size: 15 })}<span>${pt}</span>`;
        ul.appendChild(li);
      }
      highlightsPanel.appendChild(ul);
      detailGrid.append(overviewPanel, highlightsPanel);
      wrap.appendChild(detailGrid);

      // Ratings & Sarcastic VaultOS Community Reviews
      const revPanel = document.createElement('section');
      revPanel.className = 'vas-panel';

      const revSummary = document.createElement('div');
      revSummary.className = 'vas-rating-summary';
      revSummary.innerHTML = `
        <div>
          <h2 class="vas-panel-title" style="margin-bottom:6px;">Ratings &amp; Reviews</h2>
          <div class="vas-rating-big">
            <span class="vas-rating-num">${Number(item.rating || 4.8).toFixed(1)}</span>
            <div>
              ${_renderStarsHtml(item.rating || 4.8, 14)}
              <div class="vas-rating-sub">${(item.ratingCount || 120).toLocaleString()} VaultOS ratings</div>
            </div>
          </div>
        </div>
      `;

      const writeBtn = document.createElement('button');
      writeBtn.type = 'button';
      writeBtn.className = 'vas-btn';
      writeBtn.textContent = reviewFormOpen ? 'Cancel Review' : 'Write a Review';
      writeBtn.addEventListener('click', () => {
        soundEngine.playClick();
        reviewFormOpen = !reviewFormOpen;
        renderMain();
      });
      revSummary.appendChild(writeBtn);
      revPanel.appendChild(revSummary);

      if (reviewFormOpen) {
        const rForm = document.createElement('form');
        rForm.className = 'vas-review-form';

        const picker = document.createElement('div');
        picker.className = 'vas-star-picker';
        const renderPicker = () => {
          picker.innerHTML = '<span style="font-size:12px;color:#c4c4d4;margin-right:4px;">Your rating:</span>';
          for (let i = 1; i <= 5; i++) {
            const sb = document.createElement('button');
            sb.type = 'button';
            sb.className = 'vas-star-btn' + (i <= draftRating ? ' is-lit' : '');
            sb.innerHTML = getUiIconSvg(i <= draftRating ? 'star-filled' : 'star', { size: 18 });
            sb.addEventListener('click', () => {
              draftRating = i;
              renderPicker();
            });
            picker.appendChild(sb);
          }
        };
        renderPicker();

        const rTitle = document.createElement('input');
        rTitle.type = 'text';
        rTitle.className = 'vas-input';
        rTitle.placeholder = 'Headline (e.g., Saved my GPA at 2 AM)';
        rTitle.maxLength = 72;
        rTitle.required = true;

        const rBody = document.createElement('textarea');
        rBody.className = 'vas-textarea';
        rBody.rows = 3;
        rBody.placeholder = 'Share your honest (or slightly unhinged) review...';
        rBody.maxLength = 320;
        rBody.required = true;

        const rSubmit = document.createElement('button');
        rSubmit.type = 'submit';
        rSubmit.className = 'vas-btn vas-btn--primary';
        rSubmit.style.alignSelf = 'flex-start';
        rSubmit.textContent = 'Post Review';

        rForm.addEventListener('submit', (e) => {
          e.preventDefault();
          soundEngine.playClick();
          if (appPackageManager.submitReview(item.id, { rating: draftRating, title: rTitle.value, body: rBody.value })) {
            reviewFormOpen = false;
            notificationManager.notify({
              title: 'Review Posted',
              message: `Your review for ${item.name} has been saved.`,
              type: 'success',
              duration: 2400
            });
            renderMain();
          }
        });

        rForm.append(picker, rTitle, rBody, rSubmit);
        revPanel.appendChild(rForm);
      }

      if (reviews.length) {
        const revGrid = document.createElement('div');
        revGrid.className = 'vas-review-list';
        for (const rev of reviews) {
          const card = document.createElement('article');
          card.className = 'vas-review-card';
          card.innerHTML = `
            <div class="vas-review-head">
              ${_renderStarsHtml(rev.rating, 12)}
              <span>${rev.author} · ${rev.date}</span>
            </div>
            <div class="vas-review-title"></div>
            <div class="vas-review-body"></div>
          `;
          card.querySelector('.vas-review-title').textContent = rev.title;
          card.querySelector('.vas-review-body').textContent = rev.body;
          revGrid.appendChild(card);
        }
        revPanel.appendChild(revGrid);
      } else {
        const noRev = document.createElement('div');
        noRev.style.cssText = 'font-size:12.5px;color:#7e7e94;';
        noRev.textContent = 'No reviews yet. Be the first to rate this app.';
        revPanel.appendChild(noRev);
      }

      wrap.appendChild(revPanel);
    };

    const renderMain = () => {
      mainEl.innerHTML = '';
      const wrap = document.createElement('div');
      wrap.className = 'vas-container';
      mainEl.appendChild(wrap);

      if (detailItem) {
        renderDetailView(wrap);
      } else if (searchQuery) {
        renderSearchView(wrap);
      } else if (activeNav === 'today') {
        renderTodayView(wrap);
      } else if (activeNav === 'discover' || activeNav === 'mini-apps' || activeNav === 'web-apps') {
        renderCatalogView(wrap, activeNav);
      } else if (activeNav === 'games') {
        renderGamesView(wrap);
      } else if (activeNav === 'create') {
        renderCreateView(wrap);
      } else if (activeNav === 'library') {
        renderLibraryView(wrap);
      }
    };

    renderSidebar();
    renderMain();

    // Subscribe to live package & window changes so Library/buttons stay 100% synced
    const unsubs = [
      store.on('packages:changed', () => {
        renderSidebar();
        renderMain();
      }),
      store.on('window:created', () => {
        if (activeNav === 'library') renderMain();
      }),
      store.on('window:closed', () => {
        if (activeNav === 'library') renderMain();
      })
    ];

    return {
      unmount() {
        for (const u of unsubs) u();
        containerEl.innerHTML = '';
      }
    };
  }
};

export default AppStoreApp;
