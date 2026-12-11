/**
 * ============================================================================
 *  SetupWizard.js — Frosted Obsidian Desktop Setup Cards (VaultOS 3.8.0)
 * ============================================================================
 *  Floats over the LIVE VaultOS desktop so every Theme, Accent, Wallpaper,
 *  and Starfield tweak updates the real desktop instantaneously behind the card.
 *
 *  4 FOCUSED DESKTOP STEPS (Identity auto-skipped if already set on Mobile):
 *    1. Identity          — Display name + 16-avatar geometric SVG & frame picker
 *    2. Look              — Dark/Light/AMOLED, Accent + Custom Hex, Wallpaper, Stars
 *    3. Workspace         — Balanced vs Student Study, Dock Auto-Hide, Startup Apps, Boot
 *    4. Privacy & Comfort — Tab Disguise & Quick Switch, UI Sounds, Hold-Esc Fullscreen
 *
 *  Hands off seamlessly to OnboardingEngine's Desktop Live Spotlight Tour + Finish Card.
 * ============================================================================
 * @module os/ui/SetupWizard
 */

import settingsManager, {
  THEMES,
  ACCENTS,
  WALLPAPERS,
  TAB_APPEARANCE_PRESETS,
  sanitizeHexColor
} from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import store from '../core/Store.js';
import appPackageManager from '../core/AppPackageManager.js';
import { VAULTOS_VERSION_LABEL } from '../core/Version.js';
import {
  AVATAR_CATALOG,
  AVATAR_FRAMES,
  normalizeAvatarId,
  normalizeAvatarFrame,
  getAvatarSvg,
  getUiIconSvg
} from './IconRegistry.js';

const STYLE_ID = 'vault-first-run-setup-styles';

const STARTUP_APP_CHOICES = [
  { id: 'vault-hub', label: 'Vault Hub' },
  { id: 'games', label: 'Activity Hub' },
  { id: 'browser', label: 'Browser' },
  { id: 'notes', label: 'Notes' },
  { id: 'terminal', label: 'Terminal' }
];

const STUDENT_STUDY_APPS = ['vault-cards', 'grade-lab', 'science-lab', 'essay-forge', 'bit-lab'];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

class SetupWizard {
  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #vault-first-run-setup {
        position: fixed;
        inset: 0;
        z-index: 999990;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        background: rgba(6, 6, 12, 0.44);
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
        font-family: var(--vault-font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
        color: var(--vault-text-primary, #f4f4f7);
      }
      #vault-first-run-setup * { box-sizing: border-box; }

      .vsw-card {
        width: min(680px, 100%);
        max-height: min(88vh, 720px);
        display: flex;
        flex-direction: column;
        border-radius: 18px;
        border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.14));
        background: var(--vault-popover-bg, rgba(14, 14, 22, 0.94));
        backdrop-filter: blur(var(--vault-glass-blur-heavy, 24px)) saturate(1.4);
        -webkit-backdrop-filter: blur(var(--vault-glass-blur-heavy, 24px)) saturate(1.4);
        box-shadow: 0 32px 90px rgba(0, 0, 0, 0.68), 0 0 0 1px var(--vault-border-subtle, rgba(255, 255, 255, 0.05)) inset;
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
        gap: 14px;
        padding: 18px 24px 14px;
        border-bottom: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
      }
      .vsw-kicker {
        font-size: 12px;
        font-weight: 600;
        color: var(--vault-accent-light, #c4b5fd);
        margin-bottom: 10px;
        font-variant-numeric: tabular-nums;
      }
      .vsw-steps-bar {
        display: flex;
        align-items: center;
        gap: 16px;
        flex-wrap: wrap;
      }
      .vsw-step-dot {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        border: none;
        background: transparent;
        padding: 2px 0;
        cursor: pointer;
        color: var(--vault-text-muted, #8e8ea6);
        font-size: 12px;
        font-weight: 600;
        font-family: inherit;
        white-space: nowrap;
      }
      .vsw-step-pip {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.2);
        transition: background 140ms ease, transform 140ms ease;
      }
      .vsw-step-dot.active { color: #ffffff; }
      .vsw-step-dot.active .vsw-step-pip {
        background: var(--vault-accent-primary, #8b5cf6);
        transform: scale(1.2);
      }
      .vsw-step-dot.done .vsw-step-pip {
        background: #4ade80;
      }

      .vsw-skip-btn {
        padding: 7px 12px;
        border-radius: 8px;
        border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.1));
        background: rgba(255, 255, 255, 0.04);
        color: var(--vault-text-secondary, #b8b8cc);
        font-size: 12px;
        font-weight: 600;
        font-family: inherit;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
        transition: background 140ms ease, color 140ms ease;
      }
      .vsw-skip-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        color: #ffffff;
      }

      .vsw-reminder-strip {
        padding: 9px 24px;
        background: rgba(139, 92, 246, 0.14);
        border-bottom: 1px solid rgba(139, 92, 246, 0.28);
        font-size: 12px;
        color: #ddd6fe;
      }

      .vsw-body {
        flex: 1;
        overflow-y: auto;
        padding: 20px 24px;
      }
      .vsw-step-title {
        margin: 0 0 6px;
        font-size: 20px;
        font-weight: 700;
        letter-spacing: -0.02em;
        text-wrap: balance;
        color: #ffffff;
      }
      .vsw-step-sub {
        margin: 0 0 16px;
        font-size: 13px;
        line-height: 1.5;
        color: var(--vault-text-secondary, #b8b8cc);
      }
      .vsw-quip {
        margin-top: 16px;
        padding: 9px 12px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
        font-size: 12px;
        line-height: 1.45;
        color: var(--vault-accent-light, #c4b5fd);
      }

      .vsw-field { margin-bottom: 16px; }
      .vsw-field:last-child { margin-bottom: 0; }
      .vsw-label {
        display: block;
        font-size: 12px;
        font-weight: 600;
        color: var(--vault-text-secondary, #c4c4d8);
        margin-bottom: 8px;
      }
      .vsw-input {
        width: 100%;
        height: 40px;
        padding: 0 13px;
        border-radius: 10px;
        border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.14));
        background: rgba(255, 255, 255, 0.05);
        color: #ffffff;
        font-size: 13.5px;
        font-family: inherit;
        outline: none;
      }
      .vsw-input:focus {
        border-color: var(--vault-accent-primary, #8b5cf6);
        box-shadow: 0 0 0 3px var(--vault-accent-soft, rgba(139, 92, 246, 0.2));
      }

      .vsw-avatar-grid {
        display: grid;
        grid-template-columns: repeat(8, minmax(0, 1fr));
        gap: 8px;
      }
      .vsw-avatar-opt {
        aspect-ratio: 1;
        border-radius: 11px;
        border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.09));
        background: rgba(255, 255, 255, 0.035);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 4px;
        transition: border-color 140ms ease, background 140ms ease, transform 120ms ease;
      }
      .vsw-avatar-opt:hover { background: rgba(255, 255, 255, 0.08); }
      .vsw-avatar-opt.active {
        border-color: var(--vault-accent-primary, #8b5cf6);
        background: var(--vault-accent-soft, rgba(139, 92, 246, 0.22));
      }

      .vsw-frame-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .vsw-chip-btn {
        padding: 7px 12px;
        border-radius: 8px;
        border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.1));
        background: rgba(255, 255, 255, 0.04);
        color: var(--vault-text-secondary, #c8c8dc);
        font-size: 12px;
        font-weight: 600;
        font-family: inherit;
        cursor: pointer;
        white-space: nowrap;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
      }
      .vsw-chip-btn:hover { background: rgba(255, 255, 255, 0.08); color: #ffffff; }
      .vsw-chip-btn.active {
        border-color: var(--vault-accent-primary, #8b5cf6);
        background: var(--vault-accent-soft, rgba(139, 92, 246, 0.22));
        color: #ffffff;
      }
      .vsw-swatch {
        width: 12px;
        height: 12px;
        border-radius: 50%;
        flex-shrink: 0;
      }

      .vsw-wall-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 9px;
      }
      .vsw-wall-btn {
        text-align: left;
        padding: 10px 11px;
        border-radius: 10px;
        border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.1));
        background: rgba(255, 255, 255, 0.035);
        color: #ffffff;
        font-family: inherit;
        cursor: pointer;
        transition: border-color 140ms ease, background 140ms ease;
      }
      .vsw-wall-btn:hover { background: rgba(255, 255, 255, 0.07); }
      .vsw-wall-btn.active {
        border-color: var(--vault-accent-primary, #8b5cf6);
        background: var(--vault-accent-soft, rgba(139, 92, 246, 0.2));
      }
      .vsw-wall-name { font-size: 12.5px; font-weight: 600; display: block; }
      .vsw-wall-sub { font-size: 11px; color: var(--vault-text-muted, #9494ad); display: block; margin-top: 2px; }

      .vsw-preset-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }
      .vsw-preset-card {
        text-align: left;
        padding: 13px 14px;
        border-radius: 12px;
        border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.1));
        background: rgba(255, 255, 255, 0.035);
        color: #ffffff;
        font-family: inherit;
        cursor: pointer;
        display: flex;
        gap: 11px;
        align-items: flex-start;
        transition: border-color 140ms ease, background 140ms ease;
      }
      .vsw-preset-card.active {
        border-color: var(--vault-accent-primary, #8b5cf6);
        background: var(--vault-accent-soft, rgba(139, 92, 246, 0.18));
      }
      .vsw-preset-ico {
        width: 34px;
        height: 34px;
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.06);
        color: var(--vault-accent-light, #c4b5fd);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .vsw-preset-title { font-size: 13.5px; font-weight: 700; margin-bottom: 3px; }
      .vsw-preset-desc { font-size: 12px; line-height: 1.42; color: var(--vault-text-secondary, #b2b2c6); }

      .vsw-toggle-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .vsw-toggle-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        padding: 11px 13px;
        border-radius: 10px;
        border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
        background: rgba(255, 255, 255, 0.03);
      }
      .vsw-toggle-title { font-size: 13px; font-weight: 600; color: #ffffff; }
      .vsw-toggle-desc { font-size: 11.5px; color: var(--vault-text-muted, #9a9ab2); margin-top: 2px; }
      .vsw-switch {
        position: relative;
        width: 42px;
        height: 24px;
        flex-shrink: 0;
      }
      .vsw-switch input { opacity: 0; width: 0; height: 0; }
      .vsw-slider {
        position: absolute;
        inset: 0;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.16);
        cursor: pointer;
        transition: background 150ms ease;
      }
      .vsw-slider::before {
        content: '';
        position: absolute;
        left: 3px;
        top: 3px;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #ffffff;
        transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1);
      }
      .vsw-switch input:checked + .vsw-slider { background: var(--vault-accent-primary, #8b5cf6); }
      .vsw-switch input:checked + .vsw-slider::before { transform: translateX(18px); }

      .vsw-error {
        padding: 0 24px 8px;
        font-size: 12px;
        color: #f87171;
      }

      .vsw-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 24px;
        border-top: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
        background: rgba(255, 255, 255, 0.02);
      }
      .vsw-live-hint {
        font-size: 12px;
        color: var(--vault-text-muted, #8e8ea6);
      }
      .vsw-btn {
        padding: 9px 18px;
        border-radius: 9px;
        border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.14));
        background: rgba(255, 255, 255, 0.05);
        color: #ffffff;
        font-size: 13px;
        font-weight: 600;
        font-family: inherit;
        cursor: pointer;
        white-space: nowrap;
        transition: background 140ms ease, filter 140ms ease;
      }
      .vsw-btn:hover { background: rgba(255, 255, 255, 0.11); }
      .vsw-btn--primary {
        background: var(--vault-accent-primary, #8b5cf6);
        border-color: var(--vault-accent-primary, #8b5cf6);
      }
      .vsw-btn--primary:hover { filter: brightness(1.08); background: var(--vault-accent-primary, #8b5cf6); }

      @media (max-width: 600px) {
        .vsw-avatar-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
        .vsw-wall-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .vsw-preset-grid { grid-template-columns: 1fr; }
        .vsw-live-hint { display: none; }
      }
    `;
    document.head.appendChild(style);
  }

  async show(user, cloudPrefs = {}, {
    skipIdentity = false,
    isReminder = false,
    onComplete,
    onSkip
  } = {}) {
    document.getElementById('vault-first-run-setup')?.remove();
    this._injectStyles();

    const s = settingsManager.getAll();
    const state = {
      displayName: String(
        cloudPrefs.displayName ||
        store.getState('session.displayName') ||
        store.getState('session.username') ||
        user?.displayName ||
        user?.email?.split('@')[0] ||
        'Vault User'
      ).trim().slice(0, 24),
      avatar: normalizeAvatarId(cloudPrefs.avatar || store.getState('session.avatar') || 'av_cipher'),
      avatarFrame: normalizeAvatarFrame(cloudPrefs.avatarFrame || store.getState('session.avatarFrame') || 'none'),
      theme: s.theme || 'dark',
      accent: s.accent || 'violet',
      customAccentHex: s.customAccentHex || '#8b5cf6',
      wallpaper: s.wallpaper || 'vault-default',
      starsEnabled: s.starsEnabled !== false,
      workspaceLayout: s.studyMode ? 'student' : 'balanced',
      dockAutoHide: s.dockAutoHide !== false,
      startupApps: Array.isArray(s.startupApps) ? [...s.startupApps] : [],
      skipBootAnimation: Boolean(s.skipBootAnimation),
      tabAppearancePreset: s.tabAppearancePreset || 'none',
      soundEnabled: s.soundEnabled !== false,
      holdEscToExitFullscreen: s.holdEscToExitFullscreen !== false
    };

    const steps = [];
    if (!skipIdentity) {
      steps.push({ id: 'identity', label: 'Identity' });
    }
    steps.push(
      { id: 'look', label: 'Look' },
      { id: 'workspace', label: 'Workspace' },
      { id: 'privacy', label: 'Privacy' }
    );

    let stepIdx = 0;

    const overlay = document.createElement('div');
    overlay.id = 'vault-first-run-setup';
    overlay.innerHTML = `
      <section class="vsw-card" role="dialog" aria-modal="true" aria-labelledby="vsw-step-title">
        <header class="vsw-topbar">
          <div>
            <div class="vsw-kicker" id="vsw-kicker"></div>
            <div class="vsw-steps-bar" id="vsw-steps-bar">
              ${steps.map((st, idx) => `
                <button type="button" class="vsw-step-dot" data-jump-step="${idx}">
                  <span class="vsw-step-pip"></span>
                  <span>${st.label}</span>
                </button>
              `).join('')}
            </div>
          </div>
          <button type="button" class="vsw-skip-btn" id="vsw-skip-btn">${isReminder ? 'Skip Forever' : 'Skip for now'}</button>
        </header>
        ${isReminder ? `<div class="vsw-reminder-strip">Quick one-time reminder — finish setting up your desktop or click Skip Forever so we never bring it up again.</div>` : ''}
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

    const kickerEl = overlay.querySelector('#vsw-kicker');
    const bodyEl = overlay.querySelector('#vsw-body');
    const errorEl = overlay.querySelector('#vsw-error');
    const backBtn = overlay.querySelector('#vsw-back-btn');
    const nextBtn = overlay.querySelector('#vsw-next-btn');
    const skipBtn = overlay.querySelector('#vsw-skip-btn');

    const renderStep = () => {
      const current = steps[stepIdx];
      kickerEl.textContent = `${VAULTOS_VERSION_LABEL} · Desktop Setup · Step ${stepIdx + 1} of ${steps.length}`;
      errorEl.textContent = '';

      overlay.querySelectorAll('[data-jump-step]').forEach((btn) => {
        const idx = Number(btn.dataset.jumpStep);
        btn.classList.toggle('active', idx === stepIdx);
        btn.classList.toggle('done', idx < stepIdx);
      });

      backBtn.style.visibility = stepIdx === 0 ? 'hidden' : 'visible';
      nextBtn.textContent = stepIdx === steps.length - 1 ? 'Start Desktop Tour' : 'Continue';

      if (current.id === 'identity') {
        bodyEl.innerHTML = `
          <h2 class="vsw-step-title" id="vsw-step-title">Make this desktop yours</h2>
          <p class="vsw-step-sub">Choose your display name, vector avatar, and frame. Your identity syncs automatically across every device.</p>

          <div class="vsw-field">
            <label class="vsw-label" for="vsw-name-input">Display Name</label>
            <input id="vsw-name-input" class="vsw-input" type="text" maxlength="24" autocomplete="off" value="${escapeHtml(state.displayName)}" placeholder="Enter display name">
          </div>

          <div class="vsw-field">
            <span class="vsw-label">Avatar</span>
            <div class="vsw-avatar-grid">
              ${AVATAR_CATALOG.map((av) => `
                <button type="button" class="vsw-avatar-opt${state.avatar === av.id ? ' active' : ''}" data-avatar="${av.id}" title="${escapeHtml(av.label)}" aria-label="${escapeHtml(av.label)}">
                  ${getAvatarSvg(av.id, { size: 40, frame: state.avatarFrame })}
                </button>
              `).join('')}
            </div>
          </div>

          <div class="vsw-field">
            <span class="vsw-label">Avatar Frame</span>
            <div class="vsw-frame-row">
              ${AVATAR_FRAMES.map((fr) => `
                <button type="button" class="vsw-chip-btn${state.avatarFrame === fr.id ? ' active' : ''}" data-frame="${fr.id}">${escapeHtml(fr.label)}</button>
              `).join('')}
            </div>
          </div>

          <div class="vsw-quip">Pick something cool. You will be staring at it every time you lock your screen.</div>
        `;
        bodyEl.querySelector('#vsw-name-input')?.addEventListener('input', (e) => {
          state.displayName = e.target.value.slice(0, 24);
          errorEl.textContent = '';
        });
        bodyEl.querySelectorAll('[data-avatar]').forEach((btn) => {
          btn.addEventListener('click', () => {
            state.avatar = btn.dataset.avatar;
            soundEngine.playClick();
            renderStep();
          });
        });
        bodyEl.querySelectorAll('[data-frame]').forEach((btn) => {
          btn.addEventListener('click', () => {
            state.avatarFrame = btn.dataset.frame;
            soundEngine.playClick();
            renderStep();
          });
        });
        return;
      }

      if (current.id === 'look') {
        const featuredWallpapers = WALLPAPERS.slice(0, 6);
        bodyEl.innerHTML = `
          <h2 class="vsw-step-title" id="vsw-step-title">Theme, accent &amp; live atmosphere</h2>
          <p class="vsw-step-sub">Everything updates live behind this card—and saves strictly to your Desktop cloud profile so your phone layout stays separate.</p>

          <div class="vsw-field">
            <span class="vsw-label">Theme</span>
            <div class="vsw-frame-row">
              ${THEMES.map((t) => `
                <button type="button" class="vsw-chip-btn${state.theme === t.id ? ' active' : ''}" data-theme="${t.id}">${escapeHtml(t.label)}</button>
              `).join('')}
            </div>
          </div>

          <div class="vsw-field">
            <span class="vsw-label">Accent Color</span>
            <div class="vsw-frame-row">
              ${ACCENTS.map((a) => `
                <button type="button" class="vsw-chip-btn${state.accent === a.id ? ' active' : ''}" data-accent="${a.id}">
                  <span class="vsw-swatch" style="background:${a.primary};"></span>
                  <span>${escapeHtml(a.label)}</span>
                </button>
              `).join('')}
              <label class="vsw-chip-btn${state.accent === 'custom' ? ' active' : ''}" style="cursor:pointer;">
                <input type="color" id="vsw-custom-accent" value="${escapeHtml(state.customAccentHex)}" style="width:16px;height:16px;border:none;background:none;padding:0;cursor:pointer;">
                <span>Custom</span>
              </label>
            </div>
          </div>

          <div class="vsw-field">
            <span class="vsw-label">Wallpaper &amp; Live Shaders</span>
            <div class="vsw-wall-grid">
              ${featuredWallpapers.map((w) => `
                <button type="button" class="vsw-wall-btn${state.wallpaper === w.id ? ' active' : ''}" data-wallpaper="${w.id}">
                  <span class="vsw-wall-name">${escapeHtml(w.label)}</span>
                  <span class="vsw-wall-sub">${escapeHtml(w.subtitle || 'Live desktop backdrop')}</span>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="vsw-toggle-row">
            <div>
              <div class="vsw-toggle-title">Ambient Starfield Overlay</div>
              <div class="vsw-toggle-desc">Subtle drifting stars across your desktop canvas.</div>
            </div>
            <label class="vsw-switch">
              <input type="checkbox" id="vsw-stars-chk" ${state.starsEnabled ? 'checked' : ''}>
              <span class="vsw-slider"></span>
            </label>
          </div>

          <div class="vsw-quip">Yes, those shaders run in real time. No, your school Chromebook fan is probably fine.</div>
        `;
        bodyEl.querySelectorAll('[data-theme]').forEach((btn) => {
          btn.addEventListener('click', () => {
            state.theme = btn.dataset.theme;
            settingsManager.set('theme', state.theme);
            soundEngine.playClick();
            renderStep();
          });
        });
        bodyEl.querySelectorAll('[data-accent]').forEach((btn) => {
          btn.addEventListener('click', () => {
            state.accent = btn.dataset.accent;
            settingsManager.set('accent', state.accent);
            soundEngine.playClick();
            renderStep();
          });
        });
        bodyEl.querySelector('#vsw-custom-accent')?.addEventListener('input', (e) => {
          const hex = sanitizeHexColor(e.target.value, '#8b5cf6');
          state.accent = 'custom';
          state.customAccentHex = hex;
          settingsManager.setMany({ accent: 'custom', customAccentHex: hex });
        });
        bodyEl.querySelectorAll('[data-wallpaper]').forEach((btn) => {
          btn.addEventListener('click', () => {
            state.wallpaper = btn.dataset.wallpaper;
            settingsManager.set('wallpaper', state.wallpaper);
            soundEngine.playClick();
            renderStep();
          });
        });
        bodyEl.querySelector('#vsw-stars-chk')?.addEventListener('change', (e) => {
          state.starsEnabled = e.target.checked;
          settingsManager.set('starsEnabled', state.starsEnabled);
          soundEngine.playToggle(state.starsEnabled);
        });
        return;
      }

      if (current.id === 'workspace') {
        bodyEl.innerHTML = `
          <h2 class="vsw-step-title" id="vsw-step-title">Workspace, dock &amp; startup</h2>
          <p class="vsw-step-sub">Choose your default desktop focus and how VaultOS behaves when you boot in.</p>

          <div class="vsw-field">
            <span class="vsw-label">Workspace Preset</span>
            <div class="vsw-preset-grid">
              <button type="button" class="vsw-preset-card${state.workspaceLayout === 'balanced' ? ' active' : ''}" data-layout="balanced">
                <span class="vsw-preset-ico">${getUiIconSvg('monitor', { size: 18 })}</span>
                <div>
                  <div class="vsw-preset-title">Balanced Desktop</div>
                  <div class="vsw-preset-desc">Full VaultOS workspace with Browser, Music, Activity Hub, UGS Hub, and Notes.</div>
                </div>
              </button>
              <button type="button" class="vsw-preset-card${state.workspaceLayout === 'student' ? ' active' : ''}" data-layout="student">
                <span class="vsw-preset-ico">${getUiIconSvg('graduation-cap', { size: 18 })}</span>
                <div>
                  <div class="vsw-preset-title">Student Study</div>
                  <div class="vsw-preset-desc">Installs the offline Education Suite and turns on one-click Study Mode right away.</div>
                </div>
              </button>
            </div>
          </div>

          <div class="vsw-field">
            <span class="vsw-label">Auto-Launch Startup Apps (Desktop Only)</span>
            <div class="vsw-frame-row">
              ${STARTUP_APP_CHOICES.map((app) => {
                const active = state.startupApps.includes(app.id);
                return `<button type="button" class="vsw-chip-btn${active ? ' active' : ''}" data-startup="${app.id}">${escapeHtml(app.label)}</button>`;
              }).join('')}
            </div>
          </div>

          <div class="vsw-toggle-list">
            <div class="vsw-toggle-row">
              <div>
                <div class="vsw-toggle-title">Auto-Hide Floating Dock</div>
                <div class="vsw-toggle-desc">Maximize screen space; hover the bottom edge whenever you need the dock.</div>
              </div>
              <label class="vsw-switch">
                <input type="checkbox" id="vsw-dock-chk" ${state.dockAutoHide ? 'checked' : ''}>
                <span class="vsw-slider"></span>
              </label>
            </div>
            <div class="vsw-toggle-row">
              <div>
                <div class="vsw-toggle-title">Skip Retro BIOS Boot Screen</div>
                <div class="vsw-toggle-desc">Jump straight into VaultOS without the 90s CRT startup sequence.</div>
              </div>
              <label class="vsw-switch">
                <input type="checkbox" id="vsw-boot-chk" ${state.skipBootAnimation ? 'checked' : ''}>
                <span class="vsw-slider"></span>
              </label>
            </div>
          </div>

          <div class="vsw-quip">Startup apps only launch on PC so your phone does not wake up with four windows fighting for oxygen.</div>
        `;
        bodyEl.querySelectorAll('[data-layout]').forEach((btn) => {
          btn.addEventListener('click', () => {
            state.workspaceLayout = btn.dataset.layout;
            soundEngine.playClick();
            renderStep();
          });
        });
        bodyEl.querySelectorAll('[data-startup]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.startup;
            if (state.startupApps.includes(id)) {
              state.startupApps = state.startupApps.filter((x) => x !== id);
            } else {
              state.startupApps = [...state.startupApps, id];
            }
            soundEngine.playClick();
            renderStep();
          });
        });
        bodyEl.querySelector('#vsw-dock-chk')?.addEventListener('change', (e) => {
          state.dockAutoHide = e.target.checked;
          settingsManager.set('dockAutoHide', state.dockAutoHide);
          soundEngine.playToggle(state.dockAutoHide);
        });
        bodyEl.querySelector('#vsw-boot-chk')?.addEventListener('change', (e) => {
          state.skipBootAnimation = e.target.checked;
          soundEngine.playToggle(state.skipBootAnimation);
        });
        return;
      }

      if (current.id === 'privacy') {
        const quickPresets = TAB_APPEARANCE_PRESETS.filter((p) => p.id !== 'custom').slice(0, 6);
        bodyEl.innerHTML = `
          <h2 class="vsw-step-title" id="vsw-step-title">Privacy, sound &amp; fullscreen controls</h2>
          <p class="vsw-step-sub">Set a discreet browser tab label, tune UI audio, and keep quick Esc taps from accidentally exiting fullscreen.</p>

          <div class="vsw-field">
            <span class="vsw-label">Tab Appearance Preset (Quick Switch configurable anytime in Settings)</span>
            <div class="vsw-frame-row">
              ${quickPresets.map((p) => `
                <button type="button" class="vsw-chip-btn${state.tabAppearancePreset === p.id ? ' active' : ''}" data-tab-preset="${p.id}">${escapeHtml(p.label)}</button>
              `).join('')}
            </div>
          </div>

          <div class="vsw-toggle-list">
            <div class="vsw-toggle-row">
              <div>
                <div class="vsw-toggle-title">Hold Esc to Exit Fullscreen</div>
                <div class="vsw-toggle-desc">Hold Esc for ~1.2s to leave fullscreen so quick Esc taps keep working inside apps and menus.</div>
              </div>
              <label class="vsw-switch">
                <input type="checkbox" id="vsw-holdesc-chk" ${state.holdEscToExitFullscreen ? 'checked' : ''}>
                <span class="vsw-slider"></span>
              </label>
            </div>
            <div class="vsw-toggle-row">
              <div>
                <div class="vsw-toggle-title">UI Sound Effects</div>
                <div class="vsw-toggle-desc">Subtle clicks, window snaps, and unlock chimes.</div>
              </div>
              <label class="vsw-switch">
                <input type="checkbox" id="vsw-sound-chk" ${state.soundEnabled ? 'checked' : ''}>
                <span class="vsw-slider"></span>
              </label>
            </div>
          </div>

          <div class="vsw-quip">Hold Esc saves you from rage-exiting fullscreen every time you close a pause menu.</div>
        `;
        bodyEl.querySelectorAll('[data-tab-preset]').forEach((btn) => {
          btn.addEventListener('click', () => {
            state.tabAppearancePreset = btn.dataset.tabPreset;
            settingsManager.set('tabAppearancePreset', state.tabAppearancePreset);
            soundEngine.playClick();
            renderStep();
          });
        });
        bodyEl.querySelector('#vsw-holdesc-chk')?.addEventListener('change', (e) => {
          state.holdEscToExitFullscreen = e.target.checked;
          settingsManager.set('holdEscToExitFullscreen', state.holdEscToExitFullscreen);
          soundEngine.playToggle(state.holdEscToExitFullscreen);
        });
        bodyEl.querySelector('#vsw-sound-chk')?.addEventListener('change', (e) => {
          state.soundEnabled = e.target.checked;
          settingsManager.set('soundEnabled', state.soundEnabled);
          soundEngine.playToggle(state.soundEnabled);
        });
      }
    };

    const commitAndHandOff = () => {
      const cleanName = state.displayName.trim();
      if (!skipIdentity && !cleanName) {
        stepIdx = 0;
        renderStep();
        errorEl.textContent = 'Please enter a display name (at least 1 character).';
        return;
      }

      settingsManager.setMany({
        theme: state.theme,
        accent: state.accent,
        customAccentHex: state.customAccentHex,
        wallpaper: state.wallpaper,
        starsEnabled: state.starsEnabled,
        studyMode: state.workspaceLayout === 'student',
        dockAutoHide: state.dockAutoHide,
        startupApps: state.startupApps,
        skipBootAnimation: state.skipBootAnimation,
        tabAppearancePreset: state.tabAppearancePreset,
        soundEnabled: state.soundEnabled,
        holdEscToExitFullscreen: state.holdEscToExitFullscreen
      });

      if (state.workspaceLayout === 'student') {
        for (const studyId of STUDENT_STUDY_APPS) {
          appPackageManager.installApp(studyId, { addToDesktop: true });
        }
      }

      if (!skipIdentity) {
        store.setState('session.displayName', cleanName);
        store.setState('session.avatar', state.avatar);
        store.setState('session.avatarFrame', state.avatarFrame);
      }

      overlay.remove();
      if (typeof onComplete === 'function') {
        onComplete({
          displayName: cleanName || state.displayName,
          avatar: state.avatar,
          avatarFrame: state.avatarFrame,
          theme: state.theme,
          accent: state.accent,
          workspaceLayout: state.workspaceLayout,
          identityUpdated: !skipIdentity
        });
      }
    };

    overlay.querySelectorAll('[data-jump-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stepIdx = Number(btn.dataset.jumpStep);
        soundEngine.playClick();
        renderStep();
      });
    });

    backBtn.addEventListener('click', () => {
      if (stepIdx > 0) {
        stepIdx -= 1;
        soundEngine.playClick();
        renderStep();
      }
    });

    nextBtn.addEventListener('click', () => {
      if (steps[stepIdx]?.id === 'identity' && !state.displayName.trim()) {
        errorEl.textContent = 'Please enter a display name (at least 1 character).';
        return;
      }
      soundEngine.playClick();
      if (stepIdx < steps.length - 1) {
        stepIdx += 1;
        renderStep();
      } else {
        commitAndHandOff();
      }
    });

    skipBtn.addEventListener('click', () => {
      soundEngine.playClick();
      overlay.remove();
      if (typeof onSkip === 'function') onSkip();
    });

    renderStep();
  }
}

const setupWizard = new SetupWizard();
export default setupWizard;
