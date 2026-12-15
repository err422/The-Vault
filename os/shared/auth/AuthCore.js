/**
 * AuthCore.js - Email/password, Google sign-in, and unique username reservation over Firebase.
 * Keeps `window.AuthCore` alive for legacy scripts that still expect a global.
 * If Google popup auth gets blocked on school Wi-Fi, check popup blockers before blaming this file.
 */

import {
  USERNAME_REGEX,
  formatAuthError,
  sanitizeHandleBase,
  deriveFallbackUsername,
  validateUsername,
  validateEmail
} from './authValidation.js';

async function reserveUniqueUsername(uid, preferredRaw) {
  const db = window.database;
  const base = sanitizeHandleBase(preferredRaw);
  const candidates = [base];
  for (let i = 0; i < 6; i++) {
    const suffix = String(Math.floor(1000 + Math.random() * 9000));
    candidates.push(`${base.slice(0, 15)}_${suffix}`.slice(0, 20));
  }

  for (const candidate of candidates) {
    const lower = candidate.toLowerCase();
    try {
      const snap = await db.ref('usernames/' + lower).once('value');
      if (!snap.exists() || snap.val() === uid) {
        await db.ref('usernames/' + lower).set(uid);
        return candidate;
      }
    } catch {
      // Try next candidate if write rejected due to collision
    }
  }
  return base;
}

const AuthCore = {
  currentUser: null,
  currentUsername: null,
  currentAdmin: false,
  currentMembership: null,
  currentGuest: false,
  profileReady: false,
  _initialized: false,

  init() {
    if (this._initialized) return;
    this._initialized = true;

    const auth = window.auth;
    const database = window.database;
    if (!auth) {
      console.warn('[AuthCore] Firebase auth not initialized');
      return;
    }

    if (typeof auth.getRedirectResult === 'function') {
      auth.getRedirectResult().catch((err) => {
        if (err && err.code !== 'auth/no-auth-event') {
          console.warn('[AuthCore] Redirect sign-in error:', err);
        }
      });
    }

    auth.onAuthStateChanged((user) => {
      this.currentUser = user;
      this.currentGuest = !user && localStorage.getItem('vault_guest_session') === '1';
      if (user) localStorage.removeItem('vault_guest_session');

      this.profileReady = false;
      this.currentAdmin = false;
      this.currentMembership = null;

      if (user && database) {
        database
          .ref('users/' + user.uid)
          .once('value')
          .then(async (snapshot) => {
            const userData = snapshot.val() || {};
            let resolvedUsername = userData.username || '';

            if (!resolvedUsername) {
              const preferred = user.displayName || (user.email ? user.email.split('@')[0] : 'vault_user');
              resolvedUsername = await reserveUniqueUsername(user.uid, preferred);
            } else if (USERNAME_REGEX.test(resolvedUsername)) {
              try {
                const lower = resolvedUsername.toLowerCase();
                const handleSnap = await database.ref('usernames/' + lower).once('value');
                if (!handleSnap.exists()) {
                  await database.ref('usernames/' + lower).set(user.uid);
                }
              } catch {}
            }

            this.currentUsername = resolvedUsername;
            this.currentMembership =
              userData.membership && typeof userData.membership === 'object' ? userData.membership : null;
            this.currentAdmin = userData.admin === true;

            const isGoogle =
              Array.isArray(user.providerData) &&
              user.providerData.some((p) => p && p.providerId === 'google.com');
            const profilePatch = { lastLogin: Date.now() };
            if (user.email && userData.email !== user.email) {
              profilePatch.email = String(user.email).slice(0, 120);
            }
            if (!userData.username) profilePatch.username = resolvedUsername;
            if (!userData.displayName) {
              profilePatch.displayName = user.displayName
                ? String(user.displayName).trim().slice(0, 40)
                : resolvedUsername;
            }
            if (!userData.authProvider) profilePatch.authProvider = isGoogle ? 'google' : 'password';
            if (!userData.createdAt) profilePatch.createdAt = Date.now();

            try {
              await database.ref('users/' + user.uid).update(profilePatch);
            } catch (syncError) {
              console.warn('[AuthCore] Profile field sync skipped:', syncError?.message || syncError);
            }

            this.profileReady = true;
            this.updateUI();
            window.dispatchEvent(new CustomEvent('authProfileReady', {
              detail: {
                user,
                username: this.currentUsername,
                admin: this.currentAdmin,
                membership: this.currentMembership
              }
            }));
          })
          .catch((error) => {
            console.error('[AuthCore] Could not load account profile:', error);
            this.currentUsername = deriveFallbackUsername(user, null);
            this.currentAdmin = false;
            this.currentMembership = null;
            this.profileReady = true;
            this.updateUI();
            window.dispatchEvent(new CustomEvent('authProfileReady', {
              detail: {
                user,
                username: this.currentUsername,
                admin: false,
                membership: null,
                error: true
              }
            }));
          });
      } else {
        this.currentUsername = null;
        this.currentAdmin = false;
        this.currentMembership = null;
        this.profileReady = true;
        this.updateUI();
        window.dispatchEvent(new CustomEvent('authProfileReady', {
          detail: {
            user: null,
            username: this.currentGuest ? 'Guest' : null,
            admin: false,
            membership: null,
            guest: this.currentGuest
          }
        }));
      }
    });
  },

  updateUI() {
    this.updateAdminNavigation();
    const userSvg =
      '<svg class="nav-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.2" r="3.6"/><path d="M5 20c.5-3.8 3.2-6 7-6s6.5 2.2 7 6"/></svg>';
    const unlockSvg =
      '<svg class="nav-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.6"/></svg>';
    const authButtons = document.querySelectorAll('.auth-button');
    authButtons.forEach((btn) => {
      const labelEl = btn.querySelector('.nav-label');
      if (this.currentUser && this.currentUsername) {
        if (labelEl) {
          const existingIcon = btn.querySelector('svg');
          if (existingIcon) existingIcon.outerHTML = userSvg;
          labelEl.textContent = 'Account';
        } else {
          btn.innerHTML = userSvg;
        }
        btn.title = '@' + this.currentUsername;
      } else if (this.currentGuest) {
        if (labelEl) {
          const existingIcon = btn.querySelector('svg');
          if (existingIcon) existingIcon.outerHTML = userSvg;
          labelEl.textContent = 'Guest';
        } else {
          btn.innerHTML = userSvg;
        }
        btn.title = 'Guest session — click to sign in';
      } else {
        if (labelEl) {
          const existingIcon = btn.querySelector('svg');
          if (existingIcon) existingIcon.outerHTML = unlockSvg;
          labelEl.textContent = 'Sign In';
        } else {
          btn.innerHTML = unlockSvg;
        }
        btn.title = 'Sign In';
      }
    });
  },

  updateAdminNavigation() {
    const navBar = document.querySelector('.nav-bar');
    if (!navBar) return;

    const existing = document.getElementById('admin-nav-item');
    const currentPageAdminItem = document.getElementById('admin-nav-current');
    if (this.currentUser && this.currentAdmin === true) {
      if (currentPageAdminItem) currentPageAdminItem.hidden = false;
      if (existing || currentPageAdminItem) return;
      const item = document.createElement('div');
      item.id = 'admin-nav-item';
      item.className = 'nav-item admin-nav-item';
      item.setAttribute('role', 'link');
      item.setAttribute('tabindex', '0');
      item.title = 'Admin dashboard';
      item.innerHTML = `
        <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="3" width="8" height="8" rx="1.5"/>
          <rect x="13" y="3" width="8" height="5" rx="1.5"/>
          <rect x="13" y="10" width="8" height="11" rx="1.5"/>
          <rect x="3" y="13" width="8" height="8" rx="1.5"/>
        </svg>
        <span class="nav-label">Admin</span>
      `;
      item.addEventListener('click', () => {
        if (window.navigation?.navigateTo) window.navigation.navigateTo('admin.html');
        else window.location.href = 'admin.html';
      });
      item.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          item.click();
        }
      });
      const fullscreen = document.getElementById('fullscreen-btn');
      if (fullscreen && fullscreen.parentElement === navBar) navBar.insertBefore(item, fullscreen);
      else navBar.appendChild(item);
      if (window.navigation?.setup) window.navigation.setup();
    } else {
      if (existing) existing.remove();
      if (currentPageAdminItem) currentPageAdminItem.hidden = true;
    }
  },

  validateUsername,
  validateEmail,

  async isUsernameAvailable(username) {
    const err = this.validateUsername(username);
    if (err) return false;
    const snap = await window.database.ref('usernames/' + username.trim().toLowerCase()).once('value');
    return !snap.exists() || (this.currentUser && snap.val() === this.currentUser.uid);
  },

  async signIn(email, password) {
    const emailErr = this.validateEmail(email);
    if (emailErr) throw new Error(emailErr);
    if (!password) throw new Error('Please enter your password.');
    if (!window.auth) {
      throw new Error('Authentication service is unavailable right now. Check your connection and reload.');
    }

    try {
      return await window.auth.signInWithEmailAndPassword(email.trim(), password);
    } catch (error) {
      throw new Error(formatAuthError(error));
    }
  },

  async signInWithGoogle() {
    const fb = window.firebase;
    if (!fb || !fb.auth?.GoogleAuthProvider) {
      throw new Error('Google Sign-In SDK is not available.');
    }
    const provider = new fb.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      return await window.auth.signInWithPopup(provider);
    } catch (error) {
      if (error?.code === 'auth/popup-blocked') {
        await window.auth.signInWithRedirect(provider);
        return null;
      }
      throw new Error(formatAuthError(error));
    }
  },

  async signUp(username, email, password) {
    const userErr = this.validateUsername(username);
    if (userErr) throw new Error(userErr);

    const emailErr = this.validateEmail(email);
    if (emailErr) throw new Error(emailErr);

    if (!password || password.length < 10) {
      throw new Error('Password must be at least 10 characters long.');
    }

    const cleanUsername = username.trim();
    const lowerUsername = cleanUsername.toLowerCase();
    const cleanEmail = email.trim();
    const database = window.database;

    const existingSnap = await database.ref('usernames/' + lowerUsername).once('value');
    if (existingSnap.exists()) {
      throw new Error('That username is already taken. Please choose another.');
    }

    try {
      const userCredential = await window.auth.createUserWithEmailAndPassword(cleanEmail, password);
      const user = userCredential.user;

      try {
        await database.ref('usernames/' + lowerUsername).set(user.uid);
      } catch {
        try { await user.delete(); } catch {}
        throw new Error('That username was just claimed. Please try another username.');
      }

      try {
        await user.updateProfile({ displayName: cleanUsername });
      } catch {}

      const now = Date.now();
      await database.ref('users/' + user.uid).update({
        username: cleanUsername,
        displayName: cleanUsername,
        email: cleanEmail.slice(0, 120),
        authProvider: 'password',
        createdAt: now,
        lastLogin: now
      });

      return cleanUsername;
    } catch (error) {
      throw new Error(formatAuthError(error));
    }
  },

  async sendPasswordReset(email) {
    const emailErr = this.validateEmail(email);
    if (emailErr) throw new Error('Enter your account email above first so we can send a reset link.');

    try {
      await window.auth.sendPasswordResetEmail(email.trim());
    } catch (error) {
      throw new Error(formatAuthError(error));
    }
  },

  async changeUsername(newUsername) {
    if (!this.currentUser) throw new Error('You must be signed in.');
    const err = this.validateUsername(newUsername);
    if (err) throw new Error(err);

    const database = window.database;
    const cleanUsername = newUsername.trim();
    const newLower = cleanUsername.toLowerCase();
    const oldLower = this.currentUsername ? this.currentUsername.toLowerCase() : null;

    if (newLower !== oldLower) {
      const existing = await database.ref('usernames/' + newLower).once('value');
      if (existing.exists() && existing.val() !== this.currentUser.uid) {
        throw new Error('That username is already taken.');
      }
      await database.ref('usernames/' + newLower).set(this.currentUser.uid);
    }

    await database.ref('users/' + this.currentUser.uid).update({
      username: cleanUsername,
      displayName: cleanUsername
    });

    if (oldLower && oldLower !== newLower) {
      try {
        const oldSnap = await database.ref('usernames/' + oldLower).once('value');
        if (oldSnap.exists() && oldSnap.val() === this.currentUser.uid) {
          await database.ref('usernames/' + oldLower).remove();
        }
      } catch {}
    }

    try {
      await this.currentUser.updateProfile({ displayName: cleanUsername });
    } catch {}

    this.currentUsername = cleanUsername;
    this.updateUI();
  },

  continueAsGuest() {
    localStorage.setItem('vault_guest_session', '1');
    this.currentGuest = true;
    this.currentUser = null;
    this.currentUsername = null;
    this.currentAdmin = false;
    this.currentMembership = null;
    this.profileReady = true;
    this.updateUI();
    window.dispatchEvent(new CustomEvent('authProfileReady', {
      detail: { user: null, username: 'Guest', admin: false, membership: null, guest: true }
    }));
    if (window.AuthUI) window.AuthUI.hideModal();
  },

  async signOut() {
    localStorage.removeItem('vault_guest_session');
    this.currentGuest = false;
    if (window.AuthUI) window.AuthUI.showModal('signin');
    return window.auth?.signOut?.();
  },

  async getUserStats() {
    if (!this.currentUser || !window.database) return null;
    const snapshot = await window.database.ref('users/' + this.currentUser.uid).once('value');
    return snapshot.val();
  }
};

export function initAuthCore() {
  if (typeof window === 'undefined') return AuthCore;
  window.AuthCore = AuthCore;
  AuthCore.init();
  window.authSystem = {
    showModal: () => window.AuthUI && window.AuthUI.showModal(),
    getCurrentUser: () => AuthCore.currentUser,
    getCurrentUsername: () => AuthCore.currentUsername,
    isLoggedIn: () => Boolean(AuthCore.currentUser || AuthCore.currentGuest)
  };
  return AuthCore;
}

export default AuthCore;
