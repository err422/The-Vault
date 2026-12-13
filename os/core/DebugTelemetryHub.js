/**
 * @fileoverview Lightweight OS Telemetry Hub & Global Broadcast Banner Listener.
 *
 * Collects bounded ring-buffers of Store events, uncaught errors, bridge packets,
 * and on-demand FPS samples for the hidden Vault Debug Console, and listens to
 * Firebase RTDB `System/announcement` to show dismissible global admin notices.
 *
 * @module os/core/DebugTelemetryHub
 */

import store from './Store.js';
import { getUiIconSvg } from '../ui/IconRegistry.js';

const MAX_BUS_EVENTS = 250;
const MAX_ERRORS = 120;
const MAX_PACKETS = 160;
const MAX_FPS_SAMPLES = 60;
const DISMISSED_ANNOUNCE_KEY = 'vaultos_dismissed_announcement_ts';

function _safePreview(val) {
  if (val === undefined) return '';
  if (val === null) return 'null';
  if (typeof val === 'string') return val.slice(0, 180);
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  try {
    const str = JSON.stringify(val);
    return str && str.length > 220 ? str.slice(0, 220) + '...' : (str || '');
  } catch {
    return '[Object]';
  }
}

class DebugTelemetryHub {
  constructor() {
    this._initialized = false;
    this._busEvents = [];
    this._errors = [];
    this._packets = [];
    this._fpsSamples = [];
    this._currentFps = 60;
    this._fpsSubscribers = new Set();
    this._rafId = 0;
    this._fpsFrameCount = 0;
    this._fpsLastMark = 0;
    this._announcementRef = null;
    this._announcementHandler = null;
    this._activeAnnouncement = null;
    this._bannerEl = null;
    this._bootTime = Date.now();
  }

  init() {
    if (this._initialized || typeof window === 'undefined') return;
    this._initialized = true;

    // 1. Non-invasively wrap store.emit to record ring-buffer telemetry
    if (typeof store.emit === 'function' && !store.emit.__vaultTelemetryWrapped) {
      const origEmit = store.emit.bind(store);
      const wrapped = (event, data) => {
        if (event !== 'debug:telemetry') {
          this._pushBusEvent(event, data);
        }
        return origEmit(event, data);
      };
      wrapped.__vaultTelemetryWrapped = true;
      store.emit = wrapped;
    }

    // 2. Capture uncaught errors & unhandled promise rejections
    window.addEventListener('error', (ev) => {
      this._pushError({
        type: 'error',
        message: String(ev.message || 'Script error').slice(0, 400),
        source: ev.filename ? `${ev.filename}:${ev.lineno || 0}:${ev.colno || 0}` : '',
        stack: ev.error?.stack ? String(ev.error.stack).slice(0, 800) : ''
      });
    });

    window.addEventListener('unhandledrejection', (ev) => {
      const reason = ev.reason;
      this._pushError({
        type: 'rejection',
        message: String(reason?.message || reason || 'Unhandled promise rejection').slice(0, 400),
        source: 'Promise',
        stack: reason?.stack ? String(reason.stack).slice(0, 800) : ''
      });
    });

    // 3. Capture proxy bridge packets
    store.on('bridge:packet', (pkt) => {
      if (!pkt) return;
      this._packets.unshift({
        ts: pkt.ts || Date.now(),
        dir: pkt.dir || 'in',
        origin: pkt.origin || '',
        instanceId: pkt.instanceId || '',
        step: pkt.step || '',
        summary: _safePreview(pkt.summary || '')
      });
      if (this._packets.length > MAX_PACKETS) this._packets.length = MAX_PACKETS;
      this._notify('packet');
    });

    // 4. Listen for global admin announcements from Firebase RTDB
    this._attachAnnouncementListener();
    window.addEventListener('authProfileReady', () => this._attachAnnouncementListener());
  }

  _pushBusEvent(event, data) {
    this._busEvents.unshift({
      ts: Date.now(),
      event: String(event || ''),
      preview: _safePreview(data)
    });
    if (this._busEvents.length > MAX_BUS_EVENTS) this._busEvents.length = MAX_BUS_EVENTS;
  }

  _pushError(entry) {
    this._errors.unshift({
      ts: Date.now(),
      ...entry
    });
    if (this._errors.length > MAX_ERRORS) this._errors.length = MAX_ERRORS;
    this._notify('error');
  }

  _notify(kind) {
    for (const fn of this._fpsSubscribers) {
      try { fn(kind); } catch {}
    }
  }

  subscribeLive(fn) {
    this._fpsSubscribers.add(fn);
    if (this._fpsSubscribers.size === 1) {
      this._startFpsSampler();
    }
    return () => {
      this._fpsSubscribers.delete(fn);
      if (this._fpsSubscribers.size === 0) {
        this._stopFpsSampler();
      }
    };
  }

  _startFpsSampler() {
    if (this._rafId) return;
    this._fpsFrameCount = 0;
    this._fpsLastMark = performance.now();
    const tick = (now) => {
      this._fpsFrameCount++;
      const dt = now - this._fpsLastMark;
      if (dt >= 500) {
        const fps = Math.min(240, Math.round((this._fpsFrameCount * 1000) / dt));
        this._currentFps = fps;
        this._fpsSamples.push(fps);
        if (this._fpsSamples.length > MAX_FPS_SAMPLES) this._fpsSamples.shift();
        this._fpsFrameCount = 0;
        this._fpsLastMark = now;
        this._notify('fps');
      }
      this._rafId = requestAnimationFrame(tick);
    };
    this._rafId = requestAnimationFrame(tick);
  }

  _stopFpsSampler() {
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = 0;
    }
  }

  getBusEvents() { return [...this._busEvents]; }
  getErrors() { return [...this._errors]; }
  getPackets() { return [...this._packets]; }
  getFpsHistory() { return [...this._fpsSamples]; }
  getCurrentFps() { return this._currentFps; }
  getBootTime() { return this._bootTime; }
  getActiveAnnouncement() { return this._activeAnnouncement; }

  clearBusEvents() { this._busEvents = []; }
  clearErrors() { this._errors = []; }
  clearPackets() { this._packets = []; }

  _attachAnnouncementListener() {
    if (this._announcementRef || typeof window === 'undefined' || !window.database) return;
    try {
      const ref = window.database.ref('System/announcement');
      const handler = (snap) => {
        const val = snap.val();
        if (!val || typeof val !== 'object' || !val.message || typeof val.message !== 'string') {
          this._activeAnnouncement = null;
          this._removeBanner();
          return;
        }
        this._activeAnnouncement = {
          message: val.message.trim().slice(0, 280),
          level: ['info', 'warning', 'critical'].includes(val.level) ? val.level : 'info',
          updatedAt: Number(val.updatedAt) || 0,
          by: typeof val.by === 'string' ? val.by.slice(0, 40) : 'VaultOS Admin'
        };
        this._renderBanner(this._activeAnnouncement);
      };
      ref.on('value', handler, () => {});
      this._announcementRef = ref;
      this._announcementHandler = handler;
    } catch {
      // Ignore if Firebase RTDB is unavailable offline
    }
  }

  _removeBanner() {
    if (this._bannerEl) {
      this._bannerEl.remove();
      this._bannerEl = null;
    }
  }

  _renderBanner(ann) {
    if (!ann || !ann.message) {
      this._removeBanner();
      return;
    }
    try {
      const dismissedTs = Number(localStorage.getItem(DISMISSED_ANNOUNCE_KEY) || 0);
      if (ann.updatedAt && dismissedTs === ann.updatedAt) return;
    } catch {}

    this._removeBanner();
    if (!document.getElementById('vault-broadcast-banner-styles')) {
      const s = document.createElement('style');
      s.id = 'vault-broadcast-banner-styles';
      s.textContent = `
        .vbb-wrap {
          position: fixed;
          top: 38px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 9500;
          max-width: min(680px, calc(100vw - 24px));
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 9px 12px 9px 14px;
          border-radius: 10px;
          background: rgba(14, 15, 24, 0.94);
          border: 1px solid rgba(139, 92, 246, 0.45);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          box-shadow: 0 16px 40px rgba(0, 0, 0, 0.58);
          color: #f4f4f7;
          font-family: var(--vault-font-sans, system-ui, sans-serif);
          font-size: 12.5px;
        }
        .vbb-wrap.vbb-warning { border-color: rgba(245, 158, 11, 0.55); }
        .vbb-wrap.vbb-critical { border-color: rgba(239, 68, 68, 0.65); }
        .vbb-tag {
          font-family: var(--vault-font-mono, monospace);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          padding: 2px 6px;
          border-radius: 5px;
          background: rgba(139, 92, 246, 0.22);
          color: #d8b4fe;
          flex-shrink: 0;
        }
        .vbb-warning .vbb-tag { background: rgba(245, 158, 11, 0.22); color: #fcd34d; }
        .vbb-critical .vbb-tag { background: rgba(239, 68, 68, 0.22); color: #fca5a5; }
        .vbb-msg {
          flex: 1;
          min-width: 0;
          line-height: 1.4;
          word-break: break-word;
        }
        .vbb-close {
          width: 24px;
          height: 24px;
          border: none;
          border-radius: 6px;
          background: rgba(255, 255, 255, 0.06);
          color: #b4b6c8;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .vbb-close:hover { background: rgba(255, 255, 255, 0.14); color: #ffffff; }
      `;
      document.head.appendChild(s);
    }

    const wrap = document.createElement('div');
    wrap.className = `vbb-wrap vbb-${ann.level}`;
    wrap.setAttribute('role', 'status');

    const tag = document.createElement('span');
    tag.className = 'vbb-tag';
    tag.textContent = ann.level === 'critical' ? 'ALERT' : ann.level === 'warning' ? 'NOTICE' : 'BROADCAST';

    const msg = document.createElement('span');
    msg.className = 'vbb-msg';
    msg.textContent = ann.message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'vbb-close';
    closeBtn.setAttribute('aria-label', 'Dismiss announcement');
    closeBtn.innerHTML = getUiIconSvg('x', { size: 12 });
    closeBtn.addEventListener('click', () => {
      try {
        if (ann.updatedAt) localStorage.setItem(DISMISSED_ANNOUNCE_KEY, String(ann.updatedAt));
      } catch {}
      this._removeBanner();
    });

    wrap.append(tag, msg, closeBtn);
    document.body.appendChild(wrap);
    this._bannerEl = wrap;
  }
}

const debugTelemetryHub = new DebugTelemetryHub();
export default debugTelemetryHub;
