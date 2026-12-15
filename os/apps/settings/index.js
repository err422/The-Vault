/**
 * settings/index.js - VaultOS Settings app shell (Appearance, Desktop, Display, System,
 * Workspaces, Shortcuts, and Account).
 * Everything here writes straight to SettingsManager, which handles CompactCodec + Firebase sync.
 */
import settingsManager from '../../core/SettingsManager.js';
import soundEngine from '../../core/SoundEngine.js';
import store from '../../core/Store.js';
import windowManager from '../../core/WindowManager.js';
import notificationManager from '../../core/NotificationManager.js';
import { VAULTOS_VERSION } from '../../core/Version.js';
import liveWallpaperEngine from '../../ui/LiveWallpaperEngine.js';
import shortcutManager from '../../core/ShortcutManager.js';
import { getUiIconSvg } from '../../ui/IconRegistry.js';
import { NAV_SECTIONS, escapeHtml, VSET_CLS } from './constants.js';
import { buildAppearanceSection } from './sections/appearanceSection.js';
import { buildDesktopSection } from './sections/desktopSection.js';
import { buildDisplaySection, buildSystemSection } from './sections/displaySystemSection.js';
import {
  buildWorkspaceSection,
  buildShortcutsSection,
  buildAccountSection
} from './sections/workspaceShortcutsAccountSection.js';
import { bindAppearanceHandlers } from './handlers/appearanceHandlers.js';
import { bindDesktopDisplayHandlers } from './handlers/desktopDisplayHandlers.js';
import { bindSystemAccountHandlers } from './handlers/systemAccountHandlers.js';

export const AppManifest = {
  id: 'settings',
  name: 'Settings',
  icon: 'settings',
  category: 'System',
  version: VAULTOS_VERSION,
  singleton: true,
  defaultSize: { width: 840, height: 600 },
  minSize: { width: 520, height: 400 },
  menus: [
    {
      label: 'Settings',
      items: [
        { label: 'Reset Settings to Defaults', action: 'settings:reset' },
        { label: 'Export Settings JSON', action: 'settings:export' },
        { label: 'Close', action: 'settings:close' }
      ]
    }
  ],

  async mount(containerEl, context) {
    const state = {
      activeSection: context?.section || 'appearance',
      searchQuery: '',
      searchDebounceTimer: null,
      activeWpCategory: 'all',
      suggestedAccentPrompt: null,
      videoLoadError: '',
      recordingQuickSwitch: false,
      quickSwitchKeyHandler: null,
      recordingShortcutId: null,
      shortcutKeyHandler: null,
      shortcutStatusMsg: '',
      activePeekBar: null,
      peekKeyHandler: null,
      quotaEstimate: 'Measuring storage...'
    };

    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate()
        .then((est) => {
          const usedMB = ((est.usage || 0) / (1024 * 1024)).toFixed(1);
          const totalMB = ((est.quota || 0) / (1024 * 1024)).toFixed(0);
          state.quotaEstimate = `${usedMB} MB used of ${totalMB} MB browser quota`;
          const el = containerEl.querySelector('#vset-storage-val');
          if (el) el.textContent = state.quotaEstimate;
        })
        .catch(() => { state.quotaEstimate = 'Storage quota unavailable'; });
    }

    containerEl.innerHTML = `
      <div class="${VSET_CLS.root}">
        <aside class="${VSET_CLS.sidebar}" aria-label="Settings sections">
          <div class="${VSET_CLS.sidebarTitle}">Settings</div>
          <div class="${VSET_CLS.searchWrap}">
            <span class="${VSET_CLS.searchIcon}">${getUiIconSvg('search', { size: 13 })}</span>
            <input type="text" id="vset-search-input" class="${VSET_CLS.searchInput}" placeholder="Search settings..." autocomplete="off">
          </div>
          <nav id="vset-nav-list">
            ${NAV_SECTIONS.map(sec => `
              <button type="button" class="${VSET_CLS.navBtn} ${sec.id === state.activeSection ? 'active' : ''}" data-sec="${sec.id}">
                <span class="${VSET_CLS.navIcon}">${getUiIconSvg(sec.icon, { size: 15 })}</span>
                <span>${sec.label}</span>
                <span class="${VSET_CLS.navChevron}" aria-hidden="true">&rsaquo;</span>
              </button>
            `).join('')}
          </nav>
          <div class="${VSET_CLS.sidebarFoot}">
            VaultOS Control Center<br>
            Every switch wired. No fakes.
          </div>
        </aside>

        <main class="${VSET_CLS.main}" id="vset-main-content"></main>
      </div>
    `;

    const rootEl = containerEl.querySelector('.vset-root');
    const mainEl = containerEl.querySelector('#vset-main-content');
    const searchInput = containerEl.querySelector('#vset-search-input');

    const stopRecordingQuickSwitch = () => {
      if (!state.recordingQuickSwitch) return;
      state.recordingQuickSwitch = false;
      settingsManager.setRecordingQuickSwitch(false);
      if (state.quickSwitchKeyHandler) {
        window.removeEventListener('keydown', state.quickSwitchKeyHandler, true);
        state.quickSwitchKeyHandler = null;
      }
    };

    const stopRecordingShortcut = () => {
      if (!state.recordingShortcutId) return;
      state.recordingShortcutId = null;
      shortcutManager.setRecording(false);
      if (state.shortcutKeyHandler) {
        window.removeEventListener('keydown', state.shortcutKeyHandler, true);
        state.shortcutKeyHandler = null;
      }
    };

    const closePeek = ({ commit = false, prevSnapshot = null, rerender = true } = {}) => {
      if (state.peekKeyHandler) {
        window.removeEventListener('keydown', state.peekKeyHandler, true);
        state.peekKeyHandler = null;
      }
      if (state.activePeekBar) {
        state.activePeekBar.remove();
        state.activePeekBar = null;
      }
      const winEl = rootEl.closest('.vault-window');
      if (winEl) {
        winEl.style.opacity = '';
        winEl.style.pointerEvents = '';
      }
      if (!commit && prevSnapshot) {
        settingsManager.setMany(prevSnapshot);
      }
      if (rerender) {
        render();
      }
    };

    const showConfirmModal = ({ title, body, confirmLabel, danger = true, onConfirm }) => {
      rootEl.querySelector('.vset-modal-backdrop')?.remove();
      const backdrop = document.createElement('div');
      backdrop.className = VSET_CLS.modalBackdrop;
      backdrop.innerHTML = `
        <div class="${VSET_CLS.modalCard}" role="alertdialog" aria-modal="true">
          <h3 class="${VSET_CLS.modalH3}">${escapeHtml(title)}</h3>
          <p class="${VSET_CLS.modalP}">${escapeHtml(body)}</p>
          <div class="${VSET_CLS.modalActions}">
            <button type="button" class="${VSET_CLS.btn}" id="vset-modal-cancel">Cancel</button>
            <button type="button" class="${danger ? VSET_CLS.btnDanger : VSET_CLS.btnPrimary}" id="vset-modal-ok">${escapeHtml(confirmLabel)}</button>
          </div>
        </div>
      `;
      backdrop.querySelector('#vset-modal-cancel').addEventListener('click', () => {
        soundEngine.playClick();
        backdrop.remove();
      });
      backdrop.querySelector('#vset-modal-ok').addEventListener('click', () => {
        soundEngine.playClick();
        backdrop.remove();
        onConfirm?.();
      });
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.remove();
      });
      rootEl.appendChild(backdrop);
    };

    const triggerExportJson = () => {
      const json = settingsManager.exportSettingsJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vaultos-settings-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notificationManager.notify({
        title: 'Settings Exported',
        message: 'Saved your VaultOS backup JSON file.',
        type: 'success',
        duration: 2600
      });
    };


    const buildSectionHtml = (sectionId, s) => {
      if (sectionId === 'appearance') return buildAppearanceSection(s, state);
      if (sectionId === 'desktop') return buildDesktopSection(s);
      if (sectionId === 'display') return buildDisplaySection(s);
      if (sectionId === 'system') return buildSystemSection(s, state);
      if (sectionId === 'workspace') return buildWorkspaceSection(s, state);
      if (sectionId === 'shortcuts') return buildShortcutsSection(s, state);
      return buildAccountSection(s);
    };

    const bindSectionHandlers = () => {
      const ctx = {
        state,
        rootEl,
        mainEl,
        context,
        closePeek,
        stopRecordingQuickSwitch,
        stopRecordingShortcut,
        showConfirmModal,
        triggerExportJson,
        render
      };
      const { bindToggle } = bindAppearanceHandlers(ctx);
      ctx.bindToggle = bindToggle;
      bindDesktopDisplayHandlers(ctx);
      bindSystemAccountHandlers(ctx);
    };

    const render = ({ resetScroll = false } = {}) => {
      const s = settingsManager.getAll();
      const q = state.searchQuery.trim().toLowerCase();
      const prevScroll = resetScroll ? 0 : mainEl.scrollTop;

      // Update sidebar active state
      containerEl.querySelectorAll('.vset-nav-btn').forEach(btn => {
        btn.classList.toggle('active', !q && btn.dataset.sec === state.activeSection);
      });

      if (!q) {
        const activeMeta = NAV_SECTIONS.find(sec => sec.id === state.activeSection);
        mainEl.innerHTML = `
          <div class="${VSET_CLS.mobileTopbar}">
            <button type="button" class="vset-mobile-back" id="vset-mobile-back" aria-label="Back to Settings">
              <span aria-hidden="true">&lsaquo;</span>
              <span>Settings</span>
            </button>
            <div class="vset-mobile-topbar-title">${escapeHtml(activeMeta?.label || 'Settings')}</div>
            <div class="vset-mobile-topbar-spacer" aria-hidden="true"></div>
          </div>
          ${buildSectionHtml(state.activeSection, s)}
        `;
        mainEl.querySelector('#vset-mobile-back')?.addEventListener('click', () => {
          soundEngine.playClick();
          rootEl.classList.remove('vset-mobile-detail');
        });
        bindSectionHandlers();
        if (mainEl.querySelector('.vset-wp-live-canvas')) {
          liveWallpaperEngine.attachPreviewTiles(mainEl);
        } else {
          liveWallpaperEngine.detachPreviewTiles();
        }
        mainEl.scrollTop = prevScroll;
        return;
      }

      // Live search across ALL 6 sections simultaneously (debounced at input)!
      const allHtml = NAV_SECTIONS.map(sec => buildSectionHtml(sec.id, s)).join('');
      const temp = document.createElement('div');
      temp.innerHTML = allHtml;

      const matchedNodes = [];
      temp.querySelectorAll('[data-search]').forEach(group => {
        const hay = `${group.dataset.search || ''} ${group.textContent || ''}`.toLowerCase();
        if (hay.includes(q)) {
          matchedNodes.push(group.outerHTML);
        }
      });

      mainEl.innerHTML = `
        <div class="${VSET_CLS.searchResultsBar}">
          <span>Showing ${matchedNodes.length} matching group${matchedNodes.length === 1 ? '' : 's'} for "${escapeHtml(state.searchQuery.trim())}"</span>
          <button type="button" class="${VSET_CLS.btn}" id="vset-clear-search" style="padding:3px 9px;font-size:11px;">Clear</button>
        </div>
        ${matchedNodes.length > 0
          ? matchedNodes.join('')
          : `<div style="padding:32px 12px;text-align:center;color:var(--vault-text-muted);font-size:13px;">No settings matched "${escapeHtml(state.searchQuery.trim())}". Try "stars", "dock", "shortcut", or "potato".</div>`}
      `;

      mainEl.querySelector('#vset-clear-search')?.addEventListener('click', () => {
        state.searchQuery = '';
        if (searchInput) searchInput.value = '';
        render({ resetScroll: true });
      });

      bindSectionHandlers();
      if (mainEl.querySelector('.vset-wp-live-canvas')) {
        liveWallpaperEngine.attachPreviewTiles(mainEl);
      } else {
        liveWallpaperEngine.detachPreviewTiles();
      }
      mainEl.scrollTop = prevScroll;
    };

    // Sidebar clicks
    containerEl.querySelectorAll('.vset-nav-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        stopRecordingQuickSwitch();
        stopRecordingShortcut();
        state.searchQuery = '';
        if (state.searchDebounceTimer) {
          clearTimeout(state.searchDebounceTimer);
          state.searchDebounceTimer = null;
        }
        if (searchInput) searchInput.value = '';
        state.activeSection = btn.dataset.sec;
        rootEl.classList.add('vset-mobile-detail');
        soundEngine.playClick();
        render({ resetScroll: true });
      });
    });

    // Debounced live search input (140ms) to keep typing responsive
    searchInput?.addEventListener('input', (e) => {
      state.searchQuery = e.target.value || '';
      if (state.searchQuery.trim()) rootEl.classList.add('vset-mobile-detail');
      if (state.searchDebounceTimer) clearTimeout(state.searchDebounceTimer);
      state.searchDebounceTimer = setTimeout(() => {
        state.searchDebounceTimer = null;
        render({ resetScroll: true });
      }, 140);
    });

    // Wire TopMenuBar Settings menu actions!
    const unsubReset = store.on('settings:reset', () => {
      showConfirmModal({
        title: 'Reset Settings to Defaults?',
        body: 'Restores all VaultOS preferences to defaults while keeping your VirtualFS files intact.',
        confirmLabel: 'Reset Settings',
        danger: false,
        onConfirm: () => {
          settingsManager.resetSettingsOnly();
          render();
        }
      });
    });

    const unsubExport = store.on('settings:export', () => triggerExportJson());

    const unsubClose = store.on('settings:close', () => {
      if (context?.instanceId) {
        windowManager.closeWindow(context.instanceId);
      }
    });

    const unsubSession = store.subscribe('session', () => {
      if (state.activeSection === 'account') render();
    });

    const unsubShellMode = store.on('shell:modeChanged', () => {
      if (state.activeSection === 'desktop') render();
    });

    const unsubVideoErr = store.on('live-wallpaper:videoError', () => {
      state.videoLoadError = 'Could not load that video URL. Make sure it points directly to a playable .mp4 or .webm file.';
      if (state.activeSection === 'appearance') render();
    });

    const unsubHoliday = store.on('holiday:changed', () => {
      if (state.activeSection === 'appearance' || state.searchQuery.trim()) render();
    });

    render({ resetScroll: true });

    return () => {
      stopRecordingQuickSwitch();
      stopRecordingShortcut();
      if (state.searchDebounceTimer) {
        clearTimeout(state.searchDebounceTimer);
        state.searchDebounceTimer = null;
      }
      closePeek({ commit: true, rerender: false });
      liveWallpaperEngine.detachPreviewTiles();
      document.querySelectorAll('.vset-peek-bar').forEach(el => el.remove());
      unsubReset?.();
      unsubExport?.();
      unsubClose?.();
      unsubSession?.();
      unsubShellMode?.();
      unsubVideoErr?.();
      unsubHoliday?.();
    };
  }
};

export default AppManifest;
