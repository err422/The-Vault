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

const VSW_CLS = {
  overlay: "fixed inset-0 z-[999990] flex items-center justify-center p-[20px] bg-[rgba(6,6,12,0.44)] backdrop-blur-[4px] font-[var(--vault-font-sans,-apple-system,BlinkMacSystemFont,'Segoe_UI',sans-serif)] text-[var(--vault-text-primary,#f4f4f7)] box-border [&_*,&]:box-border",
  card: 'vsw-card w-[min(680px,100%)] max-h-[min(88vh,720px)] flex flex-col rounded-[18px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.14))] bg-[var(--vault-popover-bg,rgba(14,14,22,0.94))] [backdrop-filter:blur(var(--vault-glass-blur-heavy,24px))_saturate(1.4)] shadow-[0_32px_90px_rgba(0,0,0,0.68),inset_0_0_0_1px_var(--vault-border-subtle,rgba(255,255,255,0.05))] overflow-hidden animate-[vault-vof-in_180ms_cubic-bezier(0.16,1,0.3,1)]',
  topbar: 'vsw-topbar flex items-start justify-between gap-[14px] pt-[18px] px-[24px] pb-[14px] border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]',
  kicker: 'vsw-kicker text-[12px] font-semibold text-[var(--vault-accent-light,#c4b5fd)] mb-[10px] tabular-nums',
  stepsBar: 'vsw-steps-bar flex items-center gap-[16px] flex-wrap',
  stepDot: 'vsw-step-dot group/step inline-flex items-center gap-[6px] border-0 bg-transparent py-[2px] px-0 cursor-pointer text-[var(--vault-text-muted,#8e8ea6)] text-[12px] font-semibold [font-family:inherit] whitespace-nowrap [&.active]:text-white',
  stepPip: 'vsw-step-pip w-[8px] h-[8px] rounded-full bg-white/20 transition-[background,transform] duration-140 ease-in-out group-[.active]/step:bg-[var(--vault-accent-primary,#8b5cf6)] group-[.active]/step:scale-120 group-[.done]/step:bg-[#4ade80]',
  skipBtn: 'vsw-skip-btn py-[7px] px-[12px] rounded-[8px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.1))] bg-white/[0.04] text-[var(--vault-text-secondary,#b8b8cc)] text-[12px] font-semibold [font-family:inherit] cursor-pointer whitespace-nowrap shrink-0 transition-[background,color] duration-140 ease-in-out hover:bg-white/10 hover:text-white',
  reminderStrip: 'vsw-reminder-strip py-[9px] px-[24px] bg-[rgba(139,92,246,0.14)] border-b border-solid border-[rgba(139,92,246,0.28)] text-[12px] text-[#ddd6fe]',
  body: 'vsw-body flex-1 overflow-y-auto py-[20px] px-[24px]',
  stepTitle: 'vsw-step-title m-0 mb-[6px] text-[20px] font-bold tracking-[-0.02em] text-balance text-white',
  stepSub: 'vsw-step-sub m-0 mb-[16px] text-[13px] leading-[1.5] text-[var(--vault-text-secondary,#b8b8cc)]',
  quip: 'vsw-quip mt-[16px] py-[9px] px-[12px] rounded-[10px] bg-white/[0.04] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] text-[12px] leading-[1.45] text-[var(--vault-accent-light,#c4b5fd)]',
  field: 'vsw-field mb-[16px] last:mb-0',
  label: 'vsw-label block text-[12px] font-semibold text-[var(--vault-text-secondary,#c4c4d8)] mb-[8px]',
  input: 'vsw-input w-full h-[40px] px-[13px] rounded-[10px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.14))] bg-white/5 text-white text-[13.5px] [font-family:inherit] outline-none focus:border-[var(--vault-accent-primary,#8b5cf6)] focus:shadow-[0_0_0_3px_var(--vault-accent-soft,rgba(139,92,246,0.2))]',
  avatarGrid: 'vsw-avatar-grid grid grid-cols-8 gap-[8px] max-[600px]:grid-cols-4',
  avatarOpt: 'vsw-avatar-opt aspect-square rounded-[11px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] bg-white/[0.035] flex items-center justify-center cursor-pointer p-[4px] transition-[border-color,background,transform] duration-140 ease-in-out hover:bg-white/[0.08] [&.active]:border-[var(--vault-accent-primary,#8b5cf6)] [&.active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.22))]',
  frameRow: 'vsw-frame-row flex flex-wrap gap-[8px]',
  chipBtn: 'vsw-chip-btn py-[7px] px-[12px] rounded-[8px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.1))] bg-white/[0.04] text-[var(--vault-text-secondary,#c8c8dc)] text-[12px] font-semibold [font-family:inherit] cursor-pointer whitespace-nowrap inline-flex items-center gap-[6px] transition-[border-color,background,color] duration-140 ease-in-out hover:bg-white/[0.08] hover:text-white [&.active]:border-[var(--vault-accent-primary,#8b5cf6)] [&.active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.22))] [&.active]:text-white',
  swatch: 'vsw-swatch w-[12px] h-[12px] rounded-full shrink-0',
  wallGrid: 'vsw-wall-grid grid grid-cols-3 gap-[9px] max-[600px]:grid-cols-2',
  wallBtn: 'vsw-wall-btn text-left py-[10px] px-[11px] rounded-[10px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.1))] bg-white/[0.035] text-white [font-family:inherit] cursor-pointer transition-[border-color,background] duration-140 ease-in-out hover:bg-white/[0.07] [&.active]:border-[var(--vault-accent-primary,#8b5cf6)] [&.active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.2))]',
  wallName: 'vsw-wall-name text-[12.5px] font-semibold block',
  wallSub: 'vsw-wall-sub text-[11px] text-[var(--vault-text-muted,#9494ad)] block mt-[2px]',
  presetGrid: 'vsw-preset-grid grid grid-cols-2 gap-[10px] max-[600px]:grid-cols-1',
  presetCard: 'vsw-preset-card text-left py-[13px] px-[14px] rounded-[12px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.1))] bg-white/[0.035] text-white [font-family:inherit] cursor-pointer flex gap-[11px] items-start transition-[border-color,background] duration-140 ease-in-out [&.active]:border-[var(--vault-accent-primary,#8b5cf6)] [&.active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.18))]',
  presetIco: 'vsw-preset-ico w-[34px] h-[34px] rounded-[9px] bg-white/[0.06] text-[var(--vault-accent-light,#c4b5fd)] inline-flex items-center justify-center shrink-0',
  presetTitle: 'vsw-preset-title text-[13.5px] font-bold mb-[3px]',
  presetDesc: 'vsw-preset-desc text-[12px] leading-[1.42] text-[var(--vault-text-secondary,#b2b2c6)]',
  toggleList: 'vsw-toggle-list flex flex-col gap-[8px]',
  toggleRow: 'vsw-toggle-row flex items-center justify-between gap-[14px] py-[11px] px-[13px] rounded-[10px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] bg-white/[0.03]',
  toggleTitle: 'vsw-toggle-title text-[13px] font-semibold text-white',
  toggleDesc: 'vsw-toggle-desc text-[11.5px] text-[var(--vault-text-muted,#9a9ab2)] mt-[2px]',
  switchWrap: 'vsw-switch relative w-[42px] h-[24px] shrink-0 block',
  switchInput: 'peer opacity-0 w-0 h-0',
  slider: "vsw-slider absolute inset-0 rounded-full bg-white/[0.16] cursor-pointer transition-[background] duration-150 ease-in-out before:content-[''] before:absolute before:left-[3px] before:top-[3px] before:w-[18px] before:h-[18px] before:rounded-full before:bg-white before:transition-transform before:duration-150 before:ease-[cubic-bezier(0.16,1,0.3,1)] peer-checked:bg-[var(--vault-accent-primary,#8b5cf6)] peer-checked:before:translate-x-[18px]",
  error: 'vsw-error px-[24px] pb-[8px] text-[12px] text-[#f87171]',
  footer: 'vsw-footer flex items-center justify-between gap-[12px] py-[14px] px-[24px] border-t border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] bg-white/[0.02]',
  liveHint: 'vsw-live-hint text-[12px] text-[var(--vault-text-muted,#8e8ea6)] max-[600px]:hidden',
  btn: 'vsw-btn py-[9px] px-[18px] rounded-[9px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.14))] bg-white/5 text-white text-[13px] font-semibold [font-family:inherit] cursor-pointer whitespace-nowrap transition-[background,filter] duration-140 ease-in-out hover:bg-white/[0.11]',
  btnPrimary: 'vsw-btn vsw-btn--primary py-[9px] px-[18px] rounded-[9px] border border-solid border-[var(--vault-accent-primary,#8b5cf6)] bg-[var(--vault-accent-primary,#8b5cf6)] text-white text-[13px] font-semibold [font-family:inherit] cursor-pointer whitespace-nowrap transition-[background,filter] duration-140 ease-in-out hover:brightness-108 hover:bg-[var(--vault-accent-primary,#8b5cf6)]'
};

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
    /* Styles imported statically via CSS module */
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
    overlay.className = VSW_CLS.overlay;
    overlay.innerHTML = `
      <section class="${VSW_CLS.card}" role="dialog" aria-modal="true" aria-labelledby="vsw-step-title">
        <header class="${VSW_CLS.topbar}">
          <div>
            <div class="${VSW_CLS.kicker}" id="vsw-kicker"></div>
            <div class="${VSW_CLS.stepsBar}" id="vsw-steps-bar">
              ${steps.map((st, idx) => `
                <button type="button" class="${VSW_CLS.stepDot}" data-jump-step="${idx}">
                  <span class="${VSW_CLS.stepPip}"></span>
                  <span>${st.label}</span>
                </button>
              `).join('')}
            </div>
          </div>
          <button type="button" class="${VSW_CLS.skipBtn}" id="vsw-skip-btn">${isReminder ? 'Skip Forever' : 'Skip for now'}</button>
        </header>
        ${isReminder ? `<div class="${VSW_CLS.reminderStrip}">Quick one-time reminder — finish setting up your desktop or click Skip Forever so we never bring it up again.</div>` : ''}
        <div class="${VSW_CLS.body}" id="vsw-body"></div>
        <div class="${VSW_CLS.error}" id="vsw-error" role="alert"></div>
        <footer class="${VSW_CLS.footer}">
          <button type="button" class="${VSW_CLS.btn}" id="vsw-back-btn">Back</button>
          <div class="${VSW_CLS.liveHint}">Live desktop preview active behind card</div>
          <button type="button" class="${VSW_CLS.btnPrimary}" id="vsw-next-btn">Continue</button>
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
          <h2 class="${VSW_CLS.stepTitle}" id="vsw-step-title">Make this desktop yours</h2>
          <p class="${VSW_CLS.stepSub}">Choose your display name, vector avatar, and frame. Your identity syncs automatically across every device.</p>

          <div class="${VSW_CLS.field}">
            <label class="${VSW_CLS.label}" for="vsw-name-input">Display Name</label>
            <input id="vsw-name-input" class="${VSW_CLS.input}" type="text" maxlength="24" autocomplete="off" value="${escapeHtml(state.displayName)}" placeholder="Enter display name">
          </div>

          <div class="${VSW_CLS.field}">
            <span class="${VSW_CLS.label}">Avatar</span>
            <div class="${VSW_CLS.avatarGrid}">
              ${AVATAR_CATALOG.map((av) => `
                <button type="button" class="${VSW_CLS.avatarOpt}${state.avatar === av.id ? ' active' : ''}" data-avatar="${av.id}" title="${escapeHtml(av.label)}" aria-label="${escapeHtml(av.label)}">
                  ${getAvatarSvg(av.id, { size: 40, frame: state.avatarFrame })}
                </button>
              `).join('')}
            </div>
          </div>

          <div class="${VSW_CLS.field}">
            <span class="${VSW_CLS.label}">Avatar Frame</span>
            <div class="${VSW_CLS.frameRow}">
              ${AVATAR_FRAMES.map((fr) => `
                <button type="button" class="${VSW_CLS.chipBtn}${state.avatarFrame === fr.id ? ' active' : ''}" data-frame="${fr.id}">${escapeHtml(fr.label)}</button>
              `).join('')}
            </div>
          </div>

          <div class="${VSW_CLS.quip}">Pick something cool. You will be staring at it every time you lock your screen.</div>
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
          <h2 class="${VSW_CLS.stepTitle}" id="vsw-step-title">Theme, accent &amp; live atmosphere</h2>
          <p class="${VSW_CLS.stepSub}">Everything updates live behind this card—and saves strictly to your Desktop cloud profile so your phone layout stays separate.</p>

          <div class="${VSW_CLS.field}">
            <span class="${VSW_CLS.label}">Theme</span>
            <div class="${VSW_CLS.frameRow}">
              ${THEMES.map((t) => `
                <button type="button" class="${VSW_CLS.chipBtn}${state.theme === t.id ? ' active' : ''}" data-theme="${t.id}">${escapeHtml(t.label)}</button>
              `).join('')}
            </div>
          </div>

          <div class="${VSW_CLS.field}">
            <span class="${VSW_CLS.label}">Accent Color</span>
            <div class="${VSW_CLS.frameRow}">
              ${ACCENTS.map((a) => `
                <button type="button" class="${VSW_CLS.chipBtn}${state.accent === a.id ? ' active' : ''}" data-accent="${a.id}">
                  <span class="${VSW_CLS.swatch}" style="background:${a.primary};"></span>
                  <span>${escapeHtml(a.label)}</span>
                </button>
              `).join('')}
              <label class="${VSW_CLS.chipBtn}${state.accent === 'custom' ? ' active' : ''}" style="cursor:pointer;">
                <input type="color" id="vsw-custom-accent" value="${escapeHtml(state.customAccentHex)}" style="width:16px;height:16px;border:none;background:none;padding:0;cursor:pointer;">
                <span>Custom</span>
              </label>
            </div>
          </div>

          <div class="${VSW_CLS.field}">
            <span class="${VSW_CLS.label}">Wallpaper &amp; Live Shaders</span>
            <div class="${VSW_CLS.wallGrid}">
              ${featuredWallpapers.map((w) => `
                <button type="button" class="${VSW_CLS.wallBtn}${state.wallpaper === w.id ? ' active' : ''}" data-wallpaper="${w.id}">
                  <span class="${VSW_CLS.wallName}">${escapeHtml(w.label)}</span>
                  <span class="${VSW_CLS.wallSub}">${escapeHtml(w.subtitle || 'Live desktop backdrop')}</span>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="${VSW_CLS.toggleRow}">
            <div>
              <div class="${VSW_CLS.toggleTitle}">Ambient Starfield Overlay</div>
              <div class="${VSW_CLS.toggleDesc}">Subtle drifting stars across your desktop canvas.</div>
            </div>
            <label class="${VSW_CLS.switchWrap}">
              <input class="${VSW_CLS.switchInput}" type="checkbox" id="vsw-stars-chk" ${state.starsEnabled ? 'checked' : ''}>
              <span class="${VSW_CLS.slider}"></span>
            </label>
          </div>

          <div class="${VSW_CLS.quip}">Yes, those shaders run in real time. No, your school Chromebook fan is probably fine.</div>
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
          <h2 class="${VSW_CLS.stepTitle}" id="vsw-step-title">Workspace, dock &amp; startup</h2>
          <p class="${VSW_CLS.stepSub}">Choose your default desktop focus and how VaultOS behaves when you boot in.</p>

          <div class="${VSW_CLS.field}">
            <span class="${VSW_CLS.label}">Workspace Preset</span>
            <div class="${VSW_CLS.presetGrid}">
              <button type="button" class="${VSW_CLS.presetCard}${state.workspaceLayout === 'balanced' ? ' active' : ''}" data-layout="balanced">
                <span class="${VSW_CLS.presetIco}">${getUiIconSvg('monitor', { size: 18 })}</span>
                <div>
                  <div class="${VSW_CLS.presetTitle}">Balanced Desktop</div>
                  <div class="${VSW_CLS.presetDesc}">Full VaultOS workspace with Browser, Music, Activity Hub, Obsidian Casino, and Notes.</div>
                </div>
              </button>
              <button type="button" class="${VSW_CLS.presetCard}${state.workspaceLayout === 'student' ? ' active' : ''}" data-layout="student">
                <span class="${VSW_CLS.presetIco}">${getUiIconSvg('graduation-cap', { size: 18 })}</span>
                <div>
                  <div class="${VSW_CLS.presetTitle}">Student Study</div>
                  <div class="${VSW_CLS.presetDesc}">Installs the offline Education Suite and turns on one-click Study Mode right away.</div>
                </div>
              </button>
            </div>
          </div>

          <div class="${VSW_CLS.field}">
            <span class="${VSW_CLS.label}">Auto-Launch Startup Apps (Desktop Only)</span>
            <div class="${VSW_CLS.frameRow}">
              ${STARTUP_APP_CHOICES.map((app) => {
                const active = state.startupApps.includes(app.id);
                return `<button type="button" class="${VSW_CLS.chipBtn}${active ? ' active' : ''}" data-startup="${app.id}">${escapeHtml(app.label)}</button>`;
              }).join('')}
            </div>
          </div>

          <div class="${VSW_CLS.toggleList}">
            <div class="${VSW_CLS.toggleRow}">
              <div>
                <div class="${VSW_CLS.toggleTitle}">Auto-Hide Floating Dock</div>
                <div class="${VSW_CLS.toggleDesc}">Maximize screen space; hover the bottom edge whenever you need the dock.</div>
              </div>
              <label class="${VSW_CLS.switchWrap}">
                <input class="${VSW_CLS.switchInput}" type="checkbox" id="vsw-dock-chk" ${state.dockAutoHide ? 'checked' : ''}>
                <span class="${VSW_CLS.slider}"></span>
              </label>
            </div>
            <div class="${VSW_CLS.toggleRow}">
              <div>
                <div class="${VSW_CLS.toggleTitle}">Skip Retro BIOS Boot Screen</div>
                <div class="${VSW_CLS.toggleDesc}">Jump straight into VaultOS without the 90s CRT startup sequence.</div>
              </div>
              <label class="${VSW_CLS.switchWrap}">
                <input class="${VSW_CLS.switchInput}" type="checkbox" id="vsw-boot-chk" ${state.skipBootAnimation ? 'checked' : ''}>
                <span class="${VSW_CLS.slider}"></span>
              </label>
            </div>
          </div>

          <div class="${VSW_CLS.quip}">Startup apps only launch on PC so your phone does not wake up with four windows fighting for oxygen.</div>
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
          <h2 class="${VSW_CLS.stepTitle}" id="vsw-step-title">Privacy, sound &amp; fullscreen controls</h2>
          <p class="${VSW_CLS.stepSub}">Set a discreet browser tab label, tune UI audio, and keep quick Esc taps from accidentally exiting fullscreen.</p>

          <div class="${VSW_CLS.field}">
            <span class="${VSW_CLS.label}">Tab Appearance Preset (Quick Switch configurable anytime in Settings)</span>
            <div class="${VSW_CLS.frameRow}">
              ${quickPresets.map((p) => `
                <button type="button" class="${VSW_CLS.chipBtn}${state.tabAppearancePreset === p.id ? ' active' : ''}" data-tab-preset="${p.id}">${escapeHtml(p.label)}</button>
              `).join('')}
            </div>
          </div>

          <div class="${VSW_CLS.toggleList}">
            <div class="${VSW_CLS.toggleRow}">
              <div>
                <div class="${VSW_CLS.toggleTitle}">Hold Esc to Exit Fullscreen</div>
                <div class="${VSW_CLS.toggleDesc}">Hold Esc for ~1.2s to leave fullscreen so quick Esc taps keep working inside apps and menus.</div>
              </div>
              <label class="${VSW_CLS.switchWrap}">
                <input class="${VSW_CLS.switchInput}" type="checkbox" id="vsw-holdesc-chk" ${state.holdEscToExitFullscreen ? 'checked' : ''}>
                <span class="${VSW_CLS.slider}"></span>
              </label>
            </div>
            <div class="${VSW_CLS.toggleRow}">
              <div>
                <div class="${VSW_CLS.toggleTitle}">UI Sound Effects</div>
                <div class="${VSW_CLS.toggleDesc}">Subtle clicks, window snaps, and unlock chimes.</div>
              </div>
              <label class="${VSW_CLS.switchWrap}">
                <input class="${VSW_CLS.switchInput}" type="checkbox" id="vsw-sound-chk" ${state.soundEnabled ? 'checked' : ''}>
                <span class="${VSW_CLS.slider}"></span>
              </label>
            </div>
          </div>

          <div class="${VSW_CLS.quip}">Hold Esc saves you from rage-exiting fullscreen every time you close a pause menu.</div>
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
