/**
 * ============================================================================
 *  2AM DEV JOURNAL — SpotlightTourEngine.js
 *  What this does: Reusable interactive spotlight tour overlay that punches a
 *  clean SVG mask hole right over real live DOM elements, wraps them in an
 *  accent glow ring, and floats a smartly-positioned obsidian callout card
 *  nearby (never clipping off the edge of your viewport).
 *
 *  PLAIN-ENGLISH RECAP:
 *  Why an SVG <mask> instead of giant CSS box-shadow hacks?
 *  Because SVG masks support smooth rounded rectangles, crisp resizing, zero
 *  overflow scrollbars, and work cleanly across Dark, Light, and AMOLED themes.
 * ============================================================================
 * @module os/ui/SpotlightTourEngine
 */

import soundEngine from '../core/SoundEngine.js';
import { renderIconInto } from './IconRegistry.js';

const STYLE_ID = 'vault-spotlight-tour-styles';

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    .vst-root {
      position: fixed;
      inset: 0;
      z-index: 999995;
      pointer-events: auto;
      font-family: var(--vault-font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
      opacity: 0;
      transition: opacity 180ms ease;
    }
    .vst-root.visible {
      opacity: 1;
    }
    .vst-backdrop-svg {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      pointer-events: none;
    }
    .vst-ring {
      position: fixed;
      border-radius: 12px;
      border: 2px solid var(--vault-accent-primary, #8b5cf6);
      box-shadow: 0 0 0 4px var(--vault-accent-soft, rgba(139, 92, 246, 0.25)),
                  0 0 28px var(--vault-accent-glow, rgba(139, 92, 246, 0.45));
      pointer-events: none;
      transition: top 180ms cubic-bezier(0.16, 1, 0.3, 1),
                  left 180ms cubic-bezier(0.16, 1, 0.3, 1),
                  width 180ms cubic-bezier(0.16, 1, 0.3, 1),
                  height 180ms cubic-bezier(0.16, 1, 0.3, 1),
                  opacity 150ms ease;
    }
    .vst-card {
      position: fixed;
      width: min(372px, calc(100vw - 24px));
      background: var(--vault-popover-bg, rgba(14, 14, 22, 0.96));
      backdrop-filter: blur(var(--vault-glass-blur-heavy, 22px)) saturate(1.4);
      -webkit-backdrop-filter: blur(var(--vault-glass-blur-heavy, 22px)) saturate(1.4);
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.14));
      border-radius: 15px;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.68), 0 0 0 1px var(--vault-border-subtle, rgba(255,255,255,0.04)) inset;
      color: var(--vault-text-primary, #f4f4f5);
      overflow: hidden;
      transition: top 180ms cubic-bezier(0.16, 1, 0.3, 1),
                  left 180ms cubic-bezier(0.16, 1, 0.3, 1),
                  transform 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vst-card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 13px 16px;
      border-bottom: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
    }
    .vst-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--vault-accent-light, #c4b5fd);
      font-variant-numeric: tabular-nums;
    }
    .vst-skip {
      border: none;
      background: transparent;
      color: var(--vault-text-muted, #a1a1aa);
      font-size: 12px;
      font-weight: 600;
      font-family: inherit;
      padding: 4px 8px;
      border-radius: 6px;
      cursor: pointer;
    }
    .vst-skip:hover {
      background: var(--vault-surface-hover, rgba(255, 255, 255, 0.08));
      color: var(--vault-text-primary, #ffffff);
    }
    .vst-card-body {
      padding: 16px;
    }
    .vst-title-row {
      display: flex;
      align-items: center;
      gap: 11px;
      margin-bottom: 9px;
    }
    .vst-icon-box {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      background: var(--vault-accent-soft, rgba(139, 92, 246, 0.16));
      border: 1px solid var(--vault-accent-border, rgba(139, 92, 246, 0.35));
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--vault-accent-light, #c4b5fd);
      flex-shrink: 0;
    }
    .vst-title {
      margin: 0;
      font-size: 16px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--vault-text-primary, #ffffff);
    }
    .vst-desc {
      margin: 0;
      font-size: 13px;
      line-height: 1.55;
      color: var(--vault-text-secondary, #c4c4d0);
    }
    .vst-quip {
      margin-top: 10px;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--vault-surface-raised, rgba(255, 255, 255, 0.04));
      border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.07));
      font-size: 11.5px;
      line-height: 1.45;
      color: var(--vault-accent-light, #c4b5fd);
    }
    .vst-card-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 12px 16px;
      border-top: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
      background: var(--vault-surface-raised, rgba(255, 255, 255, 0.02));
    }
    .vst-dots {
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .vst-dot {
      width: 6px;
      height: 6px;
      border-radius: 999px;
      background: var(--vault-border-strong, rgba(255, 255, 255, 0.2));
      transition: width 150ms ease, background 150ms ease;
    }
    .vst-dot.active {
      width: 18px;
      background: var(--vault-accent-primary, #8b5cf6);
    }
    .vst-actions {
      display: flex;
      align-items: center;
      gap: 7px;
    }
    .vst-btn {
      padding: 7px 13px;
      border-radius: 8px;
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.14));
      background: var(--vault-surface-raised, rgba(255, 255, 255, 0.05));
      color: var(--vault-text-primary, #f4f4f5);
      font-size: 12px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
    }
    .vst-btn:hover { background: var(--vault-surface-hover, rgba(255, 255, 255, 0.1)); }
    .vst-btn--primary {
      background: var(--vault-accent-primary, #8b5cf6);
      border-color: var(--vault-accent-primary, #8b5cf6);
      color: #ffffff;
    }
    .vst-btn--primary:hover { filter: brightness(1.08); background: var(--vault-accent-primary, #8b5cf6); }
  `;
  document.head.appendChild(s);
}

let _activeCleanup = null;

/**
 * Launch an interactive spotlight tour over live UI elements.
 *
 * @param {Object} options
 * @param {string} options.id - Unique DOM ID for this tour overlay.
 * @param {string} options.tourLabel - Header label (e.g. 'VaultOS Tour').
 * @param {Array<Object>} options.steps - Ordered step descriptors.
 * @param {Function} [options.onFinish] - Called when finished or skipped.
 */
export function runSpotlightTour({ id = 'vault-spotlight-tour', tourLabel = 'VaultOS Tour', steps = [], onFinish }) {
  if (!Array.isArray(steps) || steps.length === 0) return;

  // Tear down any previous active spotlight tour cleanly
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
  root.className = 'vst-root';

  root.innerHTML = `
    <svg class="vst-backdrop-svg" aria-hidden="true">
      <defs>
        <mask id="${maskId}">
          <rect x="0" y="0" width="100%" height="100%" fill="white"/>
          <rect class="vst-cutout" x="0" y="0" width="0" height="0" rx="12" ry="12" fill="black"/>
        </mask>
      </defs>
      <rect x="0" y="0" width="100%" height="100%" fill="rgba(5, 5, 11, 0.72)" mask="url(#${maskId})"/>
    </svg>
    <div class="vst-ring" aria-hidden="true"></div>
    <section class="vst-card" role="dialog" aria-modal="true" aria-labelledby="${id}-title">
      <header class="vst-card-head">
        <span class="vst-meta" id="${id}-meta"></span>
        <button type="button" class="vst-skip" id="${id}-skip">Skip</button>
      </header>
      <div class="vst-card-body">
        <div class="vst-title-row">
          <div class="vst-icon-box" id="${id}-icon"></div>
          <h2 class="vst-title" id="${id}-title"></h2>
        </div>
        <p class="vst-desc" id="${id}-desc"></p>
        <div class="vst-quip" id="${id}-quip" style="display:none;"></div>
      </div>
      <footer class="vst-card-foot">
        <div class="vst-dots" id="${id}-dots" aria-hidden="true"></div>
        <div class="vst-actions">
          <button type="button" class="vst-btn" id="${id}-back">Back</button>
          <button type="button" class="vst-btn vst-btn--primary" id="${id}-next">Next</button>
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
    const cw = cardRect.width || 360;
    const ch = cardRect.height || 220;
    const margin = 14;

    if (!rect) {
      // Graceful centered fallback if target element isn't visible right now
      cutout.setAttribute('width', '0');
      cutout.setAttribute('height', '0');
      ring.style.opacity = '0';
      card.style.left = `${Math.max(margin, Math.round((vw - cw) / 2))}px`;
      card.style.top = `${Math.max(margin, Math.round((vh - ch) / 2))}px`;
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

    // Smart callout placement: try bottom, top, right, left, then clamped center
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
      d.className = `vst-dot${idx === index ? ' active' : ''}`;
      dotsEl.appendChild(d);
    });

    backBtn.style.display = index === 0 ? 'none' : 'inline-flex';
    nextBtn.textContent = index === steps.length - 1 ? 'Done' : 'Next';

    // Wait a tick for beforeStep animations (like dock reveal) before measuring target bounds
    requestAnimationFrame(() => {
      positionSpotlight();
      if (step.delayMeasureMs) {
        setTimeout(positionSpotlight, step.delayMeasureMs);
      }
    });
  };

  const cleanup = (notifyFinish = true) => {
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
    if (notifyFinish && typeof onFinish === 'function') {
      onFinish();
    }
  };

  const onKeyDown = (e) => {
    if (closed) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      soundEngine.playClick();
      cleanup(true);
    } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
      e.preventDefault();
      nextBtn.click();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      backBtn.click();
    }
  };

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
      cleanup(true);
    }
  });

  skipBtn.addEventListener('click', () => {
    soundEngine.playClick();
    cleanup(true);
  });

  // Clicking dimmed backdrop advances or skips gracefully only via Skip/Escape so users don't lose progress accidentally
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('resize', positionSpotlight);

  _activeCleanup = () => cleanup(false);

  renderStep();
  requestAnimationFrame(() => {
    if (!closed) root.classList.add('visible');
  });
  nextBtn.focus();
}

export default { runSpotlightTour };
