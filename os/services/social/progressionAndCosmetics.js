/**
 * @fileoverview XP & Level 50 Rebirth math, evolving weekly leaderboard rewards,
 * and unlockable Profile Cosmetics (Name Colors & Styles, Titles, Tags, Card Effects,
 * plus server-enforced Admin / Playtester exclusives).
 * @module os/services/social/progressionAndCosmetics
 */

export const MAX_LEVEL = 50;

/** XP needed to advance FROM level `lvl` to `lvl + 1`. */
export function xpForLevel(lvl) {
  return 100 + Math.max(0, lvl - 1) * 35;
}

/** Cumulative XP needed to reach Level 50 (47,775 XP). */
export const LEVEL_50_TOTAL_XP = (() => {
  let sum = 0;
  for (let l = 1; l < MAX_LEVEL; l++) sum += xpForLevel(l);
  return sum;
})();

/** Compute level (1..50), current level progress, and rebirth readiness from total XP. */
export function computeLevelInfo(rawXp = 0, rawRebirths = 0) {
  const xp = Math.max(0, Math.floor(Number(rawXp) || 0));
  const rebirths = Math.max(0, Math.floor(Number(rawRebirths) || 0));
  let level = 1;
  let remaining = xp;
  while (level < MAX_LEVEL) {
    const need = xpForLevel(level);
    if (remaining < need) {
      return {
        level,
        xp,
        rebirths,
        currentLevelXp: remaining,
        nextLevelXp: need,
        progressPct: Math.min(100, Math.round((remaining / need) * 100)),
        canRebirth: false,
      };
    }
    remaining -= need;
    level += 1;
  }
  return {
    level: MAX_LEVEL,
    xp,
    rebirths,
    currentLevelXp: xpForLevel(MAX_LEVEL - 1),
    nextLevelXp: xpForLevel(MAX_LEVEL - 1),
    progressPct: 100,
    canRebirth: true,
  };
}

/** Tiered XP bonus for weekly global leaderboard placement (Top 5 tiered + Top 10). */
export const WEEKLY_RANK_REWARDS = {
  1: { tier: 'gold',   label: '1st Place · Weekly Champion', bonusXp: 500 },
  2: { tier: 'silver', label: '2nd Place · Silver Podium',   bonusXp: 350 },
  3: { tier: 'bronze', label: '3rd Place · Bronze Podium',   bonusXp: 250 },
  4: { tier: 'top5',   label: '4th Place · Top 5 Elite',     bonusXp: 175 },
  5: { tier: 'top5',   label: '5th Place · Top 5 Elite',     bonusXp: 125 },
  6: { tier: 'top10',  label: 'Top 10 Finisher',             bonusXp: 75 },
  7: { tier: 'top10',  label: 'Top 10 Finisher',             bonusXp: 75 },
  8: { tier: 'top10',  label: 'Top 10 Finisher',             bonusXp: 75 },
  9: { tier: 'top10',  label: 'Top 10 Finisher',             bonusXp: 75 },
  10: { tier: 'top10', label: 'Top 10 Finisher',             bonusXp: 75 },
};

/** Evolving cosmetic tier based on how many times a player placed Top 5 or won #1. */
export function getEvolvingTier(count, thresholds = [1, 3, 5, 10]) {
  const n = Math.max(0, Number(count) || 0);
  let tier = 0;
  for (let i = 0; i < thresholds.length; i++) {
    if (n >= thresholds[i]) tier = i + 1;
  }
  return tier; // 0 = locked, 1..4 = evolving visual upgrades
}

export function getPreviousWeekKey(date = new Date()) {
  const prev = new Date(date.getTime() - 7 * 24 * 60 * 60 * 1000);
  const d = new Date(Date.UTC(prev.getFullYear(), prev.getMonth(), prev.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/** Name Colors & Animated Styles */
export const NAME_STYLES = [
  { id: 'default',       name: 'Default White',    cls: '',                        swatch: '#f4f4f7', unlock: null },
  { id: 'violet',        name: 'Vault Violet',     cls: 'vp-name-violet',          swatch: '#a78bfa', unlock: null },
  { id: 'cyan',          name: 'Electric Cyan',    cls: 'vp-name-cyan',            swatch: '#22d3ee', unlock: null },
  { id: 'emerald',       name: 'Emerald Mint',     cls: 'vp-name-emerald',         swatch: '#34d399', unlock: null },
  { id: 'rose',          name: 'Neon Rose',        cls: 'vp-name-rose',            swatch: '#fb7185', unlock: null },
  { id: 'amber',         name: 'Solar Amber',      cls: 'vp-name-amber',           swatch: '#fbbf24', unlock: null },
  { id: 'cyber-grad',    name: 'Cyber Gradient',   cls: 'vp-name-cyber-grad',      swatch: 'linear-gradient(90deg,#22d3ee,#a855f7)', unlock: { type: 'level', min: 10, label: 'Reach Lv. 10' } },
  { id: 'sunset-grad',   name: 'Sunset Pulse',     cls: 'vp-name-sunset-grad',     swatch: 'linear-gradient(90deg,#fb7185,#f59e0b)', unlock: { type: 'level', min: 25, label: 'Reach Lv. 25' } },
  { id: 'top5-evolve',   name: 'Top 5 Evolving',   cls: 'vp-name-top5',            swatch: 'linear-gradient(90deg,#f59e0b,#ec4899,#38bdf8)', unlock: { type: 'top5', min: 1, label: 'Place Top 5 once (upgrades at 3×, 5×, 10×)' } },
  { id: 'champ-gold',    name: 'Champion Gold',    cls: 'vp-name-champ-gold',      swatch: 'linear-gradient(90deg,#fde047,#f59e0b,#fffbeb)', unlock: { type: 'champ', min: 1, label: 'Win #1 Weekly Champion' } },
  { id: 'void-prism',    name: 'Void Prism',       cls: 'vp-name-void-prism',      swatch: 'linear-gradient(90deg,#818cf8,#c084fc,#38bdf8)', unlock: { type: 'rebirth', min: 1, label: 'Rebirth I (Lv. 50)' } },
  { id: 'holo-rainbow',    name: 'Mythic Holo',      cls: 'vp-name-holo',            swatch: 'linear-gradient(90deg,#f43f5e,#f59e0b,#10b981,#38bdf8,#a855f7)', unlock: { type: 'rebirth', min: 3, label: 'Rebirth III' } },
  { id: 'obsidian-gold',   name: 'Obsidian Gold',    cls: 'vp-name-obsidian-gold',   swatch: 'linear-gradient(90deg,#fef08a,#d4af37,#92400e)', unlock: { type: 'casino', key: 'nameColor:obsidian-gold', label: 'Obsidian Casino VIP / Shop' } },
  { id: 'royal-crimson',   name: 'Royal Velvet',     cls: 'vp-name-royal-crimson',   swatch: 'linear-gradient(90deg,#f43f5e,#f5c84c,#be123c)', unlock: { type: 'casino', key: 'nameColor:royal-crimson', label: 'Obsidian Casino VIP Shop' } },
  { id: 'bullion-shimmer', name: 'Bullion Pulse',    cls: 'vp-name-bullion-shimmer', swatch: 'linear-gradient(90deg,#fef9c3,#f5c84c,#d4af37,#fffbeb)', unlock: { type: 'casino', key: 'nameColor:bullion-shimmer', label: 'Obsidian Casino VIP Shop' } },
  { id: 'dev-matrix',      name: 'Dev Matrix',       cls: 'vp-name-dev-matrix',      swatch: 'linear-gradient(90deg,#10b981,#22d3ee)', unlock: { type: 'admin', label: 'Admin / Playtester Exclusive' } },
  { id: 'admin-glitch',    name: 'Admin Prismatic',  cls: 'vp-name-admin-glitch',    swatch: 'linear-gradient(90deg,#ff2a85,#00f0ff,#facc15)', unlock: { type: 'admin', label: 'Admin / Playtester Exclusive' } },
];

/** Profile Titles */
export const PROFILE_TITLES = [
  { id: 'none',            label: 'No Title',          unlock: null },
  { id: 'explorer',        label: 'Vault Explorer',    unlock: null },
  { id: 'night-owl',       label: 'Night Owl',         unlock: null },
  { id: 'music-lover',     label: 'Lofi Drifter',      unlock: null },
  { id: 'study-grinder',   label: 'Focus Grinder',     unlock: null },
  { id: 'rising-star',     label: 'Rising Star',       unlock: { type: 'level', min: 15, label: 'Reach Lv. 15' } },
  { id: 'vault-veteran',   label: 'Vault Veteran',     unlock: { type: 'level', min: 35, label: 'Reach Lv. 35' } },
  { id: 'top10-finisher',  label: 'Top 10 Contender',  unlock: { type: 'top10', min: 1, label: 'Finish in Weekly Top 10' } },
  { id: 'top5-elite',      label: 'Top 5 Elite',       unlock: { type: 'top5', min: 1, label: 'Finish in Weekly Top 5' } },
  { id: 'weekly-champion', label: 'Weekly Champion',   unlock: { type: 'champ', min: 1, label: 'Win #1 Weekly Leaderboard' } },
  { id: 'ascended',        label: 'Ascended ★',        unlock: { type: 'rebirth', min: 1, label: 'Rebirth I' } },
  { id: 'timeless',        label: 'Timeless ★★',       unlock: { type: 'rebirth', min: 2, label: 'Rebirth II' } },
  { id: 'vault-legend',    label: 'Vault Legend ★★★',  unlock: { type: 'rebirth', min: 3, label: 'Rebirth III' } },
  { id: 'immortal',        label: 'Immortal ✦',        unlock: { type: 'rebirth', min: 5, label: 'Rebirth V' } },
  { id: 'card-shark',      label: 'Card Shark',        unlock: { type: 'casino', key: 'title:card-shark', label: 'Obsidian Casino VIP / Shop' } },
  { id: 'market-whale',    label: 'Market Whale',      unlock: { type: 'casino', key: 'title:market-whale', label: 'Obsidian Casino VIP Shop' } },
  { id: 'high-roller',     label: 'High Roller',       unlock: { type: 'casino', key: 'title:high-roller', label: 'Obsidian Casino VIP Shop' } },
  { id: 'obsidian-vip',    label: 'Obsidian VIP ♛',    unlock: { type: 'casino', key: 'title:obsidian-vip', label: 'Reach Obsidian VIP Rank' } },
  { id: 'vault-architect', label: 'Vault Architect',   unlock: { type: 'admin', label: 'Admin Exclusive' } },
  { id: 'core-dev',        label: 'Core Developer',    unlock: { type: 'admin', label: 'Admin Exclusive' } },
  { id: 'lead-playtester', label: 'Lead Playtester',   unlock: { type: 'admin', label: 'Admin Exclusive' } },
];

/** Profile Tags (up to 3 equippable pills) */
export const PROFILE_TAGS = [
  { id: 'gamer',      label: 'GAMER',      tone: 'violet',  unlock: null },
  { id: 'music',      label: 'MUSIC',      tone: 'cyan',    unlock: null },
  { id: 'study',      label: 'STUDY',      tone: 'emerald', unlock: null },
  { id: 'chill',      label: 'CHILL',      tone: 'slate',   unlock: null },
  { id: 'night',      label: 'NIGHT',      tone: 'indigo',  unlock: null },
  { id: 'og',         label: 'OG',         tone: 'amber',   unlock: { type: 'level', min: 10, label: 'Reach Lv. 10' } },
  { id: 'top10',      label: 'TOP 10',     tone: 'cyan',    unlock: { type: 'top10', min: 1, label: 'Weekly Top 10' } },
  { id: 'top5',       label: 'TOP 5',      tone: 'amber',   unlock: { type: 'top5', min: 1, label: 'Weekly Top 5' } },
  { id: 'champ',      label: 'CHAMP',      tone: 'gold',    unlock: { type: 'champ', min: 1, label: 'Win #1 Weekly' } },
  { id: 'rebirth',    label: 'REBORN',     tone: 'holo',    unlock: { type: 'rebirth', min: 1, label: 'Rebirth I' } },
  { id: 'vip',        label: 'VIP',        tone: 'gold',    unlock: { type: 'casino', key: 'tag:vip', label: 'Obsidian Casino VIP / Shop' } },
  { id: 'shark',      label: 'SHARK',      tone: 'emerald', unlock: { type: 'casino', key: 'tag:shark', label: 'Obsidian Casino VIP Shop' } },
  { id: 'whale',      label: 'WHALE',      tone: 'gold',    unlock: { type: 'casino', key: 'tag:whale', label: 'Obsidian Casino VIP Shop' } },
  { id: 'bull',       label: 'BULL',       tone: 'amber',   unlock: { type: 'casino', key: 'tag:bull', label: 'Obsidian Casino VIP Shop' } },
  { id: 'owner',      label: 'OWNER',      tone: 'crimson', unlock: { type: 'admin', label: 'Admin Exclusive' } },
  { id: 'dev',        label: 'DEV',        tone: 'matrix',  unlock: { type: 'admin', label: 'Admin Exclusive' } },
  { id: 'playtester', label: 'PLAYTESTER', tone: 'prism',   unlock: { type: 'admin', label: 'Admin Exclusive' } },
  { id: 'staff',      label: 'STAFF',      tone: 'gold',    unlock: { type: 'admin', label: 'Admin Exclusive' } },
];

/** Card Effects & Borders */
export const CARD_EFFECTS = [
  { id: 'none',          name: 'Clean Glass',      cls: '',                       unlock: null },
  { id: 'accent-glow',   name: 'Accent Glow',      cls: 'vp-card-accent-glow',    unlock: null },
  { id: 'pulse-border',  name: 'Neon Pulse',       cls: 'vp-card-pulse',          unlock: { type: 'level', min: 15, label: 'Reach Lv. 15' } },
  { id: 'top5-aura',     name: 'Top 5 Evolving',   cls: 'vp-card-top5',           unlock: { type: 'top5', min: 1, label: 'Weekly Top 5 (upgrades at 3×, 5×, 10×)' } },
  { id: 'champ-gold',    name: 'Champion Gold',    cls: 'vp-card-champ-gold',     unlock: { type: 'champ', min: 1, label: 'Win #1 Weekly' } },
  { id: 'obsidian-halo', name: 'Obsidian Halo',    cls: 'vp-card-obsidian-halo',  unlock: { type: 'rebirth', min: 1, label: 'Rebirth I' } },
  { id: 'mythic-holo',   name: 'Mythic Shimmer',   cls: 'vp-card-mythic-holo',    unlock: { type: 'rebirth', min: 3, label: 'Rebirth III' } },
  { id: 'gold-vault',    name: 'Gold Vault Rim',   cls: 'vp-card-gold-vault',     unlock: { type: 'casino', key: 'cardEffect:gold-vault', label: 'Obsidian Casino VIP / Shop' } },
  { id: 'velvet-aura',   name: 'Velvet Royale',    cls: 'vp-card-velvet-aura',    unlock: { type: 'casino', key: 'cardEffect:velvet-aura', label: 'Obsidian Casino VIP Shop' } },
  { id: 'admin-matrix',  name: 'Dev Matrix',       cls: 'vp-card-admin-matrix',   unlock: { type: 'admin', label: 'Admin Exclusive' } },
  { id: 'admin-prism',   name: 'Admin Prismatic',  cls: 'vp-card-admin-prism',    unlock: { type: 'admin', label: 'Admin Exclusive' } },
];

function _readUnlockedCasinoCosmetics() {
  try {
    if (typeof localStorage === 'undefined') return new Set();
    const raw = JSON.parse(localStorage.getItem('vaultos_casino_cosmetics_v1') || '[]');
    return new Set(Array.isArray(raw) ? raw : []);
  } catch {
    return new Set();
  }
}

export function isCosmeticUnlocked(item, profile, isAdmin = false) {
  if (!item?.unlock) return true;
  const u = item.unlock;
  if (u.type === 'admin') return Boolean(isAdmin);
  if (u.type === 'casino') return _readUnlockedCasinoCosmetics().has(u.key);
  const stats = profile?.stats || {};
  const rewards = profile?.rewards || {};
  const lv = computeLevelInfo(stats.xp || 0, stats.rebirths || 0);
  if (u.type === 'level') return lv.level >= u.min || lv.rebirths > 0;
  if (u.type === 'rebirth') return lv.rebirths >= u.min;
  if (u.type === 'top10') return (Number(rewards.top10Finishes) || 0) >= u.min;
  if (u.type === 'top5') return (Number(rewards.top5Finishes) || 0) >= u.min;
  if (u.type === 'champ') return (Number(rewards.champWins) || 0) >= u.min;
  return false;
}

export function resolveNameStyleClass(nameColorId, rewards = {}) {
  if (nameColorId === 'top5-evolve') {
    const tier = Math.max(1, getEvolvingTier(rewards.top5Finishes || 0));
    return `vp-name-top5-t${tier}`;
  }
  const found = NAME_STYLES.find((s) => s.id === nameColorId);
  return found ? found.cls : '';
}

export function resolveCardEffectClass(effectId, rewards = {}) {
  if (effectId === 'top5-aura') {
    const tier = Math.max(1, getEvolvingTier(rewards.top5Finishes || 0));
    return `vp-card-top5-t${tier}`;
  }
  const found = CARD_EFFECTS.find((c) => c.id === effectId);
  return found ? found.cls : '';
}

export function resolveTitleLabel(titleId) {
  const found = PROFILE_TITLES.find((t) => t.id === titleId);
  return found && found.id !== 'none' ? found.label : '';
}

export function resolveTagObjects(tagIds = []) {
  if (!Array.isArray(tagIds)) return [];
  return tagIds
    .slice(0, 3)
    .map((id) => PROFILE_TAGS.find((t) => t.id === id))
    .filter(Boolean);
}
