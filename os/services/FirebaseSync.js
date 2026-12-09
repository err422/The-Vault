/**
 * ============================================================================
 *  FirebaseSync.js — Cloud Preference & Session Sync Bridge for VaultOS
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  Wraps existing window.auth and window.database without ever calling
 *  initializeApp() twice (Firebase throws a tantrum if you do). Syncs every
 *  account-wide preference under `users/{uid}/webos` (already permitted by
 *  database.rules.json) while keeping device-only quirks like fullscreen safe.
 * ============================================================================
 */

import store from '../core/Store.js';
import settingsManager from '../core/SettingsManager.js';
import notificationManager from '../core/NotificationManager.js';

const SYNCABLE_SETTING_KEYS = [
  'theme',
  'accent',
  'customAccentHex',
  'wallpaper',
  'customWallpaperUrl',
  'wallpaperDim',
  'liveWallpaperSpeed',
  'liveWallpaperQuality',
  'liveWallpaperAutoPause',
  'liveWallpaperMatchAccent',
  'livingPhotoMotion',
  'bgVisualizerEnabled',
  'bgVisualizerStyle',
  'bgVisualizerIntensity',
  'bgVisualizerColorMode',
  'bgVisualizerReactShaders',
  'glassBlur',
  'fontFamily',
  'uiScale',
  'starsEnabled',
  'starDensity',
  'starSpeed',
  'starsTwinkle',
  'shootingStars',
  'starsMatchAccent',
  'desktopIconSize',
  'snapToGrid',
  'ambientWallpaper',
  'ambientIntensity',
  'desktopGreetingEnabled',
  'desktopGreetingTitle',
  'desktopGreetingSubtitle',
  'desktopGreetingAlign',
  'dockPosition',
  'dockAutoHide',
  'dockIconSize',
  'dockMagnification',
  'dockPinnedApps',
  'topBarStyle',
  'topBarDensity',
  'desktopWidgets',
  'desktopWidgetData',
  'workspacePresets',
  'desktopApps',
  'brightness',
  'nightLight',
  'clock24h',
  'clockShowSeconds',
  'clockShowDate',
  'soundEnabled',
  'soundVolume',
  'dndEnabled',
  'reducedMotion',
  'windowSnapping',
  'skipBootAnimation',
  'startupApps',
  'restoreOpenWindows',
  'potatoMode',
  'seriousMode',
  'tabAppearancePreset',
  'tabAppearanceTitle',
  'tabAppearanceIcon',
  'quickSwitchEnabled',
  'quickSwitchCombo',
  'quickSwitchUrl',
  'installedCatalogApps',
  'uninstalledBuiltinApps',
  'customWebApps',
  'installedGames',
  'userStoreReviews',
  'musicSavedLinks',
  'musicPlaylists',
  'musicFavorites',
  'musicEqPreset',
  'musicEqBands',
  'musicAmbientLevels',
  'musicAmbientEnabled',
  'musicVolume'
];

const REMEMBERED_PROFILE_KEY = 'vault_remembered_profile_v1';

class FirebaseSync {
  constructor() {
    this._user = null;
    this._initialized = false;
    this._syncTimer = null;
    this._cloudPrefs = {};
    this._preferencesPromise = Promise.resolve({});
    this._applyingCloud = false;
  }

  init() {
    if (this._initialized) return;
    this._initialized = true;

    window.addEventListener('authProfileReady', (e) => {
      this._handleAuthChange(e.detail?.user, e.detail?.username, e.detail?.admin);
    });

    if (window.AuthCore?.currentUser) {
      this._handleAuthChange(
        window.AuthCore.currentUser,
        window.AuthCore.currentUsername,
        window.AuthCore.currentAdmin
      );
    } else if (window.auth) {
      window.auth.onAuthStateChanged((user) => {
        if (!window.AuthCore) {
          this._handleAuthChange(user, user?.displayName || user?.email?.split('@')[0], false);
        }
      });
    }

    store.on('settings:changed', () => {
      if (this._user && !this._applyingCloud) {
        this._scheduleSync();
      }
    });
  }

  _rememberProfile(profile) {
    try {
      if (!profile?.email && !profile?.username) return;
      localStorage.setItem(REMEMBERED_PROFILE_KEY, JSON.stringify({
        displayName: profile.displayName || profile.username || 'Vault User',
        username: profile.username || '',
        email: profile.email || '',
        avatar: profile.avatar || 'av_cipher',
        avatarFrame: profile.avatarFrame || 'none',
        updatedAt: Date.now()
      }));
    } catch {}
  }

  _handleAuthChange(user, username, isAdmin) {
    this._user = user;

    store.setState('session', {
      uid: user ? user.uid : null,
      email: user ? user.email : null,
      displayName: username || (user ? user.email?.split('@')[0] : 'Guest'),
      username: username || null,
      isAdmin: !!isAdmin,
      isLoggedIn: !!user
    });

    store.emit('user:changed', store.getState('session'));

      if (user) {
      this._rememberProfile({
        displayName: username || user.displayName || user.email?.split('@')[0],
        username: username || '',
        email: user.email || '',
        avatar: store.getState('session.avatar') || 'av_cipher',
        avatarFrame: store.getState('session.avatarFrame') || 'none'
      });
      this._preferencesPromise = this._pullCloudPreferences(user.uid);
    }
  }

  async _pullCloudPreferences(uid) {
    if (!window.database) return {};
    try {
      const snap = await window.database.ref(`users/${uid}/webos`).once('value');
      const cloudPrefs = snap.val() || {};
      this._cloudPrefs = cloudPrefs;
      if (cloudPrefs.displayName) store.setState('session.displayName', cloudPrefs.displayName);
      if (cloudPrefs.avatar) store.setState('session.avatar', cloudPrefs.avatar);
      if (cloudPrefs.avatarFrame) store.setState('session.avatarFrame', cloudPrefs.avatarFrame);

      this._rememberProfile({
        displayName: cloudPrefs.displayName || store.getState('session.displayName'),
        username: store.getState('session.username'),
        email: store.getState('session.email'),
        avatar: cloudPrefs.avatar || 'av_cipher',
        avatarFrame: cloudPrefs.avatarFrame || 'none'
      });

      if (cloudPrefs && typeof cloudPrefs === 'object' && Object.keys(cloudPrefs).length) {
        const patch = {};
        for (const key of SYNCABLE_SETTING_KEYS) {
          if (Object.prototype.hasOwnProperty.call(cloudPrefs, key)) {
            patch[key] = cloudPrefs[key];
          }
        }
        if (Object.keys(patch).length) {
          this._applyingCloud = true;
          try {
            settingsManager.setMultiple(patch);
          } finally {
            this._applyingCloud = false;
          }
        }
        notificationManager.notify({
          title: 'Cloud Synced',
          message: 'Your VaultOS preferences loaded from cloud.',
          type: 'success'
        });
      }
      return cloudPrefs;
    } catch (err) {
      console.warn('[FirebaseSync] Could not pull cloud preferences (falling back to local):', err);
      return {};
    }
  }

  getCloudPreferences() {
    return { ...this._cloudPrefs };
  }

  async waitForCloudPreferences() {
    try { await this._preferencesPromise; } catch {}
    return this.getCloudPreferences();
  }

  _scheduleSync() {
    if (this._syncTimer) clearTimeout(this._syncTimer);
    this._syncTimer = setTimeout(() => this._pushCloudPreferences(), 900);
  }

  async _pushCloudPreferences() {
    if (!this._user || !window.database) return;
    try {
      const settings = settingsManager.getAll();
      const toSync = { lastSynced: Date.now() };
      for (const key of SYNCABLE_SETTING_KEYS) {
        if (settings[key] !== undefined) {
          toSync[key] = settings[key];
        }
      }
      await window.database.ref(`users/${this._user.uid}/webos`).update(toSync);
    } catch (err) {
      console.warn('[FirebaseSync] Cloud sync update failed (using local cache):', err);
    }
  }

  async signIn(usernameOrEmail, password) {
    if (window.AuthCore?.signIn) {
      return await window.AuthCore.signIn(usernameOrEmail, password);
    }
    throw new Error('Authentication system not available');
  }

  async signUp(username, email, password) {
    if (window.AuthCore?.signUp) {
      return await window.AuthCore.signUp(username, email, password);
    }
    throw new Error('Authentication system not available');
  }

  async signOut() {
    if (window.AuthCore?.signOut) {
      return await window.AuthCore.signOut();
    }
    if (window.auth?.signOut) {
      return await window.auth.signOut();
    }
  }
}

const firebaseSync = new FirebaseSync();
export default firebaseSync;
