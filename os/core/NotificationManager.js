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
    /* Styles imported statically via CSS module */
  }

  _buildToastContainer() {
    _container = document.createElement('div');
    _container.className = 'vault-toast-container fixed top-[42px] right-[14px] z-[9990] flex flex-col gap-2 pointer-events-none max-w-[360px] w-[calc(100vw-28px)]';
    document.body.appendChild(_container);
  }

  _buildNotificationCenter() {
    _center = document.createElement('div');
    _center.className = 'vault-notif-center fixed top-[38px] right-[10px] w-[min(344px,calc(100vw-20px))] max-h-[calc(100dvh-110px)] bg-vault-popover [backdrop-filter:var(--vault-glass-blur-heavy,blur(24px)_saturate(150%))] border border-solid border-vault-border rounded-[14px] shadow-[var(--vault-shadow-lg,0_16px_40px_rgba(0,0,0,0.6))] z-[9980] flex flex-col overflow-hidden translate-x-[360px] opacity-0 transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none font-sans text-vault-text [&.open]:translate-x-0 [&.open]:opacity-100 [&.open]:pointer-events-auto';

    const header = document.createElement('div');
    header.className = 'vault-notif-center__header flex items-center justify-between py-[13px] px-4 border-b border-solid border-vault-border-subtle';
    header.innerHTML = `
      <span class="vault-notif-center__title text-[13.5px] font-semibold text-vault-text">Notifications</span>
      <button class="vault-notif-center__clear bg-transparent border-0 text-vault-accent-light text-[12px] font-medium cursor-pointer hover:underline" type="button">Clear All</button>
    `;

    header.querySelector('.vault-notif-center__clear').addEventListener('click', () => {
      this.clearHistory();
    });

    const dndBar = document.createElement('div');
    dndBar.className = 'vault-notif-dnd-bar hidden [&.active]:flex items-center justify-between py-2 px-4 text-[11.5px] text-vault-text-secondary bg-vault-accent-soft border-b border-solid border-vault-border-subtle';
    dndBar.innerHTML = `
      <span>Do Not Disturb is on (popups silenced)</span>
      <button type="button" class="vault-notif-center__clear bg-transparent border-0 text-vault-accent-light text-[12px] font-medium cursor-pointer hover:underline" id="vault-notif-dnd-off">Turn Off</button>
    `;
    dndBar.querySelector('#vault-notif-dnd-off').addEventListener('click', () => {
      settingsManager.set('dndEnabled', false);
    });

    const list = document.createElement('div');
    list.className = 'vault-notif-center__list flex-1 overflow-y-auto p-3 flex flex-col gap-2';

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
      list.innerHTML = '<div class="vault-notif-empty text-center text-vault-text-muted py-9 px-5 text-[12.5px]">All quiet. No notifications yet.</div>';
      return;
    }

    const use24h = Boolean(settingsManager.get('clock24h'));
    for (const item of [..._history].reverse()) {
      const el = document.createElement('div');
      el.className = 'vault-notif-item flex gap-[10px] py-[10px] px-3 rounded-[10px] bg-vault-card border border-solid border-vault-border-subtle transition-colors duration-150 hover:bg-vault-hover';
      const timeStr = new Date(item.time).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        hour12: !use24h
      });

      el.innerHTML = `
        <span class="inline-flex items-center justify-center w-5 h-5 shrink-0 mt-px">${item.icon}</span>
        <div class="flex-1 min-w-0">
          <div class="flex justify-between items-baseline gap-2 mb-[2px]">
            <strong class="vault-notif-item__title text-vault-text text-[12.5px] font-semibold">${this._escape(item.title)}</strong>
            <span class="vault-notif-item__time text-vault-text-muted text-[11px] tabular-nums">${timeStr}</span>
          </div>
          <div class="vault-notif-item__msg text-vault-text-secondary text-[11.5px] leading-[1.35]">${this._escape(item.message)}</div>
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
      toast.className = 'vault-toast pointer-events-auto flex items-start gap-3 py-3 px-[14px] bg-vault-popover [backdrop-filter:var(--vault-glass-blur,blur(18px)_saturate(140%))] border border-solid border-vault-border rounded-[12px] shadow-[var(--vault-shadow-notification,0_10px_28px_rgba(0,0,0,0.52))] text-vault-text font-sans text-[13px] animate-vault-toast-in [&.out]:animate-vault-toast-out transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer';

      toast.innerHTML = `
        <div class="vault-toast__icon inline-flex items-center justify-center w-[22px] h-[22px] shrink-0 mt-px">${icon}</div>
        <div class="vault-toast__body flex-1 min-w-0">
          <div class="vault-toast__title font-semibold text-vault-text mb-[2px]">${this._escape(item.title)}</div>
          <div class="vault-toast__msg text-vault-text-secondary text-[12px] leading-[1.4] break-words">${this._escape(item.message)}</div>
        </div>
        <button class="vault-toast__close bg-transparent border-0 text-vault-text-muted text-[16px] cursor-pointer py-0 px-1 transition-colors duration-150 hover:text-vault-text" type="button" aria-label="Close">×</button>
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
