/**
 * @fileoverview Shared Obsidian Casino FX & Tactile Feedback Engine.
 * Provides sparkle bursts, gold confetti showers, floating +VC chip deltas,
 * animated clay-chip tosses, counting-up payout tickers, and subtle impact shakes.
 * Automatically honors VaultOS reduced-motion and potato-mode preferences.
 * @module os/apps/casino/shared/casinoFx
 */

export function isReducedMotion() {
  try {
    const html = document.documentElement;
    if (html.dataset.reducedMotion === 'true' || document.body.classList.contains('potato-mode')) {
      return true;
    }
    return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches || false;
  } catch {
    return false;
  }
}

/**
 * Smoothly counts a numeric readout from `from` to `to` using tabular formatting.
 * Returns a cancel function so callers can stop cleanly on unmount.
 */
export function animateCounter(el, from, to, { duration = 680, format = (v) => Math.round(v).toLocaleString() } = {}) {
  if (!el) return () => {};
  const startVal = Number(from) || 0;
  const endVal = Number(to) || 0;
  if (isReducedMotion() || duration <= 40 || startVal === endVal) {
    el.textContent = format(endVal);
    return () => {};
  }
  let rafId = 0;
  const t0 = performance.now();
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / duration);
    const ease = 1 - Math.pow(1 - p, 3);
    el.textContent = format(startVal + (endVal - startVal) * ease);
    if (p < 1) {
      rafId = requestAnimationFrame(tick);
    } else {
      el.textContent = format(endVal);
    }
  };
  rafId = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(rafId);
}

/**
 * Spawns a crisp floating "+500 VC" or "-50 VC" delta badge near `anchorEl`.
 * Enforces the Zero Silent Clicks feedback guarantee across all casino actions.
 */
export function flyChipDelta(anchorEl, delta, { label = '', tone = '' } = {}) {
  if (!anchorEl || !anchorEl.isConnected) return;
  const host = anchorEl.closest('.oc-shell') || document.body;
  const rect = anchorEl.getBoundingClientRect();
  const hostRect = host.getBoundingClientRect();

  const num = Math.round(Number(delta) || 0);
  const resolvedTone = tone || (num > 0 ? 'win' : num < 0 ? 'lose' : 'gold');
  const text = label || (num > 0 ? `+${num.toLocaleString()} VC` : `${num.toLocaleString()} VC`);

  const pop = document.createElement('div');
  pop.className = `oc-fx-delta is-${resolvedTone} tabular-nums`;
  pop.textContent = text;
  pop.style.left = `${rect.left - hostRect.left + rect.width / 2}px`;
  pop.style.top = `${rect.top - hostRect.top + Math.min(12, rect.height * 0.25)}px`;
  host.appendChild(pop);

  window.setTimeout(() => pop.remove(), isReducedMotion() ? 650 : 1100);
}

/**
 * Radial burst of glowing sparkles originating from the center of `anchorEl`.
 */
export function burstSparkles(anchorEl, { count = 12, colors = ['#f5c84c', '#fef08a', '#34d399'] } = {}) {
  if (!anchorEl || !anchorEl.isConnected || isReducedMotion()) return;
  const host = anchorEl.closest('.oc-shell') || document.body;
  const rect = anchorEl.getBoundingClientRect();
  const hostRect = host.getBoundingClientRect();
  const cx = rect.left - hostRect.left + rect.width / 2;
  const cy = rect.top - hostRect.top + rect.height / 2;

  const frag = document.createDocumentFragment();
  const nodes = [];
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'oc-fx-spark';
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const dist = 24 + Math.random() * 44;
    p.style.left = `${cx}px`;
    p.style.top = `${cy}px`;
    p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    p.style.background = colors[i % colors.length];
    frag.appendChild(p);
    nodes.push(p);
  }
  host.appendChild(frag);
  window.setTimeout(() => nodes.forEach((n) => n.remove()), 720);
}

/**
 * Celebratory confetti shower inside `containerEl` (e.g. Daily Wheel popup, Big Spin, Slots).
 */
export function burstConfetti(containerEl, { count = 42, colors = ['#f5c84c', '#fde047', '#34d399', '#f8fafc', '#d97706'] } = {}) {
  if (!containerEl || !containerEl.isConnected || isReducedMotion()) return;
  const layer = document.createElement('div');
  layer.className = 'oc-fx-confetti-layer';
  const frag = document.createDocumentFragment();

  for (let i = 0; i < count; i++) {
    const piece = document.createElement('span');
    piece.className = 'oc-fx-confetti';
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
    const dist = 80 + Math.random() * 190;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist + 140 + Math.random() * 120;
    piece.style.left = `${35 + Math.random() * 30}%`;
    piece.style.top = `${32 + Math.random() * 16}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.setProperty('--cx', `${dx}px`);
    piece.style.setProperty('--cy', `${dy}px`);
    piece.style.setProperty('--rot', `${(Math.random() - 0.5) * 720}deg`);
    piece.style.animationDelay = `${Math.random() * 140}ms`;
    frag.appendChild(piece);
  }

  layer.appendChild(frag);
  containerEl.appendChild(layer);
  window.setTimeout(() => layer.remove(), 1750);
}

/**
 * Animates a miniature clay chip flying in an arc from `fromEl` to `toEl`.
 */
export function tossChipToTarget(fromEl, toEl, chipSvgHtml) {
  if (!fromEl || !toEl || !fromEl.isConnected || !toEl.isConnected || isReducedMotion()) return;
  const host = toEl.closest('.oc-shell') || document.body;
  const hRect = host.getBoundingClientRect();
  const a = fromEl.getBoundingClientRect();
  const b = toEl.getBoundingClientRect();

  const sx = a.left - hRect.left + a.width / 2;
  const sy = a.top - hRect.top + a.height / 2;
  const ex = b.left - hRect.left + b.width / 2;
  const ey = b.top - hRect.top + b.height / 2;

  const chip = document.createElement('div');
  chip.className = 'oc-fx-tossed-chip';
  chip.innerHTML = chipSvgHtml;
  chip.style.left = `${sx}px`;
  chip.style.top = `${sy}px`;
  chip.style.setProperty('--tx', `${ex - sx}px`);
  chip.style.setProperty('--ty', `${ey - sy}px`);
  host.appendChild(chip);

  window.setTimeout(() => chip.remove(), 460);
}

/**
 * Triggers a crisp horizontal shake animation on `el` for errors or impacts.
 */
export function shakeElement(el, cls = 'oc-fx-shake') {
  if (!el || isReducedMotion()) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  window.setTimeout(() => el.classList.remove(cls), 460);
}

/**
 * Shows an ephemeral non-blocking luxury toast inside `.oc-shell` for actions like
 * Daily Streak claim, Bailout, Share confirmation, or cooldown reminders.
 */
export function showCasinoToast(anchorOrShell, message, tone = 'gold') {
  if (!message) return;
  const host = anchorOrShell?.closest?.('.oc-shell') || document.querySelector('.oc-shell');
  if (!host) return;
  let tray = host.querySelector('.oc-toast-tray');
  if (!tray) {
    tray = document.createElement('div');
    tray.className = 'oc-toast-tray';
    host.appendChild(tray);
  }
  const toast = document.createElement('div');
  toast.className = `oc-toast is-${tone}`;
  toast.textContent = message;
  tray.appendChild(toast);
  window.setTimeout(() => {
    toast.classList.add('is-leaving');
    window.setTimeout(() => toast.remove(), 260);
  }, 2400);
}
