import { getWebOriginLabel } from '../../core/WebEndpoints.js';
import { getAppIconSvg, getUiIconSvg } from '../../ui/IconRegistry.js';
import { getLoadingQuip } from '../../ui/LoadingQuips.js';
import { SEARCH_ENGINES, escapeHtml } from './constants.js';

export function buildBrowserShellHtml({ isIncognito, engine, BOOKMARKS, renderBmIcon, lockedToSecondary, defaultWebOrigin }) {
  return `
      <div class="browser-app-root${isIncognito ? ' is-incognito' : ''}">
        <!-- Tab Strip & Window Controls -->
        <div class="browser-tabs-bar os-window-titlebar">
          <div id="browser-mac-controls" style="height:100%; display:flex; align-items:center; gap:8px; padding-right:6px; flex:0 0 auto;">
            <button id="browser-mac-close" aria-label="Close window" title="Close"></button>
            <button id="browser-mac-min" aria-label="Minimize window" title="Minimize"></button>
            <button id="browser-mac-max" aria-label="Maximize window" title="Maximize"></button>
          </div>
          <div id="tab-headers-container" style="display:flex; align-items:flex-end; gap:4px; flex:0 1 auto; min-width:0; max-width:calc(100% - ${isIncognito ? '220px' : '120px'}); overflow-x:auto; scrollbar-width:none; height:100%;"></div>
          <button id="browser-add-tab-btn" class="browser-add-tab-btn" title="New tab (Alt+T)">+</button>
          ${isIncognito ? `<span class="vbr-incog-tag" id="browser-incognito-tag" title="Private browsing window — local history and Hub presence are paused">${getUiIconSvg('incognito', { size: 13 })}<span>Incognito</span></span>` : ''}
        </div>

        <!-- Navigation Bar -->
        <div class="browser-navigation-bar">
          <div style="display:flex; gap:4px; flex:0 0 auto;">
            <button id="browser-back-btn" class="browser-nav-icon-btn" title="Back">←</button>
            <button id="browser-fwd-btn" class="browser-nav-icon-btn" title="Forward">→</button>
            <button id="browser-reload-btn" class="browser-nav-icon-btn" title="Reload (Alt+R)">↻</button>
            <button id="browser-home-btn" class="browser-nav-icon-btn" title="Home">${getUiIconSvg('home', { size: 14 })}</button>
          </div>

          <!-- URL / Search Omnibox -->
          <div style="position:relative; flex:1 1 260px; min-width:0;">
            <input type="text" id="browser-url-input" class="browser-omnibox" placeholder="${isIncognito ? `Search privately with ${escapeHtml(engine.name)} or type a URL...` : `Search ${escapeHtml(engine.name)} or enter web address...`}">
            <span id="browser-ssl-icon" style="position:absolute; left:10px; top:50%; transform:translateY(-50%); display:inline-flex; align-items:center; justify-content:center; color:var(--vault-text-muted, #94a3b8); opacity:0.88;" title="Connection info">${getUiIconSvg('lock', { size: 13 })}</span>
            <button id="browser-url-clear" title="Clear address" style="display:none; position:absolute; right:8px; top:50%; transform:translateY(-50%); background:none; border:none; color:var(--vault-text-muted, #8f8fa3); cursor:pointer; font-size:14px; padding:0 4px;">×</button>
          </div>

          <!-- Standard Browser Actions -->
          <button id="browser-pin-btn" class="browser-util-btn" title="Pin this website to your desktop">${getUiIconSvg('pin', { size: 13 })}<span>Pin</span></button>
          <button id="browser-bell-btn" type="button" class="browser-util-btn" title="Bell Schedule extension" aria-expanded="false" style="font-variant-numeric:tabular-nums;">${getUiIconSvg('bell', { size: 13 })}<span>Bell</span></button>
          <button id="browser-devtools-btn" type="button" class="browser-util-btn" title="Developer Tools (Alt+Shift+I)" aria-pressed="false">${getUiIconSvg('code', { size: 13 })}<span>DevTools</span></button>
          <div class="vbr-more-wrap">
            <button id="browser-more-btn" type="button" class="browser-util-btn" aria-haspopup="menu" aria-expanded="false" title="Browser menu">
              <span style="font-size:15px; line-height:1; letter-spacing:1px;">⋮</span>
            </button>
            <div id="browser-more-menu" class="vbr-more-menu" role="menu" aria-label="Browser menu">
              <button type="button" class="vbr-menu-item" id="vbr-menu-newtab" role="menuitem">
                <span class="vbr-menu-item-left">${getUiIconSvg('plus', { size: 13 })}<span>New Tab</span></span>
                <span class="vbr-menu-meta">Alt+T</span>
              </button>
              <button type="button" class="vbr-menu-item" id="vbr-menu-incognito" role="menuitem">
                <span class="vbr-menu-item-left">${getUiIconSvg('incognito', { size: 13 })}<span>New Incognito Window</span></span>
                <span class="vbr-menu-meta">Alt+Shift+N</span>
              </button>
              <button type="button" class="vbr-menu-item" id="vbr-menu-popout" role="menuitem">
                <span class="vbr-menu-item-left">${getUiIconSvg('arrow-up-right', { size: 13 })}<span>Open in New Tab</span></span>
              </button>
              <div class="vbr-menu-sep"></div>
              <button type="button" class="vbr-menu-item" id="vbr-menu-compat" role="menuitem">
                <span class="vbr-menu-item-left">${getUiIconSvg('globe', { size: 13 })}<span>Compatibility View</span></span>
                <span class="vbr-menu-meta" id="vbr-menu-compat-state">ON</span>
              </button>
              <button type="button" class="vbr-menu-item" id="vbr-menu-server" role="menuitem" ${lockedToSecondary ? 'disabled' : ''}>
                <span class="vbr-menu-item-left">${getUiIconSvg('swap', { size: 13 })}<span>Web Server</span></span>
                <span class="vbr-menu-meta" id="vbr-menu-server-state">${lockedToSecondary ? 'Secondary (Locked)' : getWebOriginLabel(defaultWebOrigin)}</span>
              </button>
              <button type="button" class="vbr-menu-item" id="vbr-menu-devtools" role="menuitem">
                <span class="vbr-menu-item-left">${getUiIconSvg('code', { size: 13 })}<span>Developer Tools</span></span>
                <span class="vbr-menu-meta">Alt+Shift+I</span>
              </button>
              <div class="vbr-menu-sep"></div>
              <button type="button" class="vbr-menu-item" id="vbr-menu-shortcuts" role="menuitem">
                <span class="vbr-menu-item-left">${getUiIconSvg('keyboard', { size: 13 })}<span>Keyboard Shortcuts</span></span>
                <span class="vbr-menu-meta">Alt+/</span>
              </button>
              <button type="button" class="vbr-menu-item" id="vbr-menu-help" role="menuitem">
                <span class="vbr-menu-item-left">${getUiIconSvg('help', { size: 13 })}<span>Browser Guide</span></span>
              </button>
            </div>
          </div>
        </div>

        <!-- Bookmarks Bar -->
        <div class="browser-bookmarks-bar">
          ${BOOKMARKS.map(bm => `
            <button class="browser-bm-btn" data-url="${bm.url}">
              <span style="display:inline-flex;align-items:center;">${renderBmIcon(bm, 13)}</span>
              <span>${bm.name}</span>
            </button>
          `).join('')}
        </div>

        <!-- Progress Loading Indicator -->
        <div id="browser-loading-bar" style="position:absolute; top:84px; left:0; width:0%; height:2px; background:linear-gradient(90deg, var(--vault-accent-primary, #8b5cf6), var(--vault-accent-light, #a78bfa)); z-index:15; transition:width 200ms ease, opacity 200ms ease; opacity:0; pointer-events:none;"></div>

        <!-- Connection Notice Banner -->
        <div id="browser-status-banner" style="display:none; align-items:center; justify-content:space-between; gap:10px; padding:6px 14px; background:rgba(30, 41, 59, 0.94); color:#f8fafc; font-size:12px; z-index:14; position:relative; border-bottom:1px solid rgba(255,255,255,0.12);">
          <span style="display:inline-flex;align-items:center;gap:6px;">${getUiIconSvg('alert-triangle', { size: 14 })}<span id="status-banner-text">This page is taking longer than usual to respond.</span></span>
          <div style="display:flex; gap:6px;">
            <button id="status-btn-toggle" style="padding:3px 8px; border-radius:5px; border:none; background:#fff; color:#0f172a; font-weight:700; cursor:pointer;">Try Direct View</button>
            <button id="status-btn-popout" style="padding:3px 8px; border-radius:5px; border:1px solid rgba(255,255,255,0.35); background:transparent; color:#fff; cursor:pointer;">Open in New Tab</button>
            <button id="status-btn-retry" style="padding:3px 8px; border-radius:5px; border:1px solid rgba(255,255,255,0.35); background:transparent; color:#fff; cursor:pointer;">Reload</button>
            <button id="status-btn-dismiss" style="background:none; border:none; color:#fff; font-size:16px; cursor:pointer; padding:0 4px;">×</button>
          </div>
        </div>

        <!-- Browser View Area: Minimalist New Tab + per-tab iframes + Dockable DevTools -->
        <div id="browser-workspace" class="vdt-workspace">
        <div id="browser-viewport" style="flex:1; min-width:0; min-height:0; position:relative; overflow:hidden; background:var(--vault-bg-primary, #09090f);">
          <!-- Loading Quip Toast -->
          <div id="browser-quip-toast" class="browser-quip-toast" aria-live="polite">
            <span class="browser-quip-dot"></span>
            <span id="browser-quip-text">Loading web page...</span>
          </div>

          <!-- Compatibility Bridge Loading Screen (prevents cover flash during handshake) -->
          <div id="browser-bridge-loader" class="vbr-bridge-loader" aria-live="polite">
            <div class="vbr-bridge-ring" aria-hidden="true"></div>
            <div id="browser-bridge-title" class="vbr-bridge-title">Loading page...</div>
            <div id="browser-bridge-sub" class="vbr-bridge-sub">Connecting to page...</div>
          </div>

          <!-- New Tab Hero (Standard or Private Incognito) -->
          <div id="browser-home" class="vbr-home">
            <div class="vbr-home-inner">
              ${isIncognito ? `
                <div class="vbr-incog-emblem" aria-hidden="true">${getUiIconSvg('incognito', { size: 28 })}</div>
                <h2 class="vbr-incog-title">You are in Incognito</h2>
                <p id="vbr-quip" class="vbr-quip" role="button" tabindex="0" title="Click for a fresh quote"></p>

                <!-- Centered Private Search Bar + Engine Switcher -->
                <div class="vbr-search-wrap" style="margin-bottom:26px;">
                  <form id="home-search-form" class="vbr-search-form">
                    <button type="button" id="vbr-engine-btn" class="vbr-engine-btn" aria-haspopup="listbox" aria-expanded="false" title="Switch search engine">
                      <span id="vbr-engine-icon" style="display:inline-flex;align-items:center;">${getUiIconSvg(engine.icon, { size: 13 })}</span>
                      <span id="vbr-engine-label">${escapeHtml(engine.short)}</span>
                      <span class="vbr-engine-caret" aria-hidden="true">▾</span>
                    </button>
                    <input type="text" id="home-search-input" class="vbr-search-input" autocomplete="off" placeholder="Search privately with ${escapeHtml(engine.name)} or type a URL...">
                    <button type="submit" class="vbr-search-submit" aria-label="Search">
                      ${getUiIconSvg('search', { size: 14 })}
                    </button>
                  </form>
                  <div id="vbr-engine-menu" class="vbr-engine-menu" role="listbox" aria-label="Search engines"></div>
                </div>

                <!-- Private Mode Summary -->
                <div class="vbr-incog-grid">
                  <div class="vbr-incog-card">
                    <h3>VaultOS will not save</h3>
                    <ul>
                      <li>Recently Visited sites or closed-tab history</li>
                      <li>Your browsing activity on Vault Hub live presence</li>
                      <li>This window when Restore Open Windows runs</li>
                    </ul>
                  </div>
                  <div class="vbr-incog-card">
                    <h3>Active privacy defaults</h3>
                    <ul>
                      <li>Search starts on DuckDuckGo with temporary session settings</li>
                      <li>Engine picks stay temporary for this window only</li>
                      <li>Websites you sign into can still recognize your account</li>
                    </ul>
                  </div>
                </div>
              ` : `
                <div id="vbr-clock" class="vbr-clock">00:00</div>
                <div id="vbr-greeting" class="vbr-greeting"></div>
                <p id="vbr-quip" class="vbr-quip" role="button" tabindex="0" title="Click for a fresh quote"></p>

                <!-- Centered Search Bar + Engine Switcher -->
                <div class="vbr-search-wrap">
                  <form id="home-search-form" class="vbr-search-form">
                    <button type="button" id="vbr-engine-btn" class="vbr-engine-btn" aria-haspopup="listbox" aria-expanded="false" title="Switch search engine">
                      <span id="vbr-engine-icon" style="display:inline-flex;align-items:center;">${getUiIconSvg(engine.icon, { size: 13 })}</span>
                      <span id="vbr-engine-label">${escapeHtml(engine.short)}</span>
                      <span class="vbr-engine-caret" aria-hidden="true">▾</span>
                    </button>
                    <input type="text" id="home-search-input" class="vbr-search-input" autocomplete="off" placeholder="Search ${escapeHtml(engine.name)} or type a URL...">
                    <button type="submit" class="vbr-search-submit" aria-label="Search">
                      ${getUiIconSvg('search', { size: 14 })}
                    </button>
                  </form>
                  <div id="vbr-engine-menu" class="vbr-engine-menu" role="listbox" aria-label="Search engines"></div>
                </div>

                <!-- Editable Speed Dial -->
                <section class="vbr-section" aria-label="Speed Dial">
                  <div class="vbr-section-head">
                    <span class="vbr-section-label">Speed Dial</span>
                    <button type="button" id="vbr-dial-reset" class="vbr-text-btn" style="display:none;">Reset</button>
                  </div>
                  <div id="vbr-dial-grid" class="vbr-dial-grid"></div>
                </section>

                <!-- Recently Visited Strip (hidden when empty) -->
                <section id="vbr-recent-section" class="vbr-section" aria-label="Recently Visited" style="display:none; margin-bottom:0;">
                  <div class="vbr-section-head">
                    <span class="vbr-section-label">Recently Visited</span>
                    <button type="button" id="vbr-recent-clear" class="vbr-text-btn">Clear</button>
                  </div>
                  <div id="vbr-recent-row" class="vbr-recent-row"></div>
                </section>
              `}
            </div>
          </div>
        </div>
        </div>
      </div>
    `;
}
