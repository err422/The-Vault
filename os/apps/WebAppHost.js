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

const FRAME_ALLOW =
  'autoplay; clipboard-write; encrypted-media; picture-in-picture; fullscreen; gamepad';

function _injectStyles() {
  if (document.getElementById('vault-webapp-host-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-webapp-host-styles';
  s.textContent = `
    .wah-root {
      height: 100%;
      width: 100%;
      display: flex;
      flex-direction: column;
      background: #08080c;
      color: #f4f4f7;
      font-family: var(--vault-font-sans, -apple-system, BlinkMacSystemFont, 'Inter', sans-serif);
      overflow: hidden;
    }
    .wah-bar {
      height: 36px;
      padding: 0 10px;
      background: #101018;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-shrink: 0;
      user-select: none;
    }
    .wah-brand {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      overflow: hidden;
    }
    .wah-brand-icon {
      width: 18px;
      height: 18px;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .wah-brand-name {
      font-size: 12px;
      font-weight: 600;
      color: #f4f4f7;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .wah-brand-host {
      font-size: 11px;
      color: #7c7c92;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .wah-actions {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }
    .wah-btn {
      height: 24px;
      padding: 0 8px;
      border-radius: 6px;
      border: 1px solid transparent;
      background: transparent;
      color: #a4a4b8;
      font-size: 11px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      cursor: pointer;
      transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
    }
    .wah-btn:hover {
      background: rgba(255, 255, 255, 0.08);
      color: #f8fafc;
    }
    .wah-btn--active {
      background: rgba(139, 92, 246, 0.16);
      border-color: rgba(139, 92, 246, 0.35);
      color: #d8b4fe;
    }
    .wah-btn--icon {
      width: 26px;
      padding: 0;
      justify-content: center;
    }
    .wah-sep {
      width: 1px;
      height: 16px;
      background: rgba(255, 255, 255, 0.09);
      margin: 0 2px;
    }

    .wah-stage {
      position: relative;
      flex: 1;
      min-height: 0;
      background: #060609;
    }
    .wah-iframe {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      border: none;
      background: #060609;
    }
    .wah-loader {
      position: absolute;
      inset: 0;
      z-index: 4;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 14px;
      padding: 24px;
      text-align: center;
      background: radial-gradient(circle at 50% 35%, rgba(28, 28, 42, 0.96), rgba(8, 8, 12, 0.98));
      transition: opacity 220ms ease;
    }
    .wah-loader.is-hidden {
      opacity: 0;
      pointer-events: none;
    }
    .wah-loader-ring {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: 2.5px solid rgba(255, 255, 255, 0.12);
      border-top-color: var(--vault-accent-primary, #8b5cf6);
      animation: wahSpin 0.8s linear infinite;
    }
    @keyframes wahSpin {
      to { transform: rotate(360deg); }
    }
    .wah-loader-title {
      font-size: 14px;
      font-weight: 600;
      color: #f4f4f7;
    }
    .wah-loader-quip {
      max-width: 380px;
      font-size: 12px;
      line-height: 1.5;
      color: #8f8fa3;
    }
    .wah-loader-fallback {
      display: none;
      align-items: center;
      gap: 8px;
      margin-top: 6px;
      flex-wrap: wrap;
      justify-content: center;
    }
    .wah-loader-fallback.is-visible {
      display: flex;
    }
    .wah-fallback-btn {
      height: 30px;
      padding: 0 12px;
      border-radius: 7px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.07);
      color: #f4f4f7;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .wah-fallback-btn:hover {
      background: rgba(255, 255, 255, 0.14);
    }
  `;
  document.head.appendChild(s);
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
