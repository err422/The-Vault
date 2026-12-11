/**
 * ============================================================================
 *  MobileOnboarding.js — iOS-Style Swipeable Setup Cards for Phone & iPadOS
 * ============================================================================
 *  Purpose-built for VaultOS TouchShell (`phone` and `tablet` modes):
 *    - Horizontal touch-swipeable cards with sticky thumb-zone bottom bar
 *    - Safe-area aware (`env(safe-area-inset-top/bottom)`), >= 44px hitboxes
 *    - Auto-skips Identity card when already configured on Desktop
 *    - Live Theme & Accent preview over TouchShell
 *    - Balanced vs Student Study home preset
 *    - Mobile-only Battery / Performance Mode toggle (isolated to mobile profile)
 *    - Interactive Touch Gesture Quick Practice pad (swipe up / pull down)
 *    - Sarcastic VaultOS quips on every single card
 * ============================================================================
 * @module os/ui/MobileOnboarding
 */

import settingsManager, { THEMES, ACCENTS } from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import store from '../core/Store.js';
import appPackageManager from '../core/AppPackageManager.js';
import {
  AVATAR_CATALOG,
  normalizeAvatarId,
  getAvatarSvg,
  getUiIconSvg
} from './IconRegistry.js';

const STYLE_ID = 'vault-mobile-onboarding-styles';
const STUDENT_STUDY_APPS = ['vault-cards', 'grade-lab', 'science-lab', 'essay-forge', 'bit-lab'];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    #vault-mobile-onboarding {
      position: fixed;
      inset: 0;
      z-index: 999990;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      padding: max(16px, env(safe-area-inset-top, 16px)) 12px max(12px, env(safe-area-inset-bottom, 12px));
      background: rgba(6, 6, 12, 0.56);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      font-family: var(--vault-font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
      color: var(--vault-text-primary, #f4f4f7);
      animation: vmo-fade 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    #vault-mobile-onboarding * { box-sizing: border-box; }
    @keyframes vmo-fade {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    .vmo-sheet {
      width: min(480px, 100%);
      max-height: min(86vh, 680px);
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      border-radius: 24px;
      background: var(--vault-popover-bg, rgba(14, 14, 22, 0.96));
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.13));
      box-shadow: 0 28px 80px rgba(0, 0, 0, 0.72);
      overflow: hidden;
      animation: vmo-rise 200ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes vmo-rise {
      from { opacity: 0; transform: translateY(18px) scale(0.98); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    .vmo-handle {
      width: 38px;
      height: 4px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.2);
      margin: 10px auto 2px;
      flex-shrink: 0;
    }

    .vmo-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 8px 18px 12px;
      border-bottom: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
    }
    .vmo-meta {
      font-size: 12px;
      font-weight: 600;
      color: var(--vault-accent-light, #c4b5fd);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .vmo-skip-btn {
      min-height: 44px;
      padding: 0 12px;
      margin: -8px -6px -8px 0;
      border: none;
      background: transparent;
      color: var(--vault-text-muted, #a1a1b5);
      font-size: 13px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      white-space: nowrap;
      border-radius: 10px;
    }
    .vmo-skip-btn:active {
      background: rgba(255, 255, 255, 0.08);
      color: #ffffff;
    }

    .vmo-reminder-strip {
      padding: 9px 18px;
      background: rgba(139, 92, 246, 0.14);
      border-bottom: 1px solid rgba(139, 92, 246, 0.28);
      font-size: 12px;
      line-height: 1.4;
      color: #ddd6fe;
    }

    .vmo-body {
      flex: 1;
      overflow-y: auto;
      padding: 18px 18px 14px;
      -webkit-overflow-scrolling: touch;
    }
    .vmo-title {
      margin: 0 0 6px;
      font-size: 21px;
      font-weight: 700;
      letter-spacing: -0.025em;
      text-wrap: balance;
      color: var(--vault-text-primary, #ffffff);
    }
    .vmo-subtitle {
      margin: 0 0 14px;
      font-size: 13.5px;
      line-height: 1.5;
      color: var(--vault-text-secondary, #b8b8cc);
    }
    .vmo-quip {
      margin: 14px 0 0;
      padding: 10px 12px;
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
      font-size: 12px;
      line-height: 1.45;
      color: var(--vault-accent-light, #c4b5fd);
    }

    .vmo-label {
      display: block;
      font-size: 12px;
      font-weight: 600;
      color: var(--vault-text-secondary, #b8b8cc);
      margin: 0 0 8px;
    }
    .vmo-input {
      width: 100%;
      height: 46px;
      padding: 0 14px;
      border-radius: 12px;
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.14));
      background: rgba(255, 255, 255, 0.05);
      color: var(--vault-text-primary, #ffffff);
      font-size: 15px;
      font-family: inherit;
      outline: none;
    }
    .vmo-input:focus {
      border-color: var(--vault-accent-primary, #8b5cf6);
      box-shadow: 0 0 0 3px var(--vault-accent-soft, rgba(139, 92, 246, 0.22));
    }

    .vmo-avatar-strip {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
      margin-top: 12px;
    }
    .vmo-avatar-btn {
      min-height: 58px;
      border-radius: 14px;
      border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.09));
      background: rgba(255, 255, 255, 0.035);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 6px;
      transition: border-color 140ms ease, background 140ms ease, transform 120ms ease;
    }
    .vmo-avatar-btn.active {
      border-color: var(--vault-accent-primary, #8b5cf6);
      background: var(--vault-accent-soft, rgba(139, 92, 246, 0.2));
    }
    .vmo-avatar-btn:active { transform: scale(0.96); }

    .vmo-seg-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      margin-bottom: 16px;
    }
    .vmo-seg-btn {
      min-height: 46px;
      border-radius: 12px;
      border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.1));
      background: rgba(255, 255, 255, 0.04);
      color: var(--vault-text-secondary, #c8c8dc);
      font-size: 13px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      padding: 0 8px;
    }
    .vmo-seg-btn.active {
      border-color: var(--vault-accent-primary, #8b5cf6);
      background: var(--vault-accent-soft, rgba(139, 92, 246, 0.22));
      color: #ffffff;
    }

    .vmo-accent-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
    }
    .vmo-accent-btn {
      min-height: 46px;
      border-radius: 12px;
      border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.1));
      background: rgba(255, 255, 255, 0.04);
      color: var(--vault-text-primary, #f4f4f7);
      font-size: 12px;
      font-weight: 600;
      font-family: inherit;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      cursor: pointer;
      padding: 0 8px;
    }
    .vmo-accent-btn.active {
      border-color: var(--vault-accent-primary, #8b5cf6);
      background: var(--vault-accent-soft, rgba(139, 92, 246, 0.22));
    }
    .vmo-swatch {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .vmo-choice-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .vmo-choice-card {
      width: 100%;
      text-align: left;
      padding: 14px 15px;
      min-height: 68px;
      border-radius: 14px;
      border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.1));
      background: rgba(255, 255, 255, 0.035);
      color: var(--vault-text-primary, #f4f4f7);
      font-family: inherit;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 13px;
      transition: border-color 140ms ease, background 140ms ease;
    }
    .vmo-choice-card.active {
      border-color: var(--vault-accent-primary, #8b5cf6);
      background: var(--vault-accent-soft, rgba(139, 92, 246, 0.18));
    }
    .vmo-choice-ico {
      width: 40px;
      height: 40px;
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.06);
      color: var(--vault-accent-light, #c4b5fd);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .vmo-choice-title {
      font-size: 14.5px;
      font-weight: 700;
      color: #ffffff;
      margin-bottom: 2px;
    }
    .vmo-choice-desc {
      font-size: 12.5px;
      line-height: 1.4;
      color: var(--vault-text-secondary, #b2b2c6);
    }

    /* Interactive Gesture Practice Pad */
    .vmo-practice-pad {
      position: relative;
      height: 158px;
      border-radius: 16px;
      border: 1px dashed rgba(139, 92, 246, 0.45);
      background: radial-gradient(circle at 50% 50%, rgba(139, 92, 246, 0.14), rgba(10, 10, 18, 0.72));
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      text-align: center;
      padding: 16px;
      touch-action: none;
      user-select: none;
      cursor: grab;
    }
    .vmo-practice-pad:active { cursor: grabbing; }
    .vmo-practice-status {
      font-size: 14px;
      font-weight: 700;
      color: #ffffff;
    }
    .vmo-practice-sub {
      font-size: 12px;
      color: var(--vault-text-secondary, #b8b8cc);
    }
    .vmo-practice-checks {
      display: flex;
      gap: 16px;
      margin-top: 4px;
      font-size: 12px;
      color: var(--vault-text-muted, #8e8ea6);
    }
    .vmo-practice-checks span.done {
      color: #4ade80;
      font-weight: 600;
    }

    .vmo-error {
      padding: 0 18px 8px;
      font-size: 12px;
      color: #f87171;
      min-height: 0;
    }

    .vmo-footer {
      padding: 12px 18px 16px;
      border-top: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
      background: rgba(255, 255, 255, 0.02);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .vmo-dots {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }
    .vmo-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      border: none;
      padding: 0;
      background: rgba(255, 255, 255, 0.22);
      cursor: pointer;
      transition: width 150ms ease, background 150ms ease;
    }
    .vmo-dot.active {
      width: 22px;
      background: var(--vault-accent-primary, #8b5cf6);
    }
    .vmo-cta-row {
      display: flex;
      gap: 10px;
    }
    .vmo-btn {
      min-height: 46px;
      padding: 0 18px;
      border-radius: 12px;
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.14));
      background: rgba(255, 255, 255, 0.06);
      color: #ffffff;
      font-size: 14px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .vmo-btn--primary {
      flex: 1;
      background: var(--vault-accent-primary, #8b5cf6);
      border-color: var(--vault-accent-primary, #8b5cf6);
    }
    .vmo-btn:active { transform: scale(0.98); }
  `;
  document.head.appendChild(s);
}

/**
 * Show the swipeable iOS/iPadOS setup cards.
 */
export function showMobileSetupCards({
  user,
  cloudPrefs = {},
  isTablet = false,
  skipIdentity = false,
  isReminder = false,
  onComplete,
  onSkip
} = {}) {
  document.getElementById('vault-mobile-onboarding')?.remove();
  injectStyles();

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
    theme: s.theme || 'dark',
    accent: s.accent || 'violet',
    homePreset: s.studyMode ? 'student' : 'balanced',
    batteryFriendly: Boolean(s.potatoMode),
    practicedUp: false,
    practicedDown: false
  };

  const cards = [];
  if (!skipIdentity) {
    cards.push({ id: 'identity', label: 'Identity' });
  }
  cards.push(
    { id: 'look', label: 'Look' },
    { id: 'focus', label: 'Home' },
    { id: 'performance', label: 'Battery' },
    { id: 'practice', label: 'Gestures' }
  );

  let stepIdx = 0;

  const overlay = document.createElement('div');
  overlay.id = 'vault-mobile-onboarding';
  overlay.innerHTML = `
    <section class="vmo-sheet" role="dialog" aria-modal="true" aria-labelledby="vmo-title">
      <div class="vmo-handle" aria-hidden="true"></div>
      <header class="vmo-header">
        <span class="vmo-meta" id="vmo-meta"></span>
        <button type="button" class="vmo-skip-btn" id="vmo-skip">${isReminder ? 'Skip Forever' : 'Skip for now'}</button>
      </header>
      ${isReminder ? `<div class="vmo-reminder-strip">Quick one-time reminder — finish setting up ${isTablet ? 'iPadOS' : 'Mobile'} or tap Skip Forever to hide it permanently.</div>` : ''}
      <div class="vmo-body" id="vmo-body"></div>
      <div class="vmo-error" id="vmo-error" role="alert"></div>
      <footer class="vmo-footer">
        <div class="vmo-dots" id="vmo-dots"></div>
        <div class="vmo-cta-row">
          <button type="button" class="vmo-btn" id="vmo-back">Back</button>
          <button type="button" class="vmo-btn vmo-btn--primary" id="vmo-next">Continue</button>
        </div>
      </footer>
    </section>
  `;
  document.body.appendChild(overlay);

  const sheetEl = overlay.querySelector('.vmo-sheet');
  const metaEl = overlay.querySelector('#vmo-meta');
  const bodyEl = overlay.querySelector('#vmo-body');
  const errorEl = overlay.querySelector('#vmo-error');
  const dotsEl = overlay.querySelector('#vmo-dots');
  const backBtn = overlay.querySelector('#vmo-back');
  const nextBtn = overlay.querySelector('#vmo-next');
  const skipBtn = overlay.querySelector('#vmo-skip');

  const renderCard = () => {
    const current = cards[stepIdx];
    const deviceLabel = isTablet ? 'iPadOS Setup' : 'Mobile Setup';
    metaEl.textContent = `${deviceLabel} · ${stepIdx + 1} of ${cards.length}`;
    errorEl.textContent = '';

    dotsEl.innerHTML = cards.map((c, idx) =>
      `<button type="button" class="vmo-dot${idx === stepIdx ? ' active' : ''}" data-dot="${idx}" aria-label="Go to ${c.label}"></button>`
    ).join('');
    dotsEl.querySelectorAll('[data-dot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stepIdx = Number(btn.dataset.dot);
        soundEngine.playClick();
        renderCard();
      });
    });

    backBtn.style.display = stepIdx === 0 ? 'none' : 'inline-flex';
    nextBtn.textContent = stepIdx === cards.length - 1 ? 'Start Touch Tour' : 'Continue';

    if (current.id === 'identity') {
      const quickAvatars = AVATAR_CATALOG.slice(0, 8);
      bodyEl.innerHTML = `
        <h2 class="vmo-title" id="vmo-title">Who owns this pocket OS?</h2>
        <p class="vmo-subtitle">Pick your display name and avatar. They sync across every device you log into.</p>
        <label class="vmo-label" for="vmo-name-input">Display Name</label>
        <input id="vmo-name-input" class="vmo-input" type="text" maxlength="24" autocomplete="off" value="${escapeHtml(state.displayName)}" placeholder="Enter display name">
        <div class="vmo-avatar-strip">
          ${quickAvatars.map((av) => `
            <button type="button" class="vmo-avatar-btn${state.avatar === av.id ? ' active' : ''}" data-avatar="${av.id}" aria-label="${escapeHtml(av.label)}">
              ${getAvatarSvg(av.id, { size: 42 })}
            </button>
          `).join('')}
        </div>
        <div class="vmo-quip">Yes, it actually saves to Firebase now. No more re-introducing yourself on every new link.</div>
      `;
      bodyEl.querySelector('#vmo-name-input')?.addEventListener('input', (e) => {
        state.displayName = e.target.value.slice(0, 24);
        errorEl.textContent = '';
      });
      bodyEl.querySelectorAll('[data-avatar]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.avatar = btn.dataset.avatar;
          soundEngine.playClick();
          renderCard();
        });
      });
      return;
    }

    if (current.id === 'look') {
      const accents = ACCENTS.slice(0, 8);
      bodyEl.innerHTML = `
        <h2 class="vmo-title" id="vmo-title">Dial in your ${isTablet ? 'iPad' : 'phone'} vibe</h2>
        <p class="vmo-subtitle">Changes apply strictly to your mobile profile—your desktop theme stays untouched.</p>
        <div class="vmo-label">Theme</div>
        <div class="vmo-seg-grid">
          ${THEMES.map((t) => `
            <button type="button" class="vmo-seg-btn${state.theme === t.id ? ' active' : ''}" data-theme="${t.id}">${escapeHtml(t.label)}</button>
          `).join('')}
        </div>
        <div class="vmo-label">Accent Color</div>
        <div class="vmo-accent-grid">
          ${accents.map((a) => `
            <button type="button" class="vmo-accent-btn${state.accent === a.id ? ' active' : ''}" data-accent="${a.id}">
              <span class="vmo-swatch" style="background:${a.primary};"></span>
              <span>${escapeHtml(a.label)}</span>
            </button>
          `).join('')}
        </div>
        <div class="vmo-quip">AMOLED Black saves OLED battery and makes you look mildly mysterious on the bus.</div>
      `;
      bodyEl.querySelectorAll('[data-theme]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.theme = btn.dataset.theme;
          settingsManager.set('theme', state.theme);
          soundEngine.playClick();
          renderCard();
        });
      });
      bodyEl.querySelectorAll('[data-accent]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.accent = btn.dataset.accent;
          settingsManager.set('accent', state.accent);
          soundEngine.playClick();
          renderCard();
        });
      });
      return;
    }

    if (current.id === 'focus') {
      bodyEl.innerHTML = `
        <h2 class="vmo-title" id="vmo-title">Pick your Home Screen focus</h2>
        <p class="vmo-subtitle">Choose whether to keep everything visible or focus your home screen on school tools.</p>
        <div class="vmo-choice-list">
          <button type="button" class="vmo-choice-card${state.homePreset === 'balanced' ? ' active' : ''}" data-preset="balanced">
            <span class="vmo-choice-ico">${getUiIconSvg('grid', { size: 20 })}</span>
            <div>
              <div class="vmo-choice-title">Balanced Home</div>
              <div class="vmo-choice-desc">Browser, Music, Activity Hub, UGS Hub, Notes, and Widgets ready to tap.</div>
            </div>
          </button>
          <button type="button" class="vmo-choice-card${state.homePreset === 'student' ? ' active' : ''}" data-preset="student">
            <span class="vmo-choice-ico">${getUiIconSvg('graduation-cap', { size: 20 })}</span>
            <div>
              <div class="vmo-choice-title">Student Study Mode</div>
              <div class="vmo-choice-desc">Installs the offline Education Suite and hides entertainment hubs until you toggle Study Mode off.</div>
            </div>
          </button>
        </div>
        <div class="vmo-quip">Student Mode hides the fun stuff without deleting it. Your GPA can thank us later.</div>
      `;
      bodyEl.querySelectorAll('[data-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.homePreset = btn.dataset.preset;
          soundEngine.playClick();
          renderCard();
        });
      });
      return;
    }

    if (current.id === 'performance') {
      bodyEl.innerHTML = `
        <h2 class="vmo-title" id="vmo-title">Visual juice or battery life?</h2>
        <p class="vmo-subtitle">Isolated strictly to your mobile profile—your PC can keep full WebGL shaders running.</p>
        <div class="vmo-choice-list">
          <button type="button" class="vmo-choice-card${!state.batteryFriendly ? ' active' : ''}" data-perf="smooth">
            <span class="vmo-choice-ico">${getUiIconSvg('sparkles', { size: 20 })}</span>
            <div>
              <div class="vmo-choice-title">Full Glass &amp; Motion</div>
              <div class="vmo-choice-desc">Full obsidian translucency, animated shaders, and fluid touch transitions.</div>
            </div>
          </button>
          <button type="button" class="vmo-choice-card${state.batteryFriendly ? ' active' : ''}" data-perf="battery">
            <span class="vmo-choice-ico">${getUiIconSvg('activity', { size: 20 })}</span>
            <div>
              <div class="vmo-choice-title">Battery-Friendly Mode</div>
              <div class="vmo-choice-desc">Trims heavy blur and GPU shaders so older phones stay cool and snappy.</div>
            </div>
          </button>
        </div>
        <div class="vmo-quip">If your phone currently doubles as a hand warmer, Battery-Friendly Mode is your friend.</div>
      `;
      bodyEl.querySelectorAll('[data-perf]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.batteryFriendly = btn.dataset.perf === 'battery';
          settingsManager.setMany(
            state.batteryFriendly
              ? { potatoMode: true, reducedMotion: true, starsEnabled: false }
              : { potatoMode: false, reducedMotion: false }
          );
          soundEngine.playClick();
          renderCard();
        });
      });
      return;
    }

    if (current.id === 'practice') {
      bodyEl.innerHTML = `
        <h2 class="vmo-title" id="vmo-title">Quick gesture warm-up</h2>
        <p class="vmo-subtitle">Give the pad below a quick flick up or pull down—or hit Start Touch Tour right away.</p>
        <div class="vmo-practice-pad" id="vmo-pad">
          <div class="vmo-practice-status" id="vmo-pad-status">
            ${state.practicedUp && state.practicedDown ? 'Thumb reflexes verified' : 'Swipe Up or Pull Down here'}
          </div>
          <div class="vmo-practice-sub" id="vmo-pad-sub">
            Swipe down for Control Center · Swipe up for Home &amp; Switcher
          </div>
          <div class="vmo-practice-checks">
            <span class="${state.practicedDown ? 'done' : ''}">${state.practicedDown ? '✓ Pull Down' : '○ Pull Down'}</span>
            <span class="${state.practicedUp ? 'done' : ''}">${state.practicedUp ? '✓ Swipe Up' : '○ Swipe Up'}</span>
          </div>
        </div>
        <div class="vmo-quip">No, you do not have to pass a driving exam here. Feel free to skip straight to the tour.</div>
      `;
      const pad = bodyEl.querySelector('#vmo-pad');
      let py = 0;
      let active = false;
      const onStart = (y) => { py = y; active = true; };
      const onEnd = (y) => {
        if (!active) return;
        active = false;
        const dy = y - py;
        if (dy < -30) {
          state.practicedUp = true;
          soundEngine.playSnap();
          renderCard();
        } else if (dy > 30) {
          state.practicedDown = true;
          soundEngine.playSnap();
          renderCard();
        }
      };
      pad?.addEventListener('pointerdown', (e) => { e.stopPropagation(); onStart(e.clientY); });
      pad?.addEventListener('pointerup', (e) => { e.stopPropagation(); onEnd(e.clientY); });
    }
  };

  // Horizontal swipe on sheet body (disabled on practice pad so vertical gestures work cleanly)
  let swipeX = 0;
  let swipeY = 0;
  let ignoreSwipe = false;
  sheetEl.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    ignoreSwipe = Boolean(e.target.closest('#vmo-pad, input, textarea'));
    swipeX = e.touches[0].clientX;
    swipeY = e.touches[0].clientY;
  }, { passive: true });
  sheetEl.addEventListener('touchend', (e) => {
    if (ignoreSwipe || !e.changedTouches?.length) return;
    const dx = e.changedTouches[0].clientX - swipeX;
    const dy = e.changedTouches[0].clientY - swipeY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.45) {
      if (dx < 0 && stepIdx < cards.length - 1) nextBtn.click();
      else if (dx > 0 && stepIdx > 0) backBtn.click();
    }
  }, { passive: true });

  const commitChoicesAndContinue = () => {
    const cleanName = state.displayName.trim();
    if (!skipIdentity && !cleanName) {
      stepIdx = 0;
      renderCard();
      errorEl.textContent = 'Please enter a display name (at least 1 character).';
      return;
    }

    const patch = {
      theme: state.theme,
      accent: state.accent,
      studyMode: state.homePreset === 'student',
      potatoMode: state.batteryFriendly,
      reducedMotion: state.batteryFriendly
    };
    if (state.batteryFriendly) patch.starsEnabled = false;
    settingsManager.setMany(patch);

    if (state.homePreset === 'student') {
      for (const appId of STUDENT_STUDY_APPS) {
        appPackageManager.installApp(appId, { addToDesktop: false });
      }
    }

    if (!skipIdentity) {
      store.setState('session.displayName', cleanName);
      store.setState('session.avatar', state.avatar);
    }

    overlay.remove();
    if (typeof onComplete === 'function') {
      onComplete({
        displayName: cleanName || state.displayName,
        avatar: state.avatar,
        theme: state.theme,
        accent: state.accent,
        homePreset: state.homePreset,
        batteryFriendly: state.batteryFriendly,
        identityUpdated: !skipIdentity
      });
    }
  };

  backBtn.addEventListener('click', () => {
    if (stepIdx > 0) {
      stepIdx -= 1;
      soundEngine.playClick();
      renderCard();
    }
  });

  nextBtn.addEventListener('click', () => {
    if (cards[stepIdx]?.id === 'identity' && !state.displayName.trim()) {
      errorEl.textContent = 'Please enter a display name (at least 1 character).';
      return;
    }
    soundEngine.playClick();
    if (stepIdx < cards.length - 1) {
      stepIdx += 1;
      renderCard();
    } else {
      commitChoicesAndContinue();
    }
  });

  skipBtn.addEventListener('click', () => {
    soundEngine.playClick();
    overlay.remove();
    if (typeof onSkip === 'function') onSkip();
  });

  renderCard();
}

export default { showMobileSetupCards };
