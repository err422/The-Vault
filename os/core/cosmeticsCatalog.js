/**
 * @fileoverview Unified Cosmetics Catalog, Obsidian Crates Economy, Duplicate Salvage,
 * 5-to-1 Trade-Up Contracts, 4 Customizable Desktop Companions, Boot Screen Themes,
 * Window Borders, Cursor Trails, and Profile Frames/Titles for VaultOS 4.7.0.
 * @module os/core/cosmeticsCatalog
 */

import Store from './Store.js';
import settingsManager from './SettingsManager.js';
import casinoService from '../services/CasinoService.js';

export const LOCKER_STORAGE_KEY = 'vaultos_locker_v1';

export const RARITIES = {
  common:   { id: 'common',   label: 'Common',   order: 0, color: '#94a3b8', bg: 'rgba(148,163,184,0.14)', border: 'rgba(148,163,184,0.42)', weight: 50, salvage: 140 },
  uncommon: { id: 'uncommon', label: 'Uncommon', order: 1, color: '#22d3ee', bg: 'rgba(34,211,238,0.14)',  border: 'rgba(34,211,238,0.45)',  weight: 27, salvage: 320 },
  rare:     { id: 'rare',     label: 'Rare',     order: 2, color: '#a855f7', bg: 'rgba(168,85,247,0.16)',  border: 'rgba(168,85,247,0.52)',  weight: 14, salvage: 720 },
  epic:     { id: 'epic',     label: 'Epic',     order: 3, color: '#f43f5e', bg: 'rgba(244,63,94,0.16)',   border: 'rgba(244,63,94,0.55)',   weight: 7,  salvage: 1650 },
  mythic:   { id: 'mythic',   label: 'Mythic',   order: 4, color: '#f59e0b', bg: 'rgba(245,158,11,0.18)',  border: 'rgba(245,158,11,0.65)',  weight: 2,  salvage: 4400 }
};

export const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'mythic'];

export const BOOT_THEMES = [
  {
    id: 'obsidian-violet',
    name: 'Obsidian Violet Cyber BIOS',
    desc: 'Signature VaultOS deep obsidian purple CRT BIOS & SysVinit.',
    accent: '#a855f7',
    bg: '#06030d',
    text: '#e9d5ff',
    free: true
  },
  {
    id: 'retro-amber',
    name: 'Classic Amber Retro BIOS',
    desc: 'Warm 1988 amber monochrome phosphor terminal glow.',
    accent: '#f59e0b',
    bg: '#0c0802',
    text: '#fde68a',
    free: true
  },
  {
    id: 'crt-green',
    name: 'CRT Phosphor Green BIOS',
    desc: 'Authentic P31 green monochrome mainframe console.',
    accent: '#22c55e',
    bg: '#020b05',
    text: '#bbf7d0',
    free: true
  },
  {
    id: 'minimal-stealth',
    name: 'Minimal Stealth Progress',
    desc: 'Ultra-clean, silent neutral workspace loading bar with zero retro CRT cues.',
    accent: '#64748b',
    bg: '#0b0e14',
    text: '#cbd5e1',
    free: true
  }
];

export const WINDOW_BORDERS = [
  { id: 'default',       name: 'Obsidian Hairline',  preview: 'rgba(255,255,255,0.14)', free: true },
  { id: 'cyber-cyan',    name: 'Cyber Cyan Edge',    preview: '#22d3ee', itemId: 'pre-border-cyan' },
  { id: 'emerald-pulse', name: 'Emerald Circuit',    preview: '#10b981', itemId: 'neo-border-emerald' },
  { id: 'neon-violet',   name: 'Neon Violet Trim',   preview: '#a855f7', itemId: 'pre-border-violet' },
  { id: 'aurora-ice',    name: 'Aurora Frost Edge',  preview: '#38bdf8', itemId: 'neo-border-aurora' },
  { id: 'crimson-pulse', name: 'Crimson Studio',     preview: '#f43f5e', itemId: 'pre-border-crimson' },
  { id: 'sovereign-gold',name: 'Sovereign 24k Gold', preview: '#f59e0b', itemId: 'pre-border-gold' }
];

export const CURSOR_TRAILS = [
  { id: 'none',         name: 'Off (Clean)',       color: 'transparent', free: true },
  { id: 'phosphor',     name: 'Phosphor Dots',     color: '#22c55e',     itemId: 'bio-cursor-phosphor' },
  { id: 'frost-sparks', name: 'Arctic Frost',      color: '#38bdf8',     itemId: 'neo-cursor-frost' },
  { id: 'amber-sparks', name: 'Amber Sparks',      color: '#f59e0b',     itemId: 'bio-cursor-amber' },
  { id: 'violet-dust',  name: 'Astral Stardust',   color: '#a855f7',     itemId: 'bio-cursor-astral' },
  { id: 'plasma-rose',  name: 'Plasma Rose',       color: '#fb7185',     itemId: 'neo-cursor-plasma' },
  { id: 'prism-glint',  name: 'Mythic Prism Glint',color: '#fbbf24',     itemId: 'bio-cursor-prism' }
];

/**
 * Master catalog of all unboxable & trade-up cosmetic items across the 3 crates.
 */
export const COSMETIC_ITEMS = [
  // ── RETRO BIOS CRATE (Boot screen palettes, cursor trails & retro badges) ──
  { id: 'bio-cursor-phosphor', crate: 'retro-bios', rarity: 'common',   kind: 'cursor-trail',  name: 'Phosphor Dots Trail',      subtitle: 'Crisp CRT green dots following your pointer', color: '#22c55e', previewGlyph: '⋯' },
  { id: 'bio-tag-sysop',       crate: 'retro-bios', rarity: 'common',   kind: 'title',         name: 'Title: SysOp 1999',        subtitle: 'Equip retro SysOp title badge in Vault Locker', color: '#94a3b8', previewGlyph: '⌘' },
  { id: 'bio-cursor-amber',    crate: 'retro-bios', rarity: 'uncommon', kind: 'cursor-trail',  name: 'Amber Sparks Trail',       subtitle: 'Warm vintage amber pointer sparks', color: '#f59e0b', previewGlyph: '✧' },
  { id: 'bio-tag-kernel',      crate: 'retro-bios', rarity: 'uncommon', kind: 'title',         name: 'Title: Kernel Architect',  subtitle: 'Display Kernel Architect title on your card', color: '#22d3ee', previewGlyph: '⌘' },
  { id: 'bio-cursor-astral',   crate: 'retro-bios', rarity: 'rare',     kind: 'cursor-trail',  name: 'Astral Stardust Trail',    subtitle: 'Obsidian violet stardust cursor shimmer', color: '#a855f7', previewGlyph: '✦' },
  { id: 'bio-tag-overclock',   crate: 'retro-bios', rarity: 'rare',     kind: 'title',         name: 'Title: Overclocked',       subtitle: 'Rare retro hardware enthusiast title', color: '#c084fc', previewGlyph: '⚡' },
  { id: 'bio-frame-crt',       crate: 'retro-bios', rarity: 'epic',     kind: 'profile-frame', name: 'Frame: CRT Scanline Rim',  subtitle: 'Glowing phosphor CRT frame for your avatar', color: '#22c55e', previewGlyph: '▢' },
  { id: 'bio-cursor-prism',    crate: 'retro-bios', rarity: 'mythic',   kind: 'cursor-trail',  name: 'Mythic Prism Glint Trail', subtitle: 'Sovereign gold & violet prismatic cursor sparks', color: '#fbbf24', previewGlyph: '✸' },

  // ── OBSIDIAN NEON CRATE (Focused window trims, cursor trails, neon frames & stealth titles) ──
  { id: 'neo-cursor-frost',    crate: 'neon', rarity: 'common',   kind: 'cursor-trail',  name: 'Arctic Frost Trail',       subtitle: 'Icy cyan micro-sparks trailing your cursor', color: '#38bdf8', previewGlyph: '❄' },
  { id: 'neo-tag-phantom',     crate: 'neon', rarity: 'common',   kind: 'title',         name: 'Title: Stealth Operator',  subtitle: 'Clean stealth title for tab-cloak pros', color: '#94a3b8', previewGlyph: '◈' },
  { id: 'neo-border-emerald',  crate: 'neon', rarity: 'uncommon', kind: 'window-border', name: 'Emerald Circuit Trim',     subtitle: 'Crisp emerald hairline glow on focused windows', color: '#10b981', previewGlyph: '▭' },
  { id: 'neo-frame-cyber',     crate: 'neon', rarity: 'uncommon', kind: 'profile-frame', name: 'Frame: Cyber Grid',        subtitle: 'Electric teal grid border for your profile', color: '#06b6d4', previewGlyph: '◇' },
  { id: 'neo-border-aurora',   crate: 'neon', rarity: 'rare',     kind: 'window-border', name: 'Aurora Frost Window Trim', subtitle: 'Radiant ice-blue rim around active windows', color: '#38bdf8', previewGlyph: '▭' },
  { id: 'neo-tag-spectre',     crate: 'neon', rarity: 'rare',     kind: 'title',         name: 'Title: Neon Spectre',      subtitle: 'Rare cyber-obsidian title badge', color: '#38bdf8', previewGlyph: '✦' },
  { id: 'neo-cursor-plasma',   crate: 'neon', rarity: 'epic',     kind: 'cursor-trail',  name: 'Plasma Rose Trail',        subtitle: 'Luminous neon rose plasma pointer trail', color: '#fb7185', previewGlyph: '✧' },
  { id: 'neo-frame-eclipse',   crate: 'neon', rarity: 'mythic',   kind: 'profile-frame', name: 'Frame: Solar Eclipse',     subtitle: 'Mythic obsidian-and-gold corona profile frame', color: '#f59e0b', previewGlyph: '♛' },

  // ── PRESTIGE CRATE (Window borders, profile frames & sovereign titles) ──
  { id: 'pre-border-cyan',     crate: 'prestige', rarity: 'common',   kind: 'window-border', name: 'Cyber Cyan Window Trim',   subtitle: 'Crisp luminous cyan hairline around focused windows', color: '#22d3ee', previewGlyph: '▭' },
  { id: 'pre-title-nightowl',  crate: 'prestige', rarity: 'common',   kind: 'title',         name: 'Title: Night Owl',         subtitle: 'For late-night VaultOS builders & players', color: '#94a3b8', previewGlyph: '☽' },
  { id: 'pre-border-violet',   crate: 'prestige', rarity: 'uncommon', kind: 'window-border', name: 'Neon Violet Window Trim',  subtitle: 'Signature electric violet focused window aura', color: '#a855f7', previewGlyph: '▭' },
  { id: 'pre-frame-obsidian',  crate: 'prestige', rarity: 'uncommon', kind: 'profile-frame', name: 'Frame: Obsidian Prism',    subtitle: 'Faceted dark obsidian violet profile frame', color: '#8b5cf6', previewGlyph: '◇' },
  { id: 'pre-title-tactician', crate: 'prestige', rarity: 'rare',     kind: 'title',         name: 'Title: Grand Tactician',   subtitle: 'Prestige title for Vault Versus champions', color: '#a855f7', previewGlyph: '♞' },
  { id: 'pre-border-crimson',  crate: 'prestige', rarity: 'epic',     kind: 'window-border', name: 'Crimson Studio Trim',      subtitle: 'High-contrast crimson rose focused window frame', color: '#f43f5e', previewGlyph: '▭' },
  { id: 'pre-frame-crimson',   crate: 'prestige', rarity: 'epic',     kind: 'profile-frame', name: 'Frame: Crimson Sovereign', subtitle: 'Animated crimson-gold lounge border frame', color: '#f43f5e', previewGlyph: '◈' },
  { id: 'pre-border-gold',     crate: 'prestige', rarity: 'mythic',   kind: 'window-border', name: 'Sovereign 24k Gold Trim',  subtitle: 'Mythic brushed gold glow on active windows', color: '#f59e0b', previewGlyph: '♛' },
  { id: 'pre-title-apex',      crate: 'prestige', rarity: 'mythic',   kind: 'title',         name: 'Title: Vault Sovereign',   subtitle: 'Ultra-rare Mythic title for VaultOS legends', color: '#fbbf24', previewGlyph: '♛' }
];

export const OBSIDIAN_CRATES = [
  {
    id: 'retro-bios',
    name: 'Retro BIOS Crate',
    subtitle: 'Phosphor cursor trails, CRT frames & retro SysOp titles',
    cost: 550,
    accent: '#22c55e',
    glyph: '▣'
  },
  {
    id: 'neon',
    name: 'Obsidian Neon Crate',
    subtitle: 'Emerald & Aurora window trims, cursor sparks & cyber frames',
    cost: 600,
    accent: '#38bdf8',
    glyph: '◈'
  },
  {
    id: 'prestige',
    name: 'Prestige Crate',
    subtitle: 'Focused window borders, profile frames & sovereign titles',
    cost: 700,
    accent: '#f59e0b',
    glyph: '♛'
  }
];

function createDefaultLockerState() {
  return {
    keys: 1, // Welcome free starter key!
    inventory: {}, // { [itemId]: count }
    totalUnboxed: 0,
    totalTradeUps: 0,
    equipped: {
      windowBorder: 'default',
      cursorTrail: 'none',
      profileFrame: 'none',
      title: 'none'
    }
  };
}

class VaultLockerService {
  constructor() {
    this._state = createDefaultLockerState();
    this._initialized = false;
  }

  init() {
    if (this._initialized) return;
    this._initialized = true;
    try {
      const raw = JSON.parse(localStorage.getItem(LOCKER_STORAGE_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        const def = createDefaultLockerState();
        this._state = {
          ...def,
          ...raw,
          inventory: { ...(raw.inventory || {}) },
          equipped: { ...def.equipped, ...(raw.equipped || {}) }
        };
      }
    } catch {}
    this.applyDesktopCosmetics();
  }

  _persist() {
    try {
      localStorage.setItem(LOCKER_STORAGE_KEY, JSON.stringify(this._state));
    } catch {}
    this.applyDesktopCosmetics();
    Store.emit('locker:changed', this.getState());
  }

  getState() {
    this.init();
    return JSON.parse(JSON.stringify(this._state));
  }

  getItemById(id) {
    return COSMETIC_ITEMS.find((i) => i.id === id) || null;
  }

  getCrateItems(crateId) {
    return COSMETIC_ITEMS.filter((i) => i.crate === crateId);
  }

  getCount(itemId) {
    this.init();
    return Math.max(0, Math.floor(Number(this._state.inventory[itemId]) || 0));
  }

  ownsItem(itemId) {
    return this.getCount(itemId) > 0;
  }

  grantKeys(count = 1) {
    this.init();
    const n = Math.max(1, Math.floor(Number(count) || 1));
    this._state.keys = Math.max(0, Math.floor(Number(this._state.keys) || 0)) + n;
    this._persist();
    return this._state.keys;
  }

  rollCrateDrop(crateId) {
    const pool = this.getCrateItems(crateId);
    if (!pool.length) return null;

    // Pick rarity via weighted odds among rarities present in this crate
    const presentRarities = RARITY_ORDER.filter((r) => pool.some((i) => i.rarity === r));
    const totalWeight = presentRarities.reduce((sum, r) => sum + RARITIES[r].weight, 0);
    let roll = Math.random() * totalWeight;
    let chosenRarity = presentRarities[0];
    for (const r of presentRarities) {
      roll -= RARITIES[r].weight;
      if (roll <= 0) {
        chosenRarity = r;
        break;
      }
    }
    const candidates = pool.filter((i) => i.rarity === chosenRarity);
    return candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
  }

  /**
   * Spend 1 Crate Key (if useKey=true and available) or Vault Chips to open a crate.
   * Returns `{ ok, item, isDuplicate, salvageValue, usedKey, tape }` where `tape` is
   * a 48-slot array of items with the winning item placed at index 38 for CS-style reveal!
   */
  openCrate(crateId, { useKey = false } = {}) {
    this.init();
    const crate = OBSIDIAN_CRATES.find((c) => c.id === crateId);
    if (!crate) return { ok: false, error: 'Crate not found.' };

    let usedKey = false;
    if (useKey && this._state.keys > 0) {
      this._state.keys -= 1;
      usedKey = true;
    } else {
      const spend = casinoService.spendChips(crate.cost, crate.name);
      if (!spend.ok) return spend;
    }

    const winner = this.rollCrateDrop(crateId);
    const alreadyOwned = this.getCount(winner.id) > 0;
    this._state.inventory[winner.id] = this.getCount(winner.id) + 1;
    this._state.totalUnboxed = (this._state.totalUnboxed || 0) + 1;

    // Build 48-card tape for CS-style horizontal roller (winning item at slot 38)
    const winIndex = 38;
    const tape = [];
    for (let i = 0; i < 48; i++) {
      tape.push(i === winIndex ? winner : this.rollCrateDrop(crateId));
    }

    this._persist();
    return {
      ok: true,
      crate,
      item: winner,
      isDuplicate: alreadyOwned,
      salvageValue: RARITIES[winner.rarity]?.salvage || 120,
      usedKey,
      winIndex,
      tape
    };
  }

  salvageItem(itemId) {
    this.init();
    const count = this.getCount(itemId);
    const item = this.getItemById(itemId);
    if (!item || count <= 0) return { ok: false, error: 'Item not in inventory.' };

    const value = RARITIES[item.rarity]?.salvage || 120;
    if (count === 1) delete this._state.inventory[itemId];
    else this._state.inventory[itemId] = count - 1;

    casinoService.grantBonusChips(value, `Salvaged ${item.name}`);
    this._persist();
    return { ok: true, value, item };
  }

  /**
   * 5-to-1 Trade-Up Contract: consumes 5 items of the exact same rarity (common..epic)
   * and mints 1 guaranteed item of the next higher rarity!
   */
  executeTradeUp(itemIds = []) {
    this.init();
    if (!Array.isArray(itemIds) || itemIds.length !== 5) {
      return { ok: false, error: 'Select exactly 5 items of the same rarity.' };
    }
    const items = itemIds.map((id) => this.getItemById(id));
    if (items.some((i) => !i)) return { ok: false, error: 'Invalid item in contract.' };

    const rarity = items[0].rarity;
    if (!items.every((i) => i.rarity === rarity)) {
      return { ok: false, error: 'All 5 Trade-Up items must share the same rarity.' };
    }
    const rIdx = RARITY_ORDER.indexOf(rarity);
    if (rIdx < 0 || rIdx >= RARITY_ORDER.length - 1) {
      return { ok: false, error: 'Mythic items cannot be traded up further.' };
    }

    // Verify player owns enough copies of each selected itemId
    const needed = {};
    for (const id of itemIds) needed[id] = (needed[id] || 0) + 1;
    for (const [id, qty] of Object.entries(needed)) {
      if (this.getCount(id) < qty) {
        return { ok: false, error: 'Not enough copies in inventory for this contract.' };
      }
    }

    const nextRarity = RARITY_ORDER[rIdx + 1];
    const targetPool = COSMETIC_ITEMS.filter((i) => i.rarity === nextRarity);
    if (!targetPool.length) return { ok: false, error: 'No target items available.' };

    // Deduct the 5 input items
    for (const [id, qty] of Object.entries(needed)) {
      const rem = this.getCount(id) - qty;
      if (rem <= 0) delete this._state.inventory[id];
      else this._state.inventory[id] = rem;
    }

    // Slightly favor unowned drops when rolling the trade-up reward
    const unowned = targetPool.filter((i) => !this.ownsItem(i.id));
    const drawPool = unowned.length && Math.random() < 0.72 ? unowned : targetPool;
    const reward = drawPool[Math.floor(Math.random() * drawPool.length)];
    const isDuplicate = this.ownsItem(reward.id);

    this._state.inventory[reward.id] = this.getCount(reward.id) + 1;
    this._state.totalTradeUps = (this._state.totalTradeUps || 0) + 1;
    this._persist();

    return { ok: true, reward, isDuplicate, nextRarity };
  }

  equipCosmeticItem(itemId) {
    this.init();
    const item = this.getItemById(itemId);
    if (!item || !this.ownsItem(itemId)) return { ok: false, error: 'Item not owned.' };

    if (item.kind === 'window-border') {
      const border = WINDOW_BORDERS.find((b) => b.itemId === item.id);
      if (border) this._state.equipped.windowBorder = border.id;
    } else if (item.kind === 'cursor-trail') {
      const trail = CURSOR_TRAILS.find((t) => t.itemId === item.id);
      if (trail) this._state.equipped.cursorTrail = trail.id;
    } else if (item.kind === 'profile-frame') {
      this._state.equipped.profileFrame = item.id;
    } else if (item.kind === 'title') {
      this._state.equipped.title = item.id;
    }

    this._persist();
    return { ok: true, item };
  }

  setEquipped(slot, val) {
    this.init();
    this._state.equipped[slot] = val;
    this._persist();
  }

  setBootConfig({ bootTheme, bootGreeting }) {
    if (bootTheme !== undefined) settingsManager.set('bootTheme', bootTheme);
    if (bootGreeting !== undefined) settingsManager.set('bootGreeting', bootGreeting);
  }

  applyDesktopCosmetics() {
    if (typeof document === 'undefined') return;
    const doc = document.documentElement;
    const borderId = this._state.equipped?.windowBorder || 'default';
    doc.setAttribute('data-window-border', borderId);
    const borderMap = {
      default: '',
      'cyber-cyan': 'rgba(34, 211, 238, 0.72)',
      'emerald-pulse': 'rgba(16, 185, 129, 0.78)',
      'neon-violet': 'rgba(168, 85, 247, 0.78)',
      'aurora-ice': 'rgba(56, 189, 248, 0.80)',
      'crimson-pulse': 'rgba(244, 63, 94, 0.78)',
      'sovereign-gold': 'rgba(245, 158, 11, 0.85)'
    };
    if (borderMap[borderId]) {
      doc.style.setProperty('--vault-border-focused', borderMap[borderId]);
    } else {
      doc.style.removeProperty('--vault-border-focused');
    }
    Store.emit('cosmetics:cursorTrail', { trailId: this._state.equipped?.cursorTrail || 'none' });
  }
}

const vaultLockerService = new VaultLockerService();
export default vaultLockerService;
