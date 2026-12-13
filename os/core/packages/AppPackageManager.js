import store from '../Store.js';
import appRegistry from '../AppRegistry.js';
import windowManager from '../WindowManager.js';
import settingsManager from '../SettingsManager.js';
import notificationManager from '../NotificationManager.js';
import { registerDynamicAppIcon, unregisterDynamicAppIcon } from '../../ui/IconRegistry.js';
import { MINI_APP_MANIFESTS } from '../appCatalog.js';
import { createStandaloneWebAppManifest } from '../../apps/WebAppHost.js';
import { PROTECTED_APP_IDS, HIDDEN_FROM_STORE, CURATED_WEB_APP_DEFS } from './curatedWebApps.js';
import { CATALOG_METADATA_PART1 } from './catalogMetaPrimary.js';
import { CATALOG_METADATA_PART2, _slugify } from './catalogMetaSecondary.js';
import { attachPackageActions } from './packageActions.js';

export { PROTECTED_APP_IDS };

const CATALOG_METADATA = {
  ...CATALOG_METADATA_PART1,
  ...CATALOG_METADATA_PART2
};

for (const def of CURATED_WEB_APP_DEFS) {
  CATALOG_METADATA[def.id] = {
    ...def,
    section: 'web-app'
  };
}

class AppPackageManager {
  constructor() {
    this._builtinManifests = new Map();
    this._gamesCache = null;
    this._gamesPromise = null;
    this._initialized = false;
  }

  /**
   * Called once during Kernel boot with all core built-in app manifests.
   * Registers installed core apps, installed mini-apps, curated web apps,
   * custom web apps, and installed games based on SettingsManager state.
   */
  init(coreManifests = []) {
    for (const manifest of coreManifests) {
      if (manifest?.id) {
        this._builtinManifests.set(manifest.id, manifest);
      }
    }

    this.syncFromSettings({ silent: true });

    if (!this._initialized) {
      this._initialized = true;
      store.on('settings:changed', ({ key }) => {
        // Hydrate when Firebase cloud sync replaces full settings (key === null)
        // or when any package key changes externally
        if (
          key === null ||
          key === 'installedCatalogApps' ||
          key === 'uninstalledBuiltinApps' ||
          key === 'customWebApps' ||
          key === 'installedGames'
        ) {
          this.syncFromSettings({ silent: true });
        }
      });
    }
  }

  isProtected(appId) {
    return PROTECTED_APP_IDS.has(appId);
  }

  getCuratedWebAppDefs() {
    return CURATED_WEB_APP_DEFS.slice();
  }

  getMiniAppCatalog() {
    return [
      'vault-cards',
      'grade-lab',
      'science-lab',
      'essay-forge',
      'bit-lab',
      'focus-pomodoro',
      'pixel-canvas',
      'synth-soundboard',
      'quick-tasks'
    ]
      .map((id) => CATALOG_METADATA[id])
      .filter(Boolean);
  }

  getBuiltinCatalog() {
    return Object.values(CATALOG_METADATA).filter(
      (item) => item.section === 'builtin' && !HIDDEN_FROM_STORE.has(item.id)
    );
  }

  getAllStoreItems() {
    const items = [];
    for (const item of Object.values(CATALOG_METADATA)) {
      if (HIDDEN_FROM_STORE.has(item.id)) continue;
      items.push(item);
    }
    return items;
  }

  getCustomWebApps() {
    const raw = settingsManager.get('customWebApps');
    return Array.isArray(raw) ? raw : [];
  }

  getInstalledGames() {
    const raw = settingsManager.get('installedGames');
    return Array.isArray(raw) ? raw : [];
  }

  getCatalogItem(appId) {
    if (CATALOG_METADATA[appId]) return CATALOG_METADATA[appId];

    const custom = this.getCustomWebApps().find((c) => c.id === appId);
    if (custom) {
      return {
        id: custom.id,
        name: custom.name,
        section: 'custom-web',
        category: custom.category || 'Web Apps',
        url: custom.url,
        compatMode: custom.compatMode !== false,
        iconMode: custom.iconMode || 'favicon',
        glyph: custom.glyph || 'globe',
        accent: custom.accent || '#8b5cf6',
        tagline: `Custom standalone web app for ${this._safeHost(custom.url)}`,
        description: `Created with the Vault Custom Web App Builder. Launches ${custom.url} inside its own dedicated window (${custom.compatMode !== false ? 'Compatibility View enabled' : 'Direct mode'}).`,
        developer: 'Custom Web App',
        version: '1.0',
        size: '0.4 MB',
        rating: 5.0,
        ratingCount: 1,
        highlights: [
          `Target URL: ${custom.url}`,
          custom.compatMode !== false ? 'Opens in Compatibility View by default' : 'Opens in Direct View by default',
          'Editable anytime from Vault App Store → Library'
        ],
        reviews: []
      };
    }

    const game = this.getInstalledGames().find((g) => g.id === appId);
    if (game) {
      return this._gameToCatalogItem(game);
    }

    return null;
  }

  _safeHost(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return url;
    }
  }

  _gameToCatalogItem(game) {
    const id = game.id || `game-${_slugify(game.title || game.name)}`;
    const title = game.title || game.name || 'Vault Web App';
    const rawRating = Number(game.rating) || 4.6;
    return {
      id,
      name: title,
      section: 'game',
      category: game.category || 'Web Apps',
      url: game.url,
      iconUrl: game.icon || game.iconUrl || '',
      compatMode: game.compatMode === true,
      tagline: game.description || 'Interactive web app installable right to your VaultOS desktop.',
      description: game.description || `Open ${title} in a dedicated standalone VaultOS window with one-click fullscreen and instant desktop launch.`,
      developer: 'Activity Hub',
      version: '1.0',
      size: 'Web Stream',
      rating: Math.min(5, Math.max(3.8, rawRating)),
      ratingCount: 420 + (title.length * 73),
      accent: '#f43f5e',
      highlights: [
        'Launches directly from your Desktop, Dock, or Launcher',
        'Full-bleed standalone app window with 1-click fullscreen',
        'Switch between Direct View and Compatibility View anytime'
      ],
      reviews: [
        {
          author: 'desktop_poweruser',
          rating: 5,
          date: '3d ago',
          title: 'Way better as a desktop app',
          body: `Pinned ${title} straight to my desktop so I can launch it in one click.`
        }
      ]
    };
  }

  isInstalled(appId) {
    if (PROTECTED_APP_IDS.has(appId)) return true;
    if (this._builtinManifests.has(appId)) {
      const uninstalled = new Set(settingsManager.get('uninstalledBuiltinApps') || []);
      return !uninstalled.has(appId);
    }
    const installedCatalog = new Set(settingsManager.get('installedCatalogApps') || []);
    if (installedCatalog.has(appId)) return true;
    if (this.getCustomWebApps().some((c) => c.id === appId)) return true;
    if (this.getInstalledGames().some((g) => g.id === appId)) return true;
    return false;
  }

  getAllInstalledIds() {
    const ids = new Set();
    const uninstalled = new Set(settingsManager.get('uninstalledBuiltinApps') || []);
    for (const id of this._builtinManifests.keys()) {
      if (HIDDEN_FROM_STORE.has(id)) continue;
      if (PROTECTED_APP_IDS.has(id) || !uninstalled.has(id)) {
        ids.add(id);
      }
    }
    for (const id of (settingsManager.get('installedCatalogApps') || [])) {
      ids.add(id);
    }
    for (const c of this.getCustomWebApps()) {
      ids.add(c.id);
    }
    for (const g of this.getInstalledGames()) {
      ids.add(g.id);
    }
    return [...ids];
  }

  /**
   * Reconciles `AppRegistry` and `IconRegistry` with `SettingsManager` state.
   */
  syncFromSettings({ silent = false } = {}) {
    const uninstalledBuiltins = new Set(
      (settingsManager.get('uninstalledBuiltinApps') || []).filter((id) => !PROTECTED_APP_IDS.has(id))
    );
    const installedCatalog = new Set(settingsManager.get('installedCatalogApps') || []);
    const customApps = this.getCustomWebApps();
    const installedGames = this.getInstalledGames();

    const desiredIds = new Set();

    // 1. Built-in apps
    for (const [id, manifest] of this._builtinManifests.entries()) {
      if (PROTECTED_APP_IDS.has(id) || !uninstalledBuiltins.has(id)) {
        desiredIds.add(id);
        if (!appRegistry.hasApp(id)) {
          appRegistry.register(manifest);
        }
      } else if (appRegistry.hasApp(id)) {
        appRegistry.unregister(id);
      }
    }

    // 2. Vault Original Mini-Apps & Curated Web Apps
    for (const id of installedCatalog) {
      if (MINI_APP_MANIFESTS.has(id)) {
        desiredIds.add(id);
        if (!appRegistry.hasApp(id)) {
          appRegistry.register(MINI_APP_MANIFESTS.get(id));
        }
      } else {
        const webDef = CURATED_WEB_APP_DEFS.find((w) => w.id === id);
        if (webDef) {
          desiredIds.add(id);
          if (!appRegistry.hasApp(id)) {
            appRegistry.register(createStandaloneWebAppManifest(webDef));
          }
        }
      }
    }

    // 3. Custom Web Apps
    for (const custom of customApps) {
      desiredIds.add(custom.id);
      this._registerCustomIcon(custom);
      appRegistry.register(createStandaloneWebAppManifest({
        id: custom.id,
        name: custom.name,
        url: custom.url,
        category: custom.category || 'Web Apps',
        icon: custom.id,
        compatMode: custom.compatMode !== false
      }));
    }

    // 4. Installed Games
    for (const game of installedGames) {
      desiredIds.add(game.id);
      let resolvedIcon = '';
      if (game.icon) {
        try {
          resolvedIcon = new URL(game.icon, window.location.href).href;
        } catch {
          resolvedIcon = '';
        }
      }
      registerDynamicAppIcon(game.id, {
        faviconUrl: resolvedIcon,
        glyph: 'gamepad',
        accent: '#f43f5e',
        label: game.title
      });
      appRegistry.register(createStandaloneWebAppManifest({
        id: game.id,
        name: game.title,
        url: game.url,
        category: game.category || 'Games',
        icon: game.id,
        compatMode: game.compatMode === true,
        isGame: true
      }));
    }

    // 5. Remove anything currently registered that shouldn't be installed anymore
    for (const app of appRegistry.getAllApps()) {
      if (!desiredIds.has(app.id)) {
        appRegistry.unregister(app.id);
        unregisterDynamicAppIcon(app.id);
      }
    }

    if (!silent) {
      store.emit('packages:changed', { reason: 'sync' });
    } else {
      store.emit('packages:changed', { reason: 'hydrate' });
    }
  }

  _registerCustomIcon(custom) {
    let faviconUrl = '';
    if (custom.iconMode !== 'glyph') {
      try {
        const host = new URL(custom.url).hostname;
        faviconUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
      } catch {
        faviconUrl = '';
      }
    }
    registerDynamicAppIcon(custom.id, {
      faviconUrl,
      glyph: custom.glyph || 'globe',
      accent: custom.accent || '#8b5cf6',
      label: custom.name
    });
  }

  installApp(appId, { addToDesktop = true } = {}) {
    if (!appId) return false;

    // Built-in app re-install
    if (this._builtinManifests.has(appId)) {
      const uninstalled = (settingsManager.get('uninstalledBuiltinApps') || []).filter((id) => id !== appId);
      settingsManager.set('uninstalledBuiltinApps', uninstalled);
      appRegistry.register(this._builtinManifests.get(appId));
      if (addToDesktop) this._addToDesktopList(appId);
      store.emit('packages:changed', { action: 'install', appId });
      return true;
    }

    // Mini-app or curated web app
    if (MINI_APP_MANIFESTS.has(appId) || CURATED_WEB_APP_DEFS.some((w) => w.id === appId)) {
      const current = new Set(settingsManager.get('installedCatalogApps') || []);
      current.add(appId);
      settingsManager.set('installedCatalogApps', [...current]);

      if (MINI_APP_MANIFESTS.has(appId)) {
        appRegistry.register(MINI_APP_MANIFESTS.get(appId));
      } else {
        const webDef = CURATED_WEB_APP_DEFS.find((w) => w.id === appId);
        if (webDef) appRegistry.register(createStandaloneWebAppManifest(webDef));
      }

      if (addToDesktop) this._addToDesktopList(appId);
      store.emit('packages:changed', { action: 'install', appId });
      return true;
    }

    return false;
  }

  uninstallApp(appId) {
    if (!appId || PROTECTED_APP_IDS.has(appId)) {
      notificationManager.notify({
        title: 'System Essential',
        message: 'App Store and Settings are protected so you can always manage VaultOS.',
        type: 'info',
        duration: 2800
      });
      return false;
    }

    // Close all running instances first
    try {
      const wins = windowManager.getWindowsByApp?.(appId) || [];
      for (const w of wins) {
        windowManager.closeWindow(w.instanceId || w.id);
      }
    } catch { /* ignore */ }

    // Unpin from dock & remove from desktop
    this._removeFromDesktopList(appId);
    this._removeFromDockPinned(appId);

    // Update appropriate persistence bucket
    if (this._builtinManifests.has(appId)) {
      const uninstalled = new Set(settingsManager.get('uninstalledBuiltinApps') || []);
      uninstalled.add(appId);
      settingsManager.set('uninstalledBuiltinApps', [...uninstalled]);
    } else if (MINI_APP_MANIFESTS.has(appId) || CURATED_WEB_APP_DEFS.some((w) => w.id === appId)) {
      const next = (settingsManager.get('installedCatalogApps') || []).filter((id) => id !== appId);
      settingsManager.set('installedCatalogApps', next);
    } else if (this.getCustomWebApps().some((c) => c.id === appId)) {
      const next = this.getCustomWebApps().filter((c) => c.id !== appId);
      settingsManager.set('customWebApps', next);
      unregisterDynamicAppIcon(appId);
    } else if (this.getInstalledGames().some((g) => g.id === appId)) {
      const next = this.getInstalledGames().filter((g) => g.id !== appId);
      settingsManager.set('installedGames', next);
      unregisterDynamicAppIcon(appId);
    }

    appRegistry.unregister(appId);
    store.emit('packages:changed', { action: 'uninstall', appId });
    return true;
  }

}

attachPackageActions(AppPackageManager);

const appPackageManager = new AppPackageManager();
export default appPackageManager;
