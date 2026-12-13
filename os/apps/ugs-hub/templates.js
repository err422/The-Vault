import { getAppIconSvg } from '../../ui/IconRegistry.js';
import { UGS_DOC_URL, UGS_DISCORD_URL, UGS_REPO_URL } from './catalogService.js';

export const SVG_SEARCH = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
export const SVG_SHUFFLE = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>`;
export const SVG_STAR = (filled) => `<svg width="13" height="13" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
export const SVG_POPOUT = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;
export const SVG_BACK = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>`;
export const SVG_RELOAD = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>`;
export const SVG_FULLSCREEN = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;
export const SVG_MORE = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>`;

export const LETTERS = ['ALL', '#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')];

// ---------------------------------------------------------------------------
// 4. App Manifest & Mount Lifecycle
// ---------------------------------------------------------------------------


export function buildUgsShellHtml() {
  return `
      <div class="ugs-root">
        <header class="ugs-header">
          <div class="ugs-brand">
            ${getAppIconSvg('ugs-hub', { size: 28, variant: 'tile' })}
            <div>
              <div class="ugs-brand-title">UGS Hub</div>
              <div class="ugs-meta-line">
                <span id="ugs-count">Loading library...</span>
                <span aria-hidden="true">·</span>
                <span>by <button type="button" class="ugs-credit-trigger" id="ugs-credits-btn">UGS Community</button></span>
              </div>
            </div>
          </div>

          <div class="ugs-search-wrap">
            <span class="ugs-search-icon">${SVG_SEARCH}</span>
            <input type="text" id="ugs-search" class="ugs-search-input" placeholder="Search library... (press /)" autocomplete="off" spellcheck="false" />
            <button type="button" id="ugs-search-clear" class="ugs-search-clear" aria-label="Clear search">×</button>
          </div>

          <div class="ugs-toolbar-right">
            <div class="ugs-seg" role="tablist" aria-label="Library view">
              <button type="button" class="ugs-seg-btn active" data-view="all" role="tab" aria-selected="true">All</button>
              <button type="button" class="ugs-seg-btn" data-view="favorites" role="tab" aria-selected="false">Favorites</button>
              <button type="button" class="ugs-seg-btn" data-view="recent" role="tab" aria-selected="false">Recent</button>
            </div>
            <button type="button" class="ugs-btn" id="ugs-random-btn" title="Open a random item">
              ${SVG_SHUFFLE}
              <span>Random</span>
            </button>
          </div>
        </header>

        <nav class="ugs-alpha-bar" id="ugs-alpha-bar" aria-label="Filter by starting letter">
          ${LETTERS.map((l) => `<button type="button" class="ugs-alpha-btn ${l === 'ALL' ? 'active' : ''}" data-letter="${l}">${l === 'ALL' ? 'All' : l}</button>`).join('')}
        </nav>

        <div class="ugs-library" id="ugs-library">
          <div class="ugs-credit-strip">
            <span>Standalone HTML5 archive curated by the <strong>UGS Community</strong> &amp; streamed via jsDelivr.</span>
            <div class="ugs-credit-links">
              <a href="${UGS_DOC_URL}" target="_blank" rel="noopener noreferrer">Official UGS Doc</a>
              <a href="${UGS_DISCORD_URL}" target="_blank" rel="noopener noreferrer">Community Server</a>
              <a href="${UGS_REPO_URL}" target="_blank" rel="noopener noreferrer">GitHub Mirror</a>
            </div>
          </div>

          <div class="ugs-grid" id="ugs-grid"></div>
          <div class="ugs-state" id="ugs-state" hidden></div>
          <div class="ugs-load-more-wrap" id="ugs-load-more-wrap" hidden>
            <button type="button" class="ugs-btn" id="ugs-load-more-btn">Load More Items</button>
          </div>
        </div>

        <section class="ugs-player" id="ugs-player" aria-label="Applet viewer">
          <div class="ugs-player-bar">
            <div class="ugs-player-left">
              <button type="button" class="ugs-btn" id="ugs-back-btn">
                ${SVG_BACK}
                <span>Library</span>
              </button>
              <span class="ugs-player-title" id="ugs-player-title"></span>
            </div>
            <div class="ugs-player-actions">
              <button type="button" class="ugs-btn" id="ugs-player-fav" title="Toggle Favorite">
                ${SVG_STAR(false)}
                <span>Favorite</span>
              </button>
              <button type="button" class="ugs-btn" id="ugs-player-reload" title="Reload view">
                ${SVG_RELOAD}
                <span>Reload</span>
              </button>
              <button type="button" class="ugs-btn" id="ugs-player-fs" title="Fullscreen">
                ${SVG_FULLSCREEN}
                <span>Fullscreen</span>
              </button>
              <button type="button" class="ugs-btn ugs-btn--accent" id="ugs-player-popout" title="Open in a new tab">
                ${SVG_POPOUT}
                <span>Pop Out</span>
              </button>
              <div class="ugs-more-wrap">
                <button type="button" class="ugs-btn" id="ugs-player-more-btn" title="More actions" aria-label="More player actions" aria-haspopup="menu" aria-expanded="false">
                  ${SVG_MORE}
                </button>
                <div class="ugs-more-menu" id="ugs-player-more-menu" role="menu">
                  <button type="button" class="ugs-more-item" id="ugs-more-reload" role="menuitem">
                    ${SVG_RELOAD}
                    <span>Reload Applet</span>
                  </button>
                  <button type="button" class="ugs-more-item ugs-more-item--accent" id="ugs-more-popout" role="menuitem">
                    ${SVG_POPOUT}
                    <span>Pop Out in New Tab</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div class="ugs-player-stage" id="ugs-player-stage">
            <iframe
              id="ugs-player-iframe"
              class="ugs-player-iframe"
              sandbox="allow-scripts allow-forms allow-pointer-lock allow-modals allow-popups"
              allow="fullscreen; gamepad; autoplay"
              referrerpolicy="no-referrer"
              title="UGS Viewer"
            ></iframe>
            <div class="ugs-player-overlay" id="ugs-player-overlay"></div>
          </div>
        </section>

        <div class="ugs-modal-backdrop" id="ugs-credits-modal" role="dialog" aria-modal="true" aria-labelledby="ugs-credits-heading">
          <div class="ugs-modal">
            <h3 id="ugs-credits-heading">Credits &amp; Attribution</h3>
            <p>
              UGS Hub streams standalone HTML5 applets from the <strong>UGS</strong> community archive and the public <code>bubbls/ugs-singlefile</code> repository on jsDelivr. All rights to individual projects belong to their respective creators and publishers.
            </p>
            <div class="ugs-modal-links">
              <a href="${UGS_DOC_URL}" target="_blank" rel="noopener noreferrer">
                <span>UGS Community Index Doc</span>
                ${SVG_POPOUT}
              </a>
              <a href="${UGS_DISCORD_URL}" target="_blank" rel="noopener noreferrer">
                <span>UGS Community Discord</span>
                ${SVG_POPOUT}
              </a>
              <a href="${UGS_REPO_URL}" target="_blank" rel="noopener noreferrer">
                <span>bubbls/ugs-singlefile Archive</span>
                ${SVG_POPOUT}
              </a>
            </div>
            <div class="ugs-modal-footer">
              <button type="button" class="ugs-btn" id="ugs-credits-close">Close</button>
            </div>
          </div>
        </div>
      </div>
    `;
}
