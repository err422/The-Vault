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

import { WEEKDAYS, el, VB_BELL_CLS } from './constants.js';

export function createBellSecondaryTabs(ctx) {
  const { state, body, updateHeader, renderBannerNode, render } = ctx;

  function renderCustomizeTab() {
    if (!state.draft) {
      state.draft = JSON.parse(JSON.stringify(state.activeSchedule));
      state.editDayKey = Object.keys(state.draft.dayTypes)[0] || null;
    }
    const dayKeys = Object.keys(state.draft.dayTypes);
    if (!state.editDayKey || !state.draft.dayTypes[state.editDayKey]) {
      state.editDayKey = dayKeys[0] || null;
    }

    // Starter presets row
    body.appendChild(el('div', VB_BELL_CLS.sectionTitle, 'Starter Templates'));
    const presetRow = el('div');
    presetRow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;';
    const presets = [
      { label: 'ETHS', create: createEthsPreset },
      { label: 'Standard 7-Period', create: createStandardPreset },
      { label: 'Blank School', create: createBlankPreset }
    ];
    presets.forEach((preset) => {
      const b = el('button', VB_BELL_CLS.btn, preset.label);
      b.type = 'button';
      b.addEventListener('click', () => {
        state.draft = preset.create();
        state.editDayKey = Object.keys(state.draft.dayTypes)[0];
        state.banner = { type: 'info', text: `Loaded "${preset.label}" template. Edit below and click Save.` };
        render();
      });
      presetRow.appendChild(b);
    });
    body.appendChild(presetRow);

    // School info
    body.appendChild(el('div', VB_BELL_CLS.sectionTitle, 'School Details'));
    const nameField = el('div', VB_BELL_CLS.field);
    nameField.appendChild(el('label', '', 'School name'));
    const nameInput = el('input', VB_BELL_CLS.input);
    nameInput.maxLength = 80;
    nameInput.placeholder = 'e.g. Lincoln High School';
    nameInput.value = state.draft.schoolName || '';
    nameInput.addEventListener('input', () => { state.draft.schoolName = nameInput.value; });
    nameField.appendChild(nameInput);

    const locField = el('div', VB_BELL_CLS.field);
    locField.appendChild(el('label', '', 'City / State (optional)'));
    const locInput = el('input', VB_BELL_CLS.input);
    locInput.maxLength = 60;
    locInput.placeholder = 'e.g. Chicago, IL';
    locInput.value = state.draft.location || '';
    locInput.addEventListener('input', () => { state.draft.location = locInput.value; });
    locField.appendChild(locInput);
    body.append(nameField, locField);

    // Weekday Auto-Mapping
    body.appendChild(el('div', VB_BELL_CLS.sectionTitle, 'Weekday Auto-Schedule'));
    const wdGrid = el('div', VB_BELL_CLS.weekdays);
    WEEKDAYS.forEach((wd) => {
      const cell = el('div', VB_BELL_CLS.weekdayCell);
      cell.appendChild(el('span', '', wd.short));
      const sel = el('select', VB_BELL_CLS.select);
      dayKeys.forEach((k) => {
        const opt = el('option', '', state.draft.dayTypes[k].label);
        opt.value = k;
        sel.appendChild(opt);
      });
      const offOpt = el('option', '', 'Off');
      offOpt.value = 'none';
      sel.appendChild(offOpt);
      sel.value = state.draft.weekdayMap?.[wd.key] || dayKeys[0] || 'none';
      sel.addEventListener('change', () => {
        state.draft.weekdayMap[wd.key] = sel.value;
      });
      cell.appendChild(sel);
      wdGrid.appendChild(cell);
    });
    body.appendChild(wdGrid);

    // Day Type selector + management
    body.appendChild(el('div', VB_BELL_CLS.sectionTitle, 'Day Types & Periods'));
    const dtControlRow = el('div');
    dtControlRow.style.cssText = 'display:flex;gap:6px;margin-bottom:8px;';
    const dtSelect = el('select', VB_BELL_CLS.select);
    dtSelect.style.flex = '1';
    dayKeys.forEach((k) => {
      const opt = el('option', '', state.draft.dayTypes[k].label);
      opt.value = k;
      dtSelect.appendChild(opt);
    });
    dtSelect.value = state.editDayKey;
    dtSelect.addEventListener('change', () => {
      state.editDayKey = dtSelect.value;
      render();
    });

    const addDtBtn = el('button', VB_BELL_CLS.btn, '+ Day');
    addDtBtn.type = 'button';
    addDtBtn.disabled = dayKeys.length >= 8;
    addDtBtn.addEventListener('click', () => {
      const newKey = 'day' + (Date.now().toString(36).slice(-4));
      state.draft.dayTypes[newKey] = {
        label: `Schedule ${dayKeys.length + 1}`,
        periods: [{ name: 'Period 1', start: '08:00', end: '08:50' }]
      };
      state.editDayKey = newKey;
      render();
    });

    const delDtBtn = el('button', `${VB_BELL_CLS.btn} danger`, 'Remove');
    delDtBtn.type = 'button';
    delDtBtn.disabled = dayKeys.length <= 1;
    delDtBtn.addEventListener('click', () => {
      if (dayKeys.length <= 1) return;
      delete state.draft.dayTypes[state.editDayKey];
      const remaining = Object.keys(state.draft.dayTypes);
      state.editDayKey = remaining[0];
      for (let d = 1; d <= 5; d++) {
        if (!state.draft.dayTypes[state.draft.weekdayMap[d]] && state.draft.weekdayMap[d] !== 'none') {
          state.draft.weekdayMap[d] = state.editDayKey;
        }
      }
      render();
    });
    dtControlRow.append(dtSelect, addDtBtn, delDtBtn);
    body.appendChild(dtControlRow);

    const activeDayDef = state.draft.dayTypes[state.editDayKey];
    if (activeDayDef) {
      const dtNameField = el('div', VB_BELL_CLS.field);
      dtNameField.appendChild(el('label', '', 'Day type name'));
      const dtNameInput = el('input', VB_BELL_CLS.input);
      dtNameInput.maxLength = 40;
      dtNameInput.value = activeDayDef.label || '';
      dtNameInput.addEventListener('input', () => {
        activeDayDef.label = dtNameInput.value;
        const opt = dtSelect.querySelector(`option[value="${state.editDayKey}"]`);
        if (opt) opt.textContent = dtNameInput.value || state.editDayKey;
      });
      dtNameField.appendChild(dtNameInput);
      body.appendChild(dtNameField);

      // Periods list
      activeDayDef.periods.forEach((period, idx) => {
        const row = el('div', VB_BELL_CLS.editorRow);
        const pName = el('input', VB_BELL_CLS.input);
        pName.placeholder = 'Period name';
        pName.maxLength = 48;
        pName.value = period.name || '';
        pName.addEventListener('input', () => { period.name = pName.value; });

        const pStart = el('input', VB_BELL_CLS.input);
        pStart.type = 'time';
        pStart.value = period.start || '08:00';
        pStart.addEventListener('change', () => { period.start = pStart.value; });

        const pEnd = el('input', VB_BELL_CLS.input);
        pEnd.type = 'time';
        pEnd.value = period.end || '08:50';
        pEnd.addEventListener('change', () => { period.end = pEnd.value; });

        const delBtn = el('button', VB_BELL_CLS.iconBtn, '×');
        delBtn.type = 'button';
        delBtn.title = 'Remove period';
        delBtn.addEventListener('click', () => {
          activeDayDef.periods.splice(idx, 1);
          render();
        });

        row.append(pName, pStart, pEnd, delBtn);
        body.appendChild(row);
      });

      const addPeriodBtn = el('button', VB_BELL_CLS.btn, '+ Add Period');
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
    const footer = el('div', VB_BELL_CLS.rowBetween);
    footer.style.cssText = 'margin-top:16px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.08);';
    const cancelBtn = el('button', VB_BELL_CLS.btn, 'Discard');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => {
      state.draft = null;
      state.banner = null;
      state.activeTab = 'today';
      render();
    });

    const saveBtn = el('button', `${VB_BELL_CLS.btn} primary`, 'Save Schedule');
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', () => {
      const err = validateSchedule(state.draft);
      if (err) {
        state.banner = { type: 'error', text: err };
        render();
        return;
      }
      state.activeSchedule = saveActiveSchedule(state.draft);
      state.draft = null;
      state.dayOverride = 'auto';
      saveDayOverride('auto');
      state.banner = { type: 'success', text: `Saved "${state.activeSchedule.schoolName}".` };
      state.activeTab = 'today';
      render();
    });
    footer.append(cancelBtn, saveBtn);
    body.appendChild(footer);
  }

  async function loadDirectory() {
    state.directoryLoading = true;
    state.directoryError = '';
    if (state.activeTab === 'directory') render();
    try {
      state.directoryItems = await fetchCommunityDirectory();
      state.directoryLoaded = true;
    } catch (err) {
      state.directoryError = err?.message || 'Could not load community schedules.';
    } finally {
      state.directoryLoading = false;
      if (state.activeTab === 'directory') render();
    }
  }

  function renderDirectoryTab() {
    // Share Code Import
    body.appendChild(el('div', VB_BELL_CLS.sectionTitle, 'Import by Share Code'));
    const codeRow = el('div');
    codeRow.style.cssText = 'display:flex;gap:6px;margin-bottom:14px;';
    const codeInput = el('input', VB_BELL_CLS.input);
    codeInput.placeholder = 'Paste code (e.g. ETHS-4K9P)';
    codeInput.maxLength = 16;
    codeInput.style.cssText = 'flex:1;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;text-transform:uppercase;letter-spacing:0.06em;';
    const importCodeBtn = el('button', `${VB_BELL_CLS.btn} primary`, 'Import');
    importCodeBtn.type = 'button';

    const runCodeImport = async () => {
      importCodeBtn.disabled = true;
      importCodeBtn.textContent = 'Finding…';
      try {
        const imported = await importByShareCode(codeInput.value);
        state.activeSchedule = saveActiveSchedule(imported);
        state.dayOverride = 'auto';
        saveDayOverride('auto');
        state.banner = { type: 'success', text: `Imported "${state.activeSchedule.schoolName}".` };
        state.activeTab = 'today';
        render();
      } catch (err) {
        state.banner = { type: 'error', text: err?.message || 'Could not import that code.' };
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
    const dirHeader = el('div', VB_BELL_CLS.rowBetween);
    dirHeader.style.marginBottom = '8px';
    const dirTitle = el('div', VB_BELL_CLS.sectionTitle, 'Community School Directory');
    dirTitle.style.margin = '0';
    const refreshBtn = el('button', VB_BELL_CLS.btn, 'Refresh');
    refreshBtn.type = 'button';
    refreshBtn.disabled = state.directoryLoading;
    refreshBtn.addEventListener('click', () => loadDirectory());
    dirHeader.append(dirTitle, refreshBtn);
    body.appendChild(dirHeader);

    const searchInput = el('input', VB_BELL_CLS.input);
    searchInput.placeholder = 'Search by school name, city, or code…';
    searchInput.value = state.directorySearch;
    searchInput.style.marginBottom = '10px';
    searchInput.addEventListener('input', () => {
      state.directorySearch = searchInput.value;
      renderDirectoryList(listContainer);
    });
    body.appendChild(searchInput);

    const listContainer = el('div');
    body.appendChild(listContainer);
    renderDirectoryList(listContainer);
  }

  function renderDirectoryList(listContainer) {
    listContainer.textContent = '';

    if (state.directoryLoading) {
      for (let i = 0; i < 3; i++) listContainer.appendChild(el('div', VB_BELL_CLS.skeleton));
      return;
    }

    if (state.directoryError) {
      const errBox = el('div', `${VB_BELL_CLS.banner} error`, state.directoryError);
      const retryBtn = el('button', VB_BELL_CLS.btn, 'Try Again');
      retryBtn.type = 'button';
      retryBtn.addEventListener('click', () => loadDirectory());
      listContainer.append(errBox, retryBtn);
      return;
    }

    // Always include ETHS built-in preset at bottom if not already in directory
    const combined = [...state.directoryItems];
    if (!combined.some((item) => item.shareCode === 'ETHS-0001')) {
      combined.push(createEthsPreset());
    }

    const q = state.directorySearch.trim().toLowerCase();
    const filtered = q
      ? combined.filter((item) =>
          (item.schoolName || '').toLowerCase().includes(q) ||
          (item.location || '').toLowerCase().includes(q) ||
          (item.shareCode || '').toLowerCase().includes(q)
        )
      : combined;

    if (filtered.length === 0) {
      const empty = el('div', VB_BELL_CLS.muted, 'No schools match that search yet. Build yours in Customize and publish it for classmates!');
      empty.style.padding = '16px 0';
      listContainer.appendChild(empty);
      return;
    }

    filtered.forEach((item) => {
      const row = el('div', VB_BELL_CLS.dirItem);
      const info = el('div');
      info.style.minWidth = '0';
      const name = el('div', VB_BELL_CLS.dirName, item.schoolName);
      const dayCount = Object.keys(item.dayTypes || {}).length;
      const parts = [];
      if (item.location) parts.push(item.location);
      parts.push(`${dayCount} ${dayCount === 1 ? 'schedule' : 'schedules'}`);
      if (item.authorName) parts.push(`by ${item.authorName}`);
      if (item.shareCode) parts.push(item.shareCode);
      const sub = el('div', VB_BELL_CLS.dirSub, parts.join(' · '));
      info.append(name, sub);

      const useBtn = el('button', VB_BELL_CLS.btn, 'Import');
      useBtn.type = 'button';
      useBtn.addEventListener('click', () => {
        state.activeSchedule = saveActiveSchedule(item);
        state.dayOverride = 'auto';
        saveDayOverride('auto');
        state.banner = { type: 'success', text: `Switched to "${state.activeSchedule.schoolName}".` };
        state.activeTab = 'today';
        render();
      });
      row.append(info, useBtn);
      listContainer.appendChild(row);
    });
  }

  function renderPublishTab() {
    const user = window.AuthCore?.currentUser;
    const dayCount = Object.keys(state.activeSchedule.dayTypes || {}).length;
    const periodCount = Object.values(state.activeSchedule.dayTypes || {}).reduce(
      (sum, dt) => sum + (dt.periods?.length || 0), 0
    );

    body.appendChild(el('div', VB_BELL_CLS.sectionTitle, 'Current Active Schedule'));
    const summaryName = el('div', VB_BELL_CLS.dirName, state.activeSchedule.schoolName || 'Untitled School');
    const summaryParts = [];
    if (state.activeSchedule.location) summaryParts.push(state.activeSchedule.location);
    summaryParts.push(`${dayCount} day ${dayCount === 1 ? 'type' : 'types'}`);
    summaryParts.push(`${periodCount} total periods`);
    const summaryMeta = el('div', VB_BELL_CLS.dirSub, summaryParts.join(' · '));
    body.append(summaryName, summaryMeta);

    if (!user?.uid) {
      const guestMsg = el(
        'p',
        VB_BELL_CLS.muted,
        'Sign in with Email or Google to publish your school schedule to the community directory and generate a shareable import code.'
      );
      guestMsg.style.margin = '14px 0 12px';
      const signInBtn = el('button', `${VB_BELL_CLS.btn} primary`, 'Sign In to Publish');
      signInBtn.type = 'button';
      signInBtn.addEventListener('click', () => {
        window.AuthUI?.showModal?.('signin');
      });
      body.append(guestMsg, signInBtn);
      return;
    }

    const isOwnerPublished = Boolean(state.activeSchedule.publishedId && state.activeSchedule.authorUid === user.uid);

    if (isOwnerPublished && state.activeSchedule.shareCode) {
      const codeBox = el('div', VB_BELL_CLS.codeBox);
      const codeLeft = el('div');
      codeLeft.append(
        el('div', VB_BELL_CLS.muted, 'Share code for classmates'),
        el('div', VB_BELL_CLS.codeVal, state.activeSchedule.shareCode)
      );
      const copyBtn = el('button', VB_BELL_CLS.btn, 'Copy Code');
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(state.activeSchedule.shareCode);
          copyBtn.textContent = 'Copied';
          window.setTimeout(() => { copyBtn.textContent = 'Copy Code'; }, 1800);
        } catch {
          state.banner = { type: 'info', text: `Share code: ${state.activeSchedule.shareCode}` };
          render();
        }
      });
      codeBox.append(codeLeft, copyBtn);
      body.appendChild(codeBox);
    } else {
      const info = el(
        'p',
        VB_BELL_CLS.muted,
        'Publishing makes your school schedule searchable in the directory and creates a short code classmates can paste to import it instantly.'
      );
      info.style.margin = '12px 0';
      body.appendChild(info);
    }

    const actionRow = el('div');
    actionRow.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;';

    const publishBtn = el(
      'button',
      `${VB_BELL_CLS.btn} primary`,
      isOwnerPublished ? 'Update Published Schedule' : 'Publish to Directory'
    );
    publishBtn.type = 'button';
    publishBtn.addEventListener('click', async () => {
      publishBtn.disabled = true;
      publishBtn.textContent = 'Publishing…';
      try {
        state.activeSchedule = await publishScheduleToDirectory(state.activeSchedule);
        state.directoryLoaded = false;
        state.banner = {
          type: 'success',
          text: `Published! Share code ${state.activeSchedule.shareCode} with classmates.`
        };
        render();
      } catch (err) {
        state.banner = { type: 'error', text: err?.message || 'Could not publish schedule.' };
        render();
      }
    });
    actionRow.appendChild(publishBtn);

    if (isOwnerPublished) {
      const unpubBtn = el('button', `${VB_BELL_CLS.btn} danger`, 'Unpublish');
      unpubBtn.type = 'button';
      unpubBtn.addEventListener('click', async () => {
        unpubBtn.disabled = true;
        unpubBtn.textContent = 'Removing…';
        try {
          await deletePublishedSchedule(state.activeSchedule.publishedId);
          state.activeSchedule = saveActiveSchedule({
            ...state.activeSchedule,
            publishedId: null,
            shareCode: '',
            authorUid: null
          });
          state.directoryLoaded = false;
          state.banner = { type: 'info', text: 'Removed from the community directory. Your local copy is still saved.' };
          render();
        } catch (err) {
          state.banner = { type: 'error', text: err?.message || 'Could not remove published schedule.' };
          render();
        }
      });
      actionRow.appendChild(unpubBtn);
    }

    body.appendChild(actionRow);
  }


  return {
    renderCustomizeTab,
    renderDirectoryTab,
    renderPublishTab,
    loadDirectory,
  };
}
