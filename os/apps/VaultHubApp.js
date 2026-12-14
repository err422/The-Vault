/**
 * ============================================================================
 *  VaultHubApp.js — Unified Vault Catalog (Obsidian Edition)
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  Your OG Web Vault catalog (Data/games.json + Data/Websites.json) all
 *  grown up and wearing an obsidian suit. Launches every verified HTTP(S)
 *  title straight into Vault Browser.
 *
 *  PLAIN-ENGLISH WORKAROUND RECAP:
 *  Notice we render the loading state FIRST before awaiting `fetch()`!
 *  Before, `mount()` awaited both JSON files before painting a single pixel,
 *  so on slower Wi-Fi the window just sat there looking dead. Now you get
 *  a crisp obsidian spinner + a rotating class-clown quip immediately.
 *
 *  FUTURE-YOU TODO:
 *  - Add sorting (Alphabetical / Highest Rated / Recently Added).
 *  - Merge user-bookmarked Hub items with Vault Browser's Quick Access grid.
 * ============================================================================
 */

import { getUiIconSvg, createUiIconEl, getCategoryIconKey } from '../ui/IconRegistry.js';
import { startQuipCycle } from '../ui/LoadingQuips.js';

const hubCleanup = new WeakMap();
const HUB_TAB_BTN_CLASS =
  'hub-tab-btn appearance-none py-[6px] px-[13px] border-0 rounded-[7px] bg-transparent text-[var(--vault-text-secondary,#9e9eb2)] text-[12px] font-semibold cursor-pointer [transition:background_150ms_cubic-bezier(0.16,1,0.3,1),color_150ms_cubic-bezier(0.16,1,0.3,1)] hover:text-[var(--vault-text-primary,#f4f4f7)] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.05))] [&.active]:bg-[var(--vault-accent-primary,#8b5cf6)] [&.active]:text-white';
const HUB_CAT_PILL_CLASS =
  "cat-pill appearance-none relative py-[10px] px-[12px] border-0 bg-transparent text-[var(--vault-text-muted,#9696ac)] text-[12px] font-medium cursor-pointer whitespace-nowrap transition-colors duration-[150ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:text-[var(--vault-text-primary,#f4f4f7)] [&.active]:text-[var(--vault-text-primary,#f4f4f7)] [&.active]:font-semibold [&.active]:after:content-[''] [&.active]:after:absolute [&.active]:after:left-[10px] [&.active]:after:right-[10px] [&.active]:after:bottom-0 [&.active]:after:h-[2px] [&.active]:after:rounded-t-[2px] [&.active]:after:bg-[var(--vault-accent-primary,#8b5cf6)]";

function injectHubStyles() {
  /* Styled with Tailwind utility classes */
}

export const AppManifest = {
  id: 'vault-hub',
  name: 'Vault Hub',
  icon: 'vault-hub',
  category: 'Entertainment',
  version: '2.5.0',
  singleton: true,
  defaultSize: { width: 940, height: 640 },
  minSize: { width: 480, height: 380 },
  menus: [
    {
      label: 'Hub',
      items: [
        { label: 'Refresh Catalog', action: 'hub:refresh', shortcut: '⌘R' },
        { label: 'Close Hub', action: 'hub:close' }
      ]
    },
    {
      label: 'View',
      items: [
        { label: 'All Items', action: 'view:all' },
        { label: 'Interactive Apps Only', action: 'view:games' },
        { label: 'Websites Only', action: 'view:websites' }
      ]
    }
  ],

  async mount(containerEl) {
    hubCleanup.get(containerEl)?.();
    injectHubStyles();

    let items = [];
    let currentTab = 'all';
    let currentCategory = 'all';
    let searchQuery = '';

    containerEl.innerHTML = `
      <div class="vhub-root flex flex-col h-full bg-[var(--vault-window-content-bg,#0a0a10)] text-[var(--vault-text-primary,#f4f4f7)] font-sans">
        <div class="vhub-toolbar flex flex-wrap items-center justify-between gap-[12px] py-[12px] px-[18px] bg-[var(--vault-surface-base,rgba(16,16,24,0.94))] border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]">
          <div class="vhub-tabs inline-flex gap-[3px] p-[3px] rounded-[9px] bg-[var(--vault-surface-raised,rgba(255,255,255,0.04))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))]">
            <button class="${HUB_TAB_BTN_CLASS} active" data-tab="all">All</button>
            <button class="${HUB_TAB_BTN_CLASS}" data-tab="games">Interactive</button>
            <button class="${HUB_TAB_BTN_CLASS}" data-tab="websites">Websites &amp; Tools</button>
          </div>

          <div class="vhub-search relative flex-1 max-w-[290px] min-w-[180px]">
            <span class="vhub-search-ico absolute left-[10px] top-1/2 [transform:translateY(-50%)] inline-flex text-[var(--vault-text-muted,#9696ac)] pointer-events-none">${getUiIconSvg('search', { size: 14 })}</span>
            <input type="text" id="hub-search-input" class="w-full h-[34px] px-[32px] rounded-[9px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.10))] bg-[var(--vault-surface-sunken,rgba(7,7,12,0.86))] text-[var(--vault-text-primary,#f4f4f7)] text-[12.5px] outline-none box-border placeholder:text-[var(--vault-text-muted,#9696ac)] focus:border-[var(--vault-accent-primary,#8b5cf6)] focus:shadow-[0_0_0_3px_rgba(139,92,246,0.15)] [transition:border-color_150ms_cubic-bezier(0.16,1,0.3,1),box-shadow_150ms_cubic-bezier(0.16,1,0.3,1)]" placeholder="Search apps, tools, websites..." autocomplete="off">
            <span class="vhub-search-kbd absolute right-[9px] top-1/2 [transform:translateY(-50%)] font-mono text-[10px] py-[1px] px-[5px] rounded-[4px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.10))] text-[var(--vault-text-muted,#9696ac)] pointer-events-none">/</span>
          </div>
        </div>

        <div id="hub-categories" class="vhub-cats flex gap-[4px] overflow-x-auto px-[18px] bg-[var(--vault-surface-base,rgba(12,12,18,0.9))] border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] [scrollbar-width:none]">
          <button class="${HUB_CAT_PILL_CLASS} active" data-cat="all">All Categories</button>
          <button class="${HUB_CAT_PILL_CLASS}" data-cat="fps">FPS</button>
          <button class="${HUB_CAT_PILL_CLASS}" data-cat="simulation">Simulation</button>
          <button class="${HUB_CAT_PILL_CLASS}" data-cat="idle">Idle</button>
          <button class="${HUB_CAT_PILL_CLASS}" data-cat="puzzle">Puzzle</button>
          <button class="${HUB_CAT_PILL_CLASS}" data-cat="education">Education</button>
        </div>

        <div id="hub-discord-bar" class="vhub-discord-bar flex items-center justify-between gap-[12px] py-[10px] px-[18px] bg-[linear-gradient(90deg,rgba(88,101,242,0.16),rgba(139,92,246,0.12))] border-b border-solid border-[rgba(88,101,242,0.28)] flex-wrap [&[hidden]]:hidden">
          <div class="vhub-discord-left flex items-center gap-[10px] min-w-0">
            <span class="vhub-discord-ico w-[30px] h-[30px] rounded-[8px] bg-[rgba(88,101,242,0.24)] border border-solid border-[rgba(129,140,248,0.4)] text-[#818cf8] inline-flex items-center justify-center shrink-0">${getUiIconSvg('discord', { size: 16 })}</span>
            <div class="vhub-discord-text flex flex-col gap-[1px] min-w-0">
              <span class="vhub-discord-title text-[12.5px] font-semibold text-[var(--vault-text-primary,#f4f4f7)]">Join The Web Vault Discord</span>
              <span class="vhub-discord-sub text-[11.5px] text-[var(--vault-text-secondary,#a7adc9)]">Get updates, request apps, share study decks &amp; hang out with the community.</span>
            </div>
          </div>
          <div class="vhub-discord-actions inline-flex items-center gap-[8px] shrink-0">
            <a class="vhub-discord-join inline-flex items-center gap-[6px] py-[6px] px-[12px] rounded-[7px] bg-[#5865F2] text-white text-[11.5px] font-semibold no-underline [transition:background_140ms_ease,transform_140ms_ease] hover:bg-[#4752c4] hover:[transform:translateY(-1px)]" href="https://discord.gg/Gd3UAGHhn" target="_blank" rel="noopener noreferrer">
              ${getUiIconSvg('discord', { size: 13 })}
              <span>Join Server</span>
            </a>
            <button type="button" id="hub-discord-dismiss" class="vhub-discord-close appearance-none w-[26px] h-[26px] rounded-[6px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.1))] bg-transparent text-[var(--vault-text-secondary,#9e9eb2)] inline-flex items-center justify-center cursor-pointer [transition:background_140ms_ease,color_140ms_ease] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.08))] hover:text-[var(--vault-text-primary,#f4f4f7)]" aria-label="Dismiss Discord banner" title="Dismiss">
              ${getUiIconSvg('close', { size: 13 })}
            </button>
          </div>
        </div>

        <div id="hub-grid" class="vhub-grid flex-1 overflow-y-auto p-[18px] grid grid-cols-[repeat(auto-fill,minmax(248px,1fr))] gap-[14px] content-start">
          <div class="vhub-loader col-span-full flex flex-col items-center justify-center gap-[12px] py-[72px] px-[20px] text-center">
            <div class="vhub-spinner w-[28px] h-[28px] rounded-full border-[2.5px] border-solid border-[var(--vault-border-default,rgba(255,255,255,0.08))] border-t-[var(--vault-accent-primary,#8b5cf6)] [animation:spin_0.75s_linear_infinite]"></div>
            <div class="text-[13.5px] font-semibold text-[var(--vault-text-primary,#f4f4f7)]">Opening Vault Hub</div>
            <div id="hub-loader-quip" class="text-[12px] text-[var(--vault-accent-primary,#a78bfa)]"></div>
          </div>
        </div>
      </div>
    `;

    const grid = containerEl.querySelector('#hub-grid');
    const searchInput = containerEl.querySelector('#hub-search-input');
    const allTabBtn = containerEl.querySelector('.hub-tab-btn[data-tab="all"]');
    const quipEl = containerEl.querySelector('#hub-loader-quip');
    const discordBar = containerEl.querySelector('#hub-discord-bar');
    const discordDismiss = containerEl.querySelector('#hub-discord-dismiss');
    try {
      if (sessionStorage.getItem('vault_hub_discord_dismissed') === '1' && discordBar) {
        discordBar.hidden = true;
      }
    } catch {}
    discordDismiss?.addEventListener('click', () => {
      if (discordBar) discordBar.hidden = true;
      try { sessionStorage.setItem('vault_hub_discord_dismissed', '1'); } catch {}
    });
    const stopQuips = startQuipCycle(quipEl, 'hub', 2000);

    const onKeydown = (e) => {
      if (!containerEl.isConnected) return;
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const hostWin = containerEl.closest('.vault-window');
      if (hostWin && !hostWin.classList.contains('focused')) return;
      const active = document.activeElement;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) return;
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    };
    document.addEventListener('keydown', onKeydown);

    hubCleanup.set(containerEl, () => {
      stopQuips();
      document.removeEventListener('keydown', onKeydown);
    });

    // Load data from JSON catalogs
    try {
      const [gamesRes, sitesRes] = await Promise.all([
        fetch('Data/games.json').then(r => r.json()).catch(() => []),
        fetch('Data/Websites.json').then(r => r.json()).catch(() => [])
      ]);

      const games = gamesRes.map(g => ({ ...g, itemType: 'game', iconKey: getCategoryIconKey(g.category, 'game') }));
      const sites = sitesRes.map(s => ({ ...s, itemType: 'website', iconKey: getCategoryIconKey(s.category, 'website') }));
      items = [...games, ...sites];
      if (allTabBtn) allTabBtn.textContent = `All (${items.length})`;
    } catch (err) {
      console.warn('[VaultHubApp] Failed to load catalog JSON:', err);
    } finally {
      stopQuips();
    }

    if (!containerEl.isConnected) return;

    const renderGrid = () => {
      grid.replaceChildren();
      const filtered = items.filter(item => {
        if (currentTab === 'games' && item.itemType !== 'game') return false;
        if (currentTab === 'websites' && item.itemType !== 'website') return false;

        if (currentCategory !== 'all') {
          const cat = (item.category || '').toLowerCase();
          if (cat !== currentCategory) return false;
        }

        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          const matchTitle = (item.title || '').toLowerCase().includes(q);
          const matchDesc = (item.description || '').toLowerCase().includes(q);
          if (!matchTitle && !matchDesc) return false;
        }

        return true;
      });

      if (filtered.length === 0) {
        grid.innerHTML = `
          <div class="col-span-full text-center py-[64px] px-[20px] text-[var(--vault-text-muted,#9696ac)]">
            <div class="inline-flex items-center justify-center mb-[10px] text-[var(--vault-text-muted,#9696ac)]">${getUiIconSvg('search', { size: 28 })}</div>
            <div class="text-[14.5px] font-semibold text-[var(--vault-text-primary,#f4f4f7)]">No matching titles found</div>
            <div class="text-[12px] mt-[4px]">Try another keyword or switch categories.</div>
          </div>
        `;
        return;
      }

      for (const item of filtered) {
        const card = document.createElement('div');
        card.className = 'vhub-card [content-visibility:auto] [contain-intrinsic-size:auto_170px] group/card flex flex-col justify-between bg-[var(--vault-surface-base,rgba(20,20,29,0.82))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] rounded-[12px] p-[16px] cursor-pointer [transition:transform_150ms_cubic-bezier(0.16,1,0.3,1),border-color_150ms_cubic-bezier(0.16,1,0.3,1),box-shadow_150ms_cubic-bezier(0.16,1,0.3,1),background_150ms_cubic-bezier(0.16,1,0.3,1)] hover:[transform:translateY(-2px)] hover:bg-[var(--vault-surface-hover,rgba(26,26,38,0.92))] hover:border-[var(--vault-accent-border,rgba(139,92,246,0.48))] hover:shadow-[0_12px_28px_rgba(0,0,0,0.22)]';

        const ratingStars = item.rating || '★★★★☆';
        const catLabel = item.category || (item.itemType === 'game' ? 'Web App' : 'Website');

        const topWrap = document.createElement('div');
        const topRow = document.createElement('div');
        topRow.className = 'vhub-card-top flex items-center justify-between mb-[12px]';

        const iconSpan = document.createElement('span');
        iconSpan.className = 'vhub-card-ico inline-flex items-center justify-center w-[36px] h-[36px] rounded-[9px] bg-[var(--vault-accent-soft,rgba(139,92,246,0.12))] border border-solid border-[var(--vault-accent-border,rgba(139,92,246,0.24))] text-[var(--vault-accent-primary,#a78bfa)]';
        iconSpan.appendChild(createUiIconEl(item.iconKey || getCategoryIconKey(item.category, item.itemType), { size: 19 }));

        const catSpan = document.createElement('span');
        catSpan.className = 'vhub-card-cat text-[10.5px] font-semibold tracking-[0.04em] uppercase text-[var(--vault-text-muted,#9696ac)]';
        catSpan.textContent = catLabel;
        topRow.append(iconSpan, catSpan);

        const titleEl = document.createElement('h4');
        titleEl.className = 'vhub-card-title mt-0 mx-0 mb-[6px] text-[14.5px] font-semibold tracking-[-0.01em] text-[var(--vault-text-primary,#f4f4f7)]';
        titleEl.textContent = item.title || 'Untitled';

        const descEl = document.createElement('p');
        descEl.className = 'vhub-card-desc m-0 text-[12px] text-[var(--vault-text-secondary,#9e9eb2)] leading-[1.48] line-clamp-3';
        descEl.textContent = item.description || 'No description available.';

        topWrap.append(topRow, titleEl, descEl);

        const footer = document.createElement('div');
        footer.className = 'vhub-card-footer flex items-center justify-between mt-[14px] pt-[11px] border-t border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.06))]';
        const starsSpan = document.createElement('span');
        starsSpan.className = 'vhub-stars text-[#f59e0b] text-[12px] tracking-[0.04em]';
        starsSpan.textContent = ratingStars;

        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.className = 'hub-play-btn appearance-none inline-flex items-center gap-[5px] py-[6px] px-[12px] border border-solid border-[var(--vault-accent-border,rgba(139,92,246,0.45))] rounded-[8px] bg-[var(--vault-accent-soft,rgba(139,92,246,0.18))] text-[var(--vault-text-primary,#ede9fe)] text-[11.5px] font-semibold cursor-pointer [transition:background_150ms_cubic-bezier(0.16,1,0.3,1),color_150ms] group-hover/card:bg-[var(--vault-accent-primary,#8b5cf6)] group-hover/card:text-white';
        const playLabel = document.createElement('span');
        playLabel.textContent = 'Launch';
        playBtn.append(playLabel, createUiIconEl('arrow-up-right', { size: 12 }));

        footer.append(starsSpan, playBtn);
        card.append(topWrap, footer);

        card.addEventListener('click', () => {
          const rawUrl = typeof item.url === 'string' ? item.url.trim() : '';
          let safeUrl = '';
          try {
            const parsed = new URL(rawUrl, window.location.origin);
            if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
              safeUrl = parsed.href;
            }
          } catch {}
          if (!safeUrl) return;
          import('../core/AppRegistry.js').then(m => {
            (m.default || m).launch('browser', {
              url: safeUrl,
              title: item.title || 'Website',
              source: item.itemType === 'game' ? 'game' : 'site'
            });
          });
        });

        grid.appendChild(card);
      }
    };

    containerEl.querySelectorAll('.hub-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        containerEl.querySelectorAll('.hub-tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentTab = btn.dataset.tab;
        renderGrid();
      });
    });

    containerEl.querySelectorAll('.cat-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        containerEl.querySelectorAll('.cat-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentCategory = btn.dataset.cat;
        renderGrid();
      });
    });

    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim();
      renderGrid();
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        searchInput.value = '';
        searchQuery = '';
        renderGrid();
        searchInput.blur();
      }
    });

    renderGrid();
  },

  unmount(containerEl) {
    hubCleanup.get(containerEl)?.();
    hubCleanup.delete(containerEl);
  }
};

export default AppManifest;
