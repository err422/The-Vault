import settingsManager from '../../core/SettingsManager.js';
import { getDesktopSizeSpec } from '../DesktopGrid.js';

export const DEFAULT_ICONS = [
  { appId: 'file-explorer', label: 'File Explorer', icon: 'file-explorer' },
  { appId: 'browser',       label: 'Browser',       icon: 'browser' },
  { appId: 'music',         label: 'Vault Music',   icon: 'music' },
  { appId: 'games',         label: 'Activity Hub',  icon: 'games' },
  { appId: 'terminal',      label: 'Terminal',      icon: 'terminal' },
  { appId: 'notes',         label: 'Notes',         icon: 'notes' },
  { appId: 'vault-math',    label: 'VaultMath',     icon: 'vault-math' },
  { appId: 'settings',      label: 'Settings',      icon: 'settings' },
  { appId: 'vault-hub',       label: 'Vault Hub',       icon: 'vault-hub' },
  { appId: 'obsidian-casino', label: 'Obsidian Casino', icon: 'obsidian-casino' },
  { appId: 'vault-versus',    label: 'Vault Versus',    icon: 'vault-versus' },
  { appId: 'vault-locker',    label: 'Vault Locker',    icon: 'vault-locker' },
  { appId: 'profile',         label: 'Profile',         icon: 'profile' }
];

export function _getSizeSpec() {
  return getDesktopSizeSpec();
}


export const SHORTCUT_STORAGE_KEY = 'vaultos_custom_shortcuts';
export const LAYOUT_STORAGE_KEY = 'vaultos_desktop_layout_v1';
export const DRAG_THRESHOLD = 5;
export const DEFAULT_GREETING_SUBTITLE = 'Focus on what matters today.';

export function _loadCustomShortcuts() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SHORTCUT_STORAGE_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) =>
      item && typeof item.id === 'string' &&
      typeof item.label === 'string' && item.label.trim() &&
      typeof item.url === 'string' && /^https?:\/\//i.test(item.url) &&
      item.appId === 'browser'
    );
  } catch (err) {
    console.warn('[Desktop] Failed to read website shortcuts:', err);
    return [];
  }
}

export const DEFAULT_ICONS_BY_ID = new Map(DEFAULT_ICONS.map((item) => [item.appId, item]));
export const DEFAULT_DESKTOP_APP_IDS = DEFAULT_ICONS.map((item) => item.appId);
export const STUDY_HIDDEN_APP_IDS = new Set(['games', 'ugs-hub', 'obsidian-casino', 'vault-versus']);

export const dState = {
  customShortcuts: _loadCustomShortcuts(),
  _root: null,
  _iconGrid: null,
  _dropGhost: null,
  _greetingEl: null,
  _greetingTitleEl: null,
  _greetingSubEl: null,
  _desktopQuip: '',
  _desktopQuipFadeTimer: null,
  _selectedIcon: null,
  _iconPositions: Object.create(null),
  _iconElements: new Map(),
  _resizeObserver: null,
  _resizeHandler: null,
};
