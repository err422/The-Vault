/**
 * ============================================================================
 *  AppStoreApp.js — Vault App Store (Obsidian Edition)
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  Lists every built-in VaultOS app with live running status, one-click
 *  Dock pinning, and instant launch/focus. Rebuilt out of inline style soup
 *  into crisp obsidian surfaces and flat category tabs.
 *
 *  FUTURE-YOU TODO:
 *  - Add user-installable mini web-apps (custom URL shortcuts with custom
 *    icons that show up as real AppRegistry apps).
 * ============================================================================
 */

import appRegistry from '../core/AppRegistry.js';
import TaskbarDock from '../ui/TaskbarDock.js';
import { getAppIconSvg, getUiIconSvg } from '../ui/IconRegistry.js';

const APP_DESCRIPTIONS = {
  'browser': 'Multi-tab web browser powered by the dedicated Scramjet proxy to bypass header restrictions and frame blocking.',
  'vault-hub': 'The full curated Web Vault catalog featuring 38+ games and 35+ unblocking websites & proxies in one hub.',
  'games': 'Curated arcade station with live in-grid search, Favorites & Recently Played shelf, and isolated sandbox launches.',
  'file-explorer': 'Hierarchical file manager backed by VirtualFS. Supports folder navigation, file uploads, text editing, and shortcuts.',
  'terminal': 'UNIX-style virtual shell with command history, tab completion, VirtualFS toolchain, and secret system commands.',
  'settings': 'System customization control center for wallpapers, accent colors, themes, snapping, and motion.',
  'notes': 'Split-pane Markdown notes editor with word counters, live search, and automatic debounced VirtualFS autosave.',
  'calculator': 'Precedence-aware arithmetic evaluator supporting scientific functions, parenthesized expressions, and keyboard controls.',
  'vault-math': 'Student Algebra, Trigonometry & Early Calculus workbench featuring a step-by-step symbolic CAS solver, 2D Graph Studio, Unit Circle, Triangle Solver, Matrices, Statistics, and Formula Sheet.',
  'system-monitor': 'Real-time browser telemetry displaying active processes, DOM element counts, heap memory, and uptime.',
  'app-store': 'System package manager and utility catalog for launching, pinning, and managing all WebOS applications.',
  'profile': 'Customizable social profile with mutual @username friends, active playtime & top sites tracking, weekly leaderboard, badges, and live Now Playing.',
  'about': 'WebOS architecture summary, version credits, Terms & Privacy policy, and developer documentation.',
};

function injectStoreStyles() {
  if (document.getElementById('vault-appstore-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-appstore-styles';
  s.textContent = `
    .vstore-root {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: #0a0a10;
      color: #f4f4f7;
      font-family: var(--vault-font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
      overflow: hidden;
    }
    .vstore-header {
      padding: 20px 24px 0;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      background: radial-gradient(ellipse at 50% -40%, rgba(139, 92, 246, 0.16), transparent 72%), rgba(14, 14, 21, 0.94);
      flex-shrink: 0;
    }
    .vstore-top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 14px;
    }
    .vstore-title-row {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 4px;
    }
    .vstore-title {
      margin: 0;
      font-size: 20px;
      font-weight: 700;
      color: #f4f4f7;
      letter-spacing: -0.02em;
    }
    .vstore-sub {
      margin: 0;
      font-size: 12.5px;
      color: #9e9eb2;
    }
    .vstore-search {
      position: relative;
      width: 248px;
      max-width: 100%;
    }
    .vstore-search input {
      width: 100%;
      height: 34px;
      padding: 0 12px 0 33px;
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
    .vstore-search input::placeholder { color: #6c6c80; }
    .vstore-search input:focus {
      border-color: rgba(139, 92, 246, 0.65);
      box-shadow: 0 0 0 3px rgba(139, 92, 246, 0.15);
    }
    .vstore-search-ico {
      position: absolute;
      left: 10px;
      top: 50%;
      transform: translateY(-50%);
      display: inline-flex;
      color: #78788a;
      pointer-events: none;
    }

    .vstore-cats {
      display: flex;
      gap: 4px;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .store-cat-pill {
      position: relative;
      padding: 10px 13px;
      border: none;
      background: transparent;
      color: #8f8fa3;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      white-space: nowrap;
      transition: color 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .store-cat-pill:hover { color: #f4f4f7; }
    .store-cat-pill.active {
      color: #f4f4f7;
      font-weight: 600;
    }
    .store-cat-pill.active::after {
      content: '';
      position: absolute;
      left: 10px;
      right: 10px;
      bottom: 0;
      height: 2px;
      border-radius: 2px 2px 0 0;
      background: #8b5cf6;
    }

    .vstore-grid {
      flex: 1;
      overflow-y: auto;
      padding: 20px 24px;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
      gap: 14px;
      align-content: start;
    }
    .vstore-card {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 16px 18px;
      border-radius: 12px;
      background: rgba(20, 20, 29, 0.82);
      border: 1px solid rgba(255, 255, 255, 0.08);
      transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  border-color 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  background 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vstore-card:hover {
      transform: translateY(-2px);
      background: rgba(25, 25, 36, 0.92);
      border-color: rgba(139, 92, 246, 0.44);
    }
    .vstore-card-head {
      display: flex;
      align-items: flex-start;
      gap: 13px;
      margin-bottom: 11px;
    }
    .vstore-card-name {
      margin: 0;
      font-size: 14.5px;
      font-weight: 650;
      color: #f4f4f7;
      letter-spacing: -0.01em;
    }
    .vstore-card-ver {
      font-size: 10.5px;
      color: #78788a;
      font-family: var(--vault-font-mono, monospace);
    }
    .vstore-meta-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 3px;
      font-size: 11px;
      color: #8f8fa3;
    }
    .vstore-running {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      color: #34d399;
      font-weight: 600;
    }
    .vstore-running::before {
      content: '';
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #34d399;
    }
    .vstore-desc {
      margin: 0;
      font-size: 12px;
      color: #9e9eb2;
      line-height: 1.5;
    }
    .vstore-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
    }
    .store-dock-pin-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 6px 11px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.10);
      background: rgba(255, 255, 255, 0.04);
      color: #b5b5c4;
      font-size: 11.5px;
      font-weight: 500;
      cursor: pointer;
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  border-color 150ms, color 150ms;
    }
    .store-dock-pin-btn:hover {
      background: rgba(255, 255, 255, 0.09);
      color: #ffffff;
    }
    .store-dock-pin-btn.pinned {
      border-color: rgba(139, 92, 246, 0.42);
      background: rgba(139, 92, 246, 0.14);
      color: #ddd6fe;
    }
    .store-launch-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 6px 14px;
      border-radius: 8px;
      border: none;
      background: #8b5cf6;
      color: #ffffff;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1), transform 150ms;
    }
    .store-launch-btn:hover {
      background: #7c3aed;
    }
    .store-launch-btn:active {
      transform: scale(0.97);
    }
  `;
  document.head.appendChild(s);
}

export const AppManifest = {
  id: 'app-store',
  name: 'App Store',
  icon: 'app-store',
  category: 'System',
  version: '2.6.0',
  singleton: true,
  defaultSize: { width: 880, height: 610 },
  minSize: { width: 480, height: 360 },
  menus: [
    {
      label: 'Store',
      items: [
        { label: 'Refresh Apps', action: 'store:refresh', shortcut: '⌘R' }
      ]
    }
  ],

  async mount(containerEl) {
    injectStoreStyles();
    let currentCategory = 'all';
    let searchQuery = '';

    containerEl.innerHTML = `
      <div class="vstore-root">
        <div class="vstore-header">
          <div class="vstore-top">
            <div>
              <div class="vstore-title-row">
                <span style="display:inline-flex;align-items:center;color:#a78bfa;">${getAppIconSvg('app-store', { size: 22, variant: 'glyph' })}</span>
                <h2 class="vstore-title">Vault App Store</h2>
              </div>
              <p class="vstore-sub">Launch, focus, and pin built-in VaultOS applications.</p>
            </div>

            <div class="vstore-search">
              <span class="vstore-search-ico">${getUiIconSvg('search', { size: 14 })}</span>
              <input type="text" id="store-search-input" placeholder="Search apps &amp; tools..." autocomplete="off">
            </div>
          </div>

          <div id="store-category-bar" class="vstore-cats">
            <button class="store-cat-pill active" data-cat="all">All Apps</button>
            <button class="store-cat-pill" data-cat="System">System</button>
            <button class="store-cat-pill" data-cat="Utility">Utilities</button>
            <button class="store-cat-pill" data-cat="Entertainment">Entertainment</button>
            <button class="store-cat-pill" data-cat="Social">Social</button>
            <button class="store-cat-pill" data-cat="Productivity">Productivity</button>
          </div>
        </div>

        <div id="store-grid" class="vstore-grid"></div>
      </div>
    `;

    const grid = containerEl.querySelector('#store-grid');
    const searchInput = containerEl.querySelector('#store-search-input');

    const renderGrid = () => {
      grid.replaceChildren();
      const allApps = appRegistry.getAllApps();

      const filtered = allApps.filter(app => {
        if (currentCategory !== 'all' && (app.category || '').toLowerCase() !== currentCategory.toLowerCase()) {
          return false;
        }
        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          const matchName = (app.name || '').toLowerCase().includes(q);
          const matchCat = (app.category || '').toLowerCase().includes(q);
          const desc = (APP_DESCRIPTIONS[app.id] || '').toLowerCase();
          if (!matchName && !matchCat && !desc.includes(q)) return false;
        }
        return true;
      });

      if (filtered.length === 0) {
        grid.innerHTML = `
          <div style="grid-column:1/-1; text-align:center; padding:64px 20px; color:#78788a;">
            <div style="display:flex;justify-content:center;margin-bottom:10px;opacity:0.7;">${getUiIconSvg('search', { size: 28 })}</div>
            <div style="font-size:14.5px; font-weight:600; color:#f4f4f7;">No matching applications found</div>
            <div style="font-size:12px; margin-top:4px;">Try another keyword or switch back to All Apps.</div>
          </div>
        `;
        return;
      }

      for (const app of filtered) {
        const isRunning = appRegistry.getRunningInstances(app.id).length > 0;
        const isDockPinned = TaskbarDock.isPinned(app.id);
        const desc = APP_DESCRIPTIONS[app.id] || 'Built-in VaultOS native application.';

        const card = document.createElement('div');
        card.className = 'vstore-card';

        card.innerHTML = `
          <div>
            <div class="vstore-card-head">
              <div style="width:44px; height:44px; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
                ${getAppIconSvg(app.id || app.icon, { size: 44, variant: 'tile' })}
              </div>
              <div style="flex:1; min-width:0;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                  <h4 class="vstore-card-name" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${app.name}</h4>
                  <span class="vstore-card-ver">v${app.version || '1.0'}</span>
                </div>
                <div class="vstore-meta-row">
                  <span>${app.category || 'Utility'}</span>
                  ${isRunning ? '<span class="vstore-running">Running</span>' : ''}
                </div>
              </div>
            </div>
            <p class="vstore-desc">${desc}</p>
          </div>

          <div class="vstore-footer">
            <button class="store-dock-pin-btn ${isDockPinned ? 'pinned' : ''}" data-id="${app.id}">
              ${isDockPinned ? `${getUiIconSvg('check', { size: 12 })}<span>Pinned in Dock</span>` : `${getUiIconSvg('pin', { size: 12 })}<span>Pin to Dock</span>`}
            </button>

            <button class="store-launch-btn" data-id="${app.id}">
              ${isRunning ? 'Focus' : `<span>Launch</span>${getUiIconSvg('external', { size: 12 })}`}
            </button>
          </div>
        `;

        card.querySelector('.store-launch-btn').addEventListener('click', () => {
          appRegistry.launch(app.id);
          renderGrid();
        });

        card.querySelector('.store-dock-pin-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          if (TaskbarDock.isPinned(app.id)) {
            TaskbarDock.unpinApp(app.id);
          } else {
            TaskbarDock.pinApp(app.id);
          }
          renderGrid();
        });

        grid.appendChild(card);
      }
    };

    containerEl.querySelectorAll('.store-cat-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        containerEl.querySelectorAll('.store-cat-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentCategory = btn.dataset.cat;
        renderGrid();
      });
    });

    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim();
      renderGrid();
    });

    renderGrid();
  }
};

export default AppManifest;
