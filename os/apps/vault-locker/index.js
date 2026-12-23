/**
 * @fileoverview Vault Locker — Dedicated Cosmetics, Desktop Companion Studio,
 * Custom Boot Screen Themes, Window Borders, Cursor Trails & 5-to-1 Trade-Up Lab.
 * Keeps Settings clean and focused while giving personalization a rich live stage.
 * @module os/apps/vault-locker/index
 */

import Store from '../../core/Store.js';
import settingsManager from '../../core/SettingsManager.js';
import soundEngine from '../../core/SoundEngine.js';
import appRegistry from '../../core/AppRegistry.js';
import notificationManager from '../../core/NotificationManager.js';
import casinoService, { formatChips } from '../../services/CasinoService.js';
import vaultLockerService, {
  BOOT_THEMES,
  WINDOW_BORDERS,
  CURSOR_TRAILS,
  COSMETIC_ITEMS,
  RARITIES,
  RARITY_ORDER
} from '../../core/cosmeticsCatalog.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const TABS = [
  { id: 'boot',      label: 'Boot Screen', glyph: '▤' },
  { id: 'chrome',    label: 'Borders & Trails', glyph: '✦' },
  { id: 'inventory', label: 'Inventory', glyph: '❖' },
  { id: 'tradeup',   label: 'Trade-Up Lab', glyph: '⇄' }
];

export const AppManifest = {
  id: 'vault-locker',
  name: 'Vault Locker',
  icon: 'vault-locker',
  category: 'Personalization',
  version: '1.0.0',
  singleton: true,
  defaultSize: { width: 920, height: 640 },
  minSize: { width: 560, height: 420 },

  mount(containerEl, context = {}) {
    vaultLockerService.init();
    casinoService.init();

    const requestedTab = context?.launchOptions?.tab;
    let activeTab = TABS.some((t) => t.id === requestedTab) ? requestedTab : 'boot';
    let tradeRarity = 'common';
    let tradeSelection = [];
    let lastTradeReward = null;

    containerEl.replaceChildren();
    const shell = document.createElement('div');
    shell.className = 'w-full h-full flex bg-[var(--vault-bg-primary,#090a10)] text-[var(--vault-text-primary,#f4f4f7)] font-sans overflow-hidden';

    const sidebar = document.createElement('aside');
    sidebar.className = 'w-[216px] shrink-0 border-r border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] bg-[var(--vault-surface-sunken,rgba(12,13,20,0.7))] p-3 flex flex-col gap-1';

    const main = document.createElement('main');
    main.className = 'flex-1 min-w-0 overflow-y-auto p-5 [scrollbar-width:thin]';

    shell.append(sidebar, main);
    containerEl.appendChild(shell);

    const render = () => {
      const locker = vaultLockerService.getState();
      const cas = casinoService.getSnapshot();
      const bootTheme = settingsManager.get('bootTheme') || 'obsidian-violet';
      const bootGreeting = settingsManager.get('bootGreeting') || '';
      const studyMode = Boolean(settingsManager.get('studyMode'));

      // Sidebar
      sidebar.innerHTML = `
        <div class="px-2 py-2 mb-2 border-b border-solid border-white/[0.08]">
          <div class="text-[14px] font-bold tracking-[-0.015em] text-white">Vault Locker</div>
          <div class="mt-1 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
            <span>${formatChips(cas.balance)}</span>
            <span class="text-amber-300">${locker.keys} Keys</span>
          </div>
        </div>
        <div class="flex flex-col gap-1 flex-1">
          ${TABS.map((t) => `
            <button type="button" data-vl-tab="${t.id}" class="flex items-center gap-2.5 px-3 py-2 rounded-[9px] border border-solid text-left text-[12.5px] font-medium cursor-pointer font-[inherit] transition ${
              activeTab === t.id
                ? 'bg-[var(--vault-accent-soft,rgba(139,92,246,0.18))] border-[var(--vault-accent-border,rgba(139,92,246,0.45))] text-white'
                : 'bg-transparent border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
            }">
              <span class="text-[14px]">${t.glyph}</span>
              <span>${t.label}</span>
            </button>
          `).join('')}
        </div>
        ${!studyMode ? `
          <button type="button" id="vl-goto-crates" class="mt-2 px-3 py-2 rounded-[9px] border border-solid border-amber-400/45 bg-amber-500/15 text-amber-100 text-[12px] font-semibold cursor-pointer hover:bg-amber-500/25">
            Open Obsidian Crates →
          </button>
        ` : ''}
      `;

      // Main pane
      if (activeTab === 'boot') {
        const activeThemeObj = BOOT_THEMES.find((b) => b.id === bootTheme) || BOOT_THEMES[0];
        main.innerHTML = `
          <div class="flex flex-col gap-5 max-w-[680px]">
            <div>
              <h2 class="m-0 text-[19px] font-bold tracking-[-0.02em]">Custom Boot Screen Themes</h2>
              <p class="mt-0.5 mb-0 text-[12.5px] text-slate-400">Personalize the startup BIOS &amp; loading experience without cluttering Settings.</p>
            </div>

            <!-- Live Mini Boot Preview -->
            <div class="p-4 rounded-[12px] border border-solid font-mono text-[12px] leading-[1.6]" style="background:${activeThemeObj.bg};border-color:${activeThemeObj.accent}66;color:${activeThemeObj.text};">
              ${bootTheme === 'minimal-stealth' ? `
                <div class="py-5 text-center font-sans">
                  <div class="text-[14px] font-semibold text-slate-200">${esc(bootGreeting || 'Loading workspace...')}</div>
                  <div class="mt-3 mx-auto max-w-[260px] h-[4px] rounded-full bg-white/10 overflow-hidden">
                    <div class="h-full w-2/3 rounded-full bg-slate-400"></div>
                  </div>
                </div>
              ` : `
                <div class="font-bold" style="color:${activeThemeObj.accent};">Vault Modular BIOS v4.51PG — ${esc(activeThemeObj.name)}</div>
                <div>${esc(bootGreeting || 'Copyright (C) 1984-1999, Vault Microsystems Inc.')}</div>
                <div class="mt-2 opacity-80">Memory Test : 262144K [ OK ]</div>
                <div class="opacity-80">INIT: Starting system checks... [########----]</div>
              `}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              ${BOOT_THEMES.map((bt) => {
                const active = bootTheme === bt.id;
                return `
                  <button type="button" data-vl-boot-theme="${bt.id}" class="text-left p-3.5 rounded-[11px] border border-solid cursor-pointer font-[inherit] transition ${active ? 'bg-white/[0.06]' : 'bg-white/[0.02] border-white/[0.09] hover:bg-white/[0.04]'}" style="${active ? `border-color:${bt.accent};` : ''}">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-[13px] font-bold text-slate-100">${esc(bt.name)}</span>
                      <span class="w-3 h-3 rounded-full" style="background:${bt.accent};"></span>
                    </div>
                    <div class="mt-1 text-[11.5px] text-slate-400 leading-[1.4]">${esc(bt.desc)}</div>
                  </button>
                `;
              }).join('')}
            </div>

            <div class="p-4 rounded-[11px] border border-solid border-white/[0.09] bg-white/[0.02] flex flex-col gap-2.5">
              <label for="vl-boot-greeting" class="text-[12.5px] font-semibold text-slate-200">Custom BIOS Greeting Tagline</label>
              <div class="flex gap-2">
                <input id="vl-boot-greeting" type="text" maxlength="96" value="${esc(bootGreeting)}" placeholder="e.g. Property of Ashur · Powered by Obsidian Kernel" class="flex-1 px-3 py-2 rounded-[8px] border border-solid border-white/[0.14] bg-[#07080e] text-slate-100 text-[12.5px] font-mono outline-none focus:border-violet-400">
                <button type="button" id="vl-save-boot-greeting" class="px-4 py-2 rounded-[8px] border border-solid border-violet-400/60 bg-violet-500/20 text-white text-[12px] font-semibold cursor-pointer hover:bg-violet-500/35">Save</button>
              </div>
              <div class="flex items-center justify-between gap-2 pt-1 text-[11.5px] text-slate-400">
                <span>Tip: Boot with <code class="font-mono text-slate-200">?boot=1</code> anytime to preview your boot sequence.</span>
                <button type="button" id="vl-test-boot-now" class="px-3 py-1 rounded-[7px] border border-solid border-white/[0.14] bg-white/[0.04] text-slate-200 text-[11.5px] cursor-pointer hover:bg-white/[0.09]">Preview Boot (?boot=1)</button>
              </div>
            </div>
          </div>
        `;
      } else if (activeTab === 'chrome') {
        const eq = locker.equipped;
        main.innerHTML = `
          <div class="flex flex-col gap-5 max-w-[680px]">
            <div>
              <h2 class="m-0 text-[19px] font-bold tracking-[-0.02em]">Window Borders &amp; Cursor Trails</h2>
              <p class="mt-0.5 mb-0 text-[12.5px] text-slate-400">Equip focused window trims from the Prestige Crate and cursor trails from the Retro BIOS Crate.</p>
            </div>

            <div>
              <div class="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400 mb-2">Focused Window Border Trim</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${WINDOW_BORDERS.map((wb) => {
                  const unlocked = wb.free || (wb.itemId && vaultLockerService.ownsItem(wb.itemId));
                  const active = eq.windowBorder === wb.id;
                  return `
                    <button type="button" data-vl-border="${wb.id}" ${!unlocked ? 'disabled' : ''} class="p-3 rounded-[10px] border border-solid flex items-center justify-between gap-2 text-left cursor-pointer font-[inherit] disabled:opacity-45 ${active ? 'bg-violet-500/15 border-violet-400/65 text-white' : 'bg-white/[0.025] border-white/[0.09] text-slate-200 hover:bg-white/[0.06]'}">
                      <span class="flex items-center gap-2.5">
                        <span class="w-4 h-4 rounded-[4px] border-2 border-solid" style="border-color:${wb.preview};"></span>
                        <span class="text-[12.5px] font-semibold">${esc(wb.name)}</span>
                      </span>
                      <span class="text-[11px] font-mono text-slate-400">${active ? 'Equipped' : (unlocked ? 'Select' : 'Prestige Crate')}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <div>
              <div class="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400 mb-2">Interactive Cursor Trails</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${CURSOR_TRAILS.map((tr) => {
                  const unlocked = tr.free || (tr.itemId && vaultLockerService.ownsItem(tr.itemId));
                  const active = eq.cursorTrail === tr.id;
                  return `
                    <button type="button" data-vl-trail="${tr.id}" ${!unlocked ? 'disabled' : ''} class="p-3 rounded-[10px] border border-solid flex items-center justify-between gap-2 text-left cursor-pointer font-[inherit] disabled:opacity-45 ${active ? 'bg-violet-500/15 border-violet-400/65 text-white' : 'bg-white/[0.025] border-white/[0.09] text-slate-200 hover:bg-white/[0.06]'}">
                      <span class="flex items-center gap-2.5">
                        <span class="w-3.5 h-3.5 rounded-full" style="background:${tr.color === 'transparent' ? 'rgba(255,255,255,0.2)' : tr.color};"></span>
                        <span class="text-[12.5px] font-semibold">${esc(tr.name)}</span>
                      </span>
                      <span class="text-[11px] font-mono text-slate-400">${active ? 'Active' : (unlocked ? 'Select' : 'BIOS Crate')}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          </div>
        `;
      } else if (activeTab === 'inventory') {
        const ownedList = COSMETIC_ITEMS.filter((i) => (locker.inventory[i.id] || 0) > 0);
        main.innerHTML = `
          <div class="flex flex-col gap-4 max-w-[740px]">
            <div class="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 class="m-0 text-[19px] font-bold tracking-[-0.02em]">Locker Inventory (${ownedList.length} Unique)</h2>
                <p class="mt-0.5 mb-0 text-[12.5px] text-slate-400">Equip drops directly, salvage duplicates for Vault Chips, or save 5 of the same rarity for Trade-Ups.</p>
              </div>
              <span class="text-[11.5px] font-mono text-slate-400">Unboxed: ${locker.totalUnboxed || 0} · Trade-Ups: ${locker.totalTradeUps || 0}</span>
            </div>

            ${ownedList.length ? `
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${ownedList.map((item) => {
                  const r = RARITIES[item.rarity];
                  const qty = locker.inventory[item.id] || 0;
                  return `
                    <div class="p-3 rounded-[11px] border border-solid flex items-center justify-between gap-3" style="background:${r.bg};border-color:${r.border};">
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-2">
                          <span style="color:${item.color}">${item.previewGlyph}</span>
                          <span class="text-[10px] font-mono uppercase font-bold" style="color:${r.color}">${r.label}</span>
                          <span class="text-[10.5px] font-mono text-slate-200">×${qty}</span>
                        </div>
                        <div class="text-[13px] font-bold text-white truncate mt-0.5">${esc(item.name)}</div>
                        <div class="text-[11px] text-slate-300 truncate">${esc(item.subtitle)}</div>
                      </div>
                      <div class="flex flex-col gap-1 shrink-0">
                        <button type="button" data-vl-equip-item="${item.id}" class="px-2.5 py-1 rounded-[6px] border border-solid border-white/25 bg-white/15 text-white text-[11px] font-semibold cursor-pointer hover:bg-white/25">Equip</button>
                        <button type="button" data-vl-salvage-item="${item.id}" class="px-2.5 py-1 rounded-[6px] border border-solid border-amber-400/45 bg-amber-500/18 text-amber-100 text-[10.5px] font-mono cursor-pointer hover:bg-amber-500/30">+${r.salvage} VC</button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : `
              <div class="py-12 text-center rounded-[12px] border border-dashed border-white/[0.14] text-slate-400">
                <div class="text-[14px] font-semibold text-slate-200">Your Vault Locker inventory is empty</div>
                <div class="text-[12px] mt-1">You have <strong class="text-amber-300">${locker.keys} free Crate Key</strong> waiting — unbox an Obsidian Crate to start your collection!</div>
              </div>
            `}
          </div>
        `;
      } else {
        // Trade-Up Lab tab
        const nextR = RARITIES[RARITY_ORDER[RARITY_ORDER.indexOf(tradeRarity) + 1] || 'mythic'];
        const stagedCounts = {};
        for (const id of tradeSelection) stagedCounts[id] = (stagedCounts[id] || 0) + 1;
        const pool = COSMETIC_ITEMS.filter((i) => i.rarity === tradeRarity && (locker.inventory[i.id] || 0) > 0);

        main.innerHTML = `
          <div class="flex flex-col gap-4 max-w-[700px]">
            <div>
              <h2 class="m-0 text-[19px] font-bold tracking-[-0.02em]">5-to-1 Trade-Up Lab</h2>
              <p class="mt-0.5 mb-0 text-[12.5px] text-slate-400">Combine any 5 cosmetics of identical rarity into 1 guaranteed higher-rarity drop.</p>
            </div>

            <div class="flex flex-wrap gap-1.5">
              ${RARITY_ORDER.slice(0, 4).map((rId) => {
                const r = RARITIES[rId];
                const act = tradeRarity === rId;
                return `<button type="button" data-vtu-r="${rId}" class="px-2.5 py-1 rounded-[7px] border border-solid text-[11.5px] font-semibold cursor-pointer" style="${act ? `background:${r.bg};border-color:${r.border};color:${r.color};` : 'background:rgba(255,255,255,0.03);border-color:rgba(255,255,255,0.1);color:#94a3b8;'}">${r.label} → ${RARITIES[RARITY_ORDER[RARITY_ORDER.indexOf(rId) + 1]].label}</button>`;
              }).join('')}
            </div>

            <div class="grid grid-cols-5 gap-2">
              ${Array.from({ length: 5 }).map((_, idx) => {
                const id = tradeSelection[idx];
                const item = id ? vaultLockerService.getItemById(id) : null;
                const r = item ? RARITIES[item.rarity] : null;
                return `<button type="button" data-vtu-slot="${idx}" class="h-[78px] rounded-[9px] border border-dashed p-2 flex flex-col items-center justify-center text-center cursor-pointer font-[inherit]" style="${item ? `background:${r.bg};border-style:solid;border-color:${r.border};` : 'background:rgba(255,255,255,0.02);border-color:rgba(255,255,255,0.15);'}">${item ? `<span style="color:${item.color}">${item.previewGlyph}</span><span class="text-[10px] font-semibold text-white line-clamp-2 mt-1">${esc(item.name)}</span>` : `<span class="text-[10.5px] font-mono text-slate-500">Slot ${idx + 1}</span>`}</button>`;
              }).join('')}
            </div>

            <div class="flex items-center justify-between gap-2">
              <button type="button" id="vtu-clear" class="px-3 py-1.5 rounded-[8px] border border-solid border-white/[0.12] bg-white/[0.03] text-slate-300 text-[12px] cursor-pointer">Clear</button>
              <button type="button" id="vtu-forge" ${tradeSelection.length !== 5 ? 'disabled' : ''} class="px-4 py-2 rounded-[9px] border border-solid border-violet-400/60 bg-violet-500/25 text-white text-[12.5px] font-bold cursor-pointer disabled:opacity-40">Forge 1 ${nextR.label} (${tradeSelection.length}/5)</button>
            </div>

            ${lastTradeReward ? `
              <div class="p-3 rounded-[10px] border border-solid flex items-center justify-between gap-3" style="background:${RARITIES[lastTradeReward.rarity].bg};border-color:${RARITIES[lastTradeReward.rarity].border};">
                <div>
                  <div class="text-[10.5px] font-mono uppercase font-bold" style="color:${RARITIES[lastTradeReward.rarity].color}">Forged · ${RARITIES[lastTradeReward.rarity].label}</div>
                  <div class="text-[14px] font-bold text-white">${esc(lastTradeReward.name)}</div>
                </div>
                <button type="button" id="vtu-equip-res" class="px-3 py-1.5 rounded-[8px] border border-solid border-white/25 bg-white/15 text-white text-[12px] font-semibold cursor-pointer">Equip</button>
              </div>
            ` : ''}

            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
              ${pool.length ? pool.map((item) => {
                const total = locker.inventory[item.id] || 0;
                const avail = Math.max(0, total - (stagedCounts[item.id] || 0));
                return `<button type="button" data-vtu-add="${item.id}" ${avail <= 0 || tradeSelection.length >= 5 ? 'disabled' : ''} class="text-left p-2.5 rounded-[9px] border border-solid border-white/[0.1] bg-white/[0.03] cursor-pointer font-[inherit] disabled:opacity-40 hover:bg-white/[0.07]"><div class="flex justify-between text-[11px] font-mono"><span style="color:${item.color}">${item.previewGlyph}</span><span class="text-slate-400">${avail}/${total}</span></div><div class="mt-1 text-[12px] font-semibold text-slate-100">${esc(item.name)}</div></button>`;
              }).join('') : `<div class="col-span-full py-6 text-center text-[12px] text-slate-500">No ${RARITIES[tradeRarity].label} items available for Trade-Up yet.</div>`}
            </div>
          </div>
        `;
      }

      bindHandlers();
    };

    const bindHandlers = () => {
      sidebar.querySelectorAll('[data-vl-tab]').forEach((b) => {
        b.addEventListener('click', () => {
          activeTab = b.dataset.vlTab;
          soundEngine.playClick();
          render();
        });
      });

      sidebar.querySelector('#vl-goto-crates')?.addEventListener('click', () => {
        soundEngine.playClick();
        appRegistry.launch('obsidian-casino', { view: 'crates' });
        window.dispatchEvent(new CustomEvent('vault:casino-navigate', { detail: { view: 'crates' } }));
      });

      main.querySelectorAll('[data-vl-boot-theme]').forEach((b) => {
        b.addEventListener('click', () => {
          vaultLockerService.setBootConfig({ bootTheme: b.dataset.vlBootTheme });
          soundEngine.playClick();
          render();
        });
      });

      main.querySelector('#vl-save-boot-greeting')?.addEventListener('click', () => {
        const val = (main.querySelector('#vl-boot-greeting')?.value || '').trim();
        vaultLockerService.setBootConfig({ bootGreeting: val });
        soundEngine.playClick();
        notificationManager.notify({ title: 'Boot Tagline Saved', message: val || 'Reset to default BIOS header.', type: 'success' });
        render();
      });

      main.querySelector('#vl-test-boot-now')?.addEventListener('click', () => {
        try {
          const url = new URL(window.location.href);
          url.searchParams.set('boot', '1');
          window.location.href = url.toString();
        } catch {
          window.location.search = '?boot=1';
        }
      });

      main.querySelectorAll('[data-vl-border]').forEach((b) => {
        b.addEventListener('click', () => {
          vaultLockerService.setEquipped('windowBorder', b.dataset.vlBorder);
          soundEngine.playClick();
          render();
        });
      });

      main.querySelectorAll('[data-vl-trail]').forEach((b) => {
        b.addEventListener('click', () => {
          vaultLockerService.setEquipped('cursorTrail', b.dataset.vlTrail);
          soundEngine.playClick();
          render();
        });
      });

      main.querySelectorAll('[data-vl-equip-item]').forEach((b) => {
        b.addEventListener('click', () => {
          const res = vaultLockerService.equipCosmeticItem(b.dataset.vlEquipItem);
          if (res.ok) {
            soundEngine.playClick();
            notificationManager.notify({ title: 'Equipped', message: `${res.item.name} is now active.`, type: 'success' });
            render();
          }
        });
      });

      main.querySelectorAll('[data-vl-salvage-item]').forEach((b) => {
        b.addEventListener('click', () => {
          const res = vaultLockerService.salvageItem(b.dataset.vlSalvageItem);
          if (res.ok) {
            soundEngine.playClick();
            notificationManager.notify({ title: 'Salvaged', message: `+${formatChips(res.value)} credited from ${res.item.name}.`, type: 'success' });
            render();
          }
        });
      });

      main.querySelectorAll('[data-vtu-r]').forEach((b) => {
        b.addEventListener('click', () => {
          tradeRarity = b.dataset.vtuR;
          tradeSelection = [];
          lastTradeReward = null;
          render();
        });
      });
      main.querySelectorAll('[data-vtu-add]').forEach((b) => {
        b.addEventListener('click', () => {
          if (tradeSelection.length < 5) {
            tradeSelection.push(b.dataset.vtuAdd);
            soundEngine.playClick();
            render();
          }
        });
      });
      main.querySelectorAll('[data-vtu-slot]').forEach((b) => {
        b.addEventListener('click', () => {
          tradeSelection.splice(Number(b.dataset.vtuSlot), 1);
          render();
        });
      });
      main.querySelector('#vtu-clear')?.addEventListener('click', () => { tradeSelection = []; render(); });
      main.querySelector('#vtu-forge')?.addEventListener('click', () => {
        const res = vaultLockerService.executeTradeUp(tradeSelection);
        if (!res.ok) {
          notificationManager.notify({ title: 'Trade-Up Error', message: res.error, type: 'warning' });
          return;
        }
        tradeSelection = [];
        lastTradeReward = res.reward;
        try { soundEngine.playCasinoWin?.('big'); } catch {}
        render();
      });
      main.querySelector('#vtu-equip-res')?.addEventListener('click', () => {
        if (!lastTradeReward) return;
        vaultLockerService.equipCosmeticItem(lastTradeReward.id);
        notificationManager.notify({ title: 'Equipped', message: `${lastTradeReward.name} is now live!`, type: 'success' });
      });
    };

    const unsubLocker = Store.on('locker:changed', render);
    const unsubCas = casinoService.subscribe(() => render());
    render();

    return () => {
      unsubLocker?.();
      unsubCas?.();
    };
  }
};

export default AppManifest;
