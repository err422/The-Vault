export const NAV_SECTIONS = [
  { id: 'appearance', label: 'Appearance', icon: 'palette' },
  { id: 'desktop',    label: 'Desktop & Dock', icon: 'monitor' },
  { id: 'display',    label: 'Display & Audio', icon: 'sliders' },
  { id: 'shortcuts',  label: 'Keyboard Shortcuts', icon: 'keyboard' },
  { id: 'system',     label: 'System & Startup', icon: 'bolt' },
  { id: 'workspace',  label: 'Workspace & Focus', icon: 'shield' },
  { id: 'account',    label: 'Account & Backup', icon: 'user' }
];

export const STARTUP_APP_CHOICES = [
  { id: 'vault-hub', name: 'Vault Hub' },
  { id: 'games', name: 'Activity Hub' },
  { id: 'browser', name: 'Vault Browser' },
  { id: 'notes', name: 'Notes' },
  { id: 'terminal', name: 'Terminal' },
  { id: 'file-explorer', name: 'Files' },
  { id: 'calculator', name: 'Calculator' },
  { id: 'vault-math', name: 'VaultMath Studio' },
  { id: 'system-monitor', name: 'System Monitor' }
];

export const DOCK_APP_CHOICES = [
  { id: 'file-explorer', name: 'File Explorer' },
  { id: 'browser', name: 'Vault Browser' },
  { id: 'games', name: 'Activity Hub' },
  { id: 'profile', name: 'Profile' },
  { id: 'terminal', name: 'Terminal' },
  { id: 'notes', name: 'Notes' },
  { id: 'vault-math', name: 'VaultMath' },
  { id: 'calculator', name: 'Calculator' },
  { id: 'system-monitor', name: 'System Monitor' },
  { id: 'settings', name: 'Settings' },
  { id: 'vault-hub', name: 'Vault Hub' }
];

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderSwitch(id, checked, ariaLabel) {
  return `
    <label class="vset-switch">
      <input type="checkbox" id="${id}" ${checked ? 'checked' : ''} aria-label="${escapeHtml(ariaLabel)}">
      <span class="vset-switch-track"></span>
    </label>
  `;
}
