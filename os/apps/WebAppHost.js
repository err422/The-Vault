/**
 * ============================================================================
 *  WebAppHost.js — Standalone Window Wrapper for Web Apps & Games
 * ============================================================================
 *  Turns any curated web app, custom URL app, or installed Vault game into a
 *  first-class VaultOS desktop application with a slim 36px obsidian chrome
 *  bar, embedded web frame bridge, alternate server fallback, direct frame
 *  mode, and Vault Browser handoff.
 * ============================================================================
 */

import appRegistry from '../core/AppRegistry.js';
import soundEngine from '../core/SoundEngine.js';
import {
  SECONDARY_WEB_ORIGIN,
  getBridgeEntryUrl,
  getDefaultWebOrigin,
  isSecondaryOriginLocked,
  toggleWebOrigin
} from '../core/WebEndpoints.js';
import { createBridgeSession } from '../core/WebBridgeClient.js';
import shortcutManager, { mountFocusEscapeStrip } from '../core/ShortcutManager.js';
import { getUiIconSvg, renderIconInto } from '../ui/IconRegistry.js';
import { getLoadingQuip } from '../ui/LoadingQuips.js';
import './WebAppHost.css';

const FRAME_ALLOW =
  'autoplay; clipboard-write; encrypted-media; picture-in-picture; fullscreen; gamepad';

function _injectStyles() {
  /* Styles imported statically via CSS module */
}

function _formatHost(url) {
  try {
    const u = new URL(url, window.location.origin);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/**
 * Resolve relative app URLs safely against the current origin so local
 * embeds work seamlessly, while external sites use compatibility rendering.
 */
function _resolveUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return 'https://example.com';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  try {
    return new URL(trimmed, window.location.href).href;
  } catch {
    return trimmed;
  }
}

/**
 * Create a full VaultOS AppRegistry manifest for a standalone Web App or Game.
 */
export function createStandaloneWebAppManifest(config) {
  const {
    id,
    name,
    url,
    category = 'Web Apps',
    icon = id,
    compatMode = true,
    isGame = false,
    defaultSize = isGame ? { width: 1080, height: 680 } : { width: 1040, height: 680 },
    minSize = { width: 460, height: 340 }
  } = config;

  return {
    id,
    name,
    icon,
    category,
    defaultSize,
    minSize,
    singleton: false,

    mount(containerEl, context) {
      _injectStyles();

      const targetUrl = _resolveUrl(context?.launchOptions?.url || url);
      const lockedToSecondary = isSecondaryOriginLocked();
      let compatEnabled = Boolean(compatMode);
      let webOrigin = getDefaultWebOrigin();
      let readyReceived = false;
      let hideTimer = null;
      let slowTimer = null;

      containerEl.innerHTML = '';
      const root = document.createElement('div');
      root.className = 'wah-root';
      containerEl.appendChild(root);

      // Slim 36px chrome bar
      const bar = document.createElement('div');
      bar.className = 'wah-bar';

      const brand = document.createElement('div');
      brand.className = 'wah-brand';

      const brandIcon = document.createElement('span');
      brandIcon.className = 'wah-brand-icon';
      renderIconInto(brandIcon, icon, { size: 18 });

      const brandName = document.createElement('span');
      brandName.className = 'wah-brand-name';
      brandName.textContent = name;

      const brandHost = document.createElement('span');
      brandHost.className = 'wah-brand-host';
      brandHost.textContent = _formatHost(targetUrl);

      brand.append(brandIcon, brandName, brandHost);

      const actions = document.createElement('div');
      actions.className = 'wah-actions';

      const homeBtn = document.createElement('button');
      homeBtn.type = 'button';
      homeBtn.className = 'wah-btn wah-btn--icon';
      homeBtn.title = 'Return to app home';
      homeBtn.innerHTML = getUiIconSvg('home', { size: 13 });

      const reloadBtn = document.createElement('button');
      reloadBtn.type = 'button';
      reloadBtn.className = 'wah-btn wah-btn--icon';
      reloadBtn.title = 'Reload';
      reloadBtn.innerHTML = getUiIconSvg('refresh', { size: 13 });

      const modeBtn = document.createElement('button');
      modeBtn.type = 'button';
      modeBtn.className = 'wah-btn';
      modeBtn.title = 'Toggle Compatibility View vs Direct Frame';

      const nodeBtn = document.createElement('button');
      nodeBtn.type = 'button';
      nodeBtn.className = 'wah-btn';
      nodeBtn.title = 'Switch between Primary and Secondary web servers';

      const openBrowserBtn = document.createElement('button');
      openBrowserBtn.type = 'button';
      openBrowserBtn.className = 'wah-btn wah-btn--icon';
      openBrowserBtn.title = 'Open in Vault Browser';
      openBrowserBtn.innerHTML = getUiIconSvg('external-link', { size: 13 });

      const fsBtn = document.createElement('button');
      fsBtn.type = 'button';
      fsBtn.className = 'wah-btn wah-btn--icon';
      fsBtn.title = 'Fullscreen';
      fsBtn.innerHTML = getUiIconSvg('maximize', { size: 13 });

      const sep = document.createElement('span');
      sep.className = 'wah-sep';

      actions.append(homeBtn, reloadBtn, sep, modeBtn, nodeBtn, openBrowserBtn, fsBtn);
      bar.append(brand, actions);

      // Stage + Iframe + Loader
      const stage = document.createElement('div');
      stage.className = 'wah-stage';

      const iframe = document.createElement('iframe');
      iframe.className = 'wah-iframe';
      iframe.setAttribute('allow', FRAME_ALLOW);
      iframe.setAttribute('allowfullscreen', 'true');
      iframe.setAttribute('referrerpolicy', 'no-referrer');

      const loader = document.createElement('div');
      loader.className = 'wah-loader';
      const ring = document.createElement('div');
      ring.className = 'wah-loader-ring';
      const loaderTitle = document.createElement('div');
      loaderTitle.className = 'wah-loader-title';
      loaderTitle.textContent = `Launching ${name}...`;
      const loaderQuip = document.createElement('div');
      loaderQuip.className = 'wah-loader-quip';
      loaderQuip.textContent = getLoadingQuip(isGame ? 'games' : 'browser');

      const fallbackWrap = document.createElement('div');
      fallbackWrap.className = 'wah-loader-fallback';
      const switchNodeFallback = document.createElement('button');
      switchNodeFallback.type = 'button';
      switchNodeFallback.className = 'wah-fallback-btn';
      switchNodeFallback.textContent = 'Switch Web Server';
      if (lockedToSecondary) {
        switchNodeFallback.style.display = 'none';
      }
      const directFallback = document.createElement('button');
      directFallback.type = 'button';
      directFallback.className = 'wah-fallback-btn';
      directFallback.textContent = 'Try Direct View';
      const dismissFallback = document.createElement('button');
      dismissFallback.type = 'button';
      dismissFallback.className = 'wah-fallback-btn';
      dismissFallback.textContent = 'Show Page';
      fallbackWrap.append(switchNodeFallback, directFallback, dismissFallback);

      loader.append(ring, loaderTitle, loaderQuip, fallbackWrap);
      stage.append(iframe, loader);
      root.append(bar, stage);

      const unmountEscapeStrip = mountFocusEscapeStrip(stage, { label: name });
      shortcutManager.attachSameOriginFrame(iframe);

      const updateChromeButtons = () => {
        modeBtn.textContent = compatEnabled ? 'Compat' : 'Direct';
        modeBtn.classList.toggle('wah-btn--active', compatEnabled);
        nodeBtn.style.display = (compatEnabled && !lockedToSecondary) ? 'inline-flex' : 'none';
        nodeBtn.textContent = webOrigin === SECONDARY_WEB_ORIGIN ? 'Server 2' : 'Server 1';
      };

      const hideLoader = () => {
        clearTimeout(hideTimer);
        clearTimeout(slowTimer);
        loader.classList.add('is-hidden');
      };

      let bridge = null;

      const destroyBridge = () => {
        if (bridge) {
          bridge.destroy();
          bridge = null;
        }
      };

      const loadTarget = () => {
        clearTimeout(hideTimer);
        clearTimeout(slowTimer);
        destroyBridge();
        readyReceived = false;
        loader.classList.remove('is-hidden');
        fallbackWrap.classList.remove('is-visible');
        loaderQuip.textContent = getLoadingQuip(isGame ? 'games' : 'browser');
        updateChromeButtons();

        if (compatEnabled) {
          webOrigin = lockedToSecondary ? SECONDARY_WEB_ORIGIN : webOrigin;
          bridge = createBridgeSession({
            iframe,
            origin: webOrigin,
            instanceId: context?.instanceId || null,
            onReady: () => {
              readyReceived = true;
              bridge?.syncShortcuts(shortcutManager.getActiveRelayCombos());
              hideTimer = setTimeout(hideLoader, 750);
            },
            onError: () => {
              fallbackWrap.classList.add('is-visible');
            }
          });
          bridge.go(targetUrl);
          iframe.src = getBridgeEntryUrl(webOrigin);
          // Show fallback controls if frame bridge takes longer than 5.5s
          slowTimer = setTimeout(() => {
            if (!readyReceived) {
              fallbackWrap.classList.add('is-visible');
            }
          }, 5500);
        } else {
          iframe.src = targetUrl;
          // Direct iframes trigger onload; auto-hide safety after 2.4s
          hideTimer = setTimeout(hideLoader, 2400);
        }
      };

      iframe.addEventListener('load', () => {
        if (!compatEnabled) {
          hideTimer = setTimeout(hideLoader, 300);
        }
      });

      homeBtn.addEventListener('click', () => {
        soundEngine.playClick();
        loadTarget();
      });

      reloadBtn.addEventListener('click', () => {
        soundEngine.playClick();
        loadTarget();
      });

      modeBtn.addEventListener('click', () => {
        soundEngine.playClick();
        compatEnabled = !compatEnabled;
        loadTarget();
      });

      nodeBtn.addEventListener('click', () => {
        if (lockedToSecondary) return;
        soundEngine.playClick();
        webOrigin = toggleWebOrigin(webOrigin);
        loadTarget();
      });

      switchNodeFallback.addEventListener('click', () => {
        if (lockedToSecondary) return;
        soundEngine.playClick();
        webOrigin = toggleWebOrigin(webOrigin);
        compatEnabled = true;
        loadTarget();
      });

      directFallback.addEventListener('click', () => {
        soundEngine.playClick();
        compatEnabled = false;
        loadTarget();
      });

      dismissFallback.addEventListener('click', () => {
        soundEngine.playClick();
        hideLoader();
      });

      openBrowserBtn.addEventListener('click', () => {
        soundEngine.playClick();
        if (appRegistry.hasApp('browser')) {
          appRegistry.launch('browser', { url: targetUrl, title: name });
        } else {
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
        }
      });

      fsBtn.addEventListener('click', () => {
        soundEngine.playClick();
        if (document.fullscreenElement === stage) {
          document.exitFullscreen?.().catch(() => {});
        } else {
          stage.requestFullscreen?.().catch(() => {});
        }
      });

      loadTarget();

      return {
        unmount() {
          unmountEscapeStrip();
          destroyBridge();
          clearTimeout(hideTimer);
          clearTimeout(slowTimer);
          iframe.src = 'about:blank';
          containerEl.innerHTML = '';
        }
      };
    }
  };
}
