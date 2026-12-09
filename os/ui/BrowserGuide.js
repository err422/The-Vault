/**
 * ============================================================================
 *  BrowserGuide.js — Vault Browser Interactive Spotlight Tour
 * ============================================================================
 *  Anchors spotlight callouts directly to Vault Browser toolbar elements
 *  (Tabs, Address Bar, Pin to Desktop, Bell Schedule, and Browser Menu).
 *
 *  Auto-starts once on first Browser launch (`vault_browser_guide_seen_v3`)
 *  with an easy Skip button, and replays anytime from the Browser menu or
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
      description: 'Click + (or press Alt+T) for a new tab, switch tabs effortlessly, or press Alt+Shift+T to reopen a tab you closed.',
      quip: 'Yes, you can still open 14 tabs and forget what 11 of them are.',
      padding: 6
    },
    {
      getTarget: q('#browser-url-input'),
      icon: 'search',
      title: 'Address Bar & Search',
      description: 'Type any website address or search phrase and press Enter. Press Alt+L anytime inside Vault Browser to jump straight here.',
      quip: 'Switch your default search engine right from the New Tab page.',
      padding: 6
    },
    {
      getTarget: q('#browser-pin-btn'),
      icon: 'pin',
      title: 'Pin Sites to Desktop',
      description: 'Click Pin on any website you visit often to create a 1-click shortcut icon directly on your VaultOS desktop.',
      quip: 'Instant web app shortcuts without digging through bookmarks.',
      padding: 6
    },
    {
      getTarget: q('#browser-bell-btn'),
      icon: 'bell',
      title: 'Built-In Bell Schedule',
      description: 'Keep track of your schedule and block countdowns right inside your browser toolbar.',
      quip: 'Never get surprised by the next period again.',
      padding: 6
    },
    {
      getTarget: q('#browser-more-btn'),
      icon: 'sliders',
      title: 'Browser Menu & View Options',
      description: 'Open private windows, pop out pages into a new browser tab, adjust Compatibility View if a page needs help rendering, or replay this guide anytime.',
      quip: 'Everything you need tucked cleanly out of your way.',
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
