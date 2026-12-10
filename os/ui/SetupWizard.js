/**
 * ============================================================================
 *  2AM DEV JOURNAL — SetupWizard.js (Cinematic Obsidian Setup Cards)
 *  What this does: Floating obsidian setup wizard suspended over the LIVE
 *  VaultOS desktop so every theme, accent, wallpaper, and starfield tweak
 *  updates the real desktop behind the card instantaneously!
 *
 *  5 STEPS:
 *    1. Identity         — Display name + full 16-avatar geometric SVG picker
 *    2. Look             — 3 Themes, Accent + Custom Hex, Wallpaper, Starfield
 *    3. Workspace        — Desktop Apps, Dock Auto-Hide vs Always Visible,
 *                          Startup Apps, Skip Boot Animation
 *    4. Privacy & Comfort— Quick Tab Appearance preset, UI Sounds, Auto-Fullscreen
 *    5. Summary Card     — Clean scannable recap of everything before entering
 *
 *  GUEST SUPPORT:
 *  Works cleanly for both signed-in accounts (cloud sync to users/{uid}/webos)
 *  and Guest users (prominent Skip Setup button, saved locally).
 * ============================================================================
 * @module os/ui/SetupWizard
 */

import settingsManager, {
  THEMES,
  ACCENTS,
  WALLPAPERS,
  TAB_APPEARANCE_PRESETS,
  sanitizeWallpaperUrl,
  sanitizeHexColor
} from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import store from '../core/Store.js';
import appPackageManager from '../core/AppPackageManager.js';
import {
  AVATAR_CATALOG,
  AVATAR_FRAMES,
  normalizeAvatarId,
  normalizeAvatarFrame,
  getAvatarSvg,
  getAppIconSvg,
  getUiIconSvg
} from './IconRegistry.js';

const STYLE_ID = 'vault-first-run-setup-styles';

const DESKTOP_APP_CHOICES = [
  { id: 'file-explorer', label: 'File Explorer' },
  { id: 'browser', label: 'Vault Browser' },
  { id: 'games', label: 'Activity Hub' },
  { id: 'terminal', label: 'Terminal' },
  { id: 'notes', label: 'Notes' },
  { id: 'settings', label: 'Settings' },
  { id: 'vault-hub', label: 'Vault Hub' },
  { id: 'profile', label: 'Profile' }
];

const STARTUP_APP_CHOICES = [
  { id: 'vault-hub', label: 'Vault Hub' },
  { id: 'games', label: 'Activity Hub' },
  { id: 'browser', label: 'Browser' },
  { id: 'notes', label: 'Notes' },
  { id: 'terminal', label: 'Terminal' }
];

const STEP_LABELS = ['Identity', 'Look', 'Workspace', 'Privacy', 'Summary'];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

class SetupWizard {
  constructor() {
    this._shownFor = new Set();
  }

  async show(user, cloudPrefs = {}, { force = false } = {}) {
    const isGuest = !user?.uid || cloudPrefs?.isGuest === true;
    const key = isGuest ? '__guest__' : user.uid;

    if (!force && this._shownFor.has(key)) return;
    if (!force && !isGuest && cloudPrefs.setupCompleted === true) return;
    this._shownFor.add(key);

    document.getElementById('vault-first-run-setup')?.remove();
    this._injectStyles();

    const s = settingsManager.getAll();
    const state = {
      displayName: String(
        cloudPrefs.displayName ||
        store.getState('session.displayName') ||
        store.getState('session.username') ||
        user?.displayName ||
        (isGuest ? 'Guest' : (user?.email?.split('@')[0] || 'User'))
      ).trim().slice(0, 24),
      avatar: normalizeAvatarId(cloudPrefs.avatar || store.getState('session.avatar') || 'av_cipher'),
      avatarFrame: normalizeAvatarFrame(cloudPrefs.avatarFrame || store.getState('session.avatarFrame') || 'none'),
      theme: cloudPrefs.theme || s.theme || 'dark',
      accent: cloudPrefs.accent || s.accent || 'violet',
      customAccentHex: cloudPrefs.customAccentHex || s.customAccentHex || '#8b5cf6',
      wallpaper: cloudPrefs.wallpaper || s.wallpaper || 'vault-default',
      customWallpaperUrl: cloudPrefs.customWallpaperUrl || s.customWallpaperUrl || '',
      starsEnabled: cloudPrefs.starsEnabled !== undefined ? Boolean(cloudPrefs.starsEnabled) : s.starsEnabled !== false,
      starsMatchAccent: cloudPrefs.starsMatchAccent !== undefined ? Boolean(cloudPrefs.starsMatchAccent) : Boolean(s.starsMatchAccent),
      desktopApps: Array.isArray(cloudPrefs.desktopApps)
        ? [...cloudPrefs.desktopApps]
        : (Array.isArray(s.desktopApps) ? [...s.desktopApps] : DESKTOP_APP_CHOICES.map(a => a.id)),
      workspaceLayout: 'balanced',
      dockAutoHide: cloudPrefs.dockAutoHide !== undefined ? Boolean(cloudPrefs.dockAutoHide) : s.dockAutoHide !== false,
      startupApps: Array.isArray(cloudPrefs.startupApps)
        ? [...cloudPrefs.startupApps]
        : (Array.isArray(s.startupApps) ? [...s.startupApps] : []),
      skipBootAnimation: cloudPrefs.skipBootAnimation !== undefined ? Boolean(cloudPrefs.skipBootAnimation) : Boolean(s.skipBootAnimation),
      tabAppearancePreset: cloudPrefs.tabAppearancePreset || s.tabAppearancePreset || 'none',
      soundEnabled: cloudPrefs.soundEnabled !== undefined ? Boolean(cloudPrefs.soundEnabled) : s.soundEnabled !== false,
      autoFullscreenOnClick: s.autoFullscreenOnClick === true
    };

    let step = 0;

    const overlay = document.createElement('div');
    overlay.id = 'vault-first-run-setup';
    overlay.innerHTML = `
      <section class="vsw-card" role="dialog" aria-modal="true" aria-labelledby="vsw-step-title">
        <header class="vsw-topbar">
          <div>
            <div class="vsw-kicker">VAULTOS SETUP · ${isGuest ? 'GUEST QUICK START' : 'PERSONALIZE YOUR DESKTOP'}</div>
            <div class="vsw-steps-bar" id="vsw-steps-bar">
              ${STEP_LABELS.map((lbl, idx) => `
                <button type="button" class="vsw-step-dot" data-jump-step="${idx}">
                  <span class="vsw-step-pip"></span>
                  <span class="vsw-step-lbl">${lbl}</span>
                </button>
              `).join('')}
            </div>
          </div>
          <button type="button" class="vsw-skip-btn" id="vsw-skip-btn">
            ${isGuest ? 'Skip Setup' : 'Skip for now'}
          </button>
        </header>

        <div class="vsw-body" id="vsw-body"></div>

        <div class="vsw-error" id="vsw-error" role="alert"></div>

        <footer class="vsw-footer">
          <button type="button" class="vsw-btn" id="vsw-back-btn">Back</button>
          <div class="vsw-live-hint">Live desktop preview active behind card</div>
          <button type="button" class="vsw-btn vsw-btn--primary" id="vsw-next-btn">Continue</button>
        </footer>
      </section>
    `;
    document.body.appendChild(overlay);

    const bodyEl = overlay.querySelector('#vsw-body');
    const errorEl = overlay.querySelector('#vsw-error');
    const backBtn = overlay.querySelector('#vsw-back-btn');
    const nextBtn = overlay.querySelector('#vsw-next-btn');
    const skipBtn = overlay.querySelector('#vsw-skip-btn');

    const renderStep = () => {
      errorEl.textContent = '';

      overlay.querySelectorAll('.vsw-step-dot').forEach((el, idx) => {
        el.classList.toggle('active', idx === step);
        el.classList.toggle('done', idx < step);
      });

      backBtn.style.visibility = step === 0 ? 'hidden' : 'visible';
      nextBtn.textContent = step === 4 ? 'Enter VaultOS' : 'Continue';

      if (step === 0) {
        bodyEl.innerHTML = `
          <h1 class="vsw-title" id="vsw-step-title">First things first: who are you?</h1>
          <p class="vsw-sub">Pick a display name, avatar, and optional frame. You can also build a custom emblem or paste an image URL anytime in Profile.</p>

          <div class="vsw-identity-preview">
            <div class="vsw-avatar-big" id="vsw-avatar-big">${getAvatarSvg(state.avatar, { size: 54, frame: state.avatarFrame })}</div>
            <div style="flex:1;min-width:0;">
              <label class="vsw-field-label" for="vsw-display-name">Display Name</label>
              <input type="text" id="vsw-display-name" class="vsw-input" maxlength="24" placeholder="What should VaultOS call you?" value="${escapeHtml(state.displayName)}">
            </div>
          </div>

          <label class="vsw-field-label" style="margin-top:14px;">Choose an Avatar</label>
          <div class="vsw-avatar-grid">
            ${AVATAR_CATALOG.map(av => `
              <button type="button" class="vsw-avatar-btn ${state.avatar === av.id ? 'active' : ''}" data-avatar="${av.id}" title="${av.name}" aria-label="${av.name}">
                ${getAvatarSvg(av.id, { size: 34 })}
              </button>
            `).join('')}
          </div>

          <label class="vsw-field-label" style="margin-top:12px;">Avatar Frame</label>
          <div class="vsw-frame-row">
            ${AVATAR_FRAMES.map(fr => `
              <button type="button" class="vsw-frame-pill ${state.avatarFrame === fr.id ? 'active' : ''}" data-frame="${fr.id}">
                ${fr.name}
              </button>
            `).join('')}
          </div>
        `;

        const nameInput = bodyEl.querySelector('#vsw-display-name');
        nameInput?.addEventListener('input', (e) => {
          state.displayName = e.target.value.slice(0, 24);
        });

        const refreshBig = () => {
          const big = bodyEl.querySelector('#vsw-avatar-big');
          if (big) big.innerHTML = getAvatarSvg(state.avatar, { size: 54, frame: state.avatarFrame });
        };

        bodyEl.querySelectorAll('[data-avatar]').forEach(btn => {
          btn.addEventListener('click', () => {
            state.avatar = btn.dataset.avatar;
            soundEngine.playClick();
            bodyEl.querySelectorAll('[data-avatar]').forEach(b => b.classList.toggle('active', b === btn));
            refreshBig();
          });
        });

        bodyEl.querySelectorAll('[data-frame]').forEach(btn => {
          btn.addEventListener('click', () => {
            state.avatarFrame = normalizeAvatarFrame(btn.dataset.frame);
            soundEngine.playClick();
            bodyEl.querySelectorAll('[data-frame]').forEach(b => b.classList.toggle('active', b === btn));
            refreshBig();
          });
        });
      } else if (step === 1) {
        const activeHex = state.accent === 'custom'
          ? state.customAccentHex
          : (ACCENTS.find(a => a.id === state.accent)?.primary || '#8b5cf6');

        bodyEl.innerHTML = `
          <h1 class="vsw-title" id="vsw-step-title">Dial in your look.</h1>
          <p class="vsw-sub">Watch the real desktop behind this card update live as you pick your theme, accent, wallpaper, and stars.</p>

          <label class="vsw-field-label">OS Theme</label>
          <div class="vsw-theme-row">
            ${THEMES.map(t => `
              <button type="button" class="vsw-theme-card ${state.theme === t.id ? 'active' : ''}" data-theme="${t.id}">
                <div class="vsw-theme-bar" style="background:${t.previewBg};color:${t.id === 'light' ? '#7c3aed' : '#c4b5fd'};">
                  ${getUiIconSvg(t.id === 'light' ? 'sun' : 'moon', { size: 15 })}
                </div>
                <div class="vsw-theme-name">${t.name}</div>
              </button>
            `).join('')}
          </div>

          <label class="vsw-field-label">Accent Color</label>
          <div class="vsw-swatch-row">
            ${ACCENTS.map(a => `
              <button type="button" class="vsw-swatch ${state.accent === a.id ? 'active' : ''}" data-accent="${a.id}" title="${a.name}" aria-label="${a.name}" style="background:${a.primary};"></button>
            `).join('')}
            <label class="vsw-custom-color" title="Pick any custom hex color">
              <input type="color" id="vsw-custom-hex" value="${activeHex}">
              <span>Custom</span>
            </label>
          </div>

          <label class="vsw-field-label">Wallpaper</label>
          <div class="vsw-wp-grid">
            ${WALLPAPERS.map(wp => {
              const bgStyle = wp.kind === 'artwork'
                ? (wp.fallbackBg || '#0b0c12')
                : (wp.kind === 'live' ? (wp.previewBg || wp.value) : wp.value);
              return `
                <button type="button" class="vsw-wp-btn ${state.wallpaper === wp.id && !state.customWallpaperUrl ? 'active' : ''}" data-wp="${wp.id}" style="background:${bgStyle};">
                  ${wp.kind === 'artwork' ? `<img src="${wp.value}" alt="" loading="lazy" referrerpolicy="no-referrer" class="vsw-wp-img" onerror="this.style.display='none'">` : ''}
                  <span>${wp.name}</span>
                </button>
              `;
            }).join('')}
          </div>
          <input type="url" id="vsw-custom-wp" class="vsw-input" style="margin-top:8px;" placeholder="Or paste a custom https:// wallpaper URL (optional)" value="${escapeHtml(state.customWallpaperUrl)}">

          <div class="vsw-toggle-row" style="margin-top:12px;">
            <label class="vsw-check-pill ${state.starsEnabled ? 'active' : ''}">
              <input type="checkbox" id="vsw-stars-on" ${state.starsEnabled ? 'checked' : ''}>
              <span>Show Starfield</span>
            </label>
            <label class="vsw-check-pill ${state.starsMatchAccent ? 'active' : ''}">
              <input type="checkbox" id="vsw-stars-accent" ${state.starsMatchAccent ? 'checked' : ''}>
              <span>Tint Stars with Accent</span>
            </label>
          </div>
        `;

        bodyEl.querySelectorAll('[data-theme]').forEach(btn => {
          btn.addEventListener('click', () => {
            state.theme = btn.dataset.theme;
            settingsManager.set('theme', state.theme);
            soundEngine.playToggle(true);
            renderStep();
          });
        });

        bodyEl.querySelectorAll('[data-accent]').forEach(btn => {
          btn.addEventListener('click', () => {
            state.accent = btn.dataset.accent;
            settingsManager.set('accent', state.accent);
            soundEngine.playClick();
            renderStep();
          });
        });

        bodyEl.querySelector('#vsw-custom-hex')?.addEventListener('input', (e) => {
          const hex = sanitizeHexColor(e.target.value);
          state.accent = 'custom';
          state.customAccentHex = hex;
          settingsManager.setMany({ accent: 'custom', customAccentHex: hex });
        });

        bodyEl.querySelectorAll('[data-wp]').forEach(btn => {
          btn.addEventListener('click', () => {
            state.wallpaper = btn.dataset.wp;
            state.customWallpaperUrl = '';
            settingsManager.setMany({ wallpaper: state.wallpaper, customWallpaperUrl: '' });
            soundEngine.playClick();
            renderStep();
          });
        });

        bodyEl.querySelector('#vsw-custom-wp')?.addEventListener('change', (e) => {
          const raw = e.target.value.trim();
          if (!raw) {
            state.customWallpaperUrl = '';
            settingsManager.set('customWallpaperUrl', '');
            return;
          }
          const safe = sanitizeWallpaperUrl(raw);
          if (!safe) {
            errorEl.textContent = 'Wallpaper URL must be a valid http:// or https:// image link.';
            return;
          }
          errorEl.textContent = '';
          state.customWallpaperUrl = safe;
          settingsManager.set('customWallpaperUrl', safe);
        });

        bodyEl.querySelector('#vsw-stars-on')?.addEventListener('change', (e) => {
          state.starsEnabled = e.target.checked;
          settingsManager.set('starsEnabled', state.starsEnabled);
          e.target.closest('.vsw-check-pill')?.classList.toggle('active', state.starsEnabled);
          soundEngine.playToggle(state.starsEnabled);
        });

        bodyEl.querySelector('#vsw-stars-accent')?.addEventListener('change', (e) => {
          state.starsMatchAccent = e.target.checked;
          settingsManager.set('starsMatchAccent', state.starsMatchAccent);
          e.target.closest('.vsw-check-pill')?.classList.toggle('active', state.starsMatchAccent);
          soundEngine.playToggle(state.starsMatchAccent);
        });
      } else if (step === 2) {
        const deskSet = new Set(state.desktopApps);
        const startSet = new Set(state.startupApps);

        bodyEl.innerHTML = `
          <h1 class="vsw-title" id="vsw-step-title">Set up your workspace.</h1>
          <p class="vsw-sub">Pick a Balanced or Student starter layout, choose desktop shortcuts, and configure how your dock behaves.</p>

          <label class="vsw-field-label">Desktop Layout Preset</label>
          <div class="vsw-choice-row" style="margin-bottom:14px;">
            <button type="button" class="vsw-choice-btn ${state.workspaceLayout === 'balanced' ? 'active' : ''}" data-layout="balanced">
              <strong>Balanced Desktop</strong>
              <span>Standard VaultOS apps — install study tools anytime from App Store</span>
            </button>
            <button type="button" class="vsw-choice-btn ${state.workspaceLayout === 'student' ? 'active' : ''}" data-layout="student">
              <strong>Student Study Layout</strong>
              <span>Installs VaultCards, GradeLab, ScienceLab &amp; EssayForge + Exam Countdown widget</span>
            </button>
          </div>

          <label class="vsw-field-label">Desktop Icons</label>
          <div class="vsw-app-grid">
            ${DESKTOP_APP_CHOICES.map(app => `
              <label class="vsw-app-chip ${deskSet.has(app.id) ? 'active' : ''}">
                <input type="checkbox" class="vsw-desk-chk" value="${app.id}" ${deskSet.has(app.id) ? 'checked' : ''}>
                ${getAppIconSvg(app.id, { size: 22 })}
                <span>${app.label}</span>
              </label>
            `).join('')}
          </div>

          <label class="vsw-field-label" style="margin-top:14px;">Dock Behavior</label>
          <div class="vsw-choice-row">
            <button type="button" class="vsw-choice-btn ${state.dockAutoHide ? 'active' : ''}" data-dock-auto="true">
              <strong>Auto-Hide Dock</strong>
              <span>Hides for max screen space; hover bottom edge to peek</span>
            </button>
            <button type="button" class="vsw-choice-btn ${!state.dockAutoHide ? 'active' : ''}" data-dock-auto="false">
              <strong>Always Visible</strong>
              <span>Keeps your floating dock pinned at the bottom</span>
            </button>
          </div>

          <label class="vsw-field-label" style="margin-top:14px;">Auto-Open on Startup (optional)</label>
          <div class="vsw-toggle-row">
            ${STARTUP_APP_CHOICES.map(app => `
              <label class="vsw-check-pill ${startSet.has(app.id) ? 'active' : ''}">
                <input type="checkbox" class="vsw-start-chk" value="${app.id}" ${startSet.has(app.id) ? 'checked' : ''}>
                <span>${app.label}</span>
              </label>
            `).join('')}
          </div>

          <div class="vsw-toggle-row" style="margin-top:10px;">
            <label class="vsw-check-pill ${state.skipBootAnimation ? 'active' : ''}">
              <input type="checkbox" id="vsw-skip-boot" ${state.skipBootAnimation ? 'checked' : ''}>
              <span>Skip 1999 BIOS boot animation on return visits</span>
            </label>
          </div>
        `;

        bodyEl.querySelectorAll('[data-layout]').forEach(btn => {
          btn.addEventListener('click', () => {
            state.workspaceLayout = btn.dataset.layout === 'student' ? 'student' : 'balanced';
            soundEngine.playClick();
            renderStep();
          });
        });

        bodyEl.querySelectorAll('.vsw-desk-chk').forEach(chk => {
          chk.addEventListener('change', () => {
            state.desktopApps = Array.from(bodyEl.querySelectorAll('.vsw-desk-chk:checked')).map(c => c.value);
            chk.closest('.vsw-app-chip')?.classList.toggle('active', chk.checked);
            settingsManager.set('desktopApps', state.desktopApps);
            window.dispatchEvent(new CustomEvent('vaultos:desktop-apps-changed', { detail: { desktopApps: state.desktopApps } }));
            soundEngine.playToggle(chk.checked);
          });
        });

        bodyEl.querySelectorAll('[data-dock-auto]').forEach(btn => {
          btn.addEventListener('click', () => {
            state.dockAutoHide = btn.dataset.dockAuto === 'true';
            settingsManager.set('dockAutoHide', state.dockAutoHide);
            soundEngine.playToggle(state.dockAutoHide);
            renderStep();
          });
        });

        bodyEl.querySelectorAll('.vsw-start-chk').forEach(chk => {
          chk.addEventListener('change', () => {
            state.startupApps = Array.from(bodyEl.querySelectorAll('.vsw-start-chk:checked')).map(c => c.value);
            chk.closest('.vsw-check-pill')?.classList.toggle('active', chk.checked);
            soundEngine.playToggle(chk.checked);
          });
        });

        bodyEl.querySelector('#vsw-skip-boot')?.addEventListener('change', (e) => {
          state.skipBootAnimation = e.target.checked;
          e.target.closest('.vsw-check-pill')?.classList.toggle('active', state.skipBootAnimation);
          soundEngine.playToggle(state.skipBootAnimation);
        });
      } else if (step === 3) {
        const quickTabPresets = TAB_APPEARANCE_PRESETS.filter(p => p.id !== 'custom');
        bodyEl.innerHTML = `
          <h1 class="vsw-title" id="vsw-step-title">Workspace &amp; comfort.</h1>
          <p class="vsw-sub">Optional tab appearance, subtle synthesized UI audio, and fullscreen preference for this device.</p>

          <label class="vsw-field-label">Tab Appearance Preset</label>
          <div class="vsw-toggle-row">
            ${quickTabPresets.map(c => `
              <button type="button" class="vsw-check-pill ${state.tabAppearancePreset === c.id ? 'active' : ''}" data-tab-preset="${c.id}">
                <span>${c.name}</span>
              </button>
            `).join('')}
          </div>

          <label class="vsw-field-label" style="margin-top:16px;">Synthesized UI Sound Effects</label>
          <div class="vsw-choice-row">
            <button type="button" class="vsw-choice-btn ${state.soundEnabled ? 'active' : ''}" data-sound="true">
              <strong>Subtle UI Clicks On</strong>
              <span>Soft Web Audio chimes on toggles, windows, and unlock</span>
            </button>
            <button type="button" class="vsw-choice-btn ${!state.soundEnabled ? 'active' : ''}" data-sound="false">
              <strong>Silent Mode</strong>
              <span>Zero UI audio — completely quiet</span>
            </button>
          </div>

          <label class="vsw-field-label" style="margin-top:16px;">Screen Mode (This Device)</label>
          <div class="vsw-choice-row">
            <button type="button" class="vsw-choice-btn ${!state.autoFullscreenOnClick ? 'active' : ''}" data-fs="false">
              <strong>Standard Window</strong>
              <span>Stay in normal browser tab unless you toggle Fullscreen</span>
            </button>
            <button type="button" class="vsw-choice-btn ${state.autoFullscreenOnClick ? 'active' : ''}" data-fs="true">
              <strong>Auto-Fullscreen on Click</strong>
              <span>Automatically expand to fullscreen on click</span>
            </button>
          </div>
        `;

        bodyEl.querySelectorAll('[data-tab-preset]').forEach(btn => {
          btn.addEventListener('click', () => {
            state.tabAppearancePreset = btn.dataset.tabPreset;
            settingsManager.set('tabAppearancePreset', state.tabAppearancePreset);
            soundEngine.playClick();
            renderStep();
          });
        });

        bodyEl.querySelectorAll('[data-sound]').forEach(btn => {
          btn.addEventListener('click', () => {
            state.soundEnabled = btn.dataset.sound === 'true';
            settingsManager.set('soundEnabled', state.soundEnabled);
            if (state.soundEnabled) soundEngine.playUnlock();
            renderStep();
          });
        });

        bodyEl.querySelectorAll('[data-fs]').forEach(btn => {
          btn.addEventListener('click', () => {
            state.autoFullscreenOnClick = btn.dataset.fs === 'true';
            soundEngine.playClick();
            renderStep();
          });
        });
      } else {
        // Step 4: Summary Card
        const themeName = THEMES.find(t => t.id === state.theme)?.name || state.theme;
        const accentHex = state.accent === 'custom'
          ? state.customAccentHex
          : (ACCENTS.find(a => a.id === state.accent)?.primary || '#8b5cf6');
        const accentName = state.accent === 'custom'
          ? state.customAccentHex.toUpperCase()
          : (ACCENTS.find(a => a.id === state.accent)?.name || state.accent);
        const wpName = state.customWallpaperUrl
          ? 'Custom Image URL'
          : (WALLPAPERS.find(w => w.id === state.wallpaper)?.name || state.wallpaper);
        const tabPresetName = TAB_APPEARANCE_PRESETS.find(c => c.id === state.tabAppearancePreset)?.name || 'Default';

        bodyEl.innerHTML = `
          <h1 class="vsw-title" id="vsw-step-title">Ready to launch, ${escapeHtml(state.displayName || 'friend')}.</h1>
          <p class="vsw-sub">Here is your VaultOS loadout. Click any step above to tweak, or hit Enter VaultOS to dive in.</p>

          <div class="vsw-summary-card">
            <div class="vsw-summary-head">
              <div style="width:48px;height:48px;border-radius:12px;overflow:hidden;flex-shrink:0;">${getAvatarSvg(state.avatar, { size: 48 })}</div>
              <div>
                <div style="font-size:15px;font-weight:700;color:var(--vault-text-primary);">${escapeHtml(state.displayName || 'Vault User')}</div>
                <div style="font-size:12px;color:var(--vault-text-secondary);">${isGuest ? 'Local Guest Profile' : 'Cloud-Synced Vault Account'}</div>
              </div>
            </div>

            <div class="vsw-summary-grid">
              <div class="vsw-summary-item">
                <span>Theme &amp; Accent</span>
                <strong style="display:inline-flex;align-items:center;gap:6px;">
                  <span style="width:10px;height:10px;border-radius:50%;background:${accentHex};display:inline-block;"></span>
                  ${escapeHtml(themeName)} · ${escapeHtml(accentName)}
                </strong>
              </div>
              <div class="vsw-summary-item">
                <span>Wallpaper &amp; Stars</span>
                <strong>${escapeHtml(wpName)} · ${state.starsEnabled ? (state.starsMatchAccent ? 'Accent Stars' : 'Stars On') : 'Stars Off'}</strong>
              </div>
              <div class="vsw-summary-item">
                <span>Workspace &amp; Dock</span>
                <strong>${state.workspaceLayout === 'student' ? 'Student Study Pack' : 'Balanced'} · ${state.dockAutoHide ? 'Auto-Hide Dock' : 'Pinned Dock'}</strong>
              </div>
              <div class="vsw-summary-item">
                <span>Startup &amp; Boot</span>
                <strong>${state.startupApps.length ? `${state.startupApps.length} Auto-Open` : 'Clean Desktop'} · ${state.skipBootAnimation ? 'Fast Boot' : 'Retro BIOS'}</strong>
              </div>
              <div class="vsw-summary-item">
                <span>Tab Appearance</span>
                <strong>${escapeHtml(tabPresetName)}</strong>
              </div>
              <div class="vsw-summary-item">
                <span>Audio &amp; Screen</span>
                <strong>${state.soundEnabled ? 'UI Sounds On' : 'Silent'} · ${state.autoFullscreenOnClick ? 'Auto-Fullscreen' : 'Windowed'}</strong>
              </div>
            </div>
          </div>
        `;
      }
    };

    const finishSetup = async ({ skipped = false } = {}) => {
      nextBtn.disabled = true;
      nextBtn.textContent = skipped ? 'Skipping...' : 'Saving...';

      const finalDisplayName = state.displayName.trim().slice(0, 24) || (isGuest ? 'Guest' : 'User');

      if (!skipped) {
        const finalDesktopApps = [...state.desktopApps];
        const studentStudyApps = ['vault-cards', 'grade-lab', 'science-lab', 'essay-forge'];
        if (state.workspaceLayout === 'student') {
          for (const studyId of studentStudyApps) {
            if (!finalDesktopApps.includes(studyId)) finalDesktopApps.push(studyId);
          }
        }

        const nextPatch = {
          theme: state.theme,
          accent: state.accent,
          customAccentHex: state.customAccentHex,
          wallpaper: state.customWallpaperUrl ? 'vault-default' : state.wallpaper,
          customWallpaperUrl: state.customWallpaperUrl,
          starsEnabled: state.starsEnabled,
          starsMatchAccent: state.starsMatchAccent,
          desktopApps: finalDesktopApps,
          dockAutoHide: state.dockAutoHide,
          startupApps: state.startupApps,
          skipBootAnimation: state.skipBootAnimation,
          tabAppearancePreset: state.tabAppearancePreset,
          soundEnabled: state.soundEnabled,
          autoFullscreenOnClick: state.autoFullscreenOnClick
        };

        if (state.workspaceLayout === 'student') {
          const currentWidgets = Array.isArray(settingsManager.get('desktopWidgets'))
            ? [...settingsManager.get('desktopWidgets')]
            : [];
          if (!currentWidgets.some((w) => w.type === 'exam-countdown')) {
            currentWidgets.push({ id: 'w-exam-countdown-1', type: 'exam-countdown', size: 'md', col: -4, row: 4, x: -400, y: 444, config: {} });
          }
          if (!currentWidgets.some((w) => w.type === 'pomodoro')) {
            currentWidgets.push({ id: 'w-pomo-student-1', type: 'pomodoro', size: 'sm', col: -4, row: 0, x: -400, y: 52, config: {} });
          }
          nextPatch.desktopWidgets = currentWidgets;
        }

        settingsManager.setMany(nextPatch);

        if (state.workspaceLayout === 'student') {
          for (const studyId of studentStudyApps) {
            appPackageManager.installApp(studyId, { addToDesktop: true });
          }
        }

        store.setState('session.displayName', finalDisplayName);
        store.setState('session.avatar', state.avatar);
        store.setState('session.avatarFrame', state.avatarFrame);
        window.dispatchEvent(new CustomEvent('vaultos:desktop-apps-changed', { detail: { desktopApps: finalDesktopApps } }));
      }

      if (!isGuest && user?.uid && window.database) {
        try {
          await window.database.ref(`users/${user.uid}/webos`).update({
            setupCompleted: true,
            setupVersion: 2,
            displayName: finalDisplayName,
            avatar: state.avatar,
            avatarFrame: state.avatarFrame,
            updatedAt: Date.now()
          });
        } catch (err) {
          console.warn('[SetupWizard] Cloud save failed; local preferences preserved:', err);
        }
      } else if (isGuest) {
        try { localStorage.setItem('vault_guest_setup_seen_v1', 'true'); } catch {}
      }

      soundEngine.playUnlock();
      overlay.remove();
      window.dispatchEvent(new CustomEvent('webos:setup-complete', { detail: { skipped, ...state } }));
    };

    overlay.querySelectorAll('[data-jump-step]').forEach(btn => {
      btn.addEventListener('click', () => {
        step = Number(btn.dataset.jumpStep);
        soundEngine.playClick();
        renderStep();
      });
    });

    backBtn.addEventListener('click', () => {
      if (step > 0) {
        step -= 1;
        soundEngine.playClick();
        renderStep();
      }
    });

    nextBtn.addEventListener('click', () => {
      if (step < 4) {
        step += 1;
        soundEngine.playClick();
        renderStep();
      } else {
        finishSetup({ skipped: false });
      }
    });

    skipBtn.addEventListener('click', () => {
      soundEngine.playClick();
      finishSetup({ skipped: true });
    });

    renderStep();
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #vault-first-run-setup {
        position: fixed;
        inset: 0;
        z-index: 100000;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        /* Translucent backdrop so the user sees the LIVE desktop react behind the card! */
        background: rgba(6, 6, 12, 0.44);
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
        font-family: var(--vault-font-sans);
        color: var(--vault-text-primary);
      }
      #vault-first-run-setup * { box-sizing: border-box; }

      .vsw-card {
        width: min(660px, 100%);
        max-height: min(88vh, 720px);
        display: flex;
        flex-direction: column;
        border-radius: 18px;
        border: 1px solid var(--vault-border-default);
        background: var(--vault-popover-bg);
        backdrop-filter: blur(var(--vault-glass-blur-heavy, 24px)) saturate(1.4);
        -webkit-backdrop-filter: blur(var(--vault-glass-blur-heavy, 24px)) saturate(1.4);
        box-shadow: 0 32px 90px rgba(0, 0, 0, 0.68), 0 0 0 1px var(--vault-border-subtle) inset;
        overflow: hidden;
        animation: vsw-in 180ms cubic-bezier(0.16, 1, 0.3, 1);
      }
      @keyframes vsw-in {
        from { opacity: 0; transform: translateY(10px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }

      .vsw-topbar {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        padding: 18px 24px 14px;
        border-bottom: 1px solid var(--vault-border-subtle);
      }
      .vsw-kicker {
        font-size: 10.5px;
        font-weight: 700;
        letter-spacing: 0.12em;
        color: var(--vault-accent-light);
        margin-bottom: 10px;
      }
      .vsw-steps-bar {
        display: flex;
        align-items: center;
        gap: 14px;
        flex-wrap: wrap;
      }
      .vsw-step-dot {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        border: none;
        background: transparent;
        padding: 0;
        cursor: pointer;
        color: var(--vault-text-muted);
        font-size: 11.5px;
        font-weight: 600;
        font-family: inherit;
      }
      .vsw-step-pip {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--vault-border-strong);
        transition: background 150ms ease, transform 150ms ease;
      }
      .vsw-step-dot.done .vsw-step-pip {
        background: var(--vault-accent-primary);
      }
      .vsw-step-dot.active {
        color: var(--vault-text-primary);
      }
      .vsw-step-dot.active .vsw-step-pip {
        background: var(--vault-accent-primary);
        transform: scale(1.25);
        box-shadow: 0 0 0 3px var(--vault-accent-soft);
      }

      .vsw-skip-btn {
        border: 1px solid var(--vault-border-subtle);
        background: transparent;
        color: var(--vault-text-secondary);
        font-size: 12px;
        font-weight: 600;
        font-family: inherit;
        padding: 6px 11px;
        border-radius: 8px;
        cursor: pointer;
        flex-shrink: 0;
      }
      .vsw-skip-btn:hover {
        background: var(--vault-surface-hover);
        color: var(--vault-text-primary);
      }

      .vsw-body {
        flex: 1;
        overflow-y: auto;
        padding: 20px 24px 16px;
      }
      .vsw-title {
        margin: 0 0 4px;
        font-size: 22px;
        font-weight: 700;
        letter-spacing: -0.025em;
        color: var(--vault-text-primary);
      }
      .vsw-sub {
        margin: 0 0 18px;
        font-size: 13px;
        color: var(--vault-text-secondary);
        line-height: 1.45;
      }
      .vsw-field-label {
        display: block;
        font-size: 11.5px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--vault-text-muted);
        margin: 12px 0 7px;
      }
      .vsw-input {
        width: 100%;
        padding: 10px 12px;
        border-radius: 9px;
        border: 1px solid var(--vault-border-default);
        background: var(--vault-bg-secondary);
        color: var(--vault-text-primary);
        font-size: 13px;
        font-family: inherit;
        outline: none;
      }
      .vsw-input:focus { border-color: var(--vault-accent-primary); }

      .vsw-identity-preview {
        display: flex;
        align-items: flex-end;
        gap: 14px;
      }
      .vsw-avatar-big {
        width: 54px;
        height: 54px;
        border-radius: 13px;
        overflow: visible;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .vsw-avatar-grid {
        display: grid;
        grid-template-columns: repeat(8, minmax(0, 1fr));
        gap: 7px;
        max-height: 158px;
        overflow-y: auto;
        padding-right: 2px;
      }
      .vsw-avatar-btn {
        aspect-ratio: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 4px;
        border-radius: 10px;
        border: 1.5px solid var(--vault-border-subtle);
        background: var(--vault-surface-raised);
        cursor: pointer;
        transition: border-color 140ms ease, transform 140ms ease;
      }
      .vsw-avatar-btn:hover { transform: translateY(-1px); border-color: var(--vault-border-strong); }
      .vsw-avatar-btn.active {
        border-color: var(--vault-accent-primary);
        background: var(--vault-accent-soft);
      }
      .vsw-frame-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .vsw-frame-pill {
        padding: 5px 10px;
        border-radius: 7px;
        border: 1px solid var(--vault-border-subtle);
        background: var(--vault-surface-raised);
        color: var(--vault-text-secondary);
        font-size: 11.5px;
        font-weight: 600;
        font-family: inherit;
        cursor: pointer;
        transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
      }
      .vsw-frame-pill:hover {
        border-color: var(--vault-border-strong);
        color: var(--vault-text-primary);
      }
      .vsw-frame-pill.active {
        border-color: var(--vault-accent-primary);
        background: var(--vault-accent-soft);
        color: var(--vault-text-primary);
      }

      .vsw-theme-row {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 9px;
      }
      .vsw-theme-card {
        padding: 10px;
        border-radius: 10px;
        border: 1.5px solid var(--vault-border-subtle);
        background: var(--vault-surface-raised);
        color: var(--vault-text-primary);
        text-align: left;
        cursor: pointer;
        font-family: inherit;
      }
      .vsw-theme-card.active {
        border-color: var(--vault-accent-primary);
        box-shadow: 0 0 0 1px var(--vault-accent-primary);
      }
      .vsw-theme-bar {
        height: 28px;
        border-radius: 6px;
        margin-bottom: 7px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 1px solid rgba(128,128,128,0.22);
      }
      .vsw-theme-name { font-size: 12px; font-weight: 600; }

      .vsw-swatch-row {
        display: flex;
        align-items: center;
        gap: 9px;
        flex-wrap: wrap;
      }
      .vsw-swatch {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        border: 2px solid transparent;
        cursor: pointer;
      }
      .vsw-swatch.active {
        outline: 2px solid var(--vault-text-primary);
        outline-offset: 2px;
      }
      .vsw-custom-color {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 9px;
        border-radius: 8px;
        border: 1px solid var(--vault-border-default);
        background: var(--vault-surface-raised);
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      .vsw-custom-color input {
        width: 20px;
        height: 20px;
        border: none;
        padding: 0;
        background: transparent;
        cursor: pointer;
      }

      .vsw-wp-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
        max-height: 204px;
        overflow-y: auto;
        padding-right: 2px;
      }
      .vsw-wp-btn {
        position: relative;
        overflow: hidden;
        height: 58px;
        border-radius: 9px;
        border: 1.5px solid var(--vault-border-subtle);
        padding: 6px;
        display: flex;
        align-items: flex-end;
        cursor: pointer;
        font-family: inherit;
        background-size: cover;
        background-position: center;
      }
      .vsw-wp-img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        pointer-events: none;
      }
      .vsw-wp-btn.active {
        border-color: var(--vault-accent-primary);
        box-shadow: 0 0 0 1px var(--vault-accent-primary);
      }
      .vsw-wp-btn span {
        position: relative;
        z-index: 1;
        font-size: 10.5px;
        font-weight: 600;
        color: #fff;
        background: rgba(0, 0, 0, 0.65);
        padding: 2px 6px;
        border-radius: 4px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 100%;
      }

      .vsw-app-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 8px;
      }
      .vsw-app-chip {
        display: flex;
        align-items: center;
        gap: 7px;
        padding: 8px 9px;
        border-radius: 9px;
        border: 1px solid var(--vault-border-subtle);
        background: var(--vault-surface-raised);
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        overflow: hidden;
      }
      .vsw-app-chip span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .vsw-app-chip input { accent-color: var(--vault-accent-primary); flex-shrink: 0; }
      .vsw-app-chip.active {
        border-color: var(--vault-accent-border);
        background: var(--vault-accent-soft);
      }

      .vsw-choice-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 9px;
      }
      .vsw-choice-btn {
        display: flex;
        flex-direction: column;
        gap: 3px;
        padding: 11px 13px;
        border-radius: 10px;
        border: 1px solid var(--vault-border-subtle);
        background: var(--vault-surface-raised);
        color: var(--vault-text-primary);
        text-align: left;
        cursor: pointer;
        font-family: inherit;
      }
      .vsw-choice-btn strong { font-size: 12.5px; }
      .vsw-choice-btn span { font-size: 11px; color: var(--vault-text-secondary); line-height: 1.35; }
      .vsw-choice-btn.active {
        border-color: var(--vault-accent-primary);
        background: var(--vault-accent-soft);
      }

      .vsw-toggle-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .vsw-check-pill {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 7px 11px;
        border-radius: 8px;
        border: 1px solid var(--vault-border-subtle);
        background: var(--vault-surface-raised);
        color: var(--vault-text-primary);
        font-size: 12px;
        font-weight: 500;
        font-family: inherit;
        cursor: pointer;
      }
      .vsw-check-pill input { accent-color: var(--vault-accent-primary); }
      .vsw-check-pill.active {
        border-color: var(--vault-accent-border);
        background: var(--vault-accent-soft);
        font-weight: 600;
      }

      .vsw-summary-card {
        border-radius: 12px;
        border: 1px solid var(--vault-border-default);
        background: var(--vault-surface-raised);
        overflow: hidden;
      }
      .vsw-summary-head {
        display: flex;
        align-items: center;
        gap: 13px;
        padding: 14px 16px;
        border-bottom: 1px solid var(--vault-border-subtle);
      }
      .vsw-summary-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
      }
      .vsw-summary-item {
        padding: 11px 16px;
        border-bottom: 1px solid var(--vault-border-subtle);
        border-right: 1px solid var(--vault-border-subtle);
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .vsw-summary-item:nth-child(2n) { border-right: none; }
      .vsw-summary-item:nth-last-child(-n+2) { border-bottom: none; }
      .vsw-summary-item span { font-size: 11px; color: var(--vault-text-muted); font-weight: 600; }
      .vsw-summary-item strong { font-size: 12.5px; color: var(--vault-text-primary); font-weight: 600; }

      .vsw-error {
        padding: 0 24px;
        min-height: 18px;
        font-size: 12px;
        color: #f87171;
      }

      .vsw-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 24px 18px;
        border-top: 1px solid var(--vault-border-subtle);
      }
      .vsw-live-hint {
        font-size: 11px;
        color: var(--vault-text-muted);
      }
      .vsw-btn {
        padding: 9px 18px;
        border-radius: 9px;
        border: 1px solid var(--vault-border-default);
        background: var(--vault-surface-raised);
        color: var(--vault-text-primary);
        font-size: 13px;
        font-weight: 600;
        font-family: inherit;
        cursor: pointer;
      }
      .vsw-btn:hover { background: var(--vault-surface-hover); }
      .vsw-btn--primary {
        background: var(--vault-accent-primary);
        border-color: var(--vault-accent-primary);
        color: #ffffff;
      }
      .vsw-btn--primary:hover { filter: brightness(1.08); background: var(--vault-accent-primary); }
      .vsw-btn:disabled { opacity: 0.6; cursor: wait; }

      @media (max-width: 600px) {
        .vsw-avatar-grid { grid-template-columns: repeat(4, 1fr); }
        .vsw-app-grid { grid-template-columns: repeat(2, 1fr); }
        .vsw-theme-row, .vsw-choice-row, .vsw-summary-grid { grid-template-columns: 1fr; }
        .vsw-live-hint { display: none; }
      }
    `;
    document.head.appendChild(style);
  }
}

const setupWizard = new SetupWizard();
export default setupWizard;
