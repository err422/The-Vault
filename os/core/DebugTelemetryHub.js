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
      /* Styles imported statically via CSS module */
    }

    const levelBorder = ann.level === 'critical'
      ? 'border-red-500/65'
      : ann.level === 'warning'
      ? 'border-amber-500/55'
      : 'border-violet-500/45';
    const levelTag = ann.level === 'critical'
      ? 'bg-red-500/22 text-red-300'
      : ann.level === 'warning'
      ? 'bg-amber-500/22 text-amber-300'
      : 'bg-violet-500/22 text-purple-300';

    const wrap = document.createElement('div');
    wrap.className = `vbb-wrap fixed top-[38px] left-1/2 -translate-x-1/2 z-[9500] max-w-[min(680px,calc(100vw-24px))] flex items-center gap-[10px] py-[9px] pr-3 pl-[14px] rounded-[10px] bg-[rgba(14,15,24,0.94)] border border-solid ${levelBorder} backdrop-blur-[16px] shadow-[0_16px_40px_rgba(0,0,0,0.58)] text-[#f4f4f7] font-sans text-[12.5px]`;
    wrap.setAttribute('role', 'status');

    const tag = document.createElement('span');
    tag.className = `vbb-tag font-mono text-[10px] font-bold tracking-[0.06em] uppercase py-[2px] px-[6px] rounded-[5px] shrink-0 ${levelTag}`;
    tag.textContent = ann.level === 'critical' ? 'ALERT' : ann.level === 'warning' ? 'NOTICE' : 'BROADCAST';

    const msg = document.createElement('span');
    msg.className = 'vbb-msg flex-1 min-w-0 leading-[1.4] break-words';
    msg.textContent = ann.message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'vbb-close w-6 h-6 border-0 rounded-[6px] bg-white/[0.06] text-[#b4b6c8] cursor-pointer inline-flex items-center justify-center shrink-0 hover:bg-white/[0.14] hover:text-white';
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
