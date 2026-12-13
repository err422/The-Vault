/**
 * ============================================================================
 *  SpotlightTourEngine.js — Desktop Spotlight & Mobile Gesture Coach Engine
 * ============================================================================
 *  Reusable SVG-masked spotlight overlay that punches a smooth rounded cutout
 *  over live VaultOS elements, wraps them in an accent ring, and positions a
 *  frosted obsidian callout card (or thumb-zone bottom sheet on phones/tablets)
 *  with optional animated touch gesture coach visuals.
 * ============================================================================
 * @module os/ui/SpotlightTourEngine
 */

import soundEngine from '../core/SoundEngine.js';
import { renderIconInto } from './IconRegistry.js';

const STYLE_ID = 'vault-spotlight-tour-styles';

function injectStyles() {
  /* Styled with Tailwind utility classes */
}

const VST_BTN_BASE =
  'vst-btn py-[8px] px-[14px] min-h-[36px] rounded-[9px] border border-solid text-[12.5px] font-semibold [font-family:inherit] cursor-pointer whitespace-nowrap inline-flex items-center justify-center [transition:background_140ms_ease,filter_140ms_ease,transform_120ms_ease] active:[transform:scale(0.98)] group-[.vst-root--mobile]/vst:min-h-[44px] group-[.vst-root--mobile]/vst:py-0 group-[.vst-root--mobile]/vst:px-[18px] group-[.vst-root--mobile]/vst:text-[13.5px] group-[.vst-root--mobile]/vst:rounded-[11px]';
const VST_BTN_SEC_CLASS =
  `${VST_BTN_BASE} border-[var(--vault-border-default,rgba(255,255,255,0.14))] bg-[var(--vault-surface-raised,rgba(255,255,255,0.05))] text-[var(--vault-text-primary,#f4f4f5)] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.1))]`;
const VST_BTN_PRI_CLASS =
  `${VST_BTN_BASE} vst-btn--primary bg-[var(--vault-accent-primary,#8b5cf6)] border-[var(--vault-accent-primary,#8b5cf6)] text-white hover:[filter:brightness(1.08)]`;

let _activeCleanup = null;

export function cancelActiveSpotlightTour() {
  if (typeof _activeCleanup === 'function') {
    _activeCleanup();
  }
}

function renderGestureCoach(containerEl, gesture, gestureHint) {
  if (!gesture) {
    containerEl.style.display = 'none';
    containerEl.innerHTML = '';
    return;
  }
  containerEl.style.display = 'flex';
  const stageClass =
    gesture === 'swipe-down' ? 'vst-gesture-stage--down' :
    gesture === 'swipe-up' ? 'vst-gesture-stage--up' :
    gesture === 'long-press' ? 'vst-gesture-stage--hold' :
    gesture === 'split-view' ? 'vst-gesture-stage--split gap-[4px]' :
    'vst-gesture-stage--down';

  const puckAnim =
    gesture === 'swipe-up' ? '[animation:vst-anim-up_1.4s_cubic-bezier(0.16,1,0.3,1)_infinite]' :
    gesture === 'long-press' ? '[animation:vst-anim-hold_1.6s_ease-in-out_infinite]' :
    '[animation:vst-anim-down_1.4s_cubic-bezier(0.16,1,0.3,1)_infinite]';

  const visualHtml = gesture === 'split-view'
    ? `<span class="vst-gesture-split-pane w-[14px] h-[24px] rounded-[4px] border-[1.5px] border-solid border-[var(--vault-accent-light,#c4b5fd)] bg-[rgba(139,92,246,0.22)]"></span><span class="vst-gesture-split-pane w-[14px] h-[24px] rounded-[4px] border-[1.5px] border-solid border-[var(--vault-accent-light,#c4b5fd)] bg-[rgba(139,92,246,0.22)]"></span>`
    : `<span class="vst-gesture-puck w-[12px] h-[12px] rounded-full bg-[var(--vault-accent-light,#c4b5fd)] shadow-[0_0_12px_var(--vault-accent-primary,#8b5cf6)] ${puckAnim} motion-reduce:animate-none"></span>`;

  containerEl.innerHTML = `
    <div class="vst-gesture-stage relative w-[44px] h-[44px] rounded-[10px] bg-[rgba(139,92,246,0.12)] border border-solid border-[rgba(139,92,246,0.28)] flex items-center justify-center shrink-0 overflow-hidden ${stageClass}" aria-hidden="true">${visualHtml}</div>
    <div class="vst-gesture-copy text-[12px] leading-[1.4] text-[var(--vault-text-primary,#f4f4f5)] font-medium">${gestureHint || ''}</div>
  `;
}

/**
 * Launch an interactive spotlight / gesture coach tour over live UI elements.
 *
 * @param {Object} options
 * @param {string} [options.id]
 * @param {string} [options.tourLabel]
 * @param {Array<Object>} options.steps
 * @param {boolean} [options.mobileSheet]
 * @param {string} [options.skipLabel]
 * @param {string} [options.finishLabel]
 * @param {Function} [options.onComplete]
 * @param {Function} [options.onSkip]
 * @param {Function} [options.onFinish] - Legacy fallback invoked on either complete or skip if specific handlers aren't supplied.
 */
export function runSpotlightTour({
  id = 'vault-spotlight-tour',
  tourLabel = 'VaultOS Tour',
  steps = [],
  mobileSheet = false,
  skipLabel = 'Skip',
  finishLabel = 'Done',
  onComplete,
  onSkip,
  onFinish
}) {
  if (!Array.isArray(steps) || steps.length === 0) return;

  if (typeof _activeCleanup === 'function') {
    _activeCleanup();
  }
  injectStyles();

  let index = 0;
  let closed = false;
  let lastStepCleanup = null;

  const maskId = `vst-mask-${Date.now()}`;
  const root = document.createElement('div');
  root.id = id;
  root.className = `vst-root group/vst fixed inset-0 z-[999995] pointer-events-auto font-sans opacity-0 [&.visible]:opacity-100 transition-opacity duration-[180ms] ease-[cubic-bezier(0.16,1,0.3,1)]${mobileSheet ? ' vst-root--mobile' : ''}`;

  root.innerHTML = `
    <svg class="vst-backdrop-svg fixed inset-0 w-screen h-screen pointer-events-none" aria-hidden="true">
      <defs>
        <mask id="${maskId}">
          <rect x="0" y="0" width="100%" height="100%" fill="white"/>
          <rect class="vst-cutout" x="0" y="0" width="0" height="0" rx="12" ry="12" fill="black"/>
        </mask>
      </defs>
      <rect x="0" y="0" width="100%" height="100%" fill="rgba(5, 5, 11, 0.72)" mask="url(#${maskId})"/>
    </svg>
    <div class="vst-ring fixed rounded-[12px] border-2 border-solid border-[var(--vault-accent-primary,#8b5cf6)] shadow-[0_0_0_4px_var(--vault-accent-soft,rgba(139,92,246,0.24)),0_0_28px_var(--vault-accent-glow,rgba(139,92,246,0.42))] pointer-events-none [transition:top_180ms_cubic-bezier(0.16,1,0.3,1),left_180ms_cubic-bezier(0.16,1,0.3,1),width_180ms_cubic-bezier(0.16,1,0.3,1),height_180ms_cubic-bezier(0.16,1,0.3,1),opacity_150ms_ease]" aria-hidden="true"></div>
    <section class="vst-card fixed w-[min(384px,calc(100vw-24px))] group-[.vst-root--mobile]/vst:w-[min(440px,calc(100vw-24px))] bg-[var(--vault-popover-bg,rgba(14,14,22,0.96))] [backdrop-filter:blur(var(--vault-glass-blur-heavy,22px))_saturate(1.4)] [-webkit-backdrop-filter:blur(var(--vault-glass-blur-heavy,22px))_saturate(1.4)] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.14))] rounded-[16px] group-[.vst-root--mobile]/vst:rounded-[20px] shadow-[0_24px_64px_rgba(0,0,0,0.68),0_0_0_1px_var(--vault-border-subtle,rgba(255,255,255,0.04))_inset] text-[var(--vault-text-primary,#f4f4f5)] overflow-hidden [transition:top_180ms_cubic-bezier(0.16,1,0.3,1),left_180ms_cubic-bezier(0.16,1,0.3,1),transform_180ms_cubic-bezier(0.16,1,0.3,1)]" role="dialog" aria-modal="true" aria-labelledby="${id}-title">
      <header class="vst-card-head flex items-center justify-between gap-[10px] py-[13px] px-[16px] border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]">
        <span class="vst-meta flex items-center gap-[6px] text-[12px] font-semibold text-[var(--vault-accent-light,#c4b5fd)] tabular-nums whitespace-nowrap overflow-hidden text-ellipsis" id="${id}-meta"></span>
        <button type="button" class="vst-skip border-0 bg-transparent text-[var(--vault-text-muted,#a1a1aa)] text-[12.5px] font-semibold [font-family:inherit] py-[6px] px-[10px] min-h-[32px] group-[.vst-root--mobile]/vst:min-h-[44px] group-[.vst-root--mobile]/vst:py-0 group-[.vst-root--mobile]/vst:px-[12px] rounded-[8px] cursor-pointer whitespace-nowrap shrink-0 [transition:background_140ms_ease,color_140ms_ease] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.08))] hover:text-[var(--vault-text-primary,#ffffff)]" id="${id}-skip">${skipLabel}</button>
      </header>
      <div class="vst-card-body p-[16px]">
        <div class="vst-title-row flex items-center gap-[11px] mb-[9px]">
          <div class="vst-icon-box w-[36px] h-[36px] rounded-[10px] bg-[var(--vault-accent-soft,rgba(139,92,246,0.16))] border border-solid border-[var(--vault-accent-border,rgba(139,92,246,0.35))] inline-flex items-center justify-center text-[var(--vault-accent-light,#c4b5fd)] shrink-0" id="${id}-icon"></div>
          <h2 class="vst-title m-0 text-[16px] font-bold tracking-[-0.02em] text-balance text-[var(--vault-text-primary,#ffffff)]" id="${id}-title"></h2>
        </div>
        <p class="vst-desc m-0 text-[13.5px] leading-[1.55] text-[var(--vault-text-secondary,#c4c4d0)]" id="${id}-desc"></p>
        <div class="vst-gesture-box mt-[12px] py-[10px] px-[12px] rounded-[11px] bg-[rgba(255,255,255,0.035)] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] flex items-center gap-[12px]" id="${id}-gesture" style="display:none;"></div>
        <div class="vst-quip mt-[11px] py-[9px] px-[11px] rounded-[9px] bg-[var(--vault-surface-raised,rgba(255,255,255,0.04))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] text-[12px] leading-[1.45] text-[var(--vault-accent-light,#c4b5fd)]" id="${id}-quip" style="display:none;"></div>
      </div>
      <footer class="vst-card-foot flex items-center justify-between gap-[10px] py-[12px] px-[16px] border-t border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] bg-[var(--vault-surface-raised,rgba(255,255,255,0.02))]">
        <div class="vst-dots flex items-center gap-[5px]" id="${id}-dots" aria-hidden="true"></div>
        <div class="vst-actions flex items-center gap-[8px]">
          <button type="button" class="${VST_BTN_SEC_CLASS}" id="${id}-back">Back</button>
          <button type="button" class="${VST_BTN_PRI_CLASS}" id="${id}-next">Next</button>
        </div>
      </footer>
    </section>
  `;

  document.body.appendChild(root);

  const cutout = root.querySelector('.vst-cutout');
  const ring = root.querySelector('.vst-ring');
  const card = root.querySelector('.vst-card');
  const metaEl = root.querySelector(`#${id}-meta`);
  const skipBtn = root.querySelector(`#${id}-skip`);
  const iconEl = root.querySelector(`#${id}-icon`);
  const titleEl = root.querySelector(`#${id}-title`);
  const descEl = root.querySelector(`#${id}-desc`);
  const gestureEl = root.querySelector(`#${id}-gesture`);
  const quipEl = root.querySelector(`#${id}-quip`);
  const dotsEl = root.querySelector(`#${id}-dots`);
  const backBtn = root.querySelector(`#${id}-back`);
  const nextBtn = root.querySelector(`#${id}-next`);

  const resolveTargetRect = (step) => {
    let el = null;
    if (typeof step.getTarget === 'function') {
      el = step.getTarget();
    } else if (step.selector) {
      el = document.querySelector(step.selector);
    }
    if (!el || !el.isConnected) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return null;
    return rect;
  };

  const positionSpotlight = () => {
    if (closed) return;
    const step = steps[index];
    const rect = resolveTargetRect(step);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = step.padding ?? 8;

    const cardRect = card.getBoundingClientRect();
    const cw = cardRect.width || (mobileSheet ? Math.min(440, vw - 24) : 368);
    const ch = cardRect.height || 240;
    const margin = 14;

    if (!rect) {
      cutout.setAttribute('width', '0');
      cutout.setAttribute('height', '0');
      ring.style.opacity = '0';
      card.style.left = `${Math.max(margin, Math.round((vw - cw) / 2))}px`;
      const fallbackTop = mobileSheet
        ? Math.max(margin, vh - ch - 24)
        : Math.max(margin, Math.round((vh - ch) / 2));
      card.style.top = `${Math.round(fallbackTop)}px`;
      return;
    }

    const x = Math.max(4, rect.left - pad);
    const y = Math.max(4, rect.top - pad);
    const w = Math.min(vw - 8, rect.width + pad * 2);
    const h = Math.min(vh - 8, rect.height + pad * 2);

    cutout.setAttribute('x', String(x));
    cutout.setAttribute('y', String(y));
    cutout.setAttribute('width', String(w));
    cutout.setAttribute('height', String(h));

    ring.style.opacity = '1';
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    ring.style.width = `${w}px`;
    ring.style.height = `${h}px`;

    // On mobile/touch, keep card centered horizontally and placed opposite the target
    if (mobileSheet) {
      const left = Math.max(12, Math.round((vw - cw) / 2));
      const targetMidY = y + h / 2;
      let top;
      if (targetMidY > vh * 0.55) {
        top = Math.max(margin + 12, Math.min(y - ch - margin, vh - ch - margin));
      } else {
        top = Math.min(vh - ch - 20, Math.max(y + h + margin, margin + 12));
      }
      top = Math.max(14, Math.min(vh - ch - 18, top));
      card.style.left = `${left}px`;
      card.style.top = `${Math.round(top)}px`;
      return;
    }

    let left = x + w / 2 - cw / 2;
    let top = y + h + margin;

    const spaceBelow = vh - (y + h);
    const spaceAbove = y;
    const spaceRight = vw - (x + w);
    const spaceLeft = x;

    if (step.placement === 'top' && spaceAbove >= ch + margin * 2) {
      top = y - ch - margin;
    } else if (spaceBelow >= ch + margin * 2) {
      top = y + h + margin;
    } else if (spaceAbove >= ch + margin * 2) {
      top = y - ch - margin;
    } else if (spaceRight >= cw + margin * 2) {
      left = x + w + margin;
      top = y + h / 2 - ch / 2;
    } else if (spaceLeft >= cw + margin * 2) {
      left = x - cw - margin;
      top = y + h / 2 - ch / 2;
    } else {
      left = (vw - cw) / 2;
      top = (vh - ch) / 2;
    }

    left = Math.max(margin, Math.min(vw - cw - margin, left));
    top = Math.max(margin, Math.min(vh - ch - margin, top));

    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
  };

  const renderStep = () => {
    if (typeof lastStepCleanup === 'function') {
      try { lastStepCleanup(); } catch {}
      lastStepCleanup = null;
    }

    const step = steps[index];
    if (typeof step.beforeStep === 'function') {
      lastStepCleanup = step.beforeStep() || null;
    }

    metaEl.textContent = `${tourLabel} · ${index + 1} of ${steps.length}`;
    renderIconInto(iconEl, step.icon || 'sparkles', { size: 20, variant: 'glyph' });
    titleEl.textContent = step.title || '';
    descEl.textContent = step.description || '';
    renderGestureCoach(gestureEl, step.gesture, step.gestureHint);

    if (step.quip) {
      quipEl.style.display = 'block';
      quipEl.textContent = step.quip;
    } else {
      quipEl.style.display = 'none';
      quipEl.textContent = '';
    }

    dotsEl.replaceChildren();
    steps.forEach((_, idx) => {
      const d = document.createElement('span');
      d.className = `vst-dot w-[6px] h-[6px] rounded-[999px] bg-[var(--vault-border-strong,rgba(255,255,255,0.22))] [transition:width_150ms_ease,background_150ms_ease] [&.active]:w-[18px] [&.active]:bg-[var(--vault-accent-primary,#8b5cf6)]${idx === index ? ' active' : ''}`;
      dotsEl.appendChild(d);
    });

    backBtn.style.display = index === 0 ? 'none' : 'inline-flex';
    nextBtn.textContent = index === steps.length - 1 ? finishLabel : 'Next';

    requestAnimationFrame(() => {
      positionSpotlight();
      if (step.delayMeasureMs) {
        setTimeout(positionSpotlight, step.delayMeasureMs);
      }
    });
  };

  const cleanup = (outcome = null) => {
    if (closed) return;
    closed = true;
    if (typeof lastStepCleanup === 'function') {
      try { lastStepCleanup(); } catch {}
      lastStepCleanup = null;
    }
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('resize', positionSpotlight);
    root.classList.remove('visible');
    setTimeout(() => root.remove(), 180);
    if (_activeCleanup === cleanup) _activeCleanup = null;

    if (outcome === 'complete') {
      if (typeof onComplete === 'function') onComplete();
      else if (typeof onFinish === 'function') onFinish();
    } else if (outcome === 'skip') {
      if (typeof onSkip === 'function') onSkip();
      else if (typeof onFinish === 'function') onFinish();
    }
  };

  const onKeyDown = (e) => {
    if (closed) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      soundEngine.playClick();
      cleanup('skip');
    } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
      e.preventDefault();
      nextBtn.click();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      backBtn.click();
    }
  };

  // Horizontal swipe on mobile tour card to navigate steps naturally
  if (mobileSheet) {
    let sx = 0;
    let sy = 0;
    card.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    }, { passive: true });
    card.addEventListener('touchend', (e) => {
      if (!e.changedTouches?.length) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0) nextBtn.click();
        else if (index > 0) backBtn.click();
      }
    }, { passive: true });
  }

  backBtn.addEventListener('click', () => {
    if (index > 0) {
      index -= 1;
      soundEngine.playClick();
      renderStep();
    }
  });

  nextBtn.addEventListener('click', () => {
    if (index < steps.length - 1) {
      index += 1;
      soundEngine.playClick();
      renderStep();
    } else {
      soundEngine.playUnlock();
      cleanup('complete');
    }
  });

  skipBtn.addEventListener('click', () => {
    soundEngine.playClick();
    cleanup('skip');
  });

  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('resize', positionSpotlight);

  _activeCleanup = () => cleanup(null);

  renderStep();
  requestAnimationFrame(() => {
    if (!closed) root.classList.add('visible');
  });
  nextBtn.focus();
}

export default { runSpotlightTour, cancelActiveSpotlightTour };
