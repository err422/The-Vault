/**
 * ============================================================================
 *  OnboardingEngine.js — Unified Firebase-Synced Onboarding Coordinator
 * ============================================================================
 *  Coordinates the complete VaultOS 3.8.0 onboarding lifecycle across:
 *    - Desktop (`desktop` bucket): Frosted obsidian setup cards -> 6-step
 *      live spotlight tour -> "You're All Set" finish screen (+ Join Discord).
 *    - Mobile & iPadOS (`mobile` bucket): iOS-style swipeable setup cards ->
 *      Touch gesture coach marks (+ automatic iPad Split View / Slide Over
 *      step on tablets) -> Finish sheet (+ Join Discord).
 *    - Guests: Skips setup cards -> runs device-matched live tour -> ends with
 *      a gentle optional Sign-In card explaining cross-device & multi-URL sync.
 *    - Skip-Reminder Policy: Skipping once stores `skippedCount: 1` in Firebase
 *      and reminds the user once on next login; skipping the reminder marks
 *      that device bucket permanently complete (`version: ONBOARDING_VERSION`).
 *    - Cross-Device Handoff: Finishing on PC skips Identity re-entry when
 *      logging in on Phone/iPad (and vice versa).
 * ============================================================================
 * @module os/ui/OnboardingEngine
 */

import store from '../core/Store.js';
import deviceModeManager from '../core/DeviceModeManager.js';
import soundEngine from '../core/SoundEngine.js';
import notificationManager from '../core/NotificationManager.js';
import firebaseSync from '../services/FirebaseSync.js';
import { VAULTOS_VERSION_LABEL, ONBOARDING_VERSION } from '../core/Version.js';
import setupWizard from './SetupWizard.js';
import { showMobileSetupCards } from './MobileOnboarding.js';
import { runSpotlightTour, cancelActiveSpotlightTour } from './SpotlightTourEngine.js';
import { getUiIconSvg } from './IconRegistry.js';

const DISCORD_INVITE_URL = 'https://discord.gg/Gd3UAGHhn';
const FINISH_STYLE_ID = 'vault-onboarding-finish-styles';
const GUEST_TOUR_STORAGE_KEY = 'vaultos_guest_tour_seen_v2';

function _sessionSkipKey(bucket) {
  return `vaultos_onboarding_skipped_session_${bucket}`;
}

function _injectFinishStyles() {
  if (document.getElementById(FINISH_STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = FINISH_STYLE_ID;
  s.textContent = `
    #vault-onboarding-finish {
      position: fixed;
      inset: 0;
      z-index: 999996;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: max(18px, env(safe-area-inset-top, 18px)) 16px max(18px, env(safe-area-inset-bottom, 18px));
      background: rgba(6, 6, 12, 0.56);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      font-family: var(--vault-font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
      color: var(--vault-text-primary, #f4f4f7);
    }
    #vault-onboarding-finish * { box-sizing: border-box; }
    .vof-card {
      width: min(460px, 100%);
      border-radius: 20px;
      border: 1px solid var(--vault-border-default, rgba(255, 255, 255, 0.14));
      background: var(--vault-popover-bg, rgba(14, 14, 22, 0.96));
      box-shadow: 0 28px 80px rgba(0, 0, 0, 0.72);
      overflow: hidden;
      animation: vof-in 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes vof-in {
      from { opacity: 0; transform: translateY(10px) scale(0.98); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .vof-body {
      padding: 22px 22px 18px;
    }
    .vof-meta {
      font-size: 12px;
      font-weight: 600;
      color: var(--vault-accent-light, #c4b5fd);
      margin-bottom: 10px;
      font-variant-numeric: tabular-nums;
    }
    .vof-head-row {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 10px;
    }
    .vof-check {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      background: rgba(74, 222, 128, 0.14);
      border: 1px solid rgba(74, 222, 128, 0.34);
      color: #4ade80;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .vof-title {
      margin: 0;
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -0.02em;
      text-wrap: balance;
      color: #ffffff;
    }
    .vof-sub {
      margin: 0 0 14px;
      font-size: 13.5px;
      line-height: 1.5;
      color: var(--vault-text-secondary, #b8b8cc);
    }
    .vof-quip {
      margin: 0 0 14px;
      padding: 9px 12px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
      font-size: 12px;
      line-height: 1.45;
      color: var(--vault-accent-light, #c4b5fd);
    }
    .vof-panel {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 13px;
      border-radius: 12px;
      margin-bottom: 10px;
    }
    .vof-panel--sync {
      background: rgba(139, 92, 246, 0.13);
      border: 1px solid rgba(139, 92, 246, 0.3);
    }
    .vof-panel--discord {
      background: linear-gradient(135deg, rgba(88, 101, 242, 0.16), rgba(139, 92, 246, 0.1));
      border: 1px solid rgba(129, 140, 248, 0.32);
    }
    .vof-panel-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .vof-panel-ico {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .vof-panel-ico--sync {
      background: rgba(139, 92, 246, 0.24);
      color: #ddd6fe;
    }
    .vof-panel-ico--discord {
      background: #5865F2;
      color: #ffffff;
    }
    .vof-panel-title {
      font-size: 13px;
      font-weight: 700;
      color: #ffffff;
    }
    .vof-panel-desc {
      font-size: 11.5px;
      line-height: 1.38;
      color: var(--vault-text-secondary, #b8b8cc);
      margin-top: 2px;
    }
    .vof-mini-btn {
      min-height: 38px;
      padding: 0 13px;
      border-radius: 9px;
      border: none;
      font-size: 12px;
      font-weight: 650;
      font-family: inherit;
      cursor: pointer;
      white-space: nowrap;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }
    .vof-mini-btn--discord {
      background: #5865F2;
      color: #ffffff;
    }
    .vof-mini-btn--discord:hover { background: #4752c4; }
    .vof-mini-btn--sync {
      background: rgba(255, 255, 255, 0.12);
      color: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.18);
    }
    .vof-mini-btn--sync:hover { background: rgba(255, 255, 255, 0.2); }

    .vof-foot {
      padding: 14px 22px 18px;
      border-top: 1px solid var(--vault-border-subtle, rgba(255, 255, 255, 0.08));
      background: rgba(255, 255, 255, 0.02);
    }
    .vof-primary-btn {
      width: 100%;
      min-height: 46px;
      border-radius: 12px;
      border: none;
      background: var(--vault-accent-primary, #8b5cf6);
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
      font-family: inherit;
      cursor: pointer;
      transition: filter 140ms ease, transform 120ms ease;
    }
    .vof-primary-btn:hover { filter: brightness(1.08); }
    .vof-primary-btn:active { transform: scale(0.99); }
  `;
  document.head.appendChild(s);
}

function _buildDesktopTourSteps() {
  return [
    {
      selector: '.vault-topbar__logo',
      icon: 'vault-logo',
      title: 'Top Bar & Vault Launcher',
      description: 'Click the Vault emblem or press Alt+Space anytime to open the Start Launcher and jump straight into any installed app.',
      quip: 'Mission control for your whole desktop—minus the NASA funding.',
      padding: 6
    },
    {
      selector: '.vault-topbar__control-center-trigger',
      icon: 'sliders',
      title: 'Control Center, Study Mode & Lock',
      description: 'Flip Dark/Light/AMOLED themes, toggle one-click Study Mode to hide entertainment hubs during class, or press Alt+L to lock instantly.',
      quip: 'Every slider here pulls real wires. Zero placebo buttons allowed.',
      padding: 6
    },
    {
      selector: '.vault-dock',
      icon: 'layout',
      title: 'Auto-Hiding Dock & Window Snapping',
      description: 'Hover the bottom edge to peek your floating dock, or snap any focused window to halves and quadrants with Alt+Arrow keys.',
      quip: 'We temporarily lured the dock out of hiding just so you could meet it.',
      placement: 'top',
      padding: 8,
      delayMeasureMs: 220,
      beforeStep: () => {
        store.emit('dock:forceVisible', true);
        return () => store.emit('dock:forceVisible', false);
      }
    },
    {
      getTarget: () =>
        document.querySelector('.vault-desktop-icon[data-app-id="app-store"]') ||
        document.querySelector('.vault-dock__item[data-app-id="app-store"]') ||
        document.querySelector('.vault-desktop-icons'),
      icon: 'app-store',
      title: 'Vault App Store & Education Suite',
      description: 'Install offline study tools (VaultCards, GradeLab, ScienceLab, EssayForge, BitLab), Vault Originals, or wrap any website as a custom desktop app.',
      quip: '100% offline study apps with zero AI nagware. Teachers will be suspiciously impressed.',
      padding: 8
    },
    {
      getTarget: () =>
        document.querySelector('.vault-desktop-icon[data-app-id="browser"]') ||
        document.querySelector('.vault-dock__item[data-app-id="browser"]'),
      icon: 'browser',
      title: 'Vault Browser & Bell Schedule',
      description: 'Browse in multi-tab windows with Private Mode, Compatibility View, 1-click Pin to Desktop, and the built-in Bell Schedule countdown.',
      quip: 'A browser inside a browser. Yes, we still support your 14-tab habit.',
      padding: 8
    },
    {
      getTarget: () =>
        document.querySelector('.vault-desktop-icon[data-app-id="ugs-hub"]') ||
        document.querySelector('.vault-desktop-icon[data-app-id="vault-hub"]') ||
        document.querySelector('.vault-desktop-icon[data-app-id="settings"]') ||
        document.querySelector('.vault-dock__item[data-app-id="settings"]'),
      icon: 'sparkles',
      title: 'UGS Hub, Vault Hub & Hold-Esc Fullscreen',
      description: 'Explore Vault Hub and UGS Hub anytime, and remember: hold Esc for ~1.2s to leave fullscreen so quick Esc taps stay inside your apps.',
      quip: 'No more accidentally ditching fullscreen when you just wanted to pause.',
      padding: 8
    }
  ];
}

function _buildMobileTourSteps({ isTablet = false } = {}) {
  const steps = [
    {
      selector: '.vts-statusbar',
      icon: 'sliders',
      title: 'Pull Down for Control Center & Alerts',
      description: 'Swipe down from the top-right status bar for Control Center (themes, brightness, Study Mode, music) or top-left for your Notification Shade.',
      gesture: 'swipe-down',
      gestureHint: 'Pull down top-right for Control Center · top-left for Notifications',
      quip: 'Just like your real phone—except we actually let you customize it.',
      padding: 6
    },
    {
      selector: '.vts-homebar',
      icon: 'layout',
      title: 'Home Bar & App Switcher',
      description: 'Tap or swipe up the bottom bar to return Home anytime. Swipe up and hold (or tap the switcher button) to jump between open apps.',
      gesture: 'swipe-up',
      gestureHint: 'Swipe up for Home · Swipe up & hold for App Switcher',
      quip: 'Your thumb already knows this move. Muscle memory finally pays off.',
      padding: 8
    },
    {
      getTarget: () =>
        document.querySelector('.vts-search-pill') ||
        document.querySelector('.vts-home'),
      icon: 'search',
      title: 'Spotlight Search on Home',
      description: 'Tap the Search bar or pull down on the Home Screen to search apps, system settings, and virtual files in one stroke.',
      gesture: 'swipe-down',
      gestureHint: 'Pull down on Home Screen to open Spotlight Search',
      quip: 'Faster than scrolling past three pages of icons pretending you know where Notes went.',
      padding: 8
    },
    {
      getTarget: () =>
        document.querySelector('.vts-widgets-deck') ||
        document.querySelector('.vts-app-grid'),
      icon: 'grid',
      title: 'Long-Press to Edit Widgets & Icons',
      description: 'Press and hold any home widget or icon area to rearrange or remove items. Mobile layouts stay synced separately from your desktop.',
      gesture: 'long-press',
      gestureHint: 'Press & hold widgets or icons to rearrange your layout',
      quip: 'Go wild—your PC desktop is safely insulated from your phone chaos.',
      padding: 8
    }
  ];

  if (isTablet) {
    steps.push({
      getTarget: () =>
        document.querySelector('.vts-dock') ||
        document.querySelector('.vts-home'),
      icon: 'layers',
      title: 'iPadOS Split View & Slide Over',
      description: 'Tap the top multitasking pill inside any open app window to run two apps side-by-side in 50/50 Split View with a draggable divider, or float a Slide Over panel.',
      gesture: 'split-view',
      gestureHint: 'Tap an app’s top pill bar for Split View or Slide Over',
      quip: 'Notes on the left, Vault Browser on the right. Peak productivity achieved.',
      padding: 8
    });
  }

  return steps;
}

class OnboardingEngine {
  constructor() {
    this._running = false;
    this._shellListenerBound = false;
  }

  _bindShellWatcher() {
    if (this._shellListenerBound) return;
    this._shellListenerBound = true;
    store.on('shell:modeChanged', () => {
      // Tear down any active overlay cleanly if shell form factor changes dynamically
      if (this._running) {
        this.dismissActive();
      }
    });
  }

  dismissActive() {
    document.getElementById('vault-first-run-setup')?.remove();
    document.getElementById('vault-mobile-onboarding')?.remove();
    document.getElementById('vault-onboarding-finish')?.remove();
    cancelActiveSpotlightTour();
    this._running = false;
  }

  _isBlockedByAuthGate() {
    const authOverlay = document.getElementById('auth-required-overlay');
    if (!authOverlay) return false;
    if (authOverlay.classList.contains('visible')) return true;
    return authOverlay.style.display && authOverlay.style.display !== 'none';
  }

  /**
   * Main boot/login entry point. Decides whether to run onboarding for the
   * active device bucket (`desktop` or `mobile`) using Firebase state.
   */
  async checkAndRun({ user = null, forceGuestCheck = false, force = false } = {}) {
    this._bindShellWatcher();
    if (this._running && !force) return;
    if (!force && this._isBlockedByAuthGate()) return;

    const activeUser = user || window.AuthCore?.currentUser || null;
    const bucket = deviceModeManager.getDeviceBucket();
    const isTablet = deviceModeManager.isTablet();

    // ── GUEST FLOW: Skip setup cards -> short device-matched tour + sync prompt ──
    if (!activeUser?.uid) {
      if (!force) {
        const guestAllowed = forceGuestCheck || window.AuthCore?.currentGuest === true;
        if (!guestAllowed) return;
        try {
          if (localStorage.getItem(`${GUEST_TOUR_STORAGE_KEY}_${bucket}`) === 'true') return;
        } catch {}
      }

      this._running = true;
      this._runLiveTour({
        bucket,
        isTablet,
        isGuest: true,
        isReminder: false,
        onComplete: () => {
          try { localStorage.setItem(`${GUEST_TOUR_STORAGE_KEY}_${bucket}`, 'true'); } catch {}
          this._showFinishScreen({ bucket, isTablet, isGuest: true });
        },
        onSkip: () => {
          try { localStorage.setItem(`${GUEST_TOUR_STORAGE_KEY}_${bucket}`, 'true'); } catch {}
          this._running = false;
        }
      });
      return;
    }

    // ── SIGNED-IN FLOW: Check versioned Firebase onboarding state per bucket ──
    const cloudPrefs = await firebaseSync.waitForCloudPreferences();
    if (!force && this._isBlockedByAuthGate()) return;

    const onboarding = firebaseSync.getOnboardingState();
    const record = onboarding[bucket] || { version: 0, completed: false, skippedCount: 0 };

    if (!force) {
      // Already completed current version on this device type -> never nag again
      if (record.completed && record.version >= ONBOARDING_VERSION) {
        return;
      }
      // Already skipped once during this browser session -> wait for next login to remind
      try {
        if (sessionStorage.getItem(_sessionSkipKey(bucket)) === '1') {
          return;
        }
      } catch {}
    }

    const isReminder = !force && record.skippedCount >= 1;
    const otherBucket = bucket === 'desktop' ? 'mobile' : 'desktop';
    const otherDone = Boolean(onboarding[otherBucket]?.completed);
    const skipIdentity = !force && Boolean(onboarding.profileInitialized || otherDone);

    this._running = true;
    this._runSignedInFlow({
      user: activeUser,
      cloudPrefs,
      bucket,
      isTablet,
      skipIdentity,
      isReminder
    });
  }

  /**
   * Replay full onboarding immediately for the active form factor (from Settings).
   */
  async replayCurrentDevice() {
    this.dismissActive();
    const user = window.AuthCore?.currentUser || window.auth?.currentUser || null;
    await this.checkAndRun({ user, forceGuestCheck: true, force: true });
  }

  _runSignedInFlow({ user, cloudPrefs, bucket, isTablet, skipIdentity, isReminder }) {
    const handleSkip = async () => {
      this._running = false;
      const current = firebaseSync.getOnboardingState()[bucket] || { skippedCount: 0 };
      const nextSkipCount = (Number(current.skippedCount) || 0) + 1;

      try { sessionStorage.setItem(_sessionSkipKey(bucket), '1'); } catch {}

      if (nextSkipCount >= 2) {
        await firebaseSync.updateOnboardingBucket(bucket, {
          version: ONBOARDING_VERSION,
          completed: true,
          skippedCount: nextSkipCount,
          skippedAt: Date.now(),
          completedAt: Date.now()
        });
        notificationManager.notify({
          title: 'Onboarding Dismissed',
          message: 'Marked complete in your account. Replay anytime in Settings.',
          type: 'info'
        });
      } else {
        await firebaseSync.updateOnboardingBucket(bucket, {
          version: ONBOARDING_VERSION,
          completed: false,
          skippedCount: nextSkipCount,
          skippedAt: Date.now()
        });
        notificationManager.notify({
          title: 'Setup Skipped for Now',
          message: 'We will remind you once on your next login, or replay anytime in Settings.',
          type: 'info'
        });
      }
    };

    const handleSetupComplete = async (setupSummary) => {
      // Persist identity immediately if modified, plus device-isolated settings
      if (setupSummary?.identityUpdated) {
        await firebaseSync.saveProfileIdentity({
          displayName: setupSummary.displayName,
          avatar: setupSummary.avatar,
          avatarFrame: setupSummary.avatarFrame
        });
      }
      await firebaseSync.forceSyncNow();

      // Proceed smoothly into the live device-matched tour
      this._runLiveTour({
        bucket,
        isTablet,
        isGuest: false,
        isReminder,
        onComplete: () => {
          this._showFinishScreen({
            bucket,
            isTablet,
            isGuest: false,
            setupSummary,
            onEnter: async () => {
              await firebaseSync.updateOnboardingBucket(
                bucket,
                {
                  version: ONBOARDING_VERSION,
                  completed: true,
                  completedAt: Date.now()
                },
                { markProfileInitialized: true }
              );
              await firebaseSync.forceSyncNow();
              window.dispatchEvent(new CustomEvent('webos:setup-complete', { detail: { bucket, isTablet } }));
            }
          });
        },
        onSkip: async () => {
          // User already finished setup cards and skipped the spotlight tour:
          // follow the exact skip-reminder policy for this bucket
          await handleSkip();
        }
      });
    };

    if (bucket === 'mobile') {
      showMobileSetupCards({
        user,
        cloudPrefs,
        isTablet,
        skipIdentity,
        isReminder,
        onComplete: handleSetupComplete,
        onSkip: handleSkip
      });
    } else {
      setupWizard.show(user, cloudPrefs, {
        skipIdentity,
        isReminder,
        onComplete: handleSetupComplete,
        onSkip: handleSkip
      });
    }
  }

  _runLiveTour({ bucket, isTablet, isGuest, isReminder, onComplete, onSkip }) {
    const isMobile = bucket === 'mobile';
    const steps = isMobile ? _buildMobileTourSteps({ isTablet }) : _buildDesktopTourSteps();
    const tourLabel = isMobile
      ? (isTablet ? 'iPadOS Touch Tour' : 'Mobile Touch Tour')
      : 'VaultOS Desktop Tour';

    runSpotlightTour({
      id: 'vault-onboarding-spotlight',
      tourLabel,
      steps,
      mobileSheet: isMobile,
      skipLabel: isReminder ? 'Skip Forever' : 'Skip Tour',
      finishLabel: 'Continue',
      onComplete,
      onSkip
    });
  }

  _showFinishScreen({ bucket, isTablet, isGuest, setupSummary = null, onEnter } = {}) {
    document.getElementById('vault-onboarding-finish')?.remove();
    _injectFinishStyles();

    const deviceLabel = bucket === 'mobile'
      ? (isTablet ? 'iPadOS Workspace Ready' : 'Mobile Workspace Ready')
      : 'Desktop Workspace Ready';

    const subtitle = isGuest
      ? 'You are running a local guest session. Sign in anytime to sync your setup, installed apps, and onboarding state across every device and VaultOS link.'
      : `Your ${bucket === 'mobile' ? (isTablet ? 'iPadOS' : 'mobile') : 'desktop'} profile is now synced to Firebase—even if you switch URLs or clear your cache.`;

    const quip = isGuest
      ? 'Zero pressure—guest mode works great. Just do not blame us when you clear cookies and start fresh.'
      : 'That is it. No more nagging tutorials on every new link. Go break something (or study, we do not judge).';

    const overlay = document.createElement('div');
    overlay.id = 'vault-onboarding-finish';
    overlay.innerHTML = `
      <section class="vof-card" role="dialog" aria-modal="true" aria-labelledby="vof-title">
        <div class="vof-body">
          <div class="vof-meta">${VAULTOS_VERSION_LABEL} · ${deviceLabel}</div>
          <div class="vof-head-row">
            <span class="vof-check">${getUiIconSvg('check', { size: 20 })}</span>
            <h2 class="vof-title" id="vof-title">You're all set</h2>
          </div>
          <p class="vof-sub">${subtitle}</p>
          <div class="vof-quip">${quip}</div>

          ${isGuest ? `
            <div class="vof-panel vof-panel--sync">
              <div class="vof-panel-left">
                <span class="vof-panel-ico vof-panel-ico--sync">${getUiIconSvg('user', { size: 17 })}</span>
                <div>
                  <div class="vof-panel-title">Sync across devices &amp; URLs</div>
                  <div class="vof-panel-desc">Create a free account to save themes, apps, and study decks to Firebase.</div>
                </div>
              </div>
              <button type="button" id="vof-signin-btn" class="vof-mini-btn vof-mini-btn--sync">Sign In</button>
            </div>
          ` : ''}

          <div class="vof-panel vof-panel--discord">
            <div class="vof-panel-left">
              <span class="vof-panel-ico vof-panel-ico--discord">${getUiIconSvg('discord', { size: 17 })}</span>
              <div>
                <div class="vof-panel-title">Join The Web Vault Discord</div>
                <div class="vof-panel-desc">New mirror links, updates, app requests &amp; community chat.</div>
              </div>
            </div>
            <a class="vof-mini-btn vof-mini-btn--discord" href="${DISCORD_INVITE_URL}" target="_blank" rel="noopener noreferrer">
              ${getUiIconSvg('discord', { size: 13 })}
              <span>Join</span>
            </a>
          </div>
        </div>

        <footer class="vof-foot">
          <button type="button" id="vof-enter-btn" class="vof-primary-btn">
            ${isGuest ? 'Continue as Guest' : 'Enter VaultOS'}
          </button>
        </footer>
      </section>
    `;
    document.body.appendChild(overlay);

    const closeFinish = async () => {
      soundEngine.playUnlock();
      overlay.remove();
      this._running = false;
      if (typeof onEnter === 'function') {
        await onEnter();
      }
    };

    overlay.querySelector('#vof-enter-btn')?.addEventListener('click', () => {
      closeFinish();
    });

    overlay.querySelector('#vof-signin-btn')?.addEventListener('click', () => {
      soundEngine.playClick();
      overlay.remove();
      this._running = false;
      if (window.AuthUI?.showModal) {
        window.AuthUI.showModal();
      } else if (window.authSystem?.showModal) {
        window.authSystem.showModal();
      }
    });
  }
}

const onboardingEngine = new OnboardingEngine();
export default onboardingEngine;
