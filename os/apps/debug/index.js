import store from '../../core/Store.js';
import deviceModeManager from '../../core/DeviceModeManager.js';
import debugTelemetryHub from '../../core/DebugTelemetryHub.js';
import soundEngine from '../../core/SoundEngine.js';
import { VAULTOS_VERSION } from '../../core/Version.js';
import { getUiIconSvg } from '../../ui/IconRegistry.js';
import './DebugApp.css';
import { _verifyLiveAdmin, drawFpsCanvas } from './helpers.js';
import { renderBusTab, renderPerfTab, renderNetworkTab } from './diagnosticsTabs.js';
import { renderStorageTab, renderWindowsTab } from './systemTabs.js';
import { renderAdminTab } from './adminTab.js';

export const AppManifest = {
  id: 'vault-debug',
  name: 'Vault Debug Console',
  icon: 'vault-debug',
  category: 'System',
  version: VAULTOS_VERSION,
  hidden: true,
  singleton: true,
  defaultSize: { width: 920, height: 620 },
  minSize: { width: 420, height: 360 },

  mount(containerEl) {
    containerEl.replaceChildren();

    const state = {
      activeTab: 'bus',
      isAdminVerified: false,
      adminUid: null,
      busPaused: false,
      busFilter: '',
      packetPaused: false,
      packetFilter: '',
      selectedVfsPreview: '',
      vfsEntriesCache: [],
      adminStatusText: '',
      adminStatusIsErr: false,
      adminLookupResult: '',
      adminLatestVersionVal: VAULTOS_VERSION,
      disposed: false,
    };

    const root = document.createElement('div');
    root.className = 'vdbg-root';

    const topbar = document.createElement('div');
    topbar.className = 'vdbg-topbar';

    const brand = document.createElement('div');
    brand.className = 'vdbg-brand';
    const icoSpan = document.createElement('span');
    icoSpan.style.cssText = 'display:inline-flex;color:#a78bfa;';
    icoSpan.innerHTML = getUiIconSvg('terminal', { size: 16 });
    const titleSpan = document.createElement('span');
    titleSpan.className = 'vdbg-brand-title';
    titleSpan.textContent = 'Vault Debug Console';
    const verSpan = document.createElement('span');
    verSpan.className = 'vdbg-brand-ver';
    verSpan.textContent = `v${VAULTOS_VERSION}`;
    brand.append(icoSpan, titleSpan, verSpan);

    const topMeta = document.createElement('div');
    topMeta.className = 'vdbg-top-meta';
    const modeBadge = document.createElement('span');
    modeBadge.className = 'vdbg-badge';
    modeBadge.textContent = `${deviceModeManager.getMode().toUpperCase()} MODE`;
    const roleBadge = document.createElement('span');
    roleBadge.className = 'vdbg-badge';
    roleBadge.textContent = 'STANDARD';
    topMeta.append(modeBadge, roleBadge);

    topbar.append(brand, topMeta);

    const body = document.createElement('div');
    body.className = 'vdbg-body';

    const nav = document.createElement('aside');
    nav.className = 'vdbg-nav';

    const main = document.createElement('main');
    main.className = 'vdbg-main';

    body.append(nav, main);
    root.append(topbar, body);
    containerEl.appendChild(root);

    const TABS = [
      { id: 'bus', label: 'Bus & Logs', icon: 'activity' },
      { id: 'perf', label: 'Performance', icon: 'bolt' },
      { id: 'network', label: 'Network & Sync', icon: 'globe' },
      { id: 'storage', label: 'Storage & VFS', icon: 'folder' },
      { id: 'windows', label: 'Windows & Keys', icon: 'layers' }
    ];

    const renderNav = () => {
      nav.replaceChildren();
      const items = [...TABS];
      if (state.isAdminVerified) {
        items.push({ id: 'admin', label: 'Admin Control', icon: 'shield', admin: true });
      }
      for (const t of items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `vdbg-nav-btn ${t.admin ? 'vdbg-nav-btn--admin' : ''} ${state.activeTab === t.id ? 'active' : ''}`.trim();
        const ic = document.createElement('span');
        ic.style.display = 'inline-flex';
        ic.innerHTML = getUiIconSvg(t.icon, { size: 14 });
        const lb = document.createElement('span');
        lb.textContent = t.label;
        btn.append(ic, lb);
        btn.addEventListener('click', () => {
          soundEngine.playClick();
          state.activeTab = t.id;
          renderNav();
          renderMain();
        });
        nav.appendChild(btn);
      }
    };

    const ctx = { main, state, renderMain: () => renderMain() };

    const renderMain = () => {
      state.activeFpsCanvas = null;
      state.activeFpsValEl = null;
      state.activeHeapValEl = null;
      main.replaceChildren();
      if (state.activeTab === 'bus') renderBusTab(ctx);
      else if (state.activeTab === 'perf') renderPerfTab(ctx);
      else if (state.activeTab === 'network') renderNetworkTab(ctx);
      else if (state.activeTab === 'storage') renderStorageTab(ctx);
      else if (state.activeTab === 'windows') renderWindowsTab(ctx);
      else if (state.activeTab === 'admin') renderAdminTab(ctx);
    };

    const unsubTelemetry = debugTelemetryHub.subscribeLive((kind) => {
      if (state.disposed || !containerEl.isConnected) return;
      if (kind === 'fps' && state.activeTab === 'perf') {
        if (state.activeFpsValEl) state.activeFpsValEl.textContent = `${debugTelemetryHub.getCurrentFps()} FPS`;
        if (state.activeHeapValEl && performance.memory) {
          state.activeHeapValEl.textContent = `${(performance.memory.usedJSHeapSize / 1048576).toFixed(1)} MB`;
        }
        if (state.activeFpsCanvas) drawFpsCanvas(state.activeFpsCanvas);
      } else if (kind === 'packet' && state.activeTab === 'admin' && !state.packetPaused) {
        renderMain();
      }
    });

    const unsubShortcut = store.on('shortcut:triggered', () => {
      if (!state.disposed && state.activeTab === 'windows') renderMain();
    });

    // Perform live Firebase admin verification (never trust client flags blindly)
    _verifyLiveAdmin().then(({ isAdmin, uid }) => {
      if (state.disposed || !containerEl.isConnected) return;
      state.isAdminVerified = isAdmin;
      state.adminUid = uid;
      if (isAdmin) {
        roleBadge.textContent = 'ADMIN VERIFIED';
        roleBadge.className = 'vdbg-badge vdbg-badge--admin';
        // Preload current System/latestVersion
        try {
          window.database?.ref('System/latestVersion').once('value').then((s) => {
            if (typeof s.val() === 'string' && s.val().trim()) {
              state.adminLatestVersionVal = s.val().trim();
            }
          }).catch(() => {});
        } catch {}
      }
      renderNav();
    });

    renderNav();
    renderMain();

    return () => {
      state.disposed = true;
      unsubTelemetry?.();
      unsubShortcut?.();
      containerEl.replaceChildren();
    };
  }
};

export default AppManifest;

