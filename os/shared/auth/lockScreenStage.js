/**
 * @fileoverview Renders the active authentication stage (Locked, Remembered,
 * Guest, Create Account, or Email Sign-In) inside the VaultOS lock screen.
 * @module os/shared/auth/lockScreenStage
 */

import { evaluatePasswordStrength } from './authValidation.js';
import {
  LOCK_SVGS as SVGS,
  escapeHtml,
  readRememberedProfile,
  getAvatarMarkup,
  triggerShake,
  bindPasswordEye
} from './lockScreenHelpers.js';

export async function doGoogleSignIn(btn, feedbackEl, state) {
  if (!btn) return;
  if (feedbackEl) {
    feedbackEl.textContent = '';
    feedbackEl.classList.remove('success');
  }
  btn.disabled = true;
  const span = btn.querySelector('span');
  if (span) span.textContent = 'Connecting to Google...';

  try {
    const cred = await window.AuthCore.signInWithGoogle();
    if (cred) {
      state.bootLockPending = false;
      state.isLockedSession = false;
      window.VaultSound?.playUnlock?.();
      window.AuthUI.hideModal({ zoom: true });
    }
  } catch (error) {
    if (feedbackEl) feedbackEl.textContent = error.message;
  } finally {
    btn.disabled = false;
    if (span) span.textContent = 'Continue with Google';
  }
}

export function renderStage(state) {
  const stage = document.getElementById('vdesk-stage');
  if (!stage) return;

  stage.classList.remove('vdesk-stage--entering');
  void stage.offsetWidth;
  stage.classList.add('vdesk-stage--entering');

  const remembered = readRememberedProfile();

  if (state.activeMode === 'locked') {
    return renderLockedStage(stage, remembered, state);
  }
  if (state.activeMode === 'remembered' && remembered && remembered.email) {
    return renderRememberedStage(stage, remembered, state);
  }
  if (state.activeMode === 'guest') {
    return renderGuestStage(stage, state);
  }
  if (state.activeMode === 'signup') {
    return renderSignUpStage(stage, state);
  }
  return renderEmailSignInStage(stage, state);
}

function renderLockedStage(stage, remembered, state) {
  const user = window.AuthCore?.currentUser || null;
  const displayName = window.AuthCore?.currentUsername || user?.displayName || remembered?.displayName || 'Guest';
  const handle = user
    ? window.AuthCore?.currentUsername
      ? '@' + window.AuthCore.currentUsername + ' · Session Locked'
      : user.email || 'Session Locked'
    : 'Guest Session Locked · Your open windows are safe';
  const avatarId = remembered?.avatar || 'av_cipher';
  const avatarFrame = remembered?.avatarFrame || 'none';
  const hasFrame = avatarFrame && avatarFrame !== 'none';

  stage.innerHTML = `
    <div class="vdesk-avatar-ring ${hasFrame ? 'vdesk-avatar-ring--framed' : ''}">
      <div class="vdesk-avatar-inner">${getAvatarMarkup(avatarId, 84, avatarFrame, 'circle')}</div>
    </div>
    <h1 class="vdesk-user-name">${escapeHtml(displayName)}</h1>
    <p class="vdesk-user-sub">${escapeHtml(handle)}</p>
    <div class="vdesk-form-stack">
      <button type="button" class="vdesk-primary-pill" id="vdesk-unlock-btn">
        ${SVGS.unlock}
        <span>Unlock Desktop</span>
        ${SVGS.arrowRight}
      </button>
    </div>
  `;

  const unlockNow = () => {
    state.isLockedSession = false;
    state.bootLockPending = false;
    window.VaultSound?.playUnlock?.();
    window.AuthUI.hideModal({ zoom: true });
  };

  const isBootActive = () => {
    const bootEl = document.getElementById('retro-boot-screen');
    return Boolean(bootEl && !bootEl.classList.contains('vb-fading'));
  };

  const unlockBtn = document.getElementById('vdesk-unlock-btn');
  unlockBtn?.addEventListener('click', () => {
    if (isBootActive()) return;
    unlockNow();
  });
  if (!isBootActive()) unlockBtn?.focus();

  const onUnlockKey = (e) => {
    if (!state.isLockedSession || state.activeMode !== 'locked') {
      window.removeEventListener('keydown', onUnlockKey);
      return;
    }
    if (isBootActive()) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      window.removeEventListener('keydown', onUnlockKey);
      unlockNow();
    }
  };
  window.addEventListener('keydown', onUnlockKey);
  state.runtimeCleanups.push(() => window.removeEventListener('keydown', onUnlockKey));
}

function renderRememberedStage(stage, remembered, state) {
  const name = remembered.displayName || remembered.username || 'Welcome Back';
  const sub = remembered.username ? '@' + remembered.username : remembered.email;
  const remFrame = remembered.avatarFrame || 'none';
  const hasRemFrame = remFrame && remFrame !== 'none';

  stage.innerHTML = `
    <div class="vdesk-avatar-ring ${hasRemFrame ? 'vdesk-avatar-ring--framed' : ''}">
      <div class="vdesk-avatar-inner">${getAvatarMarkup(remembered.avatar, 84, remFrame, 'circle')}</div>
    </div>
    <h1 class="vdesk-user-name">${escapeHtml(name)}</h1>
    <p class="vdesk-user-sub">${escapeHtml(sub)}</p>

    <div class="vdesk-form-stack">
      <div class="vdesk-pill-wrap" id="vdesk-pw-wrap">
        <input type="password" id="vdesk-pw-input" class="vdesk-pill-input vdesk-pill-input--with-actions" placeholder="Password" autocomplete="current-password">
        <div class="vdesk-inline-actions">
          <button type="button" class="vdesk-inline-eye" id="vdesk-pw-eye" aria-label="Show password">${SVGS.eye}</button>
          <button type="button" class="vdesk-inline-submit" id="vdesk-pw-submit" aria-label="Sign in">${SVGS.arrowRight}</button>
        </div>
      </div>

      <div class="vdesk-feedback" id="vdesk-feedback" role="alert"></div>

      <button type="button" class="vdesk-google-pill" id="vdesk-google-btn">
        ${SVGS.google}
        <span>Continue with Google</span>
      </button>
      <button type="button" class="vdesk-subtle-link" id="vdesk-forgot-btn">Forgot password?</button>
    </div>
  `;

  const pwWrap = document.getElementById('vdesk-pw-wrap');
  const pwInput = document.getElementById('vdesk-pw-input');
  const submitBtn = document.getElementById('vdesk-pw-submit');
  const feedback = document.getElementById('vdesk-feedback');

  bindPasswordEye(document.getElementById('vdesk-pw-eye'), pwInput);

  const submitRemembered = async () => {
    const password = pwInput.value;
    feedback.textContent = '';
    feedback.classList.remove('success');
    if (!password) {
      feedback.textContent = 'Enter your password to unlock.';
      triggerShake(pwWrap);
      pwInput.focus();
      return;
    }
    submitBtn.disabled = true;
    try {
      await window.AuthCore.signIn(remembered.email, password);
      state.bootLockPending = false;
      state.isLockedSession = false;
      window.VaultSound?.playUnlock?.();
      window.AuthUI.hideModal({ zoom: true });
    } catch (err) {
      feedback.textContent = err.message;
      triggerShake(pwWrap);
      pwInput.select();
      submitBtn.disabled = false;
    }
  };

  submitBtn?.addEventListener('click', submitRemembered);
  pwInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitRemembered();
  });
  pwInput?.addEventListener('input', () => pwWrap?.classList.remove('vdesk-input-err'));

  document.getElementById('vdesk-google-btn')?.addEventListener('click', (e) => {
    doGoogleSignIn(e.currentTarget, feedback, state);
  });

  document.getElementById('vdesk-forgot-btn')?.addEventListener('click', async () => {
    feedback.textContent = '';
    feedback.classList.remove('success');
    try {
      await window.AuthCore.sendPasswordReset(remembered.email);
      feedback.classList.add('success');
      feedback.textContent = 'Reset link sent to ' + remembered.email + '.';
    } catch (err) {
      feedback.textContent = err.message;
    }
  });

  setTimeout(() => pwInput?.focus(), 60);
}

function renderGuestStage(stage, state) {
  stage.innerHTML = `
    <div class="vdesk-avatar-ring">
      <div class="vdesk-avatar-inner">${getAvatarMarkup('av_orbit', 84)}</div>
    </div>
    <h1 class="vdesk-user-name">Guest</h1>
    <p class="vdesk-user-sub">Local session · stays on this device</p>

    <div class="vdesk-form-stack">
      <button type="button" class="vdesk-primary-pill" id="vdesk-guest-enter">
        <span>Enter as Guest</span>
        ${SVGS.arrowRight}
      </button>
    </div>
  `;

  const enterGuest = () => {
    state.bootLockPending = false;
    state.isLockedSession = false;
    window.VaultSound?.playUnlock?.();
    window.AuthCore.continueAsGuest();
    window.dispatchEvent(new CustomEvent('vault:guest-entered'));
  };
  const btn = document.getElementById('vdesk-guest-enter');
  btn?.addEventListener('click', enterGuest);
  btn?.focus();
}

function renderSignUpStage(stage, state) {
  stage.innerHTML = `
    <div class="vdesk-avatar-ring">
      <div class="vdesk-avatar-inner">${getAvatarMarkup('av_nova', 84)}</div>
    </div>
    <h1 class="vdesk-user-name">Create Vault Profile</h1>
    <p class="vdesk-user-sub">Sync your themes, games, and desktop across devices</p>

    <div class="vdesk-form-stack">
      <div class="vdesk-pill-wrap" id="vdesk-su-user-wrap">
        <input type="text" id="vdesk-su-username" class="vdesk-pill-input" placeholder="Username (3-20 chars)" maxlength="20" autocomplete="username">
        <span class="vdesk-handle-badge" id="vdesk-su-handle-status"></span>
      </div>

      <div class="vdesk-pill-wrap" id="vdesk-su-email-wrap">
        <input type="email" id="vdesk-su-email" class="vdesk-pill-input" placeholder="Email address" autocomplete="email">
      </div>

      <div class="vdesk-pill-wrap" id="vdesk-su-pw-wrap">
        <input type="password" id="vdesk-su-pw" class="vdesk-pill-input vdesk-pill-input--with-eye" placeholder="Password (min 10 chars)" autocomplete="new-password">
        <div class="vdesk-inline-actions">
          <button type="button" class="vdesk-inline-eye" id="vdesk-su-eye" aria-label="Show password">${SVGS.eye}</button>
        </div>
      </div>

      <div class="vdesk-strength-wrap">
        <div class="vdesk-strength-bars" id="vdesk-su-bars" aria-hidden="true">
          <div class="vdesk-strength-bar"></div>
          <div class="vdesk-strength-bar"></div>
          <div class="vdesk-strength-bar"></div>
          <div class="vdesk-strength-bar"></div>
        </div>
        <div class="vdesk-strength-label" id="vdesk-su-pw-hint">Minimum 10 characters</div>
      </div>

      <label class="vdesk-tos-row">
        <input type="checkbox" id="vdesk-su-tos">
        <span>I agree to the <a href="terms.html" target="_blank" rel="noopener noreferrer">Terms</a> &amp; <a href="terms.html#privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a></span>
      </label>

      <div class="vdesk-feedback" id="vdesk-feedback" role="alert"></div>

      <button type="button" class="vdesk-primary-pill" id="vdesk-su-submit">
        <span>Create Account</span>
        ${SVGS.arrowRight}
      </button>

      <button type="button" class="vdesk-google-pill" id="vdesk-google-btn">
        ${SVGS.google}
        <span>Continue with Google</span>
      </button>
    </div>
  `;

  const userInput = document.getElementById('vdesk-su-username');
  const handleBadge = document.getElementById('vdesk-su-handle-status');
  const emailInput = document.getElementById('vdesk-su-email');
  const pwInput = document.getElementById('vdesk-su-pw');
  const pwWrap = document.getElementById('vdesk-su-pw-wrap');
  const pwHint = document.getElementById('vdesk-su-pw-hint');
  const bars = document.querySelectorAll('#vdesk-su-bars .vdesk-strength-bar');
  const tosChk = document.getElementById('vdesk-su-tos');
  const submitBtn = document.getElementById('vdesk-su-submit');
  const feedback = document.getElementById('vdesk-feedback');

  bindPasswordEye(document.getElementById('vdesk-su-eye'), pwInput);

  userInput?.addEventListener('input', () => {
    if (state.usernameTimer) clearTimeout(state.usernameTimer);
    const val = userInput.value.trim();
    handleBadge.className = 'vdesk-handle-badge';
    if (!val) {
      handleBadge.textContent = '';
      return;
    }
    const err = window.AuthCore?.validateUsername?.(val);
    if (err) {
      handleBadge.textContent = 'Invalid';
      handleBadge.classList.add('err');
      return;
    }
    handleBadge.textContent = 'Checking...';
    handleBadge.classList.add('checking');

    state.usernameTimer = setTimeout(async () => {
      if (userInput.value.trim() !== val) return;
      if (typeof window.database === 'undefined' || !window.database) {
        handleBadge.textContent = 'Valid';
        handleBadge.className = 'vdesk-handle-badge ok';
        return;
      }
      try {
        const snap = await window.database.ref('usernames/' + val.toLowerCase()).once('value');
        if (userInput.value.trim() !== val) return;
        if (snap.exists()) {
          handleBadge.textContent = 'Taken';
          handleBadge.className = 'vdesk-handle-badge err';
        } else {
          handleBadge.textContent = 'Available';
          handleBadge.className = 'vdesk-handle-badge ok';
        }
      } catch {
        handleBadge.textContent = 'Valid';
        handleBadge.className = 'vdesk-handle-badge ok';
      }
    }, 320);
  });

  pwInput?.addEventListener('input', () => {
    pwWrap?.classList.remove('vdesk-input-err');
    const evalRes = evaluatePasswordStrength(pwInput.value);
    pwHint.textContent = evalRes.label;
    pwHint.style.color = evalRes.color;
    bars.forEach((b, idx) => {
      b.style.background = idx < evalRes.score ? evalRes.color : 'rgba(255, 255, 255, 0.16)';
    });
  });

  const submitSignUp = async () => {
    feedback.textContent = '';
    feedback.classList.remove('success');
    if (!tosChk.checked) {
      feedback.textContent = 'Please agree to the Terms of Service first.';
      return;
    }
    submitBtn.disabled = true;
    submitBtn.querySelector('span').textContent = 'Creating profile...';
    try {
      await window.AuthCore.signUp(userInput.value.trim(), emailInput.value.trim(), pwInput.value);
      state.bootLockPending = false;
      state.isLockedSession = false;
      window.VaultSound?.playUnlock?.();
      window.AuthUI.hideModal({ zoom: true });
    } catch (err) {
      feedback.textContent = err.message;
      triggerShake(pwWrap);
      submitBtn.disabled = false;
      submitBtn.querySelector('span').textContent = 'Create Account';
    }
  };

  submitBtn?.addEventListener('click', submitSignUp);
  pwInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitSignUp();
  });
  document.getElementById('vdesk-google-btn')?.addEventListener('click', (e) => {
    doGoogleSignIn(e.currentTarget, feedback, state);
  });

  setTimeout(() => userInput?.focus(), 60);
}

function renderEmailSignInStage(stage, state) {
  stage.innerHTML = `
    <div class="vdesk-avatar-ring">
      <div class="vdesk-avatar-inner">${getAvatarMarkup('av_cipher', 84)}</div>
    </div>
    <h1 class="vdesk-user-name">Sign in to VaultOS</h1>
    <p class="vdesk-user-sub">Sync your desktop, settings, and games</p>

    <div class="vdesk-form-stack">
      <div class="vdesk-pill-wrap" id="vdesk-email-wrap">
        <input type="email" id="vdesk-email-input" class="vdesk-pill-input" placeholder="Email address" autocomplete="email">
      </div>

      <div class="vdesk-pill-wrap" id="vdesk-pw-wrap">
        <input type="password" id="vdesk-pw-input" class="vdesk-pill-input vdesk-pill-input--with-actions" placeholder="Password" autocomplete="current-password">
        <div class="vdesk-inline-actions">
          <button type="button" class="vdesk-inline-eye" id="vdesk-pw-eye" aria-label="Show password">${SVGS.eye}</button>
          <button type="button" class="vdesk-inline-submit" id="vdesk-pw-submit" aria-label="Sign in">${SVGS.arrowRight}</button>
        </div>
      </div>

      <div class="vdesk-feedback" id="vdesk-feedback" role="alert"></div>

      <button type="button" class="vdesk-google-pill" id="vdesk-google-btn">
        ${SVGS.google}
        <span>Continue with Google</span>
      </button>
      <button type="button" class="vdesk-subtle-link" id="vdesk-forgot-btn">Forgot password?</button>
    </div>
  `;

  const emailInput = document.getElementById('vdesk-email-input');
  const pwWrap = document.getElementById('vdesk-pw-wrap');
  const pwInput = document.getElementById('vdesk-pw-input');
  const submitBtn = document.getElementById('vdesk-pw-submit');
  const feedback = document.getElementById('vdesk-feedback');

  bindPasswordEye(document.getElementById('vdesk-pw-eye'), pwInput);

  const submitEmail = async () => {
    const email = emailInput.value.trim();
    const password = pwInput.value;
    feedback.textContent = '';
    feedback.classList.remove('success');
    if (!email) {
      feedback.textContent = 'Enter your email address.';
      triggerShake(document.getElementById('vdesk-email-wrap'));
      emailInput.focus();
      return;
    }
    if (!password) {
      feedback.textContent = 'Enter your password.';
      triggerShake(pwWrap);
      pwInput.focus();
      return;
    }
    submitBtn.disabled = true;
    try {
      await window.AuthCore.signIn(email, password);
      state.bootLockPending = false;
      state.isLockedSession = false;
      window.VaultSound?.playUnlock?.();
      window.AuthUI.hideModal({ zoom: true });
    } catch (err) {
      feedback.textContent = err.message;
      triggerShake(pwWrap);
      pwInput.select();
      submitBtn.disabled = false;
    }
  };

  submitBtn?.addEventListener('click', submitEmail);
  emailInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') pwInput?.focus();
  });
  pwInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitEmail();
  });
  pwInput?.addEventListener('input', () => pwWrap?.classList.remove('vdesk-input-err'));

  document.getElementById('vdesk-google-btn')?.addEventListener('click', (e) => {
    doGoogleSignIn(e.currentTarget, feedback, state);
  });

  document.getElementById('vdesk-forgot-btn')?.addEventListener('click', async () => {
    const email = emailInput.value.trim();
    feedback.textContent = '';
    feedback.classList.remove('success');
    if (!email) {
      feedback.textContent = 'Type your email above first, then click Forgot password.';
      triggerShake(document.getElementById('vdesk-email-wrap'));
      emailInput.focus();
      return;
    }
    try {
      await window.AuthCore.sendPasswordReset(email);
      feedback.classList.add('success');
      feedback.textContent = 'Password reset link sent. Check your inbox.';
    } catch (err) {
      feedback.textContent = err.message;
    }
  });

  setTimeout(() => emailInput?.focus(), 60);
}
