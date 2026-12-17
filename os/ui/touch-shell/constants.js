export const PHONE_DOCK_IDS = ['browser', 'music', 'games', 'settings'];
export const IPAD_DOCK_PINNED_IDS = ['browser', 'music', 'games', 'ugs-hub', 'obsidian-casino', 'profile', 'vault-chat', 'notes', 'settings'];
export const HOME_APP_ORDER = [
  'vault-hub',
  'browser',
  'music',
  'games',
  'ugs-hub',
  'obsidian-casino',
  'profile',
  'vault-chat',
  'wallpaper-studio',
  'notes',
  'file-explorer',
  'vault-math',
  'terminal',
  'calculator',
  'app-store',
  'system-monitor',
  'settings',
  'about'
];

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

