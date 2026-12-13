export const SEARCH_ENGINES = [
  { id: 'duckduckgo', name: 'DuckDuckGo', short: 'DDG', url: 'https://duckduckgo.com/?q=', icon: 'shield' },
  { id: 'google', name: 'Google', short: 'Google', url: 'https://www.google.com/search?q=', icon: 'search' },
  { id: 'youtube', name: 'YouTube', short: 'YouTube', url: 'https://www.youtube.com/results?search_query=', icon: 'video' },
  { id: 'wikipedia', name: 'Wikipedia', short: 'Wiki', url: 'https://en.wikipedia.org/wiki/Special:Search?search=', icon: 'book' }
];

export const DEFAULT_SPEED_DIAL = [
  { id: 'sd-hub', name: 'Vault Hub', url: 'vault:hub', icon: 'vault-hub', isApp: true },
  { id: 'sd-games', name: 'Activity Hub', url: 'vault:games', icon: 'games', isApp: true },
  { id: 'sd-google', name: 'Google', url: 'https://www.google.com/', icon: 'search' },
  { id: 'sd-ddg', name: 'DuckDuckGo', url: 'https://duckduckgo.com/', icon: 'shield' },
  { id: 'sd-youtube', name: 'YouTube', url: 'https://www.youtube.com/', icon: 'video' },
  { id: 'sd-wiki', name: 'Wikipedia', url: 'https://en.wikipedia.org/', icon: 'book' },
  { id: 'sd-github', name: 'GitHub', url: 'https://github.com/', icon: 'code' }
];

export const ENGINE_STORAGE_KEY = 'vault_browser_search_engine_v1';
export const SPEED_DIAL_STORAGE_KEY = 'vault_browser_speed_dial_v1';
export const RECENT_SITES_STORAGE_KEY = 'vault_browser_recent_sites_v1';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}


export function loadSpeedDial() {
  try {
    const raw = localStorage.getItem(SPEED_DIAL_STORAGE_KEY);
    if (!raw) return DEFAULT_SPEED_DIAL.map(item => ({ ...item }));
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_SPEED_DIAL.map(item => ({ ...item }));
    return parsed.filter(item => item && typeof item.name === 'string' && typeof item.url === 'string');
  } catch {
    return DEFAULT_SPEED_DIAL.map(item => ({ ...item }));
  }
}

export function isSpeedDialCustom() {
  try {
    return localStorage.getItem(SPEED_DIAL_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export function saveSpeedDial(items, isIncognito) {
  if (isIncognito) return;
  try {
    localStorage.setItem(SPEED_DIAL_STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

export function loadRecentSites() {
  try {
    const raw = localStorage.getItem(RECENT_SITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(item => item && typeof item.url === 'string' && typeof item.title === 'string').slice(0, 6)
      : [];
  } catch {
    return [];
  }
}

export function saveRecentSites(items, isIncognito) {
  if (isIncognito) return;
  try {
    localStorage.setItem(RECENT_SITES_STORAGE_KEY, JSON.stringify(items.slice(0, 6)));
  } catch {}
}
