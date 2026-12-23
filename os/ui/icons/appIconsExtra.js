import { uid, wrapDarkGlassTile } from './legacyMaps.js';

export const APP_ICON_SPECS_EXTRA = {
  'vault-debug': {
    accent: '#22d3ee',
    glow: '#8b5cf6',
    tile: () => `
      <rect x="9.5" y="10.5" width="29" height="27" rx="6" fill="rgba(12,14,22,0.88)" stroke="#38bdf8" stroke-width="1.5"/>
      <line x1="9.5" y1="17" x2="38.5" y2="17" stroke="rgba(167,139,250,0.45)" stroke-width="1.2"/>
      <path d="M15 23.2l4 3.2-4 3.2" fill="none" stroke="#a78bfa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M22 29.5h4.5l2-4.8 2.2 6.6 1.8-3.6h2.2" fill="none" stroke="#22d3ee" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    glyph: () => `
      <rect x="3" y="4" width="18" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <path d="M7 10.5l2.6 2-2.6 2" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M11.5 14.5h2.2l1.2-3 1.4 4.2 1-2.2h1.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    `
  },

  // 15. Focus Pomodoro: Warm amber/emerald hourglass & precision focus ring
  'focus-pomodoro': {
    accent: '#f59e0b',
    glow: '#10b981',
    tile: () => {
      const g = uid('vpomo');
      return `
        <defs>
          <linearGradient id="${g}" x1="12" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fde68a"/>
            <stop offset="55%" stop-color="#f59e0b"/>
            <stop offset="100%" stop-color="#10b981"/>
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="14" fill="rgba(245,158,11,0.10)" stroke="rgba(255,255,255,0.16)" stroke-width="1.6"/>
        <path d="M24 10a14 14 0 1 1-11.2 22.4" fill="none" stroke="url(#${g})" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M24 15.5v8.5l5.5 3.4" fill="none" stroke="#fef3c7" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="24" cy="24" r="2.2" fill="#f59e0b"/>
      `;
    },
    glyph: () => `
      <circle cx="12" cy="12.5" r="8" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <path d="M12 8.5v4.2l3 1.8" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M9.5 2.5h5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
    `
  },

  // 16. Pixel Canvas: Crisp layered pixel mosaic & studio stylus
  'pixel-canvas': {
    accent: '#ec4899',
    glow: '#8b5cf6',
    tile: () => `
      <rect x="10" y="10" width="8.5" height="8.5" rx="2" fill="#f472b6"/>
      <rect x="19.75" y="10" width="8.5" height="8.5" rx="2" fill="#a855f7"/>
      <rect x="29.5" y="10" width="8.5" height="8.5" rx="2" fill="rgba(56,189,248,0.28)" stroke="#38bdf8" stroke-width="1.2"/>
      <rect x="10" y="19.75" width="8.5" height="8.5" rx="2" fill="#38bdf8"/>
      <rect x="19.75" y="19.75" width="8.5" height="8.5" rx="2" fill="#fde047"/>
      <rect x="29.5" y="19.75" width="8.5" height="8.5" rx="2" fill="#ec4899" opacity="0.88"/>
      <rect x="10" y="29.5" width="8.5" height="8.5" rx="2" fill="rgba(168,85,247,0.22)" stroke="#c084fc" stroke-width="1.2"/>
      <rect x="19.75" y="29.5" width="8.5" height="8.5" rx="2" fill="#34d399"/>
      <rect x="29.5" y="29.5" width="8.5" height="8.5" rx="2" fill="#818cf8"/>
    `,
    glyph: () => `
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" fill="currentColor" opacity="0.85"/>
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" fill="currentColor" opacity="0.85"/>
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.6"/>
    `
  },

  // 17. Synth & Soundboard: Tactile pad matrix + luminous audio wave
  'synth-soundboard': {
    accent: '#06b6d4',
    glow: '#a855f7',
    tile: () => `
      <rect x="10" y="11" width="7.8" height="7.8" rx="2.2" fill="#22d3ee"/>
      <rect x="20.1" y="11" width="7.8" height="7.8" rx="2.2" fill="rgba(255,255,255,0.12)" stroke="#67e8f9" stroke-width="1.2"/>
      <rect x="30.2" y="11" width="7.8" height="7.8" rx="2.2" fill="#a855f7"/>
      <rect x="10" y="21.1" width="7.8" height="7.8" rx="2.2" fill="rgba(255,255,255,0.10)" stroke="#c084fc" stroke-width="1.2"/>
      <rect x="20.1" y="21.1" width="7.8" height="7.8" rx="2.2" fill="#f472b6"/>
      <rect x="30.2" y="21.1" width="7.8" height="7.8" rx="2.2" fill="rgba(255,255,255,0.12)" stroke="#38bdf8" stroke-width="1.2"/>
      <path d="M11 35h5l2.5-3.2 3.2 5.4 3.1-5.8 2.8 4.4 2.4-2.2H37" fill="none" stroke="#67e8f9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    glyph: () => `
      <rect x="3.5" y="4" width="6.5" height="6.5" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <rect x="14" y="4" width="6.5" height="6.5" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <path d="M3.5 17h3.5l2-3 2.5 5 2.5-5 2 3H20.5" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
    `
  },

  // 18. Quick Tasks Kanban: Three precision columns with completion check
  'quick-tasks': {
    accent: '#10b981',
    glow: '#38bdf8',
    tile: () => `
      <rect x="9.5" y="11" width="8" height="26" rx="2.5" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)" stroke-width="1.3"/>
      <rect x="20" y="11" width="8" height="20" rx="2.5" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="1.5"/>
      <rect x="30.5" y="11" width="8" height="14" rx="2.5" fill="rgba(16,185,129,0.26)" stroke="#34d399" stroke-width="1.5"/>
      <path d="M31.2 32.2l2.3 2.3 4.8-5" fill="none" stroke="#34d399" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    glyph: () => `
      <rect x="3.5" y="4.5" width="4.5" height="15" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <rect x="9.75" y="4.5" width="4.5" height="11" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <rect x="16" y="4.5" width="4.5" height="8" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.6"/>
    `
  },

  // 19. Curated Web App Icons
  'web-youtube': {
    accent: '#ef4444',
    glow: '#f87171',
    tile: () => `
      <rect x="9" y="14" width="30" height="20" rx="5.5" fill="rgba(239,68,68,0.26)" stroke="#f87171" stroke-width="1.8"/>
      <polygon points="21,19.2 30.2,24 21,28.8" fill="#fef2f2"/>
    `,
    glyph: () => `<rect x="3" y="6" width="18" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="1.75"/><polygon points="10,9.2 15.5,12 10,14.8" fill="currentColor"/>`
  },
  'web-spotify': {
    accent: '#22c55e',
    glow: '#4ade80',
    tile: () => `
      <circle cx="24" cy="24" r="13.5" fill="rgba(34,197,94,0.2)" stroke="#4ade80" stroke-width="1.8"/>
      <path d="M16.5 19.5c4.8-1.4 10.6-1.1 15 1.3" fill="none" stroke="#dcfce7" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M18 24.4c3.9-1.1 8.5-.8 12.1 1.1" fill="none" stroke="#bbf7d0" stroke-width="2" stroke-linecap="round"/>
      <path d="M19.5 29c3-.8 6.5-.5 9.2.9" fill="none" stroke="#86efac" stroke-width="1.8" stroke-linecap="round"/>
    `,
    glyph: () => `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 9.8c2.6-.7 5.8-.5 8.2.8M8.8 12.6c2.1-.5 4.7-.4 6.6.7M9.7 15.3c1.6-.4 3.5-.3 5 .5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`
  },
  'web-discord': {
    accent: '#5865f2',
    glow: '#818cf8',
    tile: () => `
      <path d="M15.2 14.5c2.2-1 4.6-1.5 6.8-1.6l.8 1.6c2.2 0 4.4 0 6.4 0l.8-1.6c2.2.1 4.6.6 6.8 1.6 2.6 4 3.5 8.2 3.2 12.8-2.4 1.8-5 3-7.8 3.7l-1.4-2.1c1-.4 2-.9 2.9-1.5M14.3 27.4c.9.6 1.9 1.1 2.9 1.5l-1.4 2.1c-2.8-.7-5.4-1.9-7.8-3.7-.3-4.6.6-8.8 3.2-12.8" fill="rgba(88,101,242,0.22)" stroke="#a5b4fc" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="19.5" cy="23.2" r="2.1" fill="#e0e7ff"/>
      <circle cx="28.5" cy="23.2" r="2.1" fill="#e0e7ff"/>
    `,
    glyph: () => `<rect x="4" y="6.5" width="16" height="11" rx="4" fill="none" stroke="currentColor" stroke-width="1.75"/><circle cx="9.5" cy="12" r="1.2" fill="currentColor"/><circle cx="14.5" cy="12" r="1.2" fill="currentColor"/>`
  },
  'web-docs': {
    accent: '#3b82f6',
    glow: '#60a5fa',
    tile: () => `
      <path d="M14 10h13l7 7v20a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V12a2 2 0 0 1 2-2z" fill="rgba(59,130,246,0.2)" stroke="#93c5fd" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M27 10v7h7" fill="none" stroke="#93c5fd" stroke-width="1.8" stroke-linejoin="round"/>
      <line x1="16.5" y1="22.5" x2="29.5" y2="22.5" stroke="#eff6ff" stroke-width="1.9" stroke-linecap="round"/>
      <line x1="16.5" y1="27.2" x2="29.5" y2="27.2" stroke="#bfdbfe" stroke-width="1.9" stroke-linecap="round"/>
      <line x1="16.5" y1="31.9" x2="24.5" y2="31.9" stroke="#93c5fd" stroke-width="1.9" stroke-linecap="round"/>
    `,
    glyph: () => `<path d="M6 3.5h8l4.5 4.5v12.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 6 3.5z" fill="none" stroke="currentColor" stroke-width="1.75"/><line x1="8" y1="12" x2="15.5" y2="12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><line x1="8" y1="16" x2="13.5" y2="16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`
  },
  'web-photopea': {
    accent: '#14b8a6',
    glow: '#2dd4bf',
    tile: () => `
      <rect x="10.5" y="10.5" width="27" height="27" rx="6" fill="rgba(20,184,166,0.2)" stroke="#5eead4" stroke-width="1.8"/>
      <path d="M18.5 31.5V16.5h6.2a4.6 4.6 0 0 1 0 9.2h-6.2" fill="none" stroke="#f0fdfa" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    glyph: () => `<rect x="4" y="4" width="16" height="16" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9 16V8h3.5a2.5 2.5 0 0 1 0 5H9" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`
  },
  'web-desmos': {
    accent: '#22c55e',
    glow: '#38bdf8',
    tile: () => `
      <rect x="10" y="10" width="28" height="28" rx="5.5" fill="rgba(34,197,94,0.14)" stroke="#4ade80" stroke-width="1.6"/>
      <path d="M13 31C18 14 23 14 26 24s6 10 9-9" fill="none" stroke="#86efac" stroke-width="2.3" stroke-linecap="round"/>
    `,
    glyph: () => `<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6.5 16c2.5-8 5-8 6.5-3s3 5 4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`
  },
  'web-wikipedia': {
    accent: '#94a3b8',
    glow: '#e2e8f0',
    tile: () => `
      <circle cx="24" cy="24" r="13.5" fill="rgba(148,163,184,0.16)" stroke="#cbd5e1" stroke-width="1.7"/>
      <path d="M14.5 18.5l4 11.5 3.5-8.5 3.5 8.5 4-11.5" fill="none" stroke="#f8fafc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    glyph: () => `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M7.5 9.2l2 5.8 2.5-4.4 2.5 4.4 2-5.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`
  },
  'web-codepen': {
    accent: '#f59e0b',
    glow: '#fbbf24',
    tile: () => `
      <polygon points="24,10 36,18 36,30 24,38 12,30 12,18" fill="rgba(245,158,11,0.14)" stroke="#fde68a" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M12 18l12 8 12-8M12 30l12-8 12 8M24 10v8M24 30v8" fill="none" stroke="#fbbf24" stroke-width="1.5" stroke-linejoin="round"/>
    `,
    glyph: () => `<polygon points="12,3 20,8.5 20,15.5 12,21 4,15.5 4,8.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M4 8.5l8 5.5 8-5.5M4 15.5l8-5.5 8 5.5" fill="none" stroke="currentColor" stroke-width="1.3"/>`
  },
  'web-twitch': {
    accent: '#9146ff',
    glow: '#c084fc',
    tile: () => `
      <path d="M12 11h24v16.5l-5.5 5.5h-5.2L21 37v-4h-9V11z" fill="rgba(145,70,255,0.22)" stroke="#d8b4fe" stroke-width="1.8" stroke-linejoin="round"/>
      <line x1="21.5" y1="17" x2="21.5" y2="23.5" stroke="#faf5ff" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="28.5" y1="17" x2="28.5" y2="23.5" stroke="#faf5ff" stroke-width="2.2" stroke-linecap="round"/>
    `,
    glyph: () => `<path d="M5 4h14v10l-3.5 3.5h-3L9.5 20v-2.5H5V4z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><line x1="10.5" y1="8" x2="10.5" y2="12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><line x1="14.5" y1="8" x2="14.5" y2="12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`
  },
  'web-notion': {
    accent: '#e2e8f0',
    glow: '#94a3b8',
    tile: () => `
      <rect x="11.5" y="10.5" width="25" height="27" rx="4.5" fill="rgba(226,232,240,0.12)" stroke="#e2e8f0" stroke-width="1.8"/>
      <path d="M18 30V18l12 12V18" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    glyph: () => `<rect x="4.5" y="4" width="15" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8.5 15.5v-7l7 7v-7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`
  },

  // 20. Vault Music: Obsidian glass studio disc & luminous crimson-violet acoustic wave
  'music': {
    accent: '#f43f5e',
    glow: '#a855f7',
    tile: () => {
      const g = uid('vmus');
      return `
        <defs>
          <linearGradient id="${g}" x1="11" y1="10" x2="37" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fda4af"/>
            <stop offset="52%" stop-color="#f43f5e"/>
            <stop offset="100%" stop-color="#a855f7"/>
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="14.2" fill="rgba(244,63,94,0.12)" stroke="url(#${g})" stroke-width="1.65"/>
        <path d="M21 28.5V15.8l12-2.6v12.4" fill="none" stroke="#fff1f2" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="17.8" cy="29.4" r="3.4" fill="url(#${g})" stroke="#fff1f2" stroke-width="1.4"/>
        <circle cx="29.8" cy="26.8" r="3.4" fill="url(#${g})" stroke="#fff1f2" stroke-width="1.4"/>
      `;
    },
    glyph: () => `
      <path d="M9 18V5l12-2v13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="6" cy="18" r="3" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <circle cx="18" cy="16" r="3" fill="none" stroke="currentColor" stroke-width="1.75"/>
    `
  },

  // 21. UGS Hub: Emerald-cyan isometric standalone archive vault
  'ugs-hub': {
    accent: '#10b981',
    glow: '#06b6d4',
    tile: () => {
      const g = uid('vugs');
      return `
        <defs>
          <linearGradient id="${g}" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#a7f3d0"/>
            <stop offset="52%" stop-color="#10b981"/>
            <stop offset="100%" stop-color="#06b6d4"/>
          </linearGradient>
        </defs>
        <path d="M12.5 15.5L24 9.5l11.5 6v17L24 38.5l-11.5-6v-17Z" fill="rgba(16,185,129,0.14)" stroke="url(#${g})" stroke-width="1.85" stroke-linejoin="round"/>
        <path d="M12.5 15.5L24 21.5l11.5-6M24 21.5v17" fill="none" stroke="url(#${g})" stroke-width="1.5" stroke-linejoin="round" opacity="0.72"/>
        <polygon points="21.2,23.2 29.2,27.5 21.2,31.8" fill="#ecfdf5"/>
      `;
    },
    glyph: () => `
      <path d="M4.5 7.5L12 3.5l7.5 4v9L12 20.5l-7.5-4v-9Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M4.5 7.5L12 11.5l7.5-4M12 11.5v9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" opacity="0.75"/>
      <polygon points="10.2,13 15,15.5 10.2,18" fill="currentColor"/>
    `
  },

  // 22. VaultCards: Layered luminous flashcards with spaced-repetition mastery arc
  'vault-cards': {
    accent: '#8b5cf6',
    glow: '#38bdf8',
    tile: () => {
      const g = uid('vcrd');
      return `
        <defs>
          <linearGradient id="${g}" x1="10" y1="12" x2="38" y2="37" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f5f3ff"/>
            <stop offset="55%" stop-color="#a78bfa"/>
            <stop offset="100%" stop-color="#38bdf8"/>
          </linearGradient>
        </defs>
        <rect x="13" y="10.5" width="24" height="17" rx="3.4" transform="rotate(-7 25 19)" fill="rgba(56,189,248,0.14)" stroke="#7dd3fc" stroke-width="1.4" opacity="0.72"/>
        <rect x="10.5" y="16.5" width="27" height="19.5" rx="3.8" fill="rgba(139,92,246,0.22)" stroke="url(#${g})" stroke-width="1.85"/>
        <line x1="15.5" y1="23.2" x2="29.5" y2="23.2" stroke="#f5f3ff" stroke-width="1.9" stroke-linecap="round"/>
        <line x1="15.5" y1="28.2" x2="24.5" y2="28.2" stroke="#c4b5fd" stroke-width="1.7" stroke-linecap="round"/>
        <path d="M30 29.8l2 2 4-4.2" fill="none" stroke="#34d399" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    },
    glyph: () => `
      <rect x="3.5" y="7.5" width="17" height="12.5" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/>
      <path d="M6.5 7.5V5.8A1.8 1.8 0 0 1 8.3 4h9.4a1.8 1.8 0 0 1 1.8 1.8v1.7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
      <line x1="7.5" y1="12.2" x2="14.5" y2="12.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
      <line x1="7.5" y1="15.6" x2="12" y2="15.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
    `
  },

  // 23. GradeLab: Precision GPA bar chart & upward target curve
  'grade-lab': {
    accent: '#10b981',
    glow: '#34d399',
    tile: () => {
      const g = uid('vgrd');
      return `
        <defs>
          <linearGradient id="${g}" x1="10" y1="12" x2="38" y2="37" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#d1fae5"/>
            <stop offset="55%" stop-color="#34d399"/>
            <stop offset="100%" stop-color="#0ea5e9"/>
          </linearGradient>
        </defs>
        <rect x="11" y="26.5" width="5.5" height="10" rx="1.8" fill="rgba(52,211,153,0.28)" stroke="#6ee7b7" stroke-width="1.5"/>
        <rect x="20.2" y="21.5" width="5.5" height="15" rx="1.8" fill="rgba(52,211,153,0.34)" stroke="#34d399" stroke-width="1.5"/>
        <rect x="29.5" y="15.5" width="5.5" height="21" rx="1.8" fill="rgba(14,165,233,0.32)" stroke="url(#${g})" stroke-width="1.7"/>
        <path d="M12.5 21.5L22.5 16l11.5-5.5" fill="none" stroke="#ecfdf5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="34" cy="10.5" r="2.2" fill="#34d399" stroke="#ecfdf5" stroke-width="1.2"/>
      `;
    },
    glyph: () => `
      <rect x="4" y="13.5" width="3.8" height="6.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.65"/>
      <rect x="10.1" y="10" width="3.8" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.65"/>
      <rect x="16.2" y="6.5" width="3.8" height="13.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.65"/>
      <path d="M4.5 9.5L11.5 6.5l8-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    `
  },

  // 24. ScienceLab: Glowing Erlenmeyer flask & orbital atom ring
  'science-lab': {
    accent: '#06b6d4',
    glow: '#a855f7',
    tile: () => {
      const g = uid('vsci');
      return `
        <defs>
          <linearGradient id="${g}" x1="12" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#cffafe"/>
            <stop offset="55%" stop-color="#22d3ee"/>
            <stop offset="100%" stop-color="#c084fc"/>
          </linearGradient>
        </defs>
        <path d="M19.5 10.5h9M21 10.5v7.5l-8 14.5a3.2 3.2 0 0 0 2.8 4.8h16.4a3.2 3.2 0 0 0 2.8-4.8L27 18v-7.5" fill="rgba(6,182,212,0.14)" stroke="url(#${g})" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M15.8 29h16.4l2.4 4.2a2.2 2.2 0 0 1-1.9 3.3H15.3a2.2 2.2 0 0 1-1.9-3.3L15.8 29z" fill="rgba(34,211,238,0.34)"/>
        <circle cx="21.5" cy="31.5" r="1.4" fill="#ecfeff"/>
        <circle cx="26.5" cy="27.2" r="1.2" fill="#e9d5ff"/>
        <circle cx="24" cy="22.8" r="1.1" fill="#67e8f9"/>
      `;
    },
    glyph: () => `
      <path d="M9.5 3.5h5M10.5 3.5v4.8L5.6 17a2.2 2.2 0 0 0 1.9 3.3h9a2.2 2.2 0 0 0 1.9-3.3l-4.9-8.7V3.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="7.8" y1="14.5" x2="16.2" y2="14.5" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
    `
  },

  // 25. EssayForge: Crisp fountain nib & citation manuscript page
  'essay-forge': {
    accent: '#f59e0b',
    glow: '#fb7185',
    tile: () => {
      const g = uid('vesy');
      return `
        <defs>
          <linearGradient id="${g}" x1="11" y1="10" x2="37" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fef3c7"/>
            <stop offset="55%" stop-color="#fbbf24"/>
            <stop offset="100%" stop-color="#fb7185"/>
          </linearGradient>
        </defs>
        <rect x="11" y="10.5" width="21" height="27" rx="3.2" fill="rgba(245,158,11,0.14)" stroke="url(#${g})" stroke-width="1.75"/>
        <line x1="15.5" y1="17" x2="27.5" y2="17" stroke="#fef3c7" stroke-width="1.8" stroke-linecap="round"/>
        <line x1="15.5" y1="22" x2="26" y2="22" stroke="#fde68a" stroke-width="1.6" stroke-linecap="round"/>
        <line x1="15.5" y1="27" x2="23" y2="27" stroke="#fcd34d" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M35.5 14.5l3 3-11 11-4.5 1.5 1.5-4.5 11-11z" fill="rgba(251,113,133,0.3)" stroke="#fda4af" stroke-width="1.65" stroke-linejoin="round"/>
      `;
    },
    glyph: () => `
      <path d="M5 4h10.5l4 4v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 20V5.5A1.5 1.5 0 0 1 5 4z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
      <line x1="7" y1="11" x2="15" y2="11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
      <line x1="7" y1="14.8" x2="13.5" y2="14.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    `
  },

  // 26. BitLab: Binary microchip & logic gate traces
  'bit-lab': {
    accent: '#3b82f6',
    glow: '#22d3ee',
    tile: () => {
      const g = uid('vbit');
      return `
        <defs>
          <linearGradient id="${g}" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#dbeafe"/>
            <stop offset="55%" stop-color="#60a5fa"/>
            <stop offset="100%" stop-color="#22d3ee"/>
          </linearGradient>
        </defs>
        <rect x="14" y="14" width="20" height="20" rx="3.8" fill="rgba(59,130,246,0.2)" stroke="url(#${g})" stroke-width="1.85"/>
        <path d="M19 10v4M24 10v4M29 10v4M19 34v4M24 34v4M29 34v4M10 19h4M10 24h4M10 29h4M34 19h4M34 24h4M34 29h4" stroke="#93c5fd" stroke-width="1.6" stroke-linecap="round"/>
        <text x="18.2" y="23.2" fill="#eff6ff" font-family="monospace" font-size="6.8" font-weight="700">10</text>
        <text x="18.2" y="30.2" fill="#67e8f9" font-family="monospace" font-size="6.8" font-weight="700">01</text>
      `;
    },
    glyph: () => `
      <rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <path d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="12" cy="12" r="1.6" fill="currentColor"/>
    `
  },

  // 27. Wallpaper Studio: Dark-glass aurora & topographic wave frame with sparkle prism
  'wallpaper-studio': {
    accent: '#8b5cf6',
    glow: '#22d3ee',
    tile: () => {
      const gBorder = uid('vwst');
      const gWave = uid('vwwv');
      const gFill = uid('vwfl');
      return `
        <defs>
          <linearGradient id="${gBorder}" x1="10" y1="11" x2="38" y2="37" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#e0e7ff"/>
            <stop offset="48%" stop-color="#a78bfa"/>
            <stop offset="100%" stop-color="#22d3ee"/>
          </linearGradient>
          <linearGradient id="${gWave}" x1="11" y1="22" x2="37" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#38bdf8"/>
            <stop offset="52%" stop-color="#c084fc"/>
            <stop offset="100%" stop-color="#f472b6"/>
          </linearGradient>
          <linearGradient id="${gFill}" x1="11" y1="12" x2="37" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="rgba(139,92,246,0.28)"/>
            <stop offset="100%" stop-color="rgba(34,211,238,0.16)"/>
          </linearGradient>
        </defs>
        <rect x="10.5" y="11.5" width="27" height="25" rx="5.5" fill="url(#${gFill})" stroke="url(#${gBorder})" stroke-width="1.8"/>
        <path d="M11.5 29.5c4.2-4.4 8.2-4.6 12.2-1.2 4.1 3.4 8.4 3.2 12.8-2.3" fill="none" stroke="url(#${gWave})" stroke-width="2.1" stroke-linecap="round"/>
        <path d="M11.5 24.2c4.4-3.8 8.8-3.6 13.1-.4 3.9 2.9 7.8 2.6 11.9-1.8" fill="none" stroke="#c4b5fd" stroke-width="1.35" stroke-linecap="round" opacity="0.72"/>
        <path d="M11.5 33.4c4.5-2.6 8.8-2.4 13 .4 3.9 2.5 7.7 2.2 12-1" fill="none" stroke="#67e8f9" stroke-width="1.25" stroke-linecap="round" opacity="0.6"/>
        <path d="M29.5 15.2l.95 2.35 2.35.95-2.35.95-.95 2.35-.95-2.35-2.35-.95 2.35-.95.95-2.35z" fill="#fef3c7"/>
        <circle cx="17.8" cy="18.2" r="2.1" fill="#38bdf8" opacity="0.88"/>
      `;
    },
    glyph: () => `
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <path d="M4.5 15.2c2.8-2.7 5.5-2.7 8.1-.5 2.4 2 4.9 1.8 6.9-1.2" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/>
      <circle cx="9" cy="9.2" r="1.3" fill="currentColor"/>
      <path d="M16 7.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4z" fill="currentColor"/>
    `
  },

  // 28. Vault Chat: iMessage-inspired dark-glass neon speech bubble
  'vault-chat': {
    accent: '#0a84ff',
    glow: '#38bdf8',
    tile: () => {
      const gBubble = uid('vchb');
      const gStroke = uid('vchs');
      return `
        <defs>
          <linearGradient id="${gBubble}" x1="12" y1="12" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#38bdf8"/>
            <stop offset="55%" stop-color="#0a84ff"/>
            <stop offset="100%" stop-color="#6366f1"/>
          </linearGradient>
          <linearGradient id="${gStroke}" x1="10" y1="11" x2="38" y2="37" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#e0f2fe"/>
            <stop offset="100%" stop-color="#818cf8"/>
          </linearGradient>
        </defs>
        <path d="M24 12.2c-7.6 0-13.6 5.1-13.6 11.4 0 3.3 1.7 6.3 4.4 8.4l-1.4 4.4 5.2-2.2c1.7.5 3.5.8 5.4.8 7.6 0 13.6-5.1 13.6-11.4S31.6 12.2 24 12.2z" fill="url(#${gBubble})" fill-opacity="0.9" stroke="url(#${gStroke})" stroke-width="1.6" stroke-linejoin="round"/>
        <circle cx="18.5" cy="23.6" r="1.8" fill="#ffffff"/>
        <circle cx="24" cy="23.6" r="1.8" fill="#ffffff"/>
        <circle cx="29.5" cy="23.6" r="1.8" fill="#ffffff"/>
      `;
    },
    glyph: () => `
      <path d="M12 4.5C7.3 4.5 3.5 7.7 3.5 11.6c0 2 1 3.9 2.7 5.2l-.9 2.7 3.2-1.4c1.1.3 2.3.5 3.5.5 4.7 0 8.5-3.2 8.5-7.1S16.7 4.5 12 4.5z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>
      <circle cx="8.8" cy="11.6" r="1" fill="currentColor"/>
      <circle cx="12" cy="11.6" r="1" fill="currentColor"/>
      <circle cx="15.2" cy="11.6" r="1" fill="currentColor"/>
    `
  },

  // 29. Obsidian Casino: 24k brushed-gold luxury poker chip with obsidian diamond center
  'obsidian-casino': {
    accent: '#d4af37',
    glow: '#f5c84c',
    tile: () => {
      const gRim = uid('ocr');
      const gCore = uid('occ');
      const gDia = uid('ocd');
      return `
        <defs>
          <linearGradient id="${gRim}" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="45%" stop-color="#eab308"/>
            <stop offset="100%" stop-color="#a16207"/>
          </linearGradient>
          <linearGradient id="${gCore}" x1="14" y1="14" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#1b1c26"/>
            <stop offset="100%" stop-color="#0b0c12"/>
          </linearGradient>
          <linearGradient id="${gDia}" x1="19" y1="16" x2="29" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fef9c3"/>
            <stop offset="55%" stop-color="#f5c84c"/>
            <stop offset="100%" stop-color="#b45309"/>
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="13.2" fill="url(#${gCore})" stroke="url(#${gRim})" stroke-width="2.6"/>
        <circle cx="24" cy="24" r="9.3" fill="none" stroke="#f5c84c" stroke-width="1.1" stroke-dasharray="3.2 2.6" opacity="0.88"/>
        <line x1="24" y1="9.8" x2="24" y2="12.6" stroke="#fef08a" stroke-width="2.1" stroke-linecap="round"/>
        <line x1="24" y1="35.4" x2="24" y2="38.2" stroke="#fef08a" stroke-width="2.1" stroke-linecap="round"/>
        <line x1="9.8" y1="24" x2="12.6" y2="24" stroke="#fef08a" stroke-width="2.1" stroke-linecap="round"/>
        <line x1="35.4" y1="24" x2="38.2" y2="24" stroke="#fef08a" stroke-width="2.1" stroke-linecap="round"/>
        <path d="M24 17.6L28.8 24 24 30.4 19.2 24Z" fill="url(#${gDia})" stroke="#fef9c3" stroke-width="0.9" stroke-linejoin="round"/>
      `;
    },
    glyph: () => `
      <circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <circle cx="12" cy="12" r="5.4" fill="none" stroke="currentColor" stroke-width="1.15" stroke-dasharray="2.2 2"/>
      <path d="M12 8.2L14.8 12 12 15.8 9.2 12Z" fill="currentColor"/>
    `
  },

  // 30. Vault Locker: Faceted obsidian cosmetic vault with glowing cyan-violet prism core
  'vault-locker': {
    accent: '#a855f7',
    glow: '#38bdf8',
    tile: () => {
      const gEdge = uid('vlke');
      const gCore = uid('vlkc');
      return `
        <defs>
          <linearGradient id="${gEdge}" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#e0f2fe"/>
            <stop offset="50%" stop-color="#a855f7"/>
            <stop offset="100%" stop-color="#38bdf8"/>
          </linearGradient>
          <linearGradient id="${gCore}" x1="17" y1="15" x2="31" y2="33" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f5f3ff"/>
            <stop offset="55%" stop-color="#c084fc"/>
            <stop offset="100%" stop-color="#22d3ee"/>
          </linearGradient>
        </defs>
        <rect x="10.5" y="11" width="27" height="26" rx="5.5" fill="rgba(168,85,247,0.16)" stroke="url(#${gEdge})" stroke-width="1.85"/>
        <path d="M10.5 19.5h27" stroke="rgba(255,255,255,0.22)" stroke-width="1.3"/>
        <polygon points="24,14.5 29.8,24 24,33.5 18.2,24" fill="url(#${gCore})" stroke="#ffffff" stroke-width="1.1" stroke-linejoin="round"/>
        <circle cx="24" cy="24" r="2.2" fill="#0b0c14"/>
      `;
    },
    glyph: () => `
      <rect x="4" y="4.5" width="16" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <polygon points="12,7.8 15.6,12 12,16.2 8.4,12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
    `
  },

  // 31. Vault Versus: Crossed glowing arena blades with violet & amber energy clash
  'vault-versus': {
    accent: '#8b5cf6',
    glow: '#f59e0b',
    tile: () => {
      const gA = uid('vvsa');
      const gB = uid('vvsb');
      return `
        <defs>
          <linearGradient id="${gA}" x1="11" y1="11" x2="37" y2="37" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#e9d5ff"/>
            <stop offset="100%" stop-color="#8b5cf6"/>
          </linearGradient>
          <linearGradient id="${gB}" x1="37" y1="11" x2="11" y2="37" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fef3c7"/>
            <stop offset="100%" stop-color="#f59e0b"/>
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="14" fill="rgba(139,92,246,0.12)" stroke="rgba(255,255,255,0.16)" stroke-width="1.4"/>
        <path d="M13.5 13.5L32.5 32.5M29.5 35.5l6-6M13.5 13.5l5.5 1.2-4.3 4.3-1.2-5.5Z" fill="none" stroke="url(#${gA})" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M34.5 13.5L15.5 32.5M18.5 35.5l-6-6M34.5 13.5l-5.5 1.2 4.3 4.3 1.2-5.5Z" fill="none" stroke="url(#${gB})" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="24" cy="24" r="2.6" fill="#ffffff"/>
      `;
    },
    glyph: () => `
      <path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
      <path d="M15.5 19.5l4-4M8.5 19.5l-4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    `
  }
};

// Dynamic icon registry for user-created Custom Web Apps & Installed Games
