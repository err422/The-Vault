/**
 * ============================================================================
 *  OnboardingTour.js — Backwards-Compatible Facade for OnboardingEngine
 * ============================================================================
 *  Delegates directly to the unified Firebase-synced OnboardingEngine so any
 *  caller invoking `OnboardingTour.init()` or `OnboardingTour.resetAndShow()`
 *  automatically gets the form-factor-aware Desktop or Mobile/iPadOS flow.
 * ============================================================================
 * @module os/ui/OnboardingTour
 */

import onboardingEngine from './OnboardingEngine.js';

export const OnboardingTour = {
  init(force = false) {
    if (force) {
      onboardingEngine.replayCurrentDevice();
    } else {
      onboardingEngine.checkAndRun();
    }
  },

  resetAndShow() {
    onboardingEngine.replayCurrentDevice();
  }
};

export default OnboardingTour;
