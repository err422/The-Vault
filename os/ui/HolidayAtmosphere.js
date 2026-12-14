/**
 * ============================================================================
 *  HolidayAtmosphere.js — Cozy December Snowfall, Fairy Lights & Winter Lounge
 * ============================================================================
 *  Mounts only during December (or explicit dev preview override):
 *    1. Depth-layered Canvas Snowfall inside `#vault-desktop` (mouse-breeze
 *       interactive, auto-pauses when hidden / reducedMotion / potatoMode)
 *    2. Delicate Interactive Fairy String Lights draped below `TopMenuBar`
 *       (warm tungsten, cranberry, pine emerald, champagne, soft ice bulbs
 *       with pendulum sway + celesta chime on hover/click)
 *    3. Winter Lounge Top-Bar Popover (live countdown, 1-click Cozy Hearth
 *       lofi+fireplace mode, snowfall/lights toggles, pin countdown widget,
 *       snow flurry burst)
 *    4. Rare, peaceful midnight sleigh silhouette across the upper wallpaper
 * ============================================================================
 */

import store from '../core/Store.js';
import ticker from '../core/Ticker.js';
import settingsManager from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import musicEngine from '../core/MusicEngine.js';
import notificationManager from '../core/NotificationManager.js';
import holidayManager, {
  isHolidaySeason,
  isHolidayEnabled,
  isSnowActive,
  isFairyLightsActive,
  getChristmasCountdown
} from '../core/HolidayManager.js';
import { createUiIconEl, getUiIconSvg } from './IconRegistry.js';

const BULB_PALETTE = [
  { color: '#fcd34d', glow: 'rgba(251, 191, 36, 0.78)', halo: 'rgba(251, 191, 36, 0.28)' }, // Warm tungsten gold
  { color: '#f87171', glow: 'rgba(248, 113, 113, 0.75)', halo: 'rgba(239, 68, 68, 0.24)' }, // Cranberry red
  { color: '#fef3c7', glow: 'rgba(254, 243, 199, 0.76)', halo: 'rgba(254, 243, 199, 0.24)' }, // Champagne warm white
  { color: '#34d399', glow: 'rgba(52, 211, 153, 0.72)', halo: 'rgba(16, 185, 129, 0.24)' }, // Pine emerald
  { color: '#bae6fd', glow: 'rgba(186, 230, 253, 0.72)', halo: 'rgba(56, 189, 248, 0.22)' }  // Frosted ice
];

const SLEIGH_SVG = `
<svg width="112" height="28" viewBox="0 0 112 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <!-- Stardust trail -->
  <circle cx="8" cy="18" r="1.2" fill="#fde68a" opacity="0.45"/>
  <circle cx="17" cy="15" r="1.5" fill="#fef3c7" opacity="0.65"/>
  <circle cx="25" cy="19" r="1.1" fill="#fde68a" opacity="0.55"/>
  <!-- Minimalist sleigh -->
  <path d="M30 21 C34 24, 52 24, 57 20" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
  <path d="M35 19 L37 13 L45 14 L49 11 L52 17 L35 19 Z" fill="currentColor" opacity="0.9"/>
  <circle cx="44" cy="11" r="2.2" fill="currentColor"/>
  <!-- Reins -->
  <path d="M51 15 Q68 13 84 15" stroke="#fde68a" stroke-width="0.9" opacity="0.65"/>
  <!-- Reindeer pair silhouettes -->
  <path d="M68 17 L71 13 L75 13 L77 10 M75 13 L77 17 M71 13 L69 17" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M84 15 L88 11 L93 11 L96 8 M93 11 L95 16 M88 11 L86 16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- Tiny warm nose beacon -->
  <circle cx="97.5" cy="8.5" r="1.6" fill="#f87171"/>
</svg>
`;

class HolidayAtmosphereController {
  constructor() {
    this._desktopRoot = null;
    this._snowCanvas = null;
    this._snowCtx = null;
    this._flakes = [];
    this._snowRaf = 0;
    this._lastFrame = 0;
    this._mouseWind = 0;
    this._targetWind = 0;
    this._flurryBoost = 0;

    this._lightsEl = null;
    this._lightsWireSvg = null;
    this._bulbsLayer = null;
    this._lastChimeAt = 0;

    this._sleighTimer = 0;
    this._sleighEl = null;

    this._unsubs = [];
    this._onResize = this._handleResize.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onVisibility = this._handleVisibility.bind(this);
    this._mounted = false;
  }

  mountDesktop(desktopRoot) {
    if (!desktopRoot) return;
    if (this._mounted && this._desktopRoot === desktopRoot) {
      this._syncAll();
      return;
    }

    this.destroy();
    this._desktopRoot = desktopRoot;
    this._mounted = true;

    holidayManager.init();

    // 1. Snow Canvas inside desktop surface (behind icons & windows)
    this._snowCanvas = document.createElement('canvas');
    this._snowCanvas.id = 'vault-holiday-snow';
    this._snowCanvas.className = 'vault-holiday-snow-canvas';
    this._snowCanvas.setAttribute('aria-hidden', 'true');
    this._snowCtx = this._snowCanvas.getContext('2d');
    desktopRoot.appendChild(this._snowCanvas);

    // 2. Fairy String Lights draped beneath TopMenuBar
    this._buildLightsDom();

    // Listeners
    window.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibility);

    this._unsubs.push(store.on('holiday:changed', () => this._syncAll()));
    this._unsubs.push(store.on('holiday:flurry', ({ intensity = 1 } = {}) => this._spawnFlurry(intensity)));
    this._unsubs.push(store.on('holiday:sleigh', () => this._launchSleigh()));
    this._unsubs.push(store.on('shell:modeChanged', () => this._syncAll()));
    this._unsubs.push(store.on('window:stateChanged', () => this._syncAll()));
    this._unsubs.push(store.on('window:closed', () => this._syncAll()));

    this._syncAll();
    this._scheduleAmbientSleigh();
  }

  _buildLightsDom() {
    if (this._lightsEl?.isConnected) return;
    const host = document.createElement('div');
    host.id = 'vault-holiday-lights';
    host.className = 'vault-holiday-lights';
    host.setAttribute('aria-hidden', 'true');

    const wireSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    wireSvg.setAttribute('class', 'vh-lights-wire');
    wireSvg.setAttribute('preserveAspectRatio', 'none');

    const bulbs = document.createElement('div');
    bulbs.className = 'vh-bulbs-layer';

    host.append(wireSvg, bulbs);
    document.body.appendChild(host);

    this._lightsEl = host;
    this._lightsWireSvg = wireSvg;
    this._bulbsLayer = bulbs;
  }

  _layoutLights() {
    if (!this._lightsEl || !this._lightsWireSvg || !this._bulbsLayer) return;
    if (!isFairyLightsActive()) {
      this._lightsEl.classList.remove('is-visible');
      return;
    }

    const width = Math.max(320, window.innerWidth);
    const height = 34;
    const swags = Math.max(4, Math.round(width / 230));
    const swagW = width / swags;
    const sagY = 14;

    // Build graceful catenary SVG wire across full viewport width
    this._lightsWireSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    let d = 'M 0 1';
    for (let i = 0; i < swags; i++) {
      const xStart = i * swagW;
      const xMid = xStart + swagW * 0.5;
      const xEnd = xStart + swagW;
      d += ` Q ${xMid.toFixed(1)} ${(sagY * 1.9).toFixed(1)} ${xEnd.toFixed(1)} 1`;
    }
    this._lightsWireSvg.innerHTML = `<path d="${d}" />`;

    // Position delicate bulbs cleanly along the quadratic bezier swags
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
          // Force restart animation cleanly
          void wrap.offsetWidth;
          wrap.classList.add('is-swaying');
          const now = performance.now();
          if (now - this._lastChimeAt > 110) {
            this._lastChimeAt = now;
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
          this._spawnFlurry(0.45);
        });

        wrap.appendChild(hit);
        frag.appendChild(wrap);
        bulbIndex++;
      }
    }

    this._bulbsLayer.replaceChildren(frag);
    this._lightsEl.classList.add('is-visible');
  }

  _resizeSnowCanvas() {
    if (!this._snowCanvas || !this._desktopRoot) return;
    const rect = this._desktopRoot.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || window.innerWidth));
    const h = Math.max(240, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    this._snowCanvas.width = Math.round(w * dpr);
    this._snowCanvas.height = Math.round(h * dpr);
    if (this._snowCtx) {
      this._snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    this._snowW = w;
    this._snowH = h;
    this._ensureFlakePool();
  }

  _createFlake(randomY = false, burst = false) {
    const w = this._snowW || window.innerWidth;
    const h = this._snowH || window.innerHeight;
    // 3 cozy depth layers: 0 = distant mist, 1 = mid soft flake, 2 = rare crystalline foreground
    const roll = Math.random();
    const layer = roll < 0.52 ? 0 : roll < 0.88 ? 1 : 2;
    const radius =
      layer === 0 ? 0.9 + Math.random() * 1.0 :
      layer === 1 ? 1.7 + Math.random() * 1.4 :
      2.6 + Math.random() * 1.6;
    const speedY =
      layer === 0 ? 12 + Math.random() * 10 :
      layer === 1 ? 22 + Math.random() * 16 :
      32 + Math.random() * 20;
    const alpha =
      layer === 0 ? 0.24 + Math.random() * 0.22 :
      layer === 1 ? 0.42 + Math.random() * 0.26 :
      0.58 + Math.random() * 0.24;

    return {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : -12 - Math.random() * 40,
      r: radius,
      vy: speedY * (burst ? 1.35 : 1),
      vx: (Math.random() - 0.5) * (layer === 0 ? 6 : 12),
      phase: Math.random() * Math.PI * 2,
      swayAmp: layer === 0 ? 6 : layer === 1 ? 13 : 20,
      swayFreq: 0.45 + Math.random() * 0.55,
      alpha,
      crystal: layer === 2 && Math.random() < 0.55,
      rot: Math.random() * Math.PI,
      rotSpeed: (Math.random() - 0.5) * 0.45,
      transient: burst
    };
  }

  _ensureFlakePool() {
    const area = (this._snowW || window.innerWidth) * (this._snowH || window.innerHeight);
    const targetCount = Math.max(48, Math.min(115, Math.round(area / 19000)));
    const persistent = this._flakes.filter((f) => !f.transient);
    if (persistent.length < targetCount) {
      const needed = targetCount - persistent.length;
      for (let i = 0; i < needed; i++) {
        this._flakes.push(this._createFlake(true, false));
      }
    } else if (persistent.length > targetCount + 16) {
      let trimmed = 0;
      const maxTrim = persistent.length - targetCount;
      this._flakes = this._flakes.filter((f) => {
        if (!f.transient && trimmed < maxTrim) {
          trimmed++;
          return false;
        }
        return true;
      });
    }
  }

  _spawnFlurry(intensity = 1) {
    if (!isSnowActive()) return;
    this._flurryBoost = Math.min(2.2, this._flurryBoost + 0.9 * intensity);
    const extra = Math.min(48, Math.round(24 * intensity));
    for (let i = 0; i < extra; i++) {
      this._flakes.push(this._createFlake(false, true));
    }
    if (this._flakes.length > 200) {
      this._flakes = this._flakes.slice(-200);
    }
  }

  _startSnowLoop() {
    if (this._snowRaf) return;
    this._resizeSnowCanvas();
    this._snowCanvas?.classList.add('is-running');
    this._lastFrame = performance.now();

    const step = (now) => {
      if (
        !isSnowActive() ||
        document.hidden ||
        document.body.classList.contains('os-window-maximized') ||
        !this._snowCtx ||
        !this._snowCanvas?.isConnected
      ) {
        this._stopSnowLoop();
        return;
      }

      // Cap ambient snow at ~30 FPS to halve idle paint/CPU cost.
      const elapsedMs = now - this._lastFrame;
      if (elapsedMs < 32) {
        this._snowRaf = requestAnimationFrame(step);
        return;
      }

      const dt = Math.min(0.06, Math.max(0.001, elapsedMs / 1000));
      this._lastFrame = now;

      const ctx = this._snowCtx;
      const w = this._snowW || window.innerWidth;
      const h = this._snowH || window.innerHeight;

      // Smooth wind easing
      this._mouseWind += (this._targetWind - this._mouseWind) * Math.min(1, dt * 2.2);
      this._flurryBoost = Math.max(0, this._flurryBoost - dt * 0.55);

      ctx.clearRect(0, 0, w, h);

      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      const flakeColor = isLight ? '100, 116, 139' : '240, 248, 255';

      for (let i = this._flakes.length - 1; i >= 0; i--) {
        const f = this._flakes[i];
        f.phase += f.swayFreq * dt;
        const speedMult = 1 + this._flurryBoost * 0.45;
        f.y += f.vy * speedMult * dt;
        f.x += (f.vx + Math.sin(f.phase) * f.swayAmp + this._mouseWind * (f.r * 9)) * dt;
        f.rot += f.rotSpeed * dt;

        if (f.y > h + 14) {
          if (f.transient) {
            this._flakes.splice(i, 1);
            continue;
          }
          f.y = -10;
          f.x = Math.random() * w;
        }
        if (f.x < -18) f.x = w + 14;
        else if (f.x > w + 18) f.x = -14;

        ctx.save();
        ctx.globalAlpha = isLight ? f.alpha * 0.65 : f.alpha;

        if (f.crystal) {
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.strokeStyle = `rgba(${flakeColor}, 0.92)`;
          ctx.lineWidth = 0.85;
          const arm = f.r * 1.45;
          for (let a = 0; a < 3; a++) {
            ctx.beginPath();
            ctx.moveTo(-arm, 0);
            ctx.lineTo(arm, 0);
            ctx.stroke();
            ctx.rotate(Math.PI / 3);
          }
        } else {
          ctx.fillStyle = `rgb(${flakeColor})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      this._snowRaf = requestAnimationFrame(step);
    };

    this._snowRaf = requestAnimationFrame(step);
  }

  _stopSnowLoop() {
    if (this._snowRaf) {
      cancelAnimationFrame(this._snowRaf);
      this._snowRaf = 0;
    }
    if (this._snowCanvas) {
      this._snowCanvas.classList.remove('is-running');
      if (this._snowCtx) {
        this._snowCtx.clearRect(0, 0, this._snowCanvas.width, this._snowCanvas.height);
      }
    }
  }

  _scheduleAmbientSleigh() {
    window.clearInterval(this._sleighTimer);
    // Calm, rare ambient sleigh glide (~12 min check) when desktop is visible & cozy
    this._sleighTimer = window.setInterval(() => {
      if (document.hidden) return;
      if (!isSnowActive()) return;
      if (settingsManager.get('studyMode')) return;
      if (document.body.classList.contains('os-window-maximized') || document.body.classList.contains('auth-gated')) return;
      const cd = getChristmasCountdown();
      // More likely on Christmas Eve / Day, rare & magical on other December nights
      const chance = (cd.isChristmasEve || cd.isChristmasDay) ? 0.55 : 0.28;
      if (Math.random() < chance) {
        this._launchSleigh();
      }
    }, 11 * 60 * 1000);
  }

  _launchSleigh() {
    if (!this._desktopRoot || !isHolidayEnabled()) return;
    if (settingsManager.get('reducedMotion') || settingsManager.get('potatoMode')) return;
    if (this._sleighEl?.isConnected) return;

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
      this._spawnFlurry(1.5);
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
      this._sleighEl = null;
    });

    btn.addEventListener('animationend', () => {
      btn.remove();
      if (this._sleighEl === btn) this._sleighEl = null;
    });

    this._desktopRoot.appendChild(btn);
    this._sleighEl = btn;
    requestAnimationFrame(() => btn.classList.add('is-flying'));
  }

  _handleResize() {
    if (isSnowActive()) this._resizeSnowCanvas();
    this._layoutLights();
  }

  _handlePointerMove(e) {
    const w = window.innerWidth || 1;
    const norm = (e.clientX / w) * 2 - 1; // -1..1
    this._targetWind = norm * 1.15;
  }

  _handleVisibility() {
    if (document.hidden) {
      this._stopSnowLoop();
    } else {
      this._syncAll();
    }
  }

  _syncAll() {
    const mode = document.documentElement.dataset.shellMode;
    const isTouch = mode === 'phone' || mode === 'tablet';

    const isMaximized = document.body.classList.contains('os-window-maximized');

    if (!isTouch && !isMaximized && isSnowActive() && !document.hidden) {
      this._startSnowLoop();
    } else {
      this._stopSnowLoop();
    }

    if (!isTouch && isFairyLightsActive()) {
      this._layoutLights();
    } else if (this._lightsEl) {
      this._lightsEl.classList.remove('is-visible');
    }
  }

  destroy() {
    this._stopSnowLoop();
    window.clearInterval(this._sleighTimer);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointerMove);
    document.removeEventListener('visibilitychange', this._onVisibility);
    for (const u of this._unsubs) u();
    this._unsubs = [];
    this._snowCanvas?.remove();
    this._lightsEl?.remove();
    this._sleighEl?.remove();
    this._snowCanvas = null;
    this._snowCtx = null;
    this._lightsEl = null;
    this._sleighEl = null;
    this._mounted = false;
  }
}

const holidayAtmosphere = new HolidayAtmosphereController();
export default holidayAtmosphere;

/* ============================================================================
 *  Winter Lounge Top-Bar Trigger & Popover
 * ============================================================================ */

function _isCountdownWidgetPinned() {
  const list = settingsManager.get('desktopWidgets');
  return Array.isArray(list) && list.some((w) => w.type === 'christmas-countdown');
}

function _toggleCountdownWidget() {
  const current = Array.isArray(settingsManager.get('desktopWidgets'))
    ? [...settingsManager.get('desktopWidgets')]
    : [];
  const existingIdx = current.findIndex((w) => w.type === 'christmas-countdown');
  if (existingIdx >= 0) {
    current.splice(existingIdx, 1);
    settingsManager.set('desktopWidgets', current);
    return false;
  }
  current.push({
    id: `w-christmas-${Date.now()}`,
    type: 'christmas-countdown',
    size: 'md',
    col: -4,
    row: 0,
    x: -400,
    y: 52,
    config: {}
  });
  settingsManager.set('desktopWidgets', current);
  return true;
}

export function mountHolidayTrigger(containerEl) {
  if (!containerEl) return () => {};

  const btn = document.createElement('span');
  btn.className = 'vault-topbar__holiday-btn';
  btn.setAttribute('role', 'button');
  btn.setAttribute('tabindex', '0');
  btn.setAttribute('aria-label', 'Winter Lounge');

  const popover = document.createElement('div');
  popover.className = 'vault-holiday-popover';
  popover.setAttribute('role', 'dialog');
  popover.setAttribute('aria-label', 'VaultOS Winter Lounge');
  document.body.appendChild(popover);

  let isOpen = false;
  let tickTimer = 0;

  const syncTrigger = () => {
    const season = isHolidaySeason();
    btn.style.display = season ? '' : 'none';
    if (!season) {
      closePopover();
      return;
    }

    const enabled = isHolidayEnabled();
    const cd = getChristmasCountdown();
    btn.classList.toggle('is-muted', !enabled);
    btn.classList.toggle('is-active', isOpen);

    const dayLabel = cd.isChristmasDay
      ? 'Dec 25'
      : cd.isChristmasEve
      ? 'Eve'
      : `${cd.days}d`;

    const daysSpan = document.createElement('span');
    daysSpan.className = 'vault-topbar__holiday-days';
    daysSpan.textContent = dayLabel;

    btn.replaceChildren(createUiIconEl('snowflake', { size: 13 }), daysSpan);
    btn.title = enabled
      ? `Winter Lounge · ${cd.subtitle}`
      : 'Winter Lounge (Holiday Mode paused — click to enable)';
  };

  const renderPopover = () => {
    const enabled = isHolidayEnabled();
    const snowOn = settingsManager.get('holidaySnowEnabled') !== false;
    const lightsOn = settingsManager.get('holidayLightsEnabled') !== false;
    const cd = getChristmasCountdown();
    const hearthPlaying = Boolean(musicEngine.isCozyHearthActive?.());
    const widgetPinned = _isCountdownWidgetPinned();

    const pad = (n) => String(n).padStart(2, '0');
    const countdownHero = cd.isChristmasDay
      ? `
        <div class="vh-pop-countdown">
          <div style="font-size:17px;font-weight:800;color:#fef3c7;letter-spacing:-0.02em;">Merry Christmas</div>
          <div class="vh-pop-cd-sub">
            <span>${cd.subtitle}</span>
            <span>100%</span>
          </div>
          <div class="vh-progress-track"><div class="vh-progress-fill" style="width:100%;"></div></div>
        </div>
      `
      : `
        <div class="vh-pop-countdown">
          <div class="vh-pop-cd-grid">
            <div class="vh-pop-cd-cell">
              <span class="vh-pop-cd-val" data-vh-d>${cd.days}</span>
              <span class="vh-pop-cd-lbl">Days</span>
            </div>
            <div class="vh-pop-cd-cell">
              <span class="vh-pop-cd-val" data-vh-h>${pad(cd.hours)}</span>
              <span class="vh-pop-cd-lbl">Hours</span>
            </div>
            <div class="vh-pop-cd-cell">
              <span class="vh-pop-cd-val" data-vh-m>${pad(cd.minutes)}</span>
              <span class="vh-pop-cd-lbl">Min</span>
            </div>
            <div class="vh-pop-cd-cell">
              <span class="vh-pop-cd-val" data-vh-s>${pad(cd.seconds)}</span>
              <span class="vh-pop-cd-lbl">Sec</span>
            </div>
          </div>
          <div class="vh-pop-cd-sub">
            <span>${cd.subtitle}</span>
            <span>${Math.round(cd.progressPct)}%</span>
          </div>
          <div class="vh-progress-track"><div class="vh-progress-fill" style="width:${cd.progressPct}%;"></div></div>
        </div>
      `;

    popover.innerHTML = `
      <div class="vh-pop-head">
        <span class="vh-pop-brand">
          ${getUiIconSvg('snowflake', { size: 15 })}
          <span>Winter Lounge</span>
        </span>
        <span class="vh-pop-badge">${cd.badge}</span>
      </div>

      ${countdownHero}

      <button type="button" class="vh-hearth-btn ${hearthPlaying ? 'is-playing' : ''}" id="vh-hearth-toggle">
        <span class="vh-hearth-left">
          <span class="vh-hearth-icon">${getUiIconSvg('flame', { size: 16 })}</span>
          <span>
            <span class="vh-hearth-title">Cozy Hearth Mode</span>
            <span class="vh-hearth-sub">${hearthPlaying ? 'Winter Hearth Lofi + Fireplace playing' : 'Winter Hearth Lofi + crackling fireplace'}</span>
          </span>
        </span>
        <span class="vh-hearth-pill">${hearthPlaying ? 'PLAYING' : 'START'}</span>
      </button>

      <div class="vh-toggle-grid">
        <button type="button" class="vh-tile-btn ${enabled ? 'active' : ''}" id="vh-master-toggle" title="Toggle all December holiday visuals">
          ${getUiIconSvg('tree-pine', { size: 16 })}
          <span class="vh-tile-btn__lbl">Holiday</span>
          <span class="vh-tile-btn__sub">${enabled ? 'On' : 'Paused'}</span>
        </button>
        <button type="button" class="vh-tile-btn ${enabled && snowOn ? 'active' : ''}" id="vh-snow-toggle" title="Toggle gentle desktop snowfall">
          ${getUiIconSvg('snowflake', { size: 16 })}
          <span class="vh-tile-btn__lbl">Snowfall</span>
          <span class="vh-tile-btn__sub">${snowOn ? 'On' : 'Off'}</span>
        </button>
        <button type="button" class="vh-tile-btn ${enabled && lightsOn ? 'active' : ''}" id="vh-lights-toggle" title="Toggle top-bar fairy string lights">
          ${getUiIconSvg('sparkles', { size: 16 })}
          <span class="vh-tile-btn__lbl">Lights</span>
          <span class="vh-tile-btn__sub">${lightsOn ? 'On' : 'Off'}</span>
        </button>
      </div>

      <div class="vh-pop-actions">
        <button type="button" class="vh-action-btn" id="vh-pin-widget">
          ${getUiIconSvg('gift', { size: 13 })}
          <span>${widgetPinned ? 'Unpin Widget' : 'Pin Countdown'}</span>
        </button>
        <button type="button" class="vh-action-btn" id="vh-flurry-btn">
          ${getUiIconSvg('snowflake', { size: 13 })}
          <span>Snow Flurry</span>
        </button>
      </div>
    `;

    popover.querySelector('#vh-hearth-toggle')?.addEventListener('click', () => {
      const next = musicEngine.toggleCozyHearthPreset?.();
      soundEngine.playHolidayChime?.(next ? 4 : 1);
      renderPopover();
    });

    popover.querySelector('#vh-master-toggle')?.addEventListener('click', () => {
      const next = !Boolean(settingsManager.get('holidayModeEnabled') !== false);
      settingsManager.set('holidayModeEnabled', next);
      soundEngine.playToggle(next);
      renderPopover();
    });

    popover.querySelector('#vh-snow-toggle')?.addEventListener('click', () => {
      const next = !(settingsManager.get('holidaySnowEnabled') !== false);
      if (next && settingsManager.get('holidayModeEnabled') === false) {
        settingsManager.set('holidayModeEnabled', true);
      }
      settingsManager.set('holidaySnowEnabled', next);
      soundEngine.playToggle(next);
      renderPopover();
    });

    popover.querySelector('#vh-lights-toggle')?.addEventListener('click', () => {
      const next = !(settingsManager.get('holidayLightsEnabled') !== false);
      if (next && settingsManager.get('holidayModeEnabled') === false) {
        settingsManager.set('holidayModeEnabled', true);
      }
      settingsManager.set('holidayLightsEnabled', next);
      soundEngine.playToggle(next);
      renderPopover();
    });

    popover.querySelector('#vh-pin-widget')?.addEventListener('click', () => {
      const pinned = _toggleCountdownWidget();
      soundEngine.playHolidayChime?.(pinned ? 5 : 2);
      notificationManager.notify({
        title: pinned ? 'Christmas Countdown Pinned' : 'Christmas Countdown Removed',
        message: pinned
          ? 'Added to your desktop grid. Drag or resize it anytime via Edit Widgets.'
          : 'You can re-add it anytime from Winter Lounge or the Widget Gallery.',
        type: 'info',
        duration: 2800
      });
      renderPopover();
    });

    popover.querySelector('#vh-flurry-btn')?.addEventListener('click', () => {
      if (settingsManager.get('holidayModeEnabled') === false) {
        settingsManager.set('holidayModeEnabled', true);
      }
      if (settingsManager.get('holidaySnowEnabled') === false) {
        settingsManager.set('holidaySnowEnabled', true);
      }
      soundEngine.playHolidayChime?.(7);
      holidayManager.triggerSnowFlurry(1.3);
    });
  };

  const updateTickingDigits = () => {
    if (!isOpen) return;
    const cd = getChristmasCountdown();
    const pad = (n) => String(n).padStart(2, '0');
    const dEl = popover.querySelector('[data-vh-d]');
    const hEl = popover.querySelector('[data-vh-h]');
    const mEl = popover.querySelector('[data-vh-m]');
    const sEl = popover.querySelector('[data-vh-s]');
    if (dEl) dEl.textContent = String(cd.days);
    if (hEl) hEl.textContent = pad(cd.hours);
    if (mEl) mEl.textContent = pad(cd.minutes);
    if (sEl) sEl.textContent = pad(cd.seconds);
  };

  const openPopover = () => {
    isOpen = true;
    renderPopover();
    popover.classList.add('open');
    syncTrigger();
    if (typeof tickTimer === 'function') tickTimer();
    tickTimer = ticker.onSecond(updateTickingDigits);
    soundEngine.playClick();
  };

  const closePopover = () => {
    if (!isOpen) return;
    isOpen = false;
    popover.classList.remove('open');
    if (typeof tickTimer === 'function') tickTimer();
    tickTimer = 0;
    syncTrigger();
  };

  const togglePopover = () => {
    if (isOpen) closePopover();
    else openPopover();
  };

  btn.addEventListener('click', togglePopover);
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      togglePopover();
    }
  });

  const onOutsidePointer = (e) => {
    if (isOpen && !popover.contains(e.target) && !btn.contains(e.target)) {
      closePopover();
    }
  };
  const onEsc = (e) => {
    if (e.key === 'Escape' && isOpen) closePopover();
  };

  document.addEventListener('pointerdown', onOutsidePointer);
  document.addEventListener('keydown', onEsc);

  const unsubs = [
    store.on('holiday:changed', () => {
      syncTrigger();
      if (isOpen) renderPopover();
    }),
    store.on('settings:changed', ({ key }) => {
      if (key === 'desktopWidgets' || key === null) {
        if (isOpen) renderPopover();
      }
    }),
    musicEngine.subscribe(() => {
      if (isOpen) renderPopover();
    })
  ];

  // Refresh topbar day pill every minute
  const stopPillTimer = ticker.onMinute(syncTrigger);

  containerEl.appendChild(btn);
  syncTrigger();

  return () => {
    if (typeof tickTimer === 'function') tickTimer();
    stopPillTimer();
    document.removeEventListener('pointerdown', onOutsidePointer);
    document.removeEventListener('keydown', onEsc);
    for (const u of unsubs) u();
    btn.remove();
    popover.remove();
  };
}
