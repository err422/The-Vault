// stars.js - Twinkling starfield & shooting star background for VaultOS
(function () {
  'use strict';

  const STAR_COUNT = 115;
  let container = null;
  let stars = [];
  let shootingTimer = null;

  function getHostElement() {
    return document.querySelector('.vault-desktop') || document.getElementById('vault-desktop') || document.body;
  }

  function clearShootingTimer() {
    if (shootingTimer) {
      clearTimeout(shootingTimer);
      shootingTimer = null;
    }
  }

  function scheduleNextShootingStar() {
    clearShootingTimer();
    const reduced =
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
      document.documentElement.classList.contains('vault-safe-mode');
    if (reduced || !container) return;

    const delay = 3500 + Math.random() * 5000;
    shootingTimer = setTimeout(() => {
      triggerShootingStar();
      scheduleNextShootingStar();
    }, delay);
  }

  function triggerShootingStar() {
    if (!container || document.hidden) return;
    const streak = document.createElement('span');
    streak.className = 'vault-shooting-star';

    const startX = 10 + Math.random() * 75;
    const startY = 4 + Math.random() * 45;
    const angle = 22 + Math.random() * 18;
    const duration = 700 + Math.random() * 450;

    streak.style.left = `${startX}%`;
    streak.style.top = `${startY}%`;
    streak.style.setProperty('--shoot-angle', `${angle}deg`);
    streak.style.setProperty('--shoot-duration', `${Math.round(duration)}ms`);

    container.appendChild(streak);
    setTimeout(() => {
      streak.remove();
    }, duration + 120);
  }

  function createStars(target) {
    const frag = document.createDocumentFragment();
    stars = [];

    for (let i = 0; i < STAR_COUNT; i++) {
      const star = document.createElement('span');
      const isBright = i % 9 === 0;
      const isTint = i % 5 === 0;
      const size = isBright ? (2 + Math.random() * 1.1) : (1 + Math.random() * 1.2);
      const opacity = isBright ? (0.72 + Math.random() * 0.25) : (0.28 + Math.random() * 0.5);
      const duration = 2.4 + Math.random() * 4.2;
      const delay = -(Math.random() * 5);

      star.className = `vault-star${isBright ? ' vault-star--bright' : ''}${isTint ? ' vault-star--tint' : ''}`;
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

  function mountInto(host) {
    if (!host) return;
    if (!container) {
      container = document.createElement('div');
      container.className = 'vault-stars stars';
      container.setAttribute('aria-hidden', 'true');
      createStars(container);
    }
    if (container.parentElement !== host) {
      host.prepend(container);
    }
  }

  function initStars(explicitHost) {
    const host = explicitHost || getHostElement();
    if (!host) return;
    mountInto(host);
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
    remove: removeStars,
    stopShootingStars: clearShootingTimer
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initStars());
  } else {
    initStars();
  }
})();
