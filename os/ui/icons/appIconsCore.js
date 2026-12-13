import { uid, wrapDarkGlassTile } from './legacyMaps.js';

export const APP_ICON_SPECS = {
  // 1. The Vault OS Logo: Abstract bank vault dial with concentric notches
  'vault-logo': {
    accent: '#8b5cf6',
    glow: '#a855f7',
    tile: () => {
      const g = uid('vdial');
      return `
        <defs>
          <linearGradient id="${g}" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f5f3ff"/>
            <stop offset="100%" stop-color="#a78bfa"/>
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="14.5" fill="none" stroke="url(#${g})" stroke-width="2" opacity="0.92"/>
        <circle cx="24" cy="24" r="10.2" fill="none" stroke="#c4b5fd" stroke-width="1.2" stroke-dasharray="2.4 2.95" opacity="0.85"/>
        <path d="M24 9.5v3M24 35.5v3M9.5 24h3M35.5 24h3" stroke="#ede9fe" stroke-width="2" stroke-linecap="round"/>
        <path d="M24 24l-5.5-5.5M24 24l6.2-3.4M24 24v7.2" stroke="url(#${g})" stroke-width="2" stroke-linecap="round"/>
        <circle cx="24" cy="24" r="3.2" fill="#8b5cf6" stroke="#f5f3ff" stroke-width="1.6"/>
      `;
    },
    glyph: () => `
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <circle cx="12" cy="12" r="5.6" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="1.8 2.2" opacity="0.8"/>
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
      <path d="M12 12l-3.3-3.2M12 12l3.8-2M12 12v4.2" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/>
      <circle cx="12" cy="12" r="1.8" fill="currentColor"/>
    `
  },

  // 2. Vault Browser: Sleek orbital compass rose with accent ring
  'browser': {
    accent: '#06b6d4',
    glow: '#38bdf8',
    tile: () => {
      const g = uid('vbrw');
      return `
        <defs>
          <linearGradient id="${g}" x1="11" y1="10" x2="37" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#e0f2fe"/>
            <stop offset="55%" stop-color="#38bdf8"/>
            <stop offset="100%" stop-color="#818cf8"/>
          </linearGradient>
        </defs>
        <path d="M24 8.5L36 13v9.2c0 7.6-5.1 13.7-12 16.3-6.9-2.6-12-8.7-12-16.3V13L24 8.5Z" fill="rgba(56,189,248,0.1)" stroke="url(#${g})" stroke-width="1.8" stroke-linejoin="round"/>
        <ellipse cx="24" cy="23.5" rx="13.5" ry="5.4" transform="rotate(-24 24 23.5)" fill="none" stroke="#7dd3fc" stroke-width="1.25" opacity="0.65"/>
        <polygon points="24,14.5 26.8,21.2 31.8,23.5 26.8,25.8 24,32.5 21.2,25.8 16.2,23.5 21.2,21.2" fill="url(#${g})"/>
        <circle cx="24" cy="23.5" r="2.1" fill="#0b0814"/>
      `;
    },
    glyph: () => `
      <path d="M12 3l7.5 2.8v5.5c0 4.8-3.1 8.6-7.5 10.2C7.6 19.9 4.5 16.1 4.5 11.3V5.8L12 3z" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/>
      <polygon points="12,7.2 13.7,10.6 17,12 13.7,13.4 12,16.8 10.3,13.4 7,12 10.3,10.6" fill="currentColor"/>
    `
  },

  // 3. Activity Hub: Modular layered interactive canvas tiles in violet-pink
  'games': {
    accent: '#a855f7',
    glow: '#ec4899',
    tile: () => {
      const g = uid('vact');
      return `
        <defs>
          <linearGradient id="${g}" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f5f3ff"/>
            <stop offset="52%" stop-color="#c084fc"/>
            <stop offset="100%" stop-color="#f472b6"/>
          </linearGradient>
        </defs>
        <rect x="11" y="11" width="11.5" height="11.5" rx="3.2" fill="rgba(168,85,247,0.22)" stroke="url(#${g})" stroke-width="1.85"/>
        <rect x="25.5" y="11" width="11.5" height="11.5" rx="3.2" fill="rgba(236,72,153,0.18)" stroke="url(#${g})" stroke-width="1.85"/>
        <rect x="11" y="25.5" width="11.5" height="11.5" rx="3.2" fill="rgba(236,72,153,0.18)" stroke="url(#${g})" stroke-width="1.85"/>
        <polygon points="28.2,27.2 35.8,31.25 28.2,35.3" fill="url(#${g})"/>
      `;
    },
    glyph: () => `
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.7"/>
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.7"/>
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.7"/>
      <polygon points="14.5,14 20,17 14.5,20" fill="currentColor"/>
    `
  },

  // 4. Vault Hub: Modular bento grid of glowing vault tiles
  'vault-hub': {
    accent: '#8b5cf6',
    glow: '#7c3aed',
    tile: () => {
      const g1 = uid('vhub1');
      const g2 = uid('vhub2');
      return `
        <defs>
          <linearGradient id="${g1}" x1="10" y1="10" x2="26" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#c4b5fd"/>
            <stop offset="100%" stop-color="#7c3aed"/>
          </linearGradient>
          <linearGradient id="${g2}" x1="22" y1="22" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#e9d5ff"/>
            <stop offset="100%" stop-color="#a855f7"/>
          </linearGradient>
        </defs>
        <rect x="10" y="10" width="16.5" height="12.5" rx="3.2" fill="url(#${g1})" opacity="0.95"/>
        <rect x="29" y="10" width="9" height="12.5" rx="3.2" fill="rgba(196,181,253,0.18)" stroke="#c4b5fd" stroke-width="1.5"/>
        <rect x="10" y="25.5" width="9" height="12.5" rx="3.2" fill="rgba(196,181,253,0.18)" stroke="#c4b5fd" stroke-width="1.5"/>
        <rect x="21.5" y="25.5" width="16.5" height="12.5" rx="3.2" fill="url(#${g2})" opacity="0.92"/>
      `;
    },
    glyph: () => `
      <rect x="3" y="3" width="10" height="7.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <rect x="15.5" y="3" width="5.5" height="7.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <rect x="3" y="13.5" width="5.5" height="7.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <rect x="11" y="13.5" width="10" height="7.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.75"/>
    `
  },

  // 5. Profile & Friends: Two overlapping minimalist user silhouettes with active status ring
  'profile': {
    accent: '#8b5cf6',
    glow: '#10b981',
    tile: () => {
      const g = uid('vprf');
      return `
        <defs>
          <linearGradient id="${g}" x1="12" y1="12" x2="34" y2="37" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f5f3ff"/>
            <stop offset="100%" stop-color="#a78bfa"/>
          </linearGradient>
        </defs>
        <circle cx="30.5" cy="17.5" r="4.2" fill="rgba(196,181,253,0.22)" stroke="#a78bfa" stroke-width="1.6"/>
        <path d="M27.5 34h10c0-4.4-2.8-7.4-6.8-7.4-1.3 0-2.5.3-3.5.9" fill="none" stroke="#a78bfa" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="19.5" cy="18.2" r="5" fill="rgba(139,92,246,0.24)" stroke="url(#${g})" stroke-width="1.9"/>
        <path d="M10.5 35.5c.3-5.2 4-8.5 9-8.5s8.7 3.3 9 8.5" fill="rgba(139,92,246,0.18)" stroke="url(#${g})" stroke-width="1.9" stroke-linecap="round"/>
        <circle cx="35.5" cy="12.5" r="3.4" fill="#10b981" stroke="#0d0a18" stroke-width="1.8"/>
      `;
    },
    glyph: () => `
      <circle cx="9.5" cy="8.5" r="3.2" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <path d="M3.5 19.5c.4-3.6 2.8-5.8 6-5.8s5.6 2.2 6 5.8" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
      <circle cx="16.5" cy="9.5" r="2.4" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
      <path d="M16.5 14.2c2.1.4 3.7 2.1 4 4.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.75"/>
    `
  },

  // 6. File Explorer: Layered sleek tabbed folder with subtle depth highlight
  'file-explorer': {
    accent: '#3b82f6',
    glow: '#60a5fa',
    tile: () => {
      const g = uid('vfld');
      return `
        <defs>
          <linearGradient id="${g}" x1="10" y1="15" x2="38" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#93c5fd"/>
            <stop offset="100%" stop-color="#3b82f6"/>
          </linearGradient>
        </defs>
        <path d="M10 14.5c0-1.9 1.5-3.5 3.5-3.5h7.2l2.8 3.2h11c1.9 0 3.5 1.5 3.5 3.5v4.3H10v-7.5z" fill="rgba(96,165,250,0.28)" stroke="#93c5fd" stroke-width="1.5" stroke-linejoin="round"/>
        <rect x="9.5" y="18.2" width="29" height="18.3" rx="3.8" fill="rgba(59,130,246,0.22)" stroke="url(#${g})" stroke-width="1.9"/>
        <line x1="14" y1="22.4" x2="34" y2="22.4" stroke="#dbeafe" stroke-width="1.3" stroke-linecap="round" opacity="0.65"/>
      `;
    },
    glyph: () => `
      <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h4.4l2 2.4h6.6A2.5 2.5 0 0 1 21 9.9v7.6A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-10z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>
      <line x1="3" y1="10.2" x2="21" y2="10.2" stroke="currentColor" stroke-width="1.4" opacity="0.65"/>
    `
  },

  // 7. Terminal: Rounded dark terminal frame with chevron and underscore cursor
  'terminal': {
    accent: '#10b981',
    glow: '#34d399',
    tile: () => `
      <rect x="9.5" y="11" width="29" height="26" rx="4.8" fill="rgba(16,185,129,0.1)" stroke="#6ee7b7" stroke-width="1.8"/>
      <line x1="9.5" y1="17.5" x2="38.5" y2="17.5" stroke="#6ee7b7" stroke-width="1.2" opacity="0.45"/>
      <circle cx="13.5" cy="14.3" r="1.1" fill="#6ee7b7" opacity="0.8"/>
      <circle cx="17" cy="14.3" r="1.1" fill="#6ee7b7" opacity="0.5"/>
      <path d="M15 23l4.6 4-4.6 4" fill="none" stroke="#34d399" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="22.5" y1="31" x2="31" y2="31" stroke="#ecfdf5" stroke-width="2.2" stroke-linecap="round"/>
    `,
    glyph: () => `
      <rect x="3" y="4.5" width="18" height="15" rx="2.8" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <path d="M7.2 10l3.2 2.5-3.2 2.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="12.5" y1="15" x2="16.8" y2="15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    `
  },

  // 8. Notes: Folded-corner document sheet with crisp ruled lines
  'notes': {
    accent: '#f59e0b',
    glow: '#fbbf24',
    tile: () => `
      <path d="M13 10.5h14.5L35 18v19.5a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2v-25a2 2 0 0 1 2-2z" fill="rgba(245,158,11,0.12)" stroke="#fcd34d" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M27.5 10.5V18H35" fill="none" stroke="#fcd34d" stroke-width="1.8" stroke-linejoin="round"/>
      <line x1="15.5" y1="22.5" x2="30.5" y2="22.5" stroke="#fef3c7" stroke-width="1.8" stroke-linecap="round"/>
      <line x1="15.5" y1="27.5" x2="30.5" y2="27.5" stroke="#fde68a" stroke-width="1.8" stroke-linecap="round" opacity="0.82"/>
      <line x1="15.5" y1="32.5" x2="25" y2="32.5" stroke="#fcd34d" stroke-width="1.8" stroke-linecap="round" opacity="0.65"/>
    `,
    glyph: () => `
      <path d="M6 3.5h8.2L18.5 8v12.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 6 3.5z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>
      <path d="M14 3.5V8h4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
      <line x1="8" y1="12" x2="15.5" y2="12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
      <line x1="8" y1="15.8" x2="13.2" y2="15.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    `
  },

  // 9. Settings: Precision machined gear with inner ring cutout
  'settings': {
    accent: '#94a3b8',
    glow: '#a78bfa',
    tile: () => {
      const g = uid('vset');
      return `
        <defs>
          <linearGradient id="${g}" x1="12" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f8fafc"/>
            <stop offset="100%" stop-color="#94a3b8"/>
          </linearGradient>
        </defs>
        <path d="M21.4 9.6h5.2l.9 3.2c1 .3 2 .7 2.9 1.2l2.9-1.6 3.7 3.7-1.6 2.9c.5.9.9 1.9 1.2 2.9l3.2.9v5.2l-3.2.9c-.3 1-.7 2-1.2 2.9l1.6 2.9-3.7 3.7-2.9-1.6c-.9.5-1.9.9-2.9 1.2l-.9 3.2h-5.2l-.9-3.2c-1-.3-2-.7-2.9-1.2l-2.9 1.6-3.7-3.7 1.6-2.9c-.5-.9-.9-1.9-1.2-2.9l-3.2-.9v-5.2l3.2-.9c.3-1 .7-2 1.2-2.9l-1.6-2.9 3.7-3.7 2.9 1.6c.9-.5 1.9-.9 2.9-1.2l.9-3.2z" fill="rgba(148,163,184,0.16)" stroke="url(#${g})" stroke-width="1.7" stroke-linejoin="round"/>
        <circle cx="24" cy="24" r="6.2" fill="#0d0a18" stroke="#c4b5fd" stroke-width="1.8"/>
        <circle cx="24" cy="24" r="2.2" fill="#e2e8f0"/>
      `;
    },
    glyph: () => `
      <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
    `
  },

  // 10. App Store: Minimalist geometric shopping bag with A-frame app prism
  'app-store': {
    accent: '#6366f1',
    glow: '#38bdf8',
    tile: () => {
      const g = uid('vast');
      return `
        <defs>
          <linearGradient id="${g}" x1="12" y1="12" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#e0e7ff"/>
            <stop offset="100%" stop-color="#818cf8"/>
          </linearGradient>
        </defs>
        <path d="M18.5 16v-2.2a5.5 5.5 0 0 1 11 0V16" fill="none" stroke="#c7d2fe" stroke-width="1.9" stroke-linecap="round"/>
        <path d="M11.5 16h25l-1.8 20.2a2.5 2.5 0 0 1-2.5 2.3H15.8a2.5 2.5 0 0 1-2.5-2.3L11.5 16z" fill="rgba(99,102,241,0.16)" stroke="url(#${g})" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M24 21.2l-5.2 10.6M24 21.2l5.2 10.6M20.3 29.2h7.4" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    },
    glyph: () => `
      <path d="M8.5 8V6.8a3.5 3.5 0 0 1 7 0V8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M4.5 8h15l-1 11.2a1.8 1.8 0 0 1-1.8 1.6H7.3a1.8 1.8 0 0 1-1.8-1.6L4.5 8z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>
      <path d="M12 11.2L9.2 17M12 11.2L14.8 17M10 15.6h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    `
  },

  // 11. Calculator: Four-quadrant operator grid (+, -, x, =)
  'calculator': {
    accent: '#f59e0b',
    glow: '#a855f7',
    tile: () => `
      <rect x="10" y="10" width="12.5" height="12.5" rx="3" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.16)" stroke-width="1.2"/>
      <rect x="25.5" y="10" width="12.5" height="12.5" rx="3" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.16)" stroke-width="1.2"/>
      <rect x="10" y="25.5" width="12.5" height="12.5" rx="3" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.16)" stroke-width="1.2"/>
      <rect x="25.5" y="25.5" width="12.5" height="12.5" rx="3" fill="#f59e0b"/>
      <path d="M16.25 13.4v5.7M13.4 16.25h5.7" stroke="#f8fafc" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M28.9 16.25h5.7" stroke="#f8fafc" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M13.9 29.4l4.7 4.7M18.6 29.4l-4.7 4.7" stroke="#f8fafc" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M28.9 30.2h5.7M28.9 33.4h5.7" stroke="#0b0814" stroke-width="2" stroke-linecap="round"/>
    `,
    glyph: () => `
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <line x1="12" y1="3.5" x2="12" y2="20.5" stroke="currentColor" stroke-width="1.2" opacity="0.45"/>
      <line x1="3.5" y1="12" x2="20.5" y2="12" stroke="currentColor" stroke-width="1.2" opacity="0.45"/>
      <path d="M7.8 6.3v3M6.3 7.8h3M14.8 7.8h3M6.6 15l2.4 2.4M9 15l-2.4 2.4M14.8 15.4h3M14.8 17.4h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
    `
  },

  // 11b. VaultMath Studio: Luminous coordinate axes, smooth sine curve, and crisp integral accent
  'vault-math': {
    accent: '#38bdf8',
    glow: '#818cf8',
    tile: () => `
      <rect x="9.5" y="9.5" width="29" height="29" rx="6" fill="rgba(56,189,248,0.08)" stroke="rgba(129,140,248,0.34)" stroke-width="1.2"/>
      <line x1="13" y1="24" x2="35" y2="24" stroke="rgba(248,250,252,0.28)" stroke-width="1.1"/>
      <line x1="24" y1="13" x2="24" y2="35" stroke="rgba(248,250,252,0.28)" stroke-width="1.1"/>
      <path d="M12.5 29.5 C16.5 14, 20.5 14, 24 24 C27.5 34, 31.5 34, 35.5 18.5" fill="none" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="18.2" cy="18.2" r="2.3" fill="#f472b6" stroke="#0b0f17" stroke-width="1"/>
      <circle cx="29.8" cy="29.8" r="2.3" fill="#fbbf24" stroke="#0b0f17" stroke-width="1"/>
    `,
    glyph: () => `
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <line x1="5.5" y1="12" x2="18.5" y2="12" stroke="currentColor" stroke-width="1" opacity="0.4"/>
      <line x1="12" y1="5.5" x2="12" y2="18.5" stroke="currentColor" stroke-width="1" opacity="0.4"/>
      <path d="M5.5 15.2 C8 7, 10 7, 12 12 C14 17, 16 17, 18.5 8.8" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
    `
  },

  // 12. System Monitor: Crisp live EKG heartbeat pulse wave inside dark monitor frame
  'system-monitor': {
    accent: '#10b981',
    glow: '#06b6d4',
    tile: () => `
      <rect x="9" y="11" width="30" height="21.5" rx="3.8" fill="rgba(16,185,129,0.1)" stroke="#94a3b8" stroke-width="1.75"/>
      <path d="M18.5 37h11M24 32.5V37" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M11.8 22.5h5.6l2.4-6.2 3.2 11.4 2.8-7.4 1.9 2.2h8.5" fill="none" stroke="#34d399" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    glyph: () => `
      <rect x="3" y="4.5" width="18" height="12.5" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <path d="M8.5 20.5h7M12 17v3.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
      <path d="M5.2 11h3l1.6-3.4 2.1 6.4 1.8-4.2 1.2 1.2h3.9" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
    `
  },

  // 13. About & What's New: Clean geometric information emblem with concentric aura ring
  'about': {
    accent: '#8b5cf6',
    glow: '#c084fc',
    tile: () => `
      <circle cx="24" cy="24" r="15" fill="none" stroke="#a855f7" stroke-width="1.15" opacity="0.38"/>
      <circle cx="24" cy="24" r="10.8" fill="rgba(139,92,246,0.16)" stroke="#d8b4fe" stroke-width="1.8"/>
      <circle cx="24" cy="18.2" r="1.6" fill="#f5f3ff"/>
      <line x1="24" y1="22.4" x2="24" y2="30.2" stroke="#f5f3ff" stroke-width="2.3" stroke-linecap="round"/>
    `,
    glyph: () => `
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <circle cx="12" cy="8.2" r="1.1" fill="currentColor"/>
      <line x1="12" y1="11.2" x2="12" y2="16.2" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    `
  },

  // 14. Vault+ Admin: Sharp geometric three-point crown in brushed gold vector
  'vault-plus-admin': {
    accent: '#f59e0b',
    glow: '#fbbf24',
    tile: () => {
      const g = uid('vcrn');
      return `
        <defs>
          <linearGradient id="${g}" x1="11" y1="13" x2="37" y2="35" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="50%" stop-color="#f59e0b"/>
            <stop offset="100%" stop-color="#b45309"/>
          </linearGradient>
        </defs>
        <path d="M11 32.5L13.6 17l6.8 6.4L24 14l3.6 9.4 6.8-6.4L37 32.5H11z" fill="url(#${g})" stroke="#fef3c7" stroke-width="1.3" stroke-linejoin="round"/>
        <rect x="11.5" y="34.5" width="25" height="2.4" rx="1.2" fill="#fbbf24"/>
      `;
    },
    glyph: () => `
      <path d="M3.5 17.5L5.4 7.5l4.4 4.2L12 5.5l2.2 6.2 4.4-4.2 1.9 10H3.5z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>
      <line x1="4" y1="20" x2="20" y2="20" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
    `
  },

  // 14b. Vault Debug Console: Precision obsidian telemetry radar & terminal chevron
};
