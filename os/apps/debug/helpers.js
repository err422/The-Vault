import store from '../../core/Store.js';
import settingsManager from '../../core/SettingsManager.js';
import windowManager from '../../core/WindowManager.js';
import workspaceManager from '../../core/WorkspaceManager.js';
import deviceModeManager from '../../core/DeviceModeManager.js';
import shortcutManager from '../../core/ShortcutManager.js';
import debugTelemetryHub from '../../core/DebugTelemetryHub.js';
import soundEngine from '../../core/SoundEngine.js';
import { getDefaultWebOrigin } from '../../core/WebEndpoints.js';
import { VAULTOS_VERSION } from '../../core/Version.js';

export function _fmtTime(ts) {
  try {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }) +
      '.' + String(d.getMilliseconds()).padStart(3, '0');
  } catch {
    return '--:--:--';
  }
}

export async function _verifyLiveAdmin() {
  try {
    const uid = window.AuthCore?.currentUser?.uid || window.auth?.currentUser?.uid || null;
    if (!uid || !window.database) return { isAdmin: false, uid: null };
    const snap = await window.database.ref(`users/${uid}/admin`).once('value');
    return { isAdmin: snap.val() === true, uid };
  } catch {
    return { isAdmin: false, uid: null };
  }
}

export function _buildSanitizedBundle() {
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

export function drawFpsCanvas(canvas) {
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

    export const makePanel = (titleText, rightNode = null) => {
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

    export const makeKv = (k, v) => {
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

    export const makeBtn = (label, onClick, cls = '') => {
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
