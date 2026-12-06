/**
 * ============================================================================
 *  NotificationManager.js — Toasts, Notification Center & Do Not Disturb
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  Now actually obeys Do Not Disturb (logs silently to the slide-out drawer
 *  instead of yeeting popups across your game) and plays subtle Web Audio
 *  chimes through SoundEngine when sounds are enabled.
 * ============================================================================
 */

import store from './Store.js';
import settingsManager from './SettingsManager.js';
import soundEngine from './SoundEngine.js';
import { getUiIconSvg } from '../ui/IconRegistry.js';

let _container = null;
let _center = null;
let _centerOpen = false;
let _history = [];
let _idCounter = 0;

class NotificationManager {
  constructor() {
    this._initialized = false;
  }

  init() {
    if (this._initialized) return;
    this._initialized = true;

    this._injectStyles();
    this._buildToastContainer();
    this._buildNotificationCenter();

    store.on('notifications:toggle', () => this.toggleCenter());
    store.on('notify', (data) => this.notify(data));
    store.on('settings:changed', ({ key }) => {
      if (key === 'dndEnabled' || key === null) this._updateDndBanner();
    });
  }

  _injectStyles() {
    if (document.getElementById('vault-notif-styles')) return;
    const s = document.createElement('style');
    s.id = 'vault-notif-styles';
    s.textContent = `
      .vault-toast-container {
        position: fixed;
        top: 42px;
        right: 14px;
        z-index: 9990;
        display: flex;
        flex-direction: column;
        gap: 8px;
        pointer-events: none;
        max-width: 360px;
        width: calc(100vw - 28px);
      }
      .vault-toast {
        pointer-events: auto;
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding: 12px 14px;
        background: var(--vault-popover-bg, rgba(16, 16, 24, 0.94));
        backdrop-filter: var(--vault-glass-blur, blur(18px) saturate(140%));
        -webkit-backdrop-filter: var(--vault-glass-blur, blur(18px) saturate(140%));
        border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.12));
        border-radius: 12px;
        box-shadow: var(--vault-shadow-notification, 0 10px 28px rgba(0, 0, 0, 0.52));
        color: var(--vault-text-primary, #f4f4f7);
        font-family: var(--vault-font-sans, system-ui, sans-serif);
        font-size: 13px;
        animation: vault-toast-in 180ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
        transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1), opacity 150ms;
        cursor: pointer;
      }
      .vault-toast.out {
        animation: vault-toast-out 150ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      @keyframes vault-toast-in {
        from { opacity: 0; transform: translateX(30px) scale(0.96); }
        to { opacity: 1; transform: translateX(0) scale(1); }
      }
      @keyframes vault-toast-out {
        from { opacity: 1; transform: translateX(0) scale(1); }
        to { opacity: 0; transform: translateX(30px) scale(0.95); }
      }
      .vault-toast__icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        flex-shrink: 0;
        margin-top: 1px;
      }
      .vault-toast__body { flex: 1; min-width: 0; }
      .vault-toast__title {
        font-weight: 600;
        color: var(--vault-text-primary, #f4f4f7);
        margin-bottom: 2px;
      }
      .vault-toast__msg {
        color: var(--vault-text-secondary, #b5b5c4);
        font-size: 12px;
        line-height: 1.4;
        word-break: break-word;
      }
      .vault-toast__close {
        background: none;
        border: none;
        color: var(--vault-text-muted, #78788a);
        font-size: 16px;
        cursor: pointer;
        padding: 0 4px;
        transition: color 150ms;
      }
      .vault-toast__close:hover { color: var(--vault-text-primary, #f4f4f7); }

      .vault-notif-center {
        position: fixed;
        top: 38px;
        right: 10px;
        width: min(344px, calc(100vw - 20px));
        max-height: calc(100vh - 110px);
        background: var(--vault-popover-bg, rgba(16, 16, 24, 0.95));
        backdrop-filter: var(--vault-glass-blur-heavy, blur(24px) saturate(150%));
        -webkit-backdrop-filter: var(--vault-glass-blur-heavy, blur(24px) saturate(150%));
        border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.12));
        border-radius: 14px;
        box-shadow: var(--vault-shadow-lg, 0 16px 40px rgba(0, 0, 0, 0.6));
        z-index: 9980;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        transform: translateX(360px);
        opacity: 0;
        transition: transform 200ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease;
        pointer-events: none;
        font-family: var(--vault-font-sans, system-ui, sans-serif);
        color: var(--vault-text-primary, #f4f4f7);
      }
      .vault-notif-center.open {
        transform: translateX(0);
        opacity: 1;
        pointer-events: auto;
      }
      .vault-notif-center__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 13px 16px;
        border-bottom: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
      }
      .vault-notif-center__title {
        font-size: 13.5px;
        font-weight: 600;
        color: var(--vault-text-primary, #f4f4f7);
      }
      .vault-notif-center__clear {
        background: none;
        border: none;
        color: var(--vault-accent-secondary, #a78bfa);
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
      }
      .vault-notif-center__clear:hover { text-decoration: underline; }
      .vault-notif-dnd-bar {
        display: none;
        align-items: center;
        justify-content: space-between;
        padding: 8px 16px;
        font-size: 11.5px;
        color: var(--vault-text-secondary, #b5b5c4);
        background: var(--vault-accent-soft, rgba(139, 92, 246, 0.14));
        border-bottom: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
      }
      .vault-notif-dnd-bar.active { display: flex; }
      .vault-notif-center__list {
        flex: 1;
        overflow-y: auto;
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .vault-notif-item {
        display: flex;
        gap: 10px;
        padding: 10px 12px;
        border-radius: 10px;
        background: var(--vault-card-bg, rgba(255, 255, 255, 0.035));
        border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
        transition: background 150ms;
      }
      .vault-notif-item:hover {
        background: var(--vault-surface-hover, rgba(255, 255, 255, 0.07));
      }
      .vault-notif-item__title {
        color: var(--vault-text-primary, #f4f4f7);
        font-size: 12.5px;
        font-weight: 600;
      }
      .vault-notif-item__time {
        color: var(--vault-text-muted, #78788a);
        font-size: 11px;
        font-variant-numeric: tabular-nums;
      }
      .vault-notif-item__msg {
        color: var(--vault-text-secondary, #b5b5c4);
        font-size: 11.5px;
        line-height: 1.35;
      }
      .vault-notif-empty {
        text-align: center;
        color: var(--vault-text-muted, #78788a);
        padding: 36px 20px;
        font-size: 12.5px;
      }
    `;
    document.head.appendChild(s);
  }

  _buildToastContainer() {
    _container = document.createElement('div');
    _container.className = 'vault-toast-container';
    document.body.appendChild(_container);
  }

  _buildNotificationCenter() {
    _center = document.createElement('div');
    _center.className = 'vault-notif-center';

    const header = document.createElement('div');
    header.className = 'vault-notif-center__header';
    header.innerHTML = `
      <span class="vault-notif-center__title">Notifications</span>
      <button class="vault-notif-center__clear" type="button">Clear All</button>
    `;

    header.querySelector('.vault-notif-center__clear').addEventListener('click', () => {
      this.clearHistory();
    });

    const dndBar = document.createElement('div');
    dndBar.className = 'vault-notif-dnd-bar';
    dndBar.innerHTML = `
      <span>Do Not Disturb is on (popups silenced)</span>
      <button type="button" class="vault-notif-center__clear" id="vault-notif-dnd-off">Turn Off</button>
    `;
    dndBar.querySelector('#vault-notif-dnd-off').addEventListener('click', () => {
      settingsManager.set('dndEnabled', false);
    });

    const list = document.createElement('div');
    list.className = 'vault-notif-center__list';

    _center.append(header, dndBar, list);
    document.body.appendChild(_center);

    document.addEventListener('pointerdown', (e) => {
      if (_centerOpen && !_center.contains(e.target) && !e.target.closest('.vault-topbar__bell')) {
        this.closeCenter();
      }
    });

    this._updateDndBanner();
    this._renderCenterList();
  }

  _updateDndBanner() {
    const bar = _center?.querySelector('.vault-notif-dnd-bar');
    if (!bar) return;
    bar.classList.toggle('active', Boolean(settingsManager.get('dndEnabled')));
  }

  _renderCenterList() {
    if (!_center) return;
    const list = _center.querySelector('.vault-notif-center__list');
    if (!list) return;

    list.innerHTML = '';
    if (_history.length === 0) {
      list.innerHTML = '<div class="vault-notif-empty">All quiet. No notifications yet.</div>';
      return;
    }

    const use24h = Boolean(settingsManager.get('clock24h'));
    for (const item of [..._history].reverse()) {
      const el = document.createElement('div');
      el.className = 'vault-notif-item';
      const timeStr = new Date(item.time).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        hour12: !use24h
      });

      el.innerHTML = `
        <span style="display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;flex-shrink:0;margin-top:1px;">${item.icon}</span>
        <div style="flex:1; min-width:0;">
          <div style="display:flex; justify-content:space-between; align-items:baseline; gap:8px; margin-bottom:2px;">
            <strong class="vault-notif-item__title">${this._escape(item.title)}</strong>
            <span class="vault-notif-item__time">${timeStr}</span>
          </div>
          <div class="vault-notif-item__msg">${this._escape(item.message)}</div>
        </div>
      `;
      list.appendChild(el);
    }
  }

  _escape(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  notify({ title, message, type = 'info', duration = 4000, action = null, forceToast = false }) {
    this.init();

    const iconSpecs = {
      info: { key: 'info', color: '#38bdf8' },
      success: { key: 'check-circle', color: '#34d399' },
      warning: { key: 'alert-triangle', color: '#fbbf24' },
      error: { key: 'x-circle', color: '#f87171' }
    };
    const spec = iconSpecs[type] || { key: 'bell', color: 'var(--vault-accent-secondary, #a78bfa)' };
    const icon = getUiIconSvg(spec.key, { size: 18, color: spec.color });

    const item = {
      id: ++_idCounter,
      title: title || 'System Notification',
      message: message || '',
      type,
      icon,
      time: Date.now()
    };

    _history.push(item);
    if (_history.length > 50) _history.shift();
    this._renderCenterList();

    const isDnd = Boolean(settingsManager.get('dndEnabled'));
    if (isDnd && !forceToast) {
      return item.id;
    }

    soundEngine.playNotify(type);

    if (_container) {
      const toast = document.createElement('div');
      toast.className = 'vault-toast';

      toast.innerHTML = `
        <div class="vault-toast__icon">${icon}</div>
        <div class="vault-toast__body">
          <div class="vault-toast__title">${this._escape(item.title)}</div>
          <div class="vault-toast__msg">${this._escape(item.message)}</div>
        </div>
        <button class="vault-toast__close" type="button" aria-label="Close">×</button>
      `;

      let timer = null;
      const dismiss = () => {
        if (timer) clearTimeout(timer);
        toast.classList.add('out');
        setTimeout(() => toast.remove(), 170);
      };

      toast.querySelector('.vault-toast__close').addEventListener('click', (e) => {
        e.stopPropagation();
        dismiss();
      });

      toast.addEventListener('click', () => {
        if (typeof action === 'function') action();
        dismiss();
      });

      _container.appendChild(toast);

      if (duration > 0) {
        timer = setTimeout(dismiss, duration);
      }
    }

    return item.id;
  }

  toggleCenter() {
    this.init();
    if (_centerOpen) this.closeCenter();
    else this.openCenter();
  }

  openCenter() {
    this.init();
    this._updateDndBanner();
    this._renderCenterList();
    _centerOpen = true;
    _center.classList.add('open');
  }

  closeCenter() {
    _centerOpen = false;
    if (_center) _center.classList.remove('open');
  }

  clearHistory() {
    _history = [];
    this._renderCenterList();
  }

  getHistory() {
    return [..._history];
  }
}

const notificationManager = new NotificationManager();
export default notificationManager;
