/**
 * @fileoverview Customizable Bell Schedule Browser Extension UI.
 * Anchored inside Vault Browser toolbar (Today countdown, Custom Schedule Builder,
 * Community Directory & Share Code importer, and Publish manager).
 * All dynamic data is rendered via safe DOM APIs (no HTML string interpolation).
 *
 * @module os/ui/BellExtension
 */

import notificationManager from '../../core/NotificationManager.js';
import { createUiIconEl } from '../IconRegistry.js';
import {
  createEthsPreset,
  createStandardPreset,
  createBlankPreset,
  loadActiveSchedule,
  saveActiveSchedule,
  loadUserSyncedSchedule,
  loadDayOverride,
  saveDayOverride,
  loadReminderEnabled,
  saveReminderEnabled,
  evaluateSchedule,
  validateSchedule,
  formatTime12h,
  fetchCommunityDirectory,
  importByShareCode,
  publishScheduleToDirectory,
  deletePublishedSchedule
} from '../../services/BellScheduleService.js';
import './BellExtension.css';

import { WEEKDAYS, el } from './constants.js';
import { createBellSecondaryTabs } from './customizeAndPublish.js';

export function mountBellExtension(containerEl, bellBtn) {

  const state = {
    activeSchedule: loadActiveSchedule(),
    dayOverride: loadDayOverride(),
    reminderEnabled: loadReminderEnabled(),
    activeTab: 'today',
    banner: null,
    draft: null,
    editDayKey: null,
    directoryItems: [],
    directoryLoaded: false,
    directoryLoading: false,
    directoryError: '',
    directorySearch: '',
    lastRemindedPeriodKey: '',
  };

  const popup = document.createElement('section');
  popup.className = 'vb-bell-popup';
  popup.setAttribute('aria-label', 'Bell Schedule extension');

  // Header
  const header = el('div', 'vb-bell-header');
  const headerInfo = el('div');
  headerInfo.style.minWidth = '0';
  const schoolTitleEl = el('div', 'vb-bell-school');
  const schoolMetaEl = el('div', 'vb-bell-meta');
  headerInfo.append(schoolTitleEl, schoolMetaEl);

  const closeBtn = el('button', 'vb-bell-close', '✕');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Close Bell Schedule extension');
  header.append(headerInfo, closeBtn);

  // Tabs
  const tabsBar = el('div', 'vb-bell-tabs');
  tabsBar.setAttribute('role', 'tablist');
  const tabDefs = [
    { id: 'today', label: 'Today' },
    { id: 'customize', label: 'Customize' },
    { id: 'directory', label: 'Directory' },
    { id: 'publish', label: 'Publish' }
  ];
  const tabButtons = new Map();
  tabDefs.forEach((t) => {
    const btn = el('button', 'vb-bell-tab', t.label);
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.addEventListener('click', () => {
      state.banner = null;
      state.activeTab = t.id;
      if (t.id === 'customize') {
        state.draft = JSON.parse(JSON.stringify(state.activeSchedule));
        state.editDayKey = Object.keys(state.draft.dayTypes)[0] || null;
      }
      if (t.id === 'directory' && !state.directoryLoaded && !state.directoryLoading) {
        loadDirectory();
      }
      render();
    });
    tabButtons.set(t.id, btn);
    tabsBar.appendChild(btn);
  });

  const body = el('div', 'vb-bell-body');
  popup.append(header, tabsBar, body);
  containerEl.appendChild(popup);

  // Live elements inside Today tab (updated every second without rebuilding DOM)
  let todayRefs = null;

  function updateHeader() {
    schoolTitleEl.textContent = state.activeSchedule.schoolName || 'Bell Schedule';
    const metaParts = [];
    if (state.activeSchedule.location) metaParts.push(state.activeSchedule.location);
    if (state.activeSchedule.shareCode) metaParts.push(state.activeSchedule.shareCode);
    const nowStr = new Date().toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    metaParts.push(nowStr);
    schoolMetaEl.textContent = metaParts.join(' · ');
  }

  function updateTabsUI() {
    tabButtons.forEach((btn, id) => {
      const isActive = id === state.activeTab;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });
  }

  function renderBannerNode() {
    if (!state.banner?.text) return null;
    const node = el('div', `vb-bell-banner ${state.banner.type || ''}`, state.banner.text);
    node.setAttribute('role', 'status');
    return node;
  }

  function updateTodayTick() {
    const evalResult = evaluateSchedule(state.activeSchedule, state.dayOverride, new Date());

    // Optional 2-minute period ending reminder
    if (
      state.reminderEnabled &&
      evalResult.status === 'ending' &&
      evalResult.remainingMs !== null &&
      evalResult.remainingMs <= 120000 &&
      evalResult.remainingMs > 110000
    ) {
      const key = `${evalResult.dayKey}:${evalResult.headline}:${new Date().toDateString()}`;
      if (state.lastRemindedPeriodKey !== key) {
        state.lastRemindedPeriodKey = key;
        notificationManager.notify({
          title: state.activeSchedule.schoolName || 'Bell Schedule',
          message: `${evalResult.headline} ends in 2 minutes.`,
          type: 'info',
          duration: 5000
        });
      }
    }

    // Update toolbar button quick label if open or active
    if (bellBtn) {
      const labelText = (evalResult.status === 'active' || evalResult.status === 'ending' || evalResult.status === 'passing')
        ? evalResult.countdown
        : 'Bell';
      bellBtn.replaceChildren(createUiIconEl('bell', { size: 13 }), el('span', '', labelText));
    }

    if (!todayRefs || state.activeTab !== 'today' || !popup.classList.contains('open')) return;

    todayRefs.dot.className = `vb-bell-dot ${evalResult.status}`;
    todayRefs.statusText.textContent = evalResult.headline;
    todayRefs.dayBadge.textContent = evalResult.dayLabel;
    todayRefs.countdown.textContent = evalResult.countdown;
    todayRefs.caption.textContent = evalResult.caption;
    todayRefs.progressFill.style.width = `${evalResult.progress.toFixed(1)}%`;
    todayRefs.nextVal.textContent = evalResult.nextText;

    // Highlight active row in timetable
    todayRefs.periodRows.forEach((row, idx) => {
      row.classList.toggle('is-active', idx === evalResult.activePeriodIndex);
    });
  }

  function renderTodayTab() {
    const evalResult = evaluateSchedule(state.activeSchedule, state.dayOverride, new Date());

    // Day selector row
    const topRow = el('div', 'vb-bell-row-between');
    const dayLabel = el('span', 'vb-bell-muted', 'Active day');
    const daySelect = el('select', 'vb-bell-select');
    daySelect.setAttribute('aria-label', 'Select schedule day');

    const autoOpt = el('option', '', 'Automatic (weekday)');
    autoOpt.value = 'auto';
    daySelect.appendChild(autoOpt);

    Object.entries(state.activeSchedule.dayTypes).forEach(([key, dt]) => {
      const opt = el('option', '', dt.label);
      opt.value = key;
      daySelect.appendChild(opt);
    });
    const noneOpt = el('option', '', 'No school');
    noneOpt.value = 'none';
    daySelect.appendChild(noneOpt);

    if (state.dayOverride !== 'auto' && state.dayOverride !== 'none' && !state.activeSchedule.dayTypes[state.dayOverride]) {
      state.dayOverride = 'auto';
      saveDayOverride('auto');
    }
    daySelect.value = state.dayOverride;
    daySelect.addEventListener('change', () => {
      state.dayOverride = daySelect.value;
      saveDayOverride(state.dayOverride);
      render();
    });
    topRow.append(dayLabel, daySelect);
    body.appendChild(topRow);

    // Hero countdown section
    const hero = el('div', 'vb-bell-hero');
    const statusRow = el('div', 'vb-bell-status-row');
    const statusLabel = el('div', 'vb-bell-status-label');
    const dot = el('span', `vb-bell-dot ${evalResult.status}`);
    const statusText = el('span', '', evalResult.headline);
    statusLabel.append(dot, statusText);
    const dayBadge = el('span', 'vb-bell-muted', evalResult.dayLabel);
    statusRow.append(statusLabel, dayBadge);

    const countdown = el('div', 'vb-bell-countdown', evalResult.countdown);
    const caption = el('div', 'vb-bell-caption', evalResult.caption);

    const track = el('div', 'vb-bell-progress-track');
    const progressFill = el('div', 'vb-bell-progress-fill');
    progressFill.style.width = `${evalResult.progress.toFixed(1)}%`;
    track.appendChild(progressFill);

    const nextRow = el('div', 'vb-bell-next-row');
    const nextLabel = el('span', 'vb-bell-next-label', 'Up next');
    const nextVal = el('span', '', evalResult.nextText);
    nextRow.append(nextLabel, nextVal);

    hero.append(statusRow, countdown, caption, track, nextRow);
    body.appendChild(hero);

    // Compact period timetable
    const periodRows = [];
    if (evalResult.periods.length > 0) {
      const table = el('div', 'vb-bell-table');
      evalResult.periods.forEach((p, idx) => {
        const row = el('div', 'vb-bell-period-row');
        if (idx === evalResult.activePeriodIndex) row.classList.add('is-active');
        const nameEl = el('span', '', p.name);
        const timeEl = el('span', 'vb-bell-period-time', `${formatTime12h(p.start)} – ${formatTime12h(p.end)}`);
        row.append(nameEl, timeEl);
        table.appendChild(row);
        periodRows.push(row);
      });
      body.appendChild(table);
    }

    // 2-minute reminder toggle
    const reminderRow = el('label', 'vb-bell-toggle-row');
    const reminderText = el('span', '', 'Notify 2 minutes before period ends');
    const reminderBox = document.createElement('input');
    reminderBox.type = 'checkbox';
    reminderBox.checked = state.reminderEnabled;
    reminderBox.addEventListener('change', () => {
      state.reminderEnabled = reminderBox.checked;
      saveReminderEnabled(state.reminderEnabled);
    });
    reminderRow.append(reminderText, reminderBox);
    body.appendChild(reminderRow);

    todayRefs = { dot, statusText, dayBadge, countdown, caption, progressFill, nextVal, periodRows };
  }


  const { renderCustomizeTab, renderDirectoryTab, renderPublishTab, loadDirectory } = createBellSecondaryTabs({
    state,
    body,
    updateHeader,
    renderBannerNode,
    render: () => render(),
  });

  function render() {
    updateHeader();
    updateTabsUI();
    todayRefs = null;
    body.textContent = '';

    const bannerNode = renderBannerNode();
    if (bannerNode) body.appendChild(bannerNode);

    if (state.activeTab === 'today') renderTodayTab();
    else if (state.activeTab === 'customize') renderCustomizeTab();
    else if (state.activeTab === 'directory') renderDirectoryTab();
    else if (state.activeTab === 'publish') renderPublishTab();

    updateTodayTick();
  }

  const closePopup = () => {
    popup.classList.remove('open');
    bellBtn?.setAttribute('aria-expanded', 'false');
  };

  const togglePopup = () => {
    const opening = !popup.classList.contains('open');
    popup.classList.toggle('open', opening);
    bellBtn?.setAttribute('aria-expanded', String(opening));
    if (opening) render();
  };

  bellBtn?.addEventListener('click', togglePopup);
  closeBtn.addEventListener('click', closePopup);

  // Sync user's saved cloud bell schedule if signed in
  const onAuthReady = async () => {
    const synced = await loadUserSyncedSchedule();
    if (synced) {
      state.activeSchedule = synced;
      if (popup.classList.contains('open')) render();
      else updateTodayTick();
    } else if (popup.classList.contains('open') && state.activeTab === 'publish') {
      render();
    }
  };
  window.addEventListener('authProfileReady', onAuthReady);
  if (window.AuthCore?.profileReady && window.AuthCore?.currentUser) {
    onAuthReady();
  }

  const timer = window.setInterval(updateTodayTick, 1000);
  updateTodayTick();

  return () => {
    window.clearInterval(timer);
    bellBtn?.removeEventListener('click', togglePopup);
    window.removeEventListener('authProfileReady', onAuthReady);
    popup.remove();
  };
}

