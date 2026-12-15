/**
 * debug/index.js - Hidden Vault Debug Console (Konami code or Ctrl+Alt+Shift+D).
 * Shows live Store event bus, FPS/perf, network, localStorage, open windows, and admin tools.
 * Built so I can debug broken Firebase state at school even when DevTools is locked down.
 */
import store from '../../core/Store.js';
import deviceModeManager from '../../core/DeviceModeManager.js';
import debugTelemetryHub from '../../core/DebugTelemetryHub.js';
import soundEngine from '../../core/SoundEngine.js';
import { VAULTOS_VERSION } from '../../core/Version.js';
import { getUiIconSvg } from '../../ui/IconRegistry.js';
import { VDBG, _verifyLiveAdmin, drawFpsCanvas } from './helpers.js';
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
    root.className = 'vdbg-root h-full w-full flex flex-col bg-[#07080d] text-[#e4e6f0] font-sans overflow-hidden';

    const topbar = document.createElement('div');
    topbar.className = 'vdbg-topbar box-border h-[44px] px-[14px] flex items-center justify-between gap-[12px] bg-[#0c0e16] border-b border-solid border-[rgba(255,255,255,0.08)] shrink-0';

    const brand = document.createElement('div');
    brand.className = 'vdbg-brand flex items-center gap-[9px] min-w-0';
    const icoSpan = document.createElement('span');
    icoSpan.style.cssText = 'display:inline-flex;color:#a78bfa;';
    icoSpan.innerHTML = getUiIconSvg('terminal', { size: 16 });
    const titleSpan = document.createElement('span');
    titleSpan.className = 'vdbg-brand-title text-[13px] font-bold tracking-[-0.01em] text-[#f4f5fa] whitespace-nowrap';
    titleSpan.textContent = 'Vault Debug Console';
    const verSpan = document.createElement('span');
    verSpan.className = 'vdbg-brand-ver font-mono text-[11px] text-[#8b8fa8] tabular-nums';
    verSpan.textContent = `v${VAULTOS_VERSION}`;
    brand.append(icoSpan, titleSpan, verSpan);

    const topMeta = document.createElement('div');
    topMeta.className = 'vdbg-top-meta flex items-center gap-[8px] shrink-0';
    const modeBadge = document.createElement('span');
    modeBadge.className = VDBG.badge;
    modeBadge.textContent = `${deviceModeManager.getMode().toUpperCase()} MODE`;
    const roleBadge = document.createElement('span');
    roleBadge.className = VDBG.badge;
    roleBadge.textContent = 'STANDARD';
    topMeta.append(modeBadge, roleBadge);

    topbar.append(brand, topMeta);

    const body = document.createElement('div');
    body.className = 'vdbg-body flex-1 min-h-0 flex max-[720px]:flex-col overflow-hidden';

    const nav = document.createElement('aside');
    nav.className = 'vdbg-nav box-border w-[176px] shrink-0 bg-[#0a0b12] border-r border-solid border-[rgba(255,255,255,0.07)] py-[10px] px-[8px] flex flex-col gap-[4px] overflow-y-auto max-[720px]:w-full max-[720px]:flex-row max-[720px]:overflow-x-auto max-[720px]:border-r-0 max-[720px]:border-b max-[720px]:border-[rgba(255,255,255,0.08)] max-[720px]:py-[6px] max-[720px]:px-[8px]';

    const main = document.createElement('main');
    main.className = 'vdbg-main flex-1 min-w-0 overflow-y-auto pt-[16px] px-[18px] pb-[24px] flex flex-col gap-[14px]';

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
        const isActive = state.activeTab === t.id;
        const navBase = 'vdbg-nav-btn w-full max-[720px]:w-auto max-[720px]:whitespace-nowrap flex items-center gap-[8px] py-[8px] px-[10px] border border-solid border-transparent rounded-[7px] bg-transparent [font-family:inherit] text-[12px] font-semibold cursor-pointer text-left [transition:background_120ms_ease,color_120ms_ease,border-color_120ms_ease] hover:bg-[rgba(255,255,255,0.05)] hover:text-[#f4f5fa]';
        const navTheme = t.admin
          ? `vdbg-nav-btn--admin mt-[8px] border-t-[rgba(255,255,255,0.07)] pt-[10px] max-[720px]:mt-0 max-[720px]:border-t-transparent max-[720px]:pt-[8px] text-[#fcd34d] [&.active]:bg-[rgba(245,158,11,0.16)] [&.active]:border-[rgba(245,158,11,0.42)] [&.active]:text-[#fef08a]`
          : `text-[#9397b0] [&.active]:bg-[rgba(var(--vault-accent-rgb,139,92,246),0.16)] [&.active]:border-[rgba(var(--vault-accent-rgb,139,92,246),0.36)] [&.active]:text-white`;
        btn.className = `${navBase} ${navTheme} ${isActive ? 'active' : ''}`.trim();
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
        roleBadge.className = VDBG.badgeAdmin;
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

