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

const VMO_CLS = {
  overlay: "fixed inset-0 z-[999990] flex flex-col justify-end pt-[max(16px,env(safe-area-inset-top,16px))] px-[12px] pb-[max(12px,env(safe-area-inset-bottom,12px))] bg-[rgba(6,6,12,0.56)] backdrop-blur-[8px] font-[var(--vault-font-sans,-apple-system,BlinkMacSystemFont,'Segoe_UI',sans-serif)] text-[var(--vault-text-primary,#f4f4f7)] animate-[vmo-fade_180ms_cubic-bezier(0.16,1,0.3,1)] box-border [&_*,&]:box-border",
  sheet: 'vmo-sheet w-[min(480px,100%)] max-h-[min(86vh,680px)] mx-auto flex flex-col rounded-[24px] bg-[var(--vault-popover-bg,rgba(14,14,22,0.96))] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.13))] shadow-[0_28px_80px_rgba(0,0,0,0.72)] overflow-hidden animate-[vmo-rise_200ms_cubic-bezier(0.16,1,0.3,1)]',
  handle: 'vmo-handle w-[38px] h-[4px] rounded-full bg-white/20 mt-[10px] mx-auto mb-[2px] shrink-0',
  header: 'vmo-header flex items-center justify-between gap-[12px] pt-[8px] px-[18px] pb-[12px] border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]',
  meta: 'vmo-meta text-[12px] font-semibold text-[var(--vault-accent-light,#c4b5fd)] tabular-nums whitespace-nowrap',
  skipBtn: 'vmo-skip-btn min-h-[44px] px-[12px] -my-[8px] -ml-[6px] mr-0 border-0 bg-transparent text-[var(--vault-text-muted,#a1a1b5)] text-[13px] font-semibold [font-family:inherit] cursor-pointer whitespace-nowrap rounded-[10px] active:bg-white/[0.08] active:text-white',
  reminderStrip: 'vmo-reminder-strip py-[9px] px-[18px] bg-[rgba(139,92,246,0.14)] border-b border-solid border-[rgba(139,92,246,0.28)] text-[12px] leading-[1.4] text-[#ddd6fe]',
  body: 'vmo-body flex-1 overflow-y-auto pt-[18px] px-[18px] pb-[14px] [-webkit-overflow-scrolling:touch]',
  title: 'vmo-title m-0 mb-[6px] text-[21px] font-bold tracking-[-0.025em] text-balance text-[var(--vault-text-primary,#ffffff)]',
  subtitle: 'vmo-subtitle m-0 mb-[14px] text-[13.5px] leading-[1.5] text-[var(--vault-text-secondary,#b8b8cc)]',
  quip: 'vmo-quip mt-[14px] mx-0 mb-0 py-[10px] px-[12px] rounded-[11px] bg-white/[0.04] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] text-[12px] leading-[1.45] text-[var(--vault-accent-light,#c4b5fd)]',
  label: 'vmo-label block text-[12px] font-semibold text-[var(--vault-text-secondary,#b8b8cc)] mt-0 mx-0 mb-[8px]',
  input: 'vmo-input w-full h-[46px] px-[14px] rounded-[12px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.14))] bg-white/5 text-[var(--vault-text-primary,#ffffff)] text-[15px] [font-family:inherit] outline-none focus:border-[var(--vault-accent-primary,#8b5cf6)] focus:shadow-[0_0_0_3px_var(--vault-accent-soft,rgba(139,92,246,0.22))]',
  avatarStrip: 'vmo-avatar-strip grid grid-cols-4 gap-[10px] mt-[12px]',
  avatarBtn: 'vmo-avatar-btn min-h-[58px] rounded-[14px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.09))] bg-white/[0.035] flex items-center justify-center cursor-pointer p-[6px] transition-[border-color,background,transform] duration-140 ease-in-out [&.active]:border-[var(--vault-accent-primary,#8b5cf6)] [&.active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.2))] active:scale-[0.96]',
  segGrid: 'vmo-seg-grid grid grid-cols-3 gap-[8px] mb-[16px]',
  segBtn: 'vmo-seg-btn min-h-[46px] rounded-[12px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.1))] bg-white/[0.04] text-[var(--vault-text-secondary,#c8c8dc)] text-[13px] font-semibold [font-family:inherit] cursor-pointer px-[8px] [&.active]:border-[var(--vault-accent-primary,#8b5cf6)] [&.active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.22))] [&.active]:text-white',
  accentGrid: 'vmo-accent-grid grid grid-cols-4 gap-[10px]',
  accentBtn: 'vmo-accent-btn min-h-[46px] rounded-[12px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.1))] bg-white/[0.04] text-[var(--vault-text-primary,#f4f4f7)] text-[12px] font-semibold [font-family:inherit] flex items-center justify-center gap-[7px] cursor-pointer px-[8px] [&.active]:border-[var(--vault-accent-primary,#8b5cf6)] [&.active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.22))]',
  swatch: 'vmo-swatch w-[14px] h-[14px] rounded-full shrink-0',
  choiceList: 'vmo-choice-list flex flex-col gap-[10px]',
  choiceCard: 'vmo-choice-card w-full text-left py-[14px] px-[15px] min-h-[68px] rounded-[14px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.1))] bg-white/[0.035] text-[var(--vault-text-primary,#f4f4f7)] [font-family:inherit] cursor-pointer flex items-center gap-[13px] transition-[border-color,background] duration-140 ease-in-out [&.active]:border-[var(--vault-accent-primary,#8b5cf6)] [&.active]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.18))]',
  choiceIco: 'vmo-choice-ico w-[40px] h-[40px] rounded-[11px] bg-white/[0.06] text-[var(--vault-accent-light,#c4b5fd)] inline-flex items-center justify-center shrink-0',
  choiceTitle: 'vmo-choice-title text-[14.5px] font-bold text-white mb-[2px]',
  choiceDesc: 'vmo-choice-desc text-[12.5px] leading-[1.4] text-[var(--vault-text-secondary,#b2b2c6)]',
  practicePad: 'vmo-practice-pad relative h-[158px] rounded-[16px] border border-dashed border-[rgba(139,92,246,0.45)] bg-[radial-gradient(circle_at_50%_50%,rgba(139,92,246,0.14),rgba(10,10,18,0.72))] flex flex-col items-center justify-center gap-[8px] text-center p-[16px] touch-none select-none cursor-grab active:cursor-grabbing',
  practiceStatus: 'vmo-practice-status text-[14px] font-bold text-white',
  practiceSub: 'vmo-practice-sub text-[12px] text-[var(--vault-text-secondary,#b8b8cc)]',
  practiceChecks: 'vmo-practice-checks flex gap-[16px] mt-[4px] text-[12px] text-[var(--vault-text-muted,#8e8ea6)] [&>span.done]:text-[#4ade80] [&>span.done]:font-semibold',
  error: 'vmo-error px-[18px] pb-[8px] text-[12px] text-[#f87171] min-h-0',
  footer: 'vmo-footer pt-[12px] px-[18px] pb-[16px] border-t border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] bg-white/[0.02] flex flex-col gap-[10px]',
  dots: 'vmo-dots flex items-center justify-center gap-[6px]',
  dot: 'vmo-dot w-[7px] h-[7px] rounded-full border-0 p-0 bg-white/[0.22] cursor-pointer transition-[width,background] duration-150 ease-in-out [&.active]:w-[22px] [&.active]:bg-[var(--vault-accent-primary,#8b5cf6)]',
  ctaRow: 'vmo-cta-row flex gap-[10px]',
  btn: 'vmo-btn min-h-[46px] px-[18px] rounded-[12px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.14))] bg-white/[0.06] text-white text-[14px] font-semibold [font-family:inherit] cursor-pointer whitespace-nowrap inline-flex items-center justify-center active:scale-[0.98]',
  btnPrimary: 'vmo-btn vmo-btn--primary flex-1 min-h-[46px] px-[18px] rounded-[12px] border border-solid border-[var(--vault-accent-primary,#8b5cf6)] bg-[var(--vault-accent-primary,#8b5cf6)] text-white text-[14px] font-semibold [font-family:inherit] cursor-pointer whitespace-nowrap inline-flex items-center justify-center active:scale-[0.98]'
};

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
  /* Styles imported statically via CSS module */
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
  overlay.className = VMO_CLS.overlay;
  overlay.innerHTML = `
    <section class="${VMO_CLS.sheet}" role="dialog" aria-modal="true" aria-labelledby="vmo-title">
      <div class="${VMO_CLS.handle}" aria-hidden="true"></div>
      <header class="${VMO_CLS.header}">
        <span class="${VMO_CLS.meta}" id="vmo-meta"></span>
        <button type="button" class="${VMO_CLS.skipBtn}" id="vmo-skip">${isReminder ? 'Skip Forever' : 'Skip for now'}</button>
      </header>
      ${isReminder ? `<div class="${VMO_CLS.reminderStrip}">Quick one-time reminder — finish setting up ${isTablet ? 'iPadOS' : 'Mobile'} or tap Skip Forever to hide it permanently.</div>` : ''}
      <div class="${VMO_CLS.body}" id="vmo-body"></div>
      <div class="${VMO_CLS.error}" id="vmo-error" role="alert"></div>
      <footer class="${VMO_CLS.footer}">
        <div class="${VMO_CLS.dots}" id="vmo-dots"></div>
        <div class="${VMO_CLS.ctaRow}">
          <button type="button" class="${VMO_CLS.btn}" id="vmo-back">Back</button>
          <button type="button" class="${VMO_CLS.btnPrimary}" id="vmo-next">Continue</button>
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
      `<button type="button" class="${VMO_CLS.dot}${idx === stepIdx ? ' active' : ''}" data-dot="${idx}" aria-label="Go to ${c.label}"></button>`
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
        <h2 class="${VMO_CLS.title}" id="vmo-title">Who owns this pocket OS?</h2>
        <p class="${VMO_CLS.subtitle}">Pick your display name and avatar. They sync across every device you log into.</p>
        <label class="${VMO_CLS.label}" for="vmo-name-input">Display Name</label>
        <input id="vmo-name-input" class="${VMO_CLS.input}" type="text" maxlength="24" autocomplete="off" value="${escapeHtml(state.displayName)}" placeholder="Enter display name">
        <div class="${VMO_CLS.avatarStrip}">
          ${quickAvatars.map((av) => `
            <button type="button" class="${VMO_CLS.avatarBtn}${state.avatar === av.id ? ' active' : ''}" data-avatar="${av.id}" aria-label="${escapeHtml(av.label)}">
              ${getAvatarSvg(av.id, { size: 42 })}
            </button>
          `).join('')}
        </div>
        <div class="${VMO_CLS.quip}">Yes, it actually saves to Firebase now. No more re-introducing yourself on every new link.</div>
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
        <h2 class="${VMO_CLS.title}" id="vmo-title">Dial in your ${isTablet ? 'iPad' : 'phone'} vibe</h2>
        <p class="${VMO_CLS.subtitle}">Changes apply strictly to your mobile profile—your desktop theme stays untouched.</p>
        <div class="${VMO_CLS.label}">Theme</div>
        <div class="${VMO_CLS.segGrid}">
          ${THEMES.map((t) => `
            <button type="button" class="${VMO_CLS.segBtn}${state.theme === t.id ? ' active' : ''}" data-theme="${t.id}">${escapeHtml(t.label)}</button>
          `).join('')}
        </div>
        <div class="${VMO_CLS.label}">Accent Color</div>
        <div class="${VMO_CLS.accentGrid}">
          ${accents.map((a) => `
            <button type="button" class="${VMO_CLS.accentBtn}${state.accent === a.id ? ' active' : ''}" data-accent="${a.id}">
              <span class="${VMO_CLS.swatch}" style="background:${a.primary};"></span>
              <span>${escapeHtml(a.label)}</span>
            </button>
          `).join('')}
        </div>
        <div class="${VMO_CLS.quip}">AMOLED Black saves OLED battery and makes you look mildly mysterious on the bus.</div>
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
        <h2 class="${VMO_CLS.title}" id="vmo-title">Pick your Home Screen focus</h2>
        <p class="${VMO_CLS.subtitle}">Choose whether to keep everything visible or focus your home screen on school tools.</p>
        <div class="${VMO_CLS.choiceList}">
          <button type="button" class="${VMO_CLS.choiceCard}${state.homePreset === 'balanced' ? ' active' : ''}" data-preset="balanced">
            <span class="${VMO_CLS.choiceIco}">${getUiIconSvg('grid', { size: 20 })}</span>
            <div>
              <div class="${VMO_CLS.choiceTitle}">Balanced Home</div>
              <div class="${VMO_CLS.choiceDesc}">Browser, Music, Activity Hub, Obsidian Casino, Notes, and Widgets ready to tap.</div>
            </div>
          </button>
          <button type="button" class="${VMO_CLS.choiceCard}${state.homePreset === 'student' ? ' active' : ''}" data-preset="student">
            <span class="${VMO_CLS.choiceIco}">${getUiIconSvg('graduation-cap', { size: 20 })}</span>
            <div>
              <div class="${VMO_CLS.choiceTitle}">Student Study Mode</div>
              <div class="${VMO_CLS.choiceDesc}">Installs the offline Education Suite and hides entertainment hubs until you toggle Study Mode off.</div>
            </div>
          </button>
        </div>
        <div class="${VMO_CLS.quip}">Student Mode hides the fun stuff without deleting it. Your GPA can thank us later.</div>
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
        <h2 class="${VMO_CLS.title}" id="vmo-title">Visual juice or battery life?</h2>
        <p class="${VMO_CLS.subtitle}">Isolated strictly to your mobile profile—your PC can keep full WebGL shaders running.</p>
        <div class="${VMO_CLS.choiceList}">
          <button type="button" class="${VMO_CLS.choiceCard}${!state.batteryFriendly ? ' active' : ''}" data-perf="smooth">
            <span class="${VMO_CLS.choiceIco}">${getUiIconSvg('sparkles', { size: 20 })}</span>
            <div>
              <div class="${VMO_CLS.choiceTitle}">Full Glass &amp; Motion</div>
              <div class="${VMO_CLS.choiceDesc}">Full obsidian translucency, animated shaders, and fluid touch transitions.</div>
            </div>
          </button>
          <button type="button" class="${VMO_CLS.choiceCard}${state.batteryFriendly ? ' active' : ''}" data-perf="battery">
            <span class="${VMO_CLS.choiceIco}">${getUiIconSvg('activity', { size: 20 })}</span>
            <div>
              <div class="${VMO_CLS.choiceTitle}">Battery-Friendly Mode</div>
              <div class="${VMO_CLS.choiceDesc}">Trims heavy blur and GPU shaders so older phones stay cool and snappy.</div>
            </div>
          </button>
        </div>
        <div class="${VMO_CLS.quip}">If your phone currently doubles as a hand warmer, Battery-Friendly Mode is your friend.</div>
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
        <h2 class="${VMO_CLS.title}" id="vmo-title">Quick gesture warm-up</h2>
        <p class="${VMO_CLS.subtitle}">Give the pad below a quick flick up or pull down—or hit Start Touch Tour right away.</p>
        <div class="${VMO_CLS.practicePad}" id="vmo-pad">
          <div class="${VMO_CLS.practiceStatus}" id="vmo-pad-status">
            ${state.practicedUp && state.practicedDown ? 'Thumb reflexes verified' : 'Swipe Up or Pull Down here'}
          </div>
          <div class="${VMO_CLS.practiceSub}" id="vmo-pad-sub">
            Swipe down for Control Center · Swipe up for Home &amp; Switcher
          </div>
          <div class="${VMO_CLS.practiceChecks}">
            <span class="${state.practicedDown ? 'done' : ''}">${state.practicedDown ? '✓ Pull Down' : '○ Pull Down'}</span>
            <span class="${state.practicedUp ? 'done' : ''}">${state.practicedUp ? '✓ Swipe Up' : '○ Swipe Up'}</span>
          </div>
        </div>
        <div class="${VMO_CLS.quip}">No, you do not have to pass a driving exam here. Feel free to skip straight to the tour.</div>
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
