/**
 * FirebaseSync.js - Per-device cloud preference & onboarding sync over Firebase RTDB.
 * Uses CompactCodec + a 7-day localStorage cache validated by a tiny `_rev` timestamp
 * so we stop hammering Firebase (and dying on school Wi-Fi) every single reload.
 * Never call `initializeApp()` here; reuse `window.auth` and `window.database` from bootShared.
 */

import store from '../core/Store.js';
import settingsManager from '../core/SettingsManager.js';
import deviceModeManager from '../core/DeviceModeManager.js';
import notificationManager from '../core/NotificationManager.js';
import { ONBOARDING_VERSION, BROWSER_GUIDE_VERSION } from '../core/Version.js';
import {
  CODEC_VERSION,
  encodeSettings,
  decodeSettings
} from '../core/CompactCodec.js';
import cacheManager from '../core/CacheManager.js';

/**
 * Settings shared across every device a user logs into.
 */
const ACCOUNT_WIDE_SETTING_KEYS = [
  'fontFamily',
  'uiScale',
  'desktopGreetingEnabled',
  'desktopGreetingTitle',
  'desktopGreetingSubtitle',
  'desktopGreetingAlign',
  'topBarStyle',
  'topBarDensity',
  'desktopWidgetData',
  'workspacePresets',
  'brightness',
  'nightLight',
  'clock24h',
  'clockShowSeconds',
  'clockShowDate',
  'soundEnabled',
  'soundVolume',
  'dndEnabled',
  'windowSnapping',
  'holdEscToExitFullscreen',
  'studyMode',
  'seriousMode',
  'cloakSyncToAccount',
  'tabAppearancePreset',
  'tabAppearanceTitle',
  'tabAppearanceIcon',
  'aboutBlankMode',
  'aboutBlankRedirectUrl',
  'googleSitesUrl',
  'antiCloseEnabled',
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
  'musicVolume',
  'keyboardShortcuts',
  'showDebugAppOnDesktop',
  'lockShowBell',
  'lockBellDetail',
  'lockClockFont',
  'lockClockSize',
  'lockShowQuip',
  'lockShowNowPlaying',
  'lockBackdropBlur',
  'lockGreeting'
];

/**
 * Privacy / Cloak keys stay device-local by default and only sync with
 * Firebase when the user opts into `cloakSyncToAccount`.
 */
const CLOAK_OPTIONAL_SYNC_KEYS = new Set([
  'cloakSyncToAccount',
  'tabAppearancePreset',
  'tabAppearanceTitle',
  'tabAppearanceIcon',
  'aboutBlankMode',
  'aboutBlankRedirectUrl',
  'googleSitesUrl',
  'antiCloseEnabled',
  'quickSwitchEnabled',
  'quickSwitchCombo',
  'quickSwitchUrl'
]);

/**
 * Settings isolated per device bucket (`desktop` vs `mobile`) so PC choices
 * never break Phone/iPadOS layouts or battery performance (and vice versa).
 */
export const DEVICE_ISOLATED_SETTING_KEYS = [
  // 1. Home icons, dock pins, and widget layout
  'desktopApps',
  'desktopIconSize',
  'snapToGrid',
  'dockPosition',
  'dockAutoHide',
  'dockIconSize',
  'dockMagnification',
  'dockPinnedApps',
  'desktopWidgets',
  'phoneWidgets',
  'tabletWidgets',
  'mobileHomePages',
  // 2. Performance mode and animations
  'potatoMode',
  'reducedMotion',
  'reduceTransparency',
  'glassBlur',
  'liveWallpaperQuality',
  'liveWallpaperAutoPause',
  'starsEnabled',
  'starDensity',
  'starSpeed',
  'starsTwinkle',
  'shootingStars',
  // 3. Startup apps and boot screen toggle
  'startupApps',
  'skipBootAnimation',
  'restoreOpenWindows',
  // 4. Wallpaper and live shaders
  'wallpaper',
  'customWallpaperUrl',
  'customWallpaperEnabled',
  'customWallpaperRecipe',
  'wallpaperDim',
  'liveWallpaperSpeed',
  'liveWallpaperMatchAccent',
  'ambientWallpaper',
  'ambientIntensity',
  'livingPhotoMotion',
  'bgVisualizerEnabled',
  'bgVisualizerStyle',
  'bgVisualizerIntensity',
  'bgVisualizerColorMode',
  'bgVisualizerReactShaders',
  // 5. Theme and accent color
  'theme',
  'accent',
  'customAccentHex',
  'starsMatchAccent'
];

const REMEMBERED_PROFILE_KEY = 'vault_remembered_profile_v1';
const LOCAL_ONBOARDING_CACHE_KEY = 'vaultos_onboarding_cache_v2';
const LOCAL_DEVICE_PROFILES_KEY = 'vaultos_device_profiles_v1';
const LEGACY_LOCAL_KEYS_TO_CLEAR = [
  'vaultos_onboarded_v4',
  'vault_guest_setup_seen_v1',
  'vault_browser_guide_seen_v3',
  'vaultos_guest_tour_seen_v2'
];

function _defaultBucketRecord() {
  return {
    version: 0,
    completed: false,
    skippedCount: 0,
    completedAt: null,
    skippedAt: null
  };
}

function _normalizeBucketRecord(raw) {
  if (!raw || typeof raw !== 'object') return _defaultBucketRecord();
  return {
    version: Number(raw.version) || 0,
    completed: Boolean(raw.completed),
    skippedCount: Math.max(0, Number(raw.skippedCount) || 0),
    completedAt: typeof raw.completedAt === 'number' ? raw.completedAt : null,
    skippedAt: typeof raw.skippedAt === 'number' ? raw.skippedAt : null
  };
}

function _normalizeOnboarding(raw = {}, cloudPrefs = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const bg = src.browserGuide && typeof src.browserGuide === 'object' ? src.browserGuide : {};
  const profileInitialized = Boolean(
    src.profileInitialized ||
    (cloudPrefs && (cloudPrefs.displayName || cloudPrefs.avatar)) ||
    src.desktop?.completed ||
    src.mobile?.completed
  );
  return {
    profileInitialized,
    desktop: _normalizeBucketRecord(src.desktop),
    mobile: _normalizeBucketRecord(src.mobile),
    browserGuide: {
      version: Number(bg.version) || 0,
      completed: Boolean(bg.completed),
      completedAt: typeof bg.completedAt === 'number' ? bg.completedAt : null
    }
  };
}

class FirebaseSync {
  constructor() {
    this._user = null;
    this._initialized = false;
    this._syncTimer = null;
    this._cloudPrefs = {};
    this._deviceProfiles = { desktop: {}, mobile: {} };
    this._onboarding = _normalizeOnboarding();
    this._preferencesPromise = Promise.resolve({});
    this._applyingCloud = false;
    this._activeBucket = 'desktop';
    // Tracks whether the last boot sync hit local cache or actually pulled from Firebase.
    this._lastSyncTelemetry = {
      source: 'idle',
      rev: 0,
      bytes: 0,
      savedPct: 0,
      durationMs: 0
    };
  }

  init() {
    if (this._initialized) return;
    this._initialized = true;

    this._activeBucket = this.getDeviceBucket();
    this._loadLocalDeviceProfiles();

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
      if (this._applyingCloud) return;
      this._snapshotCurrentBucketLocally();
      if (this._user) {
        this._scheduleSync();
      }
    });

    store.on('shell:modeChanged', () => {
      const nextBucket = this.getDeviceBucket();
      if (nextBucket === this._activeBucket) return;
      const prevBucket = this._activeBucket;
      this._snapshotBucketLocally(prevBucket);
      this._activeBucket = nextBucket;
      this._applyBucketProfile(nextBucket);
    });
  }

  getDeviceBucket() {
    try {
      return deviceModeManager.getDeviceBucket();
    } catch {
      return 'desktop';
    }
  }

  _loadLocalDeviceProfiles() {
    try {
      const raw = localStorage.getItem(LOCAL_DEVICE_PROFILES_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (parsed.desktop && typeof parsed.desktop === 'object') {
          this._deviceProfiles.desktop = { ...parsed.desktop };
        }
        if (parsed.mobile && typeof parsed.mobile === 'object') {
          this._deviceProfiles.mobile = { ...parsed.mobile };
        }
      }
    } catch {}
  }

  _saveLocalDeviceProfiles() {
    try {
      localStorage.setItem(LOCAL_DEVICE_PROFILES_KEY, JSON.stringify(this._deviceProfiles));
    } catch {}
  }

  _snapshotBucketLocally(bucket) {
    if (!bucket) return;
    const settings = settingsManager.getAll();
    const snap = {};
    for (const key of DEVICE_ISOLATED_SETTING_KEYS) {
      if (settings[key] !== undefined) snap[key] = settings[key];
    }
    this._deviceProfiles[bucket] = { ...(this._deviceProfiles[bucket] || {}), ...snap };
    this._saveLocalDeviceProfiles();
  }

  _snapshotCurrentBucketLocally() {
    this._snapshotBucketLocally(this._activeBucket || this.getDeviceBucket());
  }

  _applyBucketProfile(bucket) {
    const profile = this._deviceProfiles[bucket];
    if (!profile || typeof profile !== 'object' || Object.keys(profile).length === 0) return;
    const patch = {};
    for (const key of DEVICE_ISOLATED_SETTING_KEYS) {
      if (Object.prototype.hasOwnProperty.call(profile, key) && profile[key] !== undefined) {
        patch[key] = profile[key];
      }
    }
    if (!Object.keys(patch).length) return;
    this._applyingCloud = true;
    try {
      settingsManager.setMultiple(patch);
    } finally {
      this._applyingCloud = false;
    }
  }

  _readLocalOnboardingCache(uid) {
    try {
      const raw = localStorage.getItem(LOCAL_ONBOARDING_CACHE_KEY);
      if (!raw) return null;
      const all = JSON.parse(raw);
      if (!all || typeof all !== 'object') return null;
      return all[uid || '__guest__'] || null;
    } catch {
      return null;
    }
  }

  _writeLocalOnboardingCache(uid, state) {
    try {
      const raw = localStorage.getItem(LOCAL_ONBOARDING_CACHE_KEY);
      const all = raw ? JSON.parse(raw) : {};
      all[uid || '__guest__'] = state;
      localStorage.setItem(LOCAL_ONBOARDING_CACHE_KEY, JSON.stringify(all));
    } catch {}
  }

  _clearLocalOnboardingCache() {
    try {
      localStorage.removeItem(LOCAL_ONBOARDING_CACHE_KEY);
      for (const k of LEGACY_LOCAL_KEYS_TO_CLEAR) {
        localStorage.removeItem(k);
      }
    } catch {}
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
    } else {
      this._cloudPrefs = {};
      this._lastSyncTelemetry = { source: 'guest', rev: 0, bytes: 0, savedPct: 0, durationMs: 0 };
      this._onboarding = _normalizeOnboarding(this._readLocalOnboardingCache('__guest__') || {});
      this._preferencesPromise = Promise.resolve({});
    }
  }

  /**
   * Peek ONLY at the tiny ~13-byte `_rev` timestamp in Firebase.
   * Way cheaper than downloading the whole user blob just to find out nothing changed.
   */
  async _fetchRemoteRev(uid, timeoutMs = 2500) {
    if (!window.database || !uid) return { ok: false, rev: null };
    try {
      const result = await Promise.race([
        window.database.ref(`users/${uid}/webos/_rev`).once('value').then((snap) => ({
          ok: true,
          rev: Number(snap.val()) || 0
        })),
        new Promise((resolve) => setTimeout(() => resolve({ ok: false, rev: null, timedOut: true }), timeoutMs))
      ]);
      return result;
    } catch {
      return { ok: false, rev: null };
    }
  }

  /**
   * Apply a cached compact prefs snapshot locally without touching the network.
   */
  _hydrateFromLocalCache(uid, cached, sourceLabel, t0) {
    const decodedAccount = decodeSettings(cached.account || {});
    const desktopDecoded = decodeSettings(cached.deviceProfiles?.desktop || {});
    const mobileDecoded = decodeSettings(cached.deviceProfiles?.mobile || {});

    if (cached.meta) {
      if (cached.meta.displayName) store.setState('session.displayName', cached.meta.displayName);
      if (cached.meta.avatar) store.setState('session.avatar', cached.meta.avatar);
      if (cached.meta.avatarFrame) store.setState('session.avatarFrame', cached.meta.avatarFrame);
    }

    const localOnboarding = this._readLocalOnboardingCache(uid);
    if (localOnboarding) {
      this._onboarding = _normalizeOnboarding(localOnboarding, cached.meta || {});
    }

    this._deviceProfiles = {
      desktop: desktopDecoded,
      mobile: mobileDecoded
    };
    this._saveLocalDeviceProfiles();

    this._activeBucket = this.getDeviceBucket();
    const activeProfile = this._deviceProfiles[this._activeBucket] || {};
    const allowCloakSync = Boolean(settingsManager.get('cloakSyncToAccount'));
    const patch = {};
    for (const key of ACCOUNT_WIDE_SETTING_KEYS) {
      if (CLOAK_OPTIONAL_SYNC_KEYS.has(key) && !allowCloakSync) continue;
      if (Object.prototype.hasOwnProperty.call(decodedAccount, key)) {
        patch[key] = decodedAccount[key];
      }
    }
    for (const key of DEVICE_ISOLATED_SETTING_KEYS) {
      if (Object.prototype.hasOwnProperty.call(activeProfile, key)) {
        patch[key] = activeProfile[key];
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

    let cacheBytes = 0;
    try { cacheBytes = JSON.stringify(cached).length; } catch {}
    this._lastSyncTelemetry = {
      source: sourceLabel,
      rev: cached.rev || 0,
      bytes: cacheBytes,
      savedPct: 0,
      durationMs: Math.round(performance.now() - t0)
    };

    store.emit('onboarding:stateSynced', this.getOnboardingState());
    return { ...decodedAccount, deviceProfiles: this._deviceProfiles, _fromCache: true };
  }

  async _pullCloudPreferences(uid, { forceCloud = false } = {}) {
    const t0 = performance.now();
    const cached = cacheManager.readPrefs(uid);

    // Step 1: If we have a valid local cache and nobody forced a full refresh,
    // check ONLY the tiny `_rev` timestamp first. If it matches, we're done in <2ms.
    if (cached && !forceCloud) {
      if (!window.database || navigator.onLine === false) {
        return this._hydrateFromLocalCache(uid, cached, 'offline-cache', t0);
      }
      const probe = await this._fetchRemoteRev(uid, 2500);
      if (!probe.ok) {
        // School Wi-Fi hiccupped or timed out — serve local cache instead of hanging boot.
        return this._hydrateFromLocalCache(uid, cached, 'offline-cache', t0);
      }
      if (probe.rev > 0 && probe.rev === cached.rev) {
        return this._hydrateFromLocalCache(uid, cached, 'cache', t0);
      }
    }

    if (!window.database) return {};
    try {
      const snap = await window.database.ref(`users/${uid}/webos`).once('value');
      const cloudPrefs = snap.val() || {};
      this._cloudPrefs = cloudPrefs;

      if (cloudPrefs.displayName) store.setState('session.displayName', cloudPrefs.displayName);
      if (cloudPrefs.avatar) store.setState('session.avatar', cloudPrefs.avatar);
      if (cloudPrefs.avatarFrame) store.setState('session.avatarFrame', cloudPrefs.avatarFrame);

      const identity = {
        displayName: cloudPrefs.displayName || store.getState('session.displayName'),
        avatar: cloudPrefs.avatar || 'av_cipher',
        avatarFrame: cloudPrefs.avatarFrame || 'none'
      };

      this._rememberProfile({
        displayName: identity.displayName,
        username: store.getState('session.username'),
        email: store.getState('session.email'),
        avatar: identity.avatar,
        avatarFrame: identity.avatarFrame
      });

      // Merge cloud onboarding state with any offline local cache (prefer higher progress)
      const cloudOnboarding = _normalizeOnboarding(cloudPrefs.onboarding, cloudPrefs);
      const localCached = this._readLocalOnboardingCache(uid);
      if (localCached && typeof localCached === 'object') {
        const merged = _normalizeOnboarding(cloudOnboarding, cloudPrefs);
        for (const bucket of ['desktop', 'mobile']) {
          const loc = _normalizeBucketRecord(localCached[bucket]);
          const cld = merged[bucket];
          if ((loc.completed && loc.version >= cld.version && !cld.completed) || loc.skippedCount > cld.skippedCount) {
            merged[bucket] = {
              version: Math.max(loc.version, cld.version),
              completed: cld.completed || loc.completed,
              skippedCount: Math.max(loc.skippedCount, cld.skippedCount),
              completedAt: cld.completedAt || loc.completedAt,
              skippedAt: cld.skippedAt || loc.skippedAt
            };
          }
        }
        if (localCached.browserGuide?.completed && !merged.browserGuide.completed) {
          merged.browserGuide = {
            version: Math.max(Number(localCached.browserGuide.version) || BROWSER_GUIDE_VERSION, merged.browserGuide.version),
            completed: true,
            completedAt: localCached.browserGuide.completedAt || Date.now()
          };
        }
        this._onboarding = merged;
      } else {
        this._onboarding = cloudOnboarding;
      }
      this._writeLocalOnboardingCache(uid, this._onboarding);

      // Decode account-wide settings: supports both new compact `c` envelope and legacy root keys
      // without ever overwriting someone's old Firebase data just from reading it.
      const decodedCompactAccount = (cloudPrefs.c && typeof cloudPrefs.c === 'object')
        ? decodeSettings(cloudPrefs.c)
        : {};
      const decodedAccount = {};
      for (const key of ACCOUNT_WIDE_SETTING_KEYS) {
        if (Object.prototype.hasOwnProperty.call(decodedCompactAccount, key)) {
          decodedAccount[key] = decodedCompactAccount[key];
        } else if (Object.prototype.hasOwnProperty.call(cloudPrefs, key)) {
          decodedAccount[key] = cloudPrefs[key];
        }
      }

      // Extract isolated device profiles (auto-decodes both compact and legacy buckets)
      const cloudProfiles = cloudPrefs.deviceProfiles && typeof cloudPrefs.deviceProfiles === 'object'
        ? cloudPrefs.deviceProfiles
        : {};

      const desktopProfile = cloudProfiles.desktop && typeof cloudProfiles.desktop === 'object'
        ? decodeSettings(cloudProfiles.desktop)
        : {};
      // Legacy fallback ONLY for desktop if deviceProfiles.desktop doesn't exist yet
      if (Object.keys(desktopProfile).length === 0) {
        for (const key of DEVICE_ISOLATED_SETTING_KEYS) {
          if (Object.prototype.hasOwnProperty.call(cloudPrefs, key)) {
            desktopProfile[key] = cloudPrefs[key];
          }
        }
      }

      const mobileProfile = cloudProfiles.mobile && typeof cloudProfiles.mobile === 'object'
        ? decodeSettings(cloudProfiles.mobile)
        : {};

      this._deviceProfiles = {
        desktop: desktopProfile,
        mobile: mobileProfile
      };
      this._saveLocalDeviceProfiles();

      // Apply account-wide keys + ONLY the active device bucket's isolated keys
      this._activeBucket = this.getDeviceBucket();
      const activeProfile = this._deviceProfiles[this._activeBucket] || {};
      const allowCloakSync = Boolean(settingsManager.get('cloakSyncToAccount'));
      const patch = {};

      for (const key of ACCOUNT_WIDE_SETTING_KEYS) {
        if (CLOAK_OPTIONAL_SYNC_KEYS.has(key) && !allowCloakSync) continue;
        if (Object.prototype.hasOwnProperty.call(decodedAccount, key)) {
          patch[key] = decodedAccount[key];
        }
      }
      for (const key of DEVICE_ISOLATED_SETTING_KEYS) {
        if (Object.prototype.hasOwnProperty.call(activeProfile, key)) {
          patch[key] = activeProfile[key];
        }
      }

      if (Object.keys(patch).length) {
        this._applyingCloud = true;
        try {
          settingsManager.setMultiple(patch);
        } finally {
          this._applyingCloud = false;
        }
        notificationManager.notify({
          title: 'Cloud Synced',
          message: `Your ${this._activeBucket === 'mobile' ? 'mobile' : 'desktop'} VaultOS profile loaded from cloud.`,
          type: 'success'
        });
      }

      // Stash the compact version in localStorage so the next boot skips this whole round-trip.
      const remoteRev = Number(cloudPrefs._rev || cloudPrefs.lastSynced) || Date.now();
      const compactAccount = encodeSettings(decodedAccount, ACCOUNT_WIDE_SETTING_KEYS);
      const compactDesktop = encodeSettings(desktopProfile, DEVICE_ISOLATED_SETTING_KEYS);
      const compactMobile = encodeSettings(mobileProfile, DEVICE_ISOLATED_SETTING_KEYS);
      cacheManager.writePrefs(uid, {
        rev: remoteRev,
        account: compactAccount,
        deviceProfiles: { desktop: compactDesktop, mobile: compactMobile },
        meta: identity
      });

      let rawBytes = 0;
      try { rawBytes = JSON.stringify(cloudPrefs).length; } catch {}
      this._lastSyncTelemetry = {
        source: 'cloud',
        rev: remoteRev,
        bytes: rawBytes,
        savedPct: 0,
        durationMs: Math.round(performance.now() - t0)
      };

      store.emit('onboarding:stateSynced', this.getOnboardingState());
      return cloudPrefs;
    } catch (err) {
      console.warn('[FirebaseSync] Could not pull cloud preferences (falling back to local):', err);
      if (cached) {
        return this._hydrateFromLocalCache(uid, cached, 'offline-cache', t0);
      }
      const localCached = this._readLocalOnboardingCache(uid);
      if (localCached) this._onboarding = _normalizeOnboarding(localCached);
      this._lastSyncTelemetry = {
        source: 'error',
        rev: 0,
        bytes: 0,
        savedPct: 0,
        durationMs: Math.round(performance.now() - t0)
      };
      return {};
    }
  }

  getLastSyncTelemetry() {
    return { ...this._lastSyncTelemetry };
  }

  async forceCloudPull() {
    if (!this._user?.uid) return {};
    return this._pullCloudPreferences(this._user.uid, { forceCloud: true });
  }

  getCloudPreferences() {
    return { ...this._cloudPrefs };
  }

  getOnboardingState() {
    return {
      profileInitialized: Boolean(this._onboarding.profileInitialized),
      desktop: { ...this._onboarding.desktop },
      mobile: { ...this._onboarding.mobile },
      browserGuide: { ...this._onboarding.browserGuide }
    };
  }

  async waitForCloudPreferences(timeoutMs = 5500) {
    try {
      await Promise.race([
        this._preferencesPromise,
        new Promise((resolve) => setTimeout(resolve, timeoutMs))
      ]);
    } catch {}
    return this.getCloudPreferences();
  }

  async updateOnboardingBucket(bucket, patch = {}, { markProfileInitialized = false } = {}) {
    const cleanBucket = bucket === 'mobile' ? 'mobile' : 'desktop';
    const prev = this._onboarding[cleanBucket] || _defaultBucketRecord();
    const nextRecord = _normalizeBucketRecord({ ...prev, ...patch });

    this._onboarding[cleanBucket] = nextRecord;
    if (markProfileInitialized || nextRecord.completed) {
      this._onboarding.profileInitialized = true;
    }

    const uid = this._user?.uid || null;
    this._writeLocalOnboardingCache(uid, this._onboarding);

    if (uid && window.database) {
      try {
        const updates = {
          [`onboarding/${cleanBucket}`]: nextRecord,
          'onboarding/profileInitialized': this._onboarding.profileInitialized,
          updatedAt: Date.now()
        };
        if (nextRecord.completed) {
          updates.setupCompleted = true;
          updates.setupVersion = ONBOARDING_VERSION;
        }
        await window.database.ref(`users/${uid}/webos`).update(updates);
      } catch (err) {
        console.warn('[FirebaseSync] Could not persist onboarding state to Firebase:', err);
      }
    }

    store.emit('onboarding:stateSynced', this.getOnboardingState());
    return nextRecord;
  }

  async saveProfileIdentity({ displayName, avatar, avatarFrame } = {}) {
    const uid = this._user?.uid || null;
    const patch = {};
    if (displayName) {
      patch.displayName = String(displayName).trim().slice(0, 24);
      store.setState('session.displayName', patch.displayName);
    }
    if (avatar) {
      patch.avatar = avatar;
      store.setState('session.avatar', avatar);
    }
    if (avatarFrame) {
      patch.avatarFrame = avatarFrame;
      store.setState('session.avatarFrame', avatarFrame);
    }
    this._onboarding.profileInitialized = true;
    this._writeLocalOnboardingCache(uid, this._onboarding);

    if (uid && window.database && Object.keys(patch).length) {
      try {
        const rev = Date.now();
        await window.database.ref(`users/${uid}/webos`).update({
          ...patch,
          'onboarding/profileInitialized': true,
          _rev: rev,
          updatedAt: rev
        });
      } catch (err) {
        console.warn('[FirebaseSync] Could not save profile identity:', err);
      }
    }
  }

  isBrowserGuideCompleted() {
    if (this._user?.uid) {
      return Boolean(this._onboarding.browserGuide?.completed);
    }
    try {
      if (localStorage.getItem('vault_browser_guide_seen_v3') === 'true') return true;
    } catch {}
    return Boolean(this._onboarding.browserGuide?.completed);
  }

  async markBrowserGuideCompleted() {
    const nextGuide = {
      version: BROWSER_GUIDE_VERSION,
      completed: true,
      completedAt: Date.now()
    };
    this._onboarding.browserGuide = nextGuide;
    const uid = this._user?.uid || null;
    this._writeLocalOnboardingCache(uid, this._onboarding);
    try { localStorage.setItem('vault_browser_guide_seen_v3', 'true'); } catch {}

    if (uid && window.database) {
      try {
        await window.database.ref(`users/${uid}/webos/onboarding/browserGuide`).set(nextGuide);
      } catch (err) {
        console.warn('[FirebaseSync] Could not sync browser guide state:', err);
      }
    }
    store.emit('onboarding:stateSynced', this.getOnboardingState());
  }

  async resetAllOnboarding() {
    const emptyState = {
      profileInitialized: false,
      desktop: _defaultBucketRecord(),
      mobile: _defaultBucketRecord(),
      browserGuide: { version: 0, completed: false, completedAt: null }
    };
    this._onboarding = emptyState;
    this._clearLocalOnboardingCache();
    try { sessionStorage.removeItem('vaultos_onboarding_skipped_session_desktop'); } catch {}
    try { sessionStorage.removeItem('vaultos_onboarding_skipped_session_mobile'); } catch {}

    const uid = this._user?.uid || null;
    if (uid && window.database) {
      try {
        await window.database.ref(`users/${uid}/webos`).update({
          onboarding: emptyState,
          setupCompleted: false,
          updatedAt: Date.now()
        });
      } catch (err) {
        console.warn('[FirebaseSync] Could not reset onboarding in Firebase:', err);
      }
    }
    store.emit('onboarding:stateSynced', this.getOnboardingState());
    return emptyState;
  }

  _scheduleSync() {
    if (this._syncTimer) clearTimeout(this._syncTimer);
    this._syncTimer = setTimeout(() => this._pushCloudPreferences(), 900);
  }

  async _pushCloudPreferences() {
    if (!this._user || !window.database) return;
    try {
      const settings = settingsManager.getAll();
      const bucket = this.getDeviceBucket();
      this._activeBucket = bucket;
      const rev = Date.now();

      // Pack both buckets through CompactCodec so we're not shipping 8KB of default bloat to Firebase.
      const accountKeysToPush = settings.cloakSyncToAccount
        ? ACCOUNT_WIDE_SETTING_KEYS
        : ACCOUNT_WIDE_SETTING_KEYS.filter((k) => !CLOAK_OPTIONAL_SYNC_KEYS.has(k));
      const compactAccount = encodeSettings(settings, accountKeysToPush);
      const compactBucket = encodeSettings(settings, DEVICE_ISOLATED_SETTING_KEYS);
      let compactBytes = 0;
      let rawBytes = 0;
      try {
        compactBytes = JSON.stringify(compactAccount).length + JSON.stringify(compactBucket).length;
        rawBytes = JSON.stringify(settings).length;
      } catch {}
      const savedPct = rawBytes > 0 ? Math.max(0, Math.round((1 - compactBytes / rawBytes) * 100)) : 0;

      const localBucketSnap = { updatedAt: rev };
      for (const key of DEVICE_ISOLATED_SETTING_KEYS) {
        if (settings[key] !== undefined) {
          localBucketSnap[key] = settings[key];
        }
      }
      this._deviceProfiles[bucket] = { ...(this._deviceProfiles[bucket] || {}), ...localBucketSnap };
      this._saveLocalDeviceProfiles();

      // Update local cache right away with the same `_rev` so reloading this tab is a free cache hit.
      const otherBucket = bucket === 'mobile' ? 'desktop' : 'mobile';
      const compactOther = encodeSettings(this._deviceProfiles[otherBucket] || {}, DEVICE_ISOLATED_SETTING_KEYS);
      cacheManager.writePrefs(this._user.uid, {
        rev,
        account: compactAccount,
        deviceProfiles: {
          [bucket]: compactBucket,
          [otherBucket]: compactOther
        },
        meta: {
          displayName: store.getState('session.displayName'),
          avatar: store.getState('session.avatar') || 'av_cipher',
          avatarFrame: store.getState('session.avatarFrame') || 'none'
        }
      });

      const updates = {
        _v: CODEC_VERSION,
        _rev: rev,
        lastSynced: rev,
        c: compactAccount,
        [`deviceProfiles/${bucket}`]: compactBucket
      };
      await window.database.ref(`users/${this._user.uid}/webos`).update(updates);

      this._lastSyncTelemetry = {
        source: 'cloud',
        rev,
        bytes: compactBytes,
        savedPct,
        durationMs: 0
      };
    } catch (err) {
      console.warn('[FirebaseSync] Cloud sync update failed (using local cache):', err);
    }
  }

  async forceSyncNow() {
    if (this._syncTimer) {
      clearTimeout(this._syncTimer);
      this._syncTimer = null;
    }
    await this._pushCloudPreferences();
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
