/**
 * @fileoverview VaultOS Full-Bleed Desktop & Touch Lock Screen controller.
 * Modern ES module replacement for JS/Shared/AuthUI.js with window.AuthUI bridge.
 * @module os/shared/auth/AuthUI
 */

import './lockscreenBase.css';
import './lockscreenTouch.css';
import { GATED_PAGES, LOCK_SVGS as SVGS, isGuestSessionActive } from './lockScreenHelpers.js';
import { createDesktopShell, renderSwitcher, clearRuntimeListeners } from './lockScreenShell.js';
import { renderStage } from './lockScreenStage.js';

const state = {
  clockTimer: null,
  usernameTimer: null,
  isLockedSession: false,
  bootLockPending: false,
  authListenerBound: false,
  activeMode: 'other',
  activeQuip: '',
  runtimeCleanups: []
};

function addAccountButton() {
  const navBar = document.querySelector('.nav-bar');
  if (!navBar || navBar.querySelector('.auth-button')) return;

  const btn = document.createElement('button');
  btn.className = 'nav-item auth-button';
  btn.title = 'Account';
  btn.innerHTML = SVGS.lock + '<span class="nav-label">Sign In</span>';
  btn.addEventListener('click', () => {
    if (window.AuthCore && window.AuthCore.currentUser) {
      window.location.href = 'profile.html';
    } else {
      AuthUI.showModal('signin');
    }
  });
  navBar.appendChild(btn);
}

const AuthUI = {
  showModal(defaultTab) {
    state.isLockedSession = false;
    state.bootLockPending = false;
    createDesktopShell(defaultTab || 'signin', state);
    document.body.classList.add('auth-gated');
    requestAnimationFrame(() => {
      document.getElementById('auth-required-overlay')?.classList.add('visible');
    });
  },

  lockScreen({ silent = false } = {}) {
    state.isLockedSession = true;
    if (!silent) window.VaultSound?.playLock?.();
    createDesktopShell('locked', state);
    document.body.classList.add('auth-gated');
    requestAnimationFrame(() => {
      document.getElementById('auth-required-overlay')?.classList.add('visible');
    });
  },

  hideModal({ zoom = true } = {}) {
    clearRuntimeListeners(state);
    state.isLockedSession = false;
    state.bootLockPending = false;
    const overlay = document.getElementById('auth-required-overlay');
    const wasGated = document.body.classList.contains('auth-gated') || Boolean(overlay);
    document.body.classList.remove('auth-gated');
    if (overlay) {
      overlay.classList.remove('visible');
      if (zoom) overlay.classList.add('unlocking');
      setTimeout(() => {
        if (!overlay.classList.contains('visible')) overlay.remove();
      }, 250);
    }
    if (wasGated) {
      window.dispatchEvent(new CustomEvent('vault:unlocked'));
    }
  },

  isLocked() {
    return document.body.classList.contains('auth-gated') || Boolean(document.getElementById('auth-required-overlay'));
  },

  requireAuth() {
    if (!window.auth) {
      console.warn('[AuthUI] Firebase auth not loaded');
      return;
    }
    if (state.authListenerBound) return;
    state.authListenerBound = true;

    const isWebOsShell = Boolean(
      document.getElementById('vault-desktop') || document.getElementById('retro-boot-screen')
    );
    state.bootLockPending = isWebOsShell;

    document.body.classList.add('auth-gated');
    createDesktopShell('signin', state);
    document.getElementById('auth-required-overlay')?.classList.add('visible');

    window.addEventListener('authProfileReady', () => {
      if (state.isLockedSession && state.activeMode === 'locked' && document.getElementById('auth-required-overlay')) {
        renderSwitcher(state);
        renderStage(state);
      }
    });

    window.auth.onAuthStateChanged((user) => {
      if (state.isLockedSession) {
        if (user || isGuestSessionActive()) {
          renderSwitcher(state);
          renderStage(state);
        }
        return;
      }

      if (user || isGuestSessionActive()) {
        if (state.bootLockPending) {
          this.lockScreen({ silent: true });
        } else {
          this.hideModal({ zoom: true });
        }
      } else {
        state.bootLockPending = false;
        this.showModal('signin');
      }
    });
  },

  init() {
    addAccountButton();

    if (window.authSystem) {
      window.authSystem.lockScreen = (opts) => AuthUI.lockScreen(opts);
      window.authSystem.hideModal = () => AuthUI.hideModal({ zoom: true });
      window.authSystem.isLocked = () => AuthUI.isLocked();
    }

    const page = location.pathname.split('/').pop().toLowerCase();
    const isWebOsShell = Boolean(
      document.getElementById('vault-desktop') ||
      document.getElementById('retro-boot-screen') ||
      window.__VAULT_DRIVE_MODE__
    );
    if (GATED_PAGES.includes(page) || isWebOsShell) {
      this.requireAuth();
    }
  }
};

export function initAuthUI() {
  if (typeof window === 'undefined') return AuthUI;
  window.AuthUI = AuthUI;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => AuthUI.init(), { once: true });
  } else {
    AuthUI.init();
  }
  return AuthUI;
}

export default AuthUI;
