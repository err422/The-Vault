/**
 * ============================================================================
 *  BrowserApp.js — Vault Browser (Multi-Tab Desktop Browser)
 * ============================================================================
 *
 *  Multi-tab desktop browser with compatibility frame rendering, direct frame
 *  mode, full VaultOS theme & accent synchronization (Dark Obsidian, Light
 *  Alabaster, Midnight AMOLED), and a minimalist centered Clock & Search New
 *  Tab hero featuring rotating VaultOS quips, engine switcher, editable Speed
 *  Dial, and Recently Visited sites.
 *
 *  FRAGILE-CODE WARNING:
 *  BrowserApp steals WindowFrame's `.window-drag-region` and hides the native
 *  titlebar so tabs can sit cleanly at the top edge. Do NOT delete the
 *  `setTimeout(..., 0)` titlebar hijack block unless you want double titlebars.
 * ============================================================================
 */

import { showBrowserGuide } from '../ui/BrowserGuide.js';
import AppRegistry from '../core/AppRegistry.js';
import Store from '../core/Store.js';
import settingsManager from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import {
  getBridgeEntryUrl,
  getDefaultWebOrigin,
  getWebOriginLabel,
  isSecondaryOriginLocked,
  resolveWebOrigin,
  saveDefaultWebOrigin,
  toggleWebOrigin
} from '../core/WebEndpoints.js';
import { createBridgeSession } from '../core/WebBridgeClient.js';
import shortcutManager, { mountFocusEscapeStrip } from '../core/ShortcutManager.js';
import { mountBellExtension } from '../ui/BellExtension.js';
import { mountBrowserDevTools } from '../ui/BrowserDevTools.js';
import activityTracker from '../services/ActivityTracker.js';
import { getAppIconSvg, getUiIconSvg, createUiIconEl } from '../ui/IconRegistry.js';
import { getLoadingQuip } from '../ui/LoadingQuips.js';

const SEARCH_ENGINES = [
  { id: 'duckduckgo', name: 'DuckDuckGo', short: 'DDG', url: 'https://duckduckgo.com/?q=', icon: 'shield' },
  { id: 'google', name: 'Google', short: 'Google', url: 'https://www.google.com/search?q=', icon: 'search' },
  { id: 'youtube', name: 'YouTube', short: 'YouTube', url: 'https://www.youtube.com/results?search_query=', icon: 'video' },
  { id: 'wikipedia', name: 'Wikipedia', short: 'Wiki', url: 'https://en.wikipedia.org/wiki/Special:Search?search=', icon: 'book' }
];

const DEFAULT_SPEED_DIAL = [
  { id: 'sd-hub', name: 'Vault Hub', url: 'vault:hub', icon: 'vault-hub', isApp: true },
  { id: 'sd-games', name: 'Activity Hub', url: 'vault:games', icon: 'games', isApp: true },
  { id: 'sd-google', name: 'Google', url: 'https://www.google.com/', icon: 'search' },
  { id: 'sd-ddg', name: 'DuckDuckGo', url: 'https://duckduckgo.com/', icon: 'shield' },
  { id: 'sd-youtube', name: 'YouTube', url: 'https://www.youtube.com/', icon: 'video' },
  { id: 'sd-wiki', name: 'Wikipedia', url: 'https://en.wikipedia.org/', icon: 'book' },
  { id: 'sd-github', name: 'GitHub', url: 'https://github.com/', icon: 'code' }
];

const ENGINE_STORAGE_KEY = 'vault_browser_search_engine_v1';
const SPEED_DIAL_STORAGE_KEY = 'vault_browser_speed_dial_v1';
const RECENT_SITES_STORAGE_KEY = 'vault_browser_recent_sites_v1';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function injectBrowserChromeStyles() {
  if (document.getElementById('vault-browser-obsidian-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-browser-obsidian-styles';
  s.textContent = `
    /* Embedded macOS traffic lights matching WindowFrame.js hover glyphs */
    #browser-mac-controls button {
      width: 12px;
      height: 12px;
      min-width: 12px;
      padding: 0;
      border-radius: 50%;
      border: 0.5px solid rgba(0, 0, 0, 0.28);
      cursor: pointer;
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
      transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1), filter 150ms;
    }
    #browser-mac-controls button:hover { filter: brightness(1.08); }
    #browser-mac-controls button:active { transform: scale(0.9); }
    #browser-mac-controls button::after {
      content: '';
      display: block;
      opacity: 0;
      transform: scale(0.85);
      transition: opacity 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  transform 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    #browser-mac-controls:hover button::after,
    .browser-tabs-bar:hover #browser-mac-controls button::after {
      opacity: 0.85;
      transform: scale(1);
    }
    #browser-mac-close { background: #ff5f57; }
    #browser-mac-close::after {
      width: 6.5px; height: 6.5px;
      background:
        linear-gradient(45deg, transparent 41%, #4a0605 41%, #4a0605 59%, transparent 59%),
        linear-gradient(-45deg, transparent 41%, #4a0605 41%, #4a0605 59%, transparent 59%);
    }
    #browser-mac-min { background: #febc2e; }
    #browser-mac-min::after {
      width: 7px; height: 1.5px;
      background: #6e4500;
      border-radius: 1px;
    }
    #browser-mac-max { background: #28c840; }
    #browser-mac-max::after {
      width: 6px; height: 6px;
      background: linear-gradient(135deg, #064d11 0%, #064d11 36%, transparent 36%, transparent 64%, #064d11 64%, #064d11 100%);
    }

    /* Theme-aware Browser Chrome */
    .browser-app-root {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: var(--vault-bg-primary, #0a0a10);
      color: var(--vault-text-primary, #f4f4f7);
      font-family: var(--vault-font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
      position: relative;
      overflow: hidden;
    }
    .browser-app-root.is-incognito {
      --vault-bg-primary: #101115;
      --vault-bg-secondary: #16181f;
      --vault-bg-tertiary: #1c1f28;
      --vault-popover-bg: #181a22;
      --vault-surface-raised: rgba(255, 255, 255, 0.05);
      --vault-surface-hover: rgba(255, 255, 255, 0.10);
      --vault-border-subtle: rgba(255, 255, 255, 0.08);
      --vault-border-default: rgba(255, 255, 255, 0.13);
      --vault-text-primary: #f1f2f6;
      --vault-text-secondary: #adb2c4;
      --vault-text-muted: #7f859b;
      --vault-accent-primary: #818cf8;
      --vault-accent-light: #a5b4fc;
      --vault-accent-soft: rgba(129, 140, 248, 0.16);
      --vault-accent-border: rgba(129, 140, 248, 0.42);
      --vault-accent-rgb: 129, 140, 248;
    }
    .vbr-incog-tag {
      margin-left: auto;
      margin-bottom: 6px;
      flex: 0 0 auto;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 9px;
      border-radius: 7px;
      background: rgba(129, 140, 248, 0.14);
      border: 1px solid rgba(129, 140, 248, 0.34);
      color: #c7d2fe;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.01em;
      user-select: none;
    }
    .vbr-incog-emblem {
      width: 56px;
      height: 56px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(129, 140, 248, 0.12);
      border: 1px solid rgba(129, 140, 248, 0.32);
      color: #c7d2fe;
      margin-bottom: 16px;
    }
    .vbr-incog-title {
      font-family: var(--vault-font-display, var(--vault-font-sans, system-ui, sans-serif));
      font-size: clamp(24px, 3.2vw, 30px);
      font-weight: 700;
      letter-spacing: -0.03em;
      color: var(--vault-text-primary, #f1f2f6);
      margin: 0 0 8px 0;
    }
    .vbr-incog-grid {
      width: 100%;
      max-width: 560px;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
      text-align: left;
    }
    .vbr-incog-card {
      padding: 15px 16px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.08);
    }
    .vbr-incog-card h3 {
      margin: 0 0 8px 0;
      font-size: 12px;
      font-weight: 650;
      color: #e2e8f0;
      letter-spacing: -0.01em;
    }
    .vbr-incog-card ul {
      margin: 0;
      padding-left: 16px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-size: 12px;
      line-height: 1.45;
      color: #9ca3b8;
    }
    .browser-tabs-bar {
      display: flex;
      align-items: flex-end;
      gap: 8px;
      height: 40px;
      min-height: 40px;
      padding: 0 8px 0 12px;
      background: var(--vault-bg-secondary, #101018);
      border-bottom: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.07));
      overflow: hidden;
      cursor: default;
      box-sizing: border-box;
    }
    .browser-add-tab-btn {
      width: 26px;
      height: 26px;
      margin-bottom: 4px;
      flex: 0 0 auto;
      border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
      border-radius: 7px;
      background: var(--vault-surface-raised, rgba(255, 255, 255, 0.04));
      color: var(--vault-text-secondary, #b5b5c4);
      font-size: 16px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background 150ms, color 150ms, border-color 150ms;
    }
    .browser-add-tab-btn:hover {
      background: var(--vault-surface-hover, rgba(255, 255, 255, 0.09));
      color: var(--vault-text-primary, #ffffff);
      border-color: var(--vault-border-default, rgba(255, 255, 255, 0.14));
    }
    .browser-navigation-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 7px;
      padding: 7px 12px;
      background: var(--vault-bg-tertiary, #14141f);
      border-bottom: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.07));
      box-sizing: border-box;
      position: relative;
      z-index: 10;
    }
    .browser-nav-icon-btn {
      width: 28px;
      height: 28px;
      border: 1px solid transparent;
      border-radius: 7px;
      background: var(--vault-surface-raised, rgba(255, 255, 255, 0.04));
      color: var(--vault-text-secondary, #b5b5c4);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1), color 150ms;
    }
    .browser-nav-icon-btn:hover:not(:disabled) {
      background: var(--vault-surface-hover, rgba(255, 255, 255, 0.10));
      color: var(--vault-text-primary, #ffffff);
    }
    .browser-omnibox {
      box-sizing: border-box;
      display: block;
      width: 100%;
      min-width: 0;
      height: 32px;
      padding: 0 30px 0 32px;
      border-radius: 9px;
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.10));
      background: var(--vault-bg-primary, #09090f);
      color: var(--vault-text-primary, #f4f4f7);
      font-size: 12.5px;
      outline: none;
      transition: border-color 150ms, box-shadow 150ms;
    }
    .browser-omnibox::placeholder {
      color: var(--vault-text-muted, #7c7c92);
    }
    .browser-omnibox:focus {
      border-color: var(--vault-accent-border, rgba(139, 92, 246, 0.55));
      box-shadow: 0 0 0 3px var(--vault-accent-soft, rgba(139, 92, 246, 0.15));
    }
    .browser-util-btn {
      height: 30px;
      padding: 0 10px;
      border-radius: 8px;
      border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.09));
      background: var(--vault-surface-raised, rgba(255, 255, 255, 0.04));
      color: var(--vault-text-secondary, #c8c8d8);
      font-size: 11.5px;
      font-weight: 500;
      cursor: pointer;
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  border-color 150ms, color 150ms;
    }
    .browser-util-btn:hover {
      background: var(--vault-surface-hover, rgba(255, 255, 255, 0.09));
      border-color: var(--vault-border-default, rgba(255, 255, 255, 0.16));
      color: var(--vault-text-primary, #ffffff);
    }
    .browser-bookmarks-bar {
      display: flex;
      gap: 4px;
      padding: 4px 12px;
      background: var(--vault-bg-secondary, #0d0d14);
      border-bottom: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.06));
      overflow-x: auto;
      scrollbar-width: none;
    }
    .browser-bm-btn {
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 4px 9px;
      border-radius: 6px;
      border: none;
      background: transparent;
      color: var(--vault-text-secondary, #9e9eb2);
      font-size: 11.5px;
      font-weight: 500;
      cursor: pointer;
      white-space: nowrap;
      transition: background 150ms, color 150ms;
    }
    .browser-bm-btn:hover {
      background: var(--vault-surface-hover, rgba(255, 255, 255, 0.07));
      color: var(--vault-text-primary, #f4f4f7);
    }
    .browser-tab-pill {
      display: flex;
      align-items: center;
      gap: 8px;
      height: 31px;
      padding: 0 10px;
      border-radius: 8px 8px 0 0;
      cursor: pointer;
      font-size: 12px;
      font-weight: 500;
      max-width: 188px;
      min-width: 104px;
      border: 1px solid transparent;
      border-bottom: none;
      background: transparent;
      color: var(--vault-text-muted, #8f8fa3);
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1), border-color 150ms, color 150ms;
    }
    .browser-tab-pill:hover:not(.is-active) {
      background: var(--vault-surface-raised, rgba(255, 255, 255, 0.04));
      color: var(--vault-text-secondary, #c8c8d8);
    }
    .browser-tab-pill.is-active {
      font-weight: 600;
      border-color: var(--vault-border-subtle, rgba(255, 255, 255, 0.11));
      background: var(--vault-bg-tertiary, #14141f);
      color: var(--vault-text-primary, #f4f4f7);
    }

    /* Loading Quip Toast */
    .browser-quip-toast {
      position: absolute;
      right: 14px;
      bottom: 14px;
      z-index: 16;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 7px 12px;
      border-radius: 9px;
      background: var(--vault-popover-bg, rgba(15, 15, 22, 0.92));
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.11));
      box-shadow: var(--vault-shadow-md, 0 10px 26px rgba(0, 0, 0, 0.45));
      color: var(--vault-accent-light, #c4b5fd);
      font-size: 11.5px;
      pointer-events: none;
      opacity: 0;
      transform: translateY(6px);
      transition: opacity 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  transform 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .browser-quip-toast.visible {
      opacity: 1;
      transform: translateY(0);
    }
    .browser-quip-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--vault-accent-primary, #8b5cf6);
      animation: bquip-pulse 1s ease-in-out infinite;
      flex-shrink: 0;
    }
    @keyframes bquip-pulse {
      0%, 100% { opacity: 0.35; transform: scale(0.85); }
      50% { opacity: 1; transform: scale(1.1); }
    }

    /* Full-Viewport Loading Screen while Compatibility Bridge initializes */
    .vbr-bridge-loader {
      position: absolute;
      inset: 0;
      z-index: 14;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 24px;
      text-align: center;
      background:
        radial-gradient(ellipse 60% 42% at 50% 35%, rgba(var(--vault-accent-rgb, 139, 92, 246), 0.14), transparent 72%),
        var(--vault-bg-primary, #09090f);
      opacity: 0;
      pointer-events: none;
      transition: opacity 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vbr-bridge-loader.is-visible {
      opacity: 1;
      pointer-events: auto;
    }
    .vbr-bridge-ring {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: 2.5px solid rgba(var(--vault-accent-rgb, 139, 92, 246), 0.22);
      border-top-color: var(--vault-accent-primary, #8b5cf6);
      animation: vbr-spin 0.8s linear infinite;
    }
    @keyframes vbr-spin {
      to { transform: rotate(360deg); }
    }
    .vbr-bridge-title {
      font-size: 14px;
      font-weight: 600;
      color: var(--vault-text-primary, #f4f4f7);
      letter-spacing: -0.01em;
    }
    .vbr-bridge-sub {
      max-width: 380px;
      font-size: 12px;
      color: var(--vault-text-muted, #84849a);
      line-height: 1.45;
    }

    /* ── Minimalist New Tab Hero ── */
    .vbr-home {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      overflow-y: auto;
      padding: clamp(28px, 6vh, 64px) clamp(18px, 4vw, 40px) 36px;
      box-sizing: border-box;
      background:
        radial-gradient(ellipse 68% 42% at 50% 0%, rgba(var(--vault-accent-rgb, 139, 92, 246), 0.13), transparent 72%),
        var(--vault-bg-primary, #09090f);
    }
    .vbr-home-inner {
      width: min(100%, 640px);
      margin: auto 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
    }
    .vbr-clock {
      font-family: var(--vault-font-display, var(--vault-font-sans, system-ui, sans-serif));
      font-size: clamp(46px, 6.4vw, 68px);
      font-weight: 700;
      letter-spacing: -0.045em;
      line-height: 1;
      font-variant-numeric: tabular-nums;
      color: var(--vault-text-primary, #f4f4f7);
      margin: 0 0 10px 0;
    }
    .vbr-greeting {
      font-size: 13.5px;
      font-weight: 500;
      color: var(--vault-text-secondary, #a1a1b5);
      letter-spacing: -0.01em;
      margin: 0 0 8px 0;
    }
    .vbr-quip {
      margin: 0 0 28px 0;
      max-width: 490px;
      min-height: 20px;
      font-size: 12.5px;
      line-height: 1.45;
      color: var(--vault-text-muted, #84849a);
      cursor: pointer;
      user-select: none;
      transition: opacity 140ms ease, color 140ms ease;
    }
    .vbr-quip:hover {
      color: var(--vault-text-primary, #f4f4f7);
    }

    /* Search Bar with Engine Switcher */
    .vbr-search-wrap {
      width: 100%;
      max-width: 560px;
      position: relative;
      margin-bottom: 34px;
    }
    .vbr-search-form {
      display: flex;
      align-items: center;
      height: 46px;
      border-radius: 13px;
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.12));
      background: var(--vault-bg-secondary, rgba(16, 16, 24, 0.92));
      box-shadow: var(--vault-shadow-md, 0 12px 32px rgba(0, 0, 0, 0.28));
      padding: 4px 5px 4px 6px;
      box-sizing: border-box;
      gap: 4px;
      transition: border-color 150ms ease, box-shadow 150ms ease;
    }
    .vbr-search-form:focus-within {
      border-color: var(--vault-accent-border, rgba(139, 92, 246, 0.55));
      box-shadow: 0 0 0 3px var(--vault-accent-soft, rgba(139, 92, 246, 0.16)),
                  var(--vault-shadow-md, 0 12px 32px rgba(0, 0, 0, 0.28));
    }
    .vbr-engine-btn {
      height: 36px;
      padding: 0 10px;
      border-radius: 9px;
      border: 1px solid transparent;
      background: var(--vault-surface-raised, rgba(255, 255, 255, 0.04));
      color: var(--vault-text-secondary, #b8b8cc);
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex: 0 0 auto;
      transition: background 140ms, color 140ms, border-color 140ms;
    }
    .vbr-engine-btn:hover {
      background: var(--vault-surface-hover, rgba(255, 255, 255, 0.08));
      color: var(--vault-text-primary, #f4f4f7);
    }
    .vbr-engine-caret {
      font-size: 9px;
      opacity: 0.7;
    }
    .vbr-engine-menu {
      position: absolute;
      top: calc(100% + 6px);
      left: 0;
      min-width: 174px;
      padding: 5px;
      border-radius: 11px;
      background: var(--vault-popover-bg, #161622);
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.12));
      box-shadow: var(--vault-shadow-lg, 0 16px 40px rgba(0, 0, 0, 0.45));
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      display: none;
      flex-direction: column;
      gap: 2px;
      z-index: 30;
      text-align: left;
    }
    .vbr-engine-menu.open {
      display: flex;
    }
    .vbr-engine-opt {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 10px;
      border-radius: 7px;
      border: none;
      background: transparent;
      color: var(--vault-text-secondary, #c2c2d6);
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: background 120ms, color 120ms;
    }
    .vbr-engine-opt:hover {
      background: var(--vault-surface-hover, rgba(255, 255, 255, 0.08));
      color: var(--vault-text-primary, #ffffff);
    }
    .vbr-engine-opt.active {
      background: var(--vault-accent-soft, rgba(139, 92, 246, 0.18));
      color: var(--vault-accent-light, #c4b5fd);
      font-weight: 600;
    }
    .vbr-engine-opt-left {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .vbr-search-input {
      flex: 1;
      min-width: 0;
      height: 100%;
      border: none;
      background: transparent;
      color: var(--vault-text-primary, #f4f4f7);
      font-size: 13.5px;
      padding: 0 10px;
      outline: none;
    }
    .vbr-search-input::placeholder {
      color: var(--vault-text-muted, #7e7e94);
    }
    .vbr-search-submit {
      height: 36px;
      padding: 0 15px;
      border: none;
      border-radius: 9px;
      background: var(--vault-accent-primary, #8b5cf6);
      color: #ffffff;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      flex: 0 0 auto;
      transition: filter 140ms, transform 120ms;
    }
    .vbr-search-submit:hover { filter: brightness(1.08); }
    .vbr-search-submit:active { transform: scale(0.97); }

    /* Speed Dial */
    .vbr-section {
      width: 100%;
      margin-bottom: 24px;
    }
    .vbr-section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
      padding: 0 2px;
    }
    .vbr-section-label {
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--vault-text-muted, #7c7c92);
    }
    .vbr-text-btn {
      border: none;
      background: transparent;
      color: var(--vault-text-muted, #7c7c92);
      font-size: 11px;
      font-weight: 500;
      cursor: pointer;
      padding: 2px 6px;
      border-radius: 5px;
      transition: color 140ms, background 140ms;
    }
    .vbr-text-btn:hover {
      color: var(--vault-text-primary, #f4f4f7);
      background: var(--vault-surface-raised, rgba(255, 255, 255, 0.05));
    }
    .vbr-dial-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
      gap: 10px 8px;
      width: 100%;
    }
    .vbr-dial-tile {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 7px;
      padding: 10px 6px 8px;
      border-radius: 12px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--vault-text-secondary, #b8b8cc);
      cursor: pointer;
      transition: background 150ms, border-color 150ms, color 150ms, transform 150ms;
    }
    .vbr-dial-tile:hover {
      background: var(--vault-surface-raised, rgba(255, 255, 255, 0.04));
      border-color: var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
      color: var(--vault-text-primary, #f4f4f7);
      transform: translateY(-1px);
    }
    .vbr-dial-icon {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--vault-bg-secondary, rgba(20, 20, 30, 0.85));
      border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.09));
      color: var(--vault-accent-light, #c4b5fd);
      font-size: 16px;
      font-weight: 700;
      transition: border-color 150ms, background 150ms;
    }
    .vbr-dial-tile:hover .vbr-dial-icon {
      border-color: var(--vault-accent-border, rgba(139, 92, 246, 0.45));
      background: var(--vault-accent-soft, rgba(139, 92, 246, 0.14));
    }
    .vbr-dial-tile--add .vbr-dial-icon {
      border-style: dashed;
      background: transparent;
      color: var(--vault-text-muted, #84849a);
      font-size: 19px;
      font-weight: 400;
    }
    .vbr-dial-tile--add:hover .vbr-dial-icon {
      color: var(--vault-accent-light, #c4b5fd);
    }
    .vbr-dial-name {
      font-size: 11.5px;
      font-weight: 500;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      line-height: 1.2;
    }
    .vbr-dial-remove {
      position: absolute;
      top: 4px;
      right: 4px;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.14));
      background: var(--vault-bg-tertiary, #181826);
      color: var(--vault-text-secondary, #b8b8cc);
      font-size: 12px;
      line-height: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      pointer-events: none;
      cursor: pointer;
      transition: opacity 130ms, background 130ms, color 130ms;
    }
    .vbr-dial-tile:hover .vbr-dial-remove,
    .vbr-dial-tile:focus-within .vbr-dial-remove {
      opacity: 1;
      pointer-events: auto;
    }
    .vbr-dial-remove:hover {
      background: rgba(239, 68, 68, 0.85);
      border-color: rgba(239, 68, 68, 0.9);
      color: #ffffff;
    }

    /* Recently Visited Row */
    .vbr-recent-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      justify-content: flex-start;
    }
    .vbr-recent-item {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      max-width: 196px;
      padding: 7px 11px;
      border-radius: 10px;
      border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
      background: var(--vault-bg-secondary, rgba(18, 18, 28, 0.72));
      color: var(--vault-text-secondary, #c2c2d6);
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: background 140ms, border-color 140ms, color 140ms;
    }
    .vbr-recent-item:hover {
      background: var(--vault-surface-hover, rgba(255, 255, 255, 0.08));
      border-color: var(--vault-accent-border, rgba(139, 92, 246, 0.4));
      color: var(--vault-text-primary, #f4f4f7);
    }
    .vbr-recent-badge {
      width: 20px;
      height: 20px;
      border-radius: 6px;
      flex: 0 0 auto;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: var(--vault-accent-soft, rgba(139, 92, 246, 0.16));
      color: var(--vault-accent-light, #c4b5fd);
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
    }
    .vbr-recent-label {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* In-Window Add Shortcut Modal */
    .vbr-modal-backdrop {
      position: absolute;
      inset: 0;
      z-index: 40;
      background: rgba(6, 6, 12, 0.58);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 18px;
    }
    .vbr-modal-card {
      width: min(360px, 100%);
      border-radius: 14px;
      background: var(--vault-popover-bg, #151522);
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.12));
      box-shadow: var(--vault-shadow-lg, 0 22px 60px rgba(0, 0, 0, 0.55));
      padding: 18px;
      color: var(--vault-text-primary, #f4f4f7);
      text-align: left;
      box-sizing: border-box;
    }
    .vbr-modal-title {
      font-size: 15px;
      font-weight: 700;
      margin: 0 0 14px 0;
      letter-spacing: -0.015em;
    }
    .vbr-modal-field {
      margin-bottom: 12px;
    }
    .vbr-modal-field label {
      display: block;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--vault-text-secondary, #a8a8be);
      margin-bottom: 5px;
    }
    .vbr-modal-input {
      width: 100%;
      height: 36px;
      padding: 0 11px;
      border-radius: 9px;
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.12));
      background: var(--vault-bg-primary, #0b0b12);
      color: var(--vault-text-primary, #f4f4f7);
      font-size: 13px;
      outline: none;
      box-sizing: border-box;
    }
    .vbr-modal-input:focus {
      border-color: var(--vault-accent-border, rgba(139, 92, 246, 0.55));
      box-shadow: 0 0 0 3px var(--vault-accent-soft, rgba(139, 92, 246, 0.15));
    }
    .vbr-modal-error {
      min-height: 16px;
      font-size: 11.5px;
      color: #f87171;
      margin-bottom: 10px;
    }
    .vbr-modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .vbr-modal-btn {
      height: 34px;
      padding: 0 14px;
      border-radius: 8px;
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.12));
      background: var(--vault-surface-raised, rgba(255, 255, 255, 0.05));
      color: var(--vault-text-primary, #f4f4f7);
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .vbr-modal-btn--primary {
      border-color: transparent;
      background: var(--vault-accent-primary, #8b5cf6);
      color: #ffffff;
    }
    .vbr-more-wrap {
      position: relative;
      flex: 0 0 auto;
    }
    .vbr-more-menu {
      position: absolute;
      top: calc(100% + 6px);
      right: 0;
      width: 248px;
      padding: 6px;
      border-radius: 11px;
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.14));
      background: var(--vault-popover-bg, #171724);
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45);
      display: none;
      flex-direction: column;
      gap: 2px;
      z-index: 60;
    }
    .vbr-more-menu.is-open {
      display: flex;
    }
    .vbr-menu-item {
      width: 100%;
      padding: 8px 10px;
      border: none;
      border-radius: 7px;
      background: transparent;
      color: var(--vault-text-primary, #f4f4f7);
      font-size: 12.5px;
      font-weight: 500;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      cursor: pointer;
      text-align: left;
    }
    .vbr-menu-item:hover:not(:disabled) {
      background: var(--vault-surface-raised, rgba(255, 255, 255, 0.08));
    }
    .vbr-menu-item:disabled {
      opacity: 0.52;
      cursor: default;
    }
    .vbr-menu-item-left {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .vbr-menu-meta {
      font-size: 11px;
      color: var(--vault-text-muted, #94a3b8);
      font-weight: 600;
      white-space: nowrap;
    }
    .vbr-menu-sep {
      height: 1px;
      margin: 4px 6px;
      background: var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
    }
  `;
  document.head.appendChild(s);
}

export const AppManifest = {
  id: 'browser',
  name: 'Vault Browser',
  icon: 'browser',
  category: 'Utility',
  version: '3.6.0',
  singleton: false,
  defaultSize: { width: 960, height: 640 },
  minSize: { width: 440, height: 320 },
  menus: [
    {
      label: 'Tab',
      items: [
        { label: 'New Tab', action: 'browser:new-tab', shortcut: 'Alt+T' },
        { label: 'New Incognito Window', action: 'browser:new-incognito', shortcut: 'Alt+Shift+N' },
        { label: 'Close Tab', action: 'browser:close-tab', shortcut: 'Alt+W' },
        { label: 'Reopen Closed Tab', action: 'browser:reopen-tab', shortcut: 'Alt+Shift+T' },
        { label: 'Next Tab', action: 'browser:next-tab', shortcut: 'Alt+Shift+Right' },
        { label: 'Previous Tab', action: 'browser:previous-tab', shortcut: 'Alt+Shift+Left' },
        { label: 'Keyboard Shortcuts', action: 'browser:shortcuts', shortcut: 'Alt+/' }
      ]
    },
    {
      label: 'Navigation',
      items: [
        { label: 'Focus Address Bar', action: 'browser:focus-address', shortcut: 'Alt+L' },
        { label: 'Back', action: 'browser:back', shortcut: 'Alt+Left' },
        { label: 'Forward', action: 'browser:forward', shortcut: 'Alt+Right' },
        { label: 'Reload', action: 'browser:reload', shortcut: 'Alt+R' },
        { label: 'Go Home', action: 'browser:home', shortcut: 'Alt+H' },
        { label: 'Toggle Fullscreen', action: 'browser:fullscreen', shortcut: 'Alt+Enter' },
        { label: 'Toggle Compatibility View', action: 'browser:toggle-mode' }
      ]
    }
  ],

  mount(containerEl, context) {
    // ---- Web Renderer Configuration -----------------------------------------
    const lockedToSecondary = isSecondaryOriginLocked();
    let defaultWebOrigin = getDefaultWebOrigin();
    const FRAME_ALLOW =
      'autoplay; clipboard-write; encrypted-media; picture-in-picture; fullscreen';

    const isIncognito = Boolean(context?.launchOptions?.incognito);

    // ---- Search Engine Persistence -------------------------------------------
    // Incognito always starts on DuckDuckGo and never overwrites saved preferences.
    let activeEngineId = 'duckduckgo';
    if (!isIncognito) {
      try {
        const savedEngine = localStorage.getItem(ENGINE_STORAGE_KEY);
        if (SEARCH_ENGINES.some(e => e.id === savedEngine)) activeEngineId = savedEngine;
      } catch {}
    }
    const getActiveEngine = () => SEARCH_ENGINES.find(e => e.id === activeEngineId) || SEARCH_ENGINES[0];

    // ---- Speed Dial & Recent Sites Persistence -------------------------------
    const loadSpeedDial = () => {
      try {
        const raw = localStorage.getItem(SPEED_DIAL_STORAGE_KEY);
        if (!raw) return DEFAULT_SPEED_DIAL.map(item => ({ ...item }));
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed
            .filter(item => item && typeof item.name === 'string' && typeof item.url === 'string')
            .slice(0, 16);
        }
      } catch {}
      return DEFAULT_SPEED_DIAL.map(item => ({ ...item }));
    };

    const isSpeedDialCustom = () => {
      try {
        return localStorage.getItem(SPEED_DIAL_STORAGE_KEY) !== null;
      } catch {
        return false;
      }
    };

    let speedDialItems = isIncognito ? [] : loadSpeedDial();
    const saveSpeedDial = (items) => {
      if (isIncognito) return;
      speedDialItems = items;
      try {
        localStorage.setItem(SPEED_DIAL_STORAGE_KEY, JSON.stringify(items));
      } catch {}
    };

    const loadRecentSites = () => {
      try {
        const raw = localStorage.getItem(RECENT_SITES_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) {
          return parsed.filter(item => item && typeof item.url === 'string').slice(0, 6);
        }
      } catch {}
      return [];
    };

    let recentSites = isIncognito ? [] : loadRecentSites();
    const saveRecentSites = (items) => {
      if (isIncognito) return;
      recentSites = items.slice(0, 6);
      try {
        localStorage.setItem(RECENT_SITES_STORAGE_KEY, JSON.stringify(recentSites));
      } catch {}
    };

    const initialUrl = context?.launchOptions?.url || 'about:home';
    const initialTitle = context?.launchOptions?.title || (isIncognito ? 'Incognito' : 'Home');
    const initialSource = context?.launchOptions?.source || null;
    const browserInstanceId = context?.instanceId || `browser_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    containerEl.__vaultBrowserInstanceId = browserInstanceId;

    // Tabs state: { id, title, url, source, history, histIdx, frameEl, frameMode, useCompatRenderer, ready, queued, timer }
    let tabs = [
      {
        id: 1,
        title: initialTitle,
        url: initialUrl,
        source: initialSource,
        history: [initialUrl],
        histIdx: 0,
        frameEl: null,
        frameMode: null,
        webOrigin: defaultWebOrigin,
        useCompatRenderer: true,
        ready: false,
        queued: null,
        timer: null
      }
    ];
    let activeTabId = 1;
    let nextTabId = 2;

    const BOOKMARKS = [
      { name: 'Vault Hub', url: 'vault:hub', icon: 'vault-hub', isApp: true },
      { name: 'Activity Hub', url: 'vault:games', icon: 'games', isApp: true },
      { name: 'Google', url: 'https://www.google.com/', icon: 'search' },
      { name: 'DuckDuckGo', url: 'https://duckduckgo.com/', icon: 'shield' },
      { name: 'YouTube', url: 'https://www.youtube.com/', icon: 'video' },
      { name: 'Wikipedia', url: 'https://en.wikipedia.org/', icon: 'book' },
      { name: 'Reddit', url: 'https://www.reddit.com/', icon: 'message' },
      { name: 'GitHub', url: 'https://github.com/', icon: 'code' }
    ];
    const renderBmIcon = (bm, size) => bm.isApp
      ? getAppIconSvg(bm.icon, { size, variant: 'glyph' })
      : getUiIconSvg(bm.icon, { size });

    injectBrowserChromeStyles();

    const engine = getActiveEngine();

    containerEl.innerHTML = `
      <div class="browser-app-root${isIncognito ? ' is-incognito' : ''}">
        <!-- Tab Strip & Window Controls -->
        <div class="browser-tabs-bar os-window-titlebar">
          <div id="browser-mac-controls" style="height:100%; display:flex; align-items:center; gap:8px; padding-right:6px; flex:0 0 auto;">
            <button id="browser-mac-close" aria-label="Close window" title="Close"></button>
            <button id="browser-mac-min" aria-label="Minimize window" title="Minimize"></button>
            <button id="browser-mac-max" aria-label="Maximize window" title="Maximize"></button>
          </div>
          <div id="tab-headers-container" style="display:flex; align-items:flex-end; gap:4px; flex:0 1 auto; min-width:0; max-width:calc(100% - ${isIncognito ? '220px' : '120px'}); overflow-x:auto; scrollbar-width:none; height:100%;"></div>
          <button id="browser-add-tab-btn" class="browser-add-tab-btn" title="New tab (Alt+T)">+</button>
          ${isIncognito ? `<span class="vbr-incog-tag" id="browser-incognito-tag" title="Private browsing window — local history and Hub presence are paused">${getUiIconSvg('incognito', { size: 13 })}<span>Incognito</span></span>` : ''}
        </div>

        <!-- Navigation Bar -->
        <div class="browser-navigation-bar">
          <div style="display:flex; gap:4px; flex:0 0 auto;">
            <button id="browser-back-btn" class="browser-nav-icon-btn" title="Back">←</button>
            <button id="browser-fwd-btn" class="browser-nav-icon-btn" title="Forward">→</button>
            <button id="browser-reload-btn" class="browser-nav-icon-btn" title="Reload (Alt+R)">↻</button>
            <button id="browser-home-btn" class="browser-nav-icon-btn" title="Home">${getUiIconSvg('home', { size: 14 })}</button>
          </div>

          <!-- URL / Search Omnibox -->
          <div style="position:relative; flex:1 1 260px; min-width:0;">
            <input type="text" id="browser-url-input" class="browser-omnibox" placeholder="${isIncognito ? `Search privately with ${escapeHtml(engine.name)} or type a URL...` : `Search ${escapeHtml(engine.name)} or enter web address...`}">
            <span id="browser-ssl-icon" style="position:absolute; left:10px; top:50%; transform:translateY(-50%); display:inline-flex; align-items:center; justify-content:center; color:var(--vault-text-muted, #94a3b8); opacity:0.88;" title="Connection info">${getUiIconSvg('lock', { size: 13 })}</span>
            <button id="browser-url-clear" title="Clear address" style="display:none; position:absolute; right:8px; top:50%; transform:translateY(-50%); background:none; border:none; color:var(--vault-text-muted, #8f8fa3); cursor:pointer; font-size:14px; padding:0 4px;">×</button>
          </div>

          <!-- Standard Browser Actions -->
          <button id="browser-pin-btn" class="browser-util-btn" title="Pin this website to your desktop">${getUiIconSvg('pin', { size: 13 })}<span>Pin</span></button>
          <button id="browser-bell-btn" type="button" class="browser-util-btn" title="Bell Schedule extension" aria-expanded="false" style="font-variant-numeric:tabular-nums;">${getUiIconSvg('bell', { size: 13 })}<span>Bell</span></button>
          <button id="browser-devtools-btn" type="button" class="browser-util-btn" title="Developer Tools (Alt+Shift+I)" aria-pressed="false">${getUiIconSvg('code', { size: 13 })}<span>DevTools</span></button>
          <div class="vbr-more-wrap">
            <button id="browser-more-btn" type="button" class="browser-util-btn" aria-haspopup="menu" aria-expanded="false" title="Browser menu">
              <span style="font-size:15px; line-height:1; letter-spacing:1px;">⋮</span>
            </button>
            <div id="browser-more-menu" class="vbr-more-menu" role="menu" aria-label="Browser menu">
              <button type="button" class="vbr-menu-item" id="vbr-menu-newtab" role="menuitem">
                <span class="vbr-menu-item-left">${getUiIconSvg('plus', { size: 13 })}<span>New Tab</span></span>
                <span class="vbr-menu-meta">Alt+T</span>
              </button>
              <button type="button" class="vbr-menu-item" id="vbr-menu-incognito" role="menuitem">
                <span class="vbr-menu-item-left">${getUiIconSvg('incognito', { size: 13 })}<span>New Incognito Window</span></span>
                <span class="vbr-menu-meta">Alt+Shift+N</span>
              </button>
              <button type="button" class="vbr-menu-item" id="vbr-menu-popout" role="menuitem">
                <span class="vbr-menu-item-left">${getUiIconSvg('arrow-up-right', { size: 13 })}<span>Open in New Tab</span></span>
              </button>
              <div class="vbr-menu-sep"></div>
              <button type="button" class="vbr-menu-item" id="vbr-menu-compat" role="menuitem">
                <span class="vbr-menu-item-left">${getUiIconSvg('globe', { size: 13 })}<span>Compatibility View</span></span>
                <span class="vbr-menu-meta" id="vbr-menu-compat-state">ON</span>
              </button>
              <button type="button" class="vbr-menu-item" id="vbr-menu-server" role="menuitem" ${lockedToSecondary ? 'disabled' : ''}>
                <span class="vbr-menu-item-left">${getUiIconSvg('swap', { size: 13 })}<span>Web Server</span></span>
                <span class="vbr-menu-meta" id="vbr-menu-server-state">${lockedToSecondary ? 'Secondary (Locked)' : getWebOriginLabel(defaultWebOrigin)}</span>
              </button>
              <button type="button" class="vbr-menu-item" id="vbr-menu-devtools" role="menuitem">
                <span class="vbr-menu-item-left">${getUiIconSvg('code', { size: 13 })}<span>Developer Tools</span></span>
                <span class="vbr-menu-meta">Alt+Shift+I</span>
              </button>
              <div class="vbr-menu-sep"></div>
              <button type="button" class="vbr-menu-item" id="vbr-menu-shortcuts" role="menuitem">
                <span class="vbr-menu-item-left">${getUiIconSvg('keyboard', { size: 13 })}<span>Keyboard Shortcuts</span></span>
                <span class="vbr-menu-meta">Alt+/</span>
              </button>
              <button type="button" class="vbr-menu-item" id="vbr-menu-help" role="menuitem">
                <span class="vbr-menu-item-left">${getUiIconSvg('help', { size: 13 })}<span>Browser Guide</span></span>
              </button>
            </div>
          </div>
        </div>

        <!-- Bookmarks Bar -->
        <div class="browser-bookmarks-bar">
          ${BOOKMARKS.map(bm => `
            <button class="browser-bm-btn" data-url="${bm.url}">
              <span style="display:inline-flex;align-items:center;">${renderBmIcon(bm, 13)}</span>
              <span>${bm.name}</span>
            </button>
          `).join('')}
        </div>

        <!-- Progress Loading Indicator -->
        <div id="browser-loading-bar" style="position:absolute; top:84px; left:0; width:0%; height:2px; background:linear-gradient(90deg, var(--vault-accent-primary, #8b5cf6), var(--vault-accent-light, #a78bfa)); z-index:15; transition:width 200ms ease, opacity 200ms ease; opacity:0; pointer-events:none;"></div>

        <!-- Connection Notice Banner -->
        <div id="browser-status-banner" style="display:none; align-items:center; justify-content:space-between; gap:10px; padding:6px 14px; background:rgba(30, 41, 59, 0.94); color:#f8fafc; font-size:12px; z-index:14; position:relative; border-bottom:1px solid rgba(255,255,255,0.12);">
          <span style="display:inline-flex;align-items:center;gap:6px;">${getUiIconSvg('alert-triangle', { size: 14 })}<span id="status-banner-text">This page is taking longer than usual to respond.</span></span>
          <div style="display:flex; gap:6px;">
            <button id="status-btn-toggle" style="padding:3px 8px; border-radius:5px; border:none; background:#fff; color:#0f172a; font-weight:700; cursor:pointer;">Try Direct View</button>
            <button id="status-btn-popout" style="padding:3px 8px; border-radius:5px; border:1px solid rgba(255,255,255,0.35); background:transparent; color:#fff; cursor:pointer;">Open in New Tab</button>
            <button id="status-btn-retry" style="padding:3px 8px; border-radius:5px; border:1px solid rgba(255,255,255,0.35); background:transparent; color:#fff; cursor:pointer;">Reload</button>
            <button id="status-btn-dismiss" style="background:none; border:none; color:#fff; font-size:16px; cursor:pointer; padding:0 4px;">×</button>
          </div>
        </div>

        <!-- Browser View Area: Minimalist New Tab + per-tab iframes + Dockable DevTools -->
        <div id="browser-workspace" class="vdt-workspace">
        <div id="browser-viewport" style="flex:1; min-width:0; min-height:0; position:relative; overflow:hidden; background:var(--vault-bg-primary, #09090f);">
          <!-- Loading Quip Toast -->
          <div id="browser-quip-toast" class="browser-quip-toast" aria-live="polite">
            <span class="browser-quip-dot"></span>
            <span id="browser-quip-text">Loading web page...</span>
          </div>

          <!-- Compatibility Bridge Loading Screen (prevents cover flash during handshake) -->
          <div id="browser-bridge-loader" class="vbr-bridge-loader" aria-live="polite">
            <div class="vbr-bridge-ring" aria-hidden="true"></div>
            <div id="browser-bridge-title" class="vbr-bridge-title">Loading page...</div>
            <div id="browser-bridge-sub" class="vbr-bridge-sub">Connecting to page...</div>
          </div>

          <!-- New Tab Hero (Standard or Private Incognito) -->
          <div id="browser-home" class="vbr-home">
            <div class="vbr-home-inner">
              ${isIncognito ? `
                <div class="vbr-incog-emblem" aria-hidden="true">${getUiIconSvg('incognito', { size: 28 })}</div>
                <h2 class="vbr-incog-title">You are in Incognito</h2>
                <p id="vbr-quip" class="vbr-quip" role="button" tabindex="0" title="Click for a fresh quote"></p>

                <!-- Centered Private Search Bar + Engine Switcher -->
                <div class="vbr-search-wrap" style="margin-bottom:26px;">
                  <form id="home-search-form" class="vbr-search-form">
                    <button type="button" id="vbr-engine-btn" class="vbr-engine-btn" aria-haspopup="listbox" aria-expanded="false" title="Switch search engine">
                      <span id="vbr-engine-icon" style="display:inline-flex;align-items:center;">${getUiIconSvg(engine.icon, { size: 13 })}</span>
                      <span id="vbr-engine-label">${escapeHtml(engine.short)}</span>
                      <span class="vbr-engine-caret" aria-hidden="true">▾</span>
                    </button>
                    <input type="text" id="home-search-input" class="vbr-search-input" autocomplete="off" placeholder="Search privately with ${escapeHtml(engine.name)} or type a URL...">
                    <button type="submit" class="vbr-search-submit" aria-label="Search">
                      ${getUiIconSvg('search', { size: 14 })}
                    </button>
                  </form>
                  <div id="vbr-engine-menu" class="vbr-engine-menu" role="listbox" aria-label="Search engines"></div>
                </div>

                <!-- Private Mode Summary -->
                <div class="vbr-incog-grid">
                  <div class="vbr-incog-card">
                    <h3>VaultOS will not save</h3>
                    <ul>
                      <li>Recently Visited sites or closed-tab history</li>
                      <li>Your browsing activity on Vault Hub live presence</li>
                      <li>This window when Restore Open Windows runs</li>
                    </ul>
                  </div>
                  <div class="vbr-incog-card">
                    <h3>Active privacy defaults</h3>
                    <ul>
                      <li>Search starts on DuckDuckGo with temporary session settings</li>
                      <li>Engine picks stay temporary for this window only</li>
                      <li>Websites you sign into can still recognize your account</li>
                    </ul>
                  </div>
                </div>
              ` : `
                <div id="vbr-clock" class="vbr-clock">00:00</div>
                <div id="vbr-greeting" class="vbr-greeting"></div>
                <p id="vbr-quip" class="vbr-quip" role="button" tabindex="0" title="Click for a fresh quote"></p>

                <!-- Centered Search Bar + Engine Switcher -->
                <div class="vbr-search-wrap">
                  <form id="home-search-form" class="vbr-search-form">
                    <button type="button" id="vbr-engine-btn" class="vbr-engine-btn" aria-haspopup="listbox" aria-expanded="false" title="Switch search engine">
                      <span id="vbr-engine-icon" style="display:inline-flex;align-items:center;">${getUiIconSvg(engine.icon, { size: 13 })}</span>
                      <span id="vbr-engine-label">${escapeHtml(engine.short)}</span>
                      <span class="vbr-engine-caret" aria-hidden="true">▾</span>
                    </button>
                    <input type="text" id="home-search-input" class="vbr-search-input" autocomplete="off" placeholder="Search ${escapeHtml(engine.name)} or type a URL...">
                    <button type="submit" class="vbr-search-submit" aria-label="Search">
                      ${getUiIconSvg('search', { size: 14 })}
                    </button>
                  </form>
                  <div id="vbr-engine-menu" class="vbr-engine-menu" role="listbox" aria-label="Search engines"></div>
                </div>

                <!-- Editable Speed Dial -->
                <section class="vbr-section" aria-label="Speed Dial">
                  <div class="vbr-section-head">
                    <span class="vbr-section-label">Speed Dial</span>
                    <button type="button" id="vbr-dial-reset" class="vbr-text-btn" style="display:none;">Reset</button>
                  </div>
                  <div id="vbr-dial-grid" class="vbr-dial-grid"></div>
                </section>

                <!-- Recently Visited Strip (hidden when empty) -->
                <section id="vbr-recent-section" class="vbr-section" aria-label="Recently Visited" style="display:none; margin-bottom:0;">
                  <div class="vbr-section-head">
                    <span class="vbr-section-label">Recently Visited</span>
                    <button type="button" id="vbr-recent-clear" class="vbr-text-btn">Clear</button>
                  </div>
                  <div id="vbr-recent-row" class="vbr-recent-row"></div>
                </section>
              `}
            </div>
          </div>
        </div>
        </div>
      </div>
    `;

    // Hook WindowFrame's actual drag region and traffic lights
    window.setTimeout(() => {
      const osWindow = containerEl.closest('.vault-window');
      if (!osWindow || !containerEl.isConnected) return;

      const nativeTitlebar = osWindow.querySelector('.window-titlebar');
      if (!nativeTitlebar) return;

      const nativeClose = nativeTitlebar.querySelector('.btn-close');
      const nativeMin = nativeTitlebar.querySelector('.btn-minimize');
      const nativeMax = nativeTitlebar.querySelector('.btn-maximize');
      const nativeDragRegion = nativeTitlebar.querySelector('.window-drag-region');
      const browserTitlebar = containerEl.querySelector('.browser-tabs-bar');

      if (nativeClose && nativeMin && nativeMax && nativeDragRegion && browserTitlebar) {
        browserTitlebar.style.position = 'relative';
        nativeDragRegion.style.position = 'absolute';
        nativeDragRegion.style.inset = '0';
        nativeDragRegion.style.zIndex = '0';
        browserTitlebar.prepend(nativeDragRegion);

        [
          containerEl.querySelector('#browser-mac-controls'),
          containerEl.querySelector('#tab-headers-container'),
          containerEl.querySelector('#browser-add-tab-btn'),
          containerEl.querySelector('#browser-incognito-tag')
        ].forEach(el => {
          if (!el) return;
          el.style.position = 'relative';
          el.style.zIndex = '1';
        });

        nativeTitlebar.style.display = 'none';

        browserTitlebar.addEventListener('dblclick', (event) => {
          if (event.target.closest('button, #tab-headers-container')) return;
          nativeMax.click();
        });
      }

      [
        [containerEl.querySelector('#browser-mac-close'), nativeClose],
        [containerEl.querySelector('#browser-mac-min'), nativeMin],
        [containerEl.querySelector('#browser-mac-max'), nativeMax]
      ].forEach(([custom, native]) => {
        if (!custom || !native) return;
        custom.addEventListener('pointerdown', (e) => e.stopPropagation());
        custom.addEventListener('mousedown', (e) => e.stopPropagation());
        custom.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          native.click();
        });
      });
    }, 0);

    const tabHeadersContainer = containerEl.querySelector('#tab-headers-container');
    const urlInput = containerEl.querySelector('#browser-url-input');
    const urlClear = containerEl.querySelector('#browser-url-clear');
    const sslIcon = containerEl.querySelector('#browser-ssl-icon');
    const viewport = containerEl.querySelector('#browser-viewport');
    const homeEl = containerEl.querySelector('#browser-home');
    const backBtn = containerEl.querySelector('#browser-back-btn');
    const fwdBtn = containerEl.querySelector('#browser-fwd-btn');
    const reloadBtn = containerEl.querySelector('#browser-reload-btn');
    const homeBtn = containerEl.querySelector('#browser-home-btn');
    const pinBtn = containerEl.querySelector('#browser-pin-btn');
    const devToolsBtn = containerEl.querySelector('#browser-devtools-btn');
    const browserWorkspaceEl = containerEl.querySelector('#browser-workspace');
    const moreBtn = containerEl.querySelector('#browser-more-btn');
    const moreMenu = containerEl.querySelector('#browser-more-menu');
    const menuNewTabBtn = containerEl.querySelector('#vbr-menu-newtab');
    const menuIncognitoBtn = containerEl.querySelector('#vbr-menu-incognito');
    const menuPopoutBtn = containerEl.querySelector('#vbr-menu-popout');
    const menuCompatBtn = containerEl.querySelector('#vbr-menu-compat');
    const menuCompatState = containerEl.querySelector('#vbr-menu-compat-state');
    const menuServerBtn = containerEl.querySelector('#vbr-menu-server');
    const menuServerState = containerEl.querySelector('#vbr-menu-server-state');
    const menuDevToolsBtn = containerEl.querySelector('#vbr-menu-devtools');
    const menuShortcutsBtn = containerEl.querySelector('#vbr-menu-shortcuts');
    const menuHelpBtn = containerEl.querySelector('#vbr-menu-help');
    const addTabBtn = containerEl.querySelector('#browser-add-tab-btn');
    const loadingBar = containerEl.querySelector('#browser-loading-bar');
    const statusBanner = containerEl.querySelector('#browser-status-banner');
    const statusBannerText = containerEl.querySelector('#status-banner-text');
    const statusToggleBtn = containerEl.querySelector('#status-btn-toggle');
    const bridgeLoaderEl = containerEl.querySelector('#browser-bridge-loader');
    const bridgeLoaderTitleEl = containerEl.querySelector('#browser-bridge-title');
    const bridgeLoaderSubEl = containerEl.querySelector('#browser-bridge-sub');

    // New Tab Hero elements
    const homeClockEl = containerEl.querySelector('#vbr-clock');
    const homeGreetingEl = containerEl.querySelector('#vbr-greeting');
    const homeQuipEl = containerEl.querySelector('#vbr-quip');
    const homeSearchForm = containerEl.querySelector('#home-search-form');
    const homeSearchInput = containerEl.querySelector('#home-search-input');
    const engineBtn = containerEl.querySelector('#vbr-engine-btn');
    const engineIconEl = containerEl.querySelector('#vbr-engine-icon');
    const engineLabelEl = containerEl.querySelector('#vbr-engine-label');
    const engineMenuEl = containerEl.querySelector('#vbr-engine-menu');
    const dialGridEl = containerEl.querySelector('#vbr-dial-grid');
    const dialResetBtn = containerEl.querySelector('#vbr-dial-reset');
    const recentSectionEl = containerEl.querySelector('#vbr-recent-section');
    const recentRowEl = containerEl.querySelector('#vbr-recent-row');
    const recentClearBtn = containerEl.querySelector('#vbr-recent-clear');

    const getActiveTab = () => tabs.find(t => t.id === activeTabId) || tabs[0];
    const isHomeUrl = (url) => url === 'about:home' || url === 'vault:hub' || url === 'vault:games';
    const hostOf = (url) => {
      try { return new URL(url).hostname.replace(/^www\./i, '') || url; } catch { return url; }
    };
    const isHttpUrl = (url) => {
      try {
        const parsed = new URL(url);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    };

    const syncDevToolsButton = (openState) => {
      if (!devToolsBtn) return;
      const open = typeof openState === 'boolean' ? openState : devTools.isOpen();
      devToolsBtn.setAttribute('aria-pressed', String(open));
      devToolsBtn.style.borderColor = open ? 'var(--vault-accent-border, rgba(139,92,246,0.55))' : '';
      devToolsBtn.style.color = open ? 'var(--vault-accent-light, #c4b5fd)' : '';
    };

    const devTools = mountBrowserDevTools({
      workspaceEl: browserWorkspaceEl,
      getActiveTab,
      isHomeUrl,
      onOpenChange: syncDevToolsButton
    });

    const toggleDevToolsDrawer = () => {
      devTools.toggle();
    };

    // ---- New Tab Live Clock, Greeting & Clickable Quip -----------------------
    const updateHomeClock = () => {
      if (!homeClockEl || !homeGreetingEl) return;
      const now = new Date();
      const use24 = Boolean(settingsManager.get('clock24h'));
      homeClockEl.textContent = now.toLocaleTimeString([], {
        hour: use24 ? '2-digit' : 'numeric',
        minute: '2-digit',
        hour12: !use24
      });

      const h = now.getHours();
      const greetBase = h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 21 ? 'Good evening' : 'Good night';
      const session = Store.getState('session') || {};
      const displayName = window.AuthCore?.currentUsername || (session.isLoggedIn ? session.displayName : '');
      const greetPrefix = displayName ? `${greetBase}, ${displayName}` : greetBase;
      const dateStr = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
      homeGreetingEl.textContent = `${greetPrefix} · ${dateStr}`;
    };

    const homeQuipDeck = isIncognito ? 'incognito' : 'newTab';
    let currentNewTabQuip = getLoadingQuip(homeQuipDeck);
    let quipFadeTimer = null;
    if (homeQuipEl) {
      homeQuipEl.textContent = currentNewTabQuip;
      const shuffleHomeQuip = () => {
        clearTimeout(quipFadeTimer);
        homeQuipEl.style.opacity = '0';
        quipFadeTimer = setTimeout(() => {
          currentNewTabQuip = getLoadingQuip(homeQuipDeck, currentNewTabQuip);
          if (homeQuipEl.isConnected) {
            homeQuipEl.textContent = currentNewTabQuip;
            homeQuipEl.style.opacity = '1';
          }
        }, 135);
      };
      homeQuipEl.addEventListener('click', () => {
        soundEngine.playClick();
        shuffleHomeQuip();
      });
      homeQuipEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          soundEngine.playClick();
          shuffleHomeQuip();
        }
      });
    }

    updateHomeClock();
    const homeClockTimer = window.setInterval(updateHomeClock, 15000);
    const onAuthProfileReady = () => updateHomeClock();
    window.addEventListener('authProfileReady', onAuthProfileReady);

    const unsubSettings = Store.on('settings:changed', ({ key }) => {
      if (!containerEl.isConnected) return;
      if (key === 'clock24h' || key === null) {
        updateHomeClock();
      }
      if (key === 'seriousMode' || key === null) {
        currentNewTabQuip = getLoadingQuip(homeQuipDeck);
        if (homeQuipEl) {
          homeQuipEl.textContent = currentNewTabQuip;
          homeQuipEl.style.opacity = '1';
        }
      }
    });

    // ---- Search Engine Switcher ----------------------------------------------
    const syncEngineUI = () => {
      const eng = getActiveEngine();
      if (engineIconEl) engineIconEl.innerHTML = getUiIconSvg(eng.icon, { size: 13 });
      if (engineLabelEl) engineLabelEl.textContent = eng.short;
      if (homeSearchInput) {
        homeSearchInput.placeholder = isIncognito
          ? `Search privately with ${eng.name} or type a URL...`
          : `Search ${eng.name} or type a URL...`;
      }
      if (urlInput) {
        urlInput.placeholder = isIncognito
          ? `Search privately with ${eng.name} or type a URL...`
          : `Enter address or search with ${eng.name}...`;
      }

      if (engineMenuEl) {
        engineMenuEl.innerHTML = SEARCH_ENGINES.map(item => `
          <button type="button" class="vbr-engine-opt ${item.id === eng.id ? 'active' : ''}" data-engine-id="${item.id}" role="option" aria-selected="${item.id === eng.id}">
            <span class="vbr-engine-opt-left">
              <span style="display:inline-flex;align-items:center;">${getUiIconSvg(item.icon, { size: 13 })}</span>
              <span>${escapeHtml(item.name)}</span>
            </span>
            ${item.id === eng.id ? '<span aria-hidden="true">✓</span>' : ''}
          </button>
        `).join('');

        engineMenuEl.querySelectorAll('[data-engine-id]').forEach(opt => {
          opt.addEventListener('click', () => {
            activeEngineId = opt.dataset.engineId;
            if (!isIncognito) {
              try { localStorage.setItem(ENGINE_STORAGE_KEY, activeEngineId); } catch {}
            }
            soundEngine.playClick();
            engineMenuEl.classList.remove('open');
            engineBtn?.setAttribute('aria-expanded', 'false');
            syncEngineUI();
            homeSearchInput?.focus();
          });
        });
      }
    };

    const closeEngineMenu = (e) => {
      if (!engineMenuEl?.classList.contains('open')) return;
      if (e && (engineMenuEl.contains(e.target) || engineBtn?.contains(e.target))) return;
      engineMenuEl.classList.remove('open');
      engineBtn?.setAttribute('aria-expanded', 'false');
    };

    engineBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      soundEngine.playClick();
      const willOpen = !engineMenuEl.classList.contains('open');
      engineMenuEl.classList.toggle('open', willOpen);
      engineBtn.setAttribute('aria-expanded', String(willOpen));
    });
    document.addEventListener('click', closeEngineMenu);
    syncEngineUI();

    // ---- Editable Speed Dial -------------------------------------------------
    const renderDialIcon = (item) => {
      if (item.isApp && item.icon) return getAppIconSvg(item.icon, { size: 22, variant: 'glyph' });
      if (item.icon) return getUiIconSvg(item.icon, { size: 19 });
      const ch = (item.name || hostOf(item.url) || '?').trim().charAt(0).toUpperCase() || '?';
      return escapeHtml(ch);
    };

    const openAddShortcutModal = () => {
      viewport.querySelector('.vbr-modal-backdrop')?.remove();
      const backdrop = document.createElement('div');
      backdrop.className = 'vbr-modal-backdrop';
      backdrop.innerHTML = `
        <div class="vbr-modal-card" role="dialog" aria-modal="true" aria-label="Add Speed Dial Shortcut">
          <h3 class="vbr-modal-title">Add Shortcut</h3>
          <form id="vbr-add-dial-form">
            <div class="vbr-modal-field">
              <label for="vbr-dial-name-input">Name</label>
              <input id="vbr-dial-name-input" class="vbr-modal-input" type="text" maxlength="32" placeholder="e.g. Desmos" autocomplete="off">
            </div>
            <div class="vbr-modal-field">
              <label for="vbr-dial-url-input">URL</label>
              <input id="vbr-dial-url-input" class="vbr-modal-input" type="text" placeholder="https://desmos.com" autocomplete="off">
            </div>
            <div id="vbr-dial-error" class="vbr-modal-error"></div>
            <div class="vbr-modal-actions">
              <button type="button" id="vbr-dial-cancel" class="vbr-modal-btn">Cancel</button>
              <button type="submit" class="vbr-modal-btn vbr-modal-btn--primary">Add</button>
            </div>
          </form>
        </div>
      `;

      const close = () => backdrop.remove();
      backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
      backdrop.querySelector('#vbr-dial-cancel')?.addEventListener('click', close);

      const form = backdrop.querySelector('#vbr-add-dial-form');
      const nameInput = backdrop.querySelector('#vbr-dial-name-input');
      const urlField = backdrop.querySelector('#vbr-dial-url-input');
      const errorEl = backdrop.querySelector('#vbr-dial-error');

      backdrop.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          close();
        }
      });

      form?.addEventListener('submit', (e) => {
        e.preventDefault();
        let rawUrl = (urlField?.value || '').trim();
        let rawName = (nameInput?.value || '').trim();
        if (!rawUrl) {
          if (errorEl) errorEl.textContent = 'Enter a website address.';
          urlField?.focus();
          return;
        }
        if (!rawUrl.startsWith('vault:') && !/^https?:\/\//i.test(rawUrl)) {
          rawUrl = 'https://' + rawUrl;
        }
        if (!rawUrl.startsWith('vault:') && !isHttpUrl(rawUrl)) {
          if (errorEl) errorEl.textContent = 'Enter a valid http:// or https:// URL.';
          urlField?.focus();
          return;
        }
        const finalName = (rawName || hostOf(rawUrl)).slice(0, 32);
        const nextItems = [
          ...speedDialItems,
          { id: `sd-${Date.now()}`, name: finalName, url: rawUrl }
        ];
        saveSpeedDial(nextItems);
        soundEngine.playClick();
        renderSpeedDial();
        close();
      });

      viewport.appendChild(backdrop);
      nameInput?.focus();
    };

    const renderSpeedDial = () => {
      if (!dialGridEl) return;
      if (dialResetBtn) {
        dialResetBtn.style.display = isSpeedDialCustom() ? '' : 'none';
      }

      const tilesHtml = speedDialItems.map((item, idx) => `
        <div class="vbr-dial-tile" data-dial-idx="${idx}" data-url="${escapeHtml(item.url)}" role="button" tabindex="0" title="${escapeHtml(item.name)} — ${escapeHtml(item.url)}">
          <button type="button" class="vbr-dial-remove" data-remove-idx="${idx}" aria-label="Remove ${escapeHtml(item.name)}" title="Remove shortcut">×</button>
          <span class="vbr-dial-icon">${renderDialIcon(item)}</span>
          <span class="vbr-dial-name">${escapeHtml(item.name)}</span>
        </div>
      `).join('');

      const addTileHtml = speedDialItems.length < 16 ? `
        <button type="button" class="vbr-dial-tile vbr-dial-tile--add" id="vbr-dial-add-btn" title="Add shortcut">
          <span class="vbr-dial-icon">+</span>
          <span class="vbr-dial-name">Add</span>
        </button>
      ` : '';

      dialGridEl.innerHTML = tilesHtml + addTileHtml;

      dialGridEl.querySelectorAll('.vbr-dial-tile[data-url]').forEach(tile => {
        tile.addEventListener('click', (e) => {
          if (e.target.closest('.vbr-dial-remove')) return;
          navigate(tile.dataset.url);
        });
        tile.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            navigate(tile.dataset.url);
          }
        });
      });

      dialGridEl.querySelectorAll('.vbr-dial-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = Number(btn.dataset.removeIdx);
          if (!Number.isNaN(idx)) {
            const next = speedDialItems.filter((_, i) => i !== idx);
            saveSpeedDial(next);
            soundEngine.playClick();
            renderSpeedDial();
          }
        });
      });

      dialGridEl.querySelector('#vbr-dial-add-btn')?.addEventListener('click', () => {
        soundEngine.playClick();
        openAddShortcutModal();
      });
    };

    dialResetBtn?.addEventListener('click', () => {
      try { localStorage.removeItem(SPEED_DIAL_STORAGE_KEY); } catch {}
      speedDialItems = DEFAULT_SPEED_DIAL.map(item => ({ ...item }));
      soundEngine.playClick();
      renderSpeedDial();
    });

    // ---- Recently Visited Sites ----------------------------------------------
    const renderRecentSites = () => {
      if (!recentSectionEl || !recentRowEl) return;
      if (!recentSites.length) {
        recentSectionEl.style.display = 'none';
        recentRowEl.innerHTML = '';
        return;
      }
      recentSectionEl.style.display = '';
      recentRowEl.innerHTML = recentSites.map((site) => {
        const domain = hostOf(site.url);
        const label = (site.title && site.title !== 'Home' ? site.title : domain).slice(0, 28);
        const badgeChar = (domain.charAt(0) || label.charAt(0) || 'W').toUpperCase();
        return `
          <button type="button" class="vbr-recent-item" data-recent-url="${escapeHtml(site.url)}" title="${escapeHtml(site.url)}">
            <span class="vbr-recent-badge">${escapeHtml(badgeChar)}</span>
            <span class="vbr-recent-label">${escapeHtml(label)}</span>
          </button>
        `;
      }).join('');

      recentRowEl.querySelectorAll('.vbr-recent-item').forEach(btn => {
        btn.addEventListener('click', () => navigate(btn.dataset.recentUrl));
      });
    };

    const recordRecentSite = (url, title) => {
      if (isIncognito || !isHttpUrl(url)) return;
      const host = hostOf(url);
      if (!host) return;
      const cleanTitle = (title && title !== 'Home' && title !== 'New Tab') ? title.trim().slice(0, 60) : host;
      const filtered = recentSites.filter(item => hostOf(item.url).toLowerCase() !== host.toLowerCase());
      saveRecentSites([{ url, title: cleanTitle, visitedAt: Date.now() }, ...filtered]);
      renderRecentSites();
    };

    recentClearBtn?.addEventListener('click', () => {
      saveRecentSites([]);
      soundEngine.playClick();
      renderRecentSites();
    });

    renderSpeedDial();
    renderRecentSites();

    // ---- Loading Progress Bar + Loading Quip Toast ---------------------------
    const quipToast = containerEl.querySelector('#browser-quip-toast');
    const quipText = containerEl.querySelector('#browser-quip-text');
    let progressTimer = null;
    let quipHideTimer = null;
    const startLoading = () => {
      if (quipToast && quipText) {
        clearTimeout(quipHideTimer);
        quipText.textContent = getLoadingQuip('browser');
        quipToast.classList.add('visible');
        quipHideTimer = setTimeout(() => quipToast.classList.remove('visible'), 6500);
      }
      if (loadingBar) {
        loadingBar.style.opacity = '1';
        loadingBar.style.width = '30%';
        clearTimeout(progressTimer);
        progressTimer = setTimeout(() => {
          if (loadingBar) loadingBar.style.width = '75%';
        }, 300);
      }
    };

    const finishLoading = () => {
      clearTimeout(progressTimer);
      clearTimeout(quipHideTimer);
      if (quipToast) quipToast.classList.remove('visible');
      if (loadingBar) {
        loadingBar.style.width = '100%';
        setTimeout(() => {
          if (loadingBar) {
            loadingBar.style.opacity = '0';
            setTimeout(() => {
              if (loadingBar) loadingBar.style.width = '0%';
            }, 250);
          }
        }, 160);
      }
    };

    // ---- Iframe Management ---------------------------------------------------
    const ensureFrameElement = (tab) => {
      if (!tab.frameEl) {
        const el = document.createElement('iframe');
        el.allow = FRAME_ALLOW;
        el.allowFullscreen = true;
        el.referrerPolicy = 'no-referrer';
        el.setAttribute(
          'sandbox',
          'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-pointer-lock allow-modals allow-downloads'
        );
        el.style.cssText =
          'position:absolute; inset:0; width:100%; height:100%; border:none; background:var(--vault-bg-primary, #07050c); display:none;';

        el.addEventListener('load', () => {
          if (!tab.useCompatRenderer) finishLoading();

          try {
            const frameDocument = el.contentDocument;
            if (frameDocument && typeof browserKeydown === 'function') {
              frameDocument.addEventListener('keydown', browserKeydown, true);
            }
          } catch {
            // Cross-origin direct-mode iframe: its document is inaccessible.
          }
        });

        viewport.appendChild(el);
        shortcutManager.attachSameOriginFrame(el);
        tab.frameEl = el;
      }
    };

    const destroyTabBridge = (tab) => {
      if (tab?.readyTimer) {
        clearTimeout(tab.readyTimer);
        tab.readyTimer = null;
      }
      if (tab?.bridge) {
        tab.bridge.destroy();
        tab.bridge = null;
      }
    };

    const ensureTabBridge = (tab) => {
      const origin = resolveWebOrigin(tab.webOrigin);
      if (tab.bridge && tab.bridge.origin === origin) return tab.bridge;
      destroyTabBridge(tab);
      tab.bridge = createBridgeSession({
        iframe: tab.frameEl,
        origin,
        instanceId: browserInstanceId,
        onReady: () => {
          if (!containerEl.isConnected) return;
          tab.bridge?.syncShortcuts(shortcutManager.getActiveRelayCombos());
          if (tab.timer) {
            clearTimeout(tab.timer);
            tab.timer = null;
          }
          if (tab.readyTimer) clearTimeout(tab.readyTimer);
          // Brief settle window so the target frame paints before fading out the loader.
          tab.readyTimer = setTimeout(() => {
            tab.readyTimer = null;
            if (!containerEl.isConnected) return;
            tab.ready = true;
            statusBanner.style.display = 'none';
            finishLoading();
            if (tab.id === activeTabId) {
              renderViewport();
              devTools.onTabChanged();
            }
          }, 260);
        },
        onUrlChange: ({ url: nextUrl, title: nextTitle }) => {
          if (!containerEl.isConnected || !nextUrl) return;
          if (tab.readyTimer) {
            clearTimeout(tab.readyTimer);
            tab.readyTimer = null;
          }
          tab.ready = true;
          if (nextUrl !== tab.url) {
            tab.url = nextUrl;
            tab.history = tab.history.slice(0, tab.histIdx + 1);
            tab.history.push(nextUrl);
            tab.histIdx = tab.history.length - 1;
          }
          tab.title = typeof nextTitle === 'string' && nextTitle.trim()
            ? nextTitle.trim().slice(0, 120)
            : hostOf(nextUrl);

          recordRecentSite(nextUrl, tab.title);
          finishLoading();
          renderTabs();
          if (tab.id === activeTabId) {
            renderViewport();
            devTools.onTabChanged();
          }
        },
        onDevToolsMessage: (msg) => {
          if (!containerEl.isConnected) return;
          devTools.handleBridgeMessage(tab, msg);
        },
        onError: (message) => {
          if (!containerEl.isConnected) return;
          finishLoading();
          if (tab === getActiveTab()) {
            statusBannerText.textContent = `Could not load page: ${message || 'Connection interrupted'}`;
            statusToggleBtn.textContent = 'Try Direct View';
            statusBanner.style.display = 'flex';
          }
        }
      });
      return tab.bridge;
    };

    /**
     * Load a target URL in a tab's iframe according to its rendering mode.
     */
    const loadInTab = (tab, url) => {
      if (!isHttpUrl(url)) {
        showBrowserNotice('Only http:// and https:// addresses can be opened.');
        return;
      }
      ensureFrameElement(tab);
      startLoading();

      if (tab.timer) {
        clearTimeout(tab.timer);
        tab.timer = null;
      }

      if (tab.useCompatRenderer) {
        statusBanner.style.display = 'none';
        tab.webOrigin = resolveWebOrigin(tab.webOrigin);

        tab.timer = setTimeout(() => {
          if (!tab.ready && tab.useCompatRenderer && tab === getActiveTab()) {
            statusBannerText.textContent = 'This page is taking longer than usual to respond.';
            statusToggleBtn.textContent = 'Try Direct View';
            statusBanner.style.display = 'flex';
            finishLoading();
          }
        }, 8500);

        const needsFreshFrame =
          tab.frameMode !== 'compat' ||
          !tab.bridge ||
          tab.bridge.origin !== tab.webOrigin;

        if (needsFreshFrame) {
          tab.frameMode = 'compat';
          tab.ready = false;
          tab.queued = url;
          tab.loaderQuip = getLoadingQuip(isIncognito ? 'incognito' : 'browser');
          const bridge = ensureTabBridge(tab);
          bridge.go(url);
          tab.frameEl.src = getBridgeEntryUrl(tab.webOrigin);
        } else {
          tab.bridge.go(url);
        }
      } else {
        destroyTabBridge(tab);
        statusBanner.style.display = 'none';
        tab.frameMode = 'direct';
        tab.ready = false;
        tab.queued = null;
        tab.frameEl.src = url;
      }
    };

    // ---- UI Rendering --------------------------------------------------------
    const renderViewMenuState = (active) => {
      if (menuCompatState) {
        menuCompatState.textContent = active.useCompatRenderer ? 'ON' : 'OFF';
      }
      if (menuServerState) {
        menuServerState.textContent = lockedToSecondary
          ? 'Secondary (Locked)'
          : getWebOriginLabel(resolveWebOrigin(active.webOrigin));
      }
      if (menuServerBtn) {
        menuServerBtn.disabled = lockedToSecondary || !active.useCompatRenderer;
      }

      const isHome = isHomeUrl(active.url);
      const isHttps = !isHome && /^https:\/\//i.test(active.url || '');
      sslIcon.replaceChildren(createUiIconEl(isHome ? 'search' : (isHttps ? 'lock' : 'globe'), {
        size: 13,
        color: isHttps ? 'var(--vault-accent-light, #a78bfa)' : 'var(--vault-text-muted, #94a3b8)'
      }));
      sslIcon.title = isHome ? 'Search or enter URL' : (isHttps ? 'Connection is secure (HTTPS)' : 'Web page');
    };

    const renderTabs = () => {
      tabHeadersContainer.innerHTML = '';
      for (const tab of tabs) {
        const isActive = tab.id === activeTabId;
        const el = document.createElement('div');
        el.className = `browser-tab-pill${isActive ? ' is-active' : ''}`;

        const icon = document.createElement('span');
        icon.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;flex:none;';
        icon.appendChild(createUiIconEl(
          isHomeUrl(tab.url) ? (isIncognito ? 'incognito' : 'home') : 'globe',
          { size: 13 }
        ));

        const label = document.createElement('span');
        label.style.cssText = 'flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;';
        label.textContent = tab.title || 'New Tab';

        const close = document.createElement('button');
        close.className = 'tab-close';
        close.style.cssText = 'background:none; border:none; color:inherit; font-size:14px; cursor:pointer; padding:0 2px; opacity:0.6;';
        close.textContent = '×';
        close.onmouseenter = () => { close.style.opacity = '1'; };
        close.onmouseleave = () => { close.style.opacity = '0.6'; };

        el.append(icon, label, close);
        el.addEventListener('click', (e) => {
          if (e.target === close) {
            e.stopPropagation();
            closeTabWithRestore(tab.id);
          } else {
            switchTab(tab.id);
          }
        });

        tabHeadersContainer.appendChild(el);
      }
    };

    const renderViewport = () => {
      const active = getActiveTab();
      const home = isHomeUrl(active.url);
      urlInput.value = home ? '' : active.url;
      urlClear.style.display = urlInput.value ? 'block' : 'none';

      backBtn.disabled = active.histIdx <= 0;
      backBtn.style.opacity = backBtn.disabled ? '0.3' : '1';
      fwdBtn.disabled = active.histIdx >= active.history.length - 1;
      fwdBtn.style.opacity = fwdBtn.disabled ? '0.3' : '1';

      renderViewMenuState(active);

      homeEl.style.display = home ? 'flex' : 'none';
      if (home) {
        updateHomeClock();
        statusBanner.style.display = 'none';
      }

      for (const tab of tabs) {
        if (tab.frameEl) {
          tab.frameEl.style.display = (tab === active && !home) ? 'block' : 'none';
        }
      }

      if (bridgeLoaderEl) {
        const showBridgeLoader = !home && active.useCompatRenderer && !active.ready;
        if (showBridgeLoader) {
          if (bridgeLoaderTitleEl) {
            bridgeLoaderTitleEl.textContent = `Loading ${hostOf(active.url)}...`;
          }
          if (bridgeLoaderSubEl) {
            bridgeLoaderSubEl.textContent = active.loaderQuip || 'Connecting to page...';
          }
        }
        bridgeLoaderEl.classList.toggle('is-visible', showBridgeLoader);
      }

      if (home || isIncognito) {
        activityTracker.setWindowActivity(browserInstanceId, null);
      } else {
        activityTracker.setWindowActivity(browserInstanceId, {
          url: active.url,
          title: active.title,
          source: active.source
        });
      }
    };

    // ---- Navigation Handlers -------------------------------------------------
    const normalizeInput = (input) => {
      const url = input.trim();
      if (!url) return null;
      if (url.startsWith('about:') || url.startsWith('vault:')) return url;
      if (/^https?:\/\//i.test(url)) return url;
      if (url.includes('.') && !/\s/.test(url)) return 'https://' + url;
      return getActiveEngine().url + encodeURIComponent(url);
    };

    const navigate = (input) => {
      const raw = input.trim();
      if (!raw) return;

      if (raw === 'vault:hub') {
        AppRegistry.launch('vault-hub');
        return;
      }
      if (raw === 'vault:games') {
        AppRegistry.launch('games');
        return;
      }

      const url = normalizeInput(raw);
      if (!url) return;

      const homeTitle = isIncognito ? 'Incognito' : 'Home';
      const active = getActiveTab();
      active.url = url;
      active.source = null;
      active.title = isHomeUrl(url) ? homeTitle : hostOf(url);
      active.history = active.history.slice(0, active.histIdx + 1);
      active.history.push(url);
      active.histIdx = active.history.length - 1;

      if (!isHomeUrl(url)) {
        recordRecentSite(url, active.title);
        loadInTab(active, url);
      } else {
        finishLoading();
      }

      renderTabs();
      renderViewport();
      devTools.onTabChanged();
    };

    const switchTab = (id) => {
      activeTabId = id;
      renderTabs();
      renderViewport();
      devTools.onTabChanged();
    };

    const closeTab = (id) => {
      const tab = tabs.find(t => t.id === id);
      if (!tab) return;

      if (tab.timer) clearTimeout(tab.timer);
      destroyTabBridge(tab);
      tab.frameEl?.remove();

      if (tabs.length === 1) {
        tab.frameEl = null;
        tab.frameMode = null;
        tab.ready = false;
        tab.queued = null;
        tab.url = 'about:home';
        tab.title = isIncognito ? 'Incognito' : 'Home';
        tab.history = ['about:home'];
        tab.histIdx = 0;
      } else {
        const idx = tabs.findIndex(t => t.id === id);
        tabs = tabs.filter(t => t.id !== id);
        if (activeTabId === id) {
          activeTabId = tabs[Math.max(0, idx - 1)].id;
        }
      }
      renderTabs();
      renderViewport();
      devTools.onTabChanged();
    };

    const addTab = (url = 'about:home', title = isIncognito ? 'Incognito' : 'New Tab') => {
      const newId = nextTabId++;
      const defaultCompatState = isIncognito ? true : (getActiveTab()?.useCompatRenderer ?? true);
      tabs.push({
        id: newId,
        title,
        url,
        history: [url],
        histIdx: 0,
        frameEl: null,
        frameMode: null,
        webOrigin: resolveWebOrigin(defaultWebOrigin),
        useCompatRenderer: defaultCompatState,
        ready: false,
        queued: null,
        timer: null
      });
      if (isHomeUrl(url) && homeQuipEl) {
        currentNewTabQuip = getLoadingQuip(homeQuipDeck, currentNewTabQuip);
        homeQuipEl.textContent = currentNewTabQuip;
      }
      switchTab(newId);
      if (!isHomeUrl(url)) loadInTab(getActiveTab(), url);
    };

    // Omnibox submit & clear
    urlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') navigate(urlInput.value);
    });
    urlInput.addEventListener('input', () => {
      urlClear.style.display = urlInput.value ? 'block' : 'none';
    });
    urlClear.addEventListener('click', () => {
      urlInput.value = '';
      urlClear.style.display = 'none';
      urlInput.focus();
    });

    // Navigation buttons
    backBtn.addEventListener('click', () => {
      const active = getActiveTab();
      if (active.histIdx > 0) {
        active.histIdx--;
        active.url = active.history[active.histIdx];
        active.title = isHomeUrl(active.url) ? (isIncognito ? 'Incognito' : 'Home') : hostOf(active.url);
        if (!isHomeUrl(active.url)) loadInTab(active, active.url);
        renderTabs();
        renderViewport();
      }
    });

    fwdBtn.addEventListener('click', () => {
      const active = getActiveTab();
      if (active.histIdx < active.history.length - 1) {
        active.histIdx++;
        active.url = active.history[active.histIdx];
        active.title = isHomeUrl(active.url) ? (isIncognito ? 'Incognito' : 'Home') : hostOf(active.url);
        if (!isHomeUrl(active.url)) loadInTab(active, active.url);
        renderTabs();
        renderViewport();
      }
    });

    reloadBtn.addEventListener('click', () => {
      const active = getActiveTab();
      if (!isHomeUrl(active.url)) {
        if (active.useCompatRenderer && active.ready && active.bridge) {
          startLoading();
          active.bridge.go(active.url);
        } else {
          loadInTab(active, active.url);
        }
      }
    });

    homeBtn.addEventListener('click', () => {
      navigate('about:home');
    });

    // Overflow Menu & View Mode Handlers
    const closeMoreMenu = () => {
      moreMenu?.classList.remove('is-open');
      moreBtn?.setAttribute('aria-expanded', 'false');
    };
    const onDocClickCloseMore = (e) => {
      if (!moreMenu?.classList.contains('is-open')) return;
      if (!e.target.closest('.vbr-more-wrap')) closeMoreMenu();
    };
    document.addEventListener('click', onDocClickCloseMore);

    moreBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !moreMenu.classList.contains('is-open');
      moreMenu.classList.toggle('is-open', willOpen);
      moreBtn.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) renderViewMenuState(getActiveTab());
    });

    const toggleCompatMode = () => {
      const active = getActiveTab();
      active.useCompatRenderer = !active.useCompatRenderer;
      if (!isHomeUrl(active.url)) {
        loadInTab(active, active.url);
      }
      renderTabs();
      renderViewport();
      showBrowserNotice(
        active.useCompatRenderer
          ? 'Compatibility View enabled for this tab.'
          : 'Switched to Direct View for this tab.'
      );
    };

    menuNewTabBtn?.addEventListener('click', () => {
      closeMoreMenu();
      addTab();
    });

    menuIncognitoBtn?.addEventListener('click', () => {
      closeMoreMenu();
      soundEngine.playClick();
      AppRegistry.launch('browser', { incognito: true });
    });

    menuPopoutBtn?.addEventListener('click', () => {
      closeMoreMenu();
      const active = getActiveTab();
      if (active.url && !isHomeUrl(active.url)) {
        window.open(active.url, '_blank', 'noopener,noreferrer');
      } else {
        showBrowserNotice('Navigate to a website first, then open it in a new tab.');
      }
    });

    menuCompatBtn?.addEventListener('click', () => {
      closeMoreMenu();
      toggleCompatMode();
    });

    menuServerBtn?.addEventListener('click', () => {
      closeMoreMenu();
      if (lockedToSecondary) return;
      const active = getActiveTab();
      const nextOrigin = toggleWebOrigin(active.webOrigin);
      active.webOrigin = nextOrigin;
      defaultWebOrigin = saveDefaultWebOrigin(nextOrigin);

      if (active.useCompatRenderer && !isHomeUrl(active.url)) {
        active.frameMode = null;
        active.ready = false;
        active.queued = active.url;
        loadInTab(active, active.url);
      }
      renderViewport();
      showBrowserNotice(`Switched to the ${getWebOriginLabel(nextOrigin).toLowerCase()} web server.`);
    });

    menuDevToolsBtn?.addEventListener('click', () => {
      closeMoreMenu();
      toggleDevToolsDrawer();
    });

    devToolsBtn?.addEventListener('click', () => {
      toggleDevToolsDrawer();
    });

    menuShortcutsBtn?.addEventListener('click', () => {
      closeMoreMenu();
      showShortcutReference();
    });

    menuHelpBtn?.addEventListener('click', () => {
      closeMoreMenu();
      showBrowserGuide(true, containerEl);
    });

    // Pin current website shortcut to desktop
    pinBtn.addEventListener('click', () => {
      const active = getActiveTab();
      let parsed;
      try { parsed = new URL(active.url); } catch { parsed = null; }
      if (!parsed || !['http:', 'https:'].includes(parsed.protocol)) {
        showBrowserNotice('Open a website first, then pin it to your desktop.');
        return;
      }
      let shortcuts = [];
      try {
        const saved = JSON.parse(localStorage.getItem('vaultos_custom_shortcuts') || '[]');
        if (Array.isArray(saved)) shortcuts = saved;
      } catch {}

      const title = (active.title && active.title !== 'Home' ? active.title : parsed.hostname).trim().slice(0, 60);
      if (shortcuts.some(item => item && item.url === parsed.href && String(item.label).toLowerCase() === title.toLowerCase())) {
        showBrowserNotice('This website is already pinned to your desktop.');
        return;
      }

      const id = 'shortcut-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2));
      shortcuts.push({ id, appId: 'browser', label: title, icon: 'link', url: parsed.href });

      try {
        localStorage.setItem('vaultos_custom_shortcuts', JSON.stringify(shortcuts));
        window.dispatchEvent(new CustomEvent('vaultos:shortcuts-changed'));
        showBrowserNotice('Pinned "' + title + '" to your desktop.');
      } catch {
        showBrowserNotice('Could not save the shortcut. Browser storage may be unavailable.');
      }
    });

    function showBrowserNotice(message) {
      containerEl.querySelector('.browser-inline-notice')?.remove();
      const notice = document.createElement('div');
      notice.className = 'browser-inline-notice';
      notice.textContent = message;
      notice.style.cssText = 'position:absolute; z-index:50; top:52px; left:50%; transform:translateX(-50%); max-width:90%; padding:10px 18px; border:1px solid var(--vault-accent-border, rgba(168,85,247,.6)); border-radius:10px; background:var(--vault-popover-bg, #1e1030); color:var(--vault-text-primary, #f5f3ff); box-shadow:var(--vault-shadow-lg, 0 10px 30px rgba(0,0,0,0.45)); font-size:12.5px; text-align:center;';
      containerEl.querySelector('.browser-app-root').appendChild(notice);
      window.setTimeout(() => notice.remove(), 2600);
    }

    addTabBtn.addEventListener('click', () => addTab());

    // Connection status banner buttons
    statusToggleBtn?.addEventListener('click', () => {
      toggleCompatMode();
    });
    containerEl.querySelector('#status-btn-popout')?.addEventListener('click', () => {
      const active = getActiveTab();
      if (active.url && !isHomeUrl(active.url)) window.open(active.url, '_blank', 'noopener,noreferrer');
    });
    containerEl.querySelector('#status-btn-retry')?.addEventListener('click', () => {
      const active = getActiveTab();
      loadInTab(active, active.url);
    });
    containerEl.querySelector('#status-btn-dismiss')?.addEventListener('click', () => {
      statusBanner.style.display = 'none';
    });

    // Bookmarks bar & New Tab Search Form
    containerEl.querySelectorAll('.browser-bm-btn').forEach(btn => {
      btn.addEventListener('click', () => navigate(btn.dataset.url));
    });

    if (homeSearchForm && homeSearchInput) {
      homeSearchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        navigate(homeSearchInput.value);
      });
    }

    // ---- Built-in Customizable Bell Schedule extension -----------------------
    const bellBtn = containerEl.querySelector('#browser-bell-btn');
    containerEl.__vaultBellCleanup = mountBellExtension(containerEl, bellBtn);

    // ---- Vault Browser keyboard shortcuts ------------------------------------
    const closedTabs = [];
    const shortcutOverlayId = 'vault-browser-shortcuts-overlay';
    const isEditableTarget = (target) => {
      if (!target) return false;
      const tag = String(target.tagName || '').toLowerCase();
      return target.isContentEditable || ['input', 'textarea', 'select'].includes(tag);
    };
    const showShortcutReference = () => {
      let overlay = containerEl.querySelector('#' + shortcutOverlayId);
      if (overlay) { overlay.remove(); return; }
      overlay = document.createElement('div');
      overlay.id = shortcutOverlayId;
      overlay.style.cssText = 'position:absolute;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(4,2,10,.68);backdrop-filter:blur(8px);';
      const panel = document.createElement('div');
      panel.style.cssText = 'width:min(440px,100%);max-height:90%;overflow:auto;background:var(--vault-popover-bg, #171023);border:1px solid var(--vault-accent-border, rgba(168,85,247,.45));border-radius:14px;padding:20px;color:var(--vault-text-primary, #f5f3ff);box-shadow:var(--vault-shadow-lg, 0 20px 70px #0009);';
      panel.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px"><strong style="font-size:18px">Vault Browser Shortcuts</strong><button type="button" aria-label="Close shortcuts" style="border:0;background:var(--vault-surface-raised, #ffffff12);color:var(--vault-text-primary, #fff);border-radius:7px;padding:5px 9px;cursor:pointer">✕</button></div><div style="display:grid;grid-template-columns:1fr auto;gap:10px 16px;font-size:13px;align-items:center"><span>New tab</span><kbd>Alt + T</kbd><span>New Incognito window</span><kbd>Alt + Shift + N</kbd><span>Close tab</span><kbd>Alt + W</kbd><span>Reopen closed tab</span><kbd>Alt + Shift + T</kbd><span>Next / previous tab</span><kbd>Alt + Shift + → / ←</kbd><span>Switch to tab 1–8</span><kbd>Alt + 1–8</kbd><span>Focus address bar</span><kbd>Alt + L</kbd><span>Back / forward</span><kbd>Alt + ← / →</kbd><span>Reload</span><kbd>Alt + R</kbd><span>Home</span><kbd>Alt + H</kbd><span>Developer Tools</span><kbd>Alt + Shift + I</kbd><span>Fullscreen</span><kbd>Alt + Enter</kbd><span>Show this reference</span><kbd>Alt + /</kbd></div><p style="font-size:11px;color:var(--vault-text-muted, #b8a9d6);line-height:1.5;margin:16px 0 0">Proxied Compatibility View tabs automatically relay VaultOS shortcuts back to the OS. For external direct frames, hover the top edge to use the slim Focus-Escape Strip or customize combos in Settings.</p>';
      panel.querySelectorAll('kbd').forEach(k => { k.style.cssText = 'font:11px ui-monospace,monospace;background:var(--vault-surface-raised, #ffffff12);border:1px solid var(--vault-border-default, #ffffff20);border-radius:5px;padding:4px 7px;text-align:center;white-space:nowrap;color:var(--vault-text-primary, #fff);'; });
      panel.querySelector('button').addEventListener('click', () => overlay.remove());
      overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
      overlay.appendChild(panel);
      containerEl.appendChild(overlay);
      panel.querySelector('button').focus();
    };

    const originalCloseTab = closeTab;
    const closeTabWithRestore = (id) => {
      if (!isIncognito) {
        const tab = tabs.find(t => t.id === id);
        if (tab) closedTabs.push({ url: tab.url, title: tab.title, useCompatRenderer: tab.useCompatRenderer, webOrigin: tab.webOrigin });
      }
      originalCloseTab(id);
    };

    const reopenClosedTab = () => {
      if (isIncognito) {
        showBrowserNotice('Closed tabs are not saved in Incognito.');
        return;
      }
      const previous = closedTabs.pop();
      if (previous) {
        addTab(previous.url, previous.title || 'Reopened Tab');
        getActiveTab().useCompatRenderer = previous.useCompatRenderer;
        getActiveTab().webOrigin = resolveWebOrigin(previous.webOrigin || defaultWebOrigin);
        renderTabs();
        renderViewport();
        if (!isHomeUrl(previous.url)) loadInTab(getActiveTab(), previous.url);
      }
    };

    const toggleBrowserFullscreen = () => {
      const target = containerEl.closest('.vault-window') || containerEl;
      if (document.fullscreenElement) document.exitFullscreen?.().catch?.(() => {});
      else target.requestFullscreen?.().catch?.(() => {});
    };

    const performBack = () => backBtn.click();
    const performForward = () => fwdBtn.click();
    const browserKeydown = (e) => {
      const browserWindow = containerEl.closest('.vault-window');
      if (!containerEl.isConnected || !browserWindow || !browserWindow.classList.contains('focused')) return;
      if (e.key === 'F12' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        toggleDevToolsDrawer();
        return;
      }
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const codeKeys = {
        KeyT: 't', KeyW: 'w', KeyL: 'l', KeyR: 'r', KeyH: 'h', KeyN: 'n', KeyI: 'i',
        Digit1: '1', Digit2: '2', Digit3: '3', Digit4: '4', Digit5: '5',
        Digit6: '6', Digit7: '7', Digit8: '8', Digit9: '9',
        ArrowLeft: 'arrowleft', ArrowRight: 'arrowright', Enter: 'enter',
        Slash: '/'
      };
      const key = codeKeys[e.code] || e.key.toLowerCase();
      const editable = isEditableTarget(e.target);
      if (editable && containerEl.contains(e.target) && !(key === 'l' && !e.shiftKey) && !(key === 'n' && e.shiftKey) && !(key === 'i' && e.shiftKey)) return;
      if (document.querySelector('.vault-launcher-overlay.open')) return;
      let handled = true;
      if (key === 't' && !e.shiftKey) addTab();
      else if (key === 'n' && e.shiftKey) AppRegistry.launch('browser', { incognito: true });
      else if (key === 'w' && !e.shiftKey) closeTabWithRestore(activeTabId);
      else if (key === 't' && e.shiftKey) reopenClosedTab();
      else if (key === 'i' && e.shiftKey) toggleDevToolsDrawer();
      else if (key === 'l' && !e.shiftKey) { urlInput.focus(); urlInput.select(); }
      else if (key === 'r' && !e.shiftKey) reloadBtn.click();
      else if (key === 'h' && !e.shiftKey) homeBtn.click();
      else if (key === 'enter' && !e.shiftKey) toggleBrowserFullscreen();
      else if (key === '/') showShortcutReference();
      else if (key === 'arrowleft' && e.shiftKey) {
        const idx = tabs.findIndex(t => t.id === activeTabId);
        switchTab(tabs[(idx - 1 + tabs.length) % tabs.length].id);
      } else if (key === 'arrowright' && e.shiftKey) {
        const idx = tabs.findIndex(t => t.id === activeTabId);
        switchTab(tabs[(idx + 1) % tabs.length].id);
      } else if (/^[1-8]$/.test(key) && !e.shiftKey) {
        const tab = tabs[Number(key) - 1];
        if (tab) switchTab(tab.id);
      } else if (key === '9' && !e.shiftKey) switchTab(tabs[tabs.length - 1].id);
      else if (key === 'arrowleft' && !e.shiftKey) performBack();
      else if (key === 'arrowright' && !e.shiftKey) performForward();
      else handled = false;
      if (handled) { e.preventDefault(); e.stopPropagation(); }
    };
    document.addEventListener('keydown', browserKeydown, true);
    containerEl.__vaultBrowserKeydown = browserKeydown;

    const unsubMenuAction = Store.on('menu:action', ({ action, instanceId }) => {
      if (!containerEl.isConnected || instanceId !== browserInstanceId) return;
      if (action === 'browser:new-tab') addTab();
      else if (action === 'browser:new-incognito') AppRegistry.launch('browser', { incognito: true });
      else if (action === 'browser:close-tab') closeTabWithRestore(activeTabId);
      else if (action === 'browser:reopen-tab') reopenClosedTab();
      else if (action === 'browser:next-tab') {
        const idx = tabs.findIndex(t => t.id === activeTabId);
        switchTab(tabs[(idx + 1) % tabs.length].id);
      } else if (action === 'browser:previous-tab') {
        const idx = tabs.findIndex(t => t.id === activeTabId);
        switchTab(tabs[(idx - 1 + tabs.length) % tabs.length].id);
      } else if (action === 'browser:shortcuts') showShortcutReference();
      else if (action === 'browser:focus-address') { urlInput.focus(); urlInput.select(); }
      else if (action === 'browser:back') performBack();
      else if (action === 'browser:forward') performForward();
      else if (action === 'browser:reload') reloadBtn.click();
      else if (action === 'browser:home') homeBtn.click();
      else if (action === 'browser:fullscreen') toggleBrowserFullscreen();
      else if (action === 'browser:toggle-mode') toggleCompatMode();
      else if (action === 'browser:devtools') toggleDevToolsDrawer();
    });

    const unmountEscapeStrip = mountFocusEscapeStrip(viewport, { label: 'Vault Browser' });

    const unsubShortcutNewTab = Store.on('browser:new-tab', ({ instanceId } = {}) => {
      if (!containerEl.isConnected) return;
      if (instanceId && instanceId !== browserInstanceId) return;
      addTab();
    });

    const unsubShortcutCloseTab = Store.on('browser:close-tab', ({ instanceId } = {}) => {
      if (!containerEl.isConnected) return;
      if (instanceId && instanceId !== browserInstanceId) return;
      closeTabWithRestore(activeTabId);
    });

    const unsubShortcutDevTools = Store.on('browser:toggle-devtools', ({ instanceId } = {}) => {
      if (!containerEl.isConnected) return;
      if (instanceId && instanceId !== browserInstanceId) return;
      toggleDevToolsDrawer();
    });

    containerEl.__vaultBrowserCleanup = () => {
      unmountEscapeStrip();
      devTools.destroy();
      clearInterval(homeClockTimer);
      clearTimeout(quipFadeTimer);
      clearTimeout(progressTimer);
      clearTimeout(quipHideTimer);
      tabs.forEach((t) => {
        if (t.timer) clearTimeout(t.timer);
        destroyTabBridge(t);
      });
      window.removeEventListener('authProfileReady', onAuthProfileReady);
      document.removeEventListener('click', closeEngineMenu);
      document.removeEventListener('click', onDocClickCloseMore);
      if (typeof unsubSettings === 'function') unsubSettings();
      if (typeof unsubMenuAction === 'function') unsubMenuAction();
      if (typeof unsubShortcutNewTab === 'function') unsubShortcutNewTab();
      if (typeof unsubShortcutCloseTab === 'function') unsubShortcutCloseTab();
      if (typeof unsubShortcutDevTools === 'function') unsubShortcutDevTools();
    };

    // Initial render and boot
    renderTabs();
    renderViewport();
    if (!isHomeUrl(initialUrl)) loadInTab(getActiveTab(), initialUrl);
    renderViewport();

    // Show interactive spotlight tour once per account (Firebase-synced; skip in Incognito)
    if (!isIncognito) {
      window.setTimeout(() => {
        if (containerEl.isConnected) showBrowserGuide(false, containerEl);
      }, 420);
    }
  },

  unmount(containerEl) {
    if (containerEl.__vaultBrowserInstanceId) {
      activityTracker.clearWindowActivity(containerEl.__vaultBrowserInstanceId);
      delete containerEl.__vaultBrowserInstanceId;
    }
    if (containerEl.__vaultBrowserKeydown) {
      document.removeEventListener('keydown', containerEl.__vaultBrowserKeydown, true);
      delete containerEl.__vaultBrowserKeydown;
    }
    if (containerEl.__vaultBrowserCleanup) {
      containerEl.__vaultBrowserCleanup();
      delete containerEl.__vaultBrowserCleanup;
    }
    if (containerEl.__vaultBellCleanup) {
      containerEl.__vaultBellCleanup();
      delete containerEl.__vaultBellCleanup;
    }
    const frames = containerEl.querySelectorAll('iframe');
    frames.forEach(f => f.remove());
  }
};

export default AppManifest;