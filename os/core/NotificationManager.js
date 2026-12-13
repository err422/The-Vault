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
import './NotificationManager.css';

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
    /* Styles imported statically via CSS module */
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
