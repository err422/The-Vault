/**
 * ============================================================================
 *  2AM DEV JOURNAL — BrowserGuide.js (Vault Browser Interactive Spotlight Tour)
 *  What this does: Anchors real spotlight callouts directly to live Vault
 *  Browser toolbar buttons (Tabs, Omnibox, Proxy/Direct toggle, Primary/Backup
 *  server switch, Pin to Desktop, and Help).
 *
 *  Auto-starts once on first Browser launch (`vault_browser_guide_seen_v3`)
 *  with an easy Skip button, and replays anytime from Browser Help `?` or
 *  Settings -> System & Startup.
 * ============================================================================
 * @module os/ui/BrowserGuide
 */

import { runSpotlightTour } from './SpotlightTourEngine.js';

export const BROWSER_GUIDE_STORAGE_KEY = 'vault_browser_guide_seen_v3';

export function showBrowserGuide(force = true, scopeEl = null) {
  if (!force) {
    try {
      if (localStorage.getItem(BROWSER_GUIDE_STORAGE_KEY) === 'true') return;
    } catch {}
  }

  const getRoot = () => {
    if (scopeEl && scopeEl.isConnected) return scopeEl;
    return document.querySelector('.browser-app-root') || document;
  };

  const q = (selector) => () => getRoot().querySelector(selector);

  const steps = [
    {
      getTarget: q('.browser-tabs-bar'),
      icon: 'layout',
      title: 'Multi-Tab Strip',
      description: 'Click + (or press Alt+T) for a new tab, switch tabs effortlessly, or press Alt+Shift+T if you accidentally closed one you needed.',
      quip: 'Yes, you can still open 14 tabs and forget what 11 of them are.',
      padding: 6
    },
    {
      getTarget: q('#browser-url-input'),
      icon: 'search',
      title: 'Address Bar & Search',
      description: 'Type any website URL or search phrase and press Enter. Press Alt+L while inside Vault Browser to jump straight here.',
      quip: 'Searches route through DuckDuckGo by default so your queries stay chill.',
      padding: 6
    },
    {
      getTarget: q('#browser-mode-btn'),
      icon: 'shield-check',
      title: 'Proxy vs Direct Mode',
      description: 'Proxy (purple) routes sites through Scramjet to bypass iframe blocking. Flip to Direct if a site loads better straight in the frame.',
      quip: 'If a page goes blank, flipping this switch fixes it about 90% of the time.',
      padding: 6
    },
    {
      getTarget: q('#browser-proxy-server-btn'),
      icon: 'swap',
      title: 'Primary & Backup Proxy',
      description: 'If the Primary proxy server is sluggish or busy, click here to hot-swap immediately to the Backup proxy node.',
      quip: 'Always good to have a Plan B.',
      padding: 6
    },
    {
      getTarget: q('#browser-pin-btn'),
      icon: 'pin',
      title: 'Pin Sites to Desktop',
      description: 'Hit Pin on any site you visit often to drop a permanent 1-click shortcut icon right onto your VaultOS desktop. Need a real tab? Use Pop Out next door.',
      quip: 'Instant web app shortcut without digging through bookmarks.',
      padding: 6
    },
    {
      getTarget: q('#browser-help-btn'),
      icon: 'help-circle',
      title: 'Replay Guide Anytime',
      description: 'Whenever you want a refresher on proxy switching, shortcuts, or pinning sites, click Help right here.',
      quip: 'Class dismissed. Go browse.',
      padding: 6
    }
  ];

  runSpotlightTour({
    id: 'vault-browser-spotlight',
    tourLabel: 'Vault Browser Tour',
    steps,
    onFinish: () => {
      try { localStorage.setItem(BROWSER_GUIDE_STORAGE_KEY, 'true'); } catch {}
    }
  });
}

export default showBrowserGuide;
