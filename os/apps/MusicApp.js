/**
 * ============================================================================
 *  MusicApp.js — Vault Music: Obsidian Glass Audio Studio for VaultOS
 * ============================================================================
 *  Flagship unified music player combining YouTube Embeds (with music.youtube.com
 *  URL normalization), SoundCloud Widget API, Resilient Live HTTPS Radio with
 *  backup relays, persistent IndexedDB Local Audio Uploads, 4-Mood Procedural
 *  Lofi Beats, 5-Band Native Web Audio EQ, Independent 4-Layer Ambient Mixer,
 *  Real-Time Spectrum/Waveform Visualizer, Sleep Timer, and Zen Mode.
 * ============================================================================
 */

import store from '../core/Store.js';
import appRegistry from '../core/AppRegistry.js';
import settingsManager from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import notificationManager from '../core/NotificationManager.js';
import musicEngine, {
  EQ_BANDS_META,
  EQ_PRESETS,
  RADIO_GENRES,
  RADIO_STATIONS,
  PROCEDURAL_BEATS,
  STARTER_COLLECTIONS
} from '../core/MusicEngine.js';
import { BG_VISUALIZER_STYLES, BG_VISUALIZER_COLOR_MODES } from '../ui/BackgroundVisualizerEngine.js';
import { getUiIconSvg } from '../ui/IconRegistry.js';

const STYLE_ID = 'vault-music-studio-styles';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTime(sec) {
  const n = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(n / 60);
  const s = n % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatBytes(bytes) {
  const b = Number(bytes) || 0;
  if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

function sourceLabel(source) {
  if (source === 'youtube') return 'YouTube';
  if (source === 'soundcloud') return 'SoundCloud';
  if (source === 'radio') return 'Live Radio';
  if (source === 'local') return 'Local File';
  if (source === 'beat') return 'Focus Beat';
  return 'Audio';
}

function renderArtworkMarkup(track, cls = 'vm-art-img') {
  const art = track?.artwork || '';
  const accent = track?.accent || '#8b5cf6';
  const fallbackSvg = `<div class="vm-art-fallback" style="background:radial-gradient(circle at 30% 25%, ${escapeHtml(accent)}55, #12121d 75%);">${getUiIconSvg('disc', { size: 28, color: 'rgba(255,255,255,0.75)' })}</div>`;
  if (!art) return fallbackSvg;
  return `<img class="${cls}" src="${escapeHtml(art)}" alt="${escapeHtml(track?.title || 'Artwork')}" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';"><div class="vm-art-fallback" style="display:none;background:radial-gradient(circle at 30% 25%, ${escapeHtml(accent)}55, #12121d 75%);">${getUiIconSvg('disc', { size: 28, color: 'rgba(255,255,255,0.75)' })}</div>`;
}

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .vm-app {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      min-height: 0;
      background: #08080c;
      color: #f4f4f8;
      font-family: var(--vault-font-sans, 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif);
      overflow: hidden;
      container-type: inline-size;
      --vm-accent: #8b5cf6;
    }
    .vm-app * { box-sizing: border-box; }

    .vm-body {
      flex: 1;
      min-height: 0;
      display: grid;
      grid-template-columns: 204px minmax(0, 1fr);
      overflow: hidden;
      position: relative;
    }

    /* Sidebar Rail */
    .vm-sidebar {
      background: #0d0d15;
      border-right: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      flex-direction: column;
      padding: 16px 12px;
      gap: 16px;
      overflow-y: auto;
    }
    .vm-brand {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 2px 8px 6px;
    }
    .vm-brand-mark {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      background: linear-gradient(145deg, rgba(244,63,94,0.28), rgba(168,85,247,0.22));
      border: 1px solid rgba(255,255,255,0.14);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fda4af;
      flex: none;
    }
    .vm-brand-title {
      font-size: 14px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: #ffffff;
    }
    .vm-nav {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .vm-nav-btn {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      padding: 8px 10px;
      border: none;
      border-radius: 8px;
      background: transparent;
      color: rgba(244, 244, 248, 0.68);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      text-align: left;
      transition: background 140ms ease, color 140ms ease;
    }
    .vm-nav-btn:hover {
      background: rgba(255, 255, 255, 0.06);
      color: #ffffff;
    }
    .vm-nav-btn.is-active {
      background: rgba(255, 255, 255, 0.1);
      color: #ffffff;
    }
    .vm-nav-btn.is-active svg { color: var(--vm-accent); }

    .vm-side-sec-label {
      padding: 6px 10px 4px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: rgba(244, 244, 248, 0.38);
    }
    .vm-side-playlists {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-height: 0;
    }
    .vm-side-pl-btn {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      width: 100%;
      padding: 6px 10px;
      border: none;
      border-radius: 7px;
      background: transparent;
      color: rgba(244, 244, 248, 0.72);
      font-size: 12.5px;
      font-weight: 500;
      cursor: pointer;
      text-align: left;
    }
    .vm-side-pl-btn:hover, .vm-side-pl-btn.is-active {
      background: rgba(255, 255, 255, 0.07);
      color: #ffffff;
    }
    .vm-side-pl-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vm-side-pl-count {
      font-size: 11px;
      color: rgba(244, 244, 248, 0.4);
      font-variant-numeric: tabular-nums;
    }

    /* Main Scroll Stage */
    .vm-main {
      position: relative;
      min-width: 0;
      min-height: 0;
      overflow-y: auto;
      padding: 22px 26px 28px;
      background: radial-gradient(ellipse 70% 42% at 22% 0%, color-mix(in srgb, var(--vm-accent) 18%, transparent), transparent 72%), #08080c;
    }

    /* Alert / Resume Banner */
    .vm-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 11px 14px;
      margin-bottom: 18px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.12);
      font-size: 12.5px;
      color: rgba(244, 244, 248, 0.9);
    }
    .vm-banner--warn {
      background: rgba(245, 158, 11, 0.1);
      border-color: rgba(245, 158, 11, 0.34);
    }
    .vm-banner-actions { display: flex; align-items: center; gap: 8px; flex: none; }

    /* Hero Now Playing Stage */
    .vm-hero {
      display: grid;
      grid-template-columns: 184px minmax(0, 1fr);
      gap: 22px;
      padding: 20px;
      border-radius: 16px;
      background: linear-gradient(135deg, rgba(255, 255, 255, 0.055), rgba(255, 255, 255, 0.02));
      border: 1px solid rgba(255, 255, 255, 0.09);
      margin-bottom: 24px;
      position: relative;
      overflow: hidden;
    }
    .vm-hero-art-wrap {
      position: relative;
      width: 184px;
      height: 184px;
      border-radius: 12px;
      overflow: hidden;
      background: #12121d;
      border: 1px solid rgba(255, 255, 255, 0.1);
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.55);
      flex: none;
    }
    .vm-art-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .vm-art-fallback {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .vm-hero-info {
      min-width: 0;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 10px;
    }
    .vm-hero-meta-line {
      font-size: 12px;
      font-weight: 600;
      color: rgba(244, 244, 248, 0.58);
      letter-spacing: 0.01em;
    }
    .vm-hero-title {
      font-size: clamp(20px, 2.4cqi, 28px);
      font-weight: 800;
      letter-spacing: -0.025em;
      line-height: 1.15;
      color: #ffffff;
      margin: 2px 0 4px;
      overflow: hidden;
      text-overflow: ellipsis;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
    }
    .vm-hero-artist {
      font-size: 14px;
      color: rgba(244, 244, 248, 0.72);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .vm-vis-wrap {
      position: relative;
      width: 100%;
      height: 62px;
      border-radius: 10px;
      background: rgba(5, 5, 10, 0.55);
      border: 1px solid rgba(255, 255, 255, 0.07);
      overflow: hidden;
    }
    .vm-vis-canvas {
      width: 100%;
      height: 100%;
      display: block;
    }
    .vm-vis-mode-btn {
      position: absolute;
      top: 6px;
      right: 8px;
      border: none;
      background: rgba(12, 12, 20, 0.78);
      color: rgba(244, 244, 248, 0.74);
      font-size: 10.5px;
      font-weight: 600;
      padding: 3px 7px;
      border-radius: 5px;
      cursor: pointer;
    }
    .vm-vis-mode-btn:hover { color: #ffffff; background: rgba(255,255,255,0.14); }

    .vm-video-slot {
      width: 100%;
      aspect-ratio: 16 / 9;
      min-height: 220px;
      max-height: 340px;
      border-radius: 12px;
      background: #050508;
      border: 1px solid rgba(255, 255, 255, 0.1);
      margin-bottom: 22px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: rgba(244, 244, 248, 0.45);
      font-size: 12.5px;
    }

    .vm-hero-actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }

    /* Buttons */
    .vm-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      height: 34px;
      padding: 0 14px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.06);
      color: #f4f4f8;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background 140ms ease, border-color 140ms ease, transform 120ms ease;
    }
    .vm-btn:hover { background: rgba(255, 255, 255, 0.12); border-color: rgba(255, 255, 255, 0.2); }
    .vm-btn:active { transform: scale(0.98); }
    .vm-btn--primary {
      background: #ffffff;
      color: #08080c;
      border-color: transparent;
    }
    .vm-btn--primary:hover { background: #e8e8f0; border-color: transparent; }
    .vm-btn--accent {
      background: var(--vm-accent);
      color: #ffffff;
      border-color: transparent;
    }
    .vm-btn--accent:hover { filter: brightness(1.1); }
    .vm-btn--sm { height: 28px; padding: 0 10px; font-size: 11.5px; }
    .vm-btn--icon { width: 32px; height: 32px; padding: 0; }
    .vm-btn.is-active {
      background: color-mix(in srgb, var(--vm-accent) 24%, rgba(255,255,255,0.08));
      border-color: color-mix(in srgb, var(--vm-accent) 55%, transparent);
      color: #ffffff;
    }

    /* Headings & Sections */
    .vm-sec-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      margin: 22px 0 12px;
    }
    .vm-sec-head:first-child { margin-top: 0; }
    .vm-sec-title {
      font-size: 17px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: #ffffff;
      margin: 0;
    }
    .vm-sec-sub {
      font-size: 12.5px;
      color: rgba(244, 244, 248, 0.56);
    }

    /* Cards Grid */
    .vm-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(172px, 1fr));
      gap: 14px;
    }
    .vm-card {
      background: rgba(255, 255, 255, 0.032);
      border: 1px solid rgba(255, 255, 255, 0.075);
      border-radius: 12px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      cursor: pointer;
      transition: background 150ms ease, border-color 150ms ease, transform 150ms ease;
    }
    .vm-card:hover {
      background: rgba(255, 255, 255, 0.065);
      border-color: rgba(255, 255, 255, 0.16);
      transform: translateY(-2px);
    }
    .vm-card.is-playing {
      border-color: color-mix(in srgb, var(--vm-accent) 65%, transparent);
      background: color-mix(in srgb, var(--vm-accent) 11%, rgba(255,255,255,0.03));
    }
    .vm-card-art {
      position: relative;
      width: 100%;
      aspect-ratio: 1 / 1;
      border-radius: 9px;
      overflow: hidden;
      background: #12121d;
    }
    .vm-card-play {
      position: absolute;
      right: 8px;
      bottom: 8px;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: none;
      background: rgba(10, 10, 16, 0.85);
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 6px 16px rgba(0,0,0,0.45);
      cursor: pointer;
    }
    .vm-card-title {
      font-size: 13.5px;
      font-weight: 700;
      color: #ffffff;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vm-card-sub {
      font-size: 11.5px;
      color: rgba(244, 244, 248, 0.58);
      overflow: hidden;
      text-overflow: ellipsis;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      line-height: 1.38;
    }

    /* Track Rows */
    .vm-list {
      display: flex;
      flex-direction: column;
      border: 1px solid rgba(255, 255, 255, 0.075);
      border-radius: 12px;
      overflow: hidden;
      background: rgba(255, 255, 255, 0.02);
    }
    .vm-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.055);
      cursor: pointer;
      transition: background 120ms ease;
    }
    .vm-row:last-child { border-bottom: none; }
    .vm-row:hover { background: rgba(255, 255, 255, 0.05); }
    .vm-row.is-active { background: color-mix(in srgb, var(--vm-accent) 14%, rgba(255,255,255,0.03)); }
    .vm-row-thumb {
      width: 40px;
      height: 40px;
      border-radius: 7px;
      overflow: hidden;
      flex: none;
      background: #141422;
    }
    .vm-row-info { min-width: 0; flex: 1; }
    .vm-row-title {
      font-size: 13px;
      font-weight: 600;
      color: #ffffff;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vm-row-sub {
      font-size: 11.5px;
      color: rgba(244, 244, 248, 0.56);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .vm-row-actions {
      display: flex;
      align-items: center;
      gap: 5px;
      flex: none;
    }

    /* Forms & Panels */
    .vm-panel {
      background: rgba(255, 255, 255, 0.032);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 14px;
      padding: 18px;
      margin-bottom: 18px;
    }
    .vm-input-row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .vm-input {
      flex: 1;
      min-width: 180px;
      height: 36px;
      padding: 0 12px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.13);
      background: rgba(6, 6, 11, 0.72);
      color: #ffffff;
      font-size: 13px;
      outline: none;
    }
    .vm-input:focus { border-color: var(--vm-accent); }
    .vm-select {
      height: 30px;
      padding: 0 8px;
      border-radius: 7px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: #12121d;
      color: #f4f4f8;
      font-size: 11.5px;
      cursor: pointer;
    }
    .vm-feedback {
      margin-top: 10px;
      font-size: 12px;
      line-height: 1.45;
      color: rgba(244, 244, 248, 0.76);
    }
    .vm-feedback.is-error { color: #fca5a5; }
    .vm-feedback.is-ok { color: #86efac; }

    /* Dropzone */
    .vm-dropzone {
      border: 1.5px dashed rgba(255, 255, 255, 0.18);
      border-radius: 14px;
      padding: 24px 18px;
      text-align: center;
      background: rgba(255, 255, 255, 0.02);
      transition: border-color 140ms ease, background 140ms ease;
      cursor: pointer;
      margin-bottom: 18px;
    }
    .vm-dropzone.is-dragover, .vm-dropzone:hover {
      border-color: var(--vm-accent);
      background: color-mix(in srgb, var(--vm-accent) 9%, transparent);
    }

    /* Filter Tabs */
    .vm-tabs {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      margin-bottom: 14px;
    }
    .vm-tab {
      height: 30px;
      padding: 0 12px;
      border-radius: 7px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: transparent;
      color: rgba(244, 244, 248, 0.7);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .vm-tab:hover { background: rgba(255, 255, 255, 0.07); color: #ffffff; }
    .vm-tab.is-active { background: #ffffff; color: #08080c; border-color: transparent; }

    /* EQ & Ambient Studio */
    .vm-studio-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
      gap: 16px;
    }
    .vm-eq-bands {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 10px;
      margin-top: 16px;
    }
    .vm-eq-col {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding: 10px 6px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.025);
      border: 1px solid rgba(255, 255, 255, 0.06);
    }
    .vm-eq-val {
      font-size: 11px;
      font-weight: 700;
      color: rgba(244, 244, 248, 0.85);
      font-variant-numeric: tabular-nums;
    }
    .vm-eq-slider {
      writing-mode: vertical-lr;
      direction: rtl;
      width: 24px;
      height: 112px;
      accent-color: var(--vm-accent);
      cursor: pointer;
    }
    .vm-eq-freq {
      font-size: 11px;
      color: rgba(244, 244, 248, 0.54);
      font-variant-numeric: tabular-nums;
    }
    .vm-amb-row {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 10px 0;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }
    .vm-amb-row:last-child { border-bottom: none; }
    .vm-amb-head {
      display: flex;
      justify-content: space-between;
      font-size: 12.5px;
      font-weight: 600;
    }
    .vm-range {
      width: 100%;
      accent-color: var(--vm-accent);
      cursor: pointer;
    }

    /* Queue Drawer */
    .vm-queue-drawer {
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      width: min(320px, 88vw);
      background: rgba(13, 13, 21, 0.97);
      border-left: 1px solid rgba(255, 255, 255, 0.1);
      backdrop-filter: blur(18px);
      display: flex;
      flex-direction: column;
      z-index: 25;
      box-shadow: -16px 0 40px rgba(0, 0, 0, 0.55);
    }
    .vm-queue-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 14px 16px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      font-weight: 700;
      font-size: 13.5px;
    }
    .vm-queue-list { flex: 1; overflow-y: auto; padding: 8px; }

    /* Bottom Transport Bar */
    .vm-transport {
      height: 76px;
      flex: none;
      background: #10101a;
      border-top: 1px solid rgba(255, 255, 255, 0.09);
      display: grid;
      grid-template-columns: minmax(160px, 1fr) minmax(240px, 1.4fr) minmax(150px, 0.9fr);
      align-items: center;
      gap: 14px;
      padding: 0 18px;
      z-index: 30;
    }
    .vm-tr-left {
      display: flex;
      align-items: center;
      gap: 11px;
      min-width: 0;
    }
    .vm-tr-thumb {
      width: 46px;
      height: 46px;
      border-radius: 8px;
      overflow: hidden;
      flex: none;
      background: #181826;
      border: 1px solid rgba(255, 255, 255, 0.09);
    }
    .vm-tr-meta { min-width: 0; flex: 1; }
    .vm-tr-title {
      font-size: 13px;
      font-weight: 700;
      color: #ffffff;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vm-tr-sub {
      font-size: 11.5px;
      color: rgba(244, 244, 248, 0.58);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .vm-tr-center {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }
    .vm-tr-controls {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .vm-icon-btn {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: none;
      background: transparent;
      color: rgba(244, 244, 248, 0.74);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: color 120ms, background 120ms, transform 120ms;
    }
    .vm-icon-btn:hover { color: #ffffff; background: rgba(255, 255, 255, 0.09); }
    .vm-icon-btn.is-active { color: var(--vm-accent); }
    .vm-play-main {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      border: none;
      background: #ffffff;
      color: #08080c;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: transform 120ms ease;
    }
    .vm-play-main:hover { transform: scale(1.05); }
    .vm-play-main:active { transform: scale(0.95); }

    .vm-progress-row {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 11px;
      color: rgba(244, 244, 248, 0.54);
      font-variant-numeric: tabular-nums;
    }
    .vm-progress-input {
      flex: 1;
      height: 4px;
      accent-color: var(--vm-accent);
      cursor: pointer;
    }

    .vm-tr-right {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
    }
    .vm-vol-slider {
      width: 78px;
      accent-color: var(--vm-accent);
      cursor: pointer;
    }

    /* Zen Mode Full-Stage Overlay */
    .vm-zen {
      position: absolute;
      inset: 0;
      z-index: 40;
      background: radial-gradient(circle at 50% 38%, color-mix(in srgb, var(--vm-accent) 26%, #0d0d16), #050508 74%);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 28px;
      gap: 20px;
      text-align: center;
    }
    .vm-zen-close {
      position: absolute;
      top: 16px;
      right: 16px;
    }
    .vm-zen-art {
      width: min(260px, 44vmin);
      height: min(260px, 44vmin);
      border-radius: 18px;
      overflow: hidden;
      box-shadow: 0 28px 70px rgba(0, 0, 0, 0.72);
      border: 1px solid rgba(255, 255, 255, 0.14);
    }
    .vm-zen-canvas {
      width: min(560px, 88%);
      height: 92px;
      display: block;
    }

    /* Container-Responsive Compact / Mobile Layout */
    @container (max-width: 720px) {
      .vm-body {
        grid-template-columns: 1fr;
        grid-template-rows: auto minmax(0, 1fr);
      }
      .vm-sidebar {
        flex-direction: row;
        align-items: center;
        padding: 8px 10px;
        gap: 6px;
        border-right: none;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        overflow-x: auto;
        overflow-y: hidden;
      }
      .vm-brand, .vm-side-sec-label, .vm-side-playlists { display: none; }
      .vm-nav { flex-direction: row; gap: 4px; }
      .vm-nav-btn { width: auto; white-space: nowrap; padding: 7px 11px; font-size: 12px; }
      .vm-main { padding: 16px 14px 20px; }
      .vm-hero { grid-template-columns: 1fr; gap: 14px; padding: 14px; }
      .vm-hero-art-wrap { width: 120px; height: 120px; }
      .vm-transport {
        height: auto;
        padding: 10px 12px;
        grid-template-columns: 1fr auto;
        grid-template-rows: auto auto;
        gap: 8px;
      }
      .vm-tr-left { grid-column: 1; grid-row: 1; }
      .vm-tr-center { grid-column: 1 / -1; grid-row: 2; }
      .vm-tr-right { grid-column: 2; grid-row: 1; }
      .vm-vol-slider { display: none; }
    }
  `;
  document.head.appendChild(style);
}

const MusicApp = {
  id: 'music',
  name: 'Vault Music',
  icon: 'music',
  category: 'Entertainment',
  description: 'Obsidian audio studio with SoundCloud, Live Radio, Local uploads, Focus Beats, 5-band EQ, real-FFT visualizer & ambient mixer.',
  defaultSize: { width: 980, height: 660 },
  minSize: { width: 340, height: 420 },
  singleton: true,

  mount(container, { instanceId }) {
    injectStyles();
    musicEngine.init();

    let activeTab = 'home'; // home | streams | radio | beats | library | studio | playlist
    let activePlaylistId = null;
    let activeRadioGenre = 'all';
    let visMode = 'bars'; // bars | wave
    let queueOpen = false;
    let zenOpen = false;
    let linkFeedback = { text: '', type: '' };
    let radioCustomFeedback = { text: '', type: '' };
    let uploadFeedback = { text: '', type: '' };
    let visRaf = 0;

    const freqData = new Uint8Array(64);
    const waveData = new Uint8Array(128);

    const root = document.createElement('div');
    root.className = 'vm-app';
    container.replaceChildren(root);

    // ── Video Dock Rect Sync (Zero-Reparent Persistent YouTube Host) ─────
    const syncVideoDock = () => {
      if (!root.isConnected) {
        musicEngine.setVideoDockRect(null, false);
        return;
      }
      const winEl = root.closest('.vault-window, .vts-window');
      const isHidden =
        !root.offsetParent ||
        (winEl && (winEl.classList.contains('minimized') || winEl.style.display === 'none'));
      if (isHidden) {
        musicEngine.setVideoDockRect(null, false);
        return;
      }
      const slot = root.querySelector('[data-vm-video-slot]');
      if (!slot) {
        musicEngine.setVideoDockRect(null, true);
        return;
      }
      const r = slot.getBoundingClientRect();
      const z = winEl ? Number(window.getComputedStyle(winEl).zIndex) || 200 : 200;
      musicEngine.setVideoDockRect(
        { left: r.left, top: r.top, width: r.width, height: r.height, zIndex: z },
        true
      );
    };

    // ── Real-Time 60fps Canvas Visualizer Loop ───────────────────────────
    const drawCanvas = (canvas, accentHex, isZen = false) => {
      if (!canvas || !canvas.isConnected) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w < 10 || h < 10) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const { active } = musicEngine.getVisualizerData(freqData, waveData);

      if (visMode === 'wave') {
        ctx.beginPath();
        const slice = w / waveData.length;
        for (let i = 0; i < waveData.length; i++) {
          const v = (waveData[i] - 128) / 128;
          const y = h / 2 + v * (h * (isZen ? 0.42 : 0.38));
          if (i === 0) ctx.moveTo(0, y);
          else ctx.lineTo(i * slice, y);
        }
        ctx.strokeStyle = active ? accentHex : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = isZen ? 2.4 : 1.9;
        ctx.stroke();
      } else {
        const count = isZen ? 48 : 36;
        const gap = 3;
        const barW = Math.max(2, (w - gap * (count - 1)) / count);
        for (let i = 0; i < count; i++) {
          const val = freqData[i] / 255;
          const barH = Math.max(3, val * (h - 8));
          const x = i * (barW + gap);
          const y = h - barH - 2;
          ctx.fillStyle = active ? accentHex : 'rgba(255,255,255,0.2)';
          ctx.globalAlpha = active ? (0.45 + val * 0.55) : 0.3;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(x, y, barW, barH, 2);
          else ctx.rect(x, y, barW, barH);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    const runVisLoop = () => {
      if (!root.isConnected) return;
      const st = musicEngine.getState();
      const accent = st.currentTrack?.accent || '#8b5cf6';
      const heroCanvas = root.querySelector('[data-vm-vis-canvas]');
      const zenCanvas = root.querySelector('[data-vm-zen-canvas]');
      if (heroCanvas) drawCanvas(heroCanvas, accent, false);
      if (zenCanvas) drawCanvas(zenCanvas, accent, true);
      visRaf = requestAnimationFrame(runVisLoop);
    };

    // ── Lightweight Live Time Updater (avoids full DOM re-render every 500ms) ──
    const updateTimeNodes = () => {
      const st = musicEngine.getState();
      const curEl = root.querySelector('[data-vm-cur-time]');
      const durEl = root.querySelector('[data-vm-dur-time]');
      const progEl = root.querySelector('[data-vm-progress]');
      const sleepBadge = root.querySelector('[data-vm-sleep-readout]');

      if (curEl) curEl.textContent = st.currentTrack?.isLive ? 'LIVE' : formatTime(st.currentTime);
      if (durEl) durEl.textContent = st.currentTrack?.isLive ? formatTime(st.currentTime) : (st.duration > 0 ? formatTime(st.duration) : '--:--');
      if (progEl && document.activeElement !== progEl) {
        if (st.currentTrack?.isLive || !st.duration) {
          progEl.max = '100';
          progEl.value = st.isPlaying ? '100' : '0';
          progEl.disabled = true;
        } else {
          progEl.disabled = false;
          progEl.max = String(Math.max(1, Math.round(st.duration)));
          progEl.value = String(Math.round(st.currentTime));
        }
      }
      if (sleepBadge && st.sleepRemainingSec > 0) {
        sleepBadge.textContent = formatTime(st.sleepRemainingSec);
      }
    };

    // ── Playlist Picker Helper ───────────────────────────────────────────
    const renderPlaylistSelectHtml = (trackId, playlists) => {
      if (!playlists.length) return '';
      return `<select class="vm-select" data-vm-add-pl="${escapeHtml(trackId)}" title="Add to custom playlist" onclick="event.stopPropagation()">
        <option value="">+ Playlist</option>
        ${playlists.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join('')}
      </select>`;
    };

    // ── Track Lookup Helper ──────────────────────────────────────────────
    const findTrackById = (id, state) => {
      const pools = [
        RADIO_STATIONS,
        PROCEDURAL_BEATS,
        state.savedLinks || [],
        state.localTracks || [],
        state.queue || []
      ];
      for (const list of pools) {
        const hit = list.find((t) => t.id === id);
        if (hit) return hit;
      }
      for (const pl of (state.playlists || [])) {
        const hit = (pl.items || []).find((t) => t.id === id);
        if (hit) return hit;
      }
      return null;
    };

    // ── Section Renderers ────────────────────────────────────────────────
    const renderHero = (st) => {
      const tr = st.currentTrack;
      const isFav = (st.favorites || []).includes(tr.id);
      const statusPart = st.isBuffering
        ? 'Connecting...'
        : (tr.source === 'radio'
          ? (st.radioStatus === 'backup' ? 'Backup Relay' : st.radioStatus === 'offline' ? 'Offline' : st.isPlaying ? 'Live' : 'Ready')
          : (st.isPlaying ? 'Playing' : 'Paused'));

      return `
        ${st.needsResume ? `
          <div class="vm-banner vm-banner--warn">
            <span>Playback paused by browser power or autoplay rules. Tap Resume to continue.</span>
            <div class="vm-banner-actions">
              <button type="button" class="vm-btn vm-btn--sm vm-btn--primary" data-vm-act="resume">Tap to Resume</button>
            </div>
          </div>
        ` : ''}
        ${st.statusMessage ? `
          <div class="vm-banner ${st.radioStatus === 'offline' ? 'vm-banner--warn' : ''}">
            <span>${escapeHtml(st.statusMessage)}</span>
            <div class="vm-banner-actions">
              ${tr.source === 'radio' ? `<button type="button" class="vm-btn vm-btn--sm" data-vm-act="retry">Retry</button><button type="button" class="vm-btn vm-btn--sm vm-btn--accent" data-vm-act="next">Next Station</button>` : ''}
            </div>
          </div>
        ` : ''}
        ${st.needsAudioSync && (st.tabCaptureSupported || st.micCaptureSupported) ? `
          <div class="vm-banner">
            <span>Real-beat visualizer is waiting for live audio on this stream. Sync Tab Audio or Mic to react strictly to the beat.</span>
            <div class="vm-banner-actions">
              ${st.tabCaptureSupported ? `<button type="button" class="vm-btn vm-btn--sm vm-btn--accent" data-vm-act="toggle-tab-capture">Sync Tab Audio</button>` : ''}
              ${st.micCaptureSupported ? `<button type="button" class="vm-btn vm-btn--sm" data-vm-act="toggle-mic-capture">Mic Beat Sync</button>` : ''}
            </div>
          </div>
        ` : ''}

        <section class="vm-hero">
          <div class="vm-hero-art-wrap">${renderArtworkMarkup(tr)}</div>
          <div class="vm-hero-info">
            <div>
              <div class="vm-hero-meta-line">${escapeHtml(sourceLabel(tr.source))} · ${escapeHtml(statusPart)}${st.audioCaptureMode === 'tab' ? ' · Tab FFT' : st.audioCaptureMode === 'mic' ? ' · Mic FFT' : ''}${st.ambientEnabled ? ' · Ambient On' : ''}${st.sleepMode !== 'off' ? ` · Sleep ${st.sleepMode === 'end' ? 'End of Track' : formatTime(st.sleepRemainingSec)}` : ''}</div>
              <h1 class="vm-hero-title">${escapeHtml(tr.title)}</h1>
              <div class="vm-hero-artist">${escapeHtml(tr.artist || 'Vault Music')}</div>
            </div>

            <div class="vm-vis-wrap">
              <canvas class="vm-vis-canvas" data-vm-vis-canvas></canvas>
              <button type="button" class="vm-vis-mode-btn" data-vm-act="toggle-vis">${visMode === 'bars' ? 'Spectrum' : 'Waveform'}</button>
            </div>

            <div class="vm-hero-actions">
              <button type="button" class="vm-btn vm-btn--primary" data-vm-act="toggle-play">
                ${getUiIconSvg(st.isPlaying ? 'pause' : 'play', { size: 14 })}
                <span>${st.isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button type="button" class="vm-btn ${isFav ? 'is-active' : ''}" data-vm-act="fav-current">
                ${getUiIconSvg(isFav ? 'heart-filled' : 'heart', { size: 14 })}
                <span>${isFav ? 'Saved' : 'Favorite'}</span>
              </button>
              <button type="button" class="vm-btn" data-vm-act="open-zen">
                ${getUiIconSvg('maximize-2', { size: 14 })}
                <span>Zen Mode</span>
              </button>
              <button type="button" class="vm-btn ${st.ambientEnabled ? 'is-active' : ''}" data-vm-act="toggle-ambient">
                ${getUiIconSvg('cloud-rain', { size: 14 })}
                <span>Ambience</span>
              </button>
              <button type="button" class="vm-btn ${settingsManager.get('bgVisualizerEnabled') ? 'is-active' : ''}" data-vm-act="toggle-bg-viz">
                ${getUiIconSvg('waveform', { size: 14 })}
                <span>${settingsManager.get('bgVisualizerEnabled') ? 'Backdrop On' : 'Backdrop'}</span>
              </button>
              ${(tr.source === 'soundcloud' || st.tabCaptureActive || st.needsAudioSync) && (st.tabCaptureSupported || st.micCaptureSupported) ? `
                <button type="button" class="vm-btn ${st.tabCaptureActive ? 'is-active' : ''}" data-vm-act="toggle-tab-capture">
                  ${getUiIconSvg('radio', { size: 14 })}
                  <span>${st.tabCaptureActive ? (st.audioCaptureMode === 'mic' ? 'Mic Sync On' : 'Tab Sync On') : 'Sync Beat'}</span>
                </button>
              ` : ''}
            </div>
          </div>
        </section>
      `;
    };

    const renderHomeView = (st) => `
      ${renderHero(st)}

      <div class="vm-sec-head">
        <h2 class="vm-sec-title">Starter Playlists</h2>
        <span class="vm-sec-sub">Instant real-beat FFT · Lofi, Hip-Hop, Synthwave, Indie, Study & Chill</span>
      </div>
      <div class="vm-grid">
        ${STARTER_COLLECTIONS.map((col) => `
          <div class="vm-card" data-vm-play-starter="${escapeHtml(col.id)}">
            <div class="vm-card-art">
              ${renderArtworkMarkup(col)}
              <button type="button" class="vm-card-play" aria-label="Play ${escapeHtml(col.name)}">${getUiIconSvg('play', { size: 14 })}</button>
            </div>
            <div>
              <div class="vm-card-title">${escapeHtml(col.name)}</div>
              <div class="vm-card-sub">${escapeHtml(col.genre)} · ${escapeHtml(col.subtitle)}</div>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="vm-sec-head">
        <h2 class="vm-sec-title">Live Beat-Ready Stations</h2>
        <button type="button" class="vm-btn vm-btn--sm" data-vm-nav="streams">Paste SoundCloud Link</button>
      </div>
      <div class="vm-list">
        ${[RADIO_STATIONS[3], RADIO_STATIONS[1], RADIO_STATIONS[0], RADIO_STATIONS[9]].map((item) => `
          <div class="vm-row ${st.currentTrack?.id === item.id ? 'is-active' : ''}" data-vm-play-id="${escapeHtml(item.id)}">
            <div class="vm-row-thumb">${renderArtworkMarkup(item)}</div>
            <div class="vm-row-info">
              <div class="vm-row-title">${escapeHtml(item.title)}</div>
              <div class="vm-row-sub">${escapeHtml(item.artist)}</div>
            </div>
            <div class="vm-row-actions">
              ${renderPlaylistSelectHtml(item.id, st.playlists)}
              <button type="button" class="vm-btn vm-btn--sm" data-vm-queue-id="${escapeHtml(item.id)}">Queue</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    const renderStreamsView = (st) => {
      const externalSaved = (st.savedLinks || []).filter((t) => t.source === 'soundcloud');
      return `
        <div class="vm-sec-head">
          <h2 class="vm-sec-title">SoundCloud</h2>
          <span class="vm-sec-sub">Paste any SoundCloud track or playlist link</span>
        </div>

        <div class="vm-panel">
          <form class="vm-input-row" data-vm-link-form>
            <input class="vm-input" name="url" type="url" placeholder="https://soundcloud.com/artist/track-name" required />
            <input class="vm-input" name="title" type="text" placeholder="Optional custom title" style="max-width:210px;" />
            <button type="submit" class="vm-btn vm-btn--accent">Add & Play</button>
          </form>
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-top:12px;">
            <span style="font-size:11.5px;color:rgba(244,244,248,0.52);">SoundCloud tracks play seamlessly in the background. Click Sync Beat (Tab Audio or Mic) for real-time wallpaper reactivity.</span>
            <div style="display:flex;gap:8px;">
              <button type="button" class="vm-btn vm-btn--sm" data-vm-open-browser="https://soundcloud.com">
                ${getUiIconSvg('external', { size: 12 })}
                <span>Open SoundCloud</span>
              </button>
            </div>
          </div>
          ${linkFeedback.text ? `<div class="vm-feedback ${linkFeedback.type === 'error' ? 'is-error' : 'is-ok'}">${escapeHtml(linkFeedback.text)}</div>` : ''}
        </div>

        <div class="vm-sec-head">
          <h2 class="vm-sec-title">Saved SoundCloud Links</h2>
          <span class="vm-sec-sub">${externalSaved.length} synced to Vault account</span>
        </div>
        ${externalSaved.length ? `
          <div class="vm-list">
            ${externalSaved.map((item) => `
              <div class="vm-row ${st.currentTrack?.id === item.id ? 'is-active' : ''}" data-vm-play-id="${escapeHtml(item.id)}">
                <div class="vm-row-thumb">${renderArtworkMarkup(item)}</div>
                <div class="vm-row-info">
                  <div class="vm-row-title">${escapeHtml(item.title)}</div>
                  <div class="vm-row-sub">${escapeHtml(sourceLabel(item.source))} · ${escapeHtml(item.artist || item.url)}</div>
                </div>
                <div class="vm-row-actions">
                  ${renderPlaylistSelectHtml(item.id, st.playlists)}
                  <button type="button" class="vm-btn vm-btn--sm" data-vm-queue-id="${escapeHtml(item.id)}">Queue</button>
                  <button type="button" class="vm-btn vm-btn--sm vm-btn--icon" data-vm-del-link="${escapeHtml(item.id)}" title="Remove">${getUiIconSvg('trash', { size: 13 })}</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="vm-panel" style="text-align:center;color:rgba(244,244,248,0.58);font-size:13px;">
            No saved SoundCloud links yet. Paste any track or playlist link above to play and sync it to your library.
          </div>
        `}
      `;
    };

    const renderRadioView = (st) => {
      const customStations = (st.savedLinks || []).filter((t) => t.source === 'radio');
      const allStations = [...customStations, ...RADIO_STATIONS];
      const filtered = activeRadioGenre === 'all'
        ? allStations
        : allStations.filter((s) => (s.genre || 'lofi') === activeRadioGenre);

      return `
        <div class="vm-sec-head">
          <h2 class="vm-sec-title">Live Internet Radio</h2>
          <span class="vm-sec-sub">Automatic backup relay failover · 7s health watchdog</span>
        </div>

        <div class="vm-tabs">
          ${RADIO_GENRES.map((g) => `
            <button type="button" class="vm-tab ${activeRadioGenre === g.id ? 'is-active' : ''}" data-vm-radio-genre="${escapeHtml(g.id)}">${escapeHtml(g.label)}</button>
          `).join('')}
        </div>

        <div class="vm-grid">
          ${filtered.map((station) => {
            const active = st.currentTrack?.id === station.id;
            const statusText = active
              ? (st.radioStatus === 'live' ? 'Live' : st.radioStatus === 'backup' ? 'Backup Relay' : st.radioStatus === 'offline' ? 'Offline' : 'Connecting...')
              : station.artist;
            return `
              <div class="vm-card ${active ? 'is-playing' : ''}" data-vm-play-id="${escapeHtml(station.id)}">
                <div class="vm-card-art">
                  ${renderArtworkMarkup(station)}
                  <button type="button" class="vm-card-play" aria-label="Play ${escapeHtml(station.title)}">
                    ${getUiIconSvg(active && st.isPlaying ? 'pause' : 'play', { size: 14 })}
                  </button>
                </div>
                <div>
                  <div class="vm-card-title">${escapeHtml(station.title)}</div>
                  <div class="vm-card-sub">${escapeHtml(statusText)}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="vm-sec-head">
          <h2 class="vm-sec-title">Add Custom Stream URL</h2>
          <span class="vm-sec-sub">Direct HTTPS Icecast / MP3 / AAC radio URLs</span>
        </div>
        <div class="vm-panel">
          <form class="vm-input-row" data-vm-radio-form>
            <input class="vm-input" name="name" type="text" placeholder="Station name" style="max-width:200px;" />
            <input class="vm-input" name="url" type="url" placeholder="https://ice1.somafm.com/groovesalad-128-mp3" required />
            <button type="submit" class="vm-btn vm-btn--accent">Save & Tune In</button>
          </form>
          ${radioCustomFeedback.text ? `<div class="vm-feedback ${radioCustomFeedback.type === 'error' ? 'is-error' : 'is-ok'}">${escapeHtml(radioCustomFeedback.text)}</div>` : ''}
        </div>
      `;
    };

    const renderBeatsView = (st) => `
      <div class="vm-sec-head">
        <h2 class="vm-sec-title">Procedural Focus Beats</h2>
        <span class="vm-sec-sub">100% offline Web Audio synth grooves · Full EQ & live FFT</span>
      </div>
      <div class="vm-grid">
        ${PROCEDURAL_BEATS.map((beat) => {
          const active = st.currentTrack?.id === beat.id;
          return `
            <div class="vm-card ${active ? 'is-playing' : ''}" data-vm-play-id="${escapeHtml(beat.id)}">
              <div class="vm-card-art">
                ${renderArtworkMarkup(beat)}
                <button type="button" class="vm-card-play" aria-label="Play ${escapeHtml(beat.title)}">
                  ${getUiIconSvg(active && st.isPlaying ? 'pause' : 'play', { size: 14 })}
                </button>
              </div>
              <div>
                <div class="vm-card-title">${escapeHtml(beat.title)}</div>
                <div class="vm-card-sub" style="font-variant-numeric:tabular-nums;">${escapeHtml(beat.bpm)} BPM · ${escapeHtml(beat.artist.replace('Vault Studio · ', ''))}</div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    const renderLibraryView = (st) => {
      const local = st.localTracks || [];
      const playlists = st.playlists || [];
      const favTracks = (st.favorites || []).map((id) => findTrackById(id, st)).filter(Boolean);

      return `
        <div class="vm-sec-head">
          <h2 class="vm-sec-title">Local Audio Library</h2>
          <span class="vm-sec-sub">Stored persistently in browser IndexedDB · Full 5-Band EQ</span>
        </div>

        <div class="vm-dropzone" data-vm-dropzone>
          <input type="file" accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a" multiple style="display:none;" data-vm-file-input />
          <div style="margin-bottom:8px;color:rgba(244,244,248,0.82);">${getUiIconSvg('upload', { size: 22 })}</div>
          <div style="font-size:13.5px;font-weight:700;color:#ffffff;">Drop MP3, WAV, OGG, or FLAC files here</div>
          <div style="font-size:12px;color:rgba(244,244,248,0.54);margin-top:4px;">Or click to browse local tracks — saved offline in IndexedDB</div>
          ${uploadFeedback.text ? `<div class="vm-feedback ${uploadFeedback.type === 'error' ? 'is-error' : 'is-ok'}">${escapeHtml(uploadFeedback.text)}</div>` : ''}
        </div>

        ${local.length ? `
          <div class="vm-list" style="margin-bottom:22px;">
            ${local.map((tr) => `
              <div class="vm-row ${st.currentTrack?.id === tr.id ? 'is-active' : ''}" data-vm-play-id="${escapeHtml(tr.id)}">
                <div class="vm-row-thumb">${renderArtworkMarkup(tr)}</div>
                <div class="vm-row-info">
                  <div class="vm-row-title">${escapeHtml(tr.title)}</div>
                  <div class="vm-row-sub">${escapeHtml(tr.artist)} · ${escapeHtml(tr.formatLabel || 'AUDIO')} · ${tr.duration ? formatTime(tr.duration) : 'Local'} · ${formatBytes(tr.sizeBytes)}</div>
                </div>
                <div class="vm-row-actions">
                  ${renderPlaylistSelectHtml(tr.id, playlists)}
                  <button type="button" class="vm-btn vm-btn--sm" data-vm-queue-id="${escapeHtml(tr.id)}">Queue</button>
                  <button type="button" class="vm-btn vm-btn--sm vm-btn--icon" data-vm-del-local="${escapeHtml(tr.id)}" title="Delete local file">${getUiIconSvg('trash', { size: 13 })}</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="vm-sec-head">
          <h2 class="vm-sec-title">Custom Mixed Playlists</h2>
          <span class="vm-sec-sub">Mix SoundCloud, Local files, Focus Beats & Radio in one queue</span>
        </div>
        <div class="vm-panel">
          <form class="vm-input-row" data-vm-pl-form>
            <input class="vm-input" name="name" type="text" placeholder="New playlist name (e.g. Late Night Grind)" required />
            <input class="vm-input" name="desc" type="text" placeholder="Short vibe note (optional)" style="max-width:220px;" />
            <button type="submit" class="vm-btn vm-btn--accent">Create Playlist</button>
          </form>
        </div>

        ${playlists.length ? `
          <div class="vm-grid" style="margin-bottom:22px;">
            ${playlists.map((pl) => `
              <div class="vm-card" data-vm-open-pl="${escapeHtml(pl.id)}">
                <div class="vm-card-art">
                  ${renderArtworkMarkup({ artwork: pl.items?.[0]?.artwork || '', accent: pl.accent, title: pl.name })}
                  <button type="button" class="vm-card-play" data-vm-play-pl="${escapeHtml(pl.id)}" aria-label="Play ${escapeHtml(pl.name)}">${getUiIconSvg('play', { size: 14 })}</button>
                </div>
                <div>
                  <div class="vm-card-title">${escapeHtml(pl.name)}</div>
                  <div class="vm-card-sub" style="font-variant-numeric:tabular-nums;">${(pl.items || []).length} tracks${pl.description ? ` · ${escapeHtml(pl.description)}` : ''}</div>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${favTracks.length ? `
          <div class="vm-sec-head">
            <h2 class="vm-sec-title">Favorites</h2>
            <span class="vm-sec-sub">${favTracks.length} saved</span>
          </div>
          <div class="vm-list">
            ${favTracks.map((tr) => `
              <div class="vm-row ${st.currentTrack?.id === tr.id ? 'is-active' : ''}" data-vm-play-id="${escapeHtml(tr.id)}">
                <div class="vm-row-thumb">${renderArtworkMarkup(tr)}</div>
                <div class="vm-row-info">
                  <div class="vm-row-title">${escapeHtml(tr.title)}</div>
                  <div class="vm-row-sub">${escapeHtml(sourceLabel(tr.source))} · ${escapeHtml(tr.artist || 'Vault Music')}</div>
                </div>
                <div class="vm-row-actions">
                  <button type="button" class="vm-btn vm-btn--sm" data-vm-queue-id="${escapeHtml(tr.id)}">Queue</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      `;
    };

    const renderPlaylistDetailView = (st) => {
      const pl = (st.playlists || []).find((p) => p.id === activePlaylistId);
      if (!pl) return renderLibraryView(st);
      const items = pl.items || [];
      return `
        <div class="vm-sec-head">
          <div>
            <h2 class="vm-sec-title">${escapeHtml(pl.name)}</h2>
            <span class="vm-sec-sub">${items.length} mixed tracks${pl.description ? ` · ${escapeHtml(pl.description)}` : ''}</span>
          </div>
          <div style="display:flex;gap:8px;">
            ${items.length ? `<button type="button" class="vm-btn vm-btn--primary vm-btn--sm" data-vm-play-pl="${escapeHtml(pl.id)}">Play All</button>` : ''}
            <button type="button" class="vm-btn vm-btn--sm" data-vm-del-pl="${escapeHtml(pl.id)}">Delete Playlist</button>
          </div>
        </div>
        ${items.length ? `
          <div class="vm-list">
            ${items.map((tr) => `
              <div class="vm-row ${st.currentTrack?.id === tr.id ? 'is-active' : ''}" data-vm-play-pl-track="${escapeHtml(pl.id)}::${escapeHtml(tr.id)}">
                <div class="vm-row-thumb">${renderArtworkMarkup(tr)}</div>
                <div class="vm-row-info">
                  <div class="vm-row-title">${escapeHtml(tr.title)}</div>
                  <div class="vm-row-sub">${escapeHtml(sourceLabel(tr.source))} · ${escapeHtml(tr.artist || '')}</div>
                </div>
                <div class="vm-row-actions">
                  <button type="button" class="vm-btn vm-btn--sm vm-btn--icon" data-vm-rm-pl-track="${escapeHtml(pl.id)}::${escapeHtml(tr.id)}" title="Remove from playlist">${getUiIconSvg('close', { size: 13 })}</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="vm-panel" style="text-align:center;color:rgba(244,244,248,0.58);font-size:13px;">
            This playlist is empty. Use the "+ Playlist" selector on any SoundCloud, Local, Focus Beat, or Radio track to add songs here.
          </div>
        `}
      `;
    };

    const renderStudioView = (st) => {
      const amb = st.ambientLevels || { rain: 42, vinyl: 28, fireplace: 0, brown: 0 };
      const layers = [
        { key: 'rain', label: 'Midnight Rain', sub: 'Filtered rainfall wash' },
        { key: 'vinyl', label: 'Vinyl Crackle', sub: 'Warm analog dust & tape floor' },
        { key: 'fireplace', label: 'Fireplace Hearth', sub: 'Soft low hearth rumble & embers' },
        { key: 'brown', label: 'Deep Brown Noise', sub: 'Velvet low-frequency focus mask' }
      ];
      return `
        <div class="vm-sec-head">
          <h2 class="vm-sec-title">Sound Studio, EQ & Ambience</h2>
          <span class="vm-sec-sub">Policy-safe separation · Synced to your Vault account</span>
        </div>

        <div class="vm-studio-grid">
          <div class="vm-panel">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <div>
                <div style="font-size:14.5px;font-weight:700;color:#ffffff;">5-Band Graphic EQ</div>
                <div style="font-size:11.5px;color:rgba(244,244,248,0.54);margin-top:2px;">
                  ${st.eqApplies ? 'Active on current Web Audio stream' : 'Applies to Local files, Focus Beats & CORS Radio (SoundCloud audio stays unmodified)'}
                </div>
              </div>
            </div>

            <div class="vm-tabs" style="margin-top:12px;margin-bottom:4px;">
              ${Object.values(EQ_PRESETS).map((p) => `
                <button type="button" class="vm-tab ${st.eqPreset === p.id ? 'is-active' : ''}" data-vm-eq-preset="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>
              `).join('')}
            </div>

            <div class="vm-eq-bands">
              ${EQ_BANDS_META.map((band, idx) => {
                const g = st.eqBands[idx] || 0;
                return `
                  <div class="vm-eq-col">
                    <span class="vm-eq-val">${g > 0 ? `+${g}` : g} dB</span>
                    <input class="vm-eq-slider" type="range" min="-12" max="12" step="1" value="${g}" data-vm-eq-band="${idx}" aria-label="${band.label} EQ gain" />
                    <span class="vm-eq-freq">${band.label}</span>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="vm-panel">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
              <div>
                <div style="font-size:14.5px;font-weight:700;color:#ffffff;">Ambient Soundscape Channel</div>
                <div style="font-size:11.5px;color:rgba(244,244,248,0.54);margin-top:2px;">Independent Web Audio room ambience — runs separately from SoundCloud</div>
              </div>
              <button type="button" class="vm-btn vm-btn--sm ${st.ambientEnabled ? 'vm-btn--accent' : ''}" data-vm-act="toggle-ambient">
                ${st.ambientEnabled ? 'Active' : 'Off'}
              </button>
            </div>

            ${layers.map((layer) => `
              <div class="vm-amb-row">
                <div class="vm-amb-head">
                  <span>${layer.label} <span style="font-weight:400;color:rgba(244,244,248,0.48);">· ${layer.sub}</span></span>
                  <span style="font-variant-numeric:tabular-nums;">${amb[layer.key] || 0}%</span>
                </div>
                <input class="vm-range" type="range" min="0" max="100" value="${amb[layer.key] || 0}" data-vm-amb-layer="${layer.key}" aria-label="${layer.label} level" />
              </div>
            `).join('')}
          </div>
        </div>

        <div class="vm-panel">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
            <div>
              <div style="font-size:14.5px;font-weight:700;color:#ffffff;">Sleep Timer</div>
              <div style="font-size:12px;color:rgba(244,244,248,0.54);margin-top:2px;">
                ${st.sleepMode === 'off' ? 'Automatically pause playback and ambient soundscapes' : (st.sleepMode === 'end' ? 'Will stop cleanly at the end of the current track' : `Stopping in <strong data-vm-sleep-readout style="font-variant-numeric:tabular-nums;color:#fff;">${formatTime(st.sleepRemainingSec)}</strong>`)}
              </div>
            </div>
            <div class="vm-tabs" style="margin:0;">
              ${[
                { id: 'off', label: 'Off' },
                { id: '15', label: '15 min' },
                { id: '30', label: '30 min' },
                { id: '60', label: '60 min' },
                { id: 'end', label: 'End of Track' }
              ].map((opt) => `
                <button type="button" class="vm-tab ${st.sleepMode === opt.id ? 'is-active' : ''}" data-vm-sleep="${opt.id}">${opt.label}</button>
              `).join('')}
            </div>
          </div>
        </div>

        ${(() => {
          const bgOn = Boolean(settingsManager.get('bgVisualizerEnabled'));
          const bgStyle = settingsManager.get('bgVisualizerStyle') || 'bars';
          const bgInt = Math.max(20, Math.min(100, Math.round(Number(settingsManager.get('bgVisualizerIntensity') ?? 70) || 70)));
          const bgCol = settingsManager.get('bgVisualizerColorMode') || 'accent';
          const bgShaders = settingsManager.get('bgVisualizerReactShaders') !== false;
          const sigText = st.audioSignalMode === 'tab-fft'
            ? 'Tab Audio Real FFT'
            : (st.audioSignalMode === 'mic-fft'
              ? 'Mic Real-Beat FFT'
              : (st.audioSignalMode === 'native-fft'
                ? 'Native Real FFT'
                : (st.audioSignalMode === 'needs-capture' ? 'Waiting for Beat Sync' : 'Idle')));
          return `
            <div class="vm-sec-head" style="margin-top:22px;">
              <h2 class="vm-sec-title">Audio-Reactive Background</h2>
              <span class="vm-sec-sub">${escapeHtml(sigText)} · Real beat FFT only</span>
            </div>
            <div class="vm-panel" style="display:flex;flex-direction:column;gap:14px;">
              <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
                <div>
                  <div style="font-size:13.5px;font-weight:700;color:#fff;">Wallpaper Visualizer Layer</div>
                  <div style="font-size:12px;color:rgba(244,244,248,0.54);margin-top:2px;">Reacts strictly to real live frequencies and kick transients behind icons, widgets, and live shaders.</div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="vm-btn vm-btn--sm ${bgOn ? 'vm-btn--accent' : ''}" data-vm-act="toggle-bg-viz">
                    ${bgOn ? 'Visualizer On' : 'Enable Visualizer'}
                  </button>
                  <button type="button" class="vm-btn vm-btn--sm ${bgShaders ? 'is-active' : ''}" data-vm-act="toggle-bg-shaders">
                    ${bgShaders ? 'Shader Pulse On' : 'Shader Pulse Off'}
                  </button>
                </div>
              </div>

              <div class="vm-tabs" style="margin:0;">
                ${BG_VISUALIZER_STYLES.map((opt) => `
                  <button type="button" class="vm-tab ${bgStyle === opt.id ? 'is-active' : ''}" data-vm-bg-style="${opt.id}">${opt.name}</button>
                `).join('')}
              </div>

              <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
                <div class="vm-tabs" style="margin:0;">
                  ${BG_VISUALIZER_COLOR_MODES.map((cm) => `
                    <button type="button" class="vm-tab ${bgCol === cm.id ? 'is-active' : ''}" data-vm-bg-color="${cm.id}">${cm.label}</button>
                  `).join('')}
                </div>
                <div style="display:flex;align-items:center;gap:10px;min-width:190px;flex:1;max-width:260px;">
                  <span style="font-size:11.5px;color:rgba(244,244,248,0.62);white-space:nowrap;">Intensity</span>
                  <input class="vm-range" type="range" min="20" max="100" step="5" value="${bgInt}" data-vm-bg-intensity style="flex:1;" />
                  <span data-vm-bg-int-val style="font-size:11.5px;font-variant-numeric:tabular-nums;color:rgba(244,244,248,0.78);min-width:34px;text-align:right;">${bgInt}%</span>
                </div>
              </div>

              ${(st.tabCaptureSupported || st.micCaptureSupported) ? `
                <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);">
                  <div style="font-size:12px;color:rgba(244,244,248,0.62);flex:1;min-width:220px;">
                    ${st.audioCaptureMode === 'tab'
                      ? 'Tab Audio Capture is active — live browser audio drives real-time beat FFT (zero echo).'
                      : (st.audioCaptureMode === 'mic'
                        ? 'Mic Beat Sync is active — room audio drives real-time beat FFT (zero echo).'
                        : 'Local uploads, Focus Beats, and Live Radio use native FFT automatically. For SoundCloud or external music, use Tab Audio Capture or Mic Beat Sync.')}
                    ${st.tabCaptureError ? `<div style="color:#fda4af;margin-top:4px;">${escapeHtml(st.tabCaptureError)}</div>` : ''}
                  </div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    ${st.tabCaptureSupported ? `
                      <button type="button" class="vm-btn vm-btn--sm ${st.audioCaptureMode === 'tab' ? 'vm-btn--accent' : ''}" data-vm-act="toggle-tab-capture">
                        ${st.audioCaptureMode === 'tab' ? 'Stop Tab Sync' : 'Capture Tab Audio'}
                      </button>
                    ` : ''}
                    ${st.micCaptureSupported ? `
                      <button type="button" class="vm-btn vm-btn--sm ${st.audioCaptureMode === 'mic' ? 'vm-btn--accent' : ''}" data-vm-act="toggle-mic-capture">
                        ${st.audioCaptureMode === 'mic' ? 'Stop Mic Sync' : 'Mic Beat Sync'}
                      </button>
                    ` : ''}
                  </div>
                </div>
              ` : ''}
            </div>
          `;
        })()}
      `;
    };

    // ── Master Render ────────────────────────────────────────────────────
    const render = () => {
      const st = musicEngine.getState();
      const tr = st.currentTrack;
      root.style.setProperty('--vm-accent', tr?.accent || '#8b5cf6');

      const mainScroll = root.querySelector('.vm-main');
      const prevScrollTop = mainScroll ? mainScroll.scrollTop : 0;

      let viewHtml = '';
      if (activeTab === 'home') viewHtml = renderHomeView(st);
      else if (activeTab === 'streams') viewHtml = renderStreamsView(st);
      else if (activeTab === 'radio') viewHtml = renderRadioView(st);
      else if (activeTab === 'beats') viewHtml = renderBeatsView(st);
      else if (activeTab === 'library') viewHtml = renderLibraryView(st);
      else if (activeTab === 'studio') viewHtml = renderStudioView(st);
      else if (activeTab === 'playlist') viewHtml = renderPlaylistDetailView(st);

      const navItems = [
        { id: 'home', label: 'Home', icon: 'home' },
        { id: 'streams', label: 'SoundCloud', icon: 'link' },
        { id: 'radio', label: 'Live Radio', icon: 'radio' },
        { id: 'beats', label: 'Focus Beats', icon: 'waveform' },
        { id: 'library', label: 'Library', icon: 'list-music' },
        { id: 'studio', label: 'Sound & EQ', icon: 'sliders' }
      ];

      root.innerHTML = `
        <div class="vm-body">
          <aside class="vm-sidebar">
            <div class="vm-brand">
              <div class="vm-brand-mark">${getUiIconSvg('music', { size: 15 })}</div>
              <span class="vm-brand-title">Vault Music</span>
            </div>
            <nav class="vm-nav">
              ${navItems.map((n) => `
                <button type="button" class="vm-nav-btn ${activeTab === n.id ? 'is-active' : ''}" data-vm-nav="${n.id}">
                  ${getUiIconSvg(n.icon, { size: 15 })}
                  <span>${n.label}</span>
                </button>
              `).join('')}
            </nav>

            ${(st.playlists || []).length ? `
              <div>
                <div class="vm-side-sec-label">Playlists</div>
                <div class="vm-side-playlists">
                  ${st.playlists.map((pl) => `
                    <button type="button" class="vm-side-pl-btn ${activeTab === 'playlist' && activePlaylistId === pl.id ? 'is-active' : ''}" data-vm-open-pl="${escapeHtml(pl.id)}">
                      <span class="vm-side-pl-name">${escapeHtml(pl.name)}</span>
                      <span class="vm-side-pl-count">${(pl.items || []).length}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
            ` : ''}
          </aside>

          <main class="vm-main">
            ${viewHtml}
          </main>

          ${queueOpen ? `
            <aside class="vm-queue-drawer">
              <div class="vm-queue-head">
                <span>Up Next (${st.queue.length})</span>
                <button type="button" class="vm-icon-btn" data-vm-act="toggle-queue" aria-label="Close queue">${getUiIconSvg('close', { size: 15 })}</button>
              </div>
              <div class="vm-queue-list">
                ${st.queue.map((qItem, idx) => `
                  <div class="vm-row ${idx === st.queueIndex ? 'is-active' : ''}" data-vm-play-qidx="${idx}">
                    <div class="vm-row-thumb">${renderArtworkMarkup(qItem)}</div>
                    <div class="vm-row-info">
                      <div class="vm-row-title">${escapeHtml(qItem.title)}</div>
                      <div class="vm-row-sub">${escapeHtml(sourceLabel(qItem.source))}</div>
                    </div>
                    ${st.queue.length > 1 ? `<button type="button" class="vm-icon-btn" data-vm-rm-qidx="${idx}" title="Remove">${getUiIconSvg('close', { size: 13 })}</button>` : ''}
                  </div>
                `).join('')}
              </div>
            </aside>
          ` : ''}
        </div>

        <footer class="vm-transport">
          <div class="vm-tr-left">
            <div class="vm-tr-thumb">${renderArtworkMarkup(tr)}</div>
            <div class="vm-tr-meta">
              <div class="vm-tr-title">${escapeHtml(tr.title)}</div>
              <div class="vm-tr-sub">${escapeHtml(tr.artist || sourceLabel(tr.source))}</div>
            </div>
          </div>

          <div class="vm-tr-center">
            <div class="vm-tr-controls">
              <button type="button" class="vm-icon-btn ${st.shuffle ? 'is-active' : ''}" data-vm-act="shuffle" title="Shuffle">${getUiIconSvg('shuffle', { size: 14 })}</button>
              <button type="button" class="vm-icon-btn" data-vm-act="prev" title="Previous">${getUiIconSvg('skip-back', { size: 15 })}</button>
              <button type="button" class="vm-play-main" data-vm-act="toggle-play" title="${st.isPlaying ? 'Pause' : 'Play'}">
                ${getUiIconSvg(st.isPlaying ? 'pause' : 'play', { size: 15 })}
              </button>
              <button type="button" class="vm-icon-btn" data-vm-act="next" title="Next">${getUiIconSvg('skip-forward', { size: 15 })}</button>
              <button type="button" class="vm-icon-btn ${st.repeat !== 'off' ? 'is-active' : ''}" data-vm-act="repeat" title="Repeat: ${st.repeat}">
                ${getUiIconSvg('repeat', { size: 14 })}
              </button>
            </div>
            <div class="vm-progress-row">
              <span data-vm-cur-time>${tr.isLive ? 'LIVE' : formatTime(st.currentTime)}</span>
              <input class="vm-progress-input" type="range" min="0" max="${tr.isLive || !st.duration ? 100 : Math.max(1, Math.round(st.duration))}" value="${tr.isLive || !st.duration ? (st.isPlaying ? 100 : 0) : Math.round(st.currentTime)}" ${tr.isLive || !st.duration ? 'disabled' : ''} data-vm-progress aria-label="Playback position" />
              <span data-vm-dur-time>${tr.isLive ? formatTime(st.currentTime) : (st.duration > 0 ? formatTime(st.duration) : '--:--')}</span>
            </div>
          </div>

          <div class="vm-tr-right">
            <button type="button" class="vm-icon-btn ${queueOpen ? 'is-active' : ''}" data-vm-act="toggle-queue" title="Up Next Queue">${getUiIconSvg('list-music', { size: 15 })}</button>
            <button type="button" class="vm-icon-btn" data-vm-act="open-zen" title="Zen Mode">${getUiIconSvg('maximize-2', { size: 14 })}</button>
            <button type="button" class="vm-icon-btn" data-vm-act="mute" title="${st.muted ? 'Unmute' : 'Mute'}">${getUiIconSvg(st.muted || st.volume === 0 ? 'volume-x' : 'volume', { size: 15 })}</button>
            <input class="vm-vol-slider" type="range" min="0" max="100" value="${st.muted ? 0 : st.volume}" data-vm-volume aria-label="Music volume" />
          </div>
        </footer>

        ${zenOpen ? `
          <div class="vm-zen">
            <button type="button" class="vm-btn vm-btn--sm vm-zen-close" data-vm-act="close-zen">
              ${getUiIconSvg('minimize-2', { size: 13 })}
              <span>Exit Zen</span>
            </button>
            <div class="vm-zen-art">${renderArtworkMarkup(tr)}</div>
            <div>
              <div style="font-size:12px;color:rgba(244,244,248,0.55);margin-bottom:4px;">${escapeHtml(sourceLabel(tr.source))}${st.ambientEnabled ? ' · Ambient Soundscape Active' : ''}</div>
              <div style="font-size:24px;font-weight:800;letter-spacing:-0.025em;color:#fff;">${escapeHtml(tr.title)}</div>
              <div style="font-size:14px;color:rgba(244,244,248,0.7);margin-top:4px;">${escapeHtml(tr.artist || '')}</div>
            </div>
            <canvas class="vm-zen-canvas" data-vm-zen-canvas></canvas>
            <div class="vm-tr-controls">
              <button type="button" class="vm-icon-btn" data-vm-act="prev">${getUiIconSvg('skip-back', { size: 18 })}</button>
              <button type="button" class="vm-play-main" style="width:46px;height:46px;" data-vm-act="toggle-play">
                ${getUiIconSvg(st.isPlaying ? 'pause' : 'play', { size: 18 })}
              </button>
              <button type="button" class="vm-icon-btn" data-vm-act="next">${getUiIconSvg('skip-forward', { size: 18 })}</button>
            </div>
          </div>
        ` : ''}
      `;

      const nextScroll = root.querySelector('.vm-main');
      if (nextScroll) {
        nextScroll.scrollTop = prevScrollTop;
        nextScroll.addEventListener('scroll', syncVideoDock, { passive: true });
      }

      bindDynamicInputs();
      requestAnimationFrame(syncVideoDock);
    };

    // ── Bind Forms, File Drops & Sliders ─────────────────────────────────
    const bindDynamicInputs = () => {
      const linkForm = root.querySelector('[data-vm-link-form]');
      if (linkForm) {
        linkForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(linkForm);
          const url = String(fd.get('url') || '');
          const title = String(fd.get('title') || '');
          const res = musicEngine.saveExternalLink(url, title);
          if (res.error) {
            linkFeedback = { text: res.error, type: 'error' };
            render();
            return;
          }
          linkFeedback = {
            text: 'Saved SoundCloud link to your Vault library and started playback.',
            type: 'ok'
          };
          musicEngine.playTrack(res.track);
          render();
        });
      }

      const radioForm = root.querySelector('[data-vm-radio-form]');
      if (radioForm) {
        radioForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(radioForm);
          const res = musicEngine.saveCustomRadioStation(String(fd.get('url') || ''), String(fd.get('name') || ''));
          if (res.error) {
            radioCustomFeedback = { text: res.error, type: 'error' };
            render();
            return;
          }
          radioCustomFeedback = { text: `Added "${res.track.title}" and tuning in now.`, type: 'ok' };
          musicEngine.playTrack(res.track);
          render();
        });
      }

      const plForm = root.querySelector('[data-vm-pl-form]');
      if (plForm) {
        plForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(plForm);
          const res = musicEngine.createPlaylist(String(fd.get('name') || ''), String(fd.get('desc') || ''));
          if (!res.error && res.playlist) {
            activeTab = 'playlist';
            activePlaylistId = res.playlist.id;
            render();
          }
        });
      }

      const dropzone = root.querySelector('[data-vm-dropzone]');
      const fileInput = root.querySelector('[data-vm-file-input]');
      if (dropzone && fileInput) {
        const handleFiles = async (files) => {
          if (!files?.length) return;
          uploadFeedback = { text: `Importing ${files.length} audio file(s) into IndexedDB...`, type: 'ok' };
          render();
          const res = await musicEngine.importLocalFiles(files);
          if (res.errors.length && !res.added.length) {
            uploadFeedback = { text: res.errors[0], type: 'error' };
          } else if (res.added.length) {
            uploadFeedback = {
              text: `Imported ${res.added.length} track${res.added.length > 1 ? 's' : ''} into local IndexedDB storage.`,
              type: 'ok'
            };
          }
          render();
        };

        dropzone.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', () => handleFiles(fileInput.files));
        dropzone.addEventListener('dragover', (e) => {
          e.preventDefault();
          dropzone.classList.add('is-dragover');
        });
        dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
        dropzone.addEventListener('drop', (e) => {
          e.preventDefault();
          dropzone.classList.remove('is-dragover');
          handleFiles(e.dataTransfer?.files);
        });
      }

      // Progress scrub
      const prog = root.querySelector('[data-vm-progress]');
      if (prog) {
        prog.addEventListener('change', () => musicEngine.seek(Number(prog.value)));
      }

      // Master volume
      const vol = root.querySelector('[data-vm-volume]');
      if (vol) {
        vol.addEventListener('input', () => musicEngine.setVolume(Number(vol.value)));
      }

      // EQ sliders
      root.querySelectorAll('[data-vm-eq-band]').forEach((sl) => {
        sl.addEventListener('input', () => {
          const idx = Number(sl.dataset.vmEqBand);
          const db = Number(sl.value);
          const valSpan = sl.previousElementSibling;
          if (valSpan) valSpan.textContent = `${db > 0 ? `+${db}` : db} dB`;
          musicEngine.setEqBand(idx, db);
        });
      });

      // Ambient layer sliders
      root.querySelectorAll('[data-vm-amb-layer]').forEach((sl) => {
        sl.addEventListener('input', () => {
          const layer = sl.dataset.vmAmbLayer;
          const pct = Number(sl.value);
          const labelVal = sl.previousElementSibling?.lastElementChild;
          if (labelVal) labelVal.textContent = `${pct}%`;
          musicEngine.setAmbientLevel(layer, pct);
        });
      });

      // Background visualizer intensity slider
      const bgIntSlider = root.querySelector('[data-vm-bg-intensity]');
      if (bgIntSlider) {
        bgIntSlider.addEventListener('input', () => {
          const pct = Math.max(20, Math.min(100, Math.round(Number(bgIntSlider.value) || 70)));
          const out = root.querySelector('[data-vm-bg-int-val]');
          if (out) out.textContent = `${pct}%`;
          settingsManager.set('bgVisualizerIntensity', pct);
        });
      }

      // Add-to-playlist dropdowns
      root.querySelectorAll('[data-vm-add-pl]').forEach((sel) => {
        sel.addEventListener('change', (e) => {
          e.stopPropagation();
          const plId = sel.value;
          const trackId = sel.dataset.vmAddPl;
          if (!plId) return;
          const tr = findTrackById(trackId, musicEngine.getState());
          if (tr) {
            musicEngine.addTrackToPlaylist(plId, tr);
            notificationManager.notify({
              title: 'Added to Playlist',
              message: `Saved "${tr.title}" to your custom playlist.`,
              type: 'success',
              duration: 2400
            });
          }
          sel.value = '';
        });
      });
    };

    // ── Delegated Click Handler ──────────────────────────────────────────
    const onRootClick = async (e) => {
      const target = e.target.closest('button, [data-vm-play-starter], [data-vm-play-id], [data-vm-open-pl], [data-vm-play-pl-track], [data-vm-play-qidx]');
      if (!target) return;

      const st = musicEngine.getState();

      // Action buttons
      const act = target.dataset.vmAct;
      if (act) {
        e.stopPropagation();
        if (act === 'toggle-play') musicEngine.togglePlay();
        else if (act === 'resume') musicEngine.resume();
        else if (act === 'retry') musicEngine.retryCurrentTrack();
        else if (act === 'next') musicEngine.next();
        else if (act === 'prev') musicEngine.prev();
        else if (act === 'shuffle') musicEngine.toggleShuffle();
        else if (act === 'repeat') musicEngine.cycleRepeat();
        else if (act === 'mute') musicEngine.toggleMute();
        else if (act === 'fav-current') musicEngine.toggleFavorite(st.currentTrack?.id);
        else if (act === 'toggle-video') {
          musicEngine.toggleShowVideo();
          if (activeTab !== 'home') activeTab = 'home';
          render();
        }
        else if (act === 'toggle-vis') {
          visMode = visMode === 'bars' ? 'wave' : 'bars';
          render();
        }
        else if (act === 'toggle-ambient') musicEngine.toggleAmbientChannel();
        else if (act === 'toggle-bg-viz') {
          const next = !settingsManager.get('bgVisualizerEnabled');
          settingsManager.set('bgVisualizerEnabled', next);
          soundEngine.playToggle(next);
          render();
        }
        else if (act === 'toggle-bg-shaders') {
          const next = settingsManager.get('bgVisualizerReactShaders') === false;
          settingsManager.set('bgVisualizerReactShaders', next);
          soundEngine.playToggle(next);
          render();
        }
        else if (act === 'toggle-tab-capture') {
          soundEngine.playClick();
          await musicEngine.toggleTabAudioCapture();
          render();
        }
        else if (act === 'toggle-mic-capture') {
          soundEngine.playClick();
          await musicEngine.toggleMicAudioCapture();
          render();
        }
        else if (act === 'toggle-queue') {
          queueOpen = !queueOpen;
          render();
        }
        else if (act === 'open-zen') {
          zenOpen = true;
          render();
        }
        else if (act === 'close-zen') {
          zenOpen = false;
          render();
        }
        return;
      }

      if (target.dataset.vmBgStyle) {
        soundEngine.playClick();
        settingsManager.setMany({ bgVisualizerStyle: target.dataset.vmBgStyle, bgVisualizerEnabled: true });
        render();
        return;
      }

      if (target.dataset.vmBgColor) {
        soundEngine.playClick();
        settingsManager.set('bgVisualizerColorMode', target.dataset.vmBgColor);
        render();
        return;
      }

      if (target.dataset.vmNav) {
        soundEngine.playClick();
        activeTab = target.dataset.vmNav;
        render();
        return;
      }

      if (target.dataset.vmRadioGenre) {
        soundEngine.playClick();
        activeRadioGenre = target.dataset.vmRadioGenre;
        render();
        return;
      }

      if (target.dataset.vmEqPreset) {
        soundEngine.playClick();
        musicEngine.setEqPreset(target.dataset.vmEqPreset);
        return;
      }

      if (target.dataset.vmSleep) {
        soundEngine.playClick();
        musicEngine.setSleepTimer(target.dataset.vmSleep);
        return;
      }

      if (target.dataset.vmOpenBrowser) {
        soundEngine.playClick();
        appRegistry.launch('browser', { url: target.dataset.vmOpenBrowser });
        return;
      }

      if (target.dataset.vmQueueId) {
        e.stopPropagation();
        const tr = findTrackById(target.dataset.vmQueueId, st);
        if (tr) {
          musicEngine.addToQueue(tr);
          notificationManager.notify({ title: 'Queued', message: `Added "${tr.title}" to Up Next.`, type: 'info', duration: 2000 });
        }
        return;
      }

      if (target.dataset.vmDelLink) {
        e.stopPropagation();
        musicEngine.removeSavedLink(target.dataset.vmDelLink);
        return;
      }

      if (target.dataset.vmDelLocal) {
        e.stopPropagation();
        await musicEngine.deleteLocalTrack(target.dataset.vmDelLocal);
        return;
      }

      if (target.dataset.vmDelPl) {
        e.stopPropagation();
        musicEngine.deletePlaylist(target.dataset.vmDelPl);
        activeTab = 'library';
        activePlaylistId = null;
        render();
        return;
      }

      if (target.dataset.vmRmPlTrack) {
        e.stopPropagation();
        const [plId, trId] = target.dataset.vmRmPlTrack.split('::');
        musicEngine.removeTrackFromPlaylist(plId, trId);
        return;
      }

      if (target.dataset.vmPlayPl) {
        e.stopPropagation();
        const pl = (st.playlists || []).find((p) => p.id === target.dataset.vmPlayPl);
        if (pl?.items?.length) musicEngine.playCollection(pl.items, 0);
        return;
      }

      if (target.dataset.vmOpenPl) {
        soundEngine.playClick();
        activePlaylistId = target.dataset.vmOpenPl;
        activeTab = 'playlist';
        render();
        return;
      }

      if (target.dataset.vmPlayPlTrack) {
        const [plId, trId] = target.dataset.vmPlayPlTrack.split('::');
        const pl = (st.playlists || []).find((p) => p.id === plId);
        if (pl?.items?.length) {
          const idx = Math.max(0, pl.items.findIndex((t) => t.id === trId));
          musicEngine.playCollection(pl.items, idx);
        }
        return;
      }

      if (target.dataset.vmRmQidx !== undefined) {
        e.stopPropagation();
        musicEngine.removeFromQueue(Number(target.dataset.vmRmQidx));
        return;
      }

      if (target.dataset.vmPlayQidx !== undefined) {
        const idx = Number(target.dataset.vmPlayQidx);
        if (st.queue[idx]) {
          musicEngine.playCollection(st.queue, idx);
        }
        return;
      }

      if (target.dataset.vmPlayStarter) {
        const col = STARTER_COLLECTIONS.find((c) => c.id === target.dataset.vmPlayStarter);
        if (col) {
          musicEngine.playCollection(col.items, 0);
        }
        return;
      }

      if (target.dataset.vmPlayId) {
        const tr = findTrackById(target.dataset.vmPlayId, st);
        if (tr) {
          if (st.currentTrack?.id === tr.id) {
            musicEngine.togglePlay();
          } else {
            musicEngine.playTrack(tr);
          }
        }
      }
    };

    root.addEventListener('click', onRootClick);

    // ── Subscriptions & Window Lifecycle Tracking ────────────────────────
    const unsubs = [
      musicEngine.subscribe(() => render()),
      store.on('settings:changed', ({ key }) => {
        if (key === null || (typeof key === 'string' && key.startsWith('bgVisualizer'))) {
          render();
        }
      }),
      store.on('music:timeUpdate', updateTimeNodes),
      store.on('window:stateChanged', syncVideoDock),
      store.on('window:focused', syncVideoDock),
      store.on('window:closed', (data) => {
        if (data?.instanceId === instanceId) {
          musicEngine.setVideoDockRect(null, false);
        }
      })
    ];

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncVideoDock) : null;
    if (ro) ro.observe(root);

    render();
    visRaf = requestAnimationFrame(runVisLoop);

    return () => {
      cancelAnimationFrame(visRaf);
      ro?.disconnect();
      root.removeEventListener('click', onRootClick);
      for (const u of unsubs) {
        try { u(); } catch {}
      }
      // Hand any active YouTube video smoothly to the persistent corner Mini-PiP!
      musicEngine.setVideoDockRect(null, false);
    };
  }
};

export default MusicApp;
