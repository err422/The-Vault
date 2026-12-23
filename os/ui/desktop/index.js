/**
 * ============================================================================
 *  Desktop.js — Main Desktop Surface (Real Icon Sizing + Freeform / Grid)
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  Before today, "Desktop Icon Size" and "Snap Icons to Grid" in Settings
 *  were literally decorative museum pieces. Now:
 *   - Switching Small / Medium / Large immediately resizes tiles, artwork,
 *     labels, and grid cell math.
 *   - Turning Snap Icons to Grid OFF lets you drop icons anywhere to the exact
 *     pixel, and "Tidy Up Icons" (Settings or right-click) snaps the chaos
 *     back into neat columns.
 * ============================================================================
 */

import Store from '../../core/Store.js';
import settingsManager from '../../core/SettingsManager.js';
import soundEngine from '../../core/SoundEngine.js';
import AppRegistry from '../../core/AppRegistry.js';
import appPackageManager from '../../core/AppPackageManager.js';
import virtualFS from '../../core/VirtualFS.js';
import { showContextMenu } from '../ContextMenu.js';
import { maybeTriggerChaos } from '../../core/VaultChaos.js';
import { renderIconInto, isAppIconKey, getCrownSvg, getUiIconSvg } from '../IconRegistry.js';
import ambientWallpaperEngine from '../AmbientWallpaperEngine.js';
import desktopWidgets from '../DesktopWidgets.js';
import { getLoadingQuip } from '../LoadingQuips.js';
import {
  GRID_PAD_X,
  GRID_PAD_Y,
  registerDesktopGridSurface,
  getDesktopSizeSpec,
  getGridMetrics,
  cellRectToPixels,
  clampArea,
  setIconRects,
  isWidgetOccupiedAt,
  doesPixelBoxHitWidget
} from '../DesktopGrid.js';

import { dState, _loadCustomShortcuts } from './state.js';
import {
  bindDesktopLayoutHooks,
  _syncGreetingHeader,
  _createGreetingHeader,
  _createVaultPlusPromo,
  _showShortcutDialog,
  _showPromptDialog,
} from './greetingAndShortcuts.js';
import {
  _syncIconOccupancy,
  _saveLayout,
  _relocateConflictingIcons,
  _loadLayout,
  _reflowLayout,
  tidyUpLayout,
  _resetLayout,
  _renderIcons,
  _deselectAll,
  _findNearestFreeCell,
} from './layoutAndIcons.js';

export { tidyUpLayout };

bindDesktopLayoutHooks({
  renderIcons: () => _renderIcons(),
  saveLayout: () => _saveLayout(),
  findNearestFreeCell: (c, r, k) => _findNearestFreeCell(c, r, k),
});

function _onContextMenu(e) {
  e.preventDefault();
  showContextMenu(e.clientX, e.clientY, [
    { label: 'Add Website Shortcut', icon: 'link', action: () => _showShortcutDialog() },
    { type: 'separator' },
    {
      label: 'New Folder',
      icon: 'folder',
      action: () => {
        _showPromptDialog('New Folder', 'Folder name', 'New Folder', async (name) => {
          await virtualFS.mkdir(`/Desktop/${name}`);
          _renderIcons();
        });
      }
    },
    {
      label: 'New Text File',
      icon: 'file-text',
      action: () => {
        _showPromptDialog('New Text File', 'File name', 'Untitled.md', async (name) => {
          await virtualFS.writeFile(`/Desktop/${name}`, '# Note\n\n', 'text/markdown');
          _renderIcons();
        });
      }
    },
    { type: 'separator' },
    { label: 'Edit Widgets', icon: 'layout', action: () => Store.emit('desktop:editWidgets') },
    { label: 'Tidy Up Icons', icon: 'layout', action: tidyUpLayout },
    { label: 'Reset Icon Layout', icon: 'refresh', action: _resetLayout },
    { label: 'Wallpaper Studio', icon: 'palette', action: () => AppRegistry.launch('wallpaper-studio') },
    { label: 'Personalize Desktop', icon: 'palette', action: () => AppRegistry.launch('settings') },
    { type: 'separator' },
    { label: 'About VaultOS', icon: 'info', action: () => AppRegistry.launch('about') }
  ]);
}


export function init(mountTarget) {
  if (dState._root?.isConnected) return dState._root;

  const mount = mountTarget || document.getElementById('vault-desktop');
  if (!mount) {
    console.warn('[Desktop] mount target not found');
    return null;
  }

  dState._root = document.createElement('div');
  dState._root.className = 'vault-desktop fixed inset-0 overflow-hidden z-0 bg-[#06060b] [background-image:var(--vault-wallpaper,linear-gradient(135deg,#090910_0%,#181628_50%,#07070c_100%))] bg-cover bg-center bg-no-repeat after:content-[""] after:absolute after:inset-0 after:z-[1] after:pointer-events-none after:bg-[rgba(0,0,0,var(--vault-wallpaper-dim,0))] after:transition-[background] after:duration-[140ms] after:ease-in-out';
  dState._iconGrid = document.createElement('div');
  dState._iconGrid.className = 'vault-desktop-icons absolute top-[var(--vault-menubar-height,32px)] right-0 bottom-[max(var(--vault-taskbar-height,0px),78px)] left-0 z-[3] overflow-hidden [[data-dock-position="left"]_&]:left-[78px] [[data-dock-position="left"]_&]:bottom-[14px] [[data-dock-position="right"]_&]:right-[78px] [[data-dock-position="right"]_&]:bottom-[14px]';
  dState._root.appendChild(dState._iconGrid);
  // Desktop Vault+ promo card temporarily disabled until Vault+ setup is finalized
  // dState._root.appendChild(_createVaultPlusPromo());
  mount.appendChild(dState._root);
  registerDesktopGridSurface(dState._iconGrid);
  window.VaultStars?.mount?.(dState._root);
  ambientWallpaperEngine.mount(dState._root);
  const importWithRetry = async (loader, retries = 2, delayMs = 600) => {
    let lastErr;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        return await loader();
      } catch (err) {
        lastErr = err;
        if (attempt < retries) {
          await new Promise((r) => window.setTimeout(r, delayMs * (attempt + 1)));
        }
      }
    }
    throw lastErr;
  };

  // Defer WebGL live wallpaper chunk so the critical Kernel boot bundle stays lean.
  {
    const root = dState._root;
    importWithRetry(() => import('../LiveWallpaperEngine.js'))
      .then((m) => {
        if (root?.isConnected) m.default.mount(root);
      })
      .catch((err) => {
        console.warn('[Desktop] LiveWallpaperEngine unavailable; keeping static wallpaper:', err?.message || err);
      });
  }
  // Lazy-load the background audio visualizer only when actually enabled.
  let _bgVisLoaded = false;
  const ensureBgVisualizer = () => {
    if (_bgVisLoaded || !settingsManager.get('bgVisualizerEnabled')) return;
    _bgVisLoaded = true;
    const root = dState._root;
    importWithRetry(() => import('../BackgroundVisualizerEngine.js'))
      .then((m) => {
        if (root?.isConnected) m.default.mount(root);
      })
      .catch((err) => {
        _bgVisLoaded = false;
        console.warn('[Desktop] BackgroundVisualizerEngine unavailable:', err?.message || err);
      });
  };
  ensureBgVisualizer();
  Store.on('settings:changed', ({ key }) => {
    if (key === null || key === 'bgVisualizerEnabled') ensureBgVisualizer();
  });
  // Lazy-load Wallpaper Studio compositor only when user enables a custom background.
  let _customWpLoaded = false;
  const ensureCustomWallpaper = () => {
    if (_customWpLoaded || !settingsManager.get('customWallpaperEnabled')) return;
    _customWpLoaded = true;
    const root = dState._root;
    importWithRetry(() => import('../wallpapers/studio/CustomWallpaperEngine.js'))
      .then((m) => {
        if (root?.isConnected) m.default.mount(root);
      })
      .catch((err) => {
        _customWpLoaded = false;
        console.warn('[Desktop] CustomWallpaperEngine unavailable:', err?.message || err);
      });
  };
  ensureCustomWallpaper();
  Store.on('settings:changed', ({ key }) => {
    if (key === null || key === 'customWallpaperEnabled') ensureCustomWallpaper();
  });
  // Holiday atmosphere only exists in December — don't ship it the other 11 months.
  if (new Date().getMonth() === 11) {
    const root = dState._root;
    importWithRetry(() => import('../HolidayAtmosphere.js'))
      .then((m) => {
        if (root?.isConnected) m.default.mountDesktop(root);
      })
      .catch((err) => {
        console.warn('[Desktop] HolidayAtmosphere unavailable:', err?.message || err);
      });
  }
  dState._root.appendChild(_createGreetingHeader());
  desktopWidgets.init(dState._root);
  // Immediately push current SettingsManager starfield knobs now that stars are mounted!
  settingsManager.applySetting('starsEnabled', settingsManager.get('starsEnabled'));

  _loadLayout();
  _renderIcons();

  dState._root.addEventListener('pointerdown', (e) => {
    if (e.target === dState._root || e.target === dState._iconGrid) _deselectAll();
  });
  dState._root.addEventListener('contextmenu', _onContextMenu);
  window.addEventListener('vaultos:shortcuts-changed', () => {
    dState.customShortcuts = _loadCustomShortcuts();
    _loadLayout();
    _renderIcons();
  });
  window.addEventListener('vaultos:desktop-apps-changed', () => {
    _loadLayout();
    _renderIcons();
  });
  window.addEventListener('authProfileReady', _syncGreetingHeader);

  Store.on('desktop:gridChanged', ({ source } = {}) => {
    if (source === 'widgets') {
      _relocateConflictingIcons();
    }
  });

  // React to REAL settings changes!
  Store.on('settings:changed', ({ key }) => {
    if (
      key === 'desktopApps' ||
      key === 'desktopIconSize' ||
      key === 'dockPosition' ||
      key === 'dockAutoHide' ||
      key === 'topBarDensity' ||
      key === 'topBarStyle' ||
      key === 'studyMode' ||
      key === 'showDebugAppOnDesktop' ||
      key === null
    ) {
      desktopWidgets.syncToGrid({ emit: false });
      _reflowLayout();
    } else if (key === 'snapToGrid') {
      if (settingsManager.get('snapToGrid') !== false) {
        tidyUpLayout();
      }
    }
    if (
      key === null ||
      key === 'desktopGreetingEnabled' ||
      key === 'desktopGreetingTitle' ||
      key === 'desktopGreetingSubtitle' ||
      key === 'desktopGreetingAlign' ||
      key === 'seriousMode'
    ) {
      _syncGreetingHeader({ resetQuip: key === 'seriousMode' || key === null });
    }
  });

  Store.on('desktop:tidy', () => tidyUpLayout());
  Store.on('packages:changed', () => _reflowLayout());

  const handleSurfaceResize = () => {
    desktopWidgets.syncToGrid({ emit: false });
    _reflowLayout();
  };

  if (typeof ResizeObserver !== 'undefined') {
    dState._resizeObserver = new ResizeObserver(handleSurfaceResize);
    dState._resizeObserver.observe(dState._iconGrid);
  } else {
    dState._resizeHandler = handleSurfaceResize;
    window.addEventListener('resize', dState._resizeHandler);
  }

  Store.on('vfs:change', () => _renderIcons());

  Store.on('wallpaper:changed', (wpValue) => {
    if (!dState._root) return;
    if (wpValue) dState._root.style.setProperty('--vault-wallpaper', wpValue);
    else dState._root.style.removeProperty('--vault-wallpaper');
  });

  return dState._root;
}

export function getElement() { return dState._root; }

const Desktop = { init, getElement, tidyUpLayout };
export default Desktop;

