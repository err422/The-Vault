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
import './VaultHubApp.css';

const hubCleanup = new WeakMap();

function injectHubStyles() {
  /* Styles imported statically via CSS module */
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
      <div class="vhub-root">
        <div class="vhub-toolbar">
          <div class="vhub-tabs">
            <button class="hub-tab-btn active" data-tab="all">All</button>
            <button class="hub-tab-btn" data-tab="games">Interactive</button>
            <button class="hub-tab-btn" data-tab="websites">Websites &amp; Tools</button>
          </div>

          <div class="vhub-search">
            <span class="vhub-search-ico">${getUiIconSvg('search', { size: 14 })}</span>
            <input type="text" id="hub-search-input" placeholder="Search apps, tools, websites..." autocomplete="off">
            <span class="vhub-search-kbd">/</span>
          </div>
        </div>

        <div id="hub-categories" class="vhub-cats">
          <button class="cat-pill active" data-cat="all">All Categories</button>
          <button class="cat-pill" data-cat="fps">FPS</button>
          <button class="cat-pill" data-cat="simulation">Simulation</button>
          <button class="cat-pill" data-cat="idle">Idle</button>
          <button class="cat-pill" data-cat="puzzle">Puzzle</button>
          <button class="cat-pill" data-cat="education">Education</button>
        </div>

        <div id="hub-discord-bar" class="vhub-discord-bar">
          <div class="vhub-discord-left">
            <span class="vhub-discord-ico">${getUiIconSvg('discord', { size: 16 })}</span>
            <div class="vhub-discord-text">
              <span class="vhub-discord-title">Join The Web Vault Discord</span>
              <span class="vhub-discord-sub">Get updates, request apps, share study decks &amp; hang out with the community.</span>
            </div>
          </div>
          <div class="vhub-discord-actions">
            <a class="vhub-discord-join" href="https://discord.gg/Gd3UAGHhn" target="_blank" rel="noopener noreferrer">
              ${getUiIconSvg('discord', { size: 13 })}
              <span>Join Server</span>
            </a>
            <button type="button" id="hub-discord-dismiss" class="vhub-discord-close" aria-label="Dismiss Discord banner" title="Dismiss">
              ${getUiIconSvg('close', { size: 13 })}
            </button>
          </div>
        </div>

        <div id="hub-grid" class="vhub-grid">
          <div class="vhub-loader">
            <div class="vhub-spinner"></div>
            <div style="font-size:13.5px;font-weight:600;color:#f4f4f7;">Opening Vault Hub</div>
            <div id="hub-loader-quip" style="font-size:12px;color:#a78bfa;"></div>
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
          <div style="grid-column:1/-1; text-align:center; padding:64px 20px; color:#78788a;">
            <div style="display:inline-flex;align-items:center;justify-content:center;margin-bottom:10px;color:#8f8fa3;">${getUiIconSvg('search', { size: 28 })}</div>
            <div style="font-size:14.5px; font-weight:600; color:#f4f4f7;">No matching titles found</div>
            <div style="font-size:12px; margin-top:4px;">Try another keyword or switch categories.</div>
          </div>
        `;
        return;
      }

      for (const item of filtered) {
        const card = document.createElement('div');
        card.className = 'vhub-card';

        const ratingStars = item.rating || '★★★★☆';
        const catLabel = item.category || (item.itemType === 'game' ? 'Web App' : 'Website');

        const topWrap = document.createElement('div');
        const topRow = document.createElement('div');
        topRow.className = 'vhub-card-top';

        const iconSpan = document.createElement('span');
        iconSpan.className = 'vhub-card-ico';
        iconSpan.appendChild(createUiIconEl(item.iconKey || getCategoryIconKey(item.category, item.itemType), { size: 19 }));

        const catSpan = document.createElement('span');
        catSpan.className = 'vhub-card-cat';
        catSpan.textContent = catLabel;
        topRow.append(iconSpan, catSpan);

        const titleEl = document.createElement('h4');
        titleEl.className = 'vhub-card-title';
        titleEl.textContent = item.title || 'Untitled';

        const descEl = document.createElement('p');
        descEl.className = 'vhub-card-desc';
        descEl.textContent = item.description || 'No description available.';

        topWrap.append(topRow, titleEl, descEl);

        const footer = document.createElement('div');
        footer.className = 'vhub-card-footer';
        const starsSpan = document.createElement('span');
        starsSpan.className = 'vhub-stars';
        starsSpan.textContent = ratingStars;

        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.className = 'hub-play-btn';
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
