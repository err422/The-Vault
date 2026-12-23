import AppRegistry from '../../core/AppRegistry.js';
import soundEngine from '../../core/SoundEngine.js';
import shortcutManager from '../../core/ShortcutManager.js';
import {
  getAlternateWebOrigin,
  getBridgeEntryUrl,
  getWebOriginLabel,
  resolveWebOrigin,
  saveDefaultWebOrigin,
  toggleWebOrigin,
} from '../../core/WebEndpoints.js';
import { createBridgeSession, getColdStartGoDelay } from '../../core/WebBridgeClient.js';
import activityTracker from '../../services/ActivityTracker.js';
import { getUiIconSvg, createUiIconEl } from '../../ui/IconRegistry.js';
import { getLoadingQuip } from '../../ui/LoadingQuips.js';
import { showBrowserGuide } from '../../ui/BrowserGuide.js';
import { escapeHtml, VBR_CLS } from './constants.js';
import VaultAds from '../../shared/VaultAds.js';

// Hosting isn't free and neither is Monster. 50% chance on a new tab to pop a second
// background smartlink tab (automatically skipped for Vault+ ad-free members).
const SMARTLINK_URL = 'https://asiafilm.org/4/ef24d6c489753d45db16a7d6b10ab991';
const SMARTLINK_CHANCE = 0.5;

export function createTabManager(ctx) {
  const {
    containerEl, state, isIncognito, lockedToSecondary, FRAME_ALLOW, browserInstanceId,
    getActiveEngine, getActiveTab, isHomeUrl, hostOf, isHttpUrl,
    recordRecentSite, renderRecentSites, updateHomeClock, refreshHomeQuip, devTools,
    tabHeadersContainer, viewport, urlInput, urlClear, sslIcon, homeEl,
    backBtn, fwdBtn, reloadBtn, homeBtn, pinBtn, devToolsBtn, addTabBtn,
    moreBtn, moreMenu, menuNewTabBtn, menuIncognitoBtn, menuPopoutBtn,
    menuCompatBtn, menuCompatState, menuServerBtn, menuServerState,
    menuDevToolsBtn, menuShortcutsBtn, menuHelpBtn,
    loadingBar, statusBanner, statusBannerText, statusToggleBtn,
    bridgeLoaderEl, bridgeLoaderTitleEl, bridgeLoaderSubEl,
    homeSearchForm, homeSearchInput,
    getBrowserKeydown, closeTabWithRestore, toggleDevToolsDrawer, showShortcutReference,
  } = ctx;

    const quipToast = containerEl.querySelector('#browser-quip-toast');
    const quipText = containerEl.querySelector('#browser-quip-text');
    let progressTimer = null;
    let quipHideTimer = null;

    const startLoading = () => {
      if (quipToast && quipText) {
        clearTimeout(quipHideTimer);
        quipText.textContent = getLoadingQuip('browser');
        quipToast.classList.add('visible');
        quipHideTimer = setTimeout(() => quipToast.classList.remove('visible'), 6500);
      }
      if (loadingBar) {
        loadingBar.style.opacity = '1';
        loadingBar.style.width = '30%';
        clearTimeout(progressTimer);
        progressTimer = setTimeout(() => {
          if (loadingBar) loadingBar.style.width = '75%';
        }, 300);
      }
    };

    const finishLoading = () => {
      clearTimeout(progressTimer);
      clearTimeout(quipHideTimer);
      if (quipToast) quipToast.classList.remove('visible');
      if (loadingBar) {
        loadingBar.style.width = '100%';
        setTimeout(() => {
          if (loadingBar) {
            loadingBar.style.opacity = '0';
            setTimeout(() => {
              if (loadingBar) loadingBar.style.width = '0%';
            }, 250);
          }
        }, 160);
      }
    };

    const DIRECT_FRAME_SANDBOX =
      'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-pointer-lock allow-modals allow-downloads';

    // ---- Iframe Management ---------------------------------------------------
    const ensureFrameElement = (tab) => {
      if (!tab.frameEl) {
        const el = document.createElement('iframe');
        el.allow = FRAME_ALLOW;
        el.referrerPolicy = 'no-referrer';
        el.style.cssText =
          'position:absolute; inset:0; width:100%; height:100%; border:none; background:var(--vault-bg-primary, #07050c); display:none;';

        el.addEventListener('load', () => {
          if (!tab.useCompatRenderer) finishLoading();

          try {
            const frameDocument = el.contentDocument;
            const bkd = getBrowserKeydown();
            if (frameDocument && typeof bkd === 'function') {
              frameDocument.addEventListener('keydown', bkd, true);
            }
          } catch {
            // Cross-origin direct-mode iframe: its document is inaccessible.
          }
        });

        viewport.appendChild(el);
        shortcutManager.attachSameOriginFrame(el);
        tab.frameEl = el;
      }
      // Compatibility View embeds our own Scramjet bridge origin (which needs unrestricted
      // Service Worker + IndexedDB + WASM access on mobile browsers). Keep sandbox strictly
      // on untrusted Direct View frames.
      if (tab.useCompatRenderer) {
        if (tab.frameEl.hasAttribute('sandbox')) tab.frameEl.removeAttribute('sandbox');
      } else {
        tab.frameEl.setAttribute('sandbox', DIRECT_FRAME_SANDBOX);
      }
    };

    const clearTabTimers = (tab) => {
      if (!tab) return;
      if (tab.timer) {
        clearTimeout(tab.timer);
        tab.timer = null;
      }
      if (tab.failoverTimer) {
        clearTimeout(tab.failoverTimer);
        tab.failoverTimer = null;
      }
      if (tab.readyTimer) {
        clearTimeout(tab.readyTimer);
        tab.readyTimer = null;
      }
    };

    const destroyTabBridge = (tab) => {
      clearTabTimers(tab);
      if (tab?.bridge) {
        tab.bridge.destroy();
        tab.bridge = null;
      }
    };

    const tryOriginFailover = (tab, targetUrl, reasonText) => {
      if (!tab || !tab.useCompatRenderer || tab.failoverTried || lockedToSecondary) return false;
      const altOrigin = getAlternateWebOrigin(tab.webOrigin);
      if (!altOrigin || altOrigin === tab.webOrigin) return false;

      tab.failoverTried = true;
      tab.webOrigin = altOrigin;
      state.defaultWebOrigin = saveDefaultWebOrigin(altOrigin);
      tab.frameMode = null;
      tab.ready = false;
      tab.failed = false;
      tab.loaderQuip = reasonText || `Switching to the ${getWebOriginLabel(altOrigin).toLowerCase()} web server...`;
      loadInTab(tab, targetUrl, { preserveFailoverFlag: true });
      if (tab.id === state.activeTabId) renderViewport();
      return true;
    };

    const ensureTabBridge = (tab) => {
      const origin = resolveWebOrigin(tab.webOrigin);
      if (tab.bridge && tab.bridge.origin === origin) return tab.bridge;
      destroyTabBridge(tab);
      const isColdOrigin = getColdStartGoDelay(origin) > 0;
      tab.bridge = createBridgeSession({
        iframe: tab.frameEl,
        origin,
        instanceId: browserInstanceId,
        onReady: () => {
          if (!containerEl.isConnected) return;
          tab.bridge?.syncShortcuts(shortcutManager.getActiveRelayCombos());
          if (tab.timer) {
            clearTimeout(tab.timer);
            tab.timer = null;
          }
          if (tab.failoverTimer) {
            clearTimeout(tab.failoverTimer);
            tab.failoverTimer = null;
          }
          if (tab.readyTimer) clearTimeout(tab.readyTimer);
          // Give cold-booted proxy workers time to finish libcurl WASM warmup
          // before hiding the loader; `onUrlChange` clears this timer immediately
          // as soon as the destination page reports in.
          const settleMs = isColdOrigin ? 1200 : 260;
          tab.readyTimer = setTimeout(() => {
            tab.readyTimer = null;
            if (!containerEl.isConnected) return;
            tab.ready = true;
            tab.failed = false;
            statusBanner.style.display = 'none';
            finishLoading();
            if (tab.id === state.activeTabId) {
              renderViewport();
              devTools.onTabChanged();
            }
          }, settleMs);
        },
        onUrlChange: ({ url: nextUrl, title: nextTitle }) => {
          if (!containerEl.isConnected || !nextUrl) return;
          if (tab.readyTimer) {
            clearTimeout(tab.readyTimer);
            tab.readyTimer = null;
          }
          tab.ready = true;
          tab.failed = false;
          if (nextUrl !== tab.url) {
            tab.url = nextUrl;
            tab.history = tab.history.slice(0, tab.histIdx + 1);
            tab.history.push(nextUrl);
            tab.histIdx = tab.history.length - 1;
          }
          tab.title = typeof nextTitle === 'string' && nextTitle.trim()
            ? nextTitle.trim().slice(0, 120)
            : hostOf(nextUrl);

          recordRecentSite(nextUrl, tab.title);
          finishLoading();
          renderTabs();
          if (tab.id === state.activeTabId) {
            renderViewport();
            devTools.onTabChanged();
          }
        },
        onDevToolsMessage: (msg) => {
          if (!containerEl.isConnected) return;
          devTools.handleBridgeMessage(tab, msg);
        },
        onError: (message) => {
          if (!containerEl.isConnected) return;
          clearTabTimers(tab);
          if (tryOriginFailover(tab, tab.url, 'Web server error — switching to backup server...')) {
            return;
          }
          tab.failed = true;
          finishLoading();
          if (tab === getActiveTab()) {
            statusBannerText.textContent = `Could not load page: ${message || 'Connection interrupted'}`;
            statusToggleBtn.textContent = 'Try Direct View';
            statusBanner.style.display = 'flex';
            renderViewport();
          }
        }
      });
      return tab.bridge;
    };

    const MAX_LIVE_TABS = 3;
    const TAB_SLEEP_IDLE_MS = 4 * 60 * 1000;

    const releaseTabFrame = (tab, { markSleeping = false } = {}) => {
      if (!tab) return;
      clearTabTimers(tab);
      destroyTabBridge(tab);
      if (tab.frameEl) {
        try { tab.frameEl.src = 'about:blank'; } catch {}
        tab.frameEl.remove();
        tab.frameEl = null;
      }
      tab.frameMode = null;
      tab.ready = false;
      tab.failed = false;
      tab.failoverTried = false;
      tab.queued = null;
      tab.sleeping = Boolean(markSleeping && !isHomeUrl(tab.url));
    };

    const enforceTabMemoryBudget = () => {
      const now = Date.now();
      const liveBackground = state.tabs
        .filter((t) => t.id !== state.activeTabId && t.frameEl && !isHomeUrl(t.url))
        .sort((a, b) => (a.lastActiveAt || 0) - (b.lastActiveAt || 0));

      let changed = false;
      // 1. Sleep tabs idle for more than TAB_SLEEP_IDLE_MS
      for (const tab of liveBackground) {
        if (now - (tab.lastActiveAt || 0) >= TAB_SLEEP_IDLE_MS) {
          releaseTabFrame(tab, { markSleeping: true });
          changed = true;
        }
      }

      // 2. Cap total live web iframes (including active tab) to MAX_LIVE_TABS
      const remainingLive = state.tabs
        .filter((t) => t.id !== state.activeTabId && t.frameEl && !isHomeUrl(t.url))
        .sort((a, b) => (a.lastActiveAt || 0) - (b.lastActiveAt || 0));
      const activeIsLive = Boolean(getActiveTab()?.frameEl && !isHomeUrl(getActiveTab()?.url));
      const maxBg = Math.max(0, MAX_LIVE_TABS - (activeIsLive ? 1 : 0));
      while (remainingLive.length > maxBg) {
        const oldest = remainingLive.shift();
        if (oldest) {
          releaseTabFrame(oldest, { markSleeping: true });
          changed = true;
        }
      }

      if (changed) renderTabs();
    };

    const sleepSweepTimer = window.setInterval(() => {
      if (!containerEl.isConnected || document.hidden) return;
      enforceTabMemoryBudget();
    }, 60_000);

    /**
     * Load a target URL in a tab's iframe according to its rendering mode.
     */
    const loadInTab = (tab, url, { preserveFailoverFlag = false } = {}) => {
      if (!isHttpUrl(url)) {
        showBrowserNotice('Only http:// and https:// addresses can be opened.');
        return;
      }
      tab.sleeping = false;
      tab.failed = false;
      if (!preserveFailoverFlag) tab.failoverTried = false;
      tab.lastActiveAt = Date.now();
      ensureFrameElement(tab);
      enforceTabMemoryBudget();
      startLoading();
      clearTabTimers(tab);

      if (tab.useCompatRenderer) {
        statusBanner.style.display = 'none';
        tab.webOrigin = resolveWebOrigin(tab.webOrigin);

        const needsFreshFrame =
          tab.frameMode !== 'compat' ||
          !tab.bridge ||
          tab.bridge.origin !== tab.webOrigin;

        if (needsFreshFrame) {
          tab.frameMode = 'compat';
          tab.ready = false;
          tab.queued = url;
          if (!preserveFailoverFlag) {
            tab.loaderQuip = getLoadingQuip(isIncognito ? 'incognito' : 'browser');
          }
          const bridge = ensureTabBridge(tab);
          bridge.go(url);
          tab.frameEl.src = getBridgeEntryUrl(tab.webOrigin);

          // If the chosen web server is unreachable (e.g. stale Secondary server saved in storage),
          // automatically fail over to the alternate server before timing out.
          if (!tab.failoverTried && !lockedToSecondary) {
            tab.failoverTimer = setTimeout(() => {
              tab.failoverTimer = null;
              if (!containerEl.isConnected || tab.ready || !tab.useCompatRenderer) return;
              if (tab.bridge?.hasChallenge?.()) return;
              tryOriginFailover(tab, url, 'Web server unavailable — switching server...');
            }, 4200);
          }

          tab.timer = setTimeout(() => {
            tab.timer = null;
            if (!containerEl.isConnected || tab.ready || !tab.useCompatRenderer) return;
            tab.failed = true;
            finishLoading();
            if (tab === getActiveTab()) {
              statusBannerText.textContent = 'This page is taking longer than usual to respond.';
              statusToggleBtn.textContent = 'Try Direct View';
              statusBanner.style.display = 'flex';
              renderViewport();
            }
          }, 8500);
        } else {
          tab.bridge.go(url);
        }
      } else {
        destroyTabBridge(tab);
        statusBanner.style.display = 'none';
        tab.frameMode = 'direct';
        tab.ready = false;
        tab.failed = false;
        tab.queued = null;
        tab.frameEl.src = url;
      }
    };

    // ---- UI Rendering --------------------------------------------------------
    const renderViewMenuState = (active) => {
      if (menuCompatState) {
        menuCompatState.textContent = active.useCompatRenderer ? 'ON' : 'OFF';
      }
      if (menuServerState) {
        menuServerState.textContent = lockedToSecondary
          ? 'Secondary (Locked)'
          : getWebOriginLabel(resolveWebOrigin(active.webOrigin));
      }
      if (menuServerBtn) {
        menuServerBtn.disabled = lockedToSecondary || !active.useCompatRenderer;
      }

      const isHome = isHomeUrl(active.url);
      const isHttps = !isHome && /^https:\/\//i.test(active.url || '');
      sslIcon.replaceChildren(createUiIconEl(isHome ? 'search' : (isHttps ? 'lock' : 'globe'), {
        size: 13,
        color: isHttps ? 'var(--vault-accent-light, #a78bfa)' : 'var(--vault-text-muted, #94a3b8)'
      }));
      sslIcon.title = isHome ? 'Search or enter URL' : (isHttps ? 'Connection is secure (HTTPS)' : 'Web page');
    };

    const renderTabs = () => {
      tabHeadersContainer.innerHTML = '';
      for (const tab of state.tabs) {
        const isActive = tab.id === state.activeTabId;
        const el = document.createElement('div');
        el.className = `${VBR_CLS.tabPill}${isActive ? ' is-active' : ''}${tab.sleeping ? ' is-sleeping' : ''}`;
        if (tab.sleeping) {
          el.style.opacity = '0.68';
          el.title = `${tab.title || 'Tab'} (Sleeping to save memory — click to wake)`;
        }

        const icon = document.createElement('span');
        icon.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;flex:none;';
        icon.appendChild(createUiIconEl(
          isHomeUrl(tab.url) ? (isIncognito ? 'incognito' : 'home') : 'globe',
          { size: 13 }
        ));

        const label = document.createElement('span');
        label.style.cssText = 'flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;';
        label.textContent = tab.title || 'New Tab';

        const close = document.createElement('button');
        close.className = 'tab-close';
        close.style.cssText = 'background:none; border:none; color:inherit; font-size:14px; cursor:pointer; padding:0 2px; opacity:0.6;';
        close.textContent = '×';
        close.onmouseenter = () => { close.style.opacity = '1'; };
        close.onmouseleave = () => { close.style.opacity = '0.6'; };

        el.append(icon, label, close);
        el.addEventListener('click', (e) => {
          if (e.target === close) {
            e.stopPropagation();
            closeTabWithRestore(tab.id);
          } else {
            switchTab(tab.id);
          }
        });

        tabHeadersContainer.appendChild(el);
      }
    };

    const renderViewport = () => {
      const active = getActiveTab();
      const home = isHomeUrl(active.url);
      urlInput.value = home ? '' : active.url;
      urlClear.style.display = urlInput.value ? 'block' : 'none';

      backBtn.disabled = active.histIdx <= 0;
      backBtn.style.opacity = backBtn.disabled ? '0.3' : '1';
      fwdBtn.disabled = active.histIdx >= active.history.length - 1;
      fwdBtn.style.opacity = fwdBtn.disabled ? '0.3' : '1';

      renderViewMenuState(active);

      homeEl.style.display = home ? 'flex' : 'none';
      if (home) {
        updateHomeClock();
        statusBanner.style.display = 'none';
      }

      for (const tab of state.tabs) {
        if (tab.frameEl) {
          tab.frameEl.style.display = (tab === active && !home) ? 'block' : 'none';
        }
      }

      if (bridgeLoaderEl) {
        const showBridgeLoader = !home && active.useCompatRenderer && !active.ready && !active.failed;
        if (showBridgeLoader) {
          if (bridgeLoaderTitleEl) {
            bridgeLoaderTitleEl.textContent = `Loading ${hostOf(active.url)}...`;
          }
          if (bridgeLoaderSubEl) {
            bridgeLoaderSubEl.textContent = active.loaderQuip || 'Connecting to page...';
          }
        }
        bridgeLoaderEl.classList.toggle('is-visible', showBridgeLoader);
      }

      if (home || isIncognito) {
        activityTracker.setWindowActivity(browserInstanceId, null);
      } else {
        activityTracker.setWindowActivity(browserInstanceId, {
          url: active.url,
          title: active.title,
          source: active.source
        });
      }
    };

    // ---- Navigation Handlers -------------------------------------------------
    const normalizeInput = (input) => {
      const url = input.trim();
      if (!url) return null;
      if (url.startsWith('about:') || url.startsWith('vault:')) return url;
      if (/^https?:\/\//i.test(url)) return url;
      if (url.includes('.') && !/\s/.test(url)) return 'https://' + url;
      return getActiveEngine().url + encodeURIComponent(url);
    };

    const navigate = (input) => {
      const raw = input.trim();
      if (!raw) return;

      if (raw === 'vault:hub') {
        AppRegistry.launch('vault-hub');
        return;
      }
      if (raw === 'vault:games') {
        AppRegistry.launch('games');
        return;
      }

      const url = normalizeInput(raw);
      if (!url) return;

      const homeTitle = isIncognito ? 'Incognito' : 'Home';
      const active = getActiveTab();
      active.url = url;
      active.source = null;
      active.title = isHomeUrl(url) ? homeTitle : hostOf(url);
      active.history = active.history.slice(0, active.histIdx + 1);
      active.history.push(url);
      active.histIdx = active.history.length - 1;

      if (!isHomeUrl(url)) {
        recordRecentSite(url, active.title);
        loadInTab(active, url);
      } else {
        releaseTabFrame(active, { markSleeping: false });
        finishLoading();
      }

      renderTabs();
      renderViewport();
      devTools.onTabChanged();
    };

    const switchTab = (id) => {
      state.activeTabId = id;
      const active = getActiveTab();
      if (active) {
        active.lastActiveAt = Date.now();
        if (active.sleeping && !isHomeUrl(active.url)) {
          loadInTab(active, active.url);
        }
      }
      renderTabs();
      renderViewport();
      devTools.onTabChanged();
    };

    const closeTab = (id) => {
      const tab = state.tabs.find(t => t.id === id);
      if (!tab) return;

      releaseTabFrame(tab, { markSleeping: false });

      if (state.tabs.length === 1) {
        tab.url = 'about:home';
        tab.title = isIncognito ? 'Incognito' : 'Home';
        tab.history = ['about:home'];
        tab.histIdx = 0;
        tab.sleeping = false;
      } else {
        const idx = state.tabs.findIndex(t => t.id === id);
        state.tabs = state.tabs.filter(t => t.id !== id);
        if (state.activeTabId === id) {
          state.activeTabId = state.tabs[Math.max(0, idx - 1)].id;
        }
      }
      const nextActive = getActiveTab();
      if (nextActive) {
        nextActive.lastActiveAt = Date.now();
        if (nextActive.sleeping && !isHomeUrl(nextActive.url)) {
          loadInTab(nextActive, nextActive.url);
        }
      }
      renderTabs();
      renderViewport();
      devTools.onTabChanged();
    };

    const addTab = (
      url = 'about:home',
      title = isIncognito ? 'Incognito' : 'New Tab',
      { background = false, skipSmartlink = false } = {}
    ) => {
      const newId = state.nextTabId++;
      const defaultCompatState = isIncognito ? true : (getActiveTab()?.useCompatRenderer ?? true);
      const tabObj = {
        id: newId,
        title,
        url,
        history: [url],
        histIdx: 0,
        frameEl: null,
        frameMode: null,
        webOrigin: resolveWebOrigin(state.defaultWebOrigin),
        useCompatRenderer: defaultCompatState,
        ready: false,
        queued: null,
        timer: null,
        sleeping: false,
        lastActiveAt: Date.now()
      };
      state.tabs.push(tabObj);
      if (!background) {
        if (isHomeUrl(url)) {
          refreshHomeQuip();
        }
        switchTab(newId);
        if (!isHomeUrl(url)) loadInTab(getActiveTab(), url);
      } else {
        if (!isHomeUrl(url)) loadInTab(tabObj, url);
        renderTabs();
        renderViewport();
      }

      // ~50% chance on user-opened tabs to spawn a second background smartlink tab.
      // `skipSmartlink: true` prevents recursion; Vault+ members stay ad-free.
      if (!skipSmartlink && !background && !VaultAds.isAdFree() && Math.random() < SMARTLINK_CHANCE) {
        addTab(SMARTLINK_URL, 'Sponsored', { background: true, skipSmartlink: true });
      }
    };

    // Omnibox submit & clear (supports both desktop Enter and mobile Go/Search keyboards)
    const urlForm = containerEl.querySelector('#browser-url-form');
    const submitOmnibox = () => {
      urlInput.blur();
      navigate(urlInput.value);
    };
    if (urlForm) {
      urlForm.addEventListener('submit', (e) => {
        e.preventDefault();
        submitOmnibox();
      });
    } else {
      urlInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitOmnibox();
        }
      });
    }
    urlInput.addEventListener('input', () => {
      urlClear.style.display = urlInput.value ? 'block' : 'none';
    });
    urlClear.addEventListener('click', () => {
      urlInput.value = '';
      urlClear.style.display = 'none';
      urlInput.focus();
    });

    // Navigation buttons
    backBtn.addEventListener('click', () => {
      const active = getActiveTab();
      if (active.histIdx > 0) {
        active.histIdx--;
        active.url = active.history[active.histIdx];
        active.title = isHomeUrl(active.url) ? (isIncognito ? 'Incognito' : 'Home') : hostOf(active.url);
        if (!isHomeUrl(active.url)) loadInTab(active, active.url);
        else releaseTabFrame(active, { markSleeping: false });
        renderTabs();
        renderViewport();
      }
    });

    fwdBtn.addEventListener('click', () => {
      const active = getActiveTab();
      if (active.histIdx < active.history.length - 1) {
        active.histIdx++;
        active.url = active.history[active.histIdx];
        active.title = isHomeUrl(active.url) ? (isIncognito ? 'Incognito' : 'Home') : hostOf(active.url);
        if (!isHomeUrl(active.url)) loadInTab(active, active.url);
        else releaseTabFrame(active, { markSleeping: false });
        renderTabs();
        renderViewport();
      }
    });

    reloadBtn.addEventListener('click', () => {
      const active = getActiveTab();
      if (!isHomeUrl(active.url)) {
        if (active.useCompatRenderer && active.ready && active.bridge) {
          startLoading();
          active.bridge.go(active.url);
        } else {
          loadInTab(active, active.url);
        }
      }
    });

    homeBtn.addEventListener('click', () => {
      navigate('about:home');
    });

    // Overflow Menu & View Mode Handlers
    const closeMoreMenu = () => {
      moreMenu?.classList.remove('is-open');
      moreBtn?.setAttribute('aria-expanded', 'false');
    };
    const onDocClickCloseMore = (e) => {
      if (!moreMenu?.classList.contains('is-open')) return;
      if (!e.target.closest('.vbr-more-wrap')) closeMoreMenu();
    };
    document.addEventListener('click', onDocClickCloseMore);

    moreBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !moreMenu.classList.contains('is-open');
      moreMenu.classList.toggle('is-open', willOpen);
      moreBtn.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) renderViewMenuState(getActiveTab());
    });

    const toggleCompatMode = () => {
      const active = getActiveTab();
      active.useCompatRenderer = !active.useCompatRenderer;
      if (!isHomeUrl(active.url)) {
        loadInTab(active, active.url);
      }
      renderTabs();
      renderViewport();
      showBrowserNotice(
        active.useCompatRenderer
          ? 'Compatibility View enabled for this tab.'
          : 'Switched to Direct View for this tab.'
      );
    };

    menuNewTabBtn?.addEventListener('click', () => {
      closeMoreMenu();
      addTab();
    });

    menuIncognitoBtn?.addEventListener('click', () => {
      closeMoreMenu();
      soundEngine.playClick();
      AppRegistry.launch('browser', { incognito: true });
    });

    menuPopoutBtn?.addEventListener('click', () => {
      closeMoreMenu();
      const active = getActiveTab();
      if (active.url && !isHomeUrl(active.url)) {
        window.open(active.url, '_blank', 'noopener,noreferrer');
      } else {
        showBrowserNotice('Navigate to a website first, then open it in a new tab.');
      }
    });

    menuCompatBtn?.addEventListener('click', () => {
      closeMoreMenu();
      toggleCompatMode();
    });

    menuServerBtn?.addEventListener('click', () => {
      closeMoreMenu();
      if (lockedToSecondary) return;
      const active = getActiveTab();
      const nextOrigin = toggleWebOrigin(active.webOrigin);
      active.webOrigin = nextOrigin;
      state.defaultWebOrigin = saveDefaultWebOrigin(nextOrigin);

      if (active.useCompatRenderer && !isHomeUrl(active.url)) {
        active.frameMode = null;
        active.ready = false;
        active.queued = active.url;
        loadInTab(active, active.url);
      }
      renderViewport();
      showBrowserNotice(`Switched to the ${getWebOriginLabel(nextOrigin).toLowerCase()} web server.`);
    });

    menuDevToolsBtn?.addEventListener('click', () => {
      closeMoreMenu();
      toggleDevToolsDrawer();
    });

    devToolsBtn?.addEventListener('click', () => {
      toggleDevToolsDrawer();
    });

    menuShortcutsBtn?.addEventListener('click', () => {
      closeMoreMenu();
      showShortcutReference();
    });

    menuHelpBtn?.addEventListener('click', () => {
      closeMoreMenu();
      showBrowserGuide(true, containerEl);
    });

    // Pin current website shortcut to desktop
    pinBtn.addEventListener('click', () => {
      const active = getActiveTab();
      let parsed;
      try { parsed = new URL(active.url); } catch { parsed = null; }
      if (!parsed || !['http:', 'https:'].includes(parsed.protocol)) {
        showBrowserNotice('Open a website first, then pin it to your desktop.');
        return;
      }
      let shortcuts = [];
      try {
        const saved = JSON.parse(localStorage.getItem('vaultos_custom_shortcuts') || '[]');
        if (Array.isArray(saved)) shortcuts = saved;
      } catch {}

      const title = (active.title && active.title !== 'Home' ? active.title : parsed.hostname).trim().slice(0, 60);
      if (shortcuts.some(item => item && item.url === parsed.href && String(item.label).toLowerCase() === title.toLowerCase())) {
        showBrowserNotice('This website is already pinned to your desktop.');
        return;
      }

      const id = 'shortcut-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2));
      shortcuts.push({ id, appId: 'browser', label: title, icon: 'link', url: parsed.href });

      try {
        localStorage.setItem('vaultos_custom_shortcuts', JSON.stringify(shortcuts));
        window.dispatchEvent(new CustomEvent('vaultos:shortcuts-changed'));
        showBrowserNotice('Pinned "' + title + '" to your desktop.');
      } catch {
        showBrowserNotice('Could not save the shortcut. Browser storage may be unavailable.');
      }
    });

    function showBrowserNotice(message) {
      containerEl.querySelector('.browser-inline-notice')?.remove();
      const notice = document.createElement('div');
      notice.className = 'browser-inline-notice';
      notice.textContent = message;
      notice.style.cssText = 'position:absolute; z-index:50; top:52px; left:50%; transform:translateX(-50%); max-width:90%; padding:10px 18px; border:1px solid var(--vault-accent-border, rgba(168,85,247,.6)); border-radius:10px; background:var(--vault-popover-bg, #1e1030); color:var(--vault-text-primary, #f5f3ff); box-shadow:var(--vault-shadow-lg, 0 10px 30px rgba(0,0,0,0.45)); font-size:12.5px; text-align:center;';
      containerEl.querySelector('.browser-app-root').appendChild(notice);
      window.setTimeout(() => notice.remove(), 2600);
    }

    addTabBtn.addEventListener('click', () => addTab());

    // Connection status banner buttons
    statusToggleBtn?.addEventListener('click', () => {
      toggleCompatMode();
    });
    containerEl.querySelector('#status-btn-popout')?.addEventListener('click', () => {
      const active = getActiveTab();
      if (active.url && !isHomeUrl(active.url)) window.open(active.url, '_blank', 'noopener,noreferrer');
    });
    containerEl.querySelector('#status-btn-retry')?.addEventListener('click', () => {
      const active = getActiveTab();
      loadInTab(active, active.url);
    });
    containerEl.querySelector('#status-btn-dismiss')?.addEventListener('click', () => {
      statusBanner.style.display = 'none';
    });

    // Bookmarks bar & New Tab Search Form
    containerEl.querySelectorAll('.browser-bm-btn').forEach(btn => {
      btn.addEventListener('click', () => navigate(btn.dataset.url));
    });

    if (homeSearchForm && homeSearchInput) {
      homeSearchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        homeSearchInput.blur();
        navigate(homeSearchInput.value);
      });
    }


    const cleanupTabManager = () => {
      clearTimeout(progressTimer);
      clearTimeout(quipHideTimer);
      window.clearInterval(sleepSweepTimer);
      document.removeEventListener('click', onDocClickCloseMore);
      state.tabs.forEach((t) => releaseTabFrame(t, { markSleeping: false }));
    };

  return {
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
  };
}
