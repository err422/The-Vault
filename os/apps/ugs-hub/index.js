/**
 * ============================================================================
 *  UgsHubApp.js — UGS Hub (Standalone HTML5 Archive Library for VaultOS)
 * ============================================================================
 *
 *  Dedicated VaultOS app giving credit to the UGS community & public
 *  single-file HTML5 archive on jsDelivr (~2,956 standalone web applets).
 *
 *  Features:
 *   - Live jsDelivr catalog sync with session cache (zero eval / safe JSON parse)
 *   - Smart title formatter (cleans concatenated lowercase IDs into Title Case)
 *   - Instant search (`/` shortcut), A–Z / # letter filter, Favorites & Recent
 *   - In-window sandboxed viewer (`iframe.srcdoc` without `allow-same-origin`,
 *     with safe in-memory Storage polyfill) + Fullscreen + Pop-Out to new tab
 *   - Dedicated Attribution modal linking to the UGS community resources
 * ============================================================================
 */

import { getAppIconSvg } from '../../ui/IconRegistry.js';
import { mountFocusEscapeStrip } from '../../core/ShortcutManager.js';
import Store from '../../core/Store.js';
import activityTracker from '../../services/ActivityTracker.js';

import { formatUgsTitle } from './titleFormatter.js';
import {
  STORAGE_FAVS_KEY,
  STORAGE_RECENT_KEY,
  BATCH_SIZE,
  MAX_RECENT,
  BLANK_TARGET,
  mountedCleanup,
  htmlCache,
  readStoredIds,
  writeStoredIds,
  getLetterBucket,
  hashHue,
  getMonogram,
  escapeHtml,
  fetchUgsCatalog,
  fetchGameHtml,
  wrapHtmlForSandboxedFrame,
  loadUgsPerfBoost,
  saveUgsPerfBoost,
} from './catalogService.js';
import {
  SVG_SEARCH,
  SVG_SHUFFLE,
  SVG_STAR,
  SVG_POPOUT,
  SVG_BACK,
  SVG_RELOAD,
  SVG_FULLSCREEN,
  SVG_MORE,
  LETTERS,
  UGS_CLS,
  buildUgsShellHtml,
} from './templates.js';

export { formatUgsTitle };

const UgsHubApp = {
  id: 'ugs-hub',
  name: 'UGS Hub',
  icon: 'ugs-hub',
  category: 'Web Apps',
  description: 'Browse and open nearly 3,000 standalone HTML5 web applets from the UGS community archive.',
  defaultSize: { width: 1060, height: 700 },
  minSize: { width: 640, height: 440 },
  singleton: true,

  mount(containerEl, context = {}) {
    const instanceId = context?.instanceId || containerEl.closest('.vault-window')?.dataset?.instanceId || 'ugs-hub';
    const cleanups = [];
    let catalog = [];
    let filtered = [];
    let renderedCount = 0;
    let activeView = 'all'; // 'all' | 'favorites' | 'recent'
    let activeLetter = 'ALL';
    let searchQuery = '';
    let activeGame = null;
    let activeGameHtml = '';
    let loadSeq = 0;
    let favSet = new Set(readStoredIds(STORAGE_FAVS_KEY));
    let recentIds = readStoredIds(STORAGE_RECENT_KEY);

    containerEl.innerHTML = buildUgsShellHtml();

    const countEl = containerEl.querySelector('#ugs-count');
    const searchInput = containerEl.querySelector('#ugs-search');
    const searchClear = containerEl.querySelector('#ugs-search-clear');
    const alphaBar = containerEl.querySelector('#ugs-alpha-bar');
    const libraryEl = containerEl.querySelector('#ugs-library');
    const gridEl = containerEl.querySelector('#ugs-grid');
    const stateEl = containerEl.querySelector('#ugs-state');
    const loadMoreWrap = containerEl.querySelector('#ugs-load-more-wrap');
    const loadMoreBtn = containerEl.querySelector('#ugs-load-more-btn');
    const randomBtn = containerEl.querySelector('#ugs-random-btn');
    const creditsBtn = containerEl.querySelector('#ugs-credits-btn');
    const creditsModal = containerEl.querySelector('#ugs-credits-modal');
    const creditsClose = containerEl.querySelector('#ugs-credits-close');
    const viewButtons = Array.from(containerEl.querySelectorAll('.ugs-seg-btn[data-view]'));
    const alphaButtons = Array.from(alphaBar.querySelectorAll('.ugs-alpha-btn[data-letter]'));

    const playerEl = containerEl.querySelector('#ugs-player');
    const playerTitleEl = containerEl.querySelector('#ugs-player-title');
    const playerStageEl = containerEl.querySelector('#ugs-player-stage');
    const playerIframe = containerEl.querySelector('#ugs-player-iframe');
    const playerOverlay = containerEl.querySelector('#ugs-player-overlay');
    const backBtn = containerEl.querySelector('#ugs-back-btn');
    const playerFavBtn = containerEl.querySelector('#ugs-player-fav');
    const playerBoostBtn = containerEl.querySelector('#ugs-player-boost');
    const playerReloadBtn = containerEl.querySelector('#ugs-player-reload');
    const playerFsBtn = containerEl.querySelector('#ugs-player-fs');
    const playerPopoutBtn = containerEl.querySelector('#ugs-player-popout');
    const playerMoreBtn = containerEl.querySelector('#ugs-player-more-btn');
    const playerMoreMenu = containerEl.querySelector('#ugs-player-more-menu');
    const moreReloadBtn = containerEl.querySelector('#ugs-more-reload');
    const morePopoutBtn = containerEl.querySelector('#ugs-more-popout');

    function updateCountLabel() {
      if (!catalog.length) return;
      const total = catalog.length.toLocaleString();
      if (filtered.length === catalog.length && activeView === 'all' && activeLetter === 'ALL' && !searchQuery) {
        countEl.textContent = `${total} items`;
      } else {
        countEl.textContent = `${filtered.length.toLocaleString()} of ${total} items`;
      }
    }

    function updateAlphaAvailability() {
      const counts = Object.create(null);
      for (const item of catalog) {
        counts[item.letter] = (counts[item.letter] || 0) + 1;
      }
      for (const btn of alphaButtons) {
        const l = btn.dataset.letter;
        btn.classList.toggle('active', l === activeLetter);
        if (l !== 'ALL') {
          btn.disabled = !counts[l];
          btn.title = counts[l] ? `${l} (${counts[l]})` : `${l} (0)`;
        }
      }
    }

    function recordRecent(gameId) {
      recentIds = [gameId, ...recentIds.filter((id) => id !== gameId)].slice(0, MAX_RECENT);
      writeStoredIds(STORAGE_RECENT_KEY, recentIds);
    }

    function toggleFavorite(gameId) {
      if (favSet.has(gameId)) {
        favSet.delete(gameId);
      } else {
        favSet.add(gameId);
      }
      writeStoredIds(STORAGE_FAVS_KEY, Array.from(favSet));
      syncPlayerFavButton();
      // Update any rendered card star button
      const cardStar = gridEl.querySelector(`[data-fav-id="${CSS.escape(gameId)}"]`);
      if (cardStar) {
        const isFav = favSet.has(gameId);
        cardStar.classList.toggle('is-fav', isFav);
        cardStar.innerHTML = SVG_STAR(isFav);
        cardStar.setAttribute('aria-pressed', String(isFav));
      }
      if (activeView === 'favorites') {
        applyFilters();
      }
    }

    function syncPlayerFavButton() {
      if (!activeGame) return;
      const isFav = favSet.has(activeGame.id);
      playerFavBtn.innerHTML = `${SVG_STAR(isFav)}<span>${isFav ? 'Favorited' : 'Favorite'}</span>`;
      playerFavBtn.style.color = isFav ? '#fbbf24' : '';
    }

    function createCardEl(item) {
      const card = document.createElement('div');
      card.className = UGS_CLS.card;
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.dataset.gameId = item.id;

      const badge = document.createElement('div');
      badge.className = UGS_CLS.cardBadge;
      badge.textContent = getMonogram(item.title);
      badge.style.background = `hsla(${item.hue}, 58%, 42%, 0.22)`;
      badge.style.color = `hsl(${item.hue}, 82%, 82%)`;

      const info = document.createElement('div');
      info.className = UGS_CLS.cardInfo;
      const titleEl = document.createElement('div');
      titleEl.className = UGS_CLS.cardTitle;
      titleEl.textContent = item.title;
      titleEl.title = item.title;
      const subEl = document.createElement('div');
      subEl.className = UGS_CLS.cardSub;
      subEl.textContent = item.id.replace(/^cl/i, '');
      info.append(titleEl, subEl);

      const actions = document.createElement('div');
      actions.className = UGS_CLS.cardActions;

      const isFav = favSet.has(item.id);
      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = `${UGS_CLS.iconBtn}${isFav ? ' is-fav' : ''}`;
      favBtn.dataset.favId = item.id;
      favBtn.title = isFav ? 'Remove from Favorites' : 'Add to Favorites';
      favBtn.setAttribute('aria-label', favBtn.title);
      favBtn.setAttribute('aria-pressed', String(isFav));
      favBtn.innerHTML = SVG_STAR(isFav);
      favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavorite(item.id);
      });

      const popBtn = document.createElement('button');
      popBtn.type = 'button';
      popBtn.className = UGS_CLS.iconBtn;
      popBtn.title = 'Open in new tab';
      popBtn.setAttribute('aria-label', `Open ${item.title} in new tab`);
      popBtn.innerHTML = SVG_POPOUT;
      popBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        popOutGame(item);
      });

      actions.append(favBtn, popBtn);
      card.append(badge, info, actions);

      card.addEventListener('click', () => openGameInWindow(item));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openGameInWindow(item);
        }
      });

      return card;
    }

    function renderNextBatch() {
      const slice = filtered.slice(renderedCount, renderedCount + BATCH_SIZE);
      if (!slice.length) {
        loadMoreWrap.hidden = true;
        return;
      }
      const frag = document.createDocumentFragment();
      for (const item of slice) {
        frag.appendChild(createCardEl(item));
      }
      gridEl.appendChild(frag);
      renderedCount += slice.length;
      const remaining = filtered.length - renderedCount;
      if (remaining > 0) {
        loadMoreWrap.hidden = false;
        loadMoreBtn.textContent = `Load More (${remaining.toLocaleString()} remaining)`;
      } else {
        loadMoreWrap.hidden = true;
      }
    }

    function showEmptyState(title, message, actionLabel, onAction) {
      gridEl.innerHTML = '';
      loadMoreWrap.hidden = true;
      stateEl.hidden = false;
      stateEl.innerHTML = '';
      const h = document.createElement('h3');
      h.textContent = title;
      const p = document.createElement('p');
      p.textContent = message;
      stateEl.append(h, p);
      if (actionLabel && typeof onAction === 'function') {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = UGS_CLS.btn;
        btn.textContent = actionLabel;
        btn.addEventListener('click', onAction);
        stateEl.appendChild(btn);
      }
    }

    function applyFilters() {
      const q = searchQuery.trim().toLowerCase();
      let source = catalog;

      if (activeView === 'favorites') {
        source = catalog.filter((item) => favSet.has(item.id));
      } else if (activeView === 'recent') {
        const byId = new Map(catalog.map((item) => [item.id, item]));
        source = recentIds.map((id) => byId.get(id)).filter(Boolean);
      }

      if (activeLetter !== 'ALL') {
        source = source.filter((item) => item.letter === activeLetter);
      }

      if (q) {
        const terms = q.split(/\s+/).filter(Boolean);
        source = source.filter((item) => terms.every((t) => item.searchKey.includes(t)));
      }

      filtered = source;
      renderedCount = 0;
      gridEl.innerHTML = '';
      libraryEl.scrollTop = 0;
      updateCountLabel();

      if (!filtered.length) {
        if (activeView === 'favorites' && !q) {
          showEmptyState(
            'No favorites pinned yet',
            'Click the star on any item card to pin it here for quick access.',
            'Browse All Items',
            () => setView('all')
          );
        } else if (activeView === 'recent' && !q) {
          showEmptyState(
            'Nothing opened yet',
            'Items you open in UGS Hub will show up here for quick access.',
            'Open a Random Item',
            () => launchRandomGame()
          );
        } else {
          showEmptyState(
            'No matching items',
            'Try a shorter search term or reset your active letter filter.',
            'Clear Filters',
            () => {
              searchQuery = '';
              searchInput.value = '';
              searchClear.classList.remove('visible');
              activeLetter = 'ALL';
              updateAlphaAvailability();
              applyFilters();
            }
          );
        }
        return;
      }

      stateEl.hidden = true;
      renderNextBatch();
    }

    function setView(view) {
      activeView = view;
      viewButtons.forEach((btn) => {
        const on = btn.dataset.view === view;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-selected', String(on));
      });
      applyFilters();
    }

    function showPlayerOverlay(mode, message) {
      playerOverlay.classList.add('visible');
      playerOverlay.innerHTML = '';
      if (mode === 'loading') {
        const spin = document.createElement('div');
        spin.className = UGS_CLS.spinner;
        const label = document.createElement('div');
        label.style.cssText = 'font-size:13.5px;color:#d4d5e2;';
        label.textContent = message || 'Loading item from jsDelivr...';
        playerOverlay.append(spin, label);
      } else {
        const h = document.createElement('h3');
        h.style.cssText = 'margin:0;font-size:15px;color:#fca5a5;';
        h.textContent = 'Could not load this item';
        const p = document.createElement('p');
        p.style.cssText = 'margin:0;max-width:420px;font-size:12.5px;color:#a8a9bc;line-height:1.5;';
        p.textContent = message || 'The file could not be fetched from jsDelivr.';
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:10px;margin-top:6px;';
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = UGS_CLS.btn;
        retry.textContent = 'Retry';
        retry.addEventListener('click', () => {
          if (activeGame) openGameInWindow(activeGame, true);
        });
        const pop = document.createElement('button');
        pop.type = 'button';
        pop.className = UGS_CLS.btnAccent;
        pop.textContent = 'Try Pop Out';
        pop.addEventListener('click', () => {
          if (activeGame) popOutGame(activeGame);
        });
        row.append(retry, pop);
        playerOverlay.append(h, p, row);
      }
    }

    function hidePlayerOverlay() {
      playerOverlay.classList.remove('visible');
    }

    let perfBoost = loadUgsPerfBoost();

    const syncBoostBtn = () => {
      if (!playerBoostBtn) return;
      const span = playerBoostBtn.querySelector('span');
      if (span) span.textContent = perfBoost ? 'Boost: On' : 'Boost: Off';
      playerBoostBtn.style.borderColor = perfBoost ? 'rgba(16, 185, 129, 0.5)' : '';
      playerBoostBtn.style.color = perfBoost ? '#34d399' : '';
      playerBoostBtn.setAttribute('aria-pressed', String(perfBoost));
    };
    syncBoostBtn();

    playerBoostBtn?.addEventListener('click', () => {
      perfBoost = !perfBoost;
      saveUgsPerfBoost(perfBoost);
      syncBoostBtn();
      if (activeGame && activeGameHtml) {
        playerIframe.srcdoc = wrapHtmlForSandboxedFrame(activeGameHtml, { perfBoost });
      }
    });

    const setGameGpuActive = (active) => {
      document.body.classList.toggle('os-game-active', Boolean(active));
      Store.emit('window:stateChanged', { source: 'ugs-player', gameActive: Boolean(active) });
    };

    const postIframePause = (paused) => {
      try {
        playerIframe.contentWindow?.postMessage({ type: 'vault:ugs-pause', paused: Boolean(paused) }, '*');
      } catch {}
    };

    const unsubMin = Store.on('window:minimized', (w) => {
      if (w?.instanceId === instanceId && activeGame) {
        setGameGpuActive(false);
        postIframePause(true);
      }
    });
    const unsubRest = Store.on('window:restored', (w) => {
      if (w?.instanceId === instanceId && activeGame) {
        setGameGpuActive(true);
        postIframePause(false);
      }
    });
    const onVisChange = () => {
      if (activeGame) postIframePause(document.hidden);
    };
    document.addEventListener('visibilitychange', onVisChange);
    cleanups.push(() => {
      unsubMin?.();
      unsubRest?.();
      document.removeEventListener('visibilitychange', onVisChange);
      setGameGpuActive(false);
    });

    async function openGameInWindow(item, bypassCache = false) {
      const seq = ++loadSeq;
      activeGame = item;
      activeGameHtml = '';
      recordRecent(item.id);
      playerTitleEl.textContent = item.title;
      syncPlayerFavButton();
      playerEl.classList.add('active');
      playerIframe.removeAttribute('srcdoc');
      setGameGpuActive(true);
      showPlayerOverlay('loading', `Loading ${item.title}...`);

      try {
        if (bypassCache) htmlCache.delete(item.id);
        const html = await fetchGameHtml(item.id, { bypassCache });
        if (seq !== loadSeq || !activeGame || activeGame.id !== item.id) return;
        activeGameHtml = html;
        playerIframe.srcdoc = wrapHtmlForSandboxedFrame(html, { perfBoost });
        hidePlayerOverlay();
        activityTracker.setWindowActivity(instanceId, {
          url: `https://cdn.jsdelivr.net/gh/bubbls/ugs-singlefile@main/${encodeURIComponent(item.id)}`,
          title: item.title,
          source: 'game',
        });
      } catch (err) {
        if (seq !== loadSeq) return;
        setGameGpuActive(false);
        showPlayerOverlay('error', err?.message || String(err));
      }
    }

    function closePlayer() {
      loadSeq++;
      activeGame = null;
      activeGameHtml = '';
      playerEl.classList.remove('active');
      playerIframe.srcdoc = '';
      setGameGpuActive(false);
      hidePlayerOverlay();
      activityTracker.clearWindowActivity(instanceId);
      if (activeView === 'recent') {
        applyFilters();
      }
    }

    // Open blank tab synchronously inside the click handler so popup blockers never stop it.
    function popOutGame(item, preloadedHtml = '') {
      recordRecent(item.id);
      let win = null;
      try {
        win = window.open(BLANK_TARGET, '_blank');
      } catch {
        win = null;
      }
      if (!win || win.closed) {
        // Fallback: open inside the UGS Hub window if popups are blocked
        openGameInWindow(item);
        return;
      }

      const writeGame = (html) => {
        try {
          win.document.open();
          win.document.write(html);
          win.document.close();
          if (item.title && (!win.document.title || win.document.title === BLANK_TARGET)) {
            win.document.title = item.title;
          }
          win.focus();
        } catch {}
      };

      const cached = preloadedHtml || htmlCache.get(item.id);
      if (cached) {
        writeGame(cached);
        return;
      }

      try {
        win.document.open();
        win.document.write(`<!DOCTYPE html><html><head><title>${escapeHtml(item.title)}</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#09090f;color:#e4e4ee;font-family:system-ui,sans-serif;font-size:14px;}</style></head><body>Loading ${escapeHtml(item.title)} from UGS archive...</body></html>`);
        win.document.close();
      } catch {}

      fetchGameHtml(item.id)
        .then((html) => {
          if (!win.closed) writeGame(html);
        })
        .catch((err) => {
          if (!win.closed) {
            try {
              win.document.body.textContent = `Could not load ${item.title}: ${err?.message || err}`;
            } catch {}
          }
        });
    }

    function launchRandomGame() {
      const pool = filtered.length ? filtered : catalog;
      if (!pool.length) return;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      openGameInWindow(pick);
    }

    // Bind UI events
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      searchClear.classList.toggle('visible', searchQuery.length > 0);
      applyFilters();
    });

    searchClear.addEventListener('click', () => {
      searchQuery = '';
      searchInput.value = '';
      searchClear.classList.remove('visible');
      applyFilters();
      searchInput.focus();
    });

    viewButtons.forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    });

    alphaButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        activeLetter = btn.dataset.letter;
        updateAlphaAvailability();
        applyFilters();
      });
    });

    loadMoreBtn.addEventListener('click', renderNextBatch);
    randomBtn.addEventListener('click', launchRandomGame);

    backBtn.addEventListener('click', closePlayer);
    playerFavBtn.addEventListener('click', () => {
      if (activeGame) toggleFavorite(activeGame.id);
    });
    playerReloadBtn.addEventListener('click', () => {
      if (activeGame) openGameInWindow(activeGame, true);
    });
    playerFsBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        playerStageEl.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
    playerPopoutBtn.addEventListener('click', () => {
      if (activeGame) popOutGame(activeGame, activeGameHtml);
    });

    const closeMoreMenu = () => {
      playerMoreMenu?.classList.remove('open');
      playerMoreBtn?.setAttribute('aria-expanded', 'false');
    };
    playerMoreBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !playerMoreMenu.classList.contains('open');
      playerMoreMenu.classList.toggle('open', willOpen);
      playerMoreBtn.setAttribute('aria-expanded', String(willOpen));
    });
    moreReloadBtn?.addEventListener('click', () => {
      closeMoreMenu();
      if (activeGame) openGameInWindow(activeGame, true);
    });
    morePopoutBtn?.addEventListener('click', () => {
      closeMoreMenu();
      if (activeGame) popOutGame(activeGame, activeGameHtml);
    });
    const onDocClickForMenu = (e) => {
      if (!playerMoreMenu?.classList.contains('open')) return;
      if (!playerMoreMenu.contains(e.target) && e.target !== playerMoreBtn) {
        closeMoreMenu();
      }
    };
    document.addEventListener('click', onDocClickForMenu);
    cleanups.push(() => document.removeEventListener('click', onDocClickForMenu));

    const unmountEscapeStrip = mountFocusEscapeStrip(playerStageEl, { label: 'UGS Hub' });
    cleanups.push(unmountEscapeStrip);

    creditsBtn.addEventListener('click', () => creditsModal.classList.add('open'));
    creditsClose.addEventListener('click', () => creditsModal.classList.remove('open'));
    creditsModal.addEventListener('click', (e) => {
      if (e.target === creditsModal) creditsModal.classList.remove('open');
    });

    // Infinite scroll auto-load when nearing bottom of library
    const onScroll = () => {
      if (loadMoreWrap.hidden) return;
      const remainingPx = libraryEl.scrollHeight - libraryEl.scrollTop - libraryEl.clientHeight;
      if (remainingPx < 320) {
        renderNextBatch();
      }
    };
    libraryEl.addEventListener('scroll', onScroll, { passive: true });
    cleanups.push(() => libraryEl.removeEventListener('scroll', onScroll));

    // `/` shortcut focuses search when UGS Hub is active and not in player
    const onKeydown = (e) => {
      if (!containerEl.isConnected) return;
      if (e.key === 'Escape') {
        if (creditsModal.classList.contains('open')) {
          creditsModal.classList.remove('open');
        }
        return;
      }
      if (e.key === '/' && !playerEl.classList.contains('active')) {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        searchInput.focus();
      }
    };
    window.addEventListener('keydown', onKeydown);
    cleanups.push(() => window.removeEventListener('keydown', onKeydown));

    // Initial catalog load
    async function initCatalog(force = false) {
      countEl.textContent = 'Loading library...';
      showEmptyState('Loading UGS Hub...', 'Fetching the UGS catalog from jsDelivr.');
      try {
        catalog = await fetchUgsCatalog(force);
        updateAlphaAvailability();
        applyFilters();
      } catch (err) {
        countEl.textContent = 'Offline';
        showEmptyState(
          'Could not load UGS catalog',
          err?.message || 'Unable to reach cdn.jsdelivr.net for the UGS archive.',
          'Retry',
          () => initCatalog(true)
        );
      }
    }

    initCatalog(false);

    mountedCleanup.set(containerEl, () => {
      loadSeq++;
      playerIframe.srcdoc = '';
      activityTracker.clearWindowActivity(instanceId);
      for (const fn of cleanups) {
        try { fn(); } catch {}
      }
    });
  },

  unmount(containerEl) {
    const fn = mountedCleanup.get(containerEl);
    if (fn) {
      fn();
      mountedCleanup.delete(containerEl);
    }
  }
};

export default UgsHubApp;

