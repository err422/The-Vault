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

function injectHubStyles() {
  if (document.getElementById('vault-hub-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-hub-styles';
  s.textContent = `
    .vhub-root {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: #0a0a10;
      color: #f4f4f7;
      font-family: var(--vault-font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
    }
    .vhub-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 18px;
      background: rgba(16, 16, 24, 0.94);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .vhub-tabs {
      display: inline-flex;
      gap: 3px;
      padding: 3px;
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.07);
    }
    .hub-tab-btn {
      padding: 6px 13px;
      border: none;
      border-radius: 7px;
      background: transparent;
      color: #9e9eb2;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  color 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .hub-tab-btn:hover {
      color: #f4f4f7;
      background: rgba(255, 255, 255, 0.05);
    }
    .hub-tab-btn.active {
      background: #8b5cf6;
      color: #ffffff;
    }

    .vhub-search {
      position: relative;
      flex: 1;
      max-width: 290px;
      min-width: 180px;
    }
    .vhub-search input {
      width: 100%;
      height: 34px;
      padding: 0 32px 0 32px;
      border-radius: 9px;
      border: 1px solid rgba(255, 255, 255, 0.10);
      background: rgba(7, 7, 12, 0.86);
      color: #f4f4f7;
      font-size: 12.5px;
      outline: none;
      box-sizing: border-box;
      transition: border-color 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  box-shadow 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vhub-search input::placeholder { color: #6c6c80; }
    .vhub-search input:focus {
      border-color: rgba(139, 92, 246, 0.65);
      box-shadow: 0 0 0 3px rgba(139, 92, 246, 0.15);
    }
    .vhub-search-ico {
      position: absolute;
      left: 10px;
      top: 50%;
      transform: translateY(-50%);
      display: inline-flex;
      color: #78788a;
      pointer-events: none;
    }
    .vhub-search-kbd {
      position: absolute;
      right: 9px;
      top: 50%;
      transform: translateY(-50%);
      font-family: var(--vault-font-mono, monospace);
      font-size: 10px;
      padding: 1px 5px;
      border-radius: 4px;
      border: 1px solid rgba(255, 255, 255, 0.10);
      color: #78788a;
      pointer-events: none;
    }

    /* Clean flat category tab bar (no cluttered pill walls!) */
    .vhub-cats {
      display: flex;
      gap: 4px;
      overflow-x: auto;
      padding: 0 18px;
      background: rgba(12, 12, 18, 0.9);
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
      scrollbar-width: none;
    }
    .cat-pill {
      position: relative;
      padding: 10px 12px;
      border: none;
      background: transparent;
      color: #8f8fa3;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      white-space: nowrap;
      transition: color 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .cat-pill:hover { color: #f4f4f7; }
    .cat-pill.active {
      color: #f4f4f7;
      font-weight: 600;
    }
    .cat-pill.active::after {
      content: '';
      position: absolute;
      left: 10px;
      right: 10px;
      bottom: 0;
      height: 2px;
      border-radius: 2px 2px 0 0;
      background: #8b5cf6;
    }

    /* Official Discord Community Banner */
    .vhub-discord-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 18px;
      background: linear-gradient(90deg, rgba(88, 101, 242, 0.16), rgba(139, 92, 246, 0.12));
      border-bottom: 1px solid rgba(88, 101, 242, 0.28);
      flex-wrap: wrap;
    }
    .vhub-discord-bar[hidden] {
      display: none;
    }
    .vhub-discord-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .vhub-discord-ico {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      background: rgba(88, 101, 242, 0.24);
      border: 1px solid rgba(129, 140, 248, 0.4);
      color: #c7d2fe;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .vhub-discord-text {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-width: 0;
    }
    .vhub-discord-title {
      font-size: 12.5px;
      font-weight: 600;
      color: #f4f4f7;
    }
    .vhub-discord-sub {
      font-size: 11.5px;
      color: #a7adc9;
    }
    .vhub-discord-actions {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    .vhub-discord-join {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 7px;
      background: #5865F2;
      color: #ffffff;
      font-size: 11.5px;
      font-weight: 600;
      text-decoration: none;
      transition: background 140ms ease, transform 140ms ease;
    }
    .vhub-discord-join:hover {
      background: #4752c4;
      transform: translateY(-1px);
    }
    .vhub-discord-close {
      width: 26px;
      height: 26px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: transparent;
      color: #9e9eb2;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background 140ms ease, color 140ms ease;
    }
    .vhub-discord-close:hover {
      background: rgba(255, 255, 255, 0.08);
      color: #ffffff;
    }

    /* Card Grid */
    .vhub-grid {
      flex: 1;
      overflow-y: auto;
      padding: 18px;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(248px, 1fr));
      gap: 14px;
      align-content: start;
    }
    .vhub-card {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: rgba(20, 20, 29, 0.82);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 12px;
      padding: 16px;
      cursor: pointer;
      transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  border-color 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  box-shadow 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  background 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vhub-card:hover {
      transform: translateY(-2px);
      background: rgba(26, 26, 38, 0.92);
      border-color: rgba(139, 92, 246, 0.48);
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
    }
    .vhub-card-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
    }
    .vhub-card-ico {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      border-radius: 9px;
      background: rgba(139, 92, 246, 0.12);
      border: 1px solid rgba(139, 92, 246, 0.24);
      color: #c4b5fd;
    }
    .vhub-card-cat {
      font-size: 10.5px;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: #8f8fa3;
    }
    .vhub-card-title {
      margin: 0 0 6px 0;
      font-size: 14.5px;
      font-weight: 600;
      letter-spacing: -0.01em;
      color: #f4f4f7;
    }
    .vhub-card-desc {
      margin: 0;
      font-size: 12px;
      color: #9e9eb2;
      line-height: 1.48;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .vhub-card-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 14px;
      padding-top: 11px;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
    }
    .vhub-stars {
      color: #fbbf24;
      font-size: 12px;
      letter-spacing: 0.04em;
    }
    .hub-play-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 6px 12px;
      border: 1px solid rgba(139, 92, 246, 0.45);
      border-radius: 8px;
      background: rgba(139, 92, 246, 0.18);
      color: #ede9fe;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  color 150ms;
    }
    .vhub-card:hover .hub-play-btn {
      background: #8b5cf6;
      color: #ffffff;
    }

    .vhub-loader {
      grid-column: 1 / -1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 72px 20px;
      text-align: center;
    }
    .vhub-spinner {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      border: 2.5px solid rgba(255, 255, 255, 0.08);
      border-top-color: #8b5cf6;
      animation: vhub-spin 0.75s linear infinite;
    }
    @keyframes vhub-spin {
      to { transform: rotate(360deg); }
    }
  `;
  document.head.appendChild(s);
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
