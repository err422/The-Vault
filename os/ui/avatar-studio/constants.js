import soundEngine from '../../core/SoundEngine.js';

const STUDIO_STYLE_ID = 'vault-avatar-studio-styles';

export const QUICK_SWATCHES = [
  '#f8fafc', '#94a3b8', '#0f172a', '#ef4444', '#f97316', '#fbbf24',
  '#34d399', '#22d3ee', '#38bdf8', '#6366f1', '#a855f7', '#f472b6'
];

export const MONO_PALETTES = [
  { bg1: '#8b5cf6', bg2: '#1e1b4b', fg: '#ffffff' },
  { bg1: '#38bdf8', bg2: '#0c2340', fg: '#ffffff' },
  { bg1: '#f43f5e', bg2: '#2d0b1a', fg: '#ffffff' },
  { bg1: '#10b981', bg2: '#07241e', fg: '#ffffff' },
  { bg1: '#f59e0b', bg2: '#2b1608', fg: '#ffffff' },
  { bg1: '#ec4899', bg2: '#1f0d2b', fg: '#ffffff' },
  { bg1: '#e2e8f0', bg2: '#475569', fg: '#0f172a' },
  { bg1: '#fbbf24', bg2: '#09090b', fg: '#fef08a' }
];

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function clickSfx() {
  try { soundEngine.playClick(); } catch {}
}

function injectStudioStyles() {
  /* Styles imported statically via CSS module */
}

/**
 * Mounts the full Avatar & Call of Duty Emblem Studio into `containerEl`.
 */
