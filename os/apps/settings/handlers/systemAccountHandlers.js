import settingsManager, {
  sanitizeHttpUrl,
  formatComboLabel,
  eventToKeyCombo
} from '../../../core/SettingsManager.js';
import store from '../../../core/Store.js';
import windowManager from '../../../core/WindowManager.js';
import cacheManager from '../../../core/CacheManager.js';
import firebaseSync from '../../../services/FirebaseSync.js';
import soundEngine from '../../../core/SoundEngine.js';
import appRegistry from '../../../core/AppRegistry.js';
import notificationManager from '../../../core/NotificationManager.js';
import onboardingEngine from '../../../ui/OnboardingEngine.js';
import { showBrowserGuide } from '../../../ui/BrowserGuide.js';
import shortcutManager, { normalizeKeyEventToCombo } from '../../../core/ShortcutManager.js';

export function bindSystemAccountHandlers(ctx) {
  const {
    state,
    mainEl,
    stopRecordingQuickSwitch,
    stopRecordingShortcut,
    showConfirmModal,
    triggerExportJson,
    render,
    bindToggle
  } = ctx;
      // System & Startup bindings
      const potatoToggle = mainEl.querySelector('#vset-potato-mode');
      potatoToggle?.addEventListener('change', (e) => {
        const enabled = settingsManager.togglePotatoMode(e.target.checked);
        soundEngine.playPotato(enabled);
        notificationManager.notify({
          title: enabled ? 'Potato Mode Engaged' : 'Potato Mode Disabled',
          message: enabled
            ? 'Stars paused, blur zeroed, motion reduced. Maximum Chromebook survivability.'
            : 'Restored your previous visual settings.',
          type: 'info',
          duration: 3000
        });
        render();
      });

      bindToggle('vset-reduced-motion', 'reducedMotion');
      bindToggle('vset-window-snap', 'windowSnapping');
      bindToggle('vset-auto-fs', 'autoFullscreenOnClick');
      bindToggle('vset-hold-esc-fs', 'holdEscToExitFullscreen');
      bindToggle('vset-study-mode', 'studyMode');
      bindToggle('vset-serious-mode', 'seriousMode');
      bindToggle('vset-skip-boot', 'skipBootAnimation');
      bindToggle('vset-restore-wins', 'restoreOpenWindows');

      mainEl.querySelectorAll('.vset-startup-chk').forEach(chk => {
        chk.addEventListener('change', () => {
          const selected = Array.from(mainEl.querySelectorAll('.vset-startup-chk:checked')).map(c => c.value);
          settingsManager.set('startupApps', selected);
          chk.closest('.vset-app-tile')?.classList.toggle('selected', chk.checked);
          soundEngine.playToggle(chk.checked);
        });
      });

      mainEl.querySelector('#vset-replay-os-tour')?.addEventListener('click', () => {
        soundEngine.playClick();
        onboardingEngine.replayCurrentDevice();
      });

      const handleResetAllOnboarding = () => {
        soundEngine.playClick();
        showConfirmModal({
          title: 'Reset All Onboarding Flags?',
          body: 'This resets Desktop, Mobile/iPadOS, and Browser Guide onboarding flags in Firebase and on this browser so you can experience them fresh.',
          confirmLabel: 'Reset All',
          danger: true,
          onConfirm: async () => {
            await firebaseSync.resetAllOnboarding();
            notificationManager.notify({
              title: 'Onboarding Reset',
              message: 'Desktop, Mobile, and Browser onboarding flags cleared across your account.',
              type: 'success'
            });
          }
        });
      };

      mainEl.querySelector('#vset-reset-all-onboarding')?.addEventListener('click', handleResetAllOnboarding);

      mainEl.querySelector('#vset-replay-browser-tour')?.addEventListener('click', () => {
        soundEngine.playClick();
        const existing = windowManager.getWindowsByApp('browser');
        if (existing.length > 0) {
          windowManager.focusWindow(existing[0].instanceId);
          setTimeout(() => showBrowserGuide(true), 160);
        } else {
          appRegistry.launch('browser');
          setTimeout(() => showBrowserGuide(true), 420);
        }
      });

      // Boot & Cache Diagnostics controls (lets you bypass _rev cache or wipe local snapshots)
      mainEl.querySelector('#vset-force-cloud-pull')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        soundEngine.playClick();
        const uid = store.getState('session.uid');
        if (!uid) {
          notificationManager.notify({
            title: 'Guest Session',
            message: 'Sign in first to pull cloud settings from Firebase.',
            type: 'info'
          });
          return;
        }
        btn.disabled = true;
        btn.textContent = 'Syncing...';
        try {
          await firebaseSync.forceCloudPull();
          notificationManager.notify({
            title: 'Cloud Refreshed',
            message: 'Pulled fresh preferences directly from Firebase and updated local cache.',
            type: 'success'
          });
        } finally {
          render();
        }
      });

      mainEl.querySelector('#vset-clear-local-cache')?.addEventListener('click', () => {
        soundEngine.playClick();
        const uid = store.getState('session.uid');
        if (uid) cacheManager.clearUser(uid);
        cacheManager.inspectHealth();
        notificationManager.notify({
          title: 'Local Cache Cleared',
          message: 'Next boot will pull a fresh compact snapshot from Firebase.',
          type: 'info'
        });
        render();
      });

      // Workspace & Focus bindings
      mainEl.querySelectorAll('[data-tab-preset-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('tabAppearancePreset', btn.dataset.tabPresetId);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelector('#vset-tab-save')?.addEventListener('click', () => {
        const title = (mainEl.querySelector('#vset-tab-title')?.value || '').trim();
        const iconRaw = (mainEl.querySelector('#vset-tab-icon')?.value || '').trim();
        const msg = mainEl.querySelector('#vset-tab-msg');
        let safeIcon = '';
        if (iconRaw) {
          safeIcon = sanitizeHttpUrl(iconRaw);
          if (!safeIcon) {
            if (msg) {
              msg.textContent = 'Favicon URL must be a valid http:// or https:// URL.';
              msg.classList.add('error');
            }
            return;
          }
        }
        settingsManager.setMany({
          tabAppearancePreset: 'custom',
          tabAppearanceTitle: title || 'Documents',
          tabAppearanceIcon: safeIcon
        });
        soundEngine.playClick();
        if (msg) {
          msg.classList.remove('error');
          msg.textContent = 'Tab style applied.';
        }
      });

      bindToggle('vset-quickswitch-enabled', 'quickSwitchEnabled');

      mainEl.querySelector('#vset-quickswitch-record')?.addEventListener('click', () => {
        if (state.recordingQuickSwitch) {
          stopRecordingQuickSwitch();
          render();
          return;
        }
        state.recordingQuickSwitch = true;
        settingsManager.setRecordingQuickSwitch(true);
        soundEngine.playClick();
        render();

        state.quickSwitchKeyHandler = (e) => {
          e.preventDefault();
          e.stopPropagation();
          const combo = eventToKeyCombo(e);
          if (!combo) return;
          stopRecordingQuickSwitch();
          settingsManager.set('quickSwitchCombo', combo);
          soundEngine.playSnap();
          render();
        };
        window.addEventListener('keydown', state.quickSwitchKeyHandler, true);
      });

      mainEl.querySelector('#vset-quickswitch-save-url')?.addEventListener('click', () => {
        const raw = (mainEl.querySelector('#vset-quickswitch-url')?.value || '').trim();
        const msg = mainEl.querySelector('#vset-quickswitch-msg');
        const safe = sanitizeHttpUrl(raw);
        if (!safe) {
          if (msg) {
            msg.textContent = 'Please enter a valid http:// or https:// URL.';
            msg.classList.add('error');
          }
          return;
        }
        settingsManager.set('quickSwitchUrl', safe);
        soundEngine.playClick();
        if (msg) {
          msg.classList.remove('error');
          msg.textContent = 'Destination URL saved.';
        }
      });

      mainEl.querySelector('#vset-quickswitch-test')?.addEventListener('click', () => {
        const safe = sanitizeHttpUrl(settingsManager.get('quickSwitchUrl')) || 'https://classroom.google.com';
        showConfirmModal({
          title: 'Test Quick Switch?',
          body: `This will navigate the current browser tab to ${safe}. Continue?`,
          confirmLabel: 'Open Now',
          danger: false,
          onConfirm: () => window.location.replace(safe)
        });
      });

      // Account & Backup bindings
      const session = store.getState('session') || {};
      const accName = mainEl.querySelector('#vset-acc-name');
      const accEmail = mainEl.querySelector('#vset-acc-email');
      if (accName) accName.textContent = session.displayName || 'Guest User';
      if (accEmail) {
        accEmail.textContent = session.isLoggedIn
          ? (session.username ? `@${session.username} · Cloud Sync Active` : (session.email || 'Signed In'))
          : 'Local Guest Session (settings saved on this device)';
      }

      mainEl.querySelector('#vset-edit-avatar')?.addEventListener('click', () => {
        soundEngine.playClick();
        appRegistry.launch('profile', { tab: 'customize' });
      });

      mainEl.querySelector('#vset-lock-now')?.addEventListener('click', () => {
        window.authSystem?.lockScreen?.();
      });

      mainEl.querySelector('#vset-signin-btn')?.addEventListener('click', () => {
        window.authSystem?.showModal?.();
      });

      mainEl.querySelector('#vset-signout-btn')?.addEventListener('click', async () => {
        await firebaseSync.signOut();
        render();
      });

      mainEl.querySelector('#vset-rerun-setup')?.addEventListener('click', async () => {
        soundEngine.playClick();
        await onboardingEngine.replayCurrentDevice();
      });

      mainEl.querySelector('#vset-reset-all-onboarding-acc')?.addEventListener('click', handleResetAllOnboarding);

      mainEl.querySelector('#vset-export-btn')?.addEventListener('click', () => {
        soundEngine.playClick();
        triggerExportJson();
      });

      const importFile = mainEl.querySelector('#vset-import-file');
      mainEl.querySelector('#vset-import-btn')?.addEventListener('click', () => {
        soundEngine.playClick();
        importFile?.click();
      });
      importFile?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const statusRow = mainEl.querySelector('#vset-import-status-row');
        const statusEl = mainEl.querySelector('#vset-import-status');
        try {
          const text = await file.text();
          const res = settingsManager.importSettingsJson(text);
          if (statusRow) statusRow.style.display = 'flex';
          if (statusEl) {
            statusEl.classList.toggle('error', !res.ok);
            statusEl.textContent = res.ok
              ? `Imported ${res.count} setting${res.count === 1 ? '' : 's'} successfully.`
              : (res.error || 'Import failed.');
          }
          if (res.ok) {
            soundEngine.playUnlock();
            render();
          }
        } catch {
          if (statusRow) statusRow.style.display = 'flex';
          if (statusEl) {
            statusEl.classList.add('error');
            statusEl.textContent = 'Could not read that file.';
          }
        } finally {
          importFile.value = '';
        }
      });

      mainEl.querySelector('#vset-legal-btn')?.addEventListener('click', () => {
        appRegistry.launch('about', { tab: 'legal' });
      });

      mainEl.querySelector('#vset-reset-settings-btn')?.addEventListener('click', () => {
        showConfirmModal({
          title: 'Reset Settings to Defaults?',
          body: 'This resets themes, dock, starfield, workspace, and startup settings back to VaultOS defaults. Your VirtualFS files and account stay untouched.',
          confirmLabel: 'Reset Settings',
          danger: false,
          onConfirm: () => {
            settingsManager.resetSettingsOnly();
            soundEngine.playClick();
            notificationManager.notify({
              title: 'Settings Restored',
              message: 'All VaultOS preferences are back to factory defaults.',
              type: 'info',
              duration: 2800
            });
            render();
          }
        });
      });

      mainEl.querySelector('#vset-factory-reset-btn')?.addEventListener('click', () => {
        showConfirmModal({
          title: 'Factory Reset VaultOS?',
          body: 'This wipes all VirtualFS files, saved local preferences, and reloads VaultOS fresh. This cannot be undone.',
          confirmLabel: 'Wipe & Reload',
          danger: true,
          onConfirm: () => {
            settingsManager.factoryReset();
          }
        });
      });

      // Debug Console 5x version tap unlock + Desktop icon visibility toggle
      let versionTapCount = 0;
      let versionTapTimer = null;
      mainEl.querySelector('#vset-version-tap-row')?.addEventListener('click', () => {
        versionTapCount++;
        clearTimeout(versionTapTimer);
        if (versionTapCount >= 5) {
          versionTapCount = 0;
          soundEngine.playUnlock();
          if (appRegistry.hasApp('vault-debug')) {
            appRegistry.launch('vault-debug');
          }
          return;
        }
        versionTapTimer = setTimeout(() => { versionTapCount = 0; }, 2400);
      });

      mainEl.querySelector('#vset-show-debug-icon')?.addEventListener('change', (e) => {
        const checked = Boolean(e.target.checked);
        settingsManager.set('showDebugAppOnDesktop', checked);
        soundEngine.playToggle(checked);
      });

      // Keyboard Shortcuts keybinder handlers
      mainEl.querySelector('#vset-shortcuts-reset-all')?.addEventListener('click', () => {
        stopRecordingShortcut();
        state.shortcutStatusMsg = '';
        shortcutManager.resetAll();
        soundEngine.playClick();
        render();
      });

      mainEl.querySelectorAll('[data-shortcut-reset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          stopRecordingShortcut();
          state.shortcutStatusMsg = '';
          shortcutManager.resetCombo(btn.dataset.shortcutReset);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelectorAll('[data-shortcut-bind]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const actionId = btn.dataset.shortcutBind;
          if (state.recordingShortcutId === actionId) {
            stopRecordingShortcut();
            render();
            return;
          }
          stopRecordingQuickSwitch();
          stopRecordingShortcut();
          state.shortcutStatusMsg = '';
          state.recordingShortcutId = actionId;
          shortcutManager.setRecording(true);
          soundEngine.playClick();
          render();

          state.shortcutKeyHandler = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) {
              stopRecordingShortcut();
              render();
              return;
            }
            const combo = normalizeKeyEventToCombo(e);
            if (!combo) return;
            const conflict = shortcutManager.findConflict(combo, actionId);
            if (conflict) {
              state.shortcutStatusMsg = `"${formatComboLabel(combo)}" is already bound to ${conflict.label}. Pick a different combo or reset that shortcut first.`;
              stopRecordingShortcut();
              render();
              return;
            }
            shortcutManager.setCombo(actionId, combo);
            state.shortcutStatusMsg = '';
            soundEngine.playToggle(true);
            stopRecordingShortcut();
            render();
          };
          window.addEventListener('keydown', state.shortcutKeyHandler, true);
        });
      });
}
