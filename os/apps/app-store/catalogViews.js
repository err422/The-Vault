import appPackageManager from '../../core/AppPackageManager.js';
import soundEngine from '../../core/SoundEngine.js';
import notificationManager from '../../core/NotificationManager.js';
import { getUiIconSvg, renderIconInto } from '../../ui/IconRegistry.js';
import { HERO_IMG, CARD_FOCUS_IMG, CARD_WEBAPPS_IMG, CARD_ARCADE_IMG, AS_CLS } from './constants.js';

export function createCatalogViews(ctx) {
  const {
    state, storeQuip, searchInput, ensureGamesLoaded, handleInstallClick, openDetail,
    renderSidebar, renderMain, createActionButton, createAppCard, createGameCard,
  } = ctx;
    const renderTodayView = (wrap) => {
      // Dominant Editorial Hero
      const hero = document.createElement('section');
      hero.className = AS_CLS.hero;
      hero.innerHTML = `
        <img class="${AS_CLS.heroImg}" src="${HERO_IMG}" alt="Vault Originals Showcase" />
        <div class="${AS_CLS.heroScrim}"></div>
        <div class="${AS_CLS.heroBody}">
          <div class="${AS_CLS.heroKicker}">Vault Originals · 4 New Native Apps</div>
          <h1 class="${AS_CLS.heroTitle}">Built for focus, art, and late-night chaos.</h1>
          <p class="${AS_CLS.heroDesc}">Install Focus Pomodoro, Pixel Canvas, Synth &amp; Soundboard, and Quick Tasks right onto your VaultOS desktop.</p>
          <div class="${AS_CLS.heroActions}">
            <button type="button" class="${AS_CLS.btn} vas-btn--primary" data-hero-explore>Explore Originals</button>
            <button type="button" class="${AS_CLS.btn}" data-hero-install-all>Install All 4</button>
          </div>
        </div>
      `;
      hero.querySelector('[data-hero-explore]')?.addEventListener('click', () => {
        soundEngine.playClick();
        state.activeNav = 'mini-apps';
        renderSidebar();
        renderMain();
      });
      hero.querySelector('[data-hero-install-all]')?.addEventListener('click', () => {
        soundEngine.playClick();
        let added = 0;
        for (const app of appPackageManager.getMiniAppCatalog()) {
          if (!appPackageManager.isInstalled(app.id)) {
            appPackageManager.installApp(app.id);
            added++;
          }
        }
        notificationManager.notify({
          title: added > 0 ? `Installed ${added} Vault Originals` : 'All Originals Installed',
          message: 'Ready on your Desktop and App Launcher.',
          type: 'success',
          duration: 2800
        });
        renderSidebar();
        renderMain();
      });
      wrap.appendChild(hero);

      // 3 Editorial Story Cards
      const edGrid = document.createElement('section');
      edGrid.className = AS_CLS.editorialGrid;

      const stories = [
        {
          img: CARD_FOCUS_IMG,
          kicker: 'Deep Work',
          title: 'Focus Pomodoro Studio',
          sub: 'Built-in brown noise, soft rain & streak timer.',
          onClick: () => openDetail(appPackageManager.getCatalogItem('focus-pomodoro'))
        },
        {
          img: CARD_WEBAPPS_IMG,
          kicker: 'Custom Builder',
          title: 'Turn Any Site Into an App',
          sub: 'Standalone web windows with custom icons.',
          onClick: () => {
            state.activeNav = 'create';
            renderSidebar();
            renderMain();
          }
        },
        {
          img: CARD_ARCADE_IMG,
          kicker: 'Staff Picks',
          title: 'Pin Activity Items to Desktop',
          sub: 'Add 38+ standalone catalog items right to your desktop.',
          onClick: () => {
            state.activeNav = 'games';
            ensureGamesLoaded();
            renderSidebar();
            renderMain();
          }
        }
      ];

      for (const st of stories) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = AS_CLS.edCard;
        btn.innerHTML = `
          <img class="${AS_CLS.edCardImg}" src="${st.img}" alt="${st.title}" />
          <div class="${AS_CLS.edCardScrim}"></div>
          <div class="${AS_CLS.edCardBody}">
            <span class="${AS_CLS.edCardKicker}">${st.kicker}</span>
            <span class="${AS_CLS.edCardTitle}">${st.title}</span>
            <span class="${AS_CLS.edCardSub}">${st.sub}</span>
          </div>
        `;
        btn.addEventListener('click', () => {
          soundEngine.playClick();
          st.onClick();
        });
        edGrid.appendChild(btn);
      }
      wrap.appendChild(edGrid);

      // Vault Originals Shelf
      const miniSec = document.createElement('section');
      const miniHead = document.createElement('div');
      miniHead.className = AS_CLS.sectionHead;
      miniHead.innerHTML = `<h2 class="${AS_CLS.sectionTitle}">Vault Originals</h2>`;
      const seeMini = document.createElement('button');
      seeMini.type = 'button';
      seeMini.className = AS_CLS.sectionLink;
      seeMini.textContent = 'See All';
      seeMini.addEventListener('click', () => {
        state.activeNav = 'mini-apps';
        renderSidebar();
        renderMain();
      });
      miniHead.appendChild(seeMini);
      const miniGrid = document.createElement('div');
      miniGrid.className = AS_CLS.appGrid;
      for (const item of appPackageManager.getMiniAppCatalog()) {
        miniGrid.appendChild(createAppCard(item));
      }
      miniSec.append(miniHead, miniGrid);
      wrap.appendChild(miniSec);

      // Essential Web Apps Shelf
      const webSec = document.createElement('section');
      const webHead = document.createElement('div');
      webHead.className = AS_CLS.sectionHead;
      webHead.innerHTML = `<h2 class="${AS_CLS.sectionTitle}">Essential Web Apps</h2>`;
      const seeWeb = document.createElement('button');
      seeWeb.type = 'button';
      seeWeb.className = AS_CLS.sectionLink;
      seeWeb.textContent = 'Browse All 10';
      seeWeb.addEventListener('click', () => {
        state.activeNav = 'web-apps';
        renderSidebar();
        renderMain();
      });
      webHead.appendChild(seeWeb);
      const webGrid = document.createElement('div');
      webGrid.className = AS_CLS.appGrid;
      for (const item of appPackageManager.getCuratedWebAppDefs().slice(0, 6)) {
        webGrid.appendChild(createAppCard(appPackageManager.getCatalogItem(item.id)));
      }
      webSec.append(webHead, webGrid);
      wrap.appendChild(webSec);
    };

    // ── VIEW 2: DISCOVER / MINI-APPS / WEB APPS ──────────────────────────
    const renderCatalogView = (wrap, mode) => {
      let title = 'Discover';
      let kicker = 'Full VaultOS Catalog';
      let subtitle = 'Native mini-apps, curated standalone web apps, and reinstallable core apps.';
      let items = appPackageManager.getAllStoreItems();

      if (mode === 'mini-apps') {
        kicker = 'Vault Originals';
        title = 'Native Mini-Apps';
        subtitle = 'Zero-bloat tools engineered specifically for the VaultOS desktop.';
        items = appPackageManager.getMiniAppCatalog();
      } else if (mode === 'web-apps') {
        kicker = 'Standalone Web Windows';
        title = 'Curated Web Apps';
        subtitle = 'Run your favorite web platforms as dedicated desktop apps with built-in Compatibility View.';
        items = appPackageManager.getCuratedWebAppDefs().map((d) => appPackageManager.getCatalogItem(d.id));
      }

      const head = document.createElement('div');
      head.className = AS_CLS.pageHead;
      head.innerHTML = `
        <div>
          <div class="${AS_CLS.pageKicker}">${kicker}</div>
          <h1 class="${AS_CLS.pageTitle}">${title}</h1>
          <p class="${AS_CLS.pageSub}">${subtitle}</p>
        </div>
      `;
      if (mode === 'web-apps') {
        const buildBtn = document.createElement('button');
        buildBtn.type = 'button';
        buildBtn.className = `${AS_CLS.btn} vas-btn--primary`;
        buildBtn.innerHTML = `${getUiIconSvg('plus', { size: 14 })}<span>Create Custom Web App</span>`;
        buildBtn.addEventListener('click', () => {
          soundEngine.playClick();
          state.activeNav = 'create';
          renderSidebar();
          renderMain();
        });
        head.appendChild(buildBtn);
      }
      wrap.appendChild(head);

      // Category Tabs for Discover & Web Apps
      if (mode !== 'mini-apps') {
        const categories = ['All', ...new Set(items.map((i) => i.category))];
        if (!categories.includes(state.discoverCategory)) state.discoverCategory = 'All';

        const tabs = document.createElement('div');
        tabs.className = AS_CLS.tabs;
        for (const cat of categories) {
          const t = document.createElement('button');
          t.type = 'button';
          t.className = AS_CLS.tab + (state.discoverCategory === cat ? ' is-active' : '');
          t.textContent = cat;
          t.addEventListener('click', () => {
            soundEngine.playClick();
            state.discoverCategory = cat;
            renderMain();
          });
          tabs.appendChild(t);
        }
        wrap.appendChild(tabs);

        if (state.discoverCategory !== 'All') {
          items = items.filter((i) => i.category === state.discoverCategory);
        }
      }

      const grid = document.createElement('div');
      grid.className = AS_CLS.appGrid;
      for (const item of items) {
        grid.appendChild(createAppCard(item));
      }
      wrap.appendChild(grid);
    };

    // ── VIEW 3: GAMES ────────────────────────────────────────────────────
    const renderGamesView = (wrap) => {
      ensureGamesLoaded();

      const head = document.createElement('div');
      head.className = AS_CLS.pageHead;
      head.innerHTML = `
        <div>
          <div class="${AS_CLS.pageKicker}">Activity Hub · Desktop Installer</div>
          <h1 class="${AS_CLS.pageTitle}">Activity Hub</h1>
          <p class="${AS_CLS.pageSub}">Pin any catalog item directly onto your Desktop, Dock, and App Launcher.</p>
        </div>
      `;

      const localFilter = document.createElement('input');
      localFilter.type = 'search';
      localFilter.className = AS_CLS.input;
      localFilter.style.width = '220px';
      localFilter.placeholder = 'Filter catalog...';
      localFilter.value = state.gamesSearch;
      localFilter.addEventListener('input', () => {
        state.gamesSearch = localFilter.value.trim().toLowerCase();
        renderGamesCatalogGrid();
      });
      head.appendChild(localFilter);
      wrap.appendChild(head);

      if (!state.gamesLoaded) {
        const loading = document.createElement('div');
        loading.className = AS_CLS.emptyState;
        loading.textContent = 'Loading Activity Hub catalog...';
        wrap.appendChild(loading);
        return;
      }

      // Staff Picks spotlight (when not filtering)
      if (!state.gamesSearch && state.gamesCategory === 'All') {
        const staffPicks = appPackageManager.getStaffPickGames(state.gamesList);
        if (staffPicks.length) {
          const spSec = document.createElement('section');
          const spHead = document.createElement('div');
          spHead.className = AS_CLS.sectionHead;
          spHead.innerHTML = `<h2 class="${AS_CLS.sectionTitle}">Staff Picks</h2>`;
          const spGrid = document.createElement('div');
          spGrid.className = AS_CLS.gameGrid;
          for (const g of staffPicks) {
            spGrid.appendChild(createGameCard(g));
          }
          spSec.append(spHead, spGrid);
          wrap.appendChild(spSec);
        }
      }

      // Genre Filter Tabs
      const genres = ['All', ...new Set(state.gamesList.map((g) => g.category).filter(Boolean))];
      if (!genres.includes(state.gamesCategory)) state.gamesCategory = 'All';

      const catSec = document.createElement('section');
      const catHead = document.createElement('div');
      catHead.className = AS_CLS.sectionHead;
      catHead.innerHTML = `<h2 class="${AS_CLS.sectionTitle}">All Activity Catalog (${state.gamesList.length})</h2>`;

      const tabs = document.createElement('div');
      tabs.className = AS_CLS.tabs;
      tabs.style.marginBottom = '16px';
      for (const genre of genres) {
        const t = document.createElement('button');
        t.type = 'button';
        t.className = AS_CLS.tab + (state.gamesCategory === genre ? ' is-active' : '');
        t.textContent = genre;
        t.addEventListener('click', () => {
          soundEngine.playClick();
          state.gamesCategory = genre;
          renderMain();
        });
        tabs.appendChild(t);
      }

      const catalogGrid = document.createElement('div');
      catalogGrid.className = AS_CLS.gameGrid;

      const renderGamesCatalogGrid = () => {
        catalogGrid.innerHTML = '';
        const filtered = state.gamesList.filter((g) => {
          if (state.gamesCategory !== 'All' && g.category !== state.gamesCategory) return false;
          if (state.gamesSearch) {
            const hay = `${g.title} ${g.category} ${g.description}`.toLowerCase();
            if (!hay.includes(state.gamesSearch)) return false;
          }
          return true;
        });
        if (!filtered.length) {
          const empty = document.createElement('div');
          empty.className = AS_CLS.emptyState;
          empty.style.gridColumn = '1 / -1';
          empty.textContent = 'No items matched that filter.';
          catalogGrid.appendChild(empty);
          return;
        }
        for (const g of filtered) {
          catalogGrid.appendChild(createGameCard(g));
        }
      };

      renderGamesCatalogGrid();
      catSec.append(catHead, tabs, catalogGrid);
      wrap.appendChild(catSec);
    };

    // ── VIEW 4: CREATE CUSTOM WEB APP ────────────────────────────────────

    const renderSearchView = (wrap) => {
      const q = state.searchQuery.toLowerCase();
      const catalogMatches = appPackageManager.getAllStoreItems().filter((it) => {
        const hay = `${it.name} ${it.category} ${it.tagline} ${it.description} ${it.developer}`.toLowerCase();
        return hay.includes(q);
      });
      const customMatches = appPackageManager.getCustomWebApps()
        .map((c) => appPackageManager.getCatalogItem(c.id))
        .filter((it) => it && `${it.name} ${it.url} ${it.category}`.toLowerCase().includes(q));
      const gameMatches = state.gamesList.filter((g) => `${g.title} ${g.category} ${g.description}`.toLowerCase().includes(q));

      const head = document.createElement('div');
      head.className = AS_CLS.pageHead;
      head.innerHTML = `
        <div>
          <div class="${AS_CLS.pageKicker}">Store Search</div>
          <h1 class="${AS_CLS.pageTitle}">Results for "${state.searchQuery}"</h1>
          <p class="${AS_CLS.pageSub}" style="font-variant-numeric:tabular-nums;">${catalogMatches.length + customMatches.length} apps · ${gameMatches.length} catalog items</p>
        </div>
      `;
      wrap.appendChild(head);

      if (catalogMatches.length + customMatches.length > 0) {
        const sec = document.createElement('section');
        sec.innerHTML = `<div class="${AS_CLS.sectionHead}"><h2 class="${AS_CLS.sectionTitle}">Apps &amp; Web Wrappers</h2></div>`;
        const grid = document.createElement('div');
        grid.className = AS_CLS.appGrid;
        for (const it of [...catalogMatches, ...customMatches]) {
          grid.appendChild(createAppCard(it));
        }
        sec.appendChild(grid);
        wrap.appendChild(sec);
      }

      if (gameMatches.length > 0) {
        const sec = document.createElement('section');
        sec.innerHTML = `<div class="${AS_CLS.sectionHead}"><h2 class="${AS_CLS.sectionTitle}">Activity Hub Items</h2></div>`;
        const grid = document.createElement('div');
        grid.className = AS_CLS.gameGrid;
        for (const g of gameMatches.slice(0, 18)) {
          grid.appendChild(createGameCard(g));
        }
        sec.appendChild(grid);
        wrap.appendChild(sec);
      }

      if (!catalogMatches.length && !customMatches.length && !gameMatches.length) {
        const empty = document.createElement('div');
        empty.className = AS_CLS.emptyState;
        empty.innerHTML = `<p>Nothing matched "${state.searchQuery}".</p>`;
        const buildCta = document.createElement('button');
        buildCta.type = 'button';
        buildCta.className = `${AS_CLS.btn} vas-btn--primary`;
        buildCta.style.marginTop = '12px';
        buildCta.textContent = 'Create it in the Custom Web App Builder';
        buildCta.addEventListener('click', () => {
          state.builderState.name = state.searchQuery;
          state.searchQuery = '';
          searchInput.value = '';
          state.activeNav = 'create';
          renderSidebar();
          renderMain();
        });
        empty.appendChild(buildCta);
        wrap.appendChild(empty);
      }
    };

    // ── VIEW 7: RICH APP DETAIL PAGE ─────────────────────────────────────

  return {
    renderTodayView,
    renderCatalogView,
    renderGamesView,
    renderSearchView,
  };
}
