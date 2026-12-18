/**
 * AppRegistry.js - Tracks every installed app manifest, enforces singletons,
 * and wires `launch()` into WindowManager (plus clean unmount on window close).
 * If an app crashes mid-mount, this catches it and hands off to VaultPanicScreen
 * instead of taking the entire OS down with it.
 */

import store from './Store.js';
import windowManager from './WindowManager.js';
import { renderAppCrash } from '../ui/VaultPanicScreen.js';

/* ------------------------------------------------------------------ */
/*  Manifest schema (JSDoc only)                                       */
/* ------------------------------------------------------------------ */

/**
 * @typedef {Object} MenuAction
 * @property {string}  label
 * @property {string}  [action]   - Action identifier dispatched to the app
 * @property {string}  [shortcut] - Human-readable shortcut hint, e.g. '⌘N'
 * @property {boolean} [separator] - Render a separator instead of an item
 */

/**
 * @typedef {Object} MenuGroup
 * @property {string}       label
 * @property {MenuAction[]} items
 */

/**
 * @typedef {Object} AppManifest
 * @property {string}   id          - Unique app identifier (lowercase, e.g. 'finder')
 * @property {string}   name        - Human-readable name
 * @property {string}   icon        - Emoji or icon URL
 * @property {string}   [category]  - 'utility' | 'productivity' | 'media' | 'system' | 'game'
 * @property {string}   [version]   - Semver string
 * @property {boolean}  [singleton] - If true, only one window instance allowed
 * @property {{width: number, height: number}} [defaultSize]
 * @property {{width: number, height: number}} [minSize]
 * @property {MenuGroup[]} [menus]  - App-specific menu bar entries
 * @property {(containerEl: HTMLElement, context: AppContext) => void|Promise<void>} mount
 * @property {(containerEl: HTMLElement) => void} [unmount]
 */

/**
 * Context object passed to an app's mount function.
 *
 * @typedef {Object} AppContext
 * @property {string} instanceId  - The window instance ID
 * @property {string} appId
 * @property {Object} [launchOptions] - Arbitrary data from the caller
 * @property {Function} close     - Shortcut to close this window
 * @property {Function} setTitle  - Update the window title bar
 * @property {import('./Store.js').default} store
 * @property {import('./WindowManager.js').default} windowManager
 */

/* ------------------------------------------------------------------ */
/*  AppRegistry class                                                   */
/* ------------------------------------------------------------------ */

class AppRegistry {
  constructor() {
    /** @type {Map<string, AppManifest>} */
    this._manifests = new Map();

    /**
     * Tracks mount / unmount references per instanceId so we can cleanly
     * call unmount when a window is closed.
     * @type {Map<string, { manifest: AppManifest, containerEl: HTMLElement }>}
     */
    this._mountedInstances = new Map();

    // Listen for window close events to auto-unmount apps
    store.on('window:closed', ({ instanceId }) => {
      this._handleWindowClosed(instanceId);
    });

    // Global Alt+Shift+N shortcut when no browser window is focused
    store.on('shortcut:incognito-browser', () => {
      this.launch('browser', { incognito: true });
    });
  }

  /* ---------------------------------------------------------------- */
  /*  Registration                                                      */
  /* ---------------------------------------------------------------- */

  /**
   * Register an application manifest.
   *
   * @param {AppManifest} manifest
   * @throws {Error} If `manifest.id` is missing or already registered.
   */
  register(manifest) {
    if (!manifest?.id) {
      throw new Error('[AppRegistry] Manifest must have an "id" property.');
    }
    if (typeof manifest.mount !== 'function') {
      throw new Error(`[AppRegistry] Manifest "${manifest.id}" must have a "mount" function.`);
    }
    if (this._manifests.has(manifest.id)) {
      console.warn(`[AppRegistry] Overwriting existing manifest for "${manifest.id}".`);
    }
    this._manifests.set(manifest.id, manifest);
    store.emit('app:registered', { appId: manifest.id, manifest });
  }

  /**
   * Unregister an application manifest (used when uninstalling from App Store).
   *
   * @param {string} appId
   * @returns {boolean}
   */
  unregister(appId) {
    if (!this._manifests.has(appId)) return false;
    this._manifests.delete(appId);
    store.emit('app:unregistered', { appId });
    return true;
  }

  /**
   * Check whether a manifest is currently registered.
   *
   * @param {string} appId
   * @returns {boolean}
   */
  hasApp(appId) {
    return this._manifests.has(appId);
  }

  /* ---------------------------------------------------------------- */
  /*  Queries                                                           */
  /* ---------------------------------------------------------------- */

  /**
   * Retrieve a registered manifest.
   *
   * @param {string} appId
   * @returns {AppManifest|undefined}
   */
  getApp(appId) {
    const resolved = appId === 'ugs-hub' ? 'games' : appId;
    return this._manifests.get(resolved);
  }

  /**
   * Return all registered manifests.
   *
   * @returns {AppManifest[]}
   */
  getAllApps() {
    const session = store.getState('session') || {};
    return Array.from(this._manifests.values()).filter((manifest) =>
      !manifest.adminOnly || (session.isLoggedIn === true && session.isAdmin === true)
    );
  }

  /**
   * Return active (non-closed) window instances for a given app.
   *
   * @param {string} appId
   * @returns {import('./WindowManager.js').WindowInstance[]}
   */
  getRunningInstances(appId) {
    return windowManager.getWindowsByApp(appId);
  }

  /* ---------------------------------------------------------------- */
  /*  Launch                                                            */
  /* ---------------------------------------------------------------- */

  /**
   * Launch an application.
   *
   * If the app is registered as a singleton and already has an open
   * window, the existing window is focused instead of creating a new one.
   *
   * @param {string} appId
   * @param {Object} [options]            - Passed through as `launchOptions`.
   * @param {Object} [options.bounds]     - Override default window bounds.
   * @returns {string|null} instanceId of the created (or focused) window.
   */
  launch(appId, options = {}) {
    if (appId === 'ugs-hub') appId = 'games';
    const manifest = this._manifests.get(appId);
    if (!manifest) {
      console.error(`[AppRegistry] No manifest registered for "${appId}".`);
      return null;
    }

    // Admin-only apps are hidden from app listings and blocked at launch time.
    if (manifest.adminOnly) {
      const session = store.getState('session') || {};
      if (session.isLoggedIn !== true || session.isAdmin !== true || window.AuthCore?.currentAdmin !== true) {
        console.warn(`[AppRegistry] Blocked unauthorized launch of admin-only app "${appId}".`);
        return null;
      }
    }

    // Singleton check (never collapse an Incognito launch into an existing window)
    if (manifest.singleton && !options.incognito) {
      const existing = windowManager.getWindowsByApp(appId);
      if (existing.length > 0) {
        const first = existing[0];
        windowManager.focusWindow(first.instanceId);

        // If it was minimized, restore it
        if (first.state === 'minimized') {
          windowManager.restoreWindow(first.instanceId);
        }

        store.emit('app:relaunch', { appId, instanceId: first.instanceId, options });
        return first.instanceId;
      }
    }

    const isIncognito = Boolean(options.incognito);

    // Create window via WindowManager
    const instanceId = windowManager.createWindow(appId, {
      title: isIncognito ? `${manifest.name ?? appId} — Incognito` : (manifest.name ?? appId),
      icon: manifest.icon ?? 'file-explorer',
      incognito: isIncognito,
      bounds: options.bounds ?? {
        width: manifest.defaultSize?.width ?? 800,
        height: manifest.defaultSize?.height ?? 600,
      },
      minSize: manifest.minSize,
    });

    // Defer mount to next microtask so the DOM host (WindowComponent)
    // has time to create the container element.
    queueMicrotask(() => {
      this._mountApp(instanceId, manifest, options);
    });

    store.emit('app:launched', { appId, instanceId });
    return instanceId;
  }

  /* ---------------------------------------------------------------- */
  /*  Mount / Unmount internals                                         */
  /* ---------------------------------------------------------------- */

  /**
   * Mount an app into its window's content container.
   *
   * The container element is expected to already exist in the DOM with
   * the attribute `data-window-content="{instanceId}"`.
   *
   * @private
   * @param {string}      instanceId
   * @param {AppManifest} manifest
   * @param {Object}      launchOptions
   */
  _mountApp(instanceId, manifest, launchOptions) {
    const containerEl = document.querySelector(
      `[data-window-content="${instanceId}"]`
    );

    if (!containerEl) {
      console.warn(
        `[AppRegistry] Container not found for "${instanceId}". ` +
        `Mount will be retried by WindowComponent.`
      );
      return;
    }

    /** @type {AppContext} */
    const context = {
      instanceId,
      appId: manifest.id,
      launchOptions,
      close: () => windowManager.closeWindow(instanceId),
      setTitle: (title) => windowManager.setTitle(instanceId, title),
      store,
      windowManager,
    };

    const showCrash = (err) => {
      console.error(`[AppRegistry] Error mounting "${manifest.id}":`, err);
      renderAppCrash(containerEl, {
        appName: manifest.name || manifest.id,
        error: err,
        onReload: () => this._mountApp(instanceId, manifest, launchOptions),
        onClose: () => windowManager.closeWindow(instanceId),
      });
    };

    try {
      const result = manifest.mount(containerEl, context);
      if (result && typeof result.catch === 'function') {
        result.catch(showCrash);
      }
    } catch (err) {
      showCrash(err);
    }

    this._mountedInstances.set(instanceId, { manifest, containerEl });
  }

  /**
   * Notify the manifest's unmount hook (if any) and clean up tracking.
   *
   * @private
   * @param {string} instanceId
   */
  _handleWindowClosed(instanceId) {
    const entry = this._mountedInstances.get(instanceId);
    if (!entry) return;

    const { manifest, containerEl } = entry;

    if (typeof manifest.unmount === 'function') {
      try {
        manifest.unmount(containerEl);
      } catch (err) {
        console.error(`[AppRegistry] Error unmounting "${manifest.id}":`, err);
      }
    }

    this._mountedInstances.delete(instanceId);
  }

  /**
   * Retry mounting an app when the container becomes available.
   * Called by WindowComponent after it inserts the content element.
   *
   * @param {string} instanceId
   */
  retryMount(instanceId) {
    // If already mounted, skip
    if (this._mountedInstances.has(instanceId)) return;

    const win = windowManager.getWindow(instanceId);
    if (!win) return;

    const manifest = this._manifests.get(win.appId);
    if (!manifest) return;

    this._mountApp(instanceId, manifest, {});
  }
}

/** Singleton instance */
export default new AppRegistry();
