import store from '../Store.js';
import {
  PRESET_SNAPSHOT_KEYS,
  BUILT_IN_PRESETS,
  DEFAULT_SETTINGS
} from './presetsAndDefaults.js';

const STORAGE_KEY = 'vault_os_settings_v1';
const WINDOW_SESSION_KEY = 'vault_os_window_session_v1';

class _Mixin {
  exportSettingsJson() {
    const payload = {
      vaultosSettingsVersion: 2,
      exportedAt: new Date().toISOString(),
      settings: this.getAll()
    };
    return JSON.stringify(payload, null, 2);
  }

  importSettingsJson(rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      const incoming = parsed?.settings && typeof parsed.settings === 'object' ? parsed.settings : parsed;
      if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
        return { ok: false, count: 0, error: 'Invalid settings backup format.' };
      }
      const allowedKeys = Object.keys(DEFAULT_SETTINGS).concat(['desktopApps']);
      const cleanPatch = {};
      for (const key of allowedKeys) {
        if (Object.prototype.hasOwnProperty.call(incoming, key)) {
          cleanPatch[key] = incoming[key];
        }
      }
      const count = Object.keys(cleanPatch).length;
      if (count === 0) {
        return { ok: false, count: 0, error: 'No recognizable VaultOS settings found in that JSON file.' };
      }
      this.setMultiple(cleanPatch);
      return { ok: true, count };
    } catch (err) {
      return { ok: false, count: 0, error: err?.message || 'Could not parse JSON settings file.' };
    }
  }

  getPersonalizationSnapshot() {
    const snap = {};
    for (const key of PRESET_SNAPSHOT_KEYS) {
      if (this._settings[key] !== undefined) {
        snap[key] = JSON.parse(JSON.stringify(this._settings[key]));
      }
    }
    return snap;
  }

  applyWorkspacePreset(presetOrId) {
    let snapshot = null;
    if (typeof presetOrId === 'string') {
      const builtIn = BUILT_IN_PRESETS.find((p) => p.id === presetOrId);
      const custom = (this._settings.workspacePresets || []).find((p) => p.id === presetOrId);
      snapshot = builtIn?.snapshot || custom?.snapshot || null;
    } else if (presetOrId && typeof presetOrId === 'object') {
      snapshot = presetOrId.snapshot || presetOrId;
    }
    if (!snapshot || typeof snapshot !== 'object') return false;

    const cleanPatch = {};
    for (const key of PRESET_SNAPSHOT_KEYS) {
      if (Object.prototype.hasOwnProperty.call(snapshot, key)) {
        cleanPatch[key] = JSON.parse(JSON.stringify(snapshot[key]));
      }
    }
    if (Object.keys(cleanPatch).length === 0) return false;
    this.setMultiple(cleanPatch);
    return true;
  }

  saveCustomPreset(name) {
    const cleanName = String(name || '').trim().slice(0, 36) || `My Setup ${(this._settings.workspacePresets?.length || 0) + 1}`;
    const preset = {
      id: `custom-${Date.now().toString(36)}`,
      name: cleanName,
      createdAt: Date.now(),
      snapshot: this.getPersonalizationSnapshot()
    };
    const next = [preset, ...(this._settings.workspacePresets || [])].slice(0, 12);
    this.set('workspacePresets', next);
    return preset;
  }

  deleteCustomPreset(id) {
    const next = (this._settings.workspacePresets || []).filter((p) => p.id !== id);
    this.set('workspacePresets', next);
  }

  exportShareCode() {
    const payload = {
      v: 1,
      s: this.getPersonalizationSnapshot()
    };
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return `VAULT-SETUP-1:${btoa(bin)}`;
  }

  importShareCode(rawCode) {
    try {
      const trimmed = String(rawCode || '').trim();
      if (!trimmed) return { ok: false, error: 'Paste a VAULT-SETUP-1 share code first.' };
      const encoded = trimmed.startsWith('VAULT-SETUP-1:')
        ? trimmed.slice('VAULT-SETUP-1:'.length).trim()
        : trimmed;
      const bin = atob(encoded);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const decoded = new TextDecoder().decode(bytes);
      const parsed = JSON.parse(decoded);
      const incoming = parsed?.s && typeof parsed.s === 'object' ? parsed.s : parsed;
      if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
        return { ok: false, error: 'Invalid setup code format.' };
      }
      const ok = this.applyWorkspacePreset(incoming);
      if (!ok) return { ok: false, error: 'No recognizable VaultOS setup fields found in that code.' };
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not decode that share code. Make sure you copied the entire string.' };
    }
  }

  resetSettingsOnly() {
    this._settings = { ...DEFAULT_SETTINGS };
    this._save();
    this.applyAll();
    store.emit('settings:changed', { key: null, settings: this.getAll() });
  }

  /**
   * Save / load open window list for the "Restore Open Windows" startup option.
   */
  saveWindowSession(windowsList) {
    try {
      const compact = (Array.isArray(windowsList) ? windowsList : [])
        .filter((w) => w && w.appId && w.appId !== 'about' && !w.incognito)
        .slice(0, 8)
        .map((w) => ({
          appId: w.appId,
          bounds: w.bounds ? {
            x: Math.round(w.bounds.x),
            y: Math.round(w.bounds.y),
            width: Math.round(w.bounds.width),
            height: Math.round(w.bounds.height)
          } : null
        }));
      localStorage.setItem(WINDOW_SESSION_KEY, JSON.stringify(compact));
    } catch {}
  }

  loadWindowSession() {
    try {
      const raw = localStorage.getItem(WINDOW_SESSION_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  async factoryReset() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(WINDOW_SESSION_KEY);
      localStorage.removeItem('vault_os_prefs');
      localStorage.removeItem('vaultos_desktop_layout_v1');
      localStorage.removeItem('vaultos_dock_pinned_v1');
      localStorage.removeItem('vaultos_onboarded_v4');
      localStorage.removeItem('vault_browser_guide_seen_v3');
      localStorage.removeItem('vaultos_onboarding_cache_v2');
      localStorage.removeItem('vaultos_device_profiles_v1');
      localStorage.removeItem('vaultos_guest_tour_seen_v2_desktop');
      localStorage.removeItem('vaultos_guest_tour_seen_v2_mobile');

      if (window.indexedDB) {
        indexedDB.deleteDatabase('vault_os_vfs_v1');
      }

      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('vault_vfs:')) keysToRemove.push(k);
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));

      window.location.reload();
    } catch (err) {
      console.error('[SettingsManager] Factory reset failed:', err);
    }
  }
}

export function attachPresetsAndSession(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    const desc = Object.getOwnPropertyDescriptor(_Mixin.prototype, key);
    if (desc) Object.defineProperty(TargetClass.prototype, key, desc);
  }
}
