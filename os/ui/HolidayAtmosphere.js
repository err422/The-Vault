/**
 * ============================================================================
 *  HolidayAtmosphere.js — Cozy December Snowfall, Fairy Lights & Winter Lounge
 * ============================================================================
 *  Thin coordinator composing the focused holiday sub-modules:
 *    - ./holiday/snowEngine.js        (depth-layered canvas snowfall)
 *    - ./holiday/lightsAndSleigh.js   (catenary fairy string lights & sleigh)
 *    - ./holiday/loungePopover.js     (top-bar Winter Lounge trigger & popover)
 * ============================================================================
 */

import store from '../core/Store.js';
import holidayManager, {
  isSnowActive,
  isFairyLightsActive
} from '../core/HolidayManager.js';
import { createSnowEngine } from './holiday/snowEngine.js';
import { createLightsAndSleigh } from './holiday/lightsAndSleigh.js';
import { mountHolidayTrigger } from './holiday/loungePopover.js';

class HolidayAtmosphereController {
  constructor() {
    this._desktopRoot = null;
    this._snow = null;
    this._lights = null;
    this._unsubs = [];
    this._mounted = false;

    this._onResize = this._handleResize.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onVisibility = this._handleVisibility.bind(this);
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

    this._snow = createSnowEngine({ desktopRoot });
    this._lights = createLightsAndSleigh({
      desktopRoot,
      onFlurry: (intensity) => this._snow?.spawnFlurry(intensity)
    });

    window.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibility);

    this._unsubs.push(store.on('holiday:changed', () => this._syncAll()));
    this._unsubs.push(store.on('holiday:flurry', ({ intensity = 1 } = {}) => this._snow?.spawnFlurry(intensity)));
    this._unsubs.push(store.on('holiday:sleigh', () => this._lights?.launchSleigh()));
    this._unsubs.push(store.on('shell:modeChanged', () => this._syncAll()));
    this._unsubs.push(store.on('touch:layoutChanged', () => this._syncAll()));
    this._unsubs.push(store.on('window:stateChanged', () => this._syncAll()));
    this._unsubs.push(store.on('window:closed', () => this._syncAll()));

    if (typeof MutationObserver !== 'undefined') {
      this._bodyObserver = new MutationObserver(() => this._syncAll());
      this._bodyObserver.observe(document.body, {
        attributes: true,
        attributeFilter: ['class']
      });
    }

    this._syncAll();
    this._lights.scheduleAmbientSleigh();
  }

  _handleResize() {
    if (isSnowActive()) this._snow?.resize();
    this._lights?.layoutLights();
  }

  _handlePointerMove(e) {
    this._snow?.setPointerX(e.clientX);
  }

  _handleVisibility() {
    if (document.hidden) {
      this._snow?.stop();
    } else {
      this._syncAll();
    }
  }

  _syncAll() {
    const isLocked = document.body.classList.contains('auth-gated');
    const isMaximized = document.body.classList.contains('os-window-maximized') || document.body.classList.contains('os-game-active');
    const isTouchAppOpen = document.body.classList.contains('vault-touch-app-active');
    const isCovered = !isLocked && (isMaximized || isTouchAppOpen);

    if (!isCovered && isSnowActive() && !document.hidden) {
      this._snow?.start();
    } else {
      this._snow?.stop();
    }

    if (!isLocked && !isMaximized && !isTouchAppOpen && isFairyLightsActive()) {
      this._lights?.layoutLights();
    } else {
      this._lights?.hideLights();
    }
  }

  destroy() {
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointerMove);
    document.removeEventListener('visibilitychange', this._onVisibility);
    if (this._bodyObserver) {
      this._bodyObserver.disconnect();
      this._bodyObserver = null;
    }
    for (const u of this._unsubs) u();
    this._unsubs = [];
    this._snow?.destroy();
    this._lights?.destroy();
    this._snow = null;
    this._lights = null;
    this._desktopRoot = null;
    this._mounted = false;
  }
}

const holidayAtmosphere = new HolidayAtmosphereController();
export default holidayAtmosphere;
export { mountHolidayTrigger };
