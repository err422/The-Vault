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

export const VDBG = {
  grid2: 'vdbg-grid-2 grid grid-cols-2 max-[720px]:grid-cols-1 gap-[12px]',
  grid4: 'vdbg-grid-4 grid grid-cols-4 max-[720px]:grid-cols-2 gap-[10px]',
  controls: 'vdbg-controls flex items-center gap-[6px] flex-wrap',
  input: 'vdbg-input h-[30px] px-[10px] rounded-[6px] border border-solid border-[rgba(255,255,255,0.12)] bg-[#07080e] text-[#f4f5fa] font-mono text-[11.5px] outline-none focus:border-[rgba(var(--vault-accent-rgb,139,92,246),0.65)]',
  select: 'vdbg-select h-[30px] px-[10px] rounded-[6px] border border-solid border-[rgba(255,255,255,0.12)] bg-[#07080e] text-[#f4f5fa] font-mono text-[11.5px] outline-none focus:border-[rgba(var(--vault-accent-rgb,139,92,246),0.65)]',
  logList: 'vdbg-log-list max-h-[240px] overflow-y-auto bg-[#06070c] border border-solid border-[rgba(255,255,255,0.06)] rounded-[7px] font-mono text-[11px] leading-[1.5]',
  logRow: 'vdbg-log-row grid grid-cols-[84px_150px_1fr] max-[720px]:grid-cols-[72px_110px_1fr] gap-[8px] py-[5px] px-[9px] border-b border-solid border-[rgba(255,255,255,0.04)] last:border-b-0 break-words',
  ts: 'vdbg-ts text-[#676c86] tabular-nums whitespace-nowrap',
  ev: 'vdbg-ev text-[#a78bfa] font-semibold',
  err: 'vdbg-err text-[#f87171] font-semibold',
  pre: 'vdbg-pre m-0 p-[10px] max-h-[240px] overflow-auto bg-[#06070c] border border-solid border-[rgba(255,255,255,0.06)] rounded-[7px] font-mono text-[11px] text-[#c5cae0] whitespace-pre-wrap break-words',
  table: 'vdbg-table w-full border-collapse text-[11.5px] [&_th]:text-left [&_th]:py-[6px] [&_th]:px-[8px] [&_th]:text-[10.5px] [&_th]:uppercase [&_th]:tracking-[0.05em] [&_th]:text-[#7d819c] [&_th]:border-b [&_th]:border-solid [&_th]:border-[rgba(255,255,255,0.08)] [&_td]:py-[6px] [&_td]:px-[8px] [&_td]:border-b [&_td]:border-solid [&_td]:border-[rgba(255,255,255,0.04)] [&_td]:font-mono [&_td]:text-[11px] [&_td]:text-[#d6d9e8] [&_td]:align-middle',
  canvas: 'vdbg-canvas w-full h-[110px] block bg-[#06070c] border border-solid border-[rgba(255,255,255,0.06)] rounded-[7px]',
  metricVal: 'vdbg-metric-val font-mono text-[22px] font-bold tabular-nums text-[#f4f5fa] leading-[1.15]',
  metricSub: 'vdbg-metric-sub text-[11px] text-[#7f839c]',
  status: 'vdbg-status text-[11.5px] text-[#a7f3d0] min-h-[16px] [&.is-err]:text-[#fca5a5]',
  badge: 'vdbg-badge font-mono text-[10.5px] font-bold tracking-[0.05em] uppercase py-[3px] px-[8px] rounded-[5px] border border-solid border-[rgba(255,255,255,0.12)] bg-[rgba(255,255,255,0.04)] text-[#b0b4ca]',
  badgeAdmin: 'vdbg-badge vdbg-badge--admin font-mono text-[10.5px] font-bold tracking-[0.05em] uppercase py-[3px] px-[8px] rounded-[5px] border border-solid border-[rgba(245,158,11,0.45)] bg-[rgba(245,158,11,0.14)] text-[#fcd34d]',
};

const VDBG_BTN_BASE =
  'vdbg-btn h-[30px] px-[11px] rounded-[6px] border border-solid [font-family:inherit] text-[11.5px] font-semibold cursor-pointer inline-flex items-center gap-[6px] whitespace-nowrap [transition:background_120ms_ease,border-color_120ms_ease]';
const VDBG_BTN_VARIANTS = {
  '': 'border-[rgba(255,255,255,0.12)] bg-[rgba(255,255,255,0.05)] text-[#e4e6f0] hover:bg-[rgba(255,255,255,0.10)] hover:border-[rgba(255,255,255,0.22)]',
  'vdbg-btn--primary': 'vdbg-btn--primary bg-[rgba(var(--vault-accent-rgb,139,92,246),0.24)] border-[rgba(var(--vault-accent-rgb,139,92,246),0.50)] text-white hover:bg-[rgba(var(--vault-accent-rgb,139,92,246),0.34)]',
  'vdbg-btn--danger': 'vdbg-btn--danger bg-[rgba(239,68,68,0.16)] border-[rgba(239,68,68,0.42)] text-[#fca5a5] hover:bg-[rgba(239,68,68,0.26)]',
  'vdbg-btn--amber': 'vdbg-btn--amber bg-[rgba(245,158,11,0.16)] border-[rgba(245,158,11,0.45)] text-[#fde68a] hover:bg-[rgba(245,158,11,0.26)]',
};

    export const makePanel = (titleText, rightNode = null) => {
      const p = document.createElement('section');
      p.className = 'vdbg-panel bg-[#0d0f18] border border-solid border-[rgba(255,255,255,0.08)] rounded-[10px] py-[12px] px-[14px] flex flex-col gap-[10px] min-w-0';
      const head = document.createElement('div');
      head.className = 'vdbg-panel-title text-[11px] font-bold uppercase tracking-[0.07em] text-[#8286a0] flex items-center justify-between gap-[8px]';
      const t = document.createElement('span');
      t.textContent = titleText;
      head.appendChild(t);
      if (rightNode) head.appendChild(rightNode);
      p.appendChild(head);
      return p;
    };

    export const makeKv = (k, v) => {
      const row = document.createElement('div');
      row.className = 'vdbg-kv flex justify-between items-center gap-[10px] py-[5px] border-b border-solid border-[rgba(255,255,255,0.05)] last:border-b-0 text-[12px]';
      const kEl = document.createElement('span');
      kEl.className = 'vdbg-kv-k text-[#8c90a8]';
      kEl.textContent = k;
      const vEl = document.createElement('span');
      vEl.className = 'vdbg-kv-v font-mono text-[#f4f5fa] text-[11.5px]';
      vEl.textContent = String(v ?? '');
      row.append(kEl, vEl);
      return row;
    };

    export const makeBtn = (label, onClick, cls = '') => {
      const b = document.createElement('button');
      b.type = 'button';
      const variant = VDBG_BTN_VARIANTS[cls] ?? `${VDBG_BTN_VARIANTS['']} ${cls}`;
      b.className = `${VDBG_BTN_BASE} ${variant}`.trim();
      b.textContent = label;
      b.addEventListener('click', () => {
        soundEngine.playClick();
        onClick();
      });
      return b;
    };
