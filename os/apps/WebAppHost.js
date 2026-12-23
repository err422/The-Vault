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
  getAlternateWebOrigin,
  getBridgeEntryUrl,
  getDefaultWebOrigin,
  isSecondaryOriginLocked,
  saveDefaultWebOrigin,
  toggleWebOrigin
} from '../core/WebEndpoints.js';
import { createBridgeSession } from '../core/WebBridgeClient.js';
import shortcutManager, { mountFocusEscapeStrip } from '../core/ShortcutManager.js';
import { getUiIconSvg, renderIconInto } from '../ui/IconRegistry.js';
import { getLoadingQuip } from '../ui/LoadingQuips.js';

const WAH_BTN_CLASS =
  'wah-btn h-[24px] px-[8px] rounded-[6px] border border-solid border-transparent bg-transparent text-[#a4a4b8] text-[11px] font-semibold inline-flex items-center gap-[5px] cursor-pointer [transition:background_120ms_ease,color_120ms_ease,border-color_120ms_ease] hover:bg-[rgba(255,255,255,0.08)] hover:text-[#f8fafc] [&.wah-btn--active]:bg-[rgba(139,92,246,0.16)] [&.wah-btn--active]:border-[rgba(139,92,246,0.35)] [&.wah-btn--active]:text-[#d8b4fe]';
const WAH_ICON_BTN_CLASS =
  'wah-btn wah-btn--icon h-[24px] w-[26px] p-0 justify-center rounded-[6px] border border-solid border-transparent bg-transparent text-[#a4a4b8] text-[11px] font-semibold inline-flex items-center gap-[5px] cursor-pointer [transition:background_120ms_ease,color_120ms_ease,border-color_120ms_ease] hover:bg-[rgba(255,255,255,0.08)] hover:text-[#f8fafc]';
const WAH_FALLBACK_BTN_CLASS =
  'wah-fallback-btn h-[30px] px-[12px] rounded-[7px] border border-solid border-[rgba(255,255,255,0.14)] bg-[rgba(255,255,255,0.07)] text-[#f4f4f7] text-[12px] font-semibold cursor-pointer hover:bg-[rgba(255,255,255,0.14)]';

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
      let failoverTried = false;
      let hideTimer = null;
      let slowTimer = null;
      let failoverTimer = null;

      containerEl.innerHTML = '';
      const root = document.createElement('div');
      root.className = 'wah-root h-full w-full flex flex-col bg-[#08080c] text-[#f4f4f7] font-sans overflow-hidden';
      containerEl.appendChild(root);

      // Slim 36px chrome bar
      const bar = document.createElement('div');
      bar.className = 'wah-bar h-[36px] px-[10px] bg-[#101018] border-b border-solid border-[rgba(255,255,255,0.08)] flex items-center justify-between gap-[10px] shrink-0 select-none';

      const brand = document.createElement('div');
      brand.className = 'wah-brand flex items-center gap-[8px] min-w-0 overflow-hidden';

      const brandIcon = document.createElement('span');
      brandIcon.className = 'wah-brand-icon w-[18px] h-[18px] shrink-0 inline-flex items-center justify-center';
      renderIconInto(brandIcon, icon, { size: 18 });

      const brandName = document.createElement('span');
      brandName.className = 'wah-brand-name text-[12px] font-semibold text-[#f4f4f7] whitespace-nowrap overflow-hidden text-ellipsis';
      brandName.textContent = name;

      const brandHost = document.createElement('span');
      brandHost.className = 'wah-brand-host text-[11px] text-[#7c7c92] whitespace-nowrap overflow-hidden text-ellipsis';
      brandHost.textContent = _formatHost(targetUrl);

      brand.append(brandIcon, brandName, brandHost);

      const actions = document.createElement('div');
      actions.className = 'wah-actions flex items-center gap-[4px] shrink-0';

      const homeBtn = document.createElement('button');
      homeBtn.type = 'button';
      homeBtn.className = WAH_ICON_BTN_CLASS;
      homeBtn.title = 'Return to app home';
      homeBtn.innerHTML = getUiIconSvg('home', { size: 13 });

      const reloadBtn = document.createElement('button');
      reloadBtn.type = 'button';
      reloadBtn.className = WAH_ICON_BTN_CLASS;
      reloadBtn.title = 'Reload';
      reloadBtn.innerHTML = getUiIconSvg('refresh', { size: 13 });

      const modeBtn = document.createElement('button');
      modeBtn.type = 'button';
      modeBtn.className = WAH_BTN_CLASS;
      modeBtn.title = 'Toggle Compatibility View vs Direct Frame';

      const nodeBtn = document.createElement('button');
      nodeBtn.type = 'button';
      nodeBtn.className = WAH_BTN_CLASS;
      nodeBtn.title = 'Switch between Primary and Secondary web servers';

      const openBrowserBtn = document.createElement('button');
      openBrowserBtn.type = 'button';
      openBrowserBtn.className = WAH_ICON_BTN_CLASS;
      openBrowserBtn.title = 'Open in Vault Browser';
      openBrowserBtn.innerHTML = getUiIconSvg('external-link', { size: 13 });

      const fsBtn = document.createElement('button');
      fsBtn.type = 'button';
      fsBtn.className = WAH_ICON_BTN_CLASS;
      fsBtn.title = 'Fullscreen';
      fsBtn.innerHTML = getUiIconSvg('maximize', { size: 13 });

      const sep = document.createElement('span');
      sep.className = 'wah-sep w-[1px] h-[16px] bg-[rgba(255,255,255,0.09)] mx-[2px]';

      actions.append(homeBtn, reloadBtn, sep, modeBtn, nodeBtn, openBrowserBtn, fsBtn);
      bar.append(brand, actions);

      // Stage + Iframe + Loader
      const stage = document.createElement('div');
      stage.className = 'wah-stage relative flex-1 min-h-0 bg-[#060609]';

      const iframe = document.createElement('iframe');
      iframe.className = 'wah-iframe absolute inset-0 w-full h-full border-0 bg-[#060609]';
      iframe.setAttribute('allow', FRAME_ALLOW);
      iframe.setAttribute('allowfullscreen', 'true');
      iframe.setAttribute('referrerpolicy', 'no-referrer');

      const loader = document.createElement('div');
      loader.className = 'wah-loader absolute inset-0 z-[4] flex flex-col items-center justify-center gap-[14px] p-[24px] text-center [background:radial-gradient(circle_at_50%_35%,rgba(28,28,42,0.96),rgba(8,8,12,0.98))] transition-opacity duration-[220ms] ease-in-out [&.is-hidden]:opacity-0 [&.is-hidden]:pointer-events-none';
      const ring = document.createElement('div');
      ring.className = 'wah-loader-ring w-[30px] h-[30px] rounded-full border-[2.5px] border-solid border-[rgba(255,255,255,0.12)] border-t-[var(--vault-accent-primary,#8b5cf6)] [animation:spin_0.8s_linear_infinite]';
      const loaderTitle = document.createElement('div');
      loaderTitle.className = 'wah-loader-title text-[14px] font-semibold text-[#f4f4f7]';
      loaderTitle.textContent = `Launching ${name}...`;
      const loaderQuip = document.createElement('div');
      loaderQuip.className = 'wah-loader-quip max-w-[380px] text-[12px] leading-[1.5] text-[#8f8fa3]';
      loaderQuip.textContent = getLoadingQuip(isGame ? 'games' : 'browser');

      const fallbackWrap = document.createElement('div');
      fallbackWrap.className = 'wah-loader-fallback hidden [&.is-visible]:flex items-center gap-[8px] mt-[6px] flex-wrap justify-center';
      const switchNodeFallback = document.createElement('button');
      switchNodeFallback.type = 'button';
      switchNodeFallback.className = WAH_FALLBACK_BTN_CLASS;
      switchNodeFallback.textContent = 'Switch Web Server';
      if (lockedToSecondary) {
        switchNodeFallback.style.display = 'none';
      }
      const directFallback = document.createElement('button');
      directFallback.type = 'button';
      directFallback.className = WAH_FALLBACK_BTN_CLASS;
      directFallback.textContent = 'Try Direct View';
      const dismissFallback = document.createElement('button');
      dismissFallback.type = 'button';
      dismissFallback.className = WAH_FALLBACK_BTN_CLASS;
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
        clearTimeout(failoverTimer);
        loader.classList.add('is-hidden');
      };

      let bridge = null;

      const destroyBridge = () => {
        if (bridge) {
          bridge.destroy();
          bridge = null;
        }
      };

      const loadTarget = ({ preserveFailoverFlag = false } = {}) => {
        clearTimeout(hideTimer);
        clearTimeout(slowTimer);
        clearTimeout(failoverTimer);
        destroyBridge();
        readyReceived = false;
        if (!preserveFailoverFlag) failoverTried = false;
        loader.classList.remove('is-hidden');
        fallbackWrap.classList.remove('is-visible');
        if (!preserveFailoverFlag) {
          loaderQuip.textContent = getLoadingQuip(isGame ? 'games' : 'browser');
        }
        updateChromeButtons();

        if (compatEnabled) {
          webOrigin = lockedToSecondary ? SECONDARY_WEB_ORIGIN : webOrigin;
          bridge = createBridgeSession({
            iframe,
            origin: webOrigin,
            instanceId: context?.instanceId || null,
            onReady: () => {
              readyReceived = true;
              clearTimeout(failoverTimer);
              bridge?.syncShortcuts(shortcutManager.getActiveRelayCombos());
              hideTimer = setTimeout(hideLoader, 1100);
            },
            onUrlChange: () => {
              hideLoader();
            },
            onError: () => {
              if (!failoverTried && !lockedToSecondary) {
                const alt = getAlternateWebOrigin(webOrigin);
                if (alt && alt !== webOrigin) {
                  failoverTried = true;
                  webOrigin = saveDefaultWebOrigin(alt);
                  loaderQuip.textContent = 'Switching to backup web server...';
                  loadTarget({ preserveFailoverFlag: true });
                  return;
                }
              }
              fallbackWrap.classList.add('is-visible');
            }
          });
          bridge.go(targetUrl);
          iframe.src = getBridgeEntryUrl(webOrigin);
          if (!failoverTried && !lockedToSecondary) {
            failoverTimer = setTimeout(() => {
              if (readyReceived || bridge?.hasChallenge?.()) return;
              const alt = getAlternateWebOrigin(webOrigin);
              if (alt && alt !== webOrigin) {
                failoverTried = true;
                webOrigin = saveDefaultWebOrigin(alt);
                loaderQuip.textContent = 'Web server unavailable — switching server...';
                loadTarget({ preserveFailoverFlag: true });
              }
            }, 4200);
          }
          // Show fallback controls if frame bridge takes longer than 6s
          slowTimer = setTimeout(() => {
            if (!readyReceived) {
              fallbackWrap.classList.add('is-visible');
            }
          }, 6000);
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
          clearTimeout(failoverTimer);
          iframe.src = 'about:blank';
          containerEl.innerHTML = '';
        }
      };
    }
  };
}
