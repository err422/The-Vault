/**
 * @fileoverview Customizable Bell Schedule Browser Extension UI.
 * Anchored inside Vault Browser toolbar (Today countdown, Custom Schedule Builder,
 * Community Directory & Share Code importer, and Publish manager).
 * All dynamic data is rendered via safe DOM APIs (no HTML string interpolation).
 *
 * @module os/ui/BellExtension
 */

import notificationManager from '../core/NotificationManager.js';
import { createUiIconEl } from './IconRegistry.js';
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
} from '../services/BellScheduleService.js';

const STYLE_ID = 'vault-bell-extension-styles';
const WEEKDAYS = [
  { key: 1, short: 'Mon' },
  { key: 2, short: 'Tue' },
  { key: 3, short: 'Wed' },
  { key: 4, short: 'Thu' },
  { key: 5, short: 'Fri' }
];

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .vb-bell-popup {
      position: absolute;
      top: 88px;
      right: 12px;
      z-index: 220;
      width: min(410px, calc(100% - 24px));
      max-height: calc(100% - 104px);
      display: none;
      flex-direction: column;
      background: #0e0a1a;
      border: 1px solid rgba(255, 255, 255, 0.11);
      border-radius: 14px;
      box-shadow: 0 22px 60px rgba(0, 0, 0, 0.72);
      color: #f3effb;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 12.5px;
      overflow: hidden;
      box-sizing: border-box;
    }
    .vb-bell-popup * { box-sizing: border-box; }
    .vb-bell-popup.open { display: flex; }

    .vb-bell-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 13px 16px 11px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      background: #140f24;
    }
    .vb-bell-school {
      font-size: 14px;
      font-weight: 700;
      color: #ffffff;
      line-height: 1.25;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vb-bell-meta {
      margin-top: 2px;
      font-size: 11px;
      color: #9e93b8;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .vb-bell-close {
      flex: 0 0 auto;
      width: 28px;
      height: 28px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 7px;
      background: transparent;
      color: #c8bfe0;
      cursor: pointer;
      display: grid;
      place-items: center;
      font-size: 13px;
    }
    .vb-bell-close:hover { background: rgba(255, 255, 255, 0.08); color: #fff; }

    .vb-bell-tabs {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      background: #110c1f;
    }
    .vb-bell-tab {
      position: relative;
      padding: 10px 6px;
      border: none;
      background: transparent;
      color: #9e93b8;
      font: inherit;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: color 0.15s, background 0.15s;
    }
    .vb-bell-tab:hover { color: #e9e2f8; background: rgba(255, 255, 255, 0.03); }
    .vb-bell-tab.active { color: #ffffff; }
    .vb-bell-tab.active::after {
      content: "";
      position: absolute;
      left: 10px;
      right: 10px;
      bottom: 0;
      height: 2px;
      background: #8b5cf6;
      border-radius: 2px 2px 0 0;
    }

    .vb-bell-body {
      flex: 1;
      overflow-y: auto;
      padding: 14px 16px 16px;
      scrollbar-width: thin;
      scrollbar-color: rgba(139, 92, 246, 0.35) transparent;
    }

    .vb-bell-banner {
      padding: 8px 11px;
      border-radius: 8px;
      font-size: 12px;
      line-height: 1.4;
      margin-bottom: 12px;
      border: 1px solid rgba(139, 92, 246, 0.35);
      background: rgba(139, 92, 246, 0.14);
      color: #e9ddff;
    }
    .vb-bell-banner.error {
      border-color: rgba(220, 38, 38, 0.45);
      background: rgba(220, 38, 38, 0.15);
      color: #fecaca;
    }
    .vb-bell-banner.success {
      border-color: rgba(22, 163, 74, 0.45);
      background: rgba(22, 163, 74, 0.15);
      color: #bbf7d0;
    }

    .vb-bell-row-between {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .vb-bell-select,
    .vb-bell-input {
      background: #171227;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 8px;
      color: #ffffff;
      font: inherit;
      font-size: 12.5px;
      padding: 7px 10px;
      outline: none;
    }
    .vb-bell-select:focus,
    .vb-bell-input:focus {
      border-color: #8b5cf6;
      box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.2);
    }
    .vb-bell-input { width: 100%; }

    .vb-bell-hero {
      margin-top: 12px;
      padding: 14px 0;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .vb-bell-status-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .vb-bell-status-label {
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 13px;
      font-weight: 600;
      color: #e9e2f8;
    }
    .vb-bell-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #64748b;
      flex: 0 0 auto;
    }
    .vb-bell-dot.active { background: #16a34a; }
    .vb-bell-dot.ending,
    .vb-bell-dot.passing { background: #d97706; }

    .vb-bell-countdown {
      margin: 6px 0 4px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-variant-numeric: tabular-nums;
      font-size: 36px;
      font-weight: 700;
      letter-spacing: -0.03em;
      line-height: 1.1;
      color: #ffffff;
    }
    .vb-bell-caption {
      font-size: 12px;
      color: #a99ec2;
    }
    .vb-bell-progress-track {
      margin-top: 11px;
      height: 3px;
      width: 100%;
      background: rgba(255, 255, 255, 0.09);
      border-radius: 99px;
      overflow: hidden;
    }
    .vb-bell-progress-fill {
      height: 100%;
      width: 0%;
      background: #8b5cf6;
      transition: width 0.5s linear;
    }
    .vb-bell-next-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-top: 10px;
      font-size: 12px;
      color: #c8bfe0;
    }
    .vb-bell-next-label { color: #8c80a6; }

    .vb-bell-table {
      margin-top: 12px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }
    .vb-bell-period-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      min-height: 35px;
      padding: 6px 8px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      font-size: 12.5px;
    }
    .vb-bell-period-row.is-active {
      background: rgba(139, 92, 246, 0.14);
      border-left: 2px solid #8b5cf6;
      padding-left: 6px;
      color: #ffffff;
      font-weight: 600;
    }
    .vb-bell-period-time {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-variant-numeric: tabular-nums;
      font-size: 11.5px;
      color: #a99ec2;
      white-space: nowrap;
    }
    .vb-bell-period-row.is-active .vb-bell-period-time { color: #ddd6fe; }

    .vb-bell-toggle-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-top: 12px;
      padding-top: 10px;
      color: #b4a9cc;
      font-size: 12px;
      cursor: pointer;
    }
    .vb-bell-toggle-row input { accent-color: #8b5cf6; cursor: pointer; }

    .vb-bell-section-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.07em;
      color: #968ab2;
      margin: 14px 0 8px;
    }
    .vb-bell-section-title:first-child { margin-top: 0; }

    .vb-bell-btn {
      padding: 7px 12px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.05);
      color: #f3effb;
      font: inherit;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s, border-color 0.15s;
    }
    .vb-bell-btn:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.24);
    }
    .vb-bell-btn.primary {
      background: #8b5cf6;
      border-color: #8b5cf6;
      color: #ffffff;
    }
    .vb-bell-btn.primary:hover:not(:disabled) { background: #7c3aed; border-color: #7c3aed; }
    .vb-bell-btn.danger {
      border-color: rgba(220, 38, 38, 0.45);
      color: #fca5a5;
      background: rgba(220, 38, 38, 0.08);
    }
    .vb-bell-btn.danger:hover:not(:disabled) { background: rgba(220, 38, 38, 0.18); }
    .vb-bell-btn:disabled { opacity: 0.55; cursor: not-allowed; }

    .vb-bell-field { margin-bottom: 10px; }
    .vb-bell-field label {
      display: block;
      margin-bottom: 4px;
      font-size: 11.5px;
      color: #b5aad0;
      font-weight: 600;
    }

    .vb-bell-weekdays {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 6px;
    }
    .vb-bell-weekday-cell {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .vb-bell-weekday-cell span {
      font-size: 11px;
      color: #9e93b8;
      text-align: center;
      font-weight: 600;
    }
    .vb-bell-weekday-cell select {
      width: 100%;
      padding: 5px 4px;
      font-size: 11px;
    }

    .vb-bell-editor-row {
      display: grid;
      grid-template-columns: 1fr 82px 82px 26px;
      gap: 5px;
      align-items: center;
      margin-bottom: 6px;
    }
    .vb-bell-editor-row input { padding: 6px 7px; font-size: 11.5px; min-width: 0; }
    .vb-bell-editor-row input[type="time"] {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-variant-numeric: tabular-nums;
      padding: 5px 4px;
    }
    .vb-bell-icon-btn {
      width: 26px;
      height: 28px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 6px;
      background: transparent;
      color: #b5aad0;
      cursor: pointer;
      display: grid;
      place-items: center;
    }
    .vb-bell-icon-btn:hover { color: #fca5a5; border-color: rgba(220, 38, 38, 0.45); }

    .vb-bell-dir-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 0;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .vb-bell-dir-name {
      font-size: 13px;
      font-weight: 600;
      color: #ffffff;
    }
    .vb-bell-dir-sub {
      margin-top: 2px;
      font-size: 11px;
      color: #9e93b8;
      font-variant-numeric: tabular-nums;
    }
    .vb-bell-skeleton {
      height: 44px;
      margin: 8px 0;
      border-radius: 6px;
      background: rgba(255, 255, 255, 0.05);
    }
    .vb-bell-code-box {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 12px;
      border: 1px solid rgba(139, 92, 246, 0.4);
      border-radius: 9px;
      background: rgba(139, 92, 246, 0.1);
      margin: 10px 0;
    }
    .vb-bell-code-val {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-variant-numeric: tabular-nums;
      font-size: 16px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #ffffff;
    }
    .vb-bell-muted { color: #968ab2; font-size: 12px; line-height: 1.5; }
  `;
  document.head.appendChild(style);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

export function mountBellExtension(containerEl, bellBtn) {
  injectStyles();

  let activeSchedule = loadActiveSchedule();
  let dayOverride = loadDayOverride();
  let reminderEnabled = loadReminderEnabled();
  let activeTab = 'today'; // 'today' | 'customize' | 'directory' | 'publish'
  let banner = null; // { type: 'info'|'success'|'error', text: string }
  let draft = null;
  let editDayKey = null;

  let directoryItems = [];
  let directoryLoaded = false;
  let directoryLoading = false;
  let directoryError = '';
  let directorySearch = '';
  let lastRemindedPeriodKey = '';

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
      banner = null;
      activeTab = t.id;
      if (t.id === 'customize') {
        draft = JSON.parse(JSON.stringify(activeSchedule));
        editDayKey = Object.keys(draft.dayTypes)[0] || null;
      }
      if (t.id === 'directory' && !directoryLoaded && !directoryLoading) {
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
    schoolTitleEl.textContent = activeSchedule.schoolName || 'Bell Schedule';
    const metaParts = [];
    if (activeSchedule.location) metaParts.push(activeSchedule.location);
    if (activeSchedule.shareCode) metaParts.push(activeSchedule.shareCode);
    const nowStr = new Date().toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    metaParts.push(nowStr);
    schoolMetaEl.textContent = metaParts.join(' · ');
  }

  function updateTabsUI() {
    tabButtons.forEach((btn, id) => {
      const isActive = id === activeTab;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });
  }

  function renderBannerNode() {
    if (!banner?.text) return null;
    const node = el('div', `vb-bell-banner ${banner.type || ''}`, banner.text);
    node.setAttribute('role', 'status');
    return node;
  }

  function updateTodayTick() {
    const evalResult = evaluateSchedule(activeSchedule, dayOverride, new Date());

    // Optional 2-minute period ending reminder
    if (
      reminderEnabled &&
      evalResult.status === 'ending' &&
      evalResult.remainingMs !== null &&
      evalResult.remainingMs <= 120000 &&
      evalResult.remainingMs > 110000
    ) {
      const key = `${evalResult.dayKey}:${evalResult.headline}:${new Date().toDateString()}`;
      if (lastRemindedPeriodKey !== key) {
        lastRemindedPeriodKey = key;
        notificationManager.notify({
          title: activeSchedule.schoolName || 'Bell Schedule',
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

    if (!todayRefs || activeTab !== 'today' || !popup.classList.contains('open')) return;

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
    const evalResult = evaluateSchedule(activeSchedule, dayOverride, new Date());

    // Day selector row
    const topRow = el('div', 'vb-bell-row-between');
    const dayLabel = el('span', 'vb-bell-muted', 'Active day');
    const daySelect = el('select', 'vb-bell-select');
    daySelect.setAttribute('aria-label', 'Select schedule day');

    const autoOpt = el('option', '', 'Automatic (weekday)');
    autoOpt.value = 'auto';
    daySelect.appendChild(autoOpt);

    Object.entries(activeSchedule.dayTypes).forEach(([key, dt]) => {
      const opt = el('option', '', dt.label);
      opt.value = key;
      daySelect.appendChild(opt);
    });
    const noneOpt = el('option', '', 'No school');
    noneOpt.value = 'none';
    daySelect.appendChild(noneOpt);

    if (dayOverride !== 'auto' && dayOverride !== 'none' && !activeSchedule.dayTypes[dayOverride]) {
      dayOverride = 'auto';
      saveDayOverride('auto');
    }
    daySelect.value = dayOverride;
    daySelect.addEventListener('change', () => {
      dayOverride = daySelect.value;
      saveDayOverride(dayOverride);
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
    reminderBox.checked = reminderEnabled;
    reminderBox.addEventListener('change', () => {
      reminderEnabled = reminderBox.checked;
      saveReminderEnabled(reminderEnabled);
    });
    reminderRow.append(reminderText, reminderBox);
    body.appendChild(reminderRow);

    todayRefs = { dot, statusText, dayBadge, countdown, caption, progressFill, nextVal, periodRows };
  }

  function renderCustomizeTab() {
    if (!draft) {
      draft = JSON.parse(JSON.stringify(activeSchedule));
      editDayKey = Object.keys(draft.dayTypes)[0] || null;
    }
    const dayKeys = Object.keys(draft.dayTypes);
    if (!editDayKey || !draft.dayTypes[editDayKey]) {
      editDayKey = dayKeys[0] || null;
    }

    // Starter presets row
    body.appendChild(el('div', 'vb-bell-section-title', 'Starter Templates'));
    const presetRow = el('div');
    presetRow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;';
    const presets = [
      { label: 'ETHS', create: createEthsPreset },
      { label: 'Standard 7-Period', create: createStandardPreset },
      { label: 'Blank School', create: createBlankPreset }
    ];
    presets.forEach((preset) => {
      const b = el('button', 'vb-bell-btn', preset.label);
      b.type = 'button';
      b.addEventListener('click', () => {
        draft = preset.create();
        editDayKey = Object.keys(draft.dayTypes)[0];
        banner = { type: 'info', text: `Loaded "${preset.label}" template. Edit below and click Save.` };
        render();
      });
      presetRow.appendChild(b);
    });
    body.appendChild(presetRow);

    // School info
    body.appendChild(el('div', 'vb-bell-section-title', 'School Details'));
    const nameField = el('div', 'vb-bell-field');
    nameField.appendChild(el('label', '', 'School name'));
    const nameInput = el('input', 'vb-bell-input');
    nameInput.maxLength = 80;
    nameInput.placeholder = 'e.g. Lincoln High School';
    nameInput.value = draft.schoolName || '';
    nameInput.addEventListener('input', () => { draft.schoolName = nameInput.value; });
    nameField.appendChild(nameInput);

    const locField = el('div', 'vb-bell-field');
    locField.appendChild(el('label', '', 'City / State (optional)'));
    const locInput = el('input', 'vb-bell-input');
    locInput.maxLength = 60;
    locInput.placeholder = 'e.g. Chicago, IL';
    locInput.value = draft.location || '';
    locInput.addEventListener('input', () => { draft.location = locInput.value; });
    locField.appendChild(locInput);
    body.append(nameField, locField);

    // Weekday Auto-Mapping
    body.appendChild(el('div', 'vb-bell-section-title', 'Weekday Auto-Schedule'));
    const wdGrid = el('div', 'vb-bell-weekdays');
    WEEKDAYS.forEach((wd) => {
      const cell = el('div', 'vb-bell-weekday-cell');
      cell.appendChild(el('span', '', wd.short));
      const sel = el('select', 'vb-bell-select');
      dayKeys.forEach((k) => {
        const opt = el('option', '', draft.dayTypes[k].label);
        opt.value = k;
        sel.appendChild(opt);
      });
      const offOpt = el('option', '', 'Off');
      offOpt.value = 'none';
      sel.appendChild(offOpt);
      sel.value = draft.weekdayMap?.[wd.key] || dayKeys[0] || 'none';
      sel.addEventListener('change', () => {
        draft.weekdayMap[wd.key] = sel.value;
      });
      cell.appendChild(sel);
      wdGrid.appendChild(cell);
    });
    body.appendChild(wdGrid);

    // Day Type selector + management
    body.appendChild(el('div', 'vb-bell-section-title', 'Day Types & Periods'));
    const dtControlRow = el('div');
    dtControlRow.style.cssText = 'display:flex;gap:6px;margin-bottom:8px;';
    const dtSelect = el('select', 'vb-bell-select');
    dtSelect.style.flex = '1';
    dayKeys.forEach((k) => {
      const opt = el('option', '', draft.dayTypes[k].label);
      opt.value = k;
      dtSelect.appendChild(opt);
    });
    dtSelect.value = editDayKey;
    dtSelect.addEventListener('change', () => {
      editDayKey = dtSelect.value;
      render();
    });

    const addDtBtn = el('button', 'vb-bell-btn', '+ Day');
    addDtBtn.type = 'button';
    addDtBtn.disabled = dayKeys.length >= 8;
    addDtBtn.addEventListener('click', () => {
      const newKey = 'day' + (Date.now().toString(36).slice(-4));
      draft.dayTypes[newKey] = {
        label: `Schedule ${dayKeys.length + 1}`,
        periods: [{ name: 'Period 1', start: '08:00', end: '08:50' }]
      };
      editDayKey = newKey;
      render();
    });

    const delDtBtn = el('button', 'vb-bell-btn danger', 'Remove');
    delDtBtn.type = 'button';
    delDtBtn.disabled = dayKeys.length <= 1;
    delDtBtn.addEventListener('click', () => {
      if (dayKeys.length <= 1) return;
      delete draft.dayTypes[editDayKey];
      const remaining = Object.keys(draft.dayTypes);
      editDayKey = remaining[0];
      for (let d = 1; d <= 5; d++) {
        if (!draft.dayTypes[draft.weekdayMap[d]] && draft.weekdayMap[d] !== 'none') {
          draft.weekdayMap[d] = editDayKey;
        }
      }
      render();
    });
    dtControlRow.append(dtSelect, addDtBtn, delDtBtn);
    body.appendChild(dtControlRow);

    const activeDayDef = draft.dayTypes[editDayKey];
    if (activeDayDef) {
      const dtNameField = el('div', 'vb-bell-field');
      dtNameField.appendChild(el('label', '', 'Day type name'));
      const dtNameInput = el('input', 'vb-bell-input');
      dtNameInput.maxLength = 40;
      dtNameInput.value = activeDayDef.label || '';
      dtNameInput.addEventListener('input', () => {
        activeDayDef.label = dtNameInput.value;
        const opt = dtSelect.querySelector(`option[value="${editDayKey}"]`);
        if (opt) opt.textContent = dtNameInput.value || editDayKey;
      });
      dtNameField.appendChild(dtNameInput);
      body.appendChild(dtNameField);

      // Periods list
      activeDayDef.periods.forEach((period, idx) => {
        const row = el('div', 'vb-bell-editor-row');
        const pName = el('input', 'vb-bell-input');
        pName.placeholder = 'Period name';
        pName.maxLength = 48;
        pName.value = period.name || '';
        pName.addEventListener('input', () => { period.name = pName.value; });

        const pStart = el('input', 'vb-bell-input');
        pStart.type = 'time';
        pStart.value = period.start || '08:00';
        pStart.addEventListener('change', () => { period.start = pStart.value; });

        const pEnd = el('input', 'vb-bell-input');
        pEnd.type = 'time';
        pEnd.value = period.end || '08:50';
        pEnd.addEventListener('change', () => { period.end = pEnd.value; });

        const delBtn = el('button', 'vb-bell-icon-btn', '×');
        delBtn.type = 'button';
        delBtn.title = 'Remove period';
        delBtn.addEventListener('click', () => {
          activeDayDef.periods.splice(idx, 1);
          render();
        });

        row.append(pName, pStart, pEnd, delBtn);
        body.appendChild(row);
      });

      const addPeriodBtn = el('button', 'vb-bell-btn', '+ Add Period');
      addPeriodBtn.type = 'button';
      addPeriodBtn.disabled = activeDayDef.periods.length >= 20;
      addPeriodBtn.style.marginTop = '4px';
      addPeriodBtn.addEventListener('click', () => {
        const last = activeDayDef.periods[activeDayDef.periods.length - 1];
        activeDayDef.periods.push({
          name: `Period ${activeDayDef.periods.length + 1}`,
          start: last?.end || '08:00',
          end: '15:00'
        });
        render();
      });
      body.appendChild(addPeriodBtn);
    }

    // Save bar
    const footer = el('div', 'vb-bell-row-between');
    footer.style.cssText = 'margin-top:16px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.08);';
    const cancelBtn = el('button', 'vb-bell-btn', 'Discard');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => {
      draft = null;
      banner = null;
      activeTab = 'today';
      render();
    });

    const saveBtn = el('button', 'vb-bell-btn primary', 'Save Schedule');
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', () => {
      const err = validateSchedule(draft);
      if (err) {
        banner = { type: 'error', text: err };
        render();
        return;
      }
      activeSchedule = saveActiveSchedule(draft);
      draft = null;
      dayOverride = 'auto';
      saveDayOverride('auto');
      banner = { type: 'success', text: `Saved "${activeSchedule.schoolName}".` };
      activeTab = 'today';
      render();
    });
    footer.append(cancelBtn, saveBtn);
    body.appendChild(footer);
  }

  async function loadDirectory() {
    directoryLoading = true;
    directoryError = '';
    if (activeTab === 'directory') render();
    try {
      directoryItems = await fetchCommunityDirectory();
      directoryLoaded = true;
    } catch (err) {
      directoryError = err?.message || 'Could not load community schedules.';
    } finally {
      directoryLoading = false;
      if (activeTab === 'directory') render();
    }
  }

  function renderDirectoryTab() {
    // Share Code Import
    body.appendChild(el('div', 'vb-bell-section-title', 'Import by Share Code'));
    const codeRow = el('div');
    codeRow.style.cssText = 'display:flex;gap:6px;margin-bottom:14px;';
    const codeInput = el('input', 'vb-bell-input');
    codeInput.placeholder = 'Paste code (e.g. ETHS-4K9P)';
    codeInput.maxLength = 16;
    codeInput.style.cssText = 'flex:1;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;text-transform:uppercase;letter-spacing:0.06em;';
    const importCodeBtn = el('button', 'vb-bell-btn primary', 'Import');
    importCodeBtn.type = 'button';

    const runCodeImport = async () => {
      importCodeBtn.disabled = true;
      importCodeBtn.textContent = 'Finding…';
      try {
        const imported = await importByShareCode(codeInput.value);
        activeSchedule = saveActiveSchedule(imported);
        dayOverride = 'auto';
        saveDayOverride('auto');
        banner = { type: 'success', text: `Imported "${activeSchedule.schoolName}".` };
        activeTab = 'today';
        render();
      } catch (err) {
        banner = { type: 'error', text: err?.message || 'Could not import that code.' };
        render();
      }
    };
    importCodeBtn.addEventListener('click', runCodeImport);
    codeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') runCodeImport();
    });
    codeRow.append(codeInput, importCodeBtn);
    body.appendChild(codeRow);

    // Community Directory Header + Search
    const dirHeader = el('div', 'vb-bell-row-between');
    dirHeader.style.marginBottom = '8px';
    const dirTitle = el('div', 'vb-bell-section-title', 'Community School Directory');
    dirTitle.style.margin = '0';
    const refreshBtn = el('button', 'vb-bell-btn', 'Refresh');
    refreshBtn.type = 'button';
    refreshBtn.disabled = directoryLoading;
    refreshBtn.addEventListener('click', () => loadDirectory());
    dirHeader.append(dirTitle, refreshBtn);
    body.appendChild(dirHeader);

    const searchInput = el('input', 'vb-bell-input');
    searchInput.placeholder = 'Search by school name, city, or code…';
    searchInput.value = directorySearch;
    searchInput.style.marginBottom = '10px';
    searchInput.addEventListener('input', () => {
      directorySearch = searchInput.value;
      renderDirectoryList(listContainer);
    });
    body.appendChild(searchInput);

    const listContainer = el('div');
    body.appendChild(listContainer);
    renderDirectoryList(listContainer);
  }

  function renderDirectoryList(listContainer) {
    listContainer.textContent = '';

    if (directoryLoading) {
      for (let i = 0; i < 3; i++) listContainer.appendChild(el('div', 'vb-bell-skeleton'));
      return;
    }

    if (directoryError) {
      const errBox = el('div', 'vb-bell-banner error', directoryError);
      const retryBtn = el('button', 'vb-bell-btn', 'Try Again');
      retryBtn.type = 'button';
      retryBtn.addEventListener('click', () => loadDirectory());
      listContainer.append(errBox, retryBtn);
      return;
    }

    // Always include ETHS built-in preset at bottom if not already in directory
    const combined = [...directoryItems];
    if (!combined.some((item) => item.shareCode === 'ETHS-0001')) {
      combined.push(createEthsPreset());
    }

    const q = directorySearch.trim().toLowerCase();
    const filtered = q
      ? combined.filter((item) =>
          (item.schoolName || '').toLowerCase().includes(q) ||
          (item.location || '').toLowerCase().includes(q) ||
          (item.shareCode || '').toLowerCase().includes(q)
        )
      : combined;

    if (filtered.length === 0) {
      const empty = el('div', 'vb-bell-muted', 'No schools match that search yet. Build yours in Customize and publish it for classmates!');
      empty.style.padding = '16px 0';
      listContainer.appendChild(empty);
      return;
    }

    filtered.forEach((item) => {
      const row = el('div', 'vb-bell-dir-item');
      const info = el('div');
      info.style.minWidth = '0';
      const name = el('div', 'vb-bell-dir-name', item.schoolName);
      const dayCount = Object.keys(item.dayTypes || {}).length;
      const parts = [];
      if (item.location) parts.push(item.location);
      parts.push(`${dayCount} ${dayCount === 1 ? 'schedule' : 'schedules'}`);
      if (item.authorName) parts.push(`by ${item.authorName}`);
      if (item.shareCode) parts.push(item.shareCode);
      const sub = el('div', 'vb-bell-dir-sub', parts.join(' · '));
      info.append(name, sub);

      const useBtn = el('button', 'vb-bell-btn', 'Import');
      useBtn.type = 'button';
      useBtn.addEventListener('click', () => {
        activeSchedule = saveActiveSchedule(item);
        dayOverride = 'auto';
        saveDayOverride('auto');
        banner = { type: 'success', text: `Switched to "${activeSchedule.schoolName}".` };
        activeTab = 'today';
        render();
      });
      row.append(info, useBtn);
      listContainer.appendChild(row);
    });
  }

  function renderPublishTab() {
    const user = window.AuthCore?.currentUser;
    const dayCount = Object.keys(activeSchedule.dayTypes || {}).length;
    const periodCount = Object.values(activeSchedule.dayTypes || {}).reduce(
      (sum, dt) => sum + (dt.periods?.length || 0), 0
    );

    body.appendChild(el('div', 'vb-bell-section-title', 'Current Active Schedule'));
    const summaryName = el('div', 'vb-bell-dir-name', activeSchedule.schoolName || 'Untitled School');
    const summaryParts = [];
    if (activeSchedule.location) summaryParts.push(activeSchedule.location);
    summaryParts.push(`${dayCount} day ${dayCount === 1 ? 'type' : 'types'}`);
    summaryParts.push(`${periodCount} total periods`);
    const summaryMeta = el('div', 'vb-bell-dir-sub', summaryParts.join(' · '));
    body.append(summaryName, summaryMeta);

    if (!user?.uid) {
      const guestMsg = el(
        'p',
        'vb-bell-muted',
        'Sign in with Email or Google to publish your school schedule to the community directory and generate a shareable import code.'
      );
      guestMsg.style.margin = '14px 0 12px';
      const signInBtn = el('button', 'vb-bell-btn primary', 'Sign In to Publish');
      signInBtn.type = 'button';
      signInBtn.addEventListener('click', () => {
        window.AuthUI?.showModal?.('signin');
      });
      body.append(guestMsg, signInBtn);
      return;
    }

    const isOwnerPublished = Boolean(activeSchedule.publishedId && activeSchedule.authorUid === user.uid);

    if (isOwnerPublished && activeSchedule.shareCode) {
      const codeBox = el('div', 'vb-bell-code-box');
      const codeLeft = el('div');
      codeLeft.append(
        el('div', 'vb-bell-muted', 'Share code for classmates'),
        el('div', 'vb-bell-code-val', activeSchedule.shareCode)
      );
      const copyBtn = el('button', 'vb-bell-btn', 'Copy Code');
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(activeSchedule.shareCode);
          copyBtn.textContent = 'Copied';
          window.setTimeout(() => { copyBtn.textContent = 'Copy Code'; }, 1800);
        } catch {
          banner = { type: 'info', text: `Share code: ${activeSchedule.shareCode}` };
          render();
        }
      });
      codeBox.append(codeLeft, copyBtn);
      body.appendChild(codeBox);
    } else {
      const info = el(
        'p',
        'vb-bell-muted',
        'Publishing makes your school schedule searchable in the directory and creates a short code classmates can paste to import it instantly.'
      );
      info.style.margin = '12px 0';
      body.appendChild(info);
    }

    const actionRow = el('div');
    actionRow.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;';

    const publishBtn = el(
      'button',
      'vb-bell-btn primary',
      isOwnerPublished ? 'Update Published Schedule' : 'Publish to Directory'
    );
    publishBtn.type = 'button';
    publishBtn.addEventListener('click', async () => {
      publishBtn.disabled = true;
      publishBtn.textContent = 'Publishing…';
      try {
        activeSchedule = await publishScheduleToDirectory(activeSchedule);
        directoryLoaded = false;
        banner = {
          type: 'success',
          text: `Published! Share code ${activeSchedule.shareCode} with classmates.`
        };
        render();
      } catch (err) {
        banner = { type: 'error', text: err?.message || 'Could not publish schedule.' };
        render();
      }
    });
    actionRow.appendChild(publishBtn);

    if (isOwnerPublished) {
      const unpubBtn = el('button', 'vb-bell-btn danger', 'Unpublish');
      unpubBtn.type = 'button';
      unpubBtn.addEventListener('click', async () => {
        unpubBtn.disabled = true;
        unpubBtn.textContent = 'Removing…';
        try {
          await deletePublishedSchedule(activeSchedule.publishedId);
          activeSchedule = saveActiveSchedule({
            ...activeSchedule,
            publishedId: null,
            shareCode: '',
            authorUid: null
          });
          directoryLoaded = false;
          banner = { type: 'info', text: 'Removed from the community directory. Your local copy is still saved.' };
          render();
        } catch (err) {
          banner = { type: 'error', text: err?.message || 'Could not remove published schedule.' };
          render();
        }
      });
      actionRow.appendChild(unpubBtn);
    }

    body.appendChild(actionRow);
  }

  function render() {
    updateHeader();
    updateTabsUI();
    todayRefs = null;
    body.textContent = '';

    const bannerNode = renderBannerNode();
    if (bannerNode) body.appendChild(bannerNode);

    if (activeTab === 'today') renderTodayTab();
    else if (activeTab === 'customize') renderCustomizeTab();
    else if (activeTab === 'directory') renderDirectoryTab();
    else if (activeTab === 'publish') renderPublishTab();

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
      activeSchedule = synced;
      if (popup.classList.contains('open')) render();
      else updateTodayTick();
    } else if (popup.classList.contains('open') && activeTab === 'publish') {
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
