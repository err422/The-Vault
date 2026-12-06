/**
 * ============================================================================
 *  2AM DEV JOURNAL — OnboardingTour.js (Overall VaultOS Spotlight Tour)
 *  What this does: Interactive spotlight walkthrough pointing straight at
 *  real live VaultOS UI elements — Top Bar, Control Center, Lock Screen,
 *  Auto-Hiding Dock (auto-peeked during its step!), Desktop Icons, Games,
 *  Vault Browser, and Settings/Terminal.
 *
 *  Auto-starts once per browser (`vaultos_onboarded_v4`) with an easy Skip
 *  button, and can be replayed anytime from Settings -> System & Startup.
 * ============================================================================
 * @module os/ui/OnboardingTour
 */

import store from '../core/Store.js';
import { runSpotlightTour } from './SpotlightTourEngine.js';

const STORAGE_KEY = 'vaultos_onboarded_v4';

const OS_TOUR_STEPS = [
  {
    selector: '.vault-topbar__logo',
    icon: 'vault-logo',
    title: 'Top Bar & Vault Launcher',
    description: 'Click the Vault emblem (or press Alt+Space) to pop open the Start Launcher and jump straight into any app.',
    quip: 'Think of this corner as mission control. Minus the NASA budget.',
    padding: 6
  },
  {
    selector: '.vault-topbar__control-center-trigger',
    icon: 'sliders',
    title: 'Control Center & Instant Lock',
    description: 'Toggle Dark, Light, or AMOLED themes, cycle accents, dim Brightness, warm up Night Light, mute UI sounds, or hit the Lock icon (Alt+L) anytime.',
    quip: 'Zero fake sliders here. Every switch actually pulls real wires.',
    padding: 6
  },
  {
    selector: '.vault-dock',
    icon: 'layout',
    title: 'Floating Dock',
    description: 'Your dock auto-hides to maximize screen space and peeks when you hover the bottom edge. Prefer it always visible? Flip Dock Auto-Hide off in Settings.',
    quip: 'We temporarily lured it out of hiding just so you could say hi.',
    placement: 'top',
    padding: 8,
    delayMeasureMs: 220,
    beforeStep: () => {
      store.emit('dock:forceVisible', true);
      return () => store.emit('dock:forceVisible', false);
    }
  },
  {
    selector: '.vault-desktop-icons',
    icon: 'monitor',
    title: 'Desktop Icons & Window Snapping',
    description: 'Resize icons in Settings, toggle freeform placement or Tidy Up columns, and snap any focused window using screen edges or Alt+Left / Right / Up / Down.',
    quip: 'Freeform icon chaos is now officially supported. We will not judge.',
    padding: 10
  },
  {
    getTarget: () => document.querySelector('.vault-desktop-icon[data-app-id="games"]') || document.querySelector('.vault-dock__item[data-app-id="games"]'),
    icon: 'games',
    title: 'Games Library, Live Search & Favorites',
    description: 'Open Games and hit the "/" key to jump straight to live search, star your favorites to sync them to your account, or roll the Random Game button.',
    quip: 'Yes, the search bar works now. You can put the pitchforks away.',
    padding: 8
  },
  {
    getTarget: () => document.querySelector('.vault-desktop-icon[data-app-id="browser"]') || document.querySelector('.vault-dock__item[data-app-id="browser"]'),
    icon: 'browser',
    title: 'Vault Browser',
    description: 'Multi-tab browsing with Scramjet Proxy and Direct modes, backup proxy switching, and 1-click Pin to Desktop. It has its own spotlight tour the first time you open it.',
    quip: 'A browser inside a browser. Inception, except cooler.',
    padding: 8
  },
  {
    getTarget: () => document.querySelector('.vault-desktop-icon[data-app-id="settings"]') || document.querySelector('.vault-dock__item[data-app-id="settings"]'),
    icon: 'settings',
    title: 'Settings, Stealth & Terminal',
    description: 'Open Settings for Starfield Studio, Potato Mode, Tab Cloaking, Panic Key redirects, and JSON backups — or open Terminal to run commands like help and neofetch.',
    quip: 'You are officially cleared for takeoff. Go break a high score.',
    padding: 8
  }
];

export const OnboardingTour = {
  init(force = false) {
    try {
      if (!force && localStorage.getItem(STORAGE_KEY) === 'true') return;
    } catch (error) {
      console.warn('[OnboardingTour] localStorage unavailable:', error);
    }

    // Never launch behind the lock screen or Setup Wizard
    const authOverlay = document.getElementById('auth-required-overlay');
    const setupOverlay = document.getElementById('vault-first-run-setup');
    if (!force && ((authOverlay && authOverlay.classList.contains('visible')) || setupOverlay)) {
      return;
    }

    this.mount();
  },

  mount() {
    runSpotlightTour({
      id: 'vault-onboarding-spotlight',
      tourLabel: 'VaultOS Tour',
      steps: OS_TOUR_STEPS,
      onFinish: () => {
        try { localStorage.setItem(STORAGE_KEY, 'true'); } catch {}
      }
    });
  },

  resetAndShow() {
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
    this.init(true);
  }
};

export default OnboardingTour;
