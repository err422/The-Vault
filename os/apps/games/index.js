/**
 * games/index.js - Unified VaultOS Activity Hub (UGS standalone HTML5 + Zen.ggs merged & deduplicated).
 *
 * SECURITY INVARIANTS:
 * - Zen.ggs catalog bridge runs in `<iframe sandbox="allow-scripts">` (NO `allow-same-origin`).
 * - UGS single-file player runs in `<iframe sandbox="allow-scripts allow-forms allow-pointer-lock allow-modals allow-popups">`
 *   via `srcdoc` (NO `allow-same-origin`).
 * - Zen.ggs live player ONLY ever loads verified cross-origin HTTP(S) URLs (`origin !== location.origin`).
 */

import AppRegistry from '../../core/AppRegistry.js';
import { renderSkeletonCards } from '../../ui/uiPrimitives.js';
import { mountFocusEscapeStrip } from '../../core/ShortcutManager.js';
import Store from '../../core/Store.js';
import activityTracker from '../../services/ActivityTracker.js';

import {
  BATCH_SIZE,
  BLANK_TARGET,
  htmlCache,
  escapeHtml,
  fetchUgsCatalog,
  fetchGameHtml,
  wrapHtmlForSandboxedFrame,
  loadUgsPerfBoost,
  saveUgsPerfBoost,
} from '../ugs-hub/catalogService.js';
import { isSafeHttpUrl } from './storage.js';
import { buildSandboxDocument } from './sandboxDocument.js';
import {
  UNIFIED_FAVS_KEY,
  UNIFIED_RECENT_KEY,
  MAX_FAVORITE_ITEMS,
  MAX_RECENT_ITEMS,
  normalizeGameKey,
  mergeUnifiedCatalog,
  loadDefaultProvider,
  saveDefaultProvider,
  loadPerGameProviders,
  savePerGameProviders,
  resolveItemProvider,
  loadMigratedFavorites,
  loadMigratedRecents,
  saveUnifiedList,
} from './unifiedCatalog.js';
import {
  SVG_STAR,
  SVG_POPOUT,
  HUB_CLS,
  buildActivityHubHtml,
} from './templates.js';
import dailyChallenges from './dailyChallenges.js';

const mountedCleanup = new WeakMap();

function isCrossOriginSafeHttpUrl(rawUrl) {
  if (!isSafeHttpUrl(rawUrl)) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.origin !== window.location.origin;
  } catch {
    return false;
  }
}

export const AppManifest = {
  id: 'games',
  name: 'Activity Hub',
  icon: 'games',
  category: 'Web Apps',
  version: '4.5.0',
  singleton: true,
  defaultSize: { width: 1060, height: 700 },
  minSize: { width: 600, height: 420 },

  mount(containerEl, context = {}) {
    mountedCleanup.get(containerEl)?.();

    const instanceId =
      context?.instanceId ||
      containerEl.closest('.vault-window')?.dataset?.instanceId ||
      'games';

    const cleanups = [];
    let disposed = false;

    let ugsRawCatalog = [];
    let zenRawCatalog = [];
    let ugsReady = false;
    let zenReady = false;
    let ugsFailed = false;
    let catalog = [];
    let catalogByKey = new Map();
    let filtered = [];
    let renderedCount = 0;

    let activeView = 'all'; // 'all' | 'favorites' | 'recent'
    let activeLetter = 'ALL';
    let searchQuery = '';

    let defaultProvider = loadDefaultProvider(); // 'ugs' | 'zen'
    const perGameProviders = loadPerGameProviders();

    let favSet = new Set(loadMigratedFavorites());
    let recentKeys = loadMigratedRecents();
    const zenUrlCache = new Map(); // canonicalKey -> verified https URL

    let activeGame = null;
    let activeProvider = 'ugs'; // 'ugs' | 'zen'
    let activeGameHtml = '';
    let activeZenUrl = '';
    let loadSeq = 0;
    let zenReqCounter = 0;
    const pendingZenRequests = new Map(); // reqId -> { resolve, reject, timer }

    containerEl.replaceChildren();
    containerEl.innerHTML = buildActivityHubHtml(defaultProvider);

    const $ = (sel) => containerEl.querySelector(sel);
    const rootEl = $('.vg-root');
    const countEl = $('#vg-count');
    const syncStatusEl = $('#vg-sync-status');
    const searchInput = $('#vg-search');
    const searchClear = $('#vg-search-clear');
    const alphaBar = $('#vg-alpha-bar');
    const libraryEl = $('#vg-library');
    const dailyBarEl = $('#vg-daily-bar');
    const gridEl = $('#vg-grid');
    const stateEl = $('#vg-state');
    const loadMoreWrap = $('#vg-load-more-wrap');
    const loadMoreBtn = $('#vg-load-more-btn');
    const randomBtn = $('#vg-random-btn');
    const creditsBtn = $('#vg-credits-btn');
    const creditsModal = $('#vg-credits-modal');
    const creditsClose = $('#vg-credits-close');
    const viewButtons = Array.from(containerEl.querySelectorAll('.vg-seg-btn[data-view]'));
    const defaultProvButtons = Array.from(containerEl.querySelectorAll('.vg-default-prov-btn[data-default-provider]'));
    const alphaButtons = Array.from(alphaBar.querySelectorAll('.vg-alpha-btn[data-letter]'));

    const playerEl = $('#vg-player');
    const playerTitleEl = $('#vg-player-title');
    const playerSourceSlot = $('#vg-player-source-slot');
    const playerStageEl = $('#vg-player-stage');
    const playerUgsIframe = $('#vg-player-ugs-iframe');
    const playerZenIframe = $('#vg-player-zen-iframe');
    const playerOverlay = $('#vg-player-overlay');
    const backBtn = $('#vg-back-btn');
    const playerFavBtn = $('#vg-player-fav');
    const playerBoostBtn = $('#vg-player-boost');
    const playerReloadBtn = $('#vg-player-reload');
    const playerFsBtn = $('#vg-player-fs');
    const playerBrowserBtn = $('#vg-player-browser');
    const playerPopoutBtn = $('#vg-player-popout');
    const playerMoreBtn = $('#vg-player-more-btn');
    const playerMoreMenu = $('#vg-player-more-menu');
    const moreSwitchBtn = $('#vg-more-switch');
    const moreSwitchLabel = $('#vg-more-switch-label');
    const moreReloadBtn = $('#vg-more-reload');
    const moreBrowserBtn = $('#vg-more-browser');
    const morePopoutBtn = $('#vg-more-popout');

    // ------------------------------------------------------------------
    // Hidden headless Zen.ggs bridge iframe (strict sandbox="allow-scripts")
    // ------------------------------------------------------------------
    const zenBridgeFrame = document.createElement('iframe');
    zenBridgeFrame.title = 'Zen.ggs Catalog Index Bridge';
    zenBridgeFrame.setAttribute('sandbox', 'allow-scripts');
    zenBridgeFrame.setAttribute('aria-hidden', 'true');
    zenBridgeFrame.tabIndex = -1;
    zenBridgeFrame.referrerPolicy = 'no-referrer';
    zenBridgeFrame.style.cssText =
      'position:absolute;left:-9999px;top:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none;';
    zenBridgeFrame.srcdoc = buildSandboxDocument();
    rootEl.appendChild(zenBridgeFrame);
    cleanups.push(() => {
      for (const req of pendingZenRequests.values()) {
        window.clearTimeout(req.timer);
      }
      pendingZenRequests.clear();
      zenBridgeFrame.remove();
    });

    function requestZenLaunchUrl(item, bypassCache = false) {
      if (!bypassCache && item?.zen?.url && isCrossOriginSafeHttpUrl(item.zen.url)) {
        zenUrlCache.set(item.key, item.zen.url);
        return Promise.resolve(item.zen.url);
      }
      if (!bypassCache && zenUrlCache.has(item.key)) {
        return Promise.resolve(zenUrlCache.get(item.key));
      }
      return new Promise((resolve, reject) => {
        if (!zenBridgeFrame.contentWindow) {
          reject(new Error('Zen.ggs catalog bridge is not ready yet.'));
          return;
        }
        const reqId = `zen_${++zenReqCounter}_${Date.now()}`;
        const timer = window.setTimeout(() => {
          pendingZenRequests.delete(reqId);
          reject(new Error('Zen.ggs took too long to resolve this game URL.'));
        }, 7000);

        pendingZenRequests.set(reqId, {
          resolve: (url) => {
            window.clearTimeout(timer);
            pendingZenRequests.delete(reqId);
            zenUrlCache.set(item.key, url);
            resolve(url);
          },
          reject: (err) => {
            window.clearTimeout(timer);
            pendingZenRequests.delete(reqId);
            reject(err);
          },
          timer,
        });

        zenBridgeFrame.contentWindow.postMessage(
          {
            type: 'vault:launch-title',
            title: item.zen?.title || item.title,
            requestId: reqId,
          },
          '*'
        );
      });
    }

    const onBridgeMessage = (event) => {
      if (disposed || !containerEl.isConnected) return;
      if (event.source !== zenBridgeFrame.contentWindow) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'vault:catalog-list' && Array.isArray(data.items)) {
        zenRawCatalog = data.items;
        zenReady = true;
        rebuildUnifiedCatalog();
      } else if (data.type === 'vault:game-select') {
        const url = typeof data.url === 'string' ? data.url.trim() : '';
        const reqId = data.requestId;
        const pending = reqId ? pendingZenRequests.get(reqId) : null;
        if (!isCrossOriginSafeHttpUrl(url)) {
          if (pending) pending.reject(new Error('Blocked invalid or unsafe launch URL from Zen.ggs.'));
          return;
        }
        if (pending) {
          pending.resolve(url);
        } else if (pendingZenRequests.size === 1) {
          const only = pendingZenRequests.values().next().value;
          only?.resolve(url);
        }
      } else if (data.type === 'vault:game-select-error') {
        const reqId = data.requestId;
        const pending = reqId ? pendingZenRequests.get(reqId) : null;
        if (pending) {
          pending.reject(new Error(data.message || 'Could not locate game in Zen.ggs.'));
        }
      }
    };
    window.addEventListener('message', onBridgeMessage);
    cleanups.push(() => window.removeEventListener('message', onBridgeMessage));

    // ------------------------------------------------------------------
    // Firebase RTDB Cloud Sync for Favorites & Recents (backwards-compatible)
    // ------------------------------------------------------------------
    const getSignedInUid = () =>
      window.AuthCore?.currentUser?.uid || window.auth?.currentUser?.uid || null;

    const pushCloudList = (nodeName, keyList, includePlayedAt = false) => {
      const uid = getSignedInUid();
      if (!uid || !window.database) return;
      try {
        const payload = keyList
          .slice(0, includePlayedAt ? 14 : 50)
          .map((key) => {
            const item = catalogByKey.get(key);
            const title = (item?.title || key).slice(0, 120);
            const out = { title };
            if (includePlayedAt) out.playedAt = Date.now();
            return out;
          });
        window.database
          .ref(`users/${uid}/${nodeName}`)
          .set(payload.length ? payload : null)
          .catch(() => {});
      } catch {}
    };

    const pullCloudGamesData = async () => {
      const uid = getSignedInUid();
      if (!uid || !window.database || disposed) return;
      try {
        const [favSnap, recentSnap] = await Promise.all([
          window.database.ref(`users/${uid}/gameFavorites`).once('value'),
          window.database.ref(`users/${uid}/recentGames`).once('value'),
        ]);
        if (disposed || !containerEl.isConnected) return;

        const cloudFavs = Array.isArray(favSnap.val()) ? favSnap.val() : [];
        const cloudRecent = Array.isArray(recentSnap.val()) ? recentSnap.val() : [];
        let changed = false;

        for (const f of cloudFavs) {
          const k = normalizeGameKey(f?.title);
          if (k && !favSet.has(k) && favSet.size < MAX_FAVORITE_ITEMS) {
            favSet.add(k);
            changed = true;
          }
        }
        if (cloudRecent.length) {
          const seen = new Set(recentKeys);
          for (const r of cloudRecent) {
            const k = normalizeGameKey(r?.title);
            if (k && !seen.has(k) && recentKeys.length < MAX_RECENT_ITEMS) {
              seen.add(k);
              recentKeys.push(k);
              changed = true;
            }
          }
        }

        if (changed) {
          saveUnifiedList(UNIFIED_FAVS_KEY, Array.from(favSet));
          saveUnifiedList(UNIFIED_RECENT_KEY, recentKeys);
          if (activeView === 'favorites' || activeView === 'recent') {
            applyFilters();
          }
        }
      } catch {}
    };

    const onAuthReady = () => pullCloudGamesData();
    window.addEventListener('authProfileReady', onAuthReady);
    cleanups.push(() => window.removeEventListener('authProfileReady', onAuthReady));

    // ------------------------------------------------------------------
    // Catalog Merge, Filtering & Rendering
    // ------------------------------------------------------------------
    function updateSyncBanner() {
      if (!syncStatusEl) return;
      const dualCount = catalog.reduce((acc, item) => acc + (item.providerCount === 2 ? 1 : 0), 0);
      if (ugsReady && zenReady) {
        syncStatusEl.innerHTML = `Unified catalog: <strong>${catalog.length.toLocaleString()}</strong> unique games (${dualCount.toLocaleString()} available on both <strong>UGS</strong> &amp; <strong>Zen.ggs</strong>).`;
      } else if (ugsReady && !zenReady) {
        syncStatusEl.innerHTML = `Loaded <strong>${catalog.length.toLocaleString()}</strong> UGS games · syncing <strong>Zen.ggs</strong> index in background...`;
      } else if (zenReady && ugsFailed) {
        syncStatusEl.innerHTML = `Showing <strong>${catalog.length.toLocaleString()}</strong> Zen.ggs games (UGS CDN currently unreachable).`;
      }
    }

    function updateCountLabel() {
      if (!catalog.length) return;
      const total = catalog.length.toLocaleString();
      if (
        filtered.length === catalog.length &&
        activeView === 'all' &&
        activeLetter === 'ALL' &&
        !searchQuery
      ) {
        countEl.textContent = `${total} unique games`;
      } else {
        countEl.textContent = `${filtered.length.toLocaleString()} of ${total} games`;
      }
    }

    function updateAlphaAvailability() {
      const counts = Object.create(null);
      for (const item of catalog) {
        counts[item.letter] = (counts[item.letter] || 0) + 1;
      }
      for (const btn of alphaButtons) {
        const l = btn.dataset.letter;
        btn.classList.toggle('active', l === activeLetter);
        if (l !== 'ALL') {
          btn.disabled = !counts[l];
          btn.title = counts[l] ? `${l} (${counts[l]})` : `${l} (0)`;
        }
      }
    }

    function rebuildUnifiedCatalog() {
      catalog = mergeUnifiedCatalog(ugsRawCatalog, zenRawCatalog);
      catalogByKey = new Map(catalog.map((item) => [item.key, item]));

      // If a game is currently open in the player, refresh its reference in case a 2nd source just merged in!
      if (activeGame && catalogByKey.has(activeGame.key)) {
        activeGame = catalogByKey.get(activeGame.key);
        renderPlayerSourceControl();
      }

      updateAlphaAvailability();
      updateSyncBanner();
      dailyChallenges.bindCatalog(catalog);
      if (pendingSpotlightQuery) {
        applySpotlightLaunch(pendingSpotlightQuery);
      }
      if (catalog.length > 0) {
        applyFilters({ preserveScroll: renderedCount > 0 });
      }
    }

    // ------------------------------------------------------------------
    // Daily Challenges Strip + Active Play-Time Tracker
    // ------------------------------------------------------------------
    let dailyToastText = '';
    let dailyToastTimer = null;

    function formatProgress(ch) {
      if (ch.unit === 'sec') {
        const m = Math.floor(ch.progress / 60);
        const s = ch.progress % 60;
        return `${m}:${String(s).padStart(2, '0')} / 2:00`;
      }
      return `${ch.progress} / ${ch.target}`;
    }

    function renderDailyChallenges(snap) {
      if (!dailyBarEl || disposed) return;
      const multLabel = `${snap.multiplier.toFixed(snap.multiplier % 1 === 0 ? 1 : 2)}×`;
      const headerRight = `
        <div class="flex items-center gap-[8px] flex-wrap">
          <span class="text-[11px] font-semibold font-[var(--vault-font-mono,monospace)] px-[7px] py-[2px] rounded-[5px] bg-[rgba(245,158,11,0.14)] border border-solid border-[rgba(245,158,11,0.32)] text-[#fbbf24]">
            Streak ${snap.streak}d · ${multLabel} VC
          </span>
          ${
            snap.claimableCount > 0
              ? `<span class="text-[11px] font-semibold px-[7px] py-[2px] rounded-[5px] bg-[rgba(16,185,129,0.16)] border border-solid border-[rgba(16,185,129,0.34)] text-[#34d399]">${snap.claimableCount} Ready to Claim</span>`
              : ''
          }
          <button type="button" class="vg-daily-toggle appearance-none border border-solid border-white/[0.1] bg-white/[0.04] text-[#c4c6d8] text-[11px] font-medium h-[24px] px-[8px] rounded-[6px] cursor-pointer hover:bg-white/[0.09] hover:text-white">
            ${snap.collapsed ? 'Show Quests' : 'Hide'}
          </button>
        </div>
      `;

      const cardsHtml = snap.collapsed
        ? ''
        : `
          <div class="grid grid-cols-1 md:grid-cols-3 gap-[8px]">
            ${snap.challenges
              .map((ch) => {
                const pct = Math.min(100, Math.round((ch.progress / Math.max(1, ch.target)) * 100));
                const rewardParts = [`+${ch.chips.toLocaleString()} VC`];
                if (ch.keys > 0) rewardParts.push(`+${ch.keys} Crate Key`);
                let actionBtn = '';
                if (ch.claimed) {
                  actionBtn = `<span class="text-[11px] font-semibold text-[#34d399]">Claimed</span>`;
                } else if (ch.done) {
                  actionBtn = `<button type="button" data-daily-claim="${ch.id}" class="appearance-none border border-solid border-[rgba(52,211,153,0.45)] bg-[rgba(16,185,129,0.22)] text-[#6ee7b7] text-[11px] font-semibold h-[24px] px-[9px] rounded-[6px] cursor-pointer hover:bg-[rgba(16,185,129,0.34)]">Claim</button>`;
                } else if (ch.id === 'featured' && ch.featuredKey) {
                  actionBtn = `<button type="button" data-daily-play-featured="1" class="appearance-none border border-solid border-[rgba(167,139,250,0.4)] bg-[rgba(139,92,246,0.2)] text-[#ddd6fe] text-[11px] font-semibold h-[24px] px-[9px] rounded-[6px] cursor-pointer hover:bg-[rgba(139,92,246,0.34)]">Play</button>`;
                } else {
                  actionBtn = `<span class="text-[11px] font-[var(--vault-font-mono,monospace)] text-[#8f91a8]">${formatProgress(ch)}</span>`;
                }

                return `
                  <div class="flex flex-col gap-[6px] p-[10px] rounded-[8px] bg-[rgba(10,11,18,0.72)] border border-solid ${ch.done && !ch.claimed ? 'border-[rgba(52,211,153,0.42)]' : 'border-white/[0.08]'}">
                    <div class="flex items-start justify-between gap-[8px]">
                      <div class="min-w-0">
                        <div class="text-[12px] font-semibold text-[#f4f4f7] truncate">${escapeHtml(ch.title)}</div>
                        <div class="text-[11px] text-[#9b9cb2] truncate" title="${escapeHtml(ch.desc)}">${escapeHtml(ch.desc)}</div>
                      </div>
                      <div class="shrink-0">${actionBtn}</div>
                    </div>
                    <div class="h-[4px] w-full rounded-[2px] bg-white/[0.07] overflow-hidden">
                      <div class="h-full transition-[width] duration-200 ${ch.claimed || ch.done ? 'bg-[#34d399]' : 'bg-[#8b5cf6]'}" style="width:${pct}%"></div>
                    </div>
                    <div class="flex items-center justify-between text-[10.5px] font-[var(--vault-font-mono,monospace)] text-[#a5a7be]">
                      <span>${rewardParts.join(' · ')}</span>
                      <span>${formatProgress(ch)}</span>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        `;

      dailyBarEl.innerHTML = `
        <div class="flex flex-col gap-[8px] py-[10px] px-[12px] rounded-[10px] bg-[rgba(16,17,27,0.88)] border border-solid border-white/[0.09]">
          <div class="flex items-center justify-between gap-[10px] flex-wrap">
            <div class="flex items-center gap-[8px]">
              <span class="text-[12.5px] font-bold tracking-[-0.01em] text-[#f4f4f7]">Daily Challenges</span>
              <span class="text-[11px] text-[#8f91a8]">${snap.completedCount}/3 claimed · Complete all 3 to boost streak</span>
              ${dailyToastText ? `<span class="text-[11px] font-semibold text-[#34d399]">${escapeHtml(dailyToastText)}</span>` : ''}
            </div>
            ${headerRight}
          </div>
          ${cardsHtml}
        </div>
      `;

      dailyBarEl.querySelector('.vg-daily-toggle')?.addEventListener('click', () => {
        dailyChallenges.toggleCollapsed();
      });

      dailyBarEl.querySelectorAll('[data-daily-claim]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-daily-claim');
          const res = dailyChallenges.claimChallenge(id);
          if (res.ok) {
            const parts = [`+${res.chips.toLocaleString()} VC`];
            if (res.keys > 0) parts.push(`+${res.keys} Crate Key`);
            if (res.streakIncremented) parts.push(`Streak ${res.streak}d!`);
            dailyToastText = `Claimed ${parts.join(' · ')}`;
            window.clearTimeout(dailyToastTimer);
            dailyToastTimer = window.setTimeout(() => {
              dailyToastText = '';
              renderDailyChallenges(dailyChallenges.getSnapshot());
            }, 3400);
            renderDailyChallenges(dailyChallenges.getSnapshot());
          }
        });
      });

      dailyBarEl.querySelector('[data-daily-play-featured]')?.addEventListener('click', () => {
        const feat = catalogByKey.get(snap.featuredKey);
        if (feat) {
          const prov = resolveItemProvider(feat, defaultProvider, perGameProviders);
          openGameInWindow(feat, prov);
        }
      });
    }

    const unsubDaily = dailyChallenges.subscribe(renderDailyChallenges);
    const playTimer = window.setInterval(() => {
      if (disposed || document.hidden || !activeGame) return;
      dailyChallenges.recordPlaySeconds(10);
    }, 10000);
    cleanups.push(() => {
      unsubDaily?.();
      window.clearInterval(playTimer);
      window.clearTimeout(dailyToastTimer);
    });

    // Spotlight 2.0 handoff (direct search or exact-title launch)
    let pendingSpotlightQuery = typeof context?.searchQuery === 'string' ? context.searchQuery.trim() : '';

    function applySpotlightLaunch(rawQuery) {
      const q = String(rawQuery || '').trim();
      if (!q) return;
      if (!catalog.length) {
        pendingSpotlightQuery = q;
        return;
      }
      pendingSpotlightQuery = '';
      const exactKey = normalizeGameKey(q);
      const exact = catalogByKey.get(exactKey) || catalog.find((it) => it.title.toLowerCase() === q.toLowerCase());
      if (exact) {
        const prov = resolveItemProvider(exact, defaultProvider, perGameProviders);
        openGameInWindow(exact, prov);
        return;
      }
      searchQuery = q;
      searchInput.value = q;
      searchClear.classList.add('visible');
      activeView = 'all';
      activeLetter = 'ALL';
      updateAlphaAvailability();
      applyFilters();
    }

    const unsubSpotlight = Store.on('games:spotlightLaunch', (payload) => {
      if (disposed) return;
      const q = typeof payload === 'string' ? payload : payload?.title || payload?.query || '';
      if (q) applySpotlightLaunch(q);
    });
    cleanups.push(() => unsubSpotlight?.());

    function recordRecent(gameKey) {
      recentKeys = [gameKey, ...recentKeys.filter((k) => k !== gameKey)].slice(0, MAX_RECENT_ITEMS);
      saveUnifiedList(UNIFIED_RECENT_KEY, recentKeys);
      pushCloudList('recentGames', recentKeys, true);
    }

    function toggleFavorite(gameKey) {
      if (favSet.has(gameKey)) {
        favSet.delete(gameKey);
      } else {
        favSet.add(gameKey);
      }
      const list = Array.from(favSet).slice(0, MAX_FAVORITE_ITEMS);
      favSet = new Set(list);
      saveUnifiedList(UNIFIED_FAVS_KEY, list);
      pushCloudList('gameFavorites', list, false);
      syncPlayerFavButton();

      const cardStar = gridEl.querySelector(`[data-fav-key="${CSS.escape(gameKey)}"]`);
      if (cardStar) {
        const isFav = favSet.has(gameKey);
        cardStar.classList.toggle('is-fav', isFav);
        cardStar.innerHTML = SVG_STAR(isFav);
        cardStar.setAttribute('aria-pressed', String(isFav));
        cardStar.title = isFav ? 'Remove from Favorites' : 'Add to Favorites';
      }
      if (activeView === 'favorites') {
        applyFilters();
      }
    }

    function setItemProviderPreference(item, provider) {
      if (!item || item.providerCount < 2) return;
      if (provider !== 'ugs' && provider !== 'zen') return;
      perGameProviders[item.key] = provider;
      savePerGameProviders(perGameProviders);
      refreshCardProviderVisual(item.key, provider);
    }

    function refreshCardProviderVisual(gameKey, chosenProvider) {
      const card = gridEl.querySelector(`[data-game-key="${CSS.escape(gameKey)}"]`);
      if (!card) return;
      const btns = card.querySelectorAll('.vg-card-switch-btn[data-provider]');
      btns.forEach((b) => {
        const p = b.dataset.provider;
        const on = p === chosenProvider;
        b.setAttribute('aria-pressed', String(on));
        if (on) {
          b.style.background = p === 'ugs' ? 'rgba(16, 185, 129, 0.24)' : 'rgba(139, 92, 246, 0.28)';
          b.style.color = p === 'ugs' ? '#34d399' : '#c4b5fd';
        } else {
          b.style.background = 'transparent';
          b.style.color = '';
        }
      });
    }

    function refreshAllRenderedCardProviders() {
      const cards = gridEl.querySelectorAll('.vg-card[data-game-key]');
      cards.forEach((card) => {
        const key = card.dataset.gameKey;
        const item = catalogByKey.get(key);
        if (item && item.providerCount === 2) {
          refreshCardProviderVisual(key, resolveItemProvider(item, defaultProvider, perGameProviders));
        }
      });
    }

    function createCardEl(item) {
      const card = document.createElement('div');
      card.className = HUB_CLS.card;
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.dataset.gameKey = item.key;

      const badge = document.createElement('div');
      badge.className = HUB_CLS.cardBadge;
      badge.textContent = item.monogram;
      badge.style.background = `hsla(${item.hue}, 58%, 42%, 0.22)`;
      badge.style.color = `hsl(${item.hue}, 82%, 82%)`;

      const info = document.createElement('div');
      info.className = HUB_CLS.cardInfo;

      const titleEl = document.createElement('div');
      titleEl.className = HUB_CLS.cardTitle;
      titleEl.textContent = item.title;
      titleEl.title = item.title;

      const metaRow = document.createElement('div');
      metaRow.className = HUB_CLS.cardMetaRow;

      if (item.providerCount === 2) {
        const chosen = resolveItemProvider(item, defaultProvider, perGameProviders);
        const switcher = document.createElement('div');
        switcher.className = HUB_CLS.cardSwitchWrap;
        switcher.title = 'Available in both UGS & Zen.ggs — choose which source to open';

        ['ugs', 'zen'].forEach((prov) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = HUB_CLS.cardSwitchBtn;
          btn.dataset.provider = prov;
          btn.textContent = prov === 'ugs' ? 'UGS' : 'Zen';
          const isOn = chosen === prov;
          btn.setAttribute('aria-pressed', String(isOn));
          if (isOn) {
            btn.style.background = prov === 'ugs' ? 'rgba(16, 185, 129, 0.24)' : 'rgba(139, 92, 246, 0.28)';
            btn.style.color = prov === 'ugs' ? '#34d399' : '#c4b5fd';
          }
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            setItemProviderPreference(item, prov);
          });
          switcher.appendChild(btn);
        });
        metaRow.appendChild(switcher);
      } else {
        const tag = document.createElement('span');
        tag.className = HUB_CLS.cardProviderTag;
        if (item.ugs) {
          tag.textContent = 'UGS';
          tag.style.color = '#6ee7b7';
        } else {
          tag.textContent = 'Zen.ggs';
          tag.style.color = '#c4b5fd';
        }
        metaRow.appendChild(tag);
      }

      info.append(titleEl, metaRow);

      const actions = document.createElement('div');
      actions.className = HUB_CLS.cardActions;

      const isFav = favSet.has(item.key);
      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = `${HUB_CLS.iconBtn}${isFav ? ' is-fav' : ''}`;
      favBtn.dataset.favKey = item.key;
      favBtn.title = isFav ? 'Remove from Favorites' : 'Add to Favorites';
      favBtn.setAttribute('aria-label', favBtn.title);
      favBtn.setAttribute('aria-pressed', String(isFav));
      favBtn.innerHTML = SVG_STAR(isFav);
      favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavorite(item.key);
      });

      const popBtn = document.createElement('button');
      popBtn.type = 'button';
      popBtn.className = HUB_CLS.iconBtn;
      popBtn.title = 'Open in new tab';
      popBtn.setAttribute('aria-label', `Open ${item.title} in new tab`);
      popBtn.innerHTML = SVG_POPOUT;
      popBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const provider = resolveItemProvider(item, defaultProvider, perGameProviders);
        popOutGame(item, provider);
      });

      actions.append(favBtn, popBtn);
      card.append(badge, info, actions);

      card.addEventListener('click', () => {
        const provider = resolveItemProvider(item, defaultProvider, perGameProviders);
        openGameInWindow(item, provider);
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const provider = resolveItemProvider(item, defaultProvider, perGameProviders);
          openGameInWindow(item, provider);
        }
      });

      return card;
    }

    function renderNextBatch() {
      const slice = filtered.slice(renderedCount, renderedCount + BATCH_SIZE);
      if (!slice.length) {
        loadMoreWrap.hidden = true;
        return;
      }
      const frag = document.createDocumentFragment();
      for (const item of slice) {
        frag.appendChild(createCardEl(item));
      }
      gridEl.appendChild(frag);
      renderedCount += slice.length;
      const remaining = filtered.length - renderedCount;
      if (remaining > 0) {
        loadMoreWrap.hidden = false;
        loadMoreBtn.textContent = `Load More (${remaining.toLocaleString()} remaining)`;
      } else {
        loadMoreWrap.hidden = true;
      }
    }

    function showEmptyState(title, message, actionLabel, onAction) {
      gridEl.innerHTML = '';
      loadMoreWrap.hidden = true;
      stateEl.hidden = false;
      stateEl.innerHTML = '';
      const h = document.createElement('h3');
      h.textContent = title;
      const p = document.createElement('p');
      p.textContent = message;
      stateEl.append(h, p);
      if (actionLabel && typeof onAction === 'function') {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = HUB_CLS.btn;
        btn.textContent = actionLabel;
        btn.addEventListener('click', onAction);
        stateEl.appendChild(btn);
      }
    }

    function applyFilters({ preserveScroll = false } = {}) {
      const prevScroll = libraryEl.scrollTop;
      const q = searchQuery.trim().toLowerCase();
      let source = catalog;

      if (activeView === 'favorites') {
        source = catalog.filter((item) => favSet.has(item.key));
      } else if (activeView === 'recent') {
        source = recentKeys.map((k) => catalogByKey.get(k)).filter(Boolean);
      }

      if (activeLetter !== 'ALL') {
        source = source.filter((item) => item.letter === activeLetter);
      }

      if (q) {
        const terms = q.split(/\s+/).filter(Boolean);
        source = source.filter((item) => terms.every((t) => item.searchKey.includes(t)));
      }

      filtered = source;
      renderedCount = 0;
      gridEl.innerHTML = '';
      if (!preserveScroll) libraryEl.scrollTop = 0;
      updateCountLabel();

      if (!filtered.length) {
        if (activeView === 'favorites' && !q) {
          showEmptyState(
            'No favorites pinned yet',
            'Click the star on any game card to keep it right here.',
            'Browse All Games',
            () => setView('all')
          );
        } else if (activeView === 'recent' && !q) {
          showEmptyState(
            'Nothing opened yet',
            'Games you open in Activity Hub will show up here for instant access.',
            'Open a Random Game',
            () => launchRandomGame()
          );
        } else {
          showEmptyState(
            'No matching games',
            'Try a shorter search term or reset your active letter filter.',
            'Clear Filters',
            () => {
              searchQuery = '';
              searchInput.value = '';
              searchClear.classList.remove('visible');
              activeLetter = 'ALL';
              updateAlphaAvailability();
              applyFilters();
            }
          );
        }
        return;
      }

      stateEl.hidden = true;
      renderNextBatch();
      if (preserveScroll) {
        libraryEl.scrollTop = prevScroll;
      }
    }

    function setView(view) {
      activeView = view;
      viewButtons.forEach((btn) => {
        const on = btn.dataset.view === view;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-selected', String(on));
      });
      applyFilters();
    }

    // ------------------------------------------------------------------
    // Player Controls, Source Switcher & Perf Boost
    // ------------------------------------------------------------------
    function syncPlayerFavButton() {
      if (!activeGame) return;
      const isFav = favSet.has(activeGame.key);
      playerFavBtn.innerHTML = `${SVG_STAR(isFav)}<span>${isFav ? 'Favorited' : 'Favorite'}</span>`;
      playerFavBtn.style.color = isFav ? '#fbbf24' : '';
    }

    function renderPlayerSourceControl() {
      if (!playerSourceSlot || !activeGame) return;
      playerSourceSlot.innerHTML = '';

      if (activeGame.providerCount === 2) {
        const seg = document.createElement('div');
        seg.className =
          'inline-flex items-center gap-[2px] p-[2px] rounded-[7px] bg-[rgba(8,8,14,0.85)] border border-solid border-white/[0.10]';
        seg.title = 'Switch game provider';

        ['ugs', 'zen'].forEach((prov) => {
          const b = document.createElement('button');
          b.type = 'button';
          const isOn = activeProvider === prov;
          b.className =
            'appearance-none border-0 bg-transparent [font-family:inherit] text-[11px] font-semibold h-[24px] px-[8px] rounded-[5px] cursor-pointer whitespace-nowrap transition-[background-color,color] duration-140 ease-in-out';
          b.textContent = prov === 'ugs' ? 'UGS' : 'Zen.ggs';
          b.setAttribute('aria-pressed', String(isOn));
          if (isOn) {
            b.style.background = prov === 'ugs' ? 'rgba(16, 185, 129, 0.22)' : 'rgba(139, 92, 246, 0.28)';
            b.style.color = prov === 'ugs' ? '#34d399' : '#c4b5fd';
          } else {
            b.style.color = '#9b9cb0';
          }
          b.addEventListener('click', () => {
            if (activeProvider === prov || !activeGame) return;
            setItemProviderPreference(activeGame, prov);
            openGameInWindow(activeGame, prov);
          });
          seg.appendChild(b);
        });
        playerSourceSlot.appendChild(seg);

        if (moreSwitchBtn && moreSwitchLabel) {
          const alt = activeProvider === 'ugs' ? 'Zen.ggs' : 'UGS';
          moreSwitchBtn.hidden = false;
          moreSwitchLabel.textContent = `Switch to ${alt}`;
        }
      } else {
        const badge = document.createElement('span');
        badge.className =
          'text-[11px] font-semibold font-[var(--vault-font-mono,monospace)] px-[7px] py-[2px] rounded-[5px] border border-solid whitespace-nowrap';
        if (activeProvider === 'ugs') {
          badge.textContent = 'UGS';
          badge.style.background = 'rgba(16, 185, 129, 0.14)';
          badge.style.borderColor = 'rgba(16, 185, 129, 0.30)';
          badge.style.color = '#6ee7b7';
        } else {
          badge.textContent = 'Zen.ggs';
          badge.style.background = 'rgba(139, 92, 246, 0.16)';
          badge.style.borderColor = 'rgba(139, 92, 246, 0.32)';
          badge.style.color = '#c4b5fd';
        }
        playerSourceSlot.appendChild(badge);
        if (moreSwitchBtn) moreSwitchBtn.hidden = true;
      }

      // Show Perf Boost only for UGS srcdoc games; show Open in Browser for Zen.ggs games
      if (playerBoostBtn) playerBoostBtn.hidden = activeProvider !== 'ugs';
      if (playerBrowserBtn) playerBrowserBtn.hidden = activeProvider !== 'zen';
      if (moreBrowserBtn) moreBrowserBtn.hidden = activeProvider !== 'zen';
    }

    function showPlayerOverlay(mode, message) {
      playerOverlay.classList.add('visible');
      playerOverlay.innerHTML = '';
      if (mode === 'loading') {
        const spin = document.createElement('div');
        spin.className = HUB_CLS.spinner;
        const label = document.createElement('div');
        label.style.cssText = 'font-size:13.5px;color:#d4d5e2;';
        label.textContent = message || 'Loading game...';
        playerOverlay.append(spin, label);
      } else {
        const h = document.createElement('h3');
        h.style.cssText = 'margin:0;font-size:15px;color:#fca5a5;';
        h.textContent = 'Could not load this game';
        const p = document.createElement('p');
        p.style.cssText = 'margin:0;max-width:420px;font-size:12.5px;color:#a8a9bc;line-height:1.5;';
        p.textContent = message || 'The game source could not be loaded right now.';
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:10px;margin-top:6px;flex-wrap:wrap;justify-content:center;';

        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = HUB_CLS.btn;
        retry.textContent = 'Retry';
        retry.addEventListener('click', () => {
          if (activeGame) openGameInWindow(activeGame, activeProvider, true);
        });
        row.appendChild(retry);

        if (activeGame && activeGame.providerCount === 2) {
          const altProv = activeProvider === 'ugs' ? 'zen' : 'ugs';
          const altBtn = document.createElement('button');
          altBtn.type = 'button';
          altBtn.className = HUB_CLS.btnAccent;
          altBtn.textContent = altProv === 'ugs' ? 'Try UGS Version' : 'Try Zen.ggs Version';
          altBtn.addEventListener('click', () => {
            if (!activeGame) return;
            setItemProviderPreference(activeGame, altProv);
            openGameInWindow(activeGame, altProv, true);
          });
          row.appendChild(altBtn);
        }

        const pop = document.createElement('button');
        pop.type = 'button';
        pop.className = HUB_CLS.btn;
        pop.textContent = activeProvider === 'zen' ? 'Open in Vault Browser' : 'Try Pop Out';
        pop.addEventListener('click', () => {
          if (!activeGame) return;
          if (activeProvider === 'zen') {
            openActiveInVaultBrowser();
          } else {
            popOutGame(activeGame, activeProvider);
          }
        });
        row.appendChild(pop);

        playerOverlay.append(h, p, row);
      }
    }

    function hidePlayerOverlay() {
      playerOverlay.classList.remove('visible');
    }

    let perfBoost = loadUgsPerfBoost();

    const syncBoostBtn = () => {
      if (!playerBoostBtn) return;
      const span = playerBoostBtn.querySelector('span');
      if (span) span.textContent = perfBoost ? 'Boost: On' : 'Boost: Off';
      playerBoostBtn.style.borderColor = perfBoost ? 'rgba(16, 185, 129, 0.5)' : '';
      playerBoostBtn.style.color = perfBoost ? '#34d399' : '';
      playerBoostBtn.setAttribute('aria-pressed', String(perfBoost));
    };
    syncBoostBtn();

    playerBoostBtn?.addEventListener('click', () => {
      perfBoost = !perfBoost;
      saveUgsPerfBoost(perfBoost);
      syncBoostBtn();
      if (activeGame && activeProvider === 'ugs' && activeGameHtml) {
        playerUgsIframe.srcdoc = wrapHtmlForSandboxedFrame(activeGameHtml, { perfBoost });
      }
    });

    const setGameGpuActive = (active) => {
      document.body.classList.toggle('os-game-active', Boolean(active));
      Store.emit('window:stateChanged', { source: 'activity-player', gameActive: Boolean(active) });
    };

    const postIframePause = (paused) => {
      if (activeProvider !== 'ugs') return;
      try {
        playerUgsIframe.contentWindow?.postMessage(
          { type: 'vault:ugs-pause', paused: Boolean(paused) },
          '*'
        );
      } catch {}
    };

    const unsubMin = Store.on('window:minimized', (w) => {
      if (w?.instanceId === instanceId && activeGame) {
        setGameGpuActive(false);
        postIframePause(true);
      }
    });
    const unsubRest = Store.on('window:restored', (w) => {
      if (w?.instanceId === instanceId && activeGame) {
        setGameGpuActive(true);
        postIframePause(false);
      }
    });
    const onVisChange = () => {
      if (activeGame) postIframePause(document.hidden);
    };
    document.addEventListener('visibilitychange', onVisChange);
    cleanups.push(() => {
      unsubMin?.();
      unsubRest?.();
      document.removeEventListener('visibilitychange', onVisChange);
      setGameGpuActive(false);
    });

    function clearPlayerFrames() {
      playerUgsIframe.hidden = true;
      playerUgsIframe.style.display = 'none';
      playerUgsIframe.removeAttribute('srcdoc');
      playerZenIframe.hidden = true;
      playerZenIframe.style.display = 'none';
      playerZenIframe.src = BLANK_TARGET;
    }

    async function openGameInWindow(item, requestedProvider, bypassCache = false) {
      const seq = ++loadSeq;
      const provider =
        requestedProvider === 'zen' && item.zen
          ? 'zen'
          : requestedProvider === 'ugs' && item.ugs
            ? 'ugs'
            : resolveItemProvider(item, defaultProvider, perGameProviders);

      activeGame = item;
      activeProvider = provider;
      activeGameHtml = '';
      activeZenUrl = '';

      recordRecent(item.key);
      dailyChallenges.recordGameLaunch(item.key);
      playerTitleEl.textContent = item.title;
      syncPlayerFavButton();
      renderPlayerSourceControl();
      clearPlayerFrames();
      playerEl.classList.add('active');
      setGameGpuActive(true);

      if (provider === 'ugs' && item.ugs) {
        showPlayerOverlay('loading', `Loading ${item.title} via UGS...`);
        try {
          if (bypassCache) htmlCache.delete(item.ugs.id);
          const html = await fetchGameHtml(item.ugs.id, { bypassCache });
          if (seq !== loadSeq || !activeGame || activeGame.key !== item.key || activeProvider !== 'ugs') return;
          activeGameHtml = html;
          playerZenIframe.hidden = true;
          playerZenIframe.style.display = 'none';
          playerUgsIframe.hidden = false;
          playerUgsIframe.style.display = 'block';
          playerUgsIframe.srcdoc = wrapHtmlForSandboxedFrame(html, { perfBoost });
          hidePlayerOverlay();
          activityTracker.setWindowActivity(instanceId, {
            url: `https://cdn.jsdelivr.net/gh/bubbls/ugs-singlefile@main/${encodeURIComponent(item.ugs.id)}`,
            title: item.title,
            source: 'game',
          });
        } catch (err) {
          if (seq !== loadSeq) return;
          setGameGpuActive(false);
          showPlayerOverlay('error', err?.message || String(err));
        }
        return;
      }

      // Zen.ggs provider
      showPlayerOverlay('loading', `Launching ${item.title} via Zen.ggs...`);
      try {
        if (bypassCache) zenUrlCache.delete(item.key);
        const url = await requestZenLaunchUrl(item, bypassCache);
        if (seq !== loadSeq || !activeGame || activeGame.key !== item.key || activeProvider !== 'zen') return;
        activeZenUrl = url;
        playerUgsIframe.hidden = true;
        playerUgsIframe.style.display = 'none';
        playerZenIframe.hidden = false;
        playerZenIframe.style.display = 'block';

        let loadDone = false;
        const finishZenLoad = () => {
          if (loadDone || seq !== loadSeq) return;
          loadDone = true;
          hidePlayerOverlay();
        };
        playerZenIframe.addEventListener('load', finishZenLoad, { once: true });
        window.setTimeout(finishZenLoad, 3500);
        playerZenIframe.src = url;

        activityTracker.setWindowActivity(instanceId, {
          url,
          title: item.title,
          source: 'game',
        });
      } catch (err) {
        if (seq !== loadSeq) return;
        setGameGpuActive(false);
        showPlayerOverlay('error', err?.message || String(err));
      }
    }

    function openActiveInVaultBrowser() {
      if (!activeGame) return;
      if (activeZenUrl && isSafeHttpUrl(activeZenUrl)) {
        AppRegistry.launch('browser', { url: activeZenUrl, title: activeGame.title, source: 'catalog' });
        return;
      }
      if (activeGame.zen) {
        requestZenLaunchUrl(activeGame)
          .then((url) => {
            AppRegistry.launch('browser', { url, title: activeGame.title, source: 'catalog' });
          })
          .catch(() => {});
      }
    }

    function closePlayer() {
      loadSeq++;
      activeGame = null;
      activeGameHtml = '';
      activeZenUrl = '';
      playerEl.classList.remove('active');
      clearPlayerFrames();
      setGameGpuActive(false);
      hidePlayerOverlay();
      activityTracker.clearWindowActivity(instanceId);
      if (activeView === 'recent') {
        applyFilters();
      }
    }

    function popOutGame(item, requestedProvider, preloadedHtml = '') {
      const provider =
        requestedProvider === 'zen' && item.zen
          ? 'zen'
          : requestedProvider === 'ugs' && item.ugs
            ? 'ugs'
            : resolveItemProvider(item, defaultProvider, perGameProviders);

      recordRecent(item.key);

      if (provider === 'zen' && item.zen) {
        const cachedUrl = zenUrlCache.get(item.key);
        if (cachedUrl) {
          AppRegistry.launch('browser', { url: cachedUrl, title: item.title, source: 'catalog' });
          return;
        }
        requestZenLaunchUrl(item)
          .then((url) => {
            AppRegistry.launch('browser', { url, title: item.title, source: 'catalog' });
          })
          .catch(() => {
            openGameInWindow(item, 'zen');
          });
        return;
      }

      if (!item.ugs) return;
      let win = null;
      try {
        win = window.open(BLANK_TARGET, '_blank');
      } catch {
        win = null;
      }
      if (!win || win.closed) {
        openGameInWindow(item, 'ugs');
        return;
      }

      const writeGame = (html) => {
        try {
          win.document.open();
          win.document.write(html);
          win.document.close();
          if (item.title && (!win.document.title || win.document.title === BLANK_TARGET)) {
            win.document.title = item.title;
          }
          win.focus();
        } catch {}
      };

      const cached = preloadedHtml || htmlCache.get(item.ugs.id);
      if (cached) {
        writeGame(cached);
        return;
      }

      try {
        win.document.open();
        win.document.write(
          `<!DOCTYPE html><html><head><title>${escapeHtml(item.title)}</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#09090f;color:#e4e4ee;font-family:system-ui,sans-serif;font-size:14px;}</style></head><body>Loading ${escapeHtml(item.title)}...</body></html>`
        );
        win.document.close();
      } catch {}

      fetchGameHtml(item.ugs.id)
        .then((html) => {
          if (!win.closed) writeGame(html);
        })
        .catch((err) => {
          if (!win.closed) {
            try {
              win.document.body.textContent = `Could not load ${item.title}: ${err?.message || err}`;
            } catch {}
          }
        });
    }

    function launchRandomGame() {
      const pool = filtered.length ? filtered : catalog;
      if (!pool.length) return;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const provider = resolveItemProvider(pick, defaultProvider, perGameProviders);
      openGameInWindow(pick, provider);
    }

    // ------------------------------------------------------------------
    // Event Listeners
    // ------------------------------------------------------------------
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      searchClear.classList.toggle('visible', searchQuery.length > 0);
      applyFilters();
    });

    searchClear.addEventListener('click', () => {
      searchQuery = '';
      searchInput.value = '';
      searchClear.classList.remove('visible');
      applyFilters();
      searchInput.focus();
    });

    viewButtons.forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    });

    defaultProvButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.defaultProvider === 'zen' ? 'zen' : 'ugs';
        if (next === defaultProvider) return;
        defaultProvider = next;
        saveDefaultProvider(next);
        defaultProvButtons.forEach((b) => {
          const on = b.dataset.defaultProvider === next;
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', String(on));
        });
        refreshAllRenderedCardProviders();
      });
    });

    alphaButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        activeLetter = btn.dataset.letter;
        updateAlphaAvailability();
        applyFilters();
      });
    });

    loadMoreBtn.addEventListener('click', renderNextBatch);
    randomBtn.addEventListener('click', launchRandomGame);

    backBtn.addEventListener('click', closePlayer);
    playerFavBtn.addEventListener('click', () => {
      if (activeGame) toggleFavorite(activeGame.key);
    });
    playerReloadBtn.addEventListener('click', () => {
      if (activeGame) openGameInWindow(activeGame, activeProvider, true);
    });
    playerFsBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        playerStageEl.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
    playerBrowserBtn?.addEventListener('click', () => openActiveInVaultBrowser());
    playerPopoutBtn.addEventListener('click', () => {
      if (activeGame) popOutGame(activeGame, activeProvider, activeGameHtml);
    });

    const closeMoreMenu = () => {
      playerMoreMenu?.classList.remove('open');
      playerMoreBtn?.setAttribute('aria-expanded', 'false');
    };
    playerMoreBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !playerMoreMenu.classList.contains('open');
      playerMoreMenu.classList.toggle('open', willOpen);
      playerMoreBtn.setAttribute('aria-expanded', String(willOpen));
    });
    moreSwitchBtn?.addEventListener('click', () => {
      closeMoreMenu();
      if (activeGame && activeGame.providerCount === 2) {
        const alt = activeProvider === 'ugs' ? 'zen' : 'ugs';
        setItemProviderPreference(activeGame, alt);
        openGameInWindow(activeGame, alt);
      }
    });
    moreReloadBtn?.addEventListener('click', () => {
      closeMoreMenu();
      if (activeGame) openGameInWindow(activeGame, activeProvider, true);
    });
    moreBrowserBtn?.addEventListener('click', () => {
      closeMoreMenu();
      openActiveInVaultBrowser();
    });
    morePopoutBtn?.addEventListener('click', () => {
      closeMoreMenu();
      if (activeGame) popOutGame(activeGame, activeProvider, activeGameHtml);
    });

    const onDocClickForMenu = (e) => {
      if (!playerMoreMenu?.classList.contains('open')) return;
      if (!playerMoreMenu.contains(e.target) && e.target !== playerMoreBtn) {
        closeMoreMenu();
      }
    };
    document.addEventListener('click', onDocClickForMenu);
    cleanups.push(() => document.removeEventListener('click', onDocClickForMenu));

    const unmountEscapeStrip = mountFocusEscapeStrip(playerStageEl, { label: 'Activity Hub' });
    cleanups.push(unmountEscapeStrip);

    creditsBtn.addEventListener('click', () => creditsModal.classList.add('open'));
    creditsClose.addEventListener('click', () => creditsModal.classList.remove('open'));
    creditsModal.addEventListener('click', (e) => {
      if (e.target === creditsModal) creditsModal.classList.remove('open');
    });

    const onScroll = () => {
      if (loadMoreWrap.hidden) return;
      const remainingPx = libraryEl.scrollHeight - libraryEl.scrollTop - libraryEl.clientHeight;
      if (remainingPx < 320) {
        renderNextBatch();
      }
    };
    libraryEl.addEventListener('scroll', onScroll, { passive: true });
    cleanups.push(() => libraryEl.removeEventListener('scroll', onScroll));

    const onKeydown = (e) => {
      if (disposed || !containerEl.isConnected) return;
      if (e.key === 'Escape') {
        if (creditsModal.classList.contains('open')) {
          creditsModal.classList.remove('open');
        }
        return;
      }
      if (e.key === '/' && !playerEl.classList.contains('active') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const hostWin = containerEl.closest('.vault-window');
        if (hostWin && !hostWin.classList.contains('focused')) return;
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        searchInput.focus();
      }
    };
    window.addEventListener('keydown', onKeydown);
    cleanups.push(() => window.removeEventListener('keydown', onKeydown));

    // ------------------------------------------------------------------
    // Initial Catalog Load (UGS + background Zen.ggs bridge)
    // ------------------------------------------------------------------
    async function initCatalog(force = false) {
      countEl.textContent = 'Loading catalog...';
      if (!catalog.length) {
        gridEl.innerHTML = `<div class="col-span-full p-2">${renderSkeletonCards(12)}</div>`;
      }
      loadMoreWrap.hidden = true;
      try {
        ugsRawCatalog = await fetchUgsCatalog(force);
        if (disposed) return;
        ugsReady = true;
        ugsFailed = false;
        rebuildUnifiedCatalog();
      } catch (err) {
        if (disposed) return;
        ugsFailed = true;
        if (zenReady && zenRawCatalog.length) {
          rebuildUnifiedCatalog();
        } else {
          countEl.textContent = 'Syncing Zen.ggs...';
          // Give Zen.ggs bridge a chance to hydrate; if still empty after 5s, show Retry
          window.setTimeout(() => {
            if (disposed || catalog.length > 0) return;
            countEl.textContent = 'Offline';
            showEmptyState(
              'Could not load game catalog',
              err?.message || 'Unable to reach UGS or Zen.ggs right now.',
              'Retry',
              () => initCatalog(true)
            );
          }, 5000);
        }
      }
    }

    initCatalog(false);
    pullCloudGamesData();

    mountedCleanup.set(containerEl, () => {
      disposed = true;
      loadSeq++;
      clearPlayerFrames();
      activityTracker.clearWindowActivity(instanceId);
      for (const fn of cleanups) {
        try {
          fn();
        } catch {}
      }
      containerEl.replaceChildren();
    });
  },

  unmount(containerEl) {
    mountedCleanup.get(containerEl)?.();
    mountedCleanup.delete(containerEl);
  },
};

export default AppManifest;
