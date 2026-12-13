/**
 * @fileoverview Vault Debug Console (`vault-debug`) — Hidden Obsidian Mission Control App.
 *
 * Public diagnostics available to every user:
 *  1. Bus & Logs      — Live Event Bus stream, Store state JSON, Error/Rejection log
 *  2. Performance     — Live FPS sparkline, JS Heap memory, GPU shader & DOM counters
 *  3. Network & Sync  — Proxy origin, Bridge status, Firebase sync & packet telemetry
 *  4. Storage & VFS   — localStorage editor, IndexedDB list, VirtualFS tree explorer
 *  5. Windows & Keys  — Live Window z-index/workspace inspector + Shortcut Tester
 *
 * Admin Super-Permissions (unlocked ONLY after live Firebase RTDB check `users/{uid}/admin === true`):
 *  6. Admin Control   — RTDB user/membership lookup, Global Broadcast & System Version,
 *                       Proxy origin switcher & raw packet inspector, Chaos/Flag overrides,
 *                       Force onboarding reset, and sanitized diagnostic JSON export.
 *
 * @module os/apps/DebugApp
 */

import store from '../core/Store.js';
import settingsManager from '../core/SettingsManager.js';
import windowManager from '../core/WindowManager.js';
import workspaceManager from '../core/WorkspaceManager.js';
import virtualFS from '../core/VirtualFS.js';
import deviceModeManager from '../core/DeviceModeManager.js';
import shortcutManager from '../core/ShortcutManager.js';
import debugTelemetryHub from '../core/DebugTelemetryHub.js';
import appRegistry from '../core/AppRegistry.js';
import soundEngine from '../core/SoundEngine.js';
import onboardingEngine from '../ui/OnboardingEngine.js';
import { getChaosChance, setChaosChance, triggerChaos } from '../core/VaultChaos.js';
import {
  PRIMARY_WEB_ORIGIN,
  SECONDARY_WEB_ORIGIN,
  BRIDGE_CHANNEL,
  getDefaultWebOrigin,
  getWebOriginLabel,
  isSecondaryOriginLocked,
  saveDefaultWebOrigin
} from '../core/WebEndpoints.js';
import { VAULTOS_VERSION, VAULTOS_VERSION_LABEL } from '../core/Version.js';
import { getUiIconSvg } from '../ui/IconRegistry.js';

function _fmtTime(ts) {
  try {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }) +
      '.' + String(d.getMilliseconds()).padStart(3, '0');
  } catch {
    return '--:--:--';
  }
}

function _injectStyles() {
  if (document.getElementById('vault-debug-app-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-debug-app-styles';
  s.textContent = `
    .vdbg-root {
      height: 100%;
      width: 100%;
      display: flex;
      flex-direction: column;
      background: #07080d;
      color: #e4e6f0;
      font-family: var(--vault-font-sans, 'Plus Jakarta Sans', system-ui, sans-serif);
      overflow: hidden;
    }
    .vdbg-topbar {
      height: 44px;
      padding: 0 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: #0c0e16;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      flex-shrink: 0;
    }
    .vdbg-brand {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
    }
    .vdbg-brand-title {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: #f4f5fa;
      white-space: nowrap;
    }
    .vdbg-brand-ver {
      font-family: var(--vault-font-mono, 'JetBrains Mono', monospace);
      font-size: 11px;
      color: #8b8fa8;
      font-variant-numeric: tabular-nums;
    }
    .vdbg-top-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    .vdbg-badge {
      font-family: var(--vault-font-mono, monospace);
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      padding: 3px 8px;
      border-radius: 5px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.04);
      color: #b0b4ca;
    }
    .vdbg-badge--admin {
      border-color: rgba(245, 158, 11, 0.45);
      background: rgba(245, 158, 11, 0.14);
      color: #fcd34d;
    }
    .vdbg-body {
      flex: 1;
      min-height: 0;
      display: flex;
      overflow: hidden;
    }
    .vdbg-nav {
      width: 176px;
      flex-shrink: 0;
      background: #0a0b12;
      border-right: 1px solid rgba(255, 255, 255, 0.07);
      padding: 10px 8px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      overflow-y: auto;
    }
    .vdbg-nav-btn {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      border: 1px solid transparent;
      border-radius: 7px;
      background: transparent;
      color: #9397b0;
      font-family: inherit;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      text-align: left;
      transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
    }
    .vdbg-nav-btn:hover {
      background: rgba(255, 255, 255, 0.05);
      color: #f4f5fa;
    }
    .vdbg-nav-btn.active {
      background: rgba(var(--vault-accent-rgb, 139, 92, 246), 0.16);
      border-color: rgba(var(--vault-accent-rgb, 139, 92, 246), 0.36);
      color: #ffffff;
    }
    .vdbg-nav-btn--admin {
      margin-top: 8px;
      border-top: 1px solid rgba(255, 255, 255, 0.07);
      padding-top: 10px;
      color: #fcd34d;
    }
    .vdbg-nav-btn--admin.active {
      background: rgba(245, 158, 11, 0.16);
      border-color: rgba(245, 158, 11, 0.42);
      color: #fef08a;
    }
    .vdbg-main {
      flex: 1;
      min-width: 0;
      overflow-y: auto;
      padding: 16px 18px 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .vdbg-section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .vdbg-section-title {
      font-size: 14px;
      font-weight: 700;
      color: #f4f5fa;
      margin: 0;
    }
    .vdbg-grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .vdbg-grid-4 {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
    }
    .vdbg-panel {
      background: #0d0f18;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 10px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-width: 0;
    }
    .vdbg-panel-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.07em;
      color: #8286a0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .vdbg-metric-val {
      font-family: var(--vault-font-mono, monospace);
      font-size: 22px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: #f4f5fa;
      line-height: 1.15;
    }
    .vdbg-metric-sub {
      font-size: 11px;
      color: #7f839c;
    }
    .vdbg-controls {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .vdbg-input, .vdbg-select {
      height: 30px;
      padding: 0 10px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: #07080e;
      color: #f4f5fa;
      font-family: var(--vault-font-mono, monospace);
      font-size: 11.5px;
      outline: none;
    }
    .vdbg-input:focus, .vdbg-select:focus {
      border-color: rgba(var(--vault-accent-rgb, 139, 92, 246), 0.65);
    }
    .vdbg-btn {
      height: 30px;
      padding: 0 11px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.05);
      color: #e4e6f0;
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      transition: background 120ms ease, border-color 120ms ease;
    }
    .vdbg-btn:hover {
      background: rgba(255, 255, 255, 0.10);
      border-color: rgba(255, 255, 255, 0.22);
    }
    .vdbg-btn--primary {
      background: rgba(var(--vault-accent-rgb, 139, 92, 246), 0.24);
      border-color: rgba(var(--vault-accent-rgb, 139, 92, 246), 0.50);
      color: #ffffff;
    }
    .vdbg-btn--danger {
      background: rgba(239, 68, 68, 0.16);
      border-color: rgba(239, 68, 68, 0.42);
      color: #fca5a5;
    }
    .vdbg-btn--amber {
      background: rgba(245, 158, 11, 0.16);
      border-color: rgba(245, 158, 11, 0.45);
      color: #fde68a;
    }
    .vdbg-log-list {
      max-height: 240px;
      overflow-y: auto;
      background: #06070c;
      border: 1px solid rgba(255, 255, 255, 0.06);
      border-radius: 7px;
      font-family: var(--vault-font-mono, monospace);
      font-size: 11px;
      line-height: 1.5;
    }
    .vdbg-log-row {
      display: grid;
      grid-template-columns: 78px 150px 1fr;
      gap: 8px;
      padding: 5px 9px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.04);
      word-break: break-word;
    }
    .vdbg-log-row:last-child { border-bottom: none; }
    .vdbg-ts { color: #676c86; font-variant-numeric: tabular-nums; }
    .vdbg-ev { color: #a78bfa; font-weight: 600; }
    .vdbg-err { color: #f87171; font-weight: 600; }
    .vdbg-pre {
      margin: 0;
      padding: 10px;
      max-height: 240px;
      overflow: auto;
      background: #06070c;
      border: 1px solid rgba(255, 255, 255, 0.06);
      border-radius: 7px;
      font-family: var(--vault-font-mono, monospace);
      font-size: 11px;
      color: #c5cae0;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .vdbg-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11.5px;
    }
    .vdbg-table th {
      text-align: left;
      padding: 6px 8px;
      font-size: 10.5px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #7d819c;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .vdbg-table td {
      padding: 6px 8px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.04);
      font-family: var(--vault-font-mono, monospace);
      font-size: 11px;
      color: #d6d9e8;
      vertical-align: middle;
    }
    .vdbg-canvas {
      width: 100%;
      height: 110px;
      display: block;
      background: #06070c;
      border: 1px solid rgba(255, 255, 255, 0.06);
      border-radius: 7px;
    }
    .vdbg-kv {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 5px 0;
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
      font-size: 12px;
    }
    .vdbg-kv:last-child { border-bottom: none; }
    .vdbg-kv-k { color: #8c90a8; }
    .vdbg-kv-v { font-family: var(--vault-font-mono, monospace); color: #f4f5fa; font-size: 11.5px; }
    .vdbg-status {
      font-size: 11.5px;
      color: #a7f3d0;
      min-height: 16px;
    }
    .vdbg-status.is-err { color: #fca5a5; }
    @media (max-width: 720px) {
      .vdbg-body { flex-direction: column; }
      .vdbg-nav {
        width: 100%;
        flex-direction: row;
        overflow-x: auto;
        border-right: none;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        padding: 6px 8px;
      }
      .vdbg-nav-btn { width: auto; white-space: nowrap; }
      .vdbg-nav-btn--admin { margin-top: 0; border-top: none; padding-top: 8px; }
      .vdbg-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .vdbg-grid-2 { grid-template-columns: 1fr; }
      .vdbg-log-row { grid-template-columns: 64px 110px 1fr; }
    }
  `;
  document.head.appendChild(s);
}

async function _verifyLiveAdmin() {
  try {
    const uid = window.AuthCore?.currentUser?.uid || window.auth?.currentUser?.uid || null;
    if (!uid || !window.database) return { isAdmin: false, uid: null };
    const snap = await window.database.ref(`users/${uid}/admin`).once('value');
    return { isAdmin: snap.val() === true, uid };
  } catch {
    return { isAdmin: false, uid: null };
  }
}

function _buildSanitizedBundle() {
  const settings = { ...(settingsManager.getAll() || {}) };
  // Redact any personal or potentially sensitive fields
  const session = store.getState('session') || {};
  const redactedSession = {
    isLoggedIn: Boolean(session.isLoggedIn),
    uidPrefix: session.uid ? String(session.uid).slice(0, 6) + '...' : null,
    isAdmin: Boolean(session.isAdmin),
    hasVaultPlus: Boolean(session.hasVaultPlus)
  };
  const wins = windowManager.getAllWindows().map((w) => ({
    instanceId: w.instanceId,
    appId: w.appId,
    state: w.state,
    workspaceId: w.workspaceId,
    zIndex: w.zIndex,
    bounds: w.bounds
  }));
  return {
    exportedAt: new Date().toISOString(),
    version: VAULTOS_VERSION,
    shellMode: deviceModeManager.getMode(),
    deviceBucket: deviceModeManager.getDeviceBucket(),
    viewport: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio || 1 },
    session: redactedSession,
    workspaces: workspaceManager.getAllWorkspaces(),
    activeWorkspaceId: workspaceManager.getActiveWorkspaceId(),
    windows: wins,
    proxyOrigin: getDefaultWebOrigin(),
    settings,
    errors: debugTelemetryHub.getErrors().slice(0, 60),
    recentBusEvents: debugTelemetryHub.getBusEvents().slice(0, 80),
    recentShortcuts: shortcutManager.getRecentTriggers().slice(0, 30)
  };
}

export const AppManifest = {
  id: 'vault-debug',
  name: 'Vault Debug Console',
  icon: 'vault-debug',
  category: 'System',
  version: VAULTOS_VERSION,
  hidden: true,
  singleton: true,
  defaultSize: { width: 920, height: 620 },
  minSize: { width: 420, height: 360 },

  mount(containerEl) {
    _injectStyles();
    containerEl.replaceChildren();

    let activeTab = 'bus';
    let isAdminVerified = false;
    let adminUid = null;
    let busPaused = false;
    let busFilter = '';
    let packetPaused = false;
    let packetFilter = '';
    let selectedVfsPreview = '';
    let vfsEntriesCache = [];
    let adminStatusText = '';
    let adminStatusIsErr = false;
    let adminLookupResult = '';
    let adminLatestVersionVal = VAULTOS_VERSION;
    let disposed = false;

    const root = document.createElement('div');
    root.className = 'vdbg-root';

    const topbar = document.createElement('div');
    topbar.className = 'vdbg-topbar';

    const brand = document.createElement('div');
    brand.className = 'vdbg-brand';
    const icoSpan = document.createElement('span');
    icoSpan.style.cssText = 'display:inline-flex;color:#a78bfa;';
    icoSpan.innerHTML = getUiIconSvg('terminal', { size: 16 });
    const titleSpan = document.createElement('span');
    titleSpan.className = 'vdbg-brand-title';
    titleSpan.textContent = 'Vault Debug Console';
    const verSpan = document.createElement('span');
    verSpan.className = 'vdbg-brand-ver';
    verSpan.textContent = `v${VAULTOS_VERSION}`;
    brand.append(icoSpan, titleSpan, verSpan);

    const topMeta = document.createElement('div');
    topMeta.className = 'vdbg-top-meta';
    const modeBadge = document.createElement('span');
    modeBadge.className = 'vdbg-badge';
    modeBadge.textContent = `${deviceModeManager.getMode().toUpperCase()} MODE`;
    const roleBadge = document.createElement('span');
    roleBadge.className = 'vdbg-badge';
    roleBadge.textContent = 'STANDARD';
    topMeta.append(modeBadge, roleBadge);

    topbar.append(brand, topMeta);

    const body = document.createElement('div');
    body.className = 'vdbg-body';

    const nav = document.createElement('aside');
    nav.className = 'vdbg-nav';

    const main = document.createElement('main');
    main.className = 'vdbg-main';

    body.append(nav, main);
    root.append(topbar, body);
    containerEl.appendChild(root);

    const TABS = [
      { id: 'bus', label: 'Bus & Logs', icon: 'activity' },
      { id: 'perf', label: 'Performance', icon: 'bolt' },
      { id: 'network', label: 'Network & Sync', icon: 'globe' },
      { id: 'storage', label: 'Storage & VFS', icon: 'folder' },
      { id: 'windows', label: 'Windows & Keys', icon: 'layers' }
    ];

    const renderNav = () => {
      nav.replaceChildren();
      const items = [...TABS];
      if (isAdminVerified) {
        items.push({ id: 'admin', label: 'Admin Control', icon: 'shield', admin: true });
      }
      for (const t of items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `vdbg-nav-btn ${t.admin ? 'vdbg-nav-btn--admin' : ''} ${activeTab === t.id ? 'active' : ''}`.trim();
        const ic = document.createElement('span');
        ic.style.display = 'inline-flex';
        ic.innerHTML = getUiIconSvg(t.icon, { size: 14 });
        const lb = document.createElement('span');
        lb.textContent = t.label;
        btn.append(ic, lb);
        btn.addEventListener('click', () => {
          soundEngine.playClick();
          activeTab = t.id;
          renderNav();
          renderMain();
        });
        nav.appendChild(btn);
      }
    };

    const drawFpsCanvas = (canvas) => {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(240, canvas.clientWidth || 400);
      const h = Math.max(90, canvas.clientHeight || 110);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      // Reference grid lines (30 & 60 fps)
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (const mark of [30, 60]) {
        const y = h - (mark / 90) * (h - 14) - 7;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const samples = debugTelemetryHub.getFpsHistory();
      if (samples.length < 2) return;
      ctx.beginPath();
      const step = w / Math.max(1, samples.length - 1);
      samples.forEach((fps, i) => {
        const x = i * step;
        const clamped = Math.max(0, Math.min(90, fps));
        const y = h - (clamped / 90) * (h - 14) - 7;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth = 2;
      ctx.stroke();
    };

    const makePanel = (titleText, rightNode = null) => {
      const p = document.createElement('section');
      p.className = 'vdbg-panel';
      const head = document.createElement('div');
      head.className = 'vdbg-panel-title';
      const t = document.createElement('span');
      t.textContent = titleText;
      head.appendChild(t);
      if (rightNode) head.appendChild(rightNode);
      p.appendChild(head);
      return p;
    };

    const makeKv = (k, v) => {
      const row = document.createElement('div');
      row.className = 'vdbg-kv';
      const kEl = document.createElement('span');
      kEl.className = 'vdbg-kv-k';
      kEl.textContent = k;
      const vEl = document.createElement('span');
      vEl.className = 'vdbg-kv-v';
      vEl.textContent = String(v ?? '');
      row.append(kEl, vEl);
      return row;
    };

    const makeBtn = (label, onClick, cls = '') => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `vdbg-btn ${cls}`.trim();
      b.textContent = label;
      b.addEventListener('click', () => {
        soundEngine.playClick();
        onClick();
      });
      return b;
    };

    const renderBusTab = () => {
      const ctrls = document.createElement('div');
      ctrls.className = 'vdbg-controls';
      const filterIn = document.createElement('input');
      filterIn.className = 'vdbg-input';
      filterIn.placeholder = 'Filter events...';
      filterIn.value = busFilter;
      filterIn.addEventListener('input', () => {
        busFilter = filterIn.value;
        populateBusList();
      });
      const pauseBtn = makeBtn(busPaused ? 'Resume' : 'Pause', () => {
        busPaused = !busPaused;
        renderMain();
      });
      const clearBtn = makeBtn('Clear', () => {
        debugTelemetryHub.clearBusEvents();
        populateBusList();
      });
      ctrls.append(filterIn, pauseBtn, clearBtn);

      const busPanel = makePanel('Live OS Event Bus', ctrls);
      const busList = document.createElement('div');
      busList.className = 'vdbg-log-list';

      const populateBusList = () => {
        busList.replaceChildren();
        const q = busFilter.trim().toLowerCase();
        const items = debugTelemetryHub.getBusEvents().filter((e) =>
          !q || e.event.toLowerCase().includes(q) || e.preview.toLowerCase().includes(q)
        );
        if (!items.length) {
          const empty = document.createElement('div');
          empty.style.cssText = 'padding:14px;color:#6c7089;';
          empty.textContent = 'No bus events recorded yet.';
          busList.appendChild(empty);
          return;
        }
        for (const item of items.slice(0, 120)) {
          const row = document.createElement('div');
          row.className = 'vdbg-log-row';
          const ts = document.createElement('span');
          ts.className = 'vdbg-ts';
          ts.textContent = _fmtTime(item.ts);
          const ev = document.createElement('span');
          ev.className = 'vdbg-ev';
          ev.textContent = item.event;
          const pay = document.createElement('span');
          pay.textContent = item.preview;
          row.append(ts, ev, pay);
          busList.appendChild(row);
        }
      };
      populateBusList();
      busPanel.appendChild(busList);

      const grid2 = document.createElement('div');
      grid2.className = 'vdbg-grid-2';

      // Store State Snapshot
      const storePanel = makePanel('Store State Snapshot', makeBtn('Refresh', () => renderMain()));
      const storePre = document.createElement('pre');
      storePre.className = 'vdbg-pre';
      try {
        storePre.textContent = JSON.stringify(store.snapshot(), null, 2);
      } catch {
        storePre.textContent = 'Unable to serialize Store snapshot.';
      }
      storePanel.appendChild(storePre);

      // Uncaught Errors
      const errPanel = makePanel('Error & Rejection Log', makeBtn('Clear', () => {
        debugTelemetryHub.clearErrors();
        renderMain();
      }));
      const errList = document.createElement('div');
      errList.className = 'vdbg-log-list';
      const errs = debugTelemetryHub.getErrors();
      if (!errs.length) {
        const ok = document.createElement('div');
        ok.style.cssText = 'padding:14px;color:#6ee7b7;';
        ok.textContent = 'Zero uncaught runtime errors in this session.';
        errList.appendChild(ok);
      } else {
        for (const err of errs) {
          const row = document.createElement('div');
          row.className = 'vdbg-log-row';
          const ts = document.createElement('span');
          ts.className = 'vdbg-ts';
          ts.textContent = _fmtTime(err.ts);
          const type = document.createElement('span');
          type.className = 'vdbg-err';
          type.textContent = err.type.toUpperCase();
          const msg = document.createElement('span');
          msg.textContent = `${err.message}${err.source ? ' (' + err.source + ')' : ''}`;
          row.append(ts, type, msg);
          errList.appendChild(row);
        }
      }
      errPanel.appendChild(errList);

      grid2.append(storePanel, errPanel);
      main.append(busPanel, grid2);
    };

    let activeFpsCanvas = null;
    let activeFpsValEl = null;
    let activeHeapValEl = null;

    const renderPerfTab = () => {
      const grid4 = document.createElement('div');
      grid4.className = 'vdbg-grid-4';

      const makeMetricCard = (title, val, sub) => {
        const c = makePanel(title);
        const v = document.createElement('div');
        v.className = 'vdbg-metric-val';
        v.textContent = val;
        const s = document.createElement('div');
        s.className = 'vdbg-metric-sub';
        s.textContent = sub;
        c.append(v, s);
        return { card: c, valEl: v };
      };

      const mem = performance.memory;
      const heapStr = mem ? `${(mem.usedJSHeapSize / 1048576).toFixed(1)} MB` : 'N/A';
      const heapSub = mem ? `Limit ${(mem.jsHeapSizeLimit / 1048576).toFixed(0)} MB` : 'Browser hides heap info';

      const fpsCard = makeMetricCard('Live Frame Rate', `${debugTelemetryHub.getCurrentFps()} FPS`, 'Target 60 FPS');
      const heapCard = makeMetricCard('JS Heap Memory', heapStr, heapSub);
      const domCard = makeMetricCard('DOM Nodes', String(document.getElementsByTagName('*').length), `${windowManager.getAllWindows().length} open windows`);
      const uptimeSec = Math.max(0, Math.round((Date.now() - debugTelemetryHub.getBootTime()) / 1000));
      const upCard = makeMetricCard('Session Uptime', `${uptimeSec}s`, `${workspaceManager.getAllWorkspaces().length} spaces`);

      activeFpsValEl = fpsCard.valEl;
      activeHeapValEl = heapCard.valEl;
      grid4.append(fpsCard.card, heapCard.card, domCard.card, upCard.card);

      const chartPanel = makePanel('Real-Time FPS Profiler (0 – 90 FPS)', makeBtn('Refresh DOM Count', () => renderMain()));
      const canvas = document.createElement('canvas');
      canvas.className = 'vdbg-canvas';
      activeFpsCanvas = canvas;
      chartPanel.appendChild(canvas);

      const gpuPanel = makePanel('Graphics, Shader & Shell Environment');
      gpuPanel.append(
        makeKv('Shell Mode', `${deviceModeManager.getMode()} (bucket: ${deviceModeManager.getDeviceBucket()})`),
        makeKv('Active Theme', settingsManager.get('theme') || 'obsidian'),
        makeKv('Wallpaper', settingsManager.get('wallpaper') || 'default'),
        makeKv('Shader Quality', settingsManager.get('shaderQuality') || 'auto'),
        makeKv('Potato Mode / Reduced Motion', `${Boolean(settingsManager.get('potatoMode'))} / ${Boolean(settingsManager.get('reducedMotion'))}`),
        makeKv('Viewport & DPR', `${window.innerWidth} x ${window.innerHeight} @ ${(window.devicePixelRatio || 1).toFixed(2)}x`)
      );

      main.append(grid4, chartPanel, gpuPanel);
      requestAnimationFrame(() => drawFpsCanvas(canvas));
    };

    const renderNetworkTab = () => {
      const grid2 = document.createElement('div');
      grid2.className = 'vdbg-grid-2';

      const proxyPanel = makePanel('Proxy Bridge & Transport');
      const curOrigin = getDefaultWebOrigin();
      proxyPanel.append(
        makeKv('Active Web Origin', curOrigin),
        makeKv('Server Label', getWebOriginLabel(curOrigin)),
        makeKv('Secondary Origin Locked', String(isSecondaryOriginLocked())),
        makeKv('Bridge Channel', BRIDGE_CHANNEL),
        makeKv('Network Online', String(navigator.onLine !== false)),
        makeKv('Captured Bridge Packets', String(debugTelemetryHub.getPackets().length))
      );

      const fbPanel = makePanel('Firebase Auth & RTDB Sync');
      const session = store.getState('session') || {};
      fbPanel.append(
        makeKv('Firebase SDK Loaded', String(Boolean(window.firebase && window.database))),
        makeKv('Signed In', String(Boolean(session.isLoggedIn))),
        makeKv('Active Account', session.displayName ? `@${session.displayName}` : 'Guest (Local Only)'),
        makeKv('Admin Verified (Live)', String(isAdminVerified)),
        makeKv('Active Sync Bucket', deviceModeManager.getDeviceBucket()),
        makeKv('Active Broadcast', debugTelemetryHub.getActiveAnnouncement()?.message || 'None')
      );

      grid2.append(proxyPanel, fbPanel);

      const pktPanel = makePanel('Recent Bridge Packets', makeBtn('Clear', () => {
        debugTelemetryHub.clearPackets();
        renderMain();
      }));
      const list = document.createElement('div');
      list.className = 'vdbg-log-list';
      const pkts = debugTelemetryHub.getPackets();
      if (!pkts.length) {
        const empty = document.createElement('div');
        empty.style.cssText = 'padding:14px;color:#6c7089;';
        empty.textContent = 'Open a Vault Browser tab in Compatibility View to stream live bridge packets.';
        list.appendChild(empty);
      } else {
        for (const pkt of pkts.slice(0, 80)) {
          const row = document.createElement('div');
          row.className = 'vdbg-log-row';
          const ts = document.createElement('span');
          ts.className = 'vdbg-ts';
          ts.textContent = _fmtTime(pkt.ts);
          const st = document.createElement('span');
          st.className = 'vdbg-ev';
          st.textContent = `${pkt.dir.toUpperCase()} ${pkt.step}`;
          const sum = document.createElement('span');
          sum.textContent = `${pkt.origin} ${pkt.summary}`;
          row.append(ts, st, sum);
          list.appendChild(row);
        }
      }
      pktPanel.appendChild(list);
      main.append(grid2, pktPanel);
    };

    const renderStorageTab = () => {
      // localStorage Table
      const lsPanel = makePanel('localStorage Inspector', makeBtn('Refresh', () => renderMain()));
      const lsWrap = document.createElement('div');
      lsWrap.style.cssText = 'max-height:220px;overflow:auto;';
      const table = document.createElement('table');
      table.className = 'vdbg-table';
      const thead = document.createElement('thead');
      thead.innerHTML = '<tr><th>Key</th><th>Size</th><th>Preview</th><th>Action</th></tr>';
      const tbody = document.createElement('tbody');
      const keys = Object.keys(localStorage).sort();
      for (const k of keys) {
        const val = localStorage.getItem(k) || '';
        const tr = document.createElement('tr');
        const tdK = document.createElement('td');
        tdK.textContent = k;
        const tdS = document.createElement('td');
        tdS.textContent = `${val.length} B`;
        const tdP = document.createElement('td');
        tdP.textContent = val.slice(0, 85) + (val.length > 85 ? '...' : '');
        const tdA = document.createElement('td');
        tdA.appendChild(makeBtn('Delete', () => {
          localStorage.removeItem(k);
          renderMain();
        }, 'vdbg-btn--danger'));
        tr.append(tdK, tdS, tdP, tdA);
        tbody.appendChild(tr);
      }
      table.append(thead, tbody);
      lsWrap.appendChild(table);
      lsPanel.appendChild(lsWrap);

      // IndexedDB & VFS
      const grid2 = document.createElement('div');
      grid2.className = 'vdbg-grid-2';

      const idbPanel = makePanel('IndexedDB Databases');
      const idbBody = document.createElement('div');
      idbBody.style.cssText = 'font-family:var(--vault-font-mono,monospace);font-size:11.5px;color:#b8bdd4;';
      idbBody.textContent = 'Querying IndexedDB...';
      idbPanel.appendChild(idbBody);
      if (typeof indexedDB !== 'undefined' && typeof indexedDB.databases === 'function') {
        indexedDB.databases().then((dbs) => {
          if (disposed || !idbBody.isConnected) return;
          idbBody.replaceChildren();
          if (!dbs.length) {
            idbBody.textContent = 'No IndexedDB databases found.';
            return;
          }
          for (const db of dbs) {
            idbBody.appendChild(makeKv(db.name || '(unnamed)', `v${db.version || 1}`));
          }
        }).catch(() => {
          if (idbBody.isConnected) idbBody.textContent = 'IndexedDB enumeration restricted by browser.';
        });
      } else {
        idbBody.textContent = 'indexedDB.databases() not supported in this browser.';
      }

      const vfsPanel = makePanel('VirtualFS Tree Explorer', makeBtn('Reload Tree', () => {
        vfsEntriesCache = [];
        renderMain();
      }));
      const vfsList = document.createElement('div');
      vfsList.className = 'vdbg-log-list';
      vfsList.style.maxHeight = '170px';
      const vfsPreview = document.createElement('pre');
      vfsPreview.className = 'vdbg-pre';
      vfsPreview.style.maxHeight = '120px';
      vfsPreview.textContent = selectedVfsPreview || 'Click a file in VirtualFS to preview its contents.';

      const populateVfs = async () => {
        if (!vfsEntriesCache.length) {
          const collected = [];
          const walk = async (dirPath, depth = 0) => {
            if (depth > 4 || collected.length > 120) return;
            try {
              const items = await virtualFS.list(dirPath);
              for (const item of items) {
                collected.push({ ...item, depth });
                if (item.type === 'dir') {
                  await walk(item.path, depth + 1);
                }
              }
            } catch {}
          };
          await walk('/');
          vfsEntriesCache = collected;
        }
        if (disposed || !vfsList.isConnected) return;
        vfsList.replaceChildren();
        for (const item of vfsEntriesCache) {
          const row = document.createElement('div');
          row.style.cssText = 'padding:4px 9px;border-bottom:1px solid rgba(255,255,255,0.04);cursor:pointer;display:flex;justify-content:space-between;';
          const name = document.createElement('span');
          name.textContent = `${'  '.repeat(item.depth)}${item.type === 'dir' ? '[DIR] ' : ''}${item.path}`;
          name.style.color = item.type === 'dir' ? '#a78bfa' : '#d6d9e8';
          row.appendChild(name);
          if (item.type !== 'dir') {
            row.addEventListener('click', async () => {
              try {
                const txt = await virtualFS.readFile(item.path);
                selectedVfsPreview = `${item.path}\n---\n${String(txt || '').slice(0, 1500)}`;
                vfsPreview.textContent = selectedVfsPreview;
              } catch (err) {
                vfsPreview.textContent = `Error reading ${item.path}: ${err.message}`;
              }
            });
          }
          vfsList.appendChild(row);
        }
      };
      populateVfs();
      vfsPanel.append(vfsList, vfsPreview);

      grid2.append(idbPanel, vfsPanel);
      main.append(lsPanel, grid2);
    };

    const renderWindowsTab = () => {
      const winPanel = makePanel('Live Window Z-Index & Workspace Inspector', makeBtn('Refresh', () => renderMain()));
      const table = document.createElement('table');
      table.className = 'vdbg-table';
      const thead = document.createElement('thead');
      thead.innerHTML = '<tr><th>Instance</th><th>App</th><th>Space</th><th>State</th><th>Z</th><th>Actions</th></tr>';
      const tbody = document.createElement('tbody');
      const wins = windowManager.getAllWindows().sort((a, b) => (b.zIndex || 0) - (a.zIndex || 0));
      const activeWs = workspaceManager.getActiveWorkspaceId();
      for (const w of wins) {
        const tr = document.createElement('tr');
        const cells = [w.instanceId, w.appId, w.workspaceId || 'desktop-1', w.state, String(w.zIndex || 0)];
        for (const c of cells) {
          const td = document.createElement('td');
          td.textContent = c;
          tr.appendChild(td);
        }
        const actTd = document.createElement('td');
        const actRow = document.createElement('div');
        actRow.className = 'vdbg-controls';
        actRow.append(
          makeBtn('Focus', () => { windowManager.focusWindow(w.instanceId); renderMain(); }),
          w.workspaceId !== activeWs
            ? makeBtn('Pull Here', () => { windowManager.moveWindowToWorkspace(w.instanceId, activeWs); renderMain(); })
            : document.createTextNode(''),
          makeBtn('Close', () => { windowManager.closeWindow(w.instanceId); renderMain(); }, 'vdbg-btn--danger')
        );
        actTd.appendChild(actRow);
        tr.appendChild(actTd);
        tbody.appendChild(tr);
      }
      table.append(thead, tbody);
      winPanel.appendChild(table);

      // Shortcut Tester
      const keyPanel = makePanel('Shortcut Tester & Recent Triggers');
      const testBtns = document.createElement('div');
      testBtns.className = 'vdbg-controls';
      for (const def of shortcutManager.getDefinitions().slice(0, 8)) {
        testBtns.appendChild(makeBtn(`${def.label} (${def.combo})`, () => {
          shortcutManager.executeAction(def.id, { source: 'debug-tester' });
          renderMain();
        }));
      }
      const trigList = document.createElement('div');
      trigList.className = 'vdbg-log-list';
      const triggers = shortcutManager.getRecentTriggers();
      if (!triggers.length) {
        const empty = document.createElement('div');
        empty.style.cssText = 'padding:12px;color:#6c7089;';
        empty.textContent = 'Press any VaultOS shortcut (even inside a proxied browser tab) to see live relay telemetry here.';
        trigList.appendChild(empty);
      } else {
        for (const t of triggers) {
          const row = document.createElement('div');
          row.className = 'vdbg-log-row';
          const ts = document.createElement('span');
          ts.className = 'vdbg-ts';
          ts.textContent = _fmtTime(t.ts);
          const act = document.createElement('span');
          act.className = 'vdbg-ev';
          act.textContent = t.actionId;
          const det = document.createElement('span');
          det.textContent = `${t.combo}  [source: ${t.source}]`;
          row.append(ts, act, det);
          trigList.appendChild(row);
        }
      }
      keyPanel.append(testBtns, trigList);
      main.append(winPanel, keyPanel);
    };

    const renderAdminTab = () => {
      if (!isAdminVerified) {
        const lockPanel = makePanel('Admin Access Required');
        const msg = document.createElement('div');
        msg.textContent = 'Live Firebase check did not find admin privileges for this account.';
        lockPanel.appendChild(msg);
        main.appendChild(lockPanel);
        return;
      }

      const statusBanner = document.createElement('div');
      statusBanner.className = `vdbg-status ${adminStatusIsErr ? 'is-err' : ''}`.trim();
      statusBanner.textContent = adminStatusText;

      const setAdminStatus = (msg, isErr = false) => {
        adminStatusText = msg;
        adminStatusIsErr = isErr;
        statusBanner.className = `vdbg-status ${isErr ? 'is-err' : ''}`.trim();
        statusBanner.textContent = msg;
      };

      const grid2 = document.createElement('div');
      grid2.className = 'vdbg-grid-2';

      // 1. Live RTDB User & Membership Lookup
      const lookupPanel = makePanel('Live Firebase User & Membership Lookup', makeBtn('Vault+ Admin', () => {
        if (appRegistry.hasApp('vault-plus-admin')) appRegistry.launch('vault-plus-admin');
      }, 'vdbg-btn--amber'));
      const lookupRow = document.createElement('div');
      lookupRow.className = 'vdbg-controls';
      const lookupIn = document.createElement('input');
      lookupIn.className = 'vdbg-input';
      lookupIn.style.flex = '1';
      lookupIn.placeholder = 'Enter @username or Firebase UID...';
      const lookupBtn = makeBtn('Inspect User', async () => {
        const raw = lookupIn.value.trim();
        if (!raw || !window.database) return;
        setAdminStatus('Querying Firebase RTDB...');
        try {
          let uid = raw;
          if (raw.startsWith('@') || /^[a-z0-9_]{3,20}$/i.test(raw)) {
            const cleanName = raw.replace(/^@/, '').toLowerCase();
            const mapSnap = await window.database.ref(`usernames/${cleanName}`).once('value');
            if (mapSnap.val()) uid = String(mapSnap.val());
          }
          const [userSnap, profSnap] = await Promise.all([
            window.database.ref(`users/${uid}`).once('value'),
            window.database.ref(`profiles/${uid}`).once('value')
          ]);
          const u = userSnap.val();
          if (!u) {
            adminLookupResult = `No user record found for "${raw}".`;
            setAdminStatus('User not found.', true);
          } else {
            adminLookupResult = JSON.stringify({
              uid,
              username: u.username || null,
              displayName: u.displayName || null,
              admin: u.admin === true,
              membership: u.membership || null,
              lastLogin: u.lastLogin ? new Date(u.lastLogin).toISOString() : null,
              profilePrivacy: profSnap.val()?.privacy || null
            }, null, 2);
            setAdminStatus(`Loaded user record for ${uid}.`);
          }
          renderMain();
        } catch (err) {
          setAdminStatus(`RTDB lookup failed: ${err?.message || err}`, true);
        }
      }, 'vdbg-btn--primary');
      lookupRow.append(lookupIn, lookupBtn);
      const lookupPre = document.createElement('pre');
      lookupPre.className = 'vdbg-pre';
      lookupPre.style.maxHeight = '160px';
      lookupPre.textContent = adminLookupResult || 'Search any username or UID to inspect Firebase user & Vault+ membership flags.';
      lookupPanel.append(lookupRow, lookupPre);

      // 2. Global Broadcast & System Version Control
      const sysPanel = makePanel('Global Broadcast & System Version');
      const annRow = document.createElement('div');
      annRow.className = 'vdbg-controls';
      const annInput = document.createElement('input');
      annInput.className = 'vdbg-input';
      annInput.style.flex = '1';
      annInput.maxLength = 260;
      annInput.placeholder = 'Global broadcast banner message...';
      annInput.value = debugTelemetryHub.getActiveAnnouncement()?.message || '';
      const annLevel = document.createElement('select');
      annLevel.className = 'vdbg-select';
      for (const lv of ['info', 'warning', 'critical']) {
        const opt = document.createElement('option');
        opt.value = lv;
        opt.textContent = lv.toUpperCase();
        if (debugTelemetryHub.getActiveAnnouncement()?.level === lv) opt.selected = true;
        annLevel.appendChild(opt);
      }
      const postAnnBtn = makeBtn('Broadcast', async () => {
        const msg = annInput.value.trim();
        if (!msg || !window.database) return;
        try {
          await window.database.ref('System/announcement').set({
            message: msg.slice(0, 260),
            level: annLevel.value,
            updatedAt: Date.now(),
            by: window.AuthCore?.currentUsername || 'admin'
          });
          setAdminStatus('Global announcement published to System/announcement.');
        } catch (err) {
          setAdminStatus(`Broadcast failed (deploy updated database.rules.json): ${err?.message || err}`, true);
        }
      }, 'vdbg-btn--amber');
      const clearAnnBtn = makeBtn('Clear Banner', async () => {
        if (!window.database) return;
        try {
          await window.database.ref('System/announcement').remove();
          annInput.value = '';
          setAdminStatus('Global announcement cleared.');
        } catch (err) {
          setAdminStatus(`Clear failed: ${err?.message || err}`, true);
        }
      }, 'vdbg-btn--danger');
      annRow.append(annInput, annLevel, postAnnBtn, clearAnnBtn);

      const verRow = document.createElement('div');
      verRow.className = 'vdbg-controls';
      const verInput = document.createElement('input');
      verInput.className = 'vdbg-input';
      verInput.placeholder = 'System/latestVersion (e.g. 3.9.0)';
      verInput.value = adminLatestVersionVal;
      const setVerBtn = makeBtn('Update System/latestVersion', async () => {
        const v = verInput.value.trim();
        if (!/^\d+\.\d+\.\d+$/.test(v)) {
          setAdminStatus('Version must match semver like 3.9.0', true);
          return;
        }
        try {
          await window.database.ref('System/latestVersion').set(v);
          adminLatestVersionVal = v;
          setAdminStatus(`Updated System/latestVersion to ${v}.`);
        } catch (err) {
          setAdminStatus(`Version update failed (deploy updated database.rules.json): ${err?.message || err}`, true);
        }
      }, 'vdbg-btn--primary');
      verRow.append(verInput, setVerBtn);
      sysPanel.append(annRow, verRow);

      grid2.append(lookupPanel, sysPanel);

      // 3. Proxy Origin Switcher, Chaos, Flags & Export
      const opsPanel = makePanel('Proxy Origin, Feature Flags, Chaos & Diagnostics Export');
      const opsRow1 = document.createElement('div');
      opsRow1.className = 'vdbg-controls';
      opsRow1.append(
        makeBtn(`Use Primary (${new URL(PRIMARY_WEB_ORIGIN).hostname})`, () => {
          saveDefaultWebOrigin(PRIMARY_WEB_ORIGIN);
          setAdminStatus(`Default proxy origin set to ${PRIMARY_WEB_ORIGIN}`);
        }),
        makeBtn(`Use Secondary (${new URL(SECONDARY_WEB_ORIGIN).hostname})`, () => {
          saveDefaultWebOrigin(SECONDARY_WEB_ORIGIN);
          setAdminStatus(`Default proxy origin set to ${SECONDARY_WEB_ORIGIN}`);
        }),
        makeBtn('Export Sanitized JSON Bundle', () => {
          const bundle = _buildSanitizedBundle();
          const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `vaultos-diagnostics-${VAULTOS_VERSION}-${Date.now()}.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          setAdminStatus('Downloaded sanitized diagnostic JSON bundle.');
        }, 'vdbg-btn--primary')
      );

      const opsRow2 = document.createElement('div');
      opsRow2.className = 'vdbg-controls';
      opsRow2.append(
        makeBtn('Trigger VaultChaos', () => {
          triggerChaos();
          setAdminStatus('VaultChaos celebration triggered locally.');
        }, 'vdbg-btn--amber'),
        makeBtn(`Chaos Chance: ${getChaosChance()}% -> Cycle`, () => {
          const cur = getChaosChance();
          const next = cur === 0 ? 1 : cur === 1 ? 10 : cur === 10 ? 50 : 0;
          setChaosChance(next);
          setAdminStatus(`Local VaultChaos chance set to ${next}%.`);
          renderMain();
        }),
        makeBtn(`Desktop Debug Icon: ${settingsManager.get('showDebugAppOnDesktop') ? 'ON' : 'OFF'}`, () => {
          const next = !Boolean(settingsManager.get('showDebugAppOnDesktop'));
          settingsManager.set('showDebugAppOnDesktop', next);
          setAdminStatus(`Show Debug Console icon on Desktop & Home set to ${next ? 'ON' : 'OFF'}.`);
          renderMain();
        }),
        makeBtn('Force Reset Onboarding', async () => {
          try {
            await onboardingEngine.resetAllOnboarding?.();
            localStorage.removeItem('vaultos_onboarding_done');
            setAdminStatus('Onboarding flags cleared. Reload or open Settings to replay.');
          } catch (err) {
            setAdminStatus(`Reset onboarding failed: ${err?.message || err}`, true);
          }
        }, 'vdbg-btn--danger')
      );
      opsPanel.append(opsRow1, opsRow2);

      // 4. Raw Bridge Packet Inspector
      const pktCtrls = document.createElement('div');
      pktCtrls.className = 'vdbg-controls';
      const pktIn = document.createElement('input');
      pktIn.className = 'vdbg-input';
      pktIn.placeholder = 'Filter step/origin...';
      pktIn.value = packetFilter;
      pktIn.addEventListener('input', () => {
        packetFilter = pktIn.value;
        populateRawPackets();
      });
      pktCtrls.append(
        pktIn,
        makeBtn(packetPaused ? 'Resume' : 'Pause', () => { packetPaused = !packetPaused; renderMain(); }),
        makeBtn('Clear', () => { debugTelemetryHub.clearPackets(); populateRawPackets(); })
      );
      const rawPanel = makePanel('Raw Bridge Packet Inspector', pktCtrls);
      const rawList = document.createElement('div');
      rawList.className = 'vdbg-log-list';
      const populateRawPackets = () => {
        rawList.replaceChildren();
        const q = packetFilter.trim().toLowerCase();
        const list = debugTelemetryHub.getPackets().filter((p) =>
          !q || p.step.toLowerCase().includes(q) || p.origin.toLowerCase().includes(q) || p.summary.toLowerCase().includes(q)
        );
        if (!list.length) {
          const e = document.createElement('div');
          e.style.cssText = 'padding:12px;color:#6c7089;';
          e.textContent = 'No matching bridge packets captured.';
          rawList.appendChild(e);
          return;
        }
        for (const p of list) {
          const row = document.createElement('div');
          row.className = 'vdbg-log-row';
          const ts = document.createElement('span');
          ts.className = 'vdbg-ts';
          ts.textContent = _fmtTime(p.ts);
          const ev = document.createElement('span');
          ev.className = 'vdbg-ev';
          ev.textContent = `[${p.dir}] ${p.step}`;
          const sum = document.createElement('span');
          sum.textContent = `${p.instanceId ? p.instanceId + ' ' : ''}${p.summary}`;
          row.append(ts, ev, sum);
          rawList.appendChild(row);
        }
      };
      populateRawPackets();
      rawPanel.appendChild(rawList);

      main.append(statusBanner, grid2, opsPanel, rawPanel);
    };

    const renderMain = () => {
      activeFpsCanvas = null;
      activeFpsValEl = null;
      activeHeapValEl = null;
      main.replaceChildren();
      if (activeTab === 'bus') renderBusTab();
      else if (activeTab === 'perf') renderPerfTab();
      else if (activeTab === 'network') renderNetworkTab();
      else if (activeTab === 'storage') renderStorageTab();
      else if (activeTab === 'windows') renderWindowsTab();
      else if (activeTab === 'admin') renderAdminTab();
    };

    const unsubTelemetry = debugTelemetryHub.subscribeLive((kind) => {
      if (disposed || !containerEl.isConnected) return;
      if (kind === 'fps' && activeTab === 'perf') {
        if (activeFpsValEl) activeFpsValEl.textContent = `${debugTelemetryHub.getCurrentFps()} FPS`;
        if (activeHeapValEl && performance.memory) {
          activeHeapValEl.textContent = `${(performance.memory.usedJSHeapSize / 1048576).toFixed(1)} MB`;
        }
        if (activeFpsCanvas) drawFpsCanvas(activeFpsCanvas);
      } else if (kind === 'packet' && activeTab === 'admin' && !packetPaused) {
        renderMain();
      }
    });

    const unsubShortcut = store.on('shortcut:triggered', () => {
      if (!disposed && activeTab === 'windows') renderMain();
    });

    // Perform live Firebase admin verification (never trust client flags blindly)
    _verifyLiveAdmin().then(({ isAdmin, uid }) => {
      if (disposed || !containerEl.isConnected) return;
      isAdminVerified = isAdmin;
      adminUid = uid;
      if (isAdmin) {
        roleBadge.textContent = 'ADMIN VERIFIED';
        roleBadge.className = 'vdbg-badge vdbg-badge--admin';
        // Preload current System/latestVersion
        try {
          window.database?.ref('System/latestVersion').once('value').then((s) => {
            if (typeof s.val() === 'string' && s.val().trim()) {
              adminLatestVersionVal = s.val().trim();
            }
          }).catch(() => {});
        } catch {}
      }
      renderNav();
    });

    renderNav();
    renderMain();

    return () => {
      disposed = true;
      unsubTelemetry?.();
      unsubShortcut?.();
      containerEl.replaceChildren();
    };
  }
};

export default AppManifest;
