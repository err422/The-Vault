/**
 * ============================================================================
 *  Stars.js — Configurable Twinkling Starfield & Shooting Stars for VaultOS
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  You explicitly told me this star background was a keeper — so instead of
 *  leaving it hardcoded at 115 stars forever, it now listens to live Settings
 *  knobs: On/Off, Density (30-220), Speed (0.4x-2.5x), Twinkle toggle,
 *  Shooting Stars toggle, Accent Color Match, and Reduced Motion freeze!
 * ============================================================================
 */
(function () {
  'use strict';

  let container = null;
  let stars = [];
  let shootingTimer = null;
  let lastHost = null;

  const config = {
    enabled: true,
    density: 115,
    speed: 1,
    twinkle: true,
    shootingStars: true,
    matchAccent: false,
    reducedMotion: false
  };

  function getHostElement() {
    return lastHost || document.querySelector('.vault-desktop') || document.getElementById('vault-desktop') || document.body;
  }

  function isMotionPaused() {
    return (
      config.reducedMotion ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
      document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
      document.documentElement.classList.contains('vault-safe-mode')
    );
  }

  function clearShootingTimer() {
    if (shootingTimer) {
      clearTimeout(shootingTimer);
      shootingTimer = null;
    }
  }

  function scheduleNextShootingStar() {
    clearShootingTimer();
    if (!config.enabled || !config.shootingStars || isMotionPaused() || !container) return;

    const speedFactor = Math.max(0.4, Math.min(2.5, Number(config.speed) || 1));
    const delay = (3400 + Math.random() * 4800) / speedFactor;
    shootingTimer = setTimeout(() => {
      triggerShootingStar();
      scheduleNextShootingStar();
    }, delay);
  }

  function triggerShootingStar() {
    if (!container || document.hidden || !config.enabled || !config.shootingStars || isMotionPaused()) return;
    const streak = document.createElement('span');
    streak.className = `vault-shooting-star${config.matchAccent ? ' vault-shooting-star--accent' : ''}`;

    const speedFactor = Math.max(0.4, Math.min(2.5, Number(config.speed) || 1));
    const startX = 10 + Math.random() * 75;
    const startY = 4 + Math.random() * 45;
    const angle = 22 + Math.random() * 18;
    const duration = (700 + Math.random() * 450) / speedFactor;

    streak.style.left = `${startX}%`;
    streak.style.top = `${startY}%`;
    streak.style.setProperty('--shoot-angle', `${angle}deg`);
    streak.style.setProperty('--shoot-duration', `${Math.round(duration)}ms`);

    container.appendChild(streak);
    setTimeout(() => {
      streak.remove();
    }, duration + 140);
  }

  function createStars(target) {
    target.textContent = '';
    const frag = document.createDocumentFragment();
    stars = [];

    const count = Math.max(30, Math.min(220, Math.round(Number(config.density) || 115)));
    const speedFactor = Math.max(0.4, Math.min(2.5, Number(config.speed) || 1));

    for (let i = 0; i < count; i++) {
      const star = document.createElement('span');
      const isBright = i % 9 === 0;
      const isTint = i % 4 === 0;
      const size = isBright ? (2 + Math.random() * 1.1) : (1 + Math.random() * 1.2);
      const opacity = isBright ? (0.72 + Math.random() * 0.25) : (0.28 + Math.random() * 0.5);
      const baseDuration = 2.4 + Math.random() * 4.2;
      const duration = baseDuration / speedFactor;
      const delay = -(Math.random() * 5);

      star.className = `vault-star${isBright ? ' vault-star--bright' : ''}${isTint ? ' vault-star--tint' : ''}`;
      star.dataset.baseDuration = baseDuration.toFixed(2);
      star.style.left = `${(Math.random() * 100).toFixed(2)}%`;
      star.style.top = `${(Math.random() * 100).toFixed(2)}%`;
      star.style.width = `${size.toFixed(1)}px`;
      star.style.height = `${size.toFixed(1)}px`;
      star.style.setProperty('--star-opacity', opacity.toFixed(2));
      star.style.setProperty('--twinkle-duration', `${duration.toFixed(2)}s`);
      star.style.animationDelay = `${delay.toFixed(2)}s`;

      stars.push(star);
      frag.appendChild(star);
    }

    target.appendChild(frag);
  }

  function applyRuntimeFlags() {
    if (!container) return;
    container.style.display = config.enabled ? '' : 'none';
    const staticMode = !config.twinkle || isMotionPaused();
    container.classList.toggle('vault-stars--static', staticMode);
    container.classList.toggle('vault-stars--accent', Boolean(config.matchAccent));

    const speedFactor = Math.max(0.4, Math.min(2.5, Number(config.speed) || 1));
    for (const star of stars) {
      const base = parseFloat(star.dataset.baseDuration) || 3.6;
      star.style.setProperty('--twinkle-duration', `${(base / speedFactor).toFixed(2)}s`);
    }
  }

  function mountInto(host) {
    if (!host) return;
    lastHost = host;
    if (!container) {
      container = document.createElement('div');
      container.className = 'vault-stars stars';
      container.setAttribute('aria-hidden', 'true');
      createStars(container);
    }
    if (container.parentElement !== host) {
      host.prepend(container);
    }
    applyRuntimeFlags();
  }

  function initStars(explicitHost) {
    const host = explicitHost || getHostElement();
    if (!host) return;
    mountInto(host);
    scheduleNextShootingStar();
  }

  function configureStars(patch = {}) {
    const prevDensity = config.density;
    if (typeof patch.enabled === 'boolean') config.enabled = patch.enabled;
    if (typeof patch.density === 'number' && Number.isFinite(patch.density)) {
      config.density = Math.max(30, Math.min(220, Math.round(patch.density)));
    }
    if (typeof patch.speed === 'number' && Number.isFinite(patch.speed)) {
      config.speed = Math.max(0.4, Math.min(2.5, patch.speed));
    }
    if (typeof patch.twinkle === 'boolean') config.twinkle = patch.twinkle;
    if (typeof patch.shootingStars === 'boolean') config.shootingStars = patch.shootingStars;
    if (typeof patch.matchAccent === 'boolean') config.matchAccent = patch.matchAccent;
    if (typeof patch.reducedMotion === 'boolean') config.reducedMotion = patch.reducedMotion;

    if (!container) {
      initStars();
      return;
    }

    if (config.density !== prevDensity) {
      createStars(container);
    }
    applyRuntimeFlags();
    scheduleNextShootingStar();
  }

  function removeStars() {
    clearShootingTimer();
    if (container) {
      container.remove();
      container = null;
    }
    stars = [];
  }

  window.VaultStars = {
    init: initStars,
    mount: initStars,
    configure: configureStars,
    remove: removeStars,
    stopShootingStars: clearShootingTimer,
    triggerShootingStar
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initStars());
  } else {
    initStars();
  }
})();
