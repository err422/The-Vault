/**
 * app-store/index.js - VaultOS App Store (browse catalog apps, install/uninstall built-ins,
 * and wrap any URL into a custom web app shortcut).
 * Delegates actual package registration to `AppPackageManager`.
 */
import store from '../../core/Store.js';
import appRegistry from '../../core/AppRegistry.js';
import windowManager from '../../core/WindowManager.js';
import appPackageManager from '../../core/AppPackageManager.js';
import soundEngine from '../../core/SoundEngine.js';
import notificationManager from '../../core/NotificationManager.js';
import { getUiIconSvg, renderIconInto } from '../../ui/IconRegistry.js';
import { getLoadingQuip } from '../../ui/LoadingQuips.js';
import { AS_CLS } from './constants.js';
import { createCardsAndModal } from './cardsAndModal.js';
import { createCatalogViews } from './catalogViews.js';
import { renderCreateView } from './createWebAppView.js';
import { createLibraryAndDetailViews } from './libraryAndDetailView.js';

const AppStoreApp = {
  id: 'app-store',
  name: 'App Store',
  icon: 'app-store',
  category: 'System',
  defaultSize: { width: 1060, height: 700 },
  minSize: { width: 580, height: 460 },
  singleton: true,

  mount(containerEl) {

    const state = {
      activeNav: 'today',
      detailItem: null,
      prevNav: 'today',
      searchQuery: '',
      discoverCategory: 'All',
      gamesCategory: 'All',
      gamesSearch: '',
      libraryFilter: 'All',
      gamesList: [],
      gamesLoaded: false,
      installingIds: new Set(),
      uninstallModalTarget: null,
      reviewFormOpen: false,
      draftRating: 5,
      editingCustomId: null,
      builderState: {
        name: '',
        url: '',
        category: 'Web Apps',
        compatMode: true,
        iconMode: 'favicon',
        glyph: 'globe',
        accent: '#3b82f6',
        error: ''
      },
    };

    const storeQuip = getLoadingQuip('store');

    containerEl.innerHTML = '';
    const root = document.createElement('div');
    root.className = AS_CLS.root;
    containerEl.appendChild(root);

    // Sidebar
    const sidebar = document.createElement('aside');
    sidebar.className = AS_CLS.sidebar;

    const brand = document.createElement('div');
    brand.className = AS_CLS.brand;
    const brandIcon = document.createElement('span');
    renderIconInto(brandIcon, 'app-store', { size: 28 });
    const brandText = document.createElement('div');
    brandText.innerHTML = `<span class="${AS_CLS.brandTitle}">Vault Store</span><span class="${AS_CLS.brandSub}">Editorial Apps &amp; Web</span>`;
    brand.append(brandIcon, brandText);

    const searchWrap = document.createElement('div');
    searchWrap.className = AS_CLS.searchWrap;
    const searchIco = document.createElement('span');
    searchIco.className = AS_CLS.searchIco;
    searchIco.innerHTML = getUiIconSvg('search', { size: 14 });
    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = AS_CLS.search;
    searchInput.placeholder = 'Search apps & games...';
    searchInput.addEventListener('input', () => {
      state.searchQuery = searchInput.value.trim();
      if (state.searchQuery) {
        state.detailItem = null;
        ensureGamesLoaded();
      }
      renderMain();
    });
    searchWrap.append(searchIco, searchInput);

    const navEl = document.createElement('nav');
    navEl.className = AS_CLS.nav;

    const footerEl = document.createElement('div');
    footerEl.className = AS_CLS.sidebarFooter;

    sidebar.append(brand, searchWrap, navEl, footerEl);

    // Main stage
    const mainEl = document.createElement('main');
    mainEl.className = AS_CLS.main;

    // Modal layer
    const modalHost = document.createElement('div');
    root.append(sidebar, mainEl, modalHost);

    const ensureGamesLoaded = () => {
      if (state.gamesLoaded) return;
      appPackageManager.fetchGamesCatalog().then((list) => {
        state.gamesList = list;
        state.gamesLoaded = true;
        if (state.activeNav === 'games' || state.searchQuery || state.activeNav === 'today') {
          renderMain();
        }
      });
    };

    const getRunningAppIds = () => {
      try {
        const wins = windowManager.getAllWindows?.() || windowManager.getWindows?.() || [];
        return new Set(wins.map((w) => w.appId));
      } catch {
        return new Set();
      }
    };

    const handleInstallClick = (item, e) => {
      if (e) e.stopPropagation();
      if (state.installingIds.has(item.id)) return;
      soundEngine.playClick();

      if (appPackageManager.isInstalled(item.id)) {
        appRegistry.launch(item.id);
        return;
      }

      state.installingIds.add(item.id);
      renderMain();

      setTimeout(() => {
        if (item.section === 'game') {
          appPackageManager.installGame(item._rawGame || {
            id: item.id,
            title: item.name,
            url: item.url,
            icon: item.iconUrl,
            category: item.category,
            description: item.description,
            rating: item.rating
          });
        } else {
          appPackageManager.installApp(item.id);
        }
        state.installingIds.delete(item.id);
        notificationManager.notify({
          title: `${item.name} Installed`,
          message: 'Added to your Desktop and App Launcher.',
          type: 'success',
          duration: 2800
        });
        renderSidebar();
        renderMain();
      }, 420);
    };

    const openDetail = (item) => {
      soundEngine.playClick();
      if (!state.detailItem) state.prevNav = state.activeNav;
      state.detailItem = item;
      state.reviewFormOpen = false;
      state.draftRating = 5;
      mainEl.scrollTop = 0;
      renderMain();
    };

    const openUninstallModal = (id, name) => {
      if (appPackageManager.isProtected(id)) return;
      soundEngine.playClick();
      state.uninstallModalTarget = { id, name };
      renderModal();
    };


    const ctx = {
      state,
      mainEl,
      modalHost,
      navEl,
      footerEl,
      searchInput,
      storeQuip,
      ensureGamesLoaded,
      getRunningAppIds,
      handleInstallClick,
      openDetail,
      openUninstallModal,
      renderSidebar: () => renderSidebar(),
      renderMain: () => renderMain(),
      createActionButton: (...args) => cardsAndModal.createActionButton(...args),
      createAppCard: (...args) => cardsAndModal.createAppCard(...args),
      createGameCard: (...args) => cardsAndModal.createGameCard(...args),
    };
    const cardsAndModal = createCardsAndModal(ctx);
    const { renderModal, renderSidebar } = cardsAndModal;
    const { renderTodayView, renderCatalogView, renderGamesView, renderSearchView } = createCatalogViews(ctx);
    const { renderLibraryView, renderDetailView } = createLibraryAndDetailViews(ctx);

    const renderMain = () => {
      mainEl.innerHTML = '';
      const wrap = document.createElement('div');
      wrap.className = AS_CLS.container;
      mainEl.appendChild(wrap);

      if (state.detailItem) {
        renderDetailView(wrap);
      } else if (state.searchQuery) {
        renderSearchView(wrap);
      } else if (state.activeNav === 'today') {
        renderTodayView(wrap);
      } else if (state.activeNav === 'discover' || state.activeNav === 'mini-apps' || state.activeNav === 'web-apps') {
        renderCatalogView(wrap, state.activeNav);
      } else if (state.activeNav === 'games') {
        renderGamesView(wrap);
      } else if (state.activeNav === 'create') {
        renderCreateView(ctx, wrap);
      } else if (state.activeNav === 'library') {
        renderLibraryView(wrap);
      }
    };

    renderSidebar();
    renderMain();

    // Subscribe to live package & window changes so Library/buttons stay 100% synced
    const unsubs = [
      store.on('packages:changed', () => {
        renderSidebar();
        renderMain();
      }),
      store.on('window:created', () => {
        if (state.activeNav === 'library') renderMain();
      }),
      store.on('window:closed', () => {
        if (state.activeNav === 'library') renderMain();
      })
    ];

    return {
      unmount() {
        for (const u of unsubs) u();
        containerEl.innerHTML = '';
      }
    };
  }
};

export default AppStoreApp;

