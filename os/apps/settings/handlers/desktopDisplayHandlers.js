import settingsManager, { DEFAULT_DOCK_PINNED_APPS } from '../../../core/SettingsManager.js';
import soundEngine from '../../../core/SoundEngine.js';
import deviceModeManager from '../../../core/DeviceModeManager.js';
import store from '../../../core/Store.js';
import windowManager from '../../../core/WindowManager.js';
import notificationManager from '../../../core/NotificationManager.js';

export function bindDesktopDisplayHandlers(ctx) {
  const { mainEl, render, context, bindToggle } = ctx;
      // Desktop & Dock bindings
      mainEl.querySelector('#vset-edit-widgets-btn')?.addEventListener('click', () => {
        soundEngine.playClick();
        if (context?.instanceId) {
          windowManager.minimizeWindow(context.instanceId);
        }
        store.emit('desktop:editWidgets');
      });

      bindToggle('vset-greeting-enabled', 'desktopGreetingEnabled');
      mainEl.querySelector('#vset-greeting-title')?.addEventListener('input', (e) => {
        settingsManager.set('desktopGreetingTitle', e.target.value);
      });
      mainEl.querySelector('#vset-greeting-sub')?.addEventListener('input', (e) => {
        settingsManager.set('desktopGreetingSubtitle', e.target.value);
      });
      mainEl.querySelectorAll('[data-greeting-align]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('desktopGreetingAlign', btn.dataset.greetingAlign);
          soundEngine.playClick();
          render();
        });
      });

      // Workspace Presets & Share Codes
      mainEl.querySelectorAll('[data-apply-preset]').forEach(btn => {
        btn.addEventListener('click', () => {
          const ok = settingsManager.applyWorkspacePreset(btn.dataset.applyPreset);
          if (ok) {
            soundEngine.playUnlock();
            notificationManager.notify({
              title: 'Preset Applied',
              message: 'Updated your desktop theme, backdrop, Dock, Top Bar, and widgets.',
              type: 'success',
              duration: 2600
            });
            render();
          }
        });
      });

      mainEl.querySelector('#vset-save-preset-btn')?.addEventListener('click', () => {
        const nameInput = mainEl.querySelector('#vset-new-preset-name');
        const created = settingsManager.saveCustomPreset(nameInput?.value || '');
        soundEngine.playSnap();
        notificationManager.notify({
          title: 'Preset Saved',
          message: `Saved "${created.name}" to your presets.`,
          type: 'success',
          duration: 2400
        });
        render();
      });

      mainEl.querySelectorAll('[data-delete-preset]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.deleteCustomPreset(btn.dataset.deletePreset);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelector('#vset-copy-share-code')?.addEventListener('click', async () => {
        const code = settingsManager.exportShareCode();
        const msg = mainEl.querySelector('#vset-share-status');
        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(code);
            soundEngine.playSnap();
            if (msg) {
              msg.classList.remove('error');
              msg.textContent = 'Copied your VAULT-SETUP-1 share code to clipboard.';
            }
          } else {
            const inp = mainEl.querySelector('#vset-import-share-input');
            if (inp) { inp.value = code; inp.select(); }
            if (msg) {
              msg.classList.remove('error');
              msg.textContent = 'Setup code placed in the box above — press Ctrl+C to copy.';
            }
          }
        } catch {
          const inp = mainEl.querySelector('#vset-import-share-input');
          if (inp) { inp.value = code; inp.select(); }
          if (msg) {
            msg.classList.remove('error');
            msg.textContent = 'Setup code placed in the box above — press Ctrl+C to copy.';
          }
        }
      });

      mainEl.querySelector('#vset-import-share-btn')?.addEventListener('click', () => {
        const raw = mainEl.querySelector('#vset-import-share-input')?.value || '';
        const msg = mainEl.querySelector('#vset-share-status');
        const res = settingsManager.importShareCode(raw);
        if (!res.ok) {
          if (msg) {
            msg.classList.add('error');
            msg.textContent = res.error || 'Could not apply share code.';
          }
          return;
        }
        soundEngine.playUnlock();
        notificationManager.notify({
          title: 'Desktop Setup Imported',
          message: 'Applied shared VaultOS personalization code.',
          type: 'success',
          duration: 2600
        });
        render();
      });

      // Dock Position & Pinned Apps Order
      mainEl.querySelectorAll('[data-dock-pos]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('dockPosition', btn.dataset.dockPos);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelectorAll('.vset-dock-pin-chk').forEach(chk => {
        chk.addEventListener('change', () => {
          const current = Array.isArray(settingsManager.get('dockPinnedApps'))
            ? [...settingsManager.get('dockPinnedApps')]
            : [...DEFAULT_DOCK_PINNED_APPS];
          const appId = chk.value;
          if (chk.checked) {
            if (!current.includes(appId)) current.push(appId);
          } else if (current.length > 1) {
            const idx = current.indexOf(appId);
            if (idx !== -1) current.splice(idx, 1);
          }
          settingsManager.set('dockPinnedApps', current);
          soundEngine.playToggle(chk.checked);
          render();
        });
      });

      mainEl.querySelectorAll('[data-dock-move]').forEach(btn => {
        btn.addEventListener('click', () => {
          const current = Array.isArray(settingsManager.get('dockPinnedApps'))
            ? [...settingsManager.get('dockPinnedApps')]
            : [...DEFAULT_DOCK_PINNED_APPS];
          const appId = btn.dataset.dockApp;
          const idx = current.indexOf(appId);
          if (idx === -1) return;
          const dir = btn.dataset.dockMove === 'up' ? -1 : 1;
          const nextIdx = idx + dir;
          if (nextIdx < 0 || nextIdx >= current.length) return;
          [current[idx], current[nextIdx]] = [current[nextIdx], current[idx]];
          settingsManager.set('dockPinnedApps', current);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelector('#vset-dock-reset-pinned')?.addEventListener('click', () => {
        settingsManager.set('dockPinnedApps', [...DEFAULT_DOCK_PINNED_APPS]);
        soundEngine.playClick();
        render();
      });

      // Top Menu Bar Style & Density
      mainEl.querySelectorAll('[data-topbar-style]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('topBarStyle', btn.dataset.topbarStyle);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelectorAll('[data-topbar-density]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('topBarDensity', btn.dataset.topbarDensity);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelectorAll('[data-shell-mode-val]').forEach(btn => {
        btn.addEventListener('click', () => {
          deviceModeManager.setModePreference(btn.dataset.shellModeVal);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelectorAll('[data-icon-sz]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('desktopIconSize', btn.dataset.iconSz);
          soundEngine.playClick();
          render();
        });
      });
      bindToggle('vset-snap-grid', 'snapToGrid');
      bindToggle('vset-dock-autohide', 'dockAutoHide');
      bindToggle('vset-dock-mag', 'dockMagnification');

      mainEl.querySelector('#vset-tidy-btn')?.addEventListener('click', () => {
        store.emit('desktop:tidy');
        soundEngine.playSnap();
        notificationManager.notify({
          title: 'Desktop Tidied',
          message: 'Snapped your scattered icons back into clean columns.',
          type: 'info',
          duration: 2200
        });
      });

      const dockSizeEl = mainEl.querySelector('#vset-dock-size');
      const dockSizeVal = mainEl.querySelector('#vset-dock-size-val');
      dockSizeEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (dockSizeVal) dockSizeVal.textContent = `${v}px`;
        settingsManager.set('dockIconSize', v);
      });

      // Display & Audio bindings
      const brightEl = mainEl.querySelector('#vset-brightness');
      const brightVal = mainEl.querySelector('#vset-brightness-val');
      brightEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (brightVal) brightVal.textContent = `${v}%`;
        settingsManager.set('brightness', v);
      });

      const nlEl = mainEl.querySelector('#vset-nightlight');
      const nlVal = mainEl.querySelector('#vset-nightlight-val');
      nlEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (nlVal) nlVal.textContent = `${v}%`;
        settingsManager.set('nightLight', v);
      });

      bindToggle('vset-clock-24h', 'clock24h');
      bindToggle('vset-clock-sec', 'clockShowSeconds');
      bindToggle('vset-clock-date', 'clockShowDate');
      bindToggle('vset-sound-enabled', 'soundEnabled');
      bindToggle('vset-dnd', 'dndEnabled');

      const volEl = mainEl.querySelector('#vset-sound-vol');
      const volVal = mainEl.querySelector('#vset-sound-vol-val');
      volEl?.addEventListener('input', (e) => {
        const pct = Number(e.target.value);
        if (volVal) volVal.textContent = `${pct}%`;
        settingsManager.set('soundVolume', pct);
      });

      mainEl.querySelector('#vset-sound-test')?.addEventListener('click', () => {
        soundEngine.playUnlock();
      });

}
