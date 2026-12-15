/**
 * browser/index.js - Vault Browser main shell, tab strip, proxy origin switcher,
 * built-in Bell Schedule extension, and mini DevTools panel.
 * Exists mostly because school blockers nuked half the internet including GitHub for a solid month.
 */
import { showBrowserGuide } from '../../ui/BrowserGuide.js';
import AppRegistry from '../../core/AppRegistry.js';
import Store from '../../core/Store.js';
import settingsManager from '../../core/SettingsManager.js';
import soundEngine from '../../core/SoundEngine.js';
import {
  getDefaultWebOrigin,
  getWebOriginLabel,
  isSecondaryOriginLocked,
  resolveWebOrigin,
  saveDefaultWebOrigin,
  toggleWebOrigin,
} from '../../core/WebEndpoints.js';
import activityTracker from '../../services/ActivityTracker.js';
import shortcutManager, { mountFocusEscapeStrip } from '../../core/ShortcutManager.js';
import { mountBellExtension } from '../../ui/bell-extension/index.js';
import { mountBrowserDevTools } from '../../ui/BrowserDevTools.js';
import { getAppIconSvg, getUiIconSvg, createUiIconEl } from '../../ui/IconRegistry.js';
import {
  SEARCH_ENGINES,
  ENGINE_STORAGE_KEY,
  loadSpeedDial,
  loadRecentSites,
} from './constants.js';
import { buildBrowserShellHtml } from './shellTemplate.js';
import { createNewTabController } from './newTabView.js';
import { createTabManager } from './tabManager.js';

export const AppManifest = {
  id: 'browser',
  name: 'Vault Browser',
  icon: 'browser',
  category: 'Utility',
  version: '3.6.0',
  singleton: false,
  defaultSize: { width: 960, height: 640 },
  minSize: { width: 440, height: 320 },
  menus: [
    {
      label: 'Tab',
      items: [
        { label: 'New Tab', action: 'browser:new-tab', shortcut: 'Alt+T' },
        { label: 'New Incognito Window', action: 'browser:new-incognito', shortcut: 'Alt+Shift+N' },
        { label: 'Close Tab', action: 'browser:close-tab', shortcut: 'Alt+W' },
        { label: 'Reopen Closed Tab', action: 'browser:reopen-tab', shortcut: 'Alt+Shift+T' },
        { label: 'Next Tab', action: 'browser:next-tab', shortcut: 'Alt+Shift+Right' },
        { label: 'Previous Tab', action: 'browser:previous-tab', shortcut: 'Alt+Shift+Left' },
        { label: 'Keyboard Shortcuts', action: 'browser:shortcuts', shortcut: 'Alt+/' }
      ]
    },
    {
      label: 'Navigation',
      items: [
        { label: 'Focus Address Bar', action: 'browser:focus-address', shortcut: 'Alt+L' },
        { label: 'Back', action: 'browser:back', shortcut: 'Alt+Left' },
        { label: 'Forward', action: 'browser:forward', shortcut: 'Alt+Right' },
        { label: 'Reload', action: 'browser:reload', shortcut: 'Alt+R' },
        { label: 'Go Home', action: 'browser:home', shortcut: 'Alt+H' },
        { label: 'Toggle Fullscreen', action: 'browser:fullscreen', shortcut: 'Alt+Enter' },
        { label: 'Toggle Compatibility View', action: 'browser:toggle-mode' }
      ]
    }
  ],

  mount(containerEl, context) {
    // ---- Web Renderer Configuration -----------------------------------------
    const lockedToSecondary = isSecondaryOriginLocked();
    const state = {
      defaultWebOrigin: getDefaultWebOrigin(),
      activeEngineId: 'duckduckgo',
      speedDialItems: [],
      recentSites: [],
      tabs: [],
      activeTabId: 1,
      nextTabId: 2,
    };
    const FRAME_ALLOW =
      'autoplay; clipboard-write; encrypted-media; picture-in-picture; fullscreen';

    const isIncognito = Boolean(context?.launchOptions?.incognito);

    // ---- Search Engine Persistence -------------------------------------------
    // Incognito always starts on DuckDuckGo and never overwrites saved preferences.
    if (!isIncognito) {
      try {
        const savedEngine = localStorage.getItem(ENGINE_STORAGE_KEY);
        if (SEARCH_ENGINES.some(e => e.id === savedEngine)) state.activeEngineId = savedEngine;
      } catch {}
    }
    const getActiveEngine = () => SEARCH_ENGINES.find(e => e.id === state.activeEngineId) || SEARCH_ENGINES[0];

    // ---- Speed Dial & Recent Sites Persistence -------------------------------
    state.speedDialItems = isIncognito ? [] : loadSpeedDial();
    state.recentSites = isIncognito ? [] : loadRecentSites();

    const initialUrl = context?.launchOptions?.url || 'about:home';
    const initialTitle = context?.launchOptions?.title || (isIncognito ? 'Incognito' : 'Home');
    const initialSource = context?.launchOptions?.source || null;
    const browserInstanceId = context?.instanceId || `browser_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    containerEl.__vaultBrowserInstanceId = browserInstanceId;

    // Tabs state: { id, title, url, source, history, histIdx, frameEl, frameMode, useCompatRenderer, ready, queued, timer }
    state.tabs = [
      {
        id: 1,
        title: initialTitle,
        url: initialUrl,
        source: initialSource,
        history: [initialUrl],
        histIdx: 0,
        frameEl: null,
        frameMode: null,
        webOrigin: state.defaultWebOrigin,
        useCompatRenderer: true,
        ready: false,
        queued: null,
        timer: null
      }
    ];


    const BOOKMARKS = [
      { name: 'Vault Hub', url: 'vault:hub', icon: 'vault-hub', isApp: true },
      { name: 'Activity Hub', url: 'vault:games', icon: 'games', isApp: true },
      { name: 'Google', url: 'https://www.google.com/', icon: 'search' },
      { name: 'DuckDuckGo', url: 'https://duckduckgo.com/', icon: 'shield' },
      { name: 'YouTube', url: 'https://www.youtube.com/', icon: 'video' },
      { name: 'Wikipedia', url: 'https://en.wikipedia.org/', icon: 'book' },
      { name: 'Reddit', url: 'https://www.reddit.com/', icon: 'message' },
      { name: 'GitHub', url: 'https://github.com/', icon: 'code' }
    ];
    const renderBmIcon = (bm, size) => bm.isApp
      ? getAppIconSvg(bm.icon, { size, variant: 'glyph' })
      : getUiIconSvg(bm.icon, { size });


    const engine = getActiveEngine();

    containerEl.innerHTML = buildBrowserShellHtml({
      isIncognito,
      engine,
      BOOKMARKS,
      renderBmIcon,
      lockedToSecondary,
      defaultWebOrigin: state.defaultWebOrigin,
    });

    // Hook WindowFrame's actual drag region and traffic lights
    window.setTimeout(() => {
      const osWindow = containerEl.closest('.vault-window');
      if (!osWindow || !containerEl.isConnected) return;

      const nativeTitlebar = osWindow.querySelector('.window-titlebar');
      if (!nativeTitlebar) return;

      const nativeClose = nativeTitlebar.querySelector('.btn-close');
      const nativeMin = nativeTitlebar.querySelector('.btn-minimize');
      const nativeMax = nativeTitlebar.querySelector('.btn-maximize');
      const nativeDragRegion = nativeTitlebar.querySelector('.window-drag-region');
      const browserTitlebar = containerEl.querySelector('.browser-tabs-bar');

      if (nativeClose && nativeMin && nativeMax && nativeDragRegion && browserTitlebar) {
        browserTitlebar.style.position = 'relative';
        nativeDragRegion.style.position = 'absolute';
        nativeDragRegion.style.inset = '0';
        nativeDragRegion.style.zIndex = '0';
        browserTitlebar.prepend(nativeDragRegion);

        [
          containerEl.querySelector('#browser-mac-controls'),
          containerEl.querySelector('#tab-headers-container'),
          containerEl.querySelector('#browser-add-tab-btn'),
          containerEl.querySelector('#browser-incognito-tag')
        ].forEach(el => {
          if (!el) return;
          el.style.position = 'relative';
          el.style.zIndex = '1';
        });

        nativeTitlebar.style.display = 'none';

        browserTitlebar.addEventListener('dblclick', (event) => {
          if (event.target.closest('button, #tab-headers-container')) return;
          nativeMax.click();
        });
      }

      [
        [containerEl.querySelector('#browser-mac-close'), nativeClose],
        [containerEl.querySelector('#browser-mac-min'), nativeMin],
        [containerEl.querySelector('#browser-mac-max'), nativeMax]
      ].forEach(([custom, native]) => {
        if (!custom || !native) return;
        custom.addEventListener('pointerdown', (e) => e.stopPropagation());
        custom.addEventListener('mousedown', (e) => e.stopPropagation());
        custom.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          native.click();
        });
      });
    }, 0);

    const tabHeadersContainer = containerEl.querySelector('#tab-headers-container');
    const urlInput = containerEl.querySelector('#browser-url-input');
    const urlClear = containerEl.querySelector('#browser-url-clear');
    const sslIcon = containerEl.querySelector('#browser-ssl-icon');
    const viewport = containerEl.querySelector('#browser-viewport');
    const homeEl = containerEl.querySelector('#browser-home');
    const backBtn = containerEl.querySelector('#browser-back-btn');
    const fwdBtn = containerEl.querySelector('#browser-fwd-btn');
    const reloadBtn = containerEl.querySelector('#browser-reload-btn');
    const homeBtn = containerEl.querySelector('#browser-home-btn');
    const pinBtn = containerEl.querySelector('#browser-pin-btn');
    const devToolsBtn = containerEl.querySelector('#browser-devtools-btn');
    const browserWorkspaceEl = containerEl.querySelector('#browser-workspace');
    const moreBtn = containerEl.querySelector('#browser-more-btn');
    const moreMenu = containerEl.querySelector('#browser-more-menu');
    const menuNewTabBtn = containerEl.querySelector('#vbr-menu-newtab');
    const menuIncognitoBtn = containerEl.querySelector('#vbr-menu-incognito');
    const menuPopoutBtn = containerEl.querySelector('#vbr-menu-popout');
    const menuCompatBtn = containerEl.querySelector('#vbr-menu-compat');
    const menuCompatState = containerEl.querySelector('#vbr-menu-compat-state');
    const menuServerBtn = containerEl.querySelector('#vbr-menu-server');
    const menuServerState = containerEl.querySelector('#vbr-menu-server-state');
    const menuDevToolsBtn = containerEl.querySelector('#vbr-menu-devtools');
    const menuShortcutsBtn = containerEl.querySelector('#vbr-menu-shortcuts');
    const menuHelpBtn = containerEl.querySelector('#vbr-menu-help');
    const addTabBtn = containerEl.querySelector('#browser-add-tab-btn');
    const loadingBar = containerEl.querySelector('#browser-loading-bar');
    const statusBanner = containerEl.querySelector('#browser-status-banner');
    const statusBannerText = containerEl.querySelector('#status-banner-text');
    const statusToggleBtn = containerEl.querySelector('#status-btn-toggle');
    const bridgeLoaderEl = containerEl.querySelector('#browser-bridge-loader');
    const bridgeLoaderTitleEl = containerEl.querySelector('#browser-bridge-title');
    const bridgeLoaderSubEl = containerEl.querySelector('#browser-bridge-sub');

    // New Tab Hero elements
    const homeClockEl = containerEl.querySelector('#vbr-clock');
    const homeGreetingEl = containerEl.querySelector('#vbr-greeting');
    const homeQuipEl = containerEl.querySelector('#vbr-quip');
    const homeSearchForm = containerEl.querySelector('#home-search-form');
    const homeSearchInput = containerEl.querySelector('#home-search-input');
    const engineBtn = containerEl.querySelector('#vbr-engine-btn');
    const engineIconEl = containerEl.querySelector('#vbr-engine-icon');
    const engineLabelEl = containerEl.querySelector('#vbr-engine-label');
    const engineMenuEl = containerEl.querySelector('#vbr-engine-menu');
    const dialGridEl = containerEl.querySelector('#vbr-dial-grid');
    const dialResetBtn = containerEl.querySelector('#vbr-dial-reset');
    const recentSectionEl = containerEl.querySelector('#vbr-recent-section');
    const recentRowEl = containerEl.querySelector('#vbr-recent-row');
    const recentClearBtn = containerEl.querySelector('#vbr-recent-clear');

    const getActiveTab = () => state.tabs.find(t => t.id === state.activeTabId) || state.tabs[0];
    const isHomeUrl = (url) => url === 'about:home' || url === 'vault:hub' || url === 'vault:games';
    const hostOf = (url) => {
      try { return new URL(url).hostname.replace(/^www\./i, '') || url; } catch { return url; }
    };
    const isHttpUrl = (url) => {
      try {
        const parsed = new URL(url);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    };

    const syncDevToolsButton = (openState) => {
      if (!devToolsBtn) return;
      const open = typeof openState === 'boolean' ? openState : devTools.isOpen();
      devToolsBtn.setAttribute('aria-pressed', String(open));
      devToolsBtn.style.borderColor = open ? 'var(--vault-accent-border, rgba(139,92,246,0.55))' : '';
      devToolsBtn.style.color = open ? 'var(--vault-accent-light, #c4b5fd)' : '';
    };

    const devTools = mountBrowserDevTools({
      workspaceEl: browserWorkspaceEl,
      getActiveTab,
      isHomeUrl,
      onOpenChange: syncDevToolsButton
    });

    const toggleDevToolsDrawer = () => {
      devTools.toggle();
    };

    // ---- New Tab Live Clock, Greeting & Clickable Quip -----------------------

    const browserCtx = {
      containerEl,
      state,
      isIncognito,
      lockedToSecondary,
      FRAME_ALLOW,
      browserInstanceId,
      getActiveEngine,
      getActiveTab,
      isHomeUrl,
      hostOf,
      isHttpUrl,
      devTools,
      tabHeadersContainer,
      viewport,
      urlInput,
      urlClear,
      sslIcon,
      homeEl,
      backBtn,
      fwdBtn,
      reloadBtn,
      homeBtn,
      pinBtn,
      devToolsBtn,
      addTabBtn,
      moreBtn,
      moreMenu,
      menuNewTabBtn,
      menuIncognitoBtn,
      menuPopoutBtn,
      menuCompatBtn,
      menuCompatState,
      menuServerBtn,
      menuServerState,
      menuDevToolsBtn,
      menuShortcutsBtn,
      menuHelpBtn,
      loadingBar,
      statusBanner,
      statusBannerText,
      statusToggleBtn,
      bridgeLoaderEl,
      bridgeLoaderTitleEl,
      bridgeLoaderSubEl,
      homeClockEl,
      homeGreetingEl,
      homeQuipEl,
      homeSearchForm,
      homeSearchInput,
      engineBtn,
      engineIconEl,
      engineLabelEl,
      engineMenuEl,
      dialGridEl,
      dialResetBtn,
      recentSectionEl,
      recentRowEl,
      recentClearBtn,
      getBrowserKeydown: () => browserKeydown,
      closeTabWithRestore: (...args) => closeTabWithRestore(...args),
      toggleDevToolsDrawer: () => toggleDevToolsDrawer(),
      showShortcutReference: () => showShortcutReference(),
      navigate: (...args) => tabMgr.navigate(...args),
      recordRecentSite: (...args) => newTabCtrl.recordRecentSite(...args),
      renderRecentSites: (...args) => newTabCtrl.renderRecentSites(...args),
      updateHomeClock: (...args) => newTabCtrl.updateHomeClock(...args),
      refreshHomeQuip: () => newTabCtrl.refreshHomeQuip(),
    };

    const newTabCtrl = createNewTabController(browserCtx);
    const {
      updateHomeClock,
      onAuthProfileReady,
      unsubSettings,
      syncEngineUI,
      closeEngineMenu,
      renderSpeedDial,
      renderRecentSites,
      recordRecentSite,
      cleanupNewTab,
    } = newTabCtrl;

    const tabMgr = createTabManager(browserCtx);
    const {
      startLoading,
      finishLoading,
      destroyTabBridge,
      loadInTab,
      renderViewMenuState,
      renderTabs,
      renderViewport,
      normalizeInput,
      navigate,
      switchTab,
      closeTab,
      addTab,
      showBrowserNotice,
      toggleCompatMode,
      cleanupTabManager,
    } = tabMgr;

    // ---- Built-in Customizable Bell Schedule extension -----------------------
    const bellBtn = containerEl.querySelector('#browser-bell-btn');
    containerEl.__vaultBellCleanup = mountBellExtension(containerEl, bellBtn);

    // ---- Vault Browser keyboard shortcuts ------------------------------------
    const closedTabs = [];
    const shortcutOverlayId = 'vault-browser-shortcuts-overlay';
    const isEditableTarget = (target) => {
      if (!target) return false;
      const tag = String(target.tagName || '').toLowerCase();
      return target.isContentEditable || ['input', 'textarea', 'select'].includes(tag);
    };
    const showShortcutReference = () => {
      let overlay = containerEl.querySelector('#' + shortcutOverlayId);
      if (overlay) { overlay.remove(); return; }
      overlay = document.createElement('div');
      overlay.id = shortcutOverlayId;
      overlay.style.cssText = 'position:absolute;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(4,2,10,.68);backdrop-filter:blur(8px);';
      const panel = document.createElement('div');
      panel.style.cssText = 'width:min(440px,100%);max-height:90%;overflow:auto;background:var(--vault-popover-bg, #171023);border:1px solid var(--vault-accent-border, rgba(168,85,247,.45));border-radius:14px;padding:20px;color:var(--vault-text-primary, #f5f3ff);box-shadow:var(--vault-shadow-lg, 0 20px 70px #0009);';
      panel.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px"><strong style="font-size:18px">Vault Browser Shortcuts</strong><button type="button" aria-label="Close shortcuts" style="border:0;background:var(--vault-surface-raised, #ffffff12);color:var(--vault-text-primary, #fff);border-radius:7px;padding:5px 9px;cursor:pointer">✕</button></div><div style="display:grid;grid-template-columns:1fr auto;gap:10px 16px;font-size:13px;align-items:center"><span>New tab</span><kbd>Alt + T</kbd><span>New Incognito window</span><kbd>Alt + Shift + N</kbd><span>Close tab</span><kbd>Alt + W</kbd><span>Reopen closed tab</span><kbd>Alt + Shift + T</kbd><span>Next / previous tab</span><kbd>Alt + Shift + → / ←</kbd><span>Switch to tab 1–8</span><kbd>Alt + 1–8</kbd><span>Focus address bar</span><kbd>Alt + L</kbd><span>Back / forward</span><kbd>Alt + ← / →</kbd><span>Reload</span><kbd>Alt + R</kbd><span>Home</span><kbd>Alt + H</kbd><span>Developer Tools</span><kbd>Alt + Shift + I</kbd><span>Fullscreen</span><kbd>Alt + Enter</kbd><span>Show this reference</span><kbd>Alt + /</kbd></div><p style="font-size:11px;color:var(--vault-text-muted, #b8a9d6);line-height:1.5;margin:16px 0 0">Proxied Compatibility View tabs automatically relay VaultOS shortcuts back to the OS. For external direct frames, hover the top edge to use the slim Focus-Escape Strip or customize combos in Settings.</p>';
      panel.querySelectorAll('kbd').forEach(k => { k.style.cssText = 'font:11px ui-monospace,monospace;background:var(--vault-surface-raised, #ffffff12);border:1px solid var(--vault-border-default, #ffffff20);border-radius:5px;padding:4px 7px;text-align:center;white-space:nowrap;color:var(--vault-text-primary, #fff);'; });
      panel.querySelector('button').addEventListener('click', () => overlay.remove());
      overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
      overlay.appendChild(panel);
      containerEl.appendChild(overlay);
      panel.querySelector('button').focus();
    };

    const originalCloseTab = closeTab;
    const closeTabWithRestore = (id) => {
      if (!isIncognito) {
        const tab = state.tabs.find(t => t.id === id);
        if (tab) closedTabs.push({ url: tab.url, title: tab.title, useCompatRenderer: tab.useCompatRenderer, webOrigin: tab.webOrigin });
      }
      originalCloseTab(id);
    };

    const reopenClosedTab = () => {
      if (isIncognito) {
        showBrowserNotice('Closed tabs are not saved in Incognito.');
        return;
      }
      const previous = closedTabs.pop();
      if (previous) {
        addTab(previous.url, previous.title || 'Reopened Tab');
        getActiveTab().useCompatRenderer = previous.useCompatRenderer;
        getActiveTab().webOrigin = resolveWebOrigin(previous.webOrigin || state.defaultWebOrigin);
        renderTabs();
        renderViewport();
        if (!isHomeUrl(previous.url)) loadInTab(getActiveTab(), previous.url);
      }
    };

    const toggleBrowserFullscreen = () => {
      const target = containerEl.closest('.vault-window') || containerEl;
      if (document.fullscreenElement) document.exitFullscreen?.().catch?.(() => {});
      else target.requestFullscreen?.().catch?.(() => {});
    };

    const performBack = () => backBtn.click();
    const performForward = () => fwdBtn.click();
    const browserKeydown = (e) => {
      const browserWindow = containerEl.closest('.vault-window');
      if (!containerEl.isConnected || !browserWindow || !browserWindow.classList.contains('focused')) return;
      if (e.key === 'F12' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        toggleDevToolsDrawer();
        return;
      }
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const codeKeys = {
        KeyT: 't', KeyW: 'w', KeyL: 'l', KeyR: 'r', KeyH: 'h', KeyN: 'n', KeyI: 'i',
        Digit1: '1', Digit2: '2', Digit3: '3', Digit4: '4', Digit5: '5',
        Digit6: '6', Digit7: '7', Digit8: '8', Digit9: '9',
        ArrowLeft: 'arrowleft', ArrowRight: 'arrowright', Enter: 'enter',
        Slash: '/'
      };
      const key = codeKeys[e.code] || e.key.toLowerCase();
      const editable = isEditableTarget(e.target);
      if (editable && containerEl.contains(e.target) && !(key === 'l' && !e.shiftKey) && !(key === 'n' && e.shiftKey) && !(key === 'i' && e.shiftKey)) return;
      if (document.querySelector('.vault-launcher-overlay.open')) return;
      let handled = true;
      if (key === 't' && !e.shiftKey) addTab();
      else if (key === 'n' && e.shiftKey) AppRegistry.launch('browser', { incognito: true });
      else if (key === 'w' && !e.shiftKey) closeTabWithRestore(state.activeTabId);
      else if (key === 't' && e.shiftKey) reopenClosedTab();
      else if (key === 'i' && e.shiftKey) toggleDevToolsDrawer();
      else if (key === 'l' && !e.shiftKey) { urlInput.focus(); urlInput.select(); }
      else if (key === 'r' && !e.shiftKey) reloadBtn.click();
      else if (key === 'h' && !e.shiftKey) homeBtn.click();
      else if (key === 'enter' && !e.shiftKey) toggleBrowserFullscreen();
      else if (key === '/') showShortcutReference();
      else if (key === 'arrowleft' && e.shiftKey) {
        const idx = state.tabs.findIndex(t => t.id === state.activeTabId);
        switchTab(state.tabs[(idx - 1 + state.tabs.length) % state.tabs.length].id);
      } else if (key === 'arrowright' && e.shiftKey) {
        const idx = state.tabs.findIndex(t => t.id === state.activeTabId);
        switchTab(state.tabs[(idx + 1) % state.tabs.length].id);
      } else if (/^[1-8]$/.test(key) && !e.shiftKey) {
        const tab = state.tabs[Number(key) - 1];
        if (tab) switchTab(tab.id);
      } else if (key === '9' && !e.shiftKey) switchTab(state.tabs[state.tabs.length - 1].id);
      else if (key === 'arrowleft' && !e.shiftKey) performBack();
      else if (key === 'arrowright' && !e.shiftKey) performForward();
      else handled = false;
      if (handled) { e.preventDefault(); e.stopPropagation(); }
    };
    document.addEventListener('keydown', browserKeydown, true);
    containerEl.__vaultBrowserKeydown = browserKeydown;

    const unsubMenuAction = Store.on('menu:action', ({ action, instanceId }) => {
      if (!containerEl.isConnected || instanceId !== browserInstanceId) return;
      if (action === 'browser:new-tab') addTab();
      else if (action === 'browser:new-incognito') AppRegistry.launch('browser', { incognito: true });
      else if (action === 'browser:close-tab') closeTabWithRestore(state.activeTabId);
      else if (action === 'browser:reopen-tab') reopenClosedTab();
      else if (action === 'browser:next-tab') {
        const idx = state.tabs.findIndex(t => t.id === state.activeTabId);
        switchTab(state.tabs[(idx + 1) % state.tabs.length].id);
      } else if (action === 'browser:previous-tab') {
        const idx = state.tabs.findIndex(t => t.id === state.activeTabId);
        switchTab(state.tabs[(idx - 1 + state.tabs.length) % state.tabs.length].id);
      } else if (action === 'browser:shortcuts') showShortcutReference();
      else if (action === 'browser:focus-address') { urlInput.focus(); urlInput.select(); }
      else if (action === 'browser:back') performBack();
      else if (action === 'browser:forward') performForward();
      else if (action === 'browser:reload') reloadBtn.click();
      else if (action === 'browser:home') homeBtn.click();
      else if (action === 'browser:fullscreen') toggleBrowserFullscreen();
      else if (action === 'browser:toggle-mode') toggleCompatMode();
      else if (action === 'browser:devtools') toggleDevToolsDrawer();
    });

    const unmountEscapeStrip = mountFocusEscapeStrip(viewport, { label: 'Vault Browser' });

    const unsubShortcutNewTab = Store.on('browser:new-tab', ({ instanceId } = {}) => {
      if (!containerEl.isConnected) return;
      if (instanceId && instanceId !== browserInstanceId) return;
      addTab();
    });

    const unsubShortcutCloseTab = Store.on('browser:close-tab', ({ instanceId } = {}) => {
      if (!containerEl.isConnected) return;
      if (instanceId && instanceId !== browserInstanceId) return;
      closeTabWithRestore(state.activeTabId);
    });

    const unsubShortcutDevTools = Store.on('browser:toggle-devtools', ({ instanceId } = {}) => {
      if (!containerEl.isConnected) return;
      if (instanceId && instanceId !== browserInstanceId) return;
      toggleDevToolsDrawer();
    });

    containerEl.__vaultBrowserCleanup = () => {
      unmountEscapeStrip();
      devTools.destroy();
      cleanupNewTab();
      cleanupTabManager();
      state.tabs.forEach((t) => {
        if (t.timer) clearTimeout(t.timer);
        destroyTabBridge(t);
      });
      window.removeEventListener('authProfileReady', onAuthProfileReady);
      document.removeEventListener('click', closeEngineMenu);
      if (typeof unsubSettings === 'function') unsubSettings();
      if (typeof unsubMenuAction === 'function') unsubMenuAction();
      if (typeof unsubShortcutNewTab === 'function') unsubShortcutNewTab();
      if (typeof unsubShortcutCloseTab === 'function') unsubShortcutCloseTab();
      if (typeof unsubShortcutDevTools === 'function') unsubShortcutDevTools();
    };

    // Initial render and boot
    renderTabs();
    renderViewport();
    if (!isHomeUrl(initialUrl)) loadInTab(getActiveTab(), initialUrl);
    renderViewport();

    // Show interactive spotlight tour once per account (Firebase-synced; skip in Incognito)
    if (!isIncognito) {
      window.setTimeout(() => {
        if (containerEl.isConnected) showBrowserGuide(false, containerEl);
      }, 420);
    }
  },

  unmount(containerEl) {
    if (containerEl.__vaultBrowserInstanceId) {
      activityTracker.clearWindowActivity(containerEl.__vaultBrowserInstanceId);
      delete containerEl.__vaultBrowserInstanceId;
    }
    if (containerEl.__vaultBrowserKeydown) {
      document.removeEventListener('keydown', containerEl.__vaultBrowserKeydown, true);
      delete containerEl.__vaultBrowserKeydown;
    }
    if (containerEl.__vaultBrowserCleanup) {
      containerEl.__vaultBrowserCleanup();
      delete containerEl.__vaultBrowserCleanup;
    }
    if (containerEl.__vaultBellCleanup) {
      containerEl.__vaultBellCleanup();
      delete containerEl.__vaultBellCleanup;
    }
    const frames = containerEl.querySelectorAll('iframe');
    frames.forEach(f => {
      try { f.src = 'about:blank'; } catch {}
      f.remove();
    });
  }
};

export default AppManifest;
