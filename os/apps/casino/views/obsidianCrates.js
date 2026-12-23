/**
 * @fileoverview Obsidian Crates — CS-style horizontal decelerating case unboxing,
 * 3 themed cosmetic crates (Sentinel, Retro BIOS, Prestige), Web Audio tick tension,
 * duplicate Vault Chip salvage, and 5-to-1 Trade-Up Contracts inside Obsidian Casino.
 * 100% virtual play-money Vault Chips & free Activity Hub Challenge Keys.
 * @module os/apps/casino/views/obsidianCrates
 */

import casinoService, { formatChips } from '../../../services/CasinoService.js';
import vaultLockerService, {
  OBSIDIAN_CRATES,
  RARITIES,
  RARITY_ORDER,
  COSMETIC_ITEMS
} from '../../../core/cosmeticsCatalog.js';
import soundEngine from '../../../core/SoundEngine.js';
import appRegistry from '../../../core/AppRegistry.js';
import notificationManager from '../../../core/NotificationManager.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function playTickTone(pitch = 680) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!playTickTone._ctx) playTickTone._ctx = new AudioCtx();
    const ctx = playTickTone._ctx;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, ctx.currentTime);
    gain.gain.setValueAtTime(0.055, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.032);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.035);
  } catch {}
}

export function mountObsidianCrates(hostEl) {
  vaultLockerService.init();
  casinoService.init();

  let selectedCrateId = OBSIDIAN_CRATES[0]?.id || 'retro-bios';
  let activeSubTab = 'unbox'; // 'unbox' | 'tradeup'
  let spinning = false;
  let lastResult = null;
  let tradeSelection = []; // array of itemIds (length 0..5)
  let tradeFilterRarity = 'common';
  let lastTradeReward = null;
  let rafId = 0;

  const root = document.createElement('div');
  root.className = 'p-4 sm:p-5 flex flex-col gap-4 text-[var(--vault-text-primary,#f4f4f7)] font-sans max-w-[1040px] mx-auto';
  hostEl.replaceChildren(root);

  const render = () => {
    const locker = vaultLockerService.getState();
    const cas = casinoService.getSnapshot();
    const activeCrate = OBSIDIAN_CRATES.find((c) => c.id === selectedCrateId) || OBSIDIAN_CRATES[0];
    const cratePool = vaultLockerService.getCrateItems(activeCrate.id);

    root.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-solid border-white/[0.08]">
        <div>
          <h3 class="m-0 text-[20px] font-bold tracking-[-0.02em] text-amber-100">Obsidian Crates</h3>
          <p class="mt-0.5 mb-0 text-[12.5px] text-slate-400">Unbox exclusive window trims, cursor trails, profile frames &amp; titles. Duplicates salvage for chips or forge 5-to-1 Trade-Ups.</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <div class="px-3 py-1.5 rounded-[8px] border border-solid border-amber-400/35 bg-amber-500/10 text-[12px] font-mono tabular-nums text-amber-200">
            Keys: <strong class="text-amber-100">${locker.keys}</strong>
          </div>
          <button type="button" id="oc-open-locker" class="px-3 py-1.5 rounded-[8px] border border-solid border-violet-400/40 bg-violet-500/15 text-violet-100 text-[12px] font-semibold cursor-pointer hover:bg-violet-500/25">
            Open Vault Locker →
          </button>
          <div class="inline-flex rounded-[8px] border border-solid border-white/[0.1] bg-black/30 p-0.5">
            <button type="button" data-subtab="unbox" class="px-3 py-1 rounded-[6px] text-[12px] font-semibold border-0 cursor-pointer ${activeSubTab === 'unbox' ? 'bg-amber-500/25 text-amber-100' : 'bg-transparent text-slate-400 hover:text-slate-200'}">Case Unboxing</button>
            <button type="button" data-subtab="tradeup" class="px-3 py-1 rounded-[6px] text-[12px] font-semibold border-0 cursor-pointer ${activeSubTab === 'tradeup' ? 'bg-violet-500/25 text-violet-100' : 'bg-transparent text-slate-400 hover:text-slate-200'}">5-to-1 Trade-Up</button>
          </div>
        </div>
      </div>

      ${activeSubTab === 'unbox' ? `
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          ${OBSIDIAN_CRATES.map((c) => {
            const sel = c.id === activeCrate.id;
            return `
              <button type="button" data-crate-id="${c.id}" class="text-left p-3.5 rounded-[12px] border border-solid cursor-pointer transition font-[inherit] ${
                sel
                  ? 'bg-white/[0.06] border-amber-400/60'
                  : 'bg-white/[0.02] border-white/[0.08] hover:bg-white/[0.04]'
              }">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[18px]" style="color:${c.accent}">${c.glyph}</span>
                  <span class="text-[11.5px] font-mono tabular-nums text-amber-300">${formatChips(c.cost)}</span>
                </div>
                <div class="mt-2 text-[14px] font-bold text-slate-100">${esc(c.name)}</div>
                <div class="mt-0.5 text-[11.5px] text-slate-400 leading-[1.4]">${esc(c.subtitle)}</div>
              </button>
            `;
          }).join('')}
        </div>

        <!-- CS-Style Decelerating Horizontal Case Roller -->
        <div class="rounded-[14px] border border-solid border-white/[0.1] bg-[#0b0b12] p-4 flex flex-col gap-3">
          <div class="flex items-center justify-between gap-2 text-[11.5px] text-slate-400">
            <span class="font-semibold text-slate-200">${esc(activeCrate.name)} Roller</span>
            <span class="font-mono">Odds: 50% Common · 27% Uncommon · 14% Rare · 7% Epic · 2% Mythic</span>
          </div>

          <div id="oc-roller-viewport" class="relative h-[128px] rounded-[10px] border border-solid border-white/[0.12] bg-[#07070c] overflow-hidden">
            <div class="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2px] bg-amber-400 z-20 shadow-[0_0_12px_rgba(251,191,36,0.9)]"></div>
            <div class="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[7px] border-r-[7px] border-t-[9px] border-l-transparent border-r-transparent border-t-amber-400 z-20"></div>
            <div id="oc-roller-track" class="absolute top-0 bottom-0 left-0 flex items-center gap-[8px] px-4 will-change-transform">
              ${cratePool.concat(cratePool).slice(0, 14).map((item) => {
                const r = RARITIES[item.rarity];
                return `
                  <div class="w-[124px] h-[100px] shrink-0 rounded-[9px] border border-solid p-2.5 flex flex-col justify-between" style="background:${r.bg};border-color:${r.border};">
                    <div class="flex items-center justify-between">
                      <span class="text-[18px]" style="color:${item.color}">${item.previewGlyph}</span>
                      <span class="text-[9.5px] font-mono uppercase font-bold" style="color:${r.color}">${r.label}</span>
                    </div>
                    <div class="text-[11.5px] font-semibold text-slate-100 leading-tight line-clamp-2">${esc(item.name)}</div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="text-[12px] text-slate-400">
              Earn free Crate Keys daily in <strong class="text-slate-200">Activity Hub</strong>, or open with Vault Chips (${formatChips(cas.balance)} available).
            </div>
            <div class="flex items-center gap-2">
              ${locker.keys > 0 ? `
                <button type="button" id="oc-unbox-key" ${spinning ? 'disabled' : ''} class="px-4 py-2 rounded-[9px] border border-solid border-emerald-400/50 bg-emerald-500/20 text-emerald-100 text-[12.5px] font-bold cursor-pointer hover:bg-emerald-500/30 disabled:opacity-50">
                  Use Free Key (${locker.keys})
                </button>
              ` : ''}
              <button type="button" id="oc-unbox-chips" ${spinning ? 'disabled' : ''} class="px-4 py-2 rounded-[9px] border border-solid border-amber-400/60 bg-amber-500/20 text-amber-100 text-[12.5px] font-bold cursor-pointer hover:bg-amber-500/30 disabled:opacity-50">
                ${spinning ? 'Unboxing...' : `Open Crate · ${formatChips(activeCrate.cost)}`}
              </button>
            </div>
          </div>

          ${lastResult ? (() => {
            const r = RARITIES[lastResult.item.rarity];
            const ownedQty = vaultLockerService.getCount(lastResult.item.id);
            return `
              <div class="mt-1 p-3.5 rounded-[11px] border border-solid flex flex-wrap items-center justify-between gap-3" style="background:${r.bg};border-color:${r.border};">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-11 h-11 rounded-[9px] bg-black/40 border border-solid flex items-center justify-center text-[22px] shrink-0" style="border-color:${r.border};color:${lastResult.item.color};">
                    ${lastResult.item.previewGlyph}
                  </div>
                  <div class="min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-[10.5px] font-mono uppercase font-bold" style="color:${r.color}">${r.label} Drop</span>
                      ${lastResult.isDuplicate ? `<span class="text-[10.5px] font-mono text-amber-200">Duplicate (×${ownedQty})</span>` : `<span class="text-[10.5px] font-mono text-emerald-300">NEW UNLOCK</span>`}
                    </div>
                    <div class="text-[15px] font-bold text-white truncate">${esc(lastResult.item.name)}</div>
                    <div class="text-[11.5px] text-slate-300">${esc(lastResult.item.subtitle)}</div>
                  </div>
                </div>
                <div class="flex items-center gap-2 shrink-0 flex-wrap">
                  <button type="button" id="oc-equip-drop" class="px-3 py-1.5 rounded-[8px] border border-solid border-white/25 bg-white/15 text-white text-[12px] font-semibold cursor-pointer hover:bg-white/25">Equip Now</button>
                  ${ownedQty > 0 ? `
                    <button type="button" id="oc-salvage-drop" class="px-3 py-1.5 rounded-[8px] border border-solid border-amber-400/50 bg-amber-500/20 text-amber-100 text-[12px] font-semibold cursor-pointer hover:bg-amber-500/30">Salvage +${formatChips(lastResult.salvageValue)}</button>
                  ` : ''}
                </div>
              </div>
            `;
          })() : ''}
        </div>

        <!-- Crate Contents Pool -->
        <div>
          <div class="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400 mb-2">Possible Drops in ${esc(activeCrate.name)}</div>
          <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            ${cratePool.map((item) => {
              const r = RARITIES[item.rarity];
              const qty = locker.inventory[item.id] || 0;
              return `
                <div class="p-2.5 rounded-[9px] border border-solid flex flex-col gap-1" style="background:rgba(255,255,255,0.02);border-color:${qty > 0 ? r.border : 'rgba(255,255,255,0.08)'};">
                  <div class="flex items-center justify-between gap-1">
                    <span class="text-[10px] font-mono uppercase font-bold" style="color:${r.color}">${r.label}</span>
                    ${qty > 0 ? `<span class="text-[10px] font-mono text-emerald-300">Owned ×${qty}</span>` : ''}
                  </div>
                  <div class="text-[12.5px] font-semibold text-slate-100">${esc(item.name)}</div>
                  <div class="text-[11px] text-slate-400 leading-snug">${esc(item.subtitle)}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : renderTradeUpHtml(locker)}
    `;

    bindHandlers();
  };

  const renderTradeUpHtml = (locker) => {
    const eligibleRarities = RARITY_ORDER.slice(0, 4); // common..epic
    const nextRarityId = RARITY_ORDER[RARITY_ORDER.indexOf(tradeFilterRarity) + 1] || 'mythic';
    const nextR = RARITIES[nextRarityId];

    // Count how many times each itemId is currently staged in tradeSelection
    const stagedCounts = {};
    for (const id of tradeSelection) stagedCounts[id] = (stagedCounts[id] || 0) + 1;

    const matchingItems = COSMETIC_ITEMS.filter(
      (i) => i.rarity === tradeFilterRarity && (locker.inventory[i.id] || 0) > 0
    );

    return `
      <div class="rounded-[14px] border border-solid border-white/[0.1] bg-[#0b0b12] p-4 flex flex-col gap-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="text-[15px] font-bold text-slate-100">5-to-1 Trade-Up Contract</div>
            <div class="text-[12px] text-slate-400">Combine any 5 items of the same rarity to mint 1 guaranteed <strong style="color:${nextR.color}">${nextR.label}</strong> cosmetic.</div>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            ${eligibleRarities.map((rId) => {
              const r = RARITIES[rId];
              const act = tradeFilterRarity === rId;
              return `
                <button type="button" data-tu-rarity="${rId}" class="px-2.5 py-1 rounded-[7px] border border-solid text-[11.5px] font-semibold cursor-pointer ${
                  act ? 'text-white' : 'text-slate-400 bg-white/[0.02] border-white/[0.08]'
                }" style="${act ? `background:${r.bg};border-color:${r.border};color:${r.color};` : ''}">
                  ${r.label} → ${RARITIES[RARITY_ORDER[RARITY_ORDER.indexOf(rId) + 1]].label}
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <div class="grid grid-cols-5 gap-2">
          ${Array.from({ length: 5 }).map((_, idx) => {
            const id = tradeSelection[idx];
            const item = id ? vaultLockerService.getItemById(id) : null;
            const r = item ? RARITIES[item.rarity] : null;
            return `
              <button type="button" data-tu-slot="${idx}" class="h-[82px] rounded-[9px] border border-dashed p-2 flex flex-col items-center justify-center text-center cursor-pointer font-[inherit]" style="${
                item
                  ? `background:${r.bg};border-style:solid;border-color:${r.border};`
                  : 'background:rgba(255,255,255,0.02);border-color:rgba(255,255,255,0.16);'
              }">
                ${item ? `
                  <span class="text-[16px]" style="color:${item.color}">${item.previewGlyph}</span>
                  <span class="text-[10.5px] font-semibold text-slate-100 line-clamp-2 mt-1">${esc(item.name)}</span>
                ` : `<span class="text-[11px] font-mono text-slate-500">Slot ${idx + 1}</span>`}
              </button>
            `;
          }).join('')}
        </div>

        <div class="flex items-center justify-between gap-2 flex-wrap">
          <button type="button" id="oc-tu-clear" class="px-3 py-1.5 rounded-[8px] border border-solid border-white/[0.12] bg-white/[0.03] text-slate-300 text-[12px] cursor-pointer hover:bg-white/[0.08]">Clear Slots</button>
          <button type="button" id="oc-tu-execute" ${tradeSelection.length !== 5 ? 'disabled' : ''} class="px-4 py-2 rounded-[9px] border border-solid border-violet-400/60 bg-violet-500/25 text-white text-[12.5px] font-bold cursor-pointer hover:bg-violet-500/35 disabled:opacity-40">
            Forge 1 Guaranteed ${nextR.label} (${tradeSelection.length}/5)
          </button>
        </div>

        ${lastTradeReward ? (() => {
          const rr = RARITIES[lastTradeReward.rarity];
          return `
            <div class="p-3 rounded-[10px] border border-solid flex items-center justify-between gap-3" style="background:${rr.bg};border-color:${rr.border};">
              <div>
                <div class="text-[10.5px] font-mono uppercase font-bold" style="color:${rr.color}">Contract Forged · ${rr.label}</div>
                <div class="text-[14px] font-bold text-white">${esc(lastTradeReward.name)}</div>
                <div class="text-[11.5px] text-slate-300">${esc(lastTradeReward.subtitle)}</div>
              </div>
              <button type="button" id="oc-tu-equip" class="px-3 py-1.5 rounded-[8px] border border-solid border-white/25 bg-white/15 text-white text-[12px] font-semibold cursor-pointer">Equip Now</button>
            </div>
          `;
        })() : ''}

        <div>
          <div class="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400 mb-2">Your ${RARITIES[tradeFilterRarity].label} Items (click to add)</div>
          ${matchingItems.length ? `
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              ${matchingItems.map((item) => {
                const total = locker.inventory[item.id] || 0;
                const used = stagedCounts[item.id] || 0;
                const avail = Math.max(0, total - used);
                const r = RARITIES[item.rarity];
                return `
                  <button type="button" data-tu-add="${item.id}" ${avail <= 0 || tradeSelection.length >= 5 ? 'disabled' : ''} class="text-left p-2.5 rounded-[9px] border border-solid cursor-pointer font-[inherit] disabled:opacity-40 hover:bg-white/[0.06]" style="background:rgba(255,255,255,0.025);border-color:${r.border};">
                    <div class="flex items-center justify-between">
                      <span style="color:${item.color}">${item.previewGlyph}</span>
                      <span class="text-[10.5px] font-mono text-slate-300">Avail ${avail}/${total}</span>
                    </div>
                    <div class="mt-1 text-[12px] font-semibold text-slate-100">${esc(item.name)}</div>
                  </button>
                `;
              }).join('')}
            </div>
          ` : `
            <div class="py-6 text-center text-[12.5px] text-slate-500">No ${RARITIES[tradeFilterRarity].label} items in inventory yet. Unbox crates to collect items!</div>
          `}
        </div>
      </div>
    `;
  };

  const runSpinAnimation = (useKey) => {
    if (spinning) return;
    const res = vaultLockerService.openCrate(selectedCrateId, { useKey });
    if (!res.ok) {
      notificationManager.notify({ title: 'Cannot Open Crate', message: res.error || 'Not enough chips.', type: 'warning' });
      return;
    }

    spinning = true;
    lastResult = null;
    render();

    const viewport = root.querySelector('#oc-roller-viewport');
    const track = root.querySelector('#oc-roller-track');
    if (!viewport || !track) {
      spinning = false;
      lastResult = res;
      render();
      return;
    }

    // Populate the 48-slot tape
    track.innerHTML = res.tape.map((item) => {
      const r = RARITIES[item.rarity];
      return `
        <div class="w-[124px] h-[100px] shrink-0 rounded-[9px] border border-solid p-2.5 flex flex-col justify-between" style="background:${r.bg};border-color:${r.border};">
          <div class="flex items-center justify-between">
            <span class="text-[18px]" style="color:${item.color}">${item.previewGlyph}</span>
            <span class="text-[9.5px] font-mono uppercase font-bold" style="color:${r.color}">${r.label}</span>
          </div>
          <div class="text-[11.5px] font-semibold text-slate-100 leading-tight line-clamp-2">${esc(item.name)}</div>
        </div>
      `;
    }).join('');

    const cardSpan = 132; // 124px + 8px gap
    const vpWidth = viewport.clientWidth || 640;
    const jitter = (Math.random() - 0.5) * 64;
    const targetX = Math.max(0, 16 + res.winIndex * cardSpan + 62 - vpWidth / 2 + jitter);
    const duration = 3600;
    const start = performance.now();
    let lastTickSlot = -1;

    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      // Smooth quintic ease-out for authentic CS case slowdown tension
      const eased = 1 - Math.pow(1 - t, 4.2);
      const curX = targetX * eased;
      track.style.transform = `translate3d(${-curX}px, 0, 0)`;

      const slotUnderCenter = Math.floor((curX + vpWidth / 2) / cardSpan);
      if (slotUnderCenter !== lastTickSlot) {
        lastTickSlot = slotUnderCenter;
        playTickTone(520 + (1 - t) * 260);
      }

      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        spinning = false;
        lastResult = res;
        try {
          soundEngine.playCasinoWin?.(res.item.rarity === 'mythic' || res.item.rarity === 'epic' ? 'big' : 'small');
        } catch {}
        render();
      }
    };
    rafId = requestAnimationFrame(step);
  };

  const bindHandlers = () => {
    root.querySelector('#oc-open-locker')?.addEventListener('click', () => {
      soundEngine.playClick();
      appRegistry.launch('vault-locker');
    });

    root.querySelectorAll('[data-subtab]').forEach((b) => {
      b.addEventListener('click', () => {
        if (spinning) return;
        activeSubTab = b.dataset.subtab;
        soundEngine.playClick();
        render();
      });
    });

    root.querySelectorAll('[data-crate-id]').forEach((b) => {
      b.addEventListener('click', () => {
        if (spinning) return;
        selectedCrateId = b.dataset.crateId;
        lastResult = null;
        soundEngine.playClick();
        render();
      });
    });

    root.querySelector('#oc-unbox-key')?.addEventListener('click', () => runSpinAnimation(true));
    root.querySelector('#oc-unbox-chips')?.addEventListener('click', () => runSpinAnimation(false));

    root.querySelector('#oc-equip-drop')?.addEventListener('click', () => {
      if (!lastResult) return;
      vaultLockerService.equipCosmeticItem(lastResult.item.id);
      soundEngine.playClick();
      notificationManager.notify({
        title: 'Cosmetic Equipped',
        message: `${lastResult.item.name} is now active!`,
        type: 'success'
      });
    });

    root.querySelector('#oc-salvage-drop')?.addEventListener('click', () => {
      if (!lastResult) return;
      const s = vaultLockerService.salvageItem(lastResult.item.id);
      if (s.ok) {
        soundEngine.playClick();
        notificationManager.notify({
          title: 'Item Salvaged',
          message: `Converted ${s.item.name} into +${formatChips(s.value)}.`,
          type: 'success'
        });
        lastResult = null;
        render();
      }
    });

    // Trade-Up handlers
    root.querySelectorAll('[data-tu-rarity]').forEach((b) => {
      b.addEventListener('click', () => {
        tradeFilterRarity = b.dataset.tuRarity;
        tradeSelection = [];
        lastTradeReward = null;
        soundEngine.playClick();
        render();
      });
    });

    root.querySelectorAll('[data-tu-add]').forEach((b) => {
      b.addEventListener('click', () => {
        if (tradeSelection.length >= 5) return;
        tradeSelection.push(b.dataset.tuAdd);
        soundEngine.playClick();
        render();
      });
    });

    root.querySelectorAll('[data-tu-slot]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = Number(b.dataset.tuSlot);
        if (idx >= 0 && idx < tradeSelection.length) {
          tradeSelection.splice(idx, 1);
          soundEngine.playClick();
          render();
        }
      });
    });

    root.querySelector('#oc-tu-clear')?.addEventListener('click', () => {
      tradeSelection = [];
      soundEngine.playClick();
      render();
    });

    root.querySelector('#oc-tu-execute')?.addEventListener('click', () => {
      const res = vaultLockerService.executeTradeUp(tradeSelection);
      if (!res.ok) {
        notificationManager.notify({ title: 'Trade-Up Failed', message: res.error, type: 'warning' });
        return;
      }
      tradeSelection = [];
      lastTradeReward = res.reward;
      try { soundEngine.playCasinoWin?.('big'); } catch {}
      render();
    });

    root.querySelector('#oc-tu-equip')?.addEventListener('click', () => {
      if (!lastTradeReward) return;
      vaultLockerService.equipCosmeticItem(lastTradeReward.id);
      notificationManager.notify({
        title: 'Trade-Up Equipped',
        message: `${lastTradeReward.name} is now live!`,
        type: 'success'
      });
    });
  };

  render();

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
  };
}
