import settingsManager from '../../core/SettingsManager.js';
import notificationManager from '../../core/NotificationManager.js';
import musicEngine from '../../core/MusicEngine.js';

export function bindDynamicInputs(ctx) {
  const { root, state, render, findTrackById } = ctx;
      const linkForm = root.querySelector('[data-vm-link-form]');
      if (linkForm) {
        linkForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(linkForm);
          const url = String(fd.get('url') || '');
          const title = String(fd.get('title') || '');
          const res = musicEngine.saveExternalLink(url, title);
          if (res.error) {
            state.linkFeedback = { text: res.error, type: 'error' };
            render();
            return;
          }
          state.linkFeedback = {
            text: 'Saved SoundCloud link to your Vault library and started playback.',
            type: 'ok'
          };
          musicEngine.playTrack(res.track);
          render();
        });
      }

      const radioForm = root.querySelector('[data-vm-radio-form]');
      if (radioForm) {
        radioForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(radioForm);
          const res = musicEngine.saveCustomRadioStation(String(fd.get('url') || ''), String(fd.get('name') || ''));
          if (res.error) {
            state.radioCustomFeedback = { text: res.error, type: 'error' };
            render();
            return;
          }
          state.radioCustomFeedback = { text: `Added "${res.track.title}" and tuning in now.`, type: 'ok' };
          musicEngine.playTrack(res.track);
          render();
        });
      }

      const plForm = root.querySelector('[data-vm-pl-form]');
      if (plForm) {
        plForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(plForm);
          const res = musicEngine.createPlaylist(String(fd.get('name') || ''), String(fd.get('desc') || ''));
          if (!res.error && res.playlist) {
            state.activeTab = 'playlist';
            state.activePlaylistId = res.playlist.id;
            render();
          }
        });
      }

      const dropzone = root.querySelector('[data-vm-dropzone]');
      const fileInput = root.querySelector('[data-vm-file-input]');
      if (dropzone && fileInput) {
        const handleFiles = async (files) => {
          if (!files?.length) return;
          state.uploadFeedback = { text: `Importing ${files.length} audio file(s) into IndexedDB...`, type: 'ok' };
          render();
          const res = await musicEngine.importLocalFiles(files);
          if (res.errors.length && !res.added.length) {
            state.uploadFeedback = { text: res.errors[0], type: 'error' };
          } else if (res.added.length) {
            state.uploadFeedback = {
              text: `Imported ${res.added.length} track${res.added.length > 1 ? 's' : ''} into local IndexedDB storage.`,
              type: 'ok'
            };
          }
          render();
        };

        dropzone.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', () => handleFiles(fileInput.files));
        dropzone.addEventListener('dragover', (e) => {
          e.preventDefault();
          dropzone.classList.add('is-dragover');
        });
        dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
        dropzone.addEventListener('drop', (e) => {
          e.preventDefault();
          dropzone.classList.remove('is-dragover');
          handleFiles(e.dataTransfer?.files);
        });
      }

      // Progress scrub
      const prog = root.querySelector('[data-vm-progress]');
      if (prog) {
        prog.addEventListener('change', () => musicEngine.seek(Number(prog.value)));
      }

      // Master volume
      const vol = root.querySelector('[data-vm-volume]');
      if (vol) {
        vol.addEventListener('input', () => musicEngine.setVolume(Number(vol.value)));
      }

      // EQ sliders
      root.querySelectorAll('[data-vm-eq-band]').forEach((sl) => {
        sl.addEventListener('input', () => {
          const idx = Number(sl.dataset.vmEqBand);
          const db = Number(sl.value);
          const valSpan = sl.previousElementSibling;
          if (valSpan) valSpan.textContent = `${db > 0 ? `+${db}` : db} dB`;
          musicEngine.setEqBand(idx, db);
        });
      });

      // Ambient layer sliders
      root.querySelectorAll('[data-vm-amb-layer]').forEach((sl) => {
        sl.addEventListener('input', () => {
          const layer = sl.dataset.vmAmbLayer;
          const pct = Number(sl.value);
          const labelVal = sl.previousElementSibling?.lastElementChild;
          if (labelVal) labelVal.textContent = `${pct}%`;
          musicEngine.setAmbientLevel(layer, pct);
        });
      });

      // Background visualizer intensity slider
      const bgIntSlider = root.querySelector('[data-vm-bg-intensity]');
      if (bgIntSlider) {
        bgIntSlider.addEventListener('input', () => {
          const pct = Math.max(20, Math.min(100, Math.round(Number(bgIntSlider.value) || 70)));
          const out = root.querySelector('[data-vm-bg-int-val]');
          if (out) out.textContent = `${pct}%`;
          settingsManager.set('bgVisualizerIntensity', pct);
        });
      }

      // Add-to-playlist dropdowns
      root.querySelectorAll('[data-vm-add-pl]').forEach((sel) => {
        sel.addEventListener('change', (e) => {
          e.stopPropagation();
          const plId = sel.value;
          const trackId = sel.dataset.vmAddPl;
          if (!plId) return;
          const tr = findTrackById(trackId, musicEngine.getState());
          if (tr) {
            musicEngine.addTrackToPlaylist(plId, tr);
            notificationManager.notify({
              title: 'Added to Playlist',
              message: `Saved "${tr.title}" to your custom playlist.`,
              type: 'success',
              duration: 2400
            });
          }
          sel.value = '';
        });
      });
    };

