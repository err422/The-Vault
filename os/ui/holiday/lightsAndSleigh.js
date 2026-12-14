/**
 * ============================================================================
 *  lightsAndSleigh.js — Interactive Fairy String Lights & Ambient Santa Sleigh
 * ============================================================================
 *  1. Catenary SVG fairy string lights draped beneath TopMenuBar with warm
 *     tungsten, cranberry, champagne, pine, and frost bulbs that sway and play
 *     celesta chimes on hover/click.
 *  2. Rare ambient (and manually triggerable) midnight sleigh silhouette glide
 *     across the upper desktop surface.
 * ============================================================================
 */

import settingsManager from '../../core/SettingsManager.js';
import soundEngine from '../../core/SoundEngine.js';
import notificationManager from '../../core/NotificationManager.js';
import {
  isHolidayEnabled,
  isSnowActive,
  isFairyLightsActive,
  getChristmasCountdown
} from '../../core/HolidayManager.js';

const BULB_PALETTE = [
  { color: '#fcd34d', glow: 'rgba(251, 191, 36, 0.78)', halo: 'rgba(251, 191, 36, 0.28)' },
  { color: '#f87171', glow: 'rgba(248, 113, 113, 0.75)', halo: 'rgba(239, 68, 68, 0.24)' },
  { color: '#fef3c7', glow: 'rgba(254, 243, 199, 0.76)', halo: 'rgba(254, 243, 199, 0.24)' },
  { color: '#34d399', glow: 'rgba(52, 211, 153, 0.72)', halo: 'rgba(16, 185, 129, 0.24)' },
  { color: '#bae6fd', glow: 'rgba(186, 230, 253, 0.72)', halo: 'rgba(56, 189, 248, 0.22)' }
];

const SLEIGH_SVG = `
<svg width="112" height="28" viewBox="0 0 112 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <circle cx="8" cy="18" r="1.2" fill="#fde68a" opacity="0.45"/>
  <circle cx="17" cy="15" r="1.5" fill="#fef3c7" opacity="0.65"/>
  <circle cx="25" cy="19" r="1.1" fill="#fde68a" opacity="0.55"/>
  <path d="M30 21 C34 24, 52 24, 57 20" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
  <path d="M35 19 L37 13 L45 14 L49 11 L52 17 L35 19 Z" fill="currentColor" opacity="0.9"/>
  <circle cx="44" cy="11" r="2.2" fill="currentColor"/>
  <path d="M51 15 Q68 13 84 15" stroke="#fde68a" stroke-width="0.9" opacity="0.65"/>
  <path d="M68 17 L71 13 L75 13 L77 10 M75 13 L77 17 M71 13 L69 17" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M84 15 L88 11 L93 11 L96 8 M93 11 L95 16 M88 11 L86 16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="97.5" cy="8.5" r="1.6" fill="#f87171"/>
</svg>
`;

export function createLightsAndSleigh({ desktopRoot, onFlurry }) {
  const lightsEl = document.createElement('div');
  lightsEl.id = 'vault-holiday-lights';
  lightsEl.className = 'vault-holiday-lights';
  lightsEl.setAttribute('aria-hidden', 'true');

  const wireSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  wireSvg.setAttribute('class', 'vh-lights-wire');
  wireSvg.setAttribute('preserveAspectRatio', 'none');

  const bulbsLayer = document.createElement('div');
  bulbsLayer.className = 'vh-bulbs-layer';

  lightsEl.append(wireSvg, bulbsLayer);
  document.body.appendChild(lightsEl);

  let lastChimeAt = 0;
  let sleighEl = null;
  let sleighTimer = 0;

  function hideLights() {
    lightsEl.classList.remove('is-visible');
  }

  function layoutLights() {
    if (!lightsEl.isConnected) return;
    if (!isFairyLightsActive()) {
      hideLights();
      return;
    }

    const width = Math.max(320, window.innerWidth);
    const height = 34;
    const isNarrow = width < 520;
    const swags = isNarrow
      ? Math.max(2, Math.round(width / 170))
      : Math.max(4, Math.round(width / 230));
    const swagW = width / swags;
    const sagY = isNarrow ? 11 : 14;

    wireSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    let d = 'M 0 1';
    for (let i = 0; i < swags; i++) {
      const xStart = i * swagW;
      const xMid = xStart + swagW * 0.5;
      const xEnd = xStart + swagW;
      d += ` Q ${xMid.toFixed(1)} ${(sagY * 1.9).toFixed(1)} ${xEnd.toFixed(1)} 1`;
    }
    wireSvg.innerHTML = `<path d="${d}" />`;

    const bulbsPerSwag = 4;
    const frag = document.createDocumentFragment();
    let bulbIndex = 0;

    for (let i = 0; i < swags; i++) {
      const x0 = i * swagW;
      const x1 = x0 + swagW * 0.5;
      const x2 = x0 + swagW;
      const y0 = 1;
      const y1 = sagY * 1.9;
      const y2 = 1;

      for (let b = 0; b < bulbsPerSwag; b++) {
        const t = (b + 0.5) / bulbsPerSwag;
        const omt = 1 - t;
        const bx = omt * omt * x0 + 2 * omt * t * x1 + t * t * x2;
        const by = omt * omt * y0 + 2 * omt * t * y1 + t * t * y2;

        const pal = BULB_PALETTE[bulbIndex % BULB_PALETTE.length];
        const wrap = document.createElement('div');
        wrap.className = 'vh-bulb-wrap';
        wrap.style.left = `${bx.toFixed(1)}px`;
        wrap.style.top = `${Math.max(0, by - 1).toFixed(1)}px`;
        wrap.style.setProperty('--bulb-color', pal.color);
        wrap.style.setProperty('--bulb-glow', pal.glow);
        wrap.style.setProperty('--bulb-halo', pal.halo);
        wrap.style.setProperty('--twinkle-dur', `${(3.1 + (bulbIndex % 5) * 0.65).toFixed(2)}s`);
        wrap.style.setProperty('--twinkle-delay', `${((bulbIndex * 0.47) % 3.2).toFixed(2)}s`);

        const hit = document.createElement('button');
        hit.type = 'button';
        hit.className = 'vh-bulb-hit';
        hit.tabIndex = -1;
        hit.title = 'Fairy light';

        const cap = document.createElement('span');
        cap.className = 'vh-bulb-cap';
        const glass = document.createElement('span');
        glass.className = 'vh-bulb-glass';
        hit.append(cap, glass);

        const noteIdx = bulbIndex;
        const swayAndChime = (dir = 1) => {
          wrap.style.setProperty('--sway-dir', `${dir * (11 + (noteIdx % 5) * 2)}deg`);
          wrap.classList.remove('is-swaying');
          void wrap.offsetWidth;
          wrap.classList.add('is-swaying');
          const now = performance.now();
          if (now - lastChimeAt > 110) {
            lastChimeAt = now;
            soundEngine.playHolidayChime?.(noteIdx);
          }
        };

        hit.addEventListener('pointerenter', (e) => {
          const dir = (e.movementX || 1) >= 0 ? 1 : -1;
          swayAndChime(dir);
        });
        hit.addEventListener('click', (e) => {
          e.stopPropagation();
          swayAndChime(Math.random() > 0.5 ? 1 : -1);
          onFlurry?.(0.45);
        });

        wrap.appendChild(hit);
        frag.appendChild(wrap);
        bulbIndex++;
      }
    }

    bulbsLayer.replaceChildren(frag);
    lightsEl.classList.add('is-visible');
  }

  function launchSleigh() {
    if (!desktopRoot || !isHolidayEnabled()) return;
    if (settingsManager.get('reducedMotion') || settingsManager.get('potatoMode')) return;
    if (sleighEl?.isConnected) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vault-holiday-sleigh';
    btn.title = 'Make a winter wish';
    btn.setAttribute('aria-label', 'Holiday sleigh');
    btn.innerHTML = SLEIGH_SVG;

    const topPx = 62 + Math.round(Math.random() * 54);
    btn.style.top = `${topPx}px`;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      soundEngine.playHolidayChime?.(6);
      window.setTimeout(() => soundEngine.playHolidayChime?.(8), 90);
      window.setTimeout(() => soundEngine.playHolidayChime?.(10), 180);
      onFlurry?.(1.5);
      const cd = getChristmasCountdown();
      notificationManager.notify({
        title: cd.isChristmasDay ? 'Merry Christmas from VaultOS' : 'North Pole Flyby Spotted',
        message: cd.isChristmasDay
          ? 'Wishing you a warm, peaceful Christmas day.'
          : `${cd.subtitle}. Stay cozy!`,
        type: 'info',
        duration: 4200
      });
      btn.remove();
      sleighEl = null;
    });

    btn.addEventListener('animationend', () => {
      btn.remove();
      if (sleighEl === btn) sleighEl = null;
    });

    desktopRoot.appendChild(btn);
    sleighEl = btn;
    requestAnimationFrame(() => btn.classList.add('is-flying'));
  }

  function scheduleAmbientSleigh() {
    window.clearInterval(sleighTimer);
    sleighTimer = window.setInterval(() => {
      if (document.hidden) return;
      if (!isSnowActive()) return;
      if (settingsManager.get('studyMode')) return;
      if (
        document.body.classList.contains('os-window-maximized') ||
        document.body.classList.contains('vault-touch-app-active') ||
        document.body.classList.contains('auth-gated')
      ) return;
      const cd = getChristmasCountdown();
      const chance = (cd.isChristmasEve || cd.isChristmasDay) ? 0.55 : 0.28;
      if (Math.random() < chance) {
        launchSleigh();
      }
    }, 11 * 60 * 1000);
  }

  function destroy() {
    window.clearInterval(sleighTimer);
    sleighTimer = 0;
    lightsEl.remove();
    sleighEl?.remove();
    sleighEl = null;
  }

  return {
    layoutLights,
    hideLights,
    launchSleigh,
    scheduleAmbientSleigh,
    destroy
  };
}
