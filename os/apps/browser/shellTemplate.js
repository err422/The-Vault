import { getWebOriginLabel } from '../../core/WebEndpoints.js';
import { getAppIconSvg, getUiIconSvg } from '../../ui/IconRegistry.js';
import { getLoadingQuip } from '../../ui/LoadingQuips.js';
import { SEARCH_ENGINES, escapeHtml, VBR_CLS } from './constants.js';

export function buildBrowserShellHtml({ isIncognito, engine, BOOKMARKS, renderBmIcon, lockedToSecondary, defaultWebOrigin }) {
  return `
      <div class="${VBR_CLS.root}${isIncognito ? ' is-incognito' : ''}">
        <!-- Tab Strip & Window Controls -->
        <div class="${VBR_CLS.tabsBar}">
          <div id="browser-mac-controls" class="${VBR_CLS.macControls}" style="height:100%; display:flex; align-items:center; gap:8px; padding-right:6px; flex:0 0 auto;">
            <button id="browser-mac-close" class="${VBR_CLS.macClose}" aria-label="Close window" title="Close"></button>
            <button id="browser-mac-min" class="${VBR_CLS.macMin}" aria-label="Minimize window" title="Minimize"></button>
            <button id="browser-mac-max" class="${VBR_CLS.macMax}" aria-label="Maximize window" title="Maximize"></button>
          </div>
          <div id="tab-headers-container" style="display:flex; align-items:flex-end; gap:4px; flex:0 1 auto; min-width:0; max-width:calc(100% - ${isIncognito ? '220px' : '120px'}); overflow-x:auto; scrollbar-width:none; height:100%;"></div>
          <button id="browser-add-tab-btn" class="${VBR_CLS.addTabBtn}" title="New tab (Alt+T)">+</button>
          ${isIncognito ? `<span class="${VBR_CLS.incogTag}" id="browser-incognito-tag" title="Private browsing window — local history and Hub presence are paused">${getUiIconSvg('incognito', { size: 13 })}<span>Incognito</span></span>` : ''}
        </div>

        <!-- Navigation Bar -->
        <div class="${VBR_CLS.navBar}">
          <div style="display:flex; gap:4px; flex:0 0 auto;">
            <button id="browser-back-btn" class="${VBR_CLS.navIconBtn}" title="Back">←</button>
            <button id="browser-fwd-btn" class="${VBR_CLS.navIconBtn}" title="Forward">→</button>
            <button id="browser-reload-btn" class="${VBR_CLS.navIconBtn}" title="Reload (Alt+R)">↻</button>
            <button id="browser-home-btn" class="${VBR_CLS.navIconBtn}" title="Home">${getUiIconSvg('home', { size: 14 })}</button>
          </div>

          <!-- URL / Search Omnibox -->
          <form id="browser-url-form" action="#" style="position:relative; flex:1 1 260px; min-width:0; margin:0;">
            <input type="text" id="browser-url-input" class="${VBR_CLS.omnibox}" enterkeyhint="go" inputmode="url" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${isIncognito ? `Search privately with ${escapeHtml(engine.name)} or type a URL...` : `Search ${escapeHtml(engine.name)} or enter web address...`}">
            <span id="browser-ssl-icon" style="position:absolute; left:10px; top:50%; transform:translateY(-50%); display:inline-flex; align-items:center; justify-content:center; color:var(--vault-text-muted, #94a3b8); opacity:0.88; pointer-events:none;" title="Connection info">${getUiIconSvg('lock', { size: 13 })}</span>
            <button type="button" id="browser-url-clear" title="Clear address" style="display:none; position:absolute; right:8px; top:50%; transform:translateY(-50%); background:none; border:none; color:var(--vault-text-muted, #8f8fa3); cursor:pointer; font-size:14px; padding:0 4px;">×</button>
          </form>

          <!-- Standard Browser Actions -->
          <button id="browser-pin-btn" class="${VBR_CLS.utilBtn}" title="Pin this website to your desktop">${getUiIconSvg('pin', { size: 13 })}<span>Pin</span></button>
          <button id="browser-bell-btn" type="button" class="${VBR_CLS.utilBtn}" title="Bell Schedule extension" aria-expanded="false" style="font-variant-numeric:tabular-nums;">${getUiIconSvg('bell', { size: 13 })}<span>Bell</span></button>
          <button id="browser-devtools-btn" type="button" class="${VBR_CLS.utilBtn}" title="Developer Tools (Alt+Shift+I)" aria-pressed="false">${getUiIconSvg('code', { size: 13 })}<span>DevTools</span></button>
          <div class="${VBR_CLS.moreWrap}">
            <button id="browser-more-btn" type="button" class="${VBR_CLS.utilBtn}" aria-haspopup="menu" aria-expanded="false" title="Browser menu">
              <span style="font-size:15px; line-height:1; letter-spacing:1px;">⋮</span>
            </button>
            <div id="browser-more-menu" class="${VBR_CLS.moreMenu}" role="menu" aria-label="Browser menu">
              <button type="button" class="${VBR_CLS.menuItem}" id="vbr-menu-newtab" role="menuitem">
                <span class="${VBR_CLS.menuItemLeft}">${getUiIconSvg('plus', { size: 13 })}<span>New Tab</span></span>
                <span class="${VBR_CLS.menuMeta}">Alt+T</span>
              </button>
              <button type="button" class="${VBR_CLS.menuItem}" id="vbr-menu-incognito" role="menuitem">
                <span class="${VBR_CLS.menuItemLeft}">${getUiIconSvg('incognito', { size: 13 })}<span>New Incognito Window</span></span>
                <span class="${VBR_CLS.menuMeta}">Alt+Shift+N</span>
              </button>
              <button type="button" class="${VBR_CLS.menuItem}" id="vbr-menu-popout" role="menuitem">
                <span class="${VBR_CLS.menuItemLeft}">${getUiIconSvg('arrow-up-right', { size: 13 })}<span>Open in New Tab</span></span>
              </button>
              <div class="${VBR_CLS.menuSep}"></div>
              <button type="button" class="${VBR_CLS.menuItem}" id="vbr-menu-compat" role="menuitem">
                <span class="${VBR_CLS.menuItemLeft}">${getUiIconSvg('globe', { size: 13 })}<span>Compatibility View</span></span>
                <span class="${VBR_CLS.menuMeta}" id="vbr-menu-compat-state">ON</span>
              </button>
              <button type="button" class="${VBR_CLS.menuItem}" id="vbr-menu-server" role="menuitem" ${lockedToSecondary ? 'disabled' : ''}>
                <span class="${VBR_CLS.menuItemLeft}">${getUiIconSvg('swap', { size: 13 })}<span>Web Server</span></span>
                <span class="${VBR_CLS.menuMeta}" id="vbr-menu-server-state">${lockedToSecondary ? 'Secondary (Locked)' : getWebOriginLabel(defaultWebOrigin)}</span>
              </button>
              <button type="button" class="${VBR_CLS.menuItem}" id="vbr-menu-devtools" role="menuitem">
                <span class="${VBR_CLS.menuItemLeft}">${getUiIconSvg('code', { size: 13 })}<span>Developer Tools</span></span>
                <span class="${VBR_CLS.menuMeta}">Alt+Shift+I</span>
              </button>
              <div class="${VBR_CLS.menuSep}"></div>
              <button type="button" class="${VBR_CLS.menuItem}" id="vbr-menu-shortcuts" role="menuitem">
                <span class="${VBR_CLS.menuItemLeft}">${getUiIconSvg('keyboard', { size: 13 })}<span>Keyboard Shortcuts</span></span>
                <span class="${VBR_CLS.menuMeta}">Alt+/</span>
              </button>
              <button type="button" class="${VBR_CLS.menuItem}" id="vbr-menu-help" role="menuitem">
                <span class="${VBR_CLS.menuItemLeft}">${getUiIconSvg('help', { size: 13 })}<span>Browser Guide</span></span>
              </button>
            </div>
          </div>
        </div>

        <!-- Bookmarks Bar -->
        <div class="${VBR_CLS.bookmarksBar}">
          ${BOOKMARKS.map(bm => `
            <button class="${VBR_CLS.bmBtn}" data-url="${bm.url}">
              <span style="display:inline-flex;align-items:center;">${renderBmIcon(bm, 13)}</span>
              <span>${bm.name}</span>
            </button>
          `).join('')}
        </div>

        <!-- Connection Notice Banner -->
        <div id="browser-status-banner" style="display:none; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; padding:7px 12px; background:rgba(30, 41, 59, 0.96); color:#f8fafc; font-size:12px; z-index:14; position:relative; border-bottom:1px solid rgba(255,255,255,0.12);">
          <span style="display:inline-flex;align-items:center;gap:6px;min-width:0;flex:1 1 180px;">${getUiIconSvg('alert-triangle', { size: 14 })}<span id="status-banner-text">This page is taking longer than usual to respond.</span></span>
          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
            <button type="button" id="status-btn-toggle" style="padding:4px 9px; border-radius:6px; border:none; background:#fff; color:#0f172a; font-weight:700; cursor:pointer;">Try Direct View</button>
            <button type="button" id="status-btn-popout" style="padding:4px 9px; border-radius:6px; border:1px solid rgba(255,255,255,0.35); background:transparent; color:#fff; cursor:pointer;">Open in New Tab</button>
            <button type="button" id="status-btn-retry" style="padding:4px 9px; border-radius:6px; border:1px solid rgba(255,255,255,0.35); background:transparent; color:#fff; cursor:pointer;">Reload</button>
            <button type="button" id="status-btn-dismiss" style="background:none; border:none; color:#fff; font-size:16px; cursor:pointer; padding:0 4px;">×</button>
          </div>
        </div>

        <!-- Browser View Area: Minimalist New Tab + per-tab iframes + Dockable DevTools -->
        <div id="browser-workspace" class="vdt-workspace group/vdt flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden relative [&.dock-right]:flex-row">
        <div id="browser-viewport" style="flex:1; min-width:0; min-height:0; position:relative; overflow:hidden; background:var(--vault-bg-primary, #09090f);">
          <!-- Progress Loading Indicator (anchored to top of viewport across all screen widths) -->
          <div id="browser-loading-bar" style="position:absolute; top:0; left:0; width:0%; height:2px; background:linear-gradient(90deg, var(--vault-accent-primary, #8b5cf6), var(--vault-accent-light, #a78bfa)); z-index:18; transition:width 200ms ease, opacity 200ms ease; opacity:0; pointer-events:none;"></div>

          <!-- Loading Quip Toast -->
          <div id="browser-quip-toast" class="${VBR_CLS.quipToast}" aria-live="polite">
            <span class="${VBR_CLS.quipDot}"></span>
            <span id="browser-quip-text">Loading web page...</span>
          </div>

          <!-- Compatibility Bridge Loading Screen (prevents cover flash during handshake) -->
          <div id="browser-bridge-loader" class="${VBR_CLS.bridgeLoader}" aria-live="polite">
            <div class="${VBR_CLS.bridgeRing}" aria-hidden="true"></div>
            <div id="browser-bridge-title" class="${VBR_CLS.bridgeTitle}">Loading page...</div>
            <div id="browser-bridge-sub" class="${VBR_CLS.bridgeSub}">Connecting to page...</div>
          </div>

          <!-- New Tab Hero (Standard or Private Incognito) -->
          <div id="browser-home" class="${VBR_CLS.home}">
            <div class="${VBR_CLS.homeInner}">
              ${isIncognito ? `
                <div class="${VBR_CLS.incogEmblem}" aria-hidden="true">${getUiIconSvg('incognito', { size: 28 })}</div>
                <h2 class="${VBR_CLS.incogTitle}">You are in Incognito</h2>
                <p id="vbr-quip" class="${VBR_CLS.quip}" role="button" tabindex="0" title="Click for a fresh quote"></p>

                <!-- Centered Private Search Bar + Engine Switcher -->
                <div class="${VBR_CLS.searchWrap}" style="margin-bottom:26px;">
                  <form id="home-search-form" class="${VBR_CLS.searchForm}">
                    <button type="button" id="vbr-engine-btn" class="${VBR_CLS.engineBtn}" aria-haspopup="listbox" aria-expanded="false" title="Switch search engine">
                      <span id="vbr-engine-icon" style="display:inline-flex;align-items:center;">${getUiIconSvg(engine.icon, { size: 13 })}</span>
                      <span id="vbr-engine-label">${escapeHtml(engine.short)}</span>
                      <span class="${VBR_CLS.engineCaret}" aria-hidden="true">▾</span>
                    </button>
                    <input type="text" id="home-search-input" class="${VBR_CLS.searchInput}" enterkeyhint="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Search privately with ${escapeHtml(engine.name)} or type a URL...">
                    <button type="submit" class="${VBR_CLS.searchSubmit}" aria-label="Search">
                      ${getUiIconSvg('search', { size: 14 })}
                    </button>
                  </form>
                  <div id="vbr-engine-menu" class="${VBR_CLS.engineMenu}" role="listbox" aria-label="Search engines"></div>
                </div>

                <!-- Private Mode Summary -->
                <div class="${VBR_CLS.incogGrid}">
                  <div class="${VBR_CLS.incogCard}">
                    <h3 class="${VBR_CLS.incogCardH3}">VaultOS will not save</h3>
                    <ul class="${VBR_CLS.incogCardUl}">
                      <li>Recently Visited sites or closed-tab history</li>
                      <li>Your browsing activity on Vault Hub live presence</li>
                      <li>This window when Restore Open Windows runs</li>
                    </ul>
                  </div>
                  <div class="${VBR_CLS.incogCard}">
                    <h3 class="${VBR_CLS.incogCardH3}">Active privacy defaults</h3>
                    <ul class="${VBR_CLS.incogCardUl}">
                      <li>Search starts on DuckDuckGo with temporary session settings</li>
                      <li>Engine picks stay temporary for this window only</li>
                      <li>Websites you sign into can still recognize your account</li>
                    </ul>
                  </div>
                </div>
              ` : `
                <div id="vbr-clock" class="${VBR_CLS.clock}">00:00</div>
                <div id="vbr-greeting" class="${VBR_CLS.greeting}"></div>
                <p id="vbr-quip" class="${VBR_CLS.quip}" role="button" tabindex="0" title="Click for a fresh quote"></p>

                <!-- Centered Search Bar + Engine Switcher -->
                <div class="${VBR_CLS.searchWrap}">
                  <form id="home-search-form" class="${VBR_CLS.searchForm}">
                    <button type="button" id="vbr-engine-btn" class="${VBR_CLS.engineBtn}" aria-haspopup="listbox" aria-expanded="false" title="Switch search engine">
                      <span id="vbr-engine-icon" style="display:inline-flex;align-items:center;">${getUiIconSvg(engine.icon, { size: 13 })}</span>
                      <span id="vbr-engine-label">${escapeHtml(engine.short)}</span>
                      <span class="${VBR_CLS.engineCaret}" aria-hidden="true">▾</span>
                    </button>
                    <input type="text" id="home-search-input" class="${VBR_CLS.searchInput}" enterkeyhint="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Search ${escapeHtml(engine.name)} or type a URL...">
                    <button type="submit" class="${VBR_CLS.searchSubmit}" aria-label="Search">
                      ${getUiIconSvg('search', { size: 14 })}
                    </button>
                  </form>
                  <div id="vbr-engine-menu" class="${VBR_CLS.engineMenu}" role="listbox" aria-label="Search engines"></div>
                </div>

                <!-- Editable Speed Dial -->
                <section class="${VBR_CLS.section}" aria-label="Speed Dial">
                  <div class="${VBR_CLS.sectionHead}">
                    <span class="${VBR_CLS.sectionLabel}">Speed Dial</span>
                    <button type="button" id="vbr-dial-reset" class="${VBR_CLS.textBtn}" style="display:none;">Reset</button>
                  </div>
                  <div id="vbr-dial-grid" class="${VBR_CLS.dialGrid}"></div>
                </section>

                <!-- Recently Visited Strip (hidden when empty) -->
                <section id="vbr-recent-section" class="${VBR_CLS.section}" aria-label="Recently Visited" style="display:none; margin-bottom:0;">
                  <div class="${VBR_CLS.sectionHead}">
                    <span class="${VBR_CLS.sectionLabel}">Recently Visited</span>
                    <button type="button" id="vbr-recent-clear" class="${VBR_CLS.textBtn}">Clear</button>
                  </div>
                  <div id="vbr-recent-row" class="${VBR_CLS.recentRow}"></div>
                </section>
              `}
            </div>
          </div>
        </div>
        </div>
      </div>
    `;
}
