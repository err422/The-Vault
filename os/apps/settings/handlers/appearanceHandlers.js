import settingsManager, {
  WALLPAPERS,
  ACCENTS,
  sanitizeWallpaperUrl,
  isVideoWallpaperUrl,
  sanitizeHexColor
} from '../../../core/SettingsManager.js';
import soundEngine from '../../../core/SoundEngine.js';
import notificationManager from '../../../core/NotificationManager.js';
import musicEngine from '../../../core/MusicEngine.js';
import appRegistry from '../../../core/AppRegistry.js';
import { escapeHtml, VSET_CLS } from '../constants.js';

export function bindAppearanceHandlers(ctx) {
  const { state, rootEl, mainEl, closePeek, render } = ctx;
      mainEl.querySelector('#vset-open-wallpaper-studio')?.addEventListener('click', () => {
        soundEngine.playClick();
        appRegistry.launch('wallpaper-studio');
      });

      mainEl.querySelector('#vset-open-vault-locker')?.addEventListener('click', () => {
        soundEngine.playClick();
        appRegistry.launch('vault-locker');
      });

      mainEl.querySelector('#vset-dynamic-tod')?.addEventListener('change', (e) => {
        settingsManager.set('dynamicTimeLighting', e.target.checked);
        soundEngine.playToggle(e.target.checked);
      });

      mainEl.querySelector('#vset-auto-daynight')?.addEventListener('change', (e) => {
        settingsManager.set('autoDayNightTheme', e.target.checked);
        soundEngine.playToggle(e.target.checked);
        render();
      });

      // Appearance bindings
      mainEl.querySelectorAll('[data-theme-val]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('theme', btn.dataset.themeVal);
          soundEngine.playToggle(true);
          render();
        });
      });

      mainEl.querySelectorAll('[data-accent-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('accent', btn.dataset.accentId);
          soundEngine.playClick();
          render();
        });
      });

      const colorPicker = mainEl.querySelector('#vset-custom-accent-picker');
      const colorHex = mainEl.querySelector('#vset-custom-accent-hex');
      colorPicker?.addEventListener('input', (e) => {
        const hex = sanitizeHexColor(e.target.value);
        if (colorHex) colorHex.value = hex;
        settingsManager.setMany({ accent: 'custom', customAccentHex: hex });
      });
      colorHex?.addEventListener('change', (e) => {
        const hex = sanitizeHexColor(e.target.value);
        e.target.value = hex;
        if (colorPicker) colorPicker.value = hex;
        settingsManager.setMany({ accent: 'custom', customAccentHex: hex });
        render();
      });

      mainEl.querySelectorAll('[data-wp-cat]').forEach(tab => {
        tab.addEventListener('click', () => {
          state.activeWpCategory = tab.dataset.wpCat || 'all';
          soundEngine.playClick();
          render();
        });
      });

      const startPeek = (wpId) => {
        const wp = WALLPAPERS.find(w => w.id === wpId);
        if (!wp) return;
        if (state.activePeekBar || state.peekKeyHandler) {
          closePeek({ commit: true, rerender: false });
        }
        const prevSnapshot = {
          wallpaper: settingsManager.get('wallpaper'),
          customWallpaperUrl: settingsManager.get('customWallpaperUrl') || '',
          customWallpaperEnabled: Boolean(settingsManager.get('customWallpaperEnabled'))
        };
        settingsManager.setMany({ wallpaper: wpId, customWallpaperUrl: '', customWallpaperEnabled: false });
        soundEngine.playClick();

        const winEl = rootEl.closest('.vault-window');
        if (winEl) {
          winEl.style.transition = 'opacity 180ms ease';
          winEl.style.opacity = '0';
          winEl.style.pointerEvents = 'none';
        }

        document.querySelectorAll('.vset-peek-bar').forEach(el => el.remove());
        const bar = document.createElement('div');
        bar.className = VSET_CLS.peekBar;
        bar.setAttribute('role', 'dialog');
        bar.setAttribute('aria-label', `Previewing ${wp.name}`);
        bar.innerHTML = `
          <div class="${VSET_CLS.peekLabel}">${escapeHtml(wp.name)}<span class="${VSET_CLS.peekSub}">Full-screen peek</span></div>
          <div class="${VSET_CLS.peekActions}">
            <button type="button" class="${VSET_CLS.btnPrimary}" id="vset-peek-keep" style="padding:5px 11px;font-size:11.5px;">Keep Wallpaper</button>
            <button type="button" class="${VSET_CLS.btn}" id="vset-peek-back" style="padding:5px 10px;font-size:11.5px;">Back</button>
          </div>
        `;
        bar.querySelector('#vset-peek-keep').addEventListener('click', () => {
          soundEngine.playToggle(true);
          closePeek({ commit: true });
        });
        bar.querySelector('#vset-peek-back').addEventListener('click', () => {
          soundEngine.playClick();
          closePeek({ commit: false, prevSnapshot });
        });
        state.peekKeyHandler = (ev) => {
          if (ev.key === 'Escape') {
            ev.preventDefault();
            ev.stopPropagation();
            closePeek({ commit: false, prevSnapshot });
          }
        };
        window.addEventListener('keydown', state.peekKeyHandler, true);
        document.body.appendChild(bar);
        state.activePeekBar = bar;
      };

      mainEl.querySelectorAll('[data-wp-peek]').forEach(peekBtn => {
        peekBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          startPeek(peekBtn.dataset.wpPeek);
        });
      });

      const selectWallpaperTile = (wpId) => {
        settingsManager.setMany({ wallpaper: wpId, customWallpaperUrl: '', customWallpaperEnabled: false });
        const wp = WALLPAPERS.find(w => w.id === wpId);
        const currentAccent = settingsManager.get('accent');
        if (wp && wp.suggestedAccent && wp.suggestedAccent !== currentAccent) {
          const acc = ACCENTS.find(a => a.id === wp.suggestedAccent);
          state.suggestedAccentPrompt = acc
            ? { wallpaperName: wp.name, accentId: acc.id, accentName: acc.name, accentHex: acc.primary }
            : null;
        } else {
          state.suggestedAccentPrompt = null;
        }
        soundEngine.playClick();
        render();
      };

      mainEl.querySelectorAll('[data-wp-id]').forEach(card => {
        card.addEventListener('click', (e) => {
          if (e.target.closest('[data-wp-peek]')) return;
          selectWallpaperTile(card.dataset.wpId);
        });
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            if (e.target.closest('[data-wp-peek]')) return;
            e.preventDefault();
            selectWallpaperTile(card.dataset.wpId);
          }
        });
      });

      mainEl.querySelector('#vset-apply-suggested-accent')?.addEventListener('click', () => {
        if (!state.suggestedAccentPrompt) return;
        settingsManager.set('accent', state.suggestedAccentPrompt.accentId);
        state.suggestedAccentPrompt = null;
        soundEngine.playToggle(true);
        render();
      });

      mainEl.querySelector('#vset-dismiss-suggested-accent')?.addEventListener('click', () => {
        state.suggestedAccentPrompt = null;
        soundEngine.playClick();
        render();
      });

      const liveSpeedEl = mainEl.querySelector('#vset-live-speed');
      const liveSpeedVal = mainEl.querySelector('#vset-live-speed-val');
      liveSpeedEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (liveSpeedVal) liveSpeedVal.textContent = `${v.toFixed(1)}x`;
        settingsManager.set('liveWallpaperSpeed', v);
      });

      mainEl.querySelectorAll('[data-live-quality]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('liveWallpaperQuality', btn.dataset.liveQuality);
          soundEngine.playClick();
          render();
        });
      });

      const liveAutoPauseEl = mainEl.querySelector('#vset-live-autopause');
      liveAutoPauseEl?.addEventListener('change', (e) => {
        settingsManager.set('liveWallpaperAutoPause', e.target.checked);
        soundEngine.playToggle(e.target.checked);
      });

      const liveAccentEl = mainEl.querySelector('#vset-live-accent');
      liveAccentEl?.addEventListener('change', (e) => {
        settingsManager.set('liveWallpaperMatchAccent', e.target.checked);
        soundEngine.playToggle(e.target.checked);
      });

      const livingPhotoEl = mainEl.querySelector('#vset-living-photo');
      livingPhotoEl?.addEventListener('change', (e) => {
        settingsManager.set('livingPhotoMotion', e.target.checked);
        soundEngine.playToggle(e.target.checked);
      });

      const wpDimEl = mainEl.querySelector('#vset-wp-dim');
      const wpDimVal = mainEl.querySelector('#vset-wp-dim-val');
      wpDimEl?.addEventListener('input', (e) => {
        const pct = Math.max(0, Math.min(70, Math.round(Number(e.target.value) || 0)));
        if (wpDimVal) wpDimVal.textContent = pct === 0 ? 'Off' : `${pct}%`;
        settingsManager.set('wallpaperDim', pct);
      });

      const wpInput = mainEl.querySelector('#vset-custom-wp-input');
      const wpMsg = mainEl.querySelector('#vset-custom-wp-msg');
      mainEl.querySelector('#vset-custom-wp-apply')?.addEventListener('click', () => {
        const raw = (wpInput?.value || '').trim();
        state.videoLoadError = '';
        if (!raw) {
          settingsManager.set('customWallpaperUrl', '');
          render();
          return;
        }
        const safe = sanitizeWallpaperUrl(raw);
        if (!safe) {
          if (wpMsg) {
            wpMsg.textContent = 'Enter a valid http:// or https:// URL without quotes or parentheses.';
            wpMsg.classList.add('error');
          }
          return;
        }
        state.suggestedAccentPrompt = null;
        settingsManager.setMany({ customWallpaperUrl: safe, customWallpaperEnabled: false });
        soundEngine.playClick();
        render();
      });
      mainEl.querySelector('#vset-custom-wp-clear')?.addEventListener('click', () => {
        state.videoLoadError = '';
        settingsManager.set('customWallpaperUrl', '');
        soundEngine.playClick();
        render();
      });

      // Audio-Reactive Background bindings
      mainEl.querySelector('#vset-bg-viz-enabled')?.addEventListener('change', (e) => {
        settingsManager.set('bgVisualizerEnabled', e.target.checked);
        soundEngine.playToggle(e.target.checked);
      });

      mainEl.querySelectorAll('[data-bg-viz-style]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.setMany({ bgVisualizerStyle: btn.dataset.bgVizStyle, bgVisualizerEnabled: true });
          soundEngine.playClick();
          render();
        });
      });

      const bgVizIntEl = mainEl.querySelector('#vset-bg-viz-intensity');
      const bgVizIntVal = mainEl.querySelector('#vset-bg-viz-intensity-val');
      bgVizIntEl?.addEventListener('input', (e) => {
        const pct = Math.max(20, Math.min(100, Math.round(Number(e.target.value) || 70)));
        if (bgVizIntVal) bgVizIntVal.textContent = `${pct}%`;
        settingsManager.set('bgVisualizerIntensity', pct);
      });

      mainEl.querySelectorAll('[data-bg-viz-color]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('bgVisualizerColorMode', btn.dataset.bgVizColor);
          soundEngine.playClick();
          render();
        });
      });

      mainEl.querySelector('#vset-bg-viz-shaders')?.addEventListener('change', (e) => {
        settingsManager.set('bgVisualizerReactShaders', e.target.checked);
        soundEngine.playToggle(e.target.checked);
      });

      mainEl.querySelector('#vset-bg-viz-tabcap')?.addEventListener('click', async () => {
        soundEngine.playClick();
        await musicEngine.toggleTabAudioCapture();
        render();
      });

      mainEl.querySelector('#vset-bg-viz-miccap')?.addEventListener('click', async () => {
        soundEngine.playClick();
        await musicEngine.toggleMicAudioCapture();
        render();
      });

      // Ambient Animated Wallpaper bindings
      mainEl.querySelectorAll('[data-ambient-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('ambientWallpaper', btn.dataset.ambientId);
          soundEngine.playClick();
          render();
        });
      });

      const ambientIntEl = mainEl.querySelector('#vset-ambient-intensity');
      const ambientIntVal = mainEl.querySelector('#vset-ambient-intensity-val');
      ambientIntEl?.addEventListener('input', (e) => {
        const pct = Number(e.target.value);
        if (ambientIntVal) ambientIntVal.textContent = `${pct}%`;
        settingsManager.set('ambientIntensity', pct / 100);
      });

      // Starfield bindings
      const bindToggle = (id, key) => {
        const el = mainEl.querySelector(`#${id}`);
        if (!el) return;
        el.addEventListener('change', (e) => {
          settingsManager.set(key, e.target.checked);
          soundEngine.playToggle(e.target.checked);
        });
      };
      bindToggle('vset-stars-enabled', 'starsEnabled');
      bindToggle('vset-stars-twinkle', 'starsTwinkle');
      bindToggle('vset-stars-shooting', 'shootingStars');
      bindToggle('vset-stars-accent', 'starsMatchAccent');

      const densityEl = mainEl.querySelector('#vset-stars-density');
      const densityVal = mainEl.querySelector('#vset-stars-density-val');
      densityEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (densityVal) densityVal.textContent = String(v);
        settingsManager.set('starDensity', v);
      });

      const speedEl = mainEl.querySelector('#vset-stars-speed');
      const speedVal = mainEl.querySelector('#vset-stars-speed-val');
      speedEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (speedVal) speedVal.textContent = `${v.toFixed(1)}x`;
        settingsManager.set('starSpeed', v);
      });

      // Glass blur, Font, UI Scale
      const blurEl = mainEl.querySelector('#vset-glass-blur');
      const blurVal = mainEl.querySelector('#vset-glass-blur-val');
      blurEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (blurVal) blurVal.textContent = v === 0 ? 'Solid' : `${v}px`;
        settingsManager.set('glassBlur', v);
      });
      bindToggle('vset-reduce-transparency', 'reduceTransparency');
      bindToggle('vset-mono-controls', 'monochromeWindowControls');

      mainEl.querySelectorAll('[data-font-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          settingsManager.set('fontFamily', btn.dataset.fontId);
          soundEngine.playClick();
          render();
        });
      });

      const scaleEl = mainEl.querySelector('#vset-ui-scale');
      const scaleVal = mainEl.querySelector('#vset-ui-scale-val');
      scaleEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (scaleVal) scaleVal.textContent = `${v}%`;
        settingsManager.set('uiScale', v);
      });

      // Seasonal & Holiday Edition bindings
      mainEl.querySelector('#vset-holiday-mode')?.addEventListener('change', (e) => {
        settingsManager.set('holidayModeEnabled', e.target.checked);
        soundEngine.playToggle(e.target.checked);
        render();
      });

      mainEl.querySelector('#vset-holiday-snow')?.addEventListener('change', (e) => {
        const checked = e.target.checked;
        if (checked && settingsManager.get('holidayModeEnabled') === false) {
          settingsManager.setMany({ holidayModeEnabled: true, holidaySnowEnabled: true });
        } else {
          settingsManager.set('holidaySnowEnabled', checked);
        }
        soundEngine.playToggle(checked);
        render();
      });

      mainEl.querySelector('#vset-holiday-lights')?.addEventListener('change', (e) => {
        const checked = e.target.checked;
        if (checked && settingsManager.get('holidayModeEnabled') === false) {
          settingsManager.setMany({ holidayModeEnabled: true, holidayLightsEnabled: true });
        } else {
          settingsManager.set('holidayLightsEnabled', checked);
        }
        soundEngine.playToggle(checked);
        render();
      });

  return { bindToggle };
}
