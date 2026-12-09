/**
 * VaultOS Universal Avatar & Call of Duty–Style Emblem Engine
 *
 * Central codec, validator, preset library, frame renderer, and allowlisted
 * multi-layer vector emblem engine shared across every VaultOS surface:
 *   - Profile App (My Profile, Friends, Leaderboard, Customize Studio)
 *   - Lock Screen & Sign-In User Switcher (AuthUI)
 *   - Now Playing Popover, Settings Account Card, Setup Wizard
 *   - Firebase Realtime Database & localStorage sync
 *
 * Supported Avatar Value Formats:
 *   1. Preset ID:       "av_wolf", "av_cipher", ... (24 upgraded presets + all 16 legacy IDs)
 *   2. Custom Monogram: "mono:TEXT|BG1|BG2|FG"
 *   3. Safe Image URL:  "url:https://...|zoom|panX|panY" (strict https:// validation, no-referrer, fallback)
 *   4. Layered Emblem:  "emb:{...compact JSON...}" (up to 16 allowlisted vector layers)
 *
 * Security design:
 *   - ZERO raw user-supplied SVG/HTML ever enters the DOM.
 *   - Every emblem layer references a strict allowlist of built-in vector paths.
 *   - Image URLs strictly require https:// and render with referrerpolicy="no-referrer"
 *     plus an automatic error fallback to a crisp built-in vector avatar.
 */

let _avUidSeq = 0;
function avUid(prefix) {
  _avUidSeq += 1;
  return `${prefix}_${_avUidSeq}`;
}

function escapeAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function clamp(n, min, max) {
  const v = Number(n);
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function sanitizeHex(hex, fallback = '#8b5cf6') {
  const s = String(hex || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : fallback;
}

// ═══════════════════════════════════════════════════════════════════════════
// 1. AVATAR FRAMES & LIVE STATUS RING DEFINITIONS
// ═══════════════════════════════════════════════════════════════════════════

export const AVATAR_FRAMES = [
  { id: 'none',    name: 'Clean',         desc: 'No extra frame' },
  { id: 'accent',  name: 'Vault Accent',  desc: 'Matches active VaultOS accent' },
  { id: 'chrome',  name: 'Chrome Bezel',  desc: 'Brushed metallic trim' },
  { id: 'gold',    name: 'Prestige Gold', desc: 'Tactical gold double bezel' },
  { id: 'prism',   name: 'Prism Halo',    desc: 'Iridescent multi-stop rim' },
  { id: 'cyber',   name: 'Cyber Ops',     desc: 'HUD corner target brackets' },
  { id: 'emerald', name: 'Emerald Rim',   desc: 'Crisp emerald glow ring' },
  { id: 'crimson', name: 'Crimson Ops',   desc: 'High-contrast crimson trim' }
];

const VALID_FRAME_IDS = new Set(AVATAR_FRAMES.map((f) => f.id));

export function normalizeAvatarFrame(raw) {
  const id = String(raw || '').trim().toLowerCase();
  return VALID_FRAME_IDS.has(id) ? id : 'none';
}

const FRAME_STYLE_ID = 'vault-avatar-engine-styles';

export function ensureAvatarEngineStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(FRAME_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = FRAME_STYLE_ID;
  style.textContent = `
    .vav-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      border-radius: var(--vav-radius, 24%);
      box-sizing: border-box;
      user-select: none;
    }
    .vav-clip {
      width: 100%;
      height: 100%;
      border-radius: inherit;
      overflow: hidden;
      position: relative;
      background: #0d0a18;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .vav-clip > svg {
      width: 100%;
      height: 100%;
      display: block;
    }
    .vav-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      position: relative;
      z-index: 2;
    }
    .vav-img-fallback {
      position: absolute;
      inset: 0;
      z-index: 1;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .vav-img-fallback > svg {
      width: 100%;
      height: 100%;
      display: block;
    }

    /* Optional Avatar Frames */
    .vav-frame-accent {
      padding: 2px;
      background: linear-gradient(135deg, var(--vault-accent-primary, #8b5cf6), var(--vault-accent-secondary, #38bdf8));
      box-shadow: 0 0 12px var(--vault-accent-soft, rgba(139, 92, 246, 0.35));
    }
    .vav-frame-chrome {
      padding: 2px;
      background: linear-gradient(145deg, #f8fafc 0%, #64748b 45%, #e2e8f0 72%, #334155 100%);
      box-shadow: 0 2px 10px rgba(148, 163, 184, 0.28);
    }
    .vav-frame-gold {
      padding: 2.5px;
      background: linear-gradient(135deg, #fef08a 0%, #f59e0b 45%, #b45309 75%, #fde047 100%);
      box-shadow: 0 0 14px rgba(245, 158, 11, 0.38);
    }
    .vav-frame-prism {
      padding: 2.5px;
      background: conic-gradient(from 45deg, #38bdf8, #a855f7, #f43f5e, #fbbf24, #34d399, #38bdf8);
      box-shadow: 0 0 14px rgba(168, 85, 247, 0.34);
    }
    .vav-frame-cyber {
      padding: 2px;
      background: rgba(56, 189, 248, 0.22);
      box-shadow: inset 0 0 0 1.5px rgba(56, 189, 248, 0.75), 0 0 10px rgba(56, 189, 248, 0.28);
    }
    .vav-frame-cyber::after {
      content: '';
      position: absolute;
      inset: -2px;
      border-radius: inherit;
      pointer-events: none;
      background:
        linear-gradient(#38bdf8, #38bdf8) top left / 9px 2px no-repeat,
        linear-gradient(#38bdf8, #38bdf8) top left / 2px 9px no-repeat,
        linear-gradient(#38bdf8, #38bdf8) top right / 9px 2px no-repeat,
        linear-gradient(#38bdf8, #38bdf8) top right / 2px 9px no-repeat,
        linear-gradient(#38bdf8, #38bdf8) bottom left / 9px 2px no-repeat,
        linear-gradient(#38bdf8, #38bdf8) bottom left / 2px 9px no-repeat,
        linear-gradient(#38bdf8, #38bdf8) bottom right / 9px 2px no-repeat,
        linear-gradient(#38bdf8, #38bdf8) bottom right / 2px 9px no-repeat;
    }
    .vav-frame-emerald {
      padding: 2px;
      background: linear-gradient(135deg, #34d399, #06b6d4);
      box-shadow: 0 0 12px rgba(16, 185, 129, 0.34);
    }
    .vav-frame-crimson {
      padding: 2px;
      background: linear-gradient(135deg, #fb7185, #dc2626, #f97316);
      box-shadow: 0 0 12px rgba(239, 68, 68, 0.34);
    }

    /* Live Presence Status Dot (only shown when real presence status is passed) */
    .vav-status-dot {
      position: absolute;
      right: -2px;
      bottom: -2px;
      width: 28%;
      height: 28%;
      min-width: 8px;
      min-height: 8px;
      max-width: 16px;
      max-height: 16px;
      border-radius: 50%;
      border: 2px solid var(--vault-surface-base, #0f1320);
      z-index: 4;
      pointer-events: none;
    }
    .vav-status-online  { background: #22c55e; }
    .vav-status-playing { background: #a855f7; }
    .vav-status-idle    { background: #f59e0b; }
    .vav-status-offline { background: #64748b; }
  `;
  document.head.appendChild(style);
}

// ═══════════════════════════════════════════════════════════════════════════
// 2. UPGRADED PRESET AVATAR CATALOG (Characters, Gaming, Monograms, Classic)
// ═══════════════════════════════════════════════════════════════════════════

export const AVATAR_CATALOG = [
  // Characters & Mascots (8)
  { id: 'av_wolf',       name: 'Cyber Wolf',     category: 'characters', accent: '#38bdf8', accent2: '#e0f2fe', bg: '#0b1526' },
  { id: 'av_fox',        name: 'Neon Fox',       category: 'characters', accent: '#fb923c', accent2: '#fef08a', bg: '#1e1018' },
  { id: 'av_visor',      name: 'Apex Visor',     category: 'characters', accent: '#a855f7', accent2: '#38bdf8', bg: '#120c24' },
  { id: 'av_cat',        name: 'Shadow Cat',     category: 'characters', accent: '#f472b6', accent2: '#fdf2f8', bg: '#1b0d1f' },
  { id: 'av_skull',      name: 'Ghost Ops',      category: 'characters', accent: '#e2e8f0', accent2: '#f43f5e', bg: '#14111b' },
  { id: 'av_bot',        name: 'Byte Bot',       category: 'characters', accent: '#34d399', accent2: '#a7f3d0', bg: '#091c1a' },
  { id: 'av_ghost',      name: 'Phantom',        category: 'characters', accent: '#c084fc', accent2: '#f5d0fe', bg: '#160d26' },
  { id: 'av_dragon',     name: 'Ember Drake',    category: 'characters', accent: '#ef4444', accent2: '#fbbf24', bg: '#1f0b12' },

  // Gaming Icons (6)
  { id: 'av_controller', name: 'Pro Pad',        category: 'gaming',     accent: '#818cf8', accent2: '#38bdf8', bg: '#0f1229' },
  { id: 'av_crosshair',  name: 'Deadeye',        category: 'gaming',     accent: '#f43f5e', accent2: '#fda4af', bg: '#1d0c16' },
  { id: 'av_crown',      name: 'Prestige Crown', category: 'gaming',     accent: '#fbbf24', accent2: '#fef08a', bg: '#1c1509' },
  { id: 'av_flame',      name: 'Nitro Flame',    category: 'gaming',     accent: '#f97316', accent2: '#fde047', bg: '#1f100b' },
  { id: 'av_bolt',       name: 'Overclock',      category: 'gaming',     accent: '#22d3ee', accent2: '#e0f2fe', bg: '#081b24' },
  { id: 'av_blades',     name: 'Twin Blades',    category: 'gaming',     accent: '#e879f9', accent2: '#38bdf8', bg: '#190d24' },

  // Clean Gradient Monograms (4)
  { id: 'av_mono_v',     name: 'Vault V',        category: 'monograms',  accent: '#8b5cf6', accent2: '#38bdf8', bg: '#110d24' },
  { id: 'av_mono_x',     name: 'Onyx X',         category: 'monograms',  accent: '#f43f5e', accent2: '#fb923c', bg: '#1a0c14' },
  { id: 'av_mono_a',     name: 'Apex A',         category: 'monograms',  accent: '#10b981', accent2: '#38bdf8', bg: '#091b1a' },
  { id: 'av_mono_z',     name: 'Zero Z',         category: 'monograms',  accent: '#f59e0b', accent2: '#f472b6', bg: '#1c120d' },

  // Classic Vault Geometric Symbols (6 featured + 10 legacy kept supported)
  { id: 'av_cipher',     name: 'Cipher',         category: 'classic',    accent: '#8b5cf6', accent2: '#c084fc', bg: '#0d0919' },
  { id: 'av_orbit',      name: 'Orbit',          category: 'classic',    accent: '#38bdf8', accent2: '#818cf8', bg: '#091220' },
  { id: 'av_prism',      name: 'Prism',          category: 'classic',    accent: '#ec4899', accent2: '#a855f7', bg: '#180a1c' },
  { id: 'av_nova',       name: 'Nova',           category: 'classic',    accent: '#f43f5e', accent2: '#fb923c', bg: '#1a0a12' },
  { id: 'av_pulse',      name: 'Pulse',          category: 'classic',    accent: '#f59e0b', accent2: '#facc15', bg: '#181108' },
  { id: 'av_zenith',     name: 'Zenith',         category: 'classic',    accent: '#a855f7', accent2: '#22d3ee', bg: '#110b21' }
];

// Additional 10 legacy IDs preserved seamlessly so existing profiles never break
const LEGACY_EXTRA_PRESETS = [
  { id: 'av_hex',      name: 'Hex',      category: 'classic', accent: '#10b981', accent2: '#34d399', bg: '#081814' },
  { id: 'av_vortex',   name: 'Vortex',   category: 'classic', accent: '#6366f1', accent2: '#38bdf8', bg: '#0c1024' },
  { id: 'av_beacon',   name: 'Beacon',   category: 'classic', accent: '#f59e0b', accent2: '#fde047', bg: '#191308' },
  { id: 'av_apex',     name: 'Apex',     category: 'classic', accent: '#06b6d4', accent2: '#67e8f9', bg: '#081720' },
  { id: 'av_crescent', name: 'Crescent', category: 'classic', accent: '#a78bfa', accent2: '#e879f9', bg: '#130b24' },
  { id: 'av_halo',     name: 'Halo',     category: 'classic', accent: '#14b8a6', accent2: '#5eead4', bg: '#081919' },
  { id: 'av_grid',     name: 'Grid',     category: 'classic', accent: '#3b82f6', accent2: '#93c5fd', bg: '#0b1426' },
  { id: 'av_echo',     name: 'Echo',     category: 'classic', accent: '#d946ef', accent2: '#f0abfc', bg: '#1a0a21' },
  { id: 'av_crest',    name: 'Crest',    category: 'classic', accent: '#ef4444', accent2: '#fca5a5', bg: '#1c0b0e' },
  { id: 'av_flux',     name: 'Flux',     category: 'classic', accent: '#84cc16', accent2: '#bef264', bg: '#111a0a' }
];

const ALL_PRESET_MAP = new Map(
  [...AVATAR_CATALOG, ...LEGACY_EXTRA_PRESETS].map((item) => [item.id, item])
);

export const AVATAR_IDS = AVATAR_CATALOG.map((a) => a.id);

const LEGACY_EMOJI_AVATAR_MAP = {
  '\u{1F977}': 'av_visor', '\u{1F47E}': 'av_bot', '\u{1F916}': 'av_bot', '\u{1F98A}': 'av_fox',
  '\u{1F43A}': 'av_wolf', '\u{1F409}': 'av_dragon', '\u{1F985}': 'av_blades', '\u{1F47B}': 'av_ghost',
  '\u{1F52E}': 'av_nova', '\u{26A1}': 'av_bolt', '\u{1F525}': 'av_flame', '\u{1F3AE}': 'av_controller',
  '\u{1F680}': 'av_orbit', '\u{1F480}': 'av_skull', '\u{1F451}': 'av_crown', '\u{1F319}': 'av_crescent'
};

// Detailed vector art for each preset (viewBox 0 0 100 100)
const PRESET_ART = {
  'av_wolf': (c1, c2) => `
    <polygon points="50,14 24,28 20,12 36,24" fill="${c1}" opacity="0.9"/>
    <polygon points="50,14 76,28 80,12 64,24" fill="${c1}" opacity="0.9"/>
    <polygon points="22,30 34,14 44,28 56,28 66,14 78,30 82,56 66,76 50,86 34,76 18,56" fill="#131c31" stroke="${c1}" stroke-width="2.6" stroke-linejoin="round"/>
    <polygon points="50,28 34,44 50,84 66,44" fill="${c1}" opacity="0.22"/>
    <polygon points="31,47 43,51 35,55" fill="${c2}"/>
    <polygon points="69,47 57,51 65,55" fill="${c2}"/>
    <polygon points="44,67 56,67 50,75" fill="${c2}"/>
    <path d="M24,42 L34,44 M76,42 L66,44 M38,76 L50,84 L62,76" stroke="${c1}" stroke-width="2" fill="none" stroke-linecap="round"/>
  `,
  'av_fox': (c1, c2) => `
    <polygon points="18,18 42,30 24,52" fill="${c1}"/>
    <polygon points="82,18 58,30 76,52" fill="${c1}"/>
    <polygon points="23,25 36,32 27,44" fill="${c2}" opacity="0.7"/>
    <polygon points="77,25 64,32 73,44" fill="${c2}" opacity="0.7"/>
    <polygon points="22,42 50,30 78,42 74,66 50,85 26,66" fill="${c1}" stroke="#120b14" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="26,56 44,64 50,84 30,72" fill="#fff7ed" opacity="0.92"/>
    <polygon points="74,56 56,64 50,84 70,72" fill="#fff7ed" opacity="0.92"/>
    <polygon points="34,50 44,54 36,57" fill="#120b14"/>
    <polygon points="66,50 56,54 64,57" fill="#120b14"/>
    <polygon points="45,74 55,74 50,81" fill="#120b14"/>
  `,
  'av_visor': (c1, c2) => `
    <path d="M24,46 C24,24 36,16 50,16 C64,16 76,24 76,46 L74,72 L58,84 L42,84 L26,72 Z" fill="#17122b" stroke="${c1}" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M22,46 L36,40 L64,40 L78,46 L72,58 L50,62 L28,58 Z" fill="${c2}" opacity="0.92"/>
    <path d="M30,48 L48,44 L66,48" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity="0.8"/>
    <path d="M40,70 L50,74 L60,70" fill="none" stroke="${c1}" stroke-width="2.5" stroke-linecap="round"/>
    <line x1="50" y1="16" x2="50" y2="34" stroke="${c1}" stroke-width="2.4" stroke-linecap="round"/>
  `,
  'av_cat': (c1, c2) => `
    <polygon points="24,18 42,32 22,48" fill="#1c1124" stroke="${c1}" stroke-width="2.4" stroke-linejoin="round"/>
    <polygon points="76,18 58,32 78,48" fill="#1c1124" stroke="${c1}" stroke-width="2.4" stroke-linejoin="round"/>
    <ellipse cx="50" cy="56" rx="28" ry="24" fill="#1c1124" stroke="${c1}" stroke-width="2.6"/>
    <ellipse cx="38" cy="53" rx="5.5" ry="6.5" fill="${c1}"/>
    <ellipse cx="62" cy="53" rx="5.5" ry="6.5" fill="${c1}"/>
    <ellipse cx="38" cy="53" rx="2" ry="5" fill="#120816"/>
    <ellipse cx="62" cy="53" rx="2" ry="5" fill="#120816"/>
    <polygon points="46,63 54,63 50,67" fill="${c2}"/>
    <path d="M44,70 Q50,74 56,70" fill="none" stroke="${c2}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M16,58 L28,60 M16,65 L28,65 M84,58 L72,60 M84,65 L72,65" stroke="${c1}" stroke-width="2" stroke-linecap="round" opacity="0.8"/>
  `,
  'av_skull': (c1, c2) => `
    <path d="M50,16 C31,16 20,28 20,46 C20,56 26,64 32,68 L34,82 L66,82 L68,68 C74,64 80,56 80,46 C80,28 69,16 50,16 Z" fill="${c1}" stroke="#0b0912" stroke-width="2"/>
    <ellipse cx="38" cy="48" rx="8" ry="9" fill="#0f0c18"/>
    <ellipse cx="62" cy="48" rx="8" ry="9" fill="#0f0c18"/>
    <circle cx="38" cy="48" r="2.6" fill="${c2}"/>
    <circle cx="62" cy="48" r="2.6" fill="${c2}"/>
    <polygon points="50,57 45,66 55,66" fill="#0f0c18"/>
    <path d="M40,72 V82 M47,72 V82 M53,72 V82 M60,72 V82" stroke="#0f0c18" stroke-width="2.6"/>
  `,
  'av_bot': (c1, c2) => `
    <line x1="50" y1="12" x2="50" y2="24" stroke="${c1}" stroke-width="3" stroke-linecap="round"/>
    <circle cx="50" cy="12" r="4" fill="${c2}"/>
    <rect x="20" y="24" width="60" height="54" rx="14" fill="#102122" stroke="${c1}" stroke-width="2.8"/>
    <rect x="29" y="36" width="42" height="20" rx="6" fill="#071214" stroke="${c1}" stroke-width="1.6"/>
    <circle cx="40" cy="46" r="4.5" fill="${c2}"/>
    <circle cx="60" cy="46" r="4.5" fill="${c2}"/>
    <rect x="35" y="64" width="30" height="6" rx="3" fill="${c1}" opacity="0.85"/>
    <rect x="13" y="42" width="7" height="16" rx="3" fill="${c1}"/>
    <rect x="80" y="42" width="7" height="16" rx="3" fill="${c1}"/>
  `,
  'av_ghost': (c1, c2) => `
    <path d="M24,52 C24,28 34,16 50,16 C66,16 76,28 76,52 L76,82 L64,74 L50,84 L36,74 L24,82 Z" fill="${c1}" opacity="0.92"/>
    <path d="M30,48 C30,30 38,22 50,22 C62,22 70,30 70,48" fill="none" stroke="${c2}" stroke-width="2.5" opacity="0.55"/>
    <ellipse cx="40" cy="48" rx="5.5" ry="7.5" fill="#12091e"/>
    <ellipse cx="60" cy="48" rx="5.5" ry="7.5" fill="#12091e"/>
    <circle cx="41.5" cy="46" r="2" fill="${c2}"/>
    <circle cx="61.5" cy="46" r="2" fill="${c2}"/>
  `,
  'av_dragon': (c1, c2) => `
    <path d="M18,32 L38,24 L30,44 L50,18 L70,44 L62,24 L82,32 L72,62 L50,84 L28,62 Z" fill="${c1}" stroke="${c2}" stroke-width="2.2" stroke-linejoin="round"/>
    <polygon points="34,48 46,53 38,57" fill="${c2}"/>
    <polygon points="66,48 54,53 62,57" fill="${c2}"/>
    <path d="M44,68 L50,76 L56,68" fill="none" stroke="${c2}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  'av_controller': (c1, c2) => `
    <path d="M26,34 L74,34 C82,34 86,44 84,58 C82,70 74,76 68,72 L59,62 L41,62 L32,72 C26,76 18,70 16,58 C14,44 18,34 26,34 Z" fill="#181c36" stroke="${c1}" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M32,44 V56 M26,50 H38" stroke="${c2}" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="66" cy="45" r="3.2" fill="#f472b6"/>
    <circle cx="73" cy="51" r="3.2" fill="${c2}"/>
    <circle cx="66" cy="56" r="3.2" fill="#34d399"/>
    <circle cx="60" cy="51" r="3.2" fill="#fbbf24"/>
  `,
  'av_crosshair': (c1, c2) => `
    <circle cx="50" cy="50" r="30" fill="none" stroke="${c1}" stroke-width="3"/>
    <circle cx="50" cy="50" r="16" fill="none" stroke="${c2}" stroke-width="2" stroke-dasharray="7 5"/>
    <line x1="50" y1="12" x2="50" y2="34" stroke="${c1}" stroke-width="3.2" stroke-linecap="round"/>
    <line x1="50" y1="66" x2="50" y2="88" stroke="${c1}" stroke-width="3.2" stroke-linecap="round"/>
    <line x1="12" y1="50" x2="34" y2="50" stroke="${c1}" stroke-width="3.2" stroke-linecap="round"/>
    <line x1="66" y1="50" x2="88" y2="50" stroke="${c1}" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="50" cy="50" r="4.5" fill="${c2}"/>
  `,
  'av_crown': (c1, c2) => `
    <path d="M18,70 L24,32 L40,50 L50,24 L60,50 L76,32 L82,70 Z" fill="${c1}" stroke="${c2}" stroke-width="2.6" stroke-linejoin="round"/>
    <rect x="20" y="72" width="60" height="9" rx="4" fill="${c2}"/>
    <circle cx="50" cy="22" r="4" fill="${c2}"/>
    <circle cx="24" cy="30" r="3.2" fill="${c2}"/>
    <circle cx="76" cy="30" r="3.2" fill="${c2}"/>
  `,
  'av_flame': (c1, c2) => `
    <path d="M52,14 C68,30 78,44 76,60 C74,76 62,86 50,86 C34,86 24,74 24,58 C24,46 31,37 36,30 C35,40 41,44 43,44 C41,31 45,22 52,14 Z" fill="${c1}"/>
    <path d="M51,38 C60,48 64,56 62,67 C60,76 55,80 50,80 C42,80 37,73 38,63 C39,55 45,48 51,38 Z" fill="${c2}"/>
  `,
  'av_bolt': (c1, c2) => `
    <polygon points="56,12 24,54 48,54 40,88 76,44 52,44" fill="${c1}" stroke="${c2}" stroke-width="2.4" stroke-linejoin="round"/>
  `,
  'av_blades': (c1, c2) => `
    <path d="M22,78 L72,20 L80,20 L80,28 L30,78 Z" fill="${c1}"/>
    <path d="M78,78 L28,20 L20,20 L20,28 L70,78 Z" fill="${c2}" opacity="0.92"/>
    <path d="M18,64 L36,82 M82,64 L64,82" stroke="#f8fafc" stroke-width="4" stroke-linecap="round"/>
  `,
  'av_mono_v': (c1, c2) => `
    <path d="M24,26 L50,78 L76,26" fill="none" stroke="${c2}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M24,26 L50,78 L76,26" fill="none" stroke="${c1}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  'av_mono_x': (c1, c2) => `
    <path d="M26,26 L74,74 M74,26 L26,74" fill="none" stroke="${c2}" stroke-width="11" stroke-linecap="round"/>
    <path d="M26,26 L74,74 M74,26 L26,74" fill="none" stroke="${c1}" stroke-width="5" stroke-linecap="round"/>
  `,
  'av_mono_a': (c1, c2) => `
    <path d="M24,76 L50,22 L76,76 M34,58 H66" fill="none" stroke="${c2}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M24,76 L50,22 L76,76 M34,58 H66" fill="none" stroke="${c1}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  'av_mono_z': (c1, c2) => `
    <path d="M26,26 H74 L26,74 H74" fill="none" stroke="${c2}" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M26,26 H74 L26,74 H74" fill="none" stroke="${c1}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  // Classic Vault geometric art scaled crisply to 100x100
  'av_cipher':   (c1, c2) => `<rect x="24" y="24" width="52" height="52" rx="11" fill="none" stroke="${c2}" stroke-width="4.5"/><path d="M37,40 L50,50 L37,60 M54,60 H65" fill="none" stroke="${c1}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
  'av_orbit':    (c1, c2) => `<ellipse cx="50" cy="50" rx="34" ry="15" transform="rotate(-30 50 50)" fill="none" stroke="${c2}" stroke-width="4.2"/><circle cx="50" cy="50" r="11" fill="${c1}"/><circle cx="76" cy="34" r="5" fill="${c2}"/>`,
  'av_prism':    (c1, c2) => `<polygon points="50,18 82,74 18,74" fill="none" stroke="${c2}" stroke-width="4.5" stroke-linejoin="round"/><polygon points="50,36 66,65 34,65" fill="${c1}" opacity="0.88"/>`,
  'av_nova':     (c1, c2) => `<polygon points="50,14 59,41 86,50 59,59 50,86 41,59 14,50 41,41" fill="${c1}" stroke="${c2}" stroke-width="3" stroke-linejoin="round"/>`,
  'av_pulse':    (c1, c2) => `<path d="M16,52 H32 L40,28 L52,72 L62,42 L68,52 H84" fill="none" stroke="${c2}" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="50" r="34" fill="none" stroke="${c1}" stroke-width="2.5" opacity="0.5"/>`,
  'av_zenith':   (c1, c2) => `<polygon points="50,16 76,50 50,84 24,50" fill="none" stroke="${c2}" stroke-width="4.5" stroke-linejoin="round"/><polygon points="50,32 63,50 50,68 37,50" fill="${c1}"/>`,
  'av_hex':      (c1, c2) => `<polygon points="50,16 80,33 80,67 50,84 20,67 20,33" fill="none" stroke="${c2}" stroke-width="4.5" stroke-linejoin="round"/><polygon points="50,31 66,40 66,60 50,69 34,60 34,40" fill="${c1}" opacity="0.85"/>`,
  'av_vortex':   (c1, c2) => `<circle cx="50" cy="50" r="30" fill="none" stroke="${c2}" stroke-width="4" stroke-dasharray="28 14"/><circle cx="50" cy="50" r="19" fill="none" stroke="${c1}" stroke-width="4.8" stroke-dasharray="22 12"/><circle cx="50" cy="50" r="7" fill="${c2}"/>`,
  'av_beacon':   (c1, c2) => `<path d="M28,76 L50,24 L72,76" fill="none" stroke="${c2}" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M37,60 H63" stroke="${c1}" stroke-width="4.8" stroke-linecap="round"/><circle cx="50" cy="24" r="6.5" fill="${c1}"/>`,
  'av_apex':     (c1, c2) => `<path d="M22,74 L50,24 L78,74" fill="none" stroke="${c2}" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M34,74 L50,46 L66,74" fill="none" stroke="${c1}" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  'av_crescent': (c1, c2) => `<path d="M71,60 A25,25 0 0 1 40,29 A26,26 0 1 0 71,60 Z" fill="${c1}" stroke="${c2}" stroke-width="3.2" stroke-linejoin="round"/>`,
  'av_halo':     (c1, c2) => `<circle cx="50" cy="50" r="28" fill="none" stroke="${c2}" stroke-width="5"/><circle cx="50" cy="50" r="13" fill="${c1}"/>`,
  'av_grid':     (c1, c2) => `<rect x="24" y="24" width="21" height="21" rx="5" fill="${c1}"/><rect x="55" y="24" width="21" height="21" rx="5" fill="none" stroke="${c2}" stroke-width="4"/><rect x="24" y="55" width="21" height="21" rx="5" fill="none" stroke="${c2}" stroke-width="4"/><rect x="55" y="55" width="21" height="21" rx="5" fill="${c2}"/>`,
  'av_echo':     (c1, c2) => `<path d="M30,34 A24,24 0 0 0 30,66 M70,34 A24,24 0 0 1 70,66" fill="none" stroke="${c2}" stroke-width="4.6" stroke-linecap="round"/><path d="M40,41 A14,14 0 0 0 40,59 M60,41 A14,14 0 0 1 60,59" fill="none" stroke="${c1}" stroke-width="4.8" stroke-linecap="round"/><circle cx="50" cy="50" r="5.5" fill="${c2}"/>`,
  'av_crest':    (c1, c2) => `<path d="M50,16 L76,28 V46 C76,63 65,75 50,82 C35,75 24,63 24,46 V28 Z" fill="none" stroke="${c2}" stroke-width="4.5" stroke-linejoin="round"/><path d="M50,32 V66 M36,46 H64" stroke="${c1}" stroke-width="5" stroke-linecap="round"/>`,
  'av_flux':     (c1, c2) => `<path d="M22,38 C32,26 42,26 50,38 C58,50 68,50 78,38" fill="none" stroke="${c2}" stroke-width="5.2" stroke-linecap="round"/><path d="M22,62 C32,50 42,50 50,62 C58,74 68,74 78,62" fill="none" stroke="${c1}" stroke-width="5.2" stroke-linecap="round"/>`
};

// ═══════════════════════════════════════════════════════════════════════════
// 3. CALL OF DUTY–STYLE LAYERED EMBLEM STICKER LIBRARY (Allowlisted Paths)
// ═══════════════════════════════════════════════════════════════════════════

// Every sticker is centered around (0, 0) in a -50..+50 coordinate space
export const EMBLEM_STICKERS = [
  // Shields & Backdrops
  { id: 'shield',   name: 'Tactical Shield', category: 'shields',    path: `<path d="M0,-44 L36,-28 V4 C36,24 22,38 0,46 C-22,38 -36,24 -36,4 V-28 Z"/>` },
  { id: 'hex',      name: 'Hex Plate',       category: 'shields',    path: `<polygon points="0,-44 38,-22 38,22 0,44 -38,22 -38,-22"/>` },
  { id: 'ring',     name: 'Outer Ring',      category: 'shields',    path: `<path d="M0,-44 A44,44 0 1,0 0,44 A44,44 0 1,0 0,-44 Z M0,-34 A34,34 0 1,1 0,34 A34,34 0 1,1 0,-34 Z" fill-rule="evenodd"/>` },
  { id: 'sunburst', name: 'Sunburst',        category: 'shields',    path: `<polygon points="0,-46 7,-18 26,-38 16,-12 44,-20 20,-2 46,8 18,10 36,32 10,18 14,46 0,22 -14,46 -10,18 -36,32 -18,10 -46,8 -20,-2 -44,-20 -16,-12 -26,-38 -7,-18"/>` },
  { id: 'stripes',  name: 'Racing Stripes',  category: 'shields',    path: `<path d="M-46,-18 L18,-46 L34,-46 L-46,-2 Z M-46,12 L46,-28 L46,-12 L-46,28 Z M-18,46 L46,18 L46,34 L-2,46 Z"/>` },
  { id: 'splithalf',name: 'Diagonal Split',  category: 'shields',    path: `<polygon points="-50,-50 50,-50 -50,50"/>` },
  { id: 'banner',   name: 'Ribbon Banner',   category: 'shields',    path: `<path d="M-44,-14 L44,-14 L36,0 L44,14 L-44,14 L-36,0 Z"/>` },
  { id: 'diamond',  name: 'Diamond Badge',   category: 'shields',    path: `<polygon points="0,-44 40,0 0,44 -40,0"/>` },

  // Characters & Mascots
  { id: 'wolf',     name: 'Wolf Crest',      category: 'characters', path: `<path d="M-30,-38 L-10,-22 L10,-22 L30,-38 L34,-12 L38,10 L18,32 L0,42 L-18,32 L-38,10 L-34,-12 Z M-20,-2 L-6,3 L-15,8 Z M20,-2 L6,3 L15,8 Z M-7,19 L7,19 L0,28 Z" fill-rule="evenodd"/>` },
  { id: 'skull',    name: 'Ops Skull',       category: 'characters', path: `<path d="M0,-40 C-22,-40 -34,-26 -34,-6 C-34,7 -26,16 -19,21 L-17,36 L-9,36 L-9,28 L-4,28 L-4,36 L4,36 L4,28 L9,28 L9,36 L17,36 L19,21 C26,16 34,7 34,-6 C34,-26 22,-40 0,-40 Z M-14,-4 A8,9 0 1,0 -14,14 A8,9 0 1,0 -14,-4 Z M14,-4 A8,9 0 1,0 14,14 A8,9 0 1,0 14,-4 Z M0,11 L-6,21 L6,21 Z" fill-rule="evenodd"/>` },
  { id: 'fox',      name: 'Fox Mask',        category: 'characters', path: `<path d="M-36,-36 L-8,-20 L8,-20 L36,-36 L30,14 L0,38 L-30,14 Z M-18,0 L-5,5 L-15,10 Z M18,0 L5,5 L15,10 Z" fill-rule="evenodd"/>` },
  { id: 'helmet',   name: 'Spartan Helm',    category: 'characters', path: `<path d="M0,-42 C-22,-42 -32,-26 -32,-4 L-28,28 L-10,40 L-10,12 L-22,6 L-22,-6 L22,-6 L22,6 L10,12 L10,40 L28,28 L32,-4 C32,-26 22,-42 0,-42 Z"/>` },
  { id: 'cat',      name: 'Shadow Cat',      category: 'characters', path: `<path d="M-30,-38 L-10,-20 L10,-20 L30,-38 L32,6 C32,24 18,36 0,36 C-18,36 -32,24 -32,6 Z M-14,0 A6,7 0 1,0 -14,14 A6,7 0 1,0 -14,0 Z M14,0 A6,7 0 1,0 14,14 A6,7 0 1,0 14,0 Z" fill-rule="evenodd"/>` },
  { id: 'ghost',    name: 'Phantom',         category: 'characters', path: `<path d="M0,-38 C-20,-38 -30,-24 -30,2 L-30,36 L-16,26 L0,38 L16,26 L30,36 L30,2 C30,-24 20,-38 0,-38 Z M-11,-6 A6,8 0 1,0 -11,10 A6,8 0 1,0 -11,-6 Z M11,-6 A6,8 0 1,0 11,10 A6,8 0 1,0 11,-6 Z" fill-rule="evenodd"/>` },
  { id: 'bot',      name: 'Mech Head',       category: 'characters', path: `<path d="M-34,-24 H34 C38,-24 40,-20 40,-16 V22 C40,28 36,32 30,32 H-30 C-36,32 -40,28 -40,22 V-16 C-40,-20 -38,-24 -34,-24 Z M-22,-10 H-6 V4 H-22 Z M6,-10 H22 V4 H6 Z M-18,14 H18 V22 H-18 Z" fill-rule="evenodd"/>` },
  { id: 'dragon',   name: 'Drake Crest',     category: 'characters', path: `<path d="M-38,-22 L-14,-30 L-22,-6 L0,-38 L22,-6 L14,-30 L38,-22 L26,16 L0,40 L-26,16 Z"/>` },

  // Gaming & Tactical
  { id: 'gamepad',  name: 'Controller',      category: 'gaming',     path: `<path d="M-26,-20 H26 C36,-20 42,-8 40,8 C38,22 28,28 20,22 L10,10 H-10 L-20,22 C-28,28 -38,22 -40,8 C-42,-8 -36,-20 -26,-20 Z M-22,-8 V6 M-29,-1 H-15 M16,-6 A3.5,3.5 0 1,0 16,1 A3.5,3.5 0 1,0 16,-6 Z M25,0 A3.5,3.5 0 1,0 25,7 A3.5,3.5 0 1,0 25,0 Z" fill-rule="evenodd"/>` },
  { id: 'crown',    name: 'King Crown',      category: 'gaming',     path: `<path d="M-38,22 L-32,-20 L-12,2 L0,-28 L12,2 L32,-20 L38,22 Z M-36,27 H36 V35 H-36 Z"/>` },
  { id: 'crosshair',name: 'Scope',           category: 'gaming',     path: `<path d="M0,-32 A32,32 0 1,0 0,32 A32,32 0 1,0 0,-32 Z M0,-24 A24,24 0 1,1 0,24 A24,24 0 1,1 0,-24 Z M-3,-44 H3 V-16 H-3 Z M-3,16 H3 V44 H-3 Z M-44,-3 H-16 V3 H-44 Z M16,-3 H44 V3 H16 Z" fill-rule="evenodd"/>` },
  { id: 'bolt',     name: 'Lightning',       category: 'gaming',     path: `<polygon points="8,-44 -28,4 -2,4 -12,44 28,-6 2,-6"/>` },
  { id: 'flame',    name: 'Fire',            category: 'gaming',     path: `<path d="M4,-44 C24,-24 34,-8 32,12 C30,30 16,42 0,42 C-18,42 -32,28 -32,8 C-32,-6 -22,-18 -14,-26 C-16,-14 -8,-8 -6,-8 C-8,-22 -4,-34 4,-44 Z"/>` },
  { id: 'sword',    name: 'Blade',           category: 'gaming',     path: `<polygon points="0,-46 8,-30 6,16 20,16 20,23 5,23 5,42 -5,42 -5,23 -20,23 -20,16 -6,16 -8,-30"/>` },
  { id: 'wings',    name: 'Prestige Wings',  category: 'gaming',     path: `<path d="M-6,4 L-44,-24 L-34,-4 L-44,4 L-28,12 L-36,22 L-10,20 Z M6,4 L44,-24 L34,-4 L44,4 L28,12 L36,22 L10,20 Z"/>` },
  { id: 'claw',     name: 'Claw Slash',      category: 'gaming',     path: `<path d="M-34,-34 C-14,-16 4,6 22,36 C8,18 -12,-2 -34,-34 Z M-12,-40 C8,-18 24,6 38,34 C22,12 4,-12 -12,-40 Z M-40,-12 C-22,4 -6,22 6,42 C-6,26 -22,8 -40,-12 Z"/>` },
  { id: 'trophy',   name: 'Trophy',          category: 'gaming',     path: `<path d="M-24,-34 H24 V-6 C24,10 14,20 0,20 C-14,20 -24,10 -24,-6 Z M-24,-28 H-38 V-10 C-38,0 -30,6 -20,6 M24,-28 H38 V-10 C38,0 30,6 20,6 M-6,20 H6 V32 H18 V38 H-18 V32 H-6 Z"/>` },

  // Geometric Shapes & Decals
  { id: 'circle',   name: 'Circle',          category: 'shapes',     path: `<circle cx="0" cy="0" r="38"/>` },
  { id: 'square',   name: 'Rounded Square',  category: 'shapes',     path: `<rect x="-34" y="-34" width="68" height="68" rx="10"/>` },
  { id: 'triangle', name: 'Triangle',        category: 'shapes',     path: `<polygon points="0,-40 38,32 -38,32"/>` },
  { id: 'star5',    name: '5-Point Star',    category: 'shapes',     path: `<polygon points="0,-42 12,-14 42,-12 18,8 26,38 0,22 -26,38 -18,8 -42,-12 -12,-14"/>` },
  { id: 'star4',    name: 'Nova Star',       category: 'shapes',     path: `<polygon points="0,-44 11,-11 44,0 11,11 0,44 -11,11 -44,0 -11,-11"/>` },
  { id: 'chevron',  name: 'Rank Chevron',    category: 'shapes',     path: `<polygon points="0,-32 38,6 26,18 0,-8 -26,18 -38,6"/>` },
  { id: 'crescent', name: 'Crescent Moon',   category: 'shapes',     path: `<path d="M22,-28 A34,34 0 1,0 22,28 A25,25 0 1,1 22,-28 Z"/>` },
  { id: 'heart',    name: 'Heart',           category: 'shapes',     path: `<path d="M0,36 L-32,4 C-42,-8 -40,-26 -24,-32 C-12,-36 -2,-26 0,-18 C2,-26 12,-36 24,-32 C40,-26 42,-8 32,4 Z"/>` },
  { id: 'bar',      name: 'Slash Bar',       category: 'shapes',     path: `<rect x="-44" y="-8" width="88" height="16" rx="4"/>` },
  { id: 'arrow',    name: 'Arrow',           category: 'shapes',     path: `<polygon points="0,-42 36,-4 14,-4 14,40 -14,40 -14,-4 -36,-4"/>` },

  // Custom Monogram / Letter Decal
  { id: 'text',     name: 'Monogram / Text', category: 'text',       isText: true }
];

const STICKER_MAP = new Map(EMBLEM_STICKERS.map((s) => [s.id, s]));

// Curated Call of Duty–style starter emblem templates
export const EMBLEM_TEMPLATES = [
  {
    id: 'tpl_wolf',
    name: 'Cyber Wolf Squad',
    emblem: {
      bg1: '#0ea5e9', bg2: '#0b1024', bgType: 'radial', bgAngle: 135,
      layers: [
        { s: 'sunburst', x: 50, y: 50, sx: 1.05, sy: 1.05, r: 0, c: '#38bdf8', c2: '', o: 0.22, st: '', stw: 0, fh: 0, fv: 0 },
        { s: 'shield',   x: 50, y: 52, sx: 0.88, sy: 0.88, r: 0, c: '#111827', c2: '#1e1b4b', o: 1, st: '#38bdf8', stw: 2.5, fh: 0, fv: 0 },
        { s: 'wolf',     x: 50, y: 53, sx: 0.64, sy: 0.64, r: 0, c: '#e0f2fe', c2: '#38bdf8', o: 1, st: '#0f172a', stw: 1.5, fh: 0, fv: 0 },
        { s: 'crown',    x: 50, y: 21, sx: 0.34, sy: 0.34, r: 0, c: '#fbbf24', c2: '#f59e0b', o: 1, st: '#0f172a', stw: 1.5, fh: 0, fv: 0 }
      ]
    }
  },
  {
    id: 'tpl_skull',
    name: 'Midnight Skull Ops',
    emblem: {
      bg1: '#be123c', bg2: '#0d0914', bgType: 'radial', bgAngle: 135,
      layers: [
        { s: 'hex',      x: 50, y: 50, sx: 0.92, sy: 0.92, r: 0, c: '#181123', c2: '', o: 1, st: '#f43f5e', stw: 2.5, fh: 0, fv: 0 },
        { s: 'sword',    x: 50, y: 50, sx: 0.88, sy: 0.88, r: 42, c: '#94a3b8', c2: '', o: 0.9, st: '', stw: 0, fh: 0, fv: 0 },
        { s: 'sword',    x: 50, y: 50, sx: 0.88, sy: 0.88, r: -42, c: '#94a3b8', c2: '', o: 0.9, st: '', stw: 0, fh: 0, fv: 0 },
        { s: 'skull',    x: 50, y: 51, sx: 0.66, sy: 0.66, r: 0, c: '#f8fafc', c2: '', o: 1, st: '#0f172a', stw: 2, fh: 0, fv: 0 },
        { s: 'star4',    x: 50, y: 84, sx: 0.22, sy: 0.22, r: 0, c: '#f43f5e', c2: '', o: 1, st: '', stw: 0, fh: 0, fv: 0 }
      ]
    }
  },
  {
    id: 'tpl_arcade',
    name: 'Neon Pulse',
    emblem: {
      bg1: '#7c3aed', bg2: '#0f172a', bgType: 'linear', bgAngle: 135,
      layers: [
        { s: 'stripes',  x: 50, y: 50, sx: 1.05, sy: 1.05, r: 0, c: '#38bdf8', c2: '', o: 0.25, st: '', stw: 0, fh: 0, fv: 0 },
        { s: 'ring',     x: 50, y: 50, sx: 0.92, sy: 0.92, r: 0, c: '#f472b6', c2: '#38bdf8', o: 0.95, st: '', stw: 0, fh: 0, fv: 0 },
        { s: 'gamepad',  x: 50, y: 52, sx: 0.68, sy: 0.68, r: -10, c: '#f8fafc', c2: '#c084fc', o: 1, st: '#0f172a', stw: 2, fh: 0, fv: 0 },
        { s: 'bolt',     x: 73, y: 27, sx: 0.34, sy: 0.34, r: 15, c: '#fbbf24', c2: '', o: 1, st: '#0f172a', stw: 1.5, fh: 0, fv: 0 }
      ]
    }
  },
  {
    id: 'tpl_prestige',
    name: 'Gold Prestige',
    emblem: {
      bg1: '#78350f', bg2: '#09090b', bgType: 'radial', bgAngle: 135,
      layers: [
        { s: 'wings',    x: 50, y: 48, sx: 0.98, sy: 0.98, r: 0, c: '#fbbf24', c2: '#f59e0b', o: 0.95, st: '#451a03', stw: 1.5, fh: 0, fv: 0 },
        { s: 'shield',   x: 50, y: 53, sx: 0.68, sy: 0.68, r: 0, c: '#18181b', c2: '', o: 1, st: '#fde047', stw: 2.5, fh: 0, fv: 0 },
        { s: 'star5',    x: 50, y: 53, sx: 0.42, sy: 0.42, r: 0, c: '#fde047', c2: '#f59e0b', o: 1, st: '', stw: 0, fh: 0, fv: 0 },
        { s: 'chevron',  x: 50, y: 20, sx: 0.36, sy: 0.36, r: 0, c: '#fef08a', c2: '', o: 1, st: '', stw: 0, fh: 0, fv: 0 }
      ]
    }
  },
  {
    id: 'tpl_clan',
    name: 'Clan Tag Badge',
    emblem: {
      bg1: '#10b981', bg2: '#06151c', bgType: 'linear', bgAngle: 150,
      layers: [
        { s: 'diamond',  x: 50, y: 50, sx: 0.94, sy: 0.94, r: 0, c: '#0f172a', c2: '', o: 0.95, st: '#34d399', stw: 2.5, fh: 0, fv: 0 },
        { s: 'banner',   x: 50, y: 50, sx: 0.92, sy: 0.64, r: 0, c: '#10b981', c2: '#06b6d4', o: 1, st: '#06151c', stw: 1.5, fh: 0, fv: 0 },
        { s: 'text', t: 'VLT', x: 50, y: 51, sx: 0.72, sy: 0.72, r: 0, c: '#ffffff', c2: '', o: 1, st: '#06151c', stw: 1.5, fh: 0, fv: 0 }
      ]
    }
  },
  {
    id: 'tpl_blank',
    name: 'Blank Canvas',
    emblem: {
      bg1: '#6366f1', bg2: '#0d0a1a', bgType: 'radial', bgAngle: 135,
      layers: []
    }
  }
];

// ═══════════════════════════════════════════════════════════════════════════
// 4. VALIDATION, CODEC & NORMALIZATION
// ═══════════════════════════════════════════════════════════════════════════

export function isSafeAvatarImageUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s || s.length > 500 || /[\s"'<>]/.test(s)) return false;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:') return false;
    if (!u.hostname || u.hostname === 'localhost' || u.hostname === '127.0.0.1') return false;
    return true;
  } catch {
    return false;
  }
}

export function sanitizeEmblemSpec(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const bgType = ['radial', 'linear', 'solid'].includes(obj.bgType) ? obj.bgType : 'radial';
  const bg1 = sanitizeHex(obj.bg1, '#6366f1');
  const bg2 = sanitizeHex(obj.bg2, '#0d0a1a');
  const bgAngle = Math.round(clamp(obj.bgAngle ?? 135, 0, 360));
  const rawLayers = Array.isArray(obj.layers) ? obj.layers.slice(0, 16) : [];

  const layers = [];
  for (const l of rawLayers) {
    if (!l || typeof l !== 'object') continue;
    const stickerId = String(l.s || '').trim();
    if (!STICKER_MAP.has(stickerId)) continue;
    const clean = {
      s: stickerId,
      x: Math.round(clamp(l.x ?? 50, -20, 120) * 10) / 10,
      y: Math.round(clamp(l.y ?? 50, -20, 120) * 10) / 10,
      sx: Math.round(clamp(l.sx ?? 0.65, 0.1, 2.2) * 100) / 100,
      sy: Math.round(clamp(l.sy ?? 0.65, 0.1, 2.2) * 100) / 100,
      r: Math.round(clamp(l.r ?? 0, -180, 180)),
      c: sanitizeHex(l.c, '#f8fafc'),
      c2: l.c2 ? sanitizeHex(l.c2, '') : '',
      o: Math.round(clamp(l.o ?? 1, 0.05, 1) * 100) / 100,
      st: l.st ? sanitizeHex(l.st, '') : '',
      stw: Math.round(clamp(l.stw ?? 0, 0, 6) * 10) / 10,
      fh: l.fh ? 1 : 0,
      fv: l.fv ? 1 : 0
    };
    if (stickerId === 'text') {
      clean.t = String(l.t || 'VLT').toUpperCase().replace(/[^A-Z0-9!+#&_-]/g, '').slice(0, 4) || 'V';
    }
    layers.push(clean);
  }

  return { bg1, bg2, bgType, bgAngle, layers };
}

export function encodeEmblem(spec) {
  const clean = sanitizeEmblemSpec(spec);
  return `emb:${JSON.stringify(clean)}`;
}

export function encodeImageUrlAvatar(url, zoom = 1, panX = 0, panY = 0) {
  if (!isSafeAvatarImageUrl(url)) return 'av_cipher';
  const z = Math.round(clamp(zoom, 1, 2.5) * 100) / 100;
  const px = Math.round(clamp(panX, -50, 50));
  const py = Math.round(clamp(panY, -50, 50));
  return `url:${url.trim()}|${z}|${px}|${py}`;
}

export function encodeMonogramAvatar(text, bg1 = '#8b5cf6', bg2 = '#0f172a', fg = '#ffffff') {
  const cleanText = String(text || 'V').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 2) || 'V';
  return `mono:${cleanText}|${sanitizeHex(bg1, '#8b5cf6')}|${sanitizeHex(bg2, '#0f172a')}|${sanitizeHex(fg, '#ffffff')}`;
}

/**
 * Parses any stored avatar string into a normalized structured descriptor:
 *   { kind: 'preset', id }
 *   { kind: 'mono', text, bg1, bg2, fg }
 *   { kind: 'url', url, zoom, panX, panY }
 *   { kind: 'emblem', emblem }
 */
export function parseAvatarValue(raw) {
  const s = String(raw || '').trim();
  if (!s) return { kind: 'preset', id: 'av_cipher' };

  if (ALL_PRESET_MAP.has(s)) {
    return { kind: 'preset', id: s };
  }
  if (LEGACY_EMOJI_AVATAR_MAP[s]) {
    return { kind: 'preset', id: LEGACY_EMOJI_AVATAR_MAP[s] };
  }

  // Custom Monogram: mono:TEXT|BG1|BG2|FG
  if (s.startsWith('mono:')) {
    const parts = s.slice(5).split('|');
    const text = (parts[0] || 'V').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 2) || 'V';
    return {
      kind: 'mono',
      text,
      bg1: sanitizeHex(parts[1], '#8b5cf6'),
      bg2: sanitizeHex(parts[2], '#0f172a'),
      fg: sanitizeHex(parts[3], '#ffffff')
    };
  }

  // Direct HTTPS URL or framed URL: url:https://...|zoom|panX|panY
  if (s.startsWith('url:') || s.startsWith('https://')) {
    const body = s.startsWith('url:') ? s.slice(4) : s;
    const parts = body.split('|');
    const candidateUrl = parts[0] || '';
    if (isSafeAvatarImageUrl(candidateUrl)) {
      return {
        kind: 'url',
        url: candidateUrl,
        zoom: clamp(parts[1] ?? 1, 1, 2.5),
        panX: clamp(parts[2] ?? 0, -50, 50),
        panY: clamp(parts[3] ?? 0, -50, 50)
      };
    }
    return { kind: 'preset', id: 'av_cipher' };
  }

  // Call of Duty Layered Emblem: emb:{...}
  if (s.startsWith('emb:')) {
    try {
      const parsed = JSON.parse(s.slice(4));
      return { kind: 'emblem', emblem: sanitizeEmblemSpec(parsed) };
    } catch {
      return { kind: 'preset', id: 'av_cipher' };
    }
  }

  return { kind: 'preset', id: 'av_cipher' };
}

/**
 * Normalizes and validates any avatar value into a canonical safe string
 * suitable for localStorage and Firebase Realtime Database storage.
 */
export function normalizeAvatarValue(raw) {
  const parsed = parseAvatarValue(raw);
  if (parsed.kind === 'preset') return parsed.id;
  if (parsed.kind === 'mono') return encodeMonogramAvatar(parsed.text, parsed.bg1, parsed.bg2, parsed.fg);
  if (parsed.kind === 'url') return encodeImageUrlAvatar(parsed.url, parsed.zoom, parsed.panX, parsed.panY);
  if (parsed.kind === 'emblem') {
    const encoded = encodeEmblem(parsed.emblem);
    return encoded.length <= 3900 ? encoded : 'av_wolf';
  }
  return 'av_cipher';
}

// ═══════════════════════════════════════════════════════════════════════════
// 5. UNIVERSAL SVG & DOM RENDERERS (Presets, Monograms, Emblems, URLs, Frames)
// ═══════════════════════════════════════════════════════════════════════════

export function renderPresetSvg(presetId, size = 40) {
  const meta = ALL_PRESET_MAP.get(presetId) || ALL_PRESET_MAP.get('av_cipher');
  const art = PRESET_ART[meta.id] || PRESET_ART['av_cipher'];
  const bgId = avUid('vpr');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="${bgId}" cx="28%" cy="22%" r="85%">
        <stop offset="0%" stop-color="${meta.accent}" stop-opacity="0.38"/>
        <stop offset="100%" stop-color="${meta.bg || '#0d0919'}" stop-opacity="1"/>
      </radialGradient>
    </defs>
    <rect x="0" y="0" width="100" height="100" fill="url(#${bgId})"/>
    ${art(meta.accent, meta.accent2)}
  </svg>`;
}

export function renderMonogramSvg(desc, size = 40) {
  const bgId = avUid('vmn');
  const text = escapeAttr(desc.text || 'V');
  const fontSize = text.length > 1 ? 42 : 52;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="${bgId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${desc.bg1}"/>
        <stop offset="100%" stop-color="${desc.bg2}"/>
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="100" height="100" fill="url(#${bgId})"/>
    <circle cx="82" cy="18" r="28" fill="#ffffff" opacity="0.08"/>
    <text x="50" y="54" text-anchor="middle" dominant-baseline="central" fill="${desc.fg}" font-family="'Plus Jakarta Sans', 'Outfit', system-ui, sans-serif" font-weight="800" font-size="${fontSize}" letter-spacing="-1">${text}</text>
  </svg>`;
}

export function renderEmblemSvg(emblemRaw, size = 40, selectedIndex = -1) {
  const emb = sanitizeEmblemSpec(emblemRaw);
  const bgId = avUid('vem');
  const defs = [];

  if (emb.bgType === 'solid') {
    defs.push(`<linearGradient id="${bgId}"><stop offset="0%" stop-color="${emb.bg1}"/><stop offset="100%" stop-color="${emb.bg1}"/></linearGradient>`);
  } else if (emb.bgType === 'linear') {
    const rad = (emb.bgAngle * Math.PI) / 180;
    const x2 = Math.round(50 + Math.cos(rad) * 50);
    const y2 = Math.round(50 + Math.sin(rad) * 50);
    const x1 = 100 - x2;
    const y1 = 100 - y2;
    defs.push(`<linearGradient id="${bgId}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%"><stop offset="0%" stop-color="${emb.bg1}"/><stop offset="100%" stop-color="${emb.bg2}"/></linearGradient>`);
  } else {
    defs.push(`<radialGradient id="${bgId}" cx="35%" cy="28%" r="82%"><stop offset="0%" stop-color="${emb.bg1}"/><stop offset="100%" stop-color="${emb.bg2}"/></radialGradient>`);
  }

  const layerSvgParts = emb.layers.map((l, idx) => {
    const sticker = STICKER_MAP.get(l.s);
    if (!sticker) return '';
    let fillRef = l.c;
    if (l.c2) {
      const lgId = avUid('vlg');
      defs.push(`<linearGradient id="${lgId}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${l.c}"/><stop offset="100%" stop-color="${l.c2}"/></linearGradient>`);
      fillRef = `url(#${lgId})`;
    }
    const sx = l.fh ? -l.sx : l.sx;
    const sy = l.fv ? -l.sy : l.sy;
    const strokeAttrs = l.st && l.stw > 0
      ? `stroke="${l.st}" stroke-width="${l.stw}" stroke-linejoin="round" stroke-linecap="round"`
      : 'stroke="none"';

    const inner = sticker.isText
      ? `<text x="0" y="3" text-anchor="middle" dominant-baseline="central" font-family="'Oswald', 'Barlow Condensed', system-ui, sans-serif" font-weight="800" font-size="42" letter-spacing="1">${escapeAttr(l.t || 'VLT')}</text>`
      : sticker.path;

    const selBox = idx === selectedIndex
      ? `<rect x="-46" y="-46" width="92" height="92" fill="none" stroke="#38bdf8" stroke-width="1.6" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>`
      : '';

    return `<g data-layer-idx="${idx}" transform="translate(${l.x} ${l.y}) rotate(${l.r}) scale(${sx} ${sy})" opacity="${l.o}" fill="${fillRef}" ${strokeAttrs}>${inner}${selBox}</g>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true" focusable="false">
    <defs>${defs.join('')}</defs>
    <rect x="0" y="0" width="100" height="100" fill="url(#${bgId})"/>
    ${layerSvgParts.join('')}
  </svg>`;
}

/**
 * Universal avatar HTML markup renderer.
 * Supports Presets, Custom Monograms, Safe Image URLs (with graceful fallback),
 * Call of Duty Layered Emblems, Optional Frames, and Real Presence Status Rings.
 */
export function getAvatarMarkup(rawValue, {
  size = 36,
  frame = 'none',
  status = null,
  shape = 'squircle', // 'squircle' | 'circle'
  className = ''
} = {}) {
  ensureAvatarEngineStyles();
  const desc = parseAvatarValue(rawValue);
  const frameId = normalizeAvatarFrame(frame);
  const radius = shape === 'circle' ? '50%' : `${Math.max(6, Math.round(size * 0.24))}px`;
  const frameClass = frameId !== 'none' ? ` vav-frame-${frameId}` : '';

  let innerHtml = '';
  if (desc.kind === 'preset') {
    innerHtml = renderPresetSvg(desc.id, size);
  } else if (desc.kind === 'mono') {
    innerHtml = renderMonogramSvg(desc, size);
  } else if (desc.kind === 'emblem') {
    innerHtml = renderEmblemSvg(desc.emblem, size);
  } else if (desc.kind === 'url') {
    const safeSrc = escapeAttr(desc.url);
    const fallbackSvg = renderPresetSvg('av_wolf', size);
    const tf = `translate(${desc.panX}%, ${desc.panY}%) scale(${desc.zoom})`;
    innerHtml = `
      <div class="vav-img-fallback">${fallbackSvg}</div>
      <img class="vav-img" src="${safeSrc}" alt="Profile avatar" referrerpolicy="no-referrer" loading="lazy" style="transform:${tf};" onerror="this.style.display='none'" />
    `;
  }

  const validStatus = ['online', 'playing', 'idle', 'offline'].includes(status) ? status : null;
  const statusHtml = validStatus
    ? `<span class="vav-status-dot vav-status-${validStatus}" title="${validStatus}"></span>`
    : '';

  return `<span class="vav-wrap${frameClass} ${escapeAttr(className)}" style="width:${size}px;height:${size}px;--vav-radius:${radius};"><span class="vav-clip">${innerHtml}</span>${statusHtml}</span>`;
}

export function createAvatarNode(rawValue, opts = {}) {
  const tpl = document.createElement('template');
  tpl.innerHTML = getAvatarMarkup(rawValue, opts).trim();
  return tpl.content.firstElementChild;
}
