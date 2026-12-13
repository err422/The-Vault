import store from '../Store.js';
import appRegistry from '../AppRegistry.js';
import settingsManager from '../SettingsManager.js';
import notificationManager from '../NotificationManager.js';
import { createStandaloneWebAppManifest } from '../../apps/WebAppHost.js';
import { registerDynamicAppIcon } from '../../ui/IconRegistry.js';
import { STAFF_PICK_GAME_TITLES, _slugify, _isLikelyLocalOrDirectGameUrl } from './catalogMetaSecondary.js';

class _Mixin {
  createCustomWebApp({ name, url, category = 'Web Apps', compatMode = true, iconMode = 'favicon', glyph = 'globe', accent = '#8b5cf6' }) {
    const cleanName = String(name || '').trim().slice(0, 48);
    let normalizedUrl = String(url || '').trim();
    if (normalizedUrl && !/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = 'https://' + normalizedUrl;
    }
    let parsed;
    try {
      parsed = new URL(normalizedUrl);
    } catch {
      return { error: 'Enter a valid website URL (for example: https://example.com).' };
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { error: 'Only HTTP and HTTPS web addresses are supported.' };
    }
    if (!cleanName) {
      return { error: 'Give your web app a short name.' };
    }

    const id = `custom-${_slugify(cleanName)}-${Math.random().toString(36).slice(2, 6)}`;
    const record = {
      id,
      name: cleanName,
      url: parsed.href,
      category: String(category || 'Web Apps').slice(0, 28),
      compatMode: Boolean(compatMode),
      iconMode: iconMode === 'glyph' ? 'glyph' : 'favicon',
      glyph: String(glyph || 'globe').slice(0, 24),
      accent: /^#[0-9a-f]{3,8}$/i.test(String(accent || '')) ? accent : '#8b5cf6',
      createdAt: Date.now()
    };

    const next = [...this.getCustomWebApps(), record];
    settingsManager.set('customWebApps', next);
    this._registerCustomIcon(record);
    appRegistry.register(createStandaloneWebAppManifest({
      id: record.id,
      name: record.name,
      url: record.url,
      category: record.category,
      icon: record.id,
      compatMode: record.compatMode
    }));
    this._addToDesktopList(record.id);
    store.emit('packages:changed', { action: 'create-custom', appId: record.id });
    return { app: record };
  }

  updateCustomWebApp(appId, updates) {
    const list = this.getCustomWebApps();
    const idx = list.findIndex((c) => c.id === appId);
    if (idx < 0) return { error: 'Custom app not found.' };

    const cleanName = String(updates.name ?? list[idx].name).trim().slice(0, 48);
    let normalizedUrl = String(updates.url ?? list[idx].url).trim();
    if (normalizedUrl && !/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = 'https://' + normalizedUrl;
    }
    let parsed;
    try {
      parsed = new URL(normalizedUrl);
    } catch {
      return { error: 'Enter a valid HTTP or HTTPS URL.' };
    }
    if (!cleanName) return { error: 'Give your web app a short name.' };

    const updated = {
      ...list[idx],
      name: cleanName,
      url: parsed.href,
      category: String(updates.category || list[idx].category || 'Web Apps').slice(0, 28),
      compatMode: updates.compatMode !== undefined ? Boolean(updates.compatMode) : list[idx].compatMode,
      iconMode: updates.iconMode === 'glyph' ? 'glyph' : 'favicon',
      glyph: String(updates.glyph || list[idx].glyph || 'globe').slice(0, 24),
      accent: /^#[0-9a-f]{3,8}$/i.test(String(updates.accent || '')) ? updates.accent : list[idx].accent
    };

    const next = list.slice();
    next[idx] = updated;
    settingsManager.set('customWebApps', next);
    this._registerCustomIcon(updated);
    appRegistry.register(createStandaloneWebAppManifest({
      id: updated.id,
      name: updated.name,
      url: updated.url,
      category: updated.category,
      icon: updated.id,
      compatMode: updated.compatMode
    }));
    store.emit('packages:changed', { action: 'update-custom', appId: updated.id });
    return { app: updated };
  }

  async fetchGamesCatalog() {
    if (this._gamesCache) return this._gamesCache;
    if (this._gamesPromise) return this._gamesPromise;

    this._gamesPromise = fetch('Data/games.json')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        const arr = Array.isArray(data) ? data : (Array.isArray(data?.games) ? data.games : []);
        this._gamesCache = arr
          .filter((g) => g && g.title && g.url)
          .map((g) => ({
            id: `game-${_slugify(g.title)}`,
            title: String(g.title),
            description: String(g.description || ''),
            category: String(g.category || 'Interactive'),
            icon: String(g.icon || ''),
            rating: Number(g.rating) || 4.6,
            url: String(g.url)
          }));
        return this._gamesCache;
      })
      .catch((err) => {
        console.warn('[AppPackageManager] Failed to load Data/games.json:', err);
        this._gamesCache = [];
        return [];
      })
      .finally(() => {
        this._gamesPromise = null;
      });

    return this._gamesPromise;
  }

  getStaffPickGames(allGames = []) {
    const picks = [];
    const seen = new Set();
    for (const wanted of STAFF_PICK_GAME_TITLES) {
      const match = allGames.find(
        (g) => g.title.toLowerCase() === wanted.toLowerCase() || g.title.toLowerCase().includes(wanted.toLowerCase())
      );
      if (match && !seen.has(match.id)) {
        seen.add(match.id);
        picks.push(match);
      }
    }
    for (const g of allGames) {
      if (picks.length >= 6) break;
      if (!seen.has(g.id)) {
        seen.add(g.id);
        picks.push(g);
      }
    }
    return picks;
  }

  installGame(gameObj) {
    if (!gameObj?.title || !gameObj?.url) return null;
    const id = gameObj.id || `game-${_slugify(gameObj.title)}`;
    const existing = this.getInstalledGames();
    if (existing.some((g) => g.id === id)) return id;

    const record = {
      id,
      title: String(gameObj.title).slice(0, 60),
      url: String(gameObj.url),
      icon: String(gameObj.icon || ''),
      category: String(gameObj.category || 'Web Apps').slice(0, 32),
      description: String(gameObj.description || '').slice(0, 220),
      rating: Number(gameObj.rating) || 4.7,
      compatMode: !_isLikelyLocalOrDirectGameUrl(gameObj.url)
    };

    settingsManager.set('installedGames', [...existing, record]);

    let resolvedIcon = '';
    if (record.icon) {
      try {
        resolvedIcon = new URL(record.icon, window.location.href).href;
      } catch {
        resolvedIcon = '';
      }
    }
    registerDynamicAppIcon(record.id, {
      faviconUrl: resolvedIcon,
      glyph: 'gamepad',
      accent: '#f43f5e',
      label: record.title
    });

    appRegistry.register(createStandaloneWebAppManifest({
      id: record.id,
      name: record.title,
      url: record.url,
      category: record.category,
      icon: record.id,
      compatMode: record.compatMode,
      isGame: true
    }));

    this._addToDesktopList(record.id);
    store.emit('packages:changed', { action: 'install-game', appId: record.id });
    return record.id;
  }

  // ── Desktop & Dock Integration Helpers ────────────────────────────────
  isOnDesktop(appId) {
    const list = settingsManager.get('desktopApps');
    return Array.isArray(list) && list.includes(appId);
  }

  toggleDesktopIcon(appId) {
    if (this.isOnDesktop(appId)) {
      this._removeFromDesktopList(appId);
      return false;
    }
    this._addToDesktopList(appId);
    return true;
  }

  _addToDesktopList(appId) {
    const current = Array.isArray(settingsManager.get('desktopApps'))
      ? settingsManager.get('desktopApps').slice()
      : [];
    if (!current.includes(appId)) {
      current.push(appId);
      settingsManager.set('desktopApps', current);
    }
  }

  _removeFromDesktopList(appId) {
    const current = settingsManager.get('desktopApps');
    if (Array.isArray(current) && current.includes(appId)) {
      settingsManager.set('desktopApps', current.filter((id) => id !== appId));
    }
  }

  isPinnedToDock(appId) {
    const list = settingsManager.get('dockPinnedApps');
    return Array.isArray(list) && list.includes(appId);
  }

  togglePinToDock(appId) {
    const current = Array.isArray(settingsManager.get('dockPinnedApps'))
      ? settingsManager.get('dockPinnedApps').slice()
      : [];
    if (current.includes(appId)) {
      settingsManager.set('dockPinnedApps', current.filter((id) => id !== appId));
      return false;
    }
    current.push(appId);
    settingsManager.set('dockPinnedApps', current);
    return true;
  }

  _removeFromDockPinned(appId) {
    const current = settingsManager.get('dockPinnedApps');
    if (Array.isArray(current) && current.includes(appId)) {
      settingsManager.set('dockPinnedApps', current.filter((id) => id !== appId));
    }
  }

  // ── Reviews & Ratings ──────────────────────────────────────────────────
  getUserReviewsMap() {
    const map = settingsManager.get('userStoreReviews');
    return map && typeof map === 'object' ? map : {};
  }

  getCombinedReviews(appId) {
    const item = this.getCatalogItem(appId);
    const base = Array.isArray(item?.reviews) ? item.reviews : [];
    const userMap = this.getUserReviewsMap();
    const mine = userMap[appId];
    if (!mine) return base;
    return [
      {
        author: window.AuthCore?.currentUsername || 'You',
        rating: mine.rating,
        date: 'Your Review',
        title: mine.title,
        body: mine.body,
        isMine: true
      },
      ...base
    ];
  }

  submitReview(appId, { rating, title, body }) {
    const cleanRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
    const cleanTitle = String(title || '').trim().slice(0, 72);
    const cleanBody = String(body || '').trim().slice(0, 320);
    if (!cleanTitle || !cleanBody) return false;

    const current = { ...this.getUserReviewsMap() };
    current[appId] = {
      rating: cleanRating,
      title: cleanTitle,
      body: cleanBody,
      updatedAt: Date.now()
    };
    settingsManager.set('userStoreReviews', current);
    store.emit('packages:changed', { action: 'review', appId });
    return true;
  }
}

export function attachPackageActions(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    const desc = Object.getOwnPropertyDescriptor(_Mixin.prototype, key);
    if (desc) Object.defineProperty(TargetClass.prototype, key, desc);
  }
}
