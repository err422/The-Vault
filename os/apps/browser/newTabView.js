import Store from '../../core/Store.js';
import ticker from '../../core/Ticker.js';
import settingsManager from '../../core/SettingsManager.js';
import soundEngine from '../../core/SoundEngine.js';
import { getAppIconSvg, getUiIconSvg } from '../../ui/IconRegistry.js';
import { getLoadingQuip } from '../../ui/LoadingQuips.js';
import {
  SEARCH_ENGINES,
  DEFAULT_SPEED_DIAL,
  ENGINE_STORAGE_KEY,
  SPEED_DIAL_STORAGE_KEY,
  RECENT_SITES_STORAGE_KEY,
  escapeHtml,
  isSpeedDialCustom,
  saveSpeedDial,
  saveRecentSites,
  VBR_CLS,
} from './constants.js';

export function createNewTabController(ctx) {
  const {
    containerEl, state, isIncognito, getActiveEngine, hostOf, isHttpUrl, navigate,
    urlInput, viewport,
    homeClockEl, homeGreetingEl, homeQuipEl, homeSearchForm, homeSearchInput,
    engineBtn, engineIconEl, engineLabelEl, engineMenuEl,
    dialGridEl, dialResetBtn, recentSectionEl, recentRowEl, recentClearBtn,
  } = ctx;

    const updateHomeClock = () => {
      if (!homeClockEl || !homeGreetingEl) return;
      const now = new Date();
      const use24 = Boolean(settingsManager.get('clock24h'));
      homeClockEl.textContent = now.toLocaleTimeString([], {
        hour: use24 ? '2-digit' : 'numeric',
        minute: '2-digit',
        hour12: !use24
      });

      const h = now.getHours();
      const greetBase = h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 21 ? 'Good evening' : 'Good night';
      const session = Store.getState('session') || {};
      const displayName = window.AuthCore?.currentUsername || (session.isLoggedIn ? session.displayName : '');
      const greetPrefix = displayName ? `${greetBase}, ${displayName}` : greetBase;
      const dateStr = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
      homeGreetingEl.textContent = `${greetPrefix} · ${dateStr}`;
    };

    const homeQuipDeck = isIncognito ? 'incognito' : 'newTab';
    let currentNewTabQuip = getLoadingQuip(homeQuipDeck);
    let quipFadeTimer = null;
    if (homeQuipEl) {
      homeQuipEl.textContent = currentNewTabQuip;
      const shuffleHomeQuip = () => {
        clearTimeout(quipFadeTimer);
        homeQuipEl.style.opacity = '0';
        quipFadeTimer = setTimeout(() => {
          currentNewTabQuip = getLoadingQuip(homeQuipDeck, currentNewTabQuip);
          if (homeQuipEl.isConnected) {
            homeQuipEl.textContent = currentNewTabQuip;
            homeQuipEl.style.opacity = '1';
          }
        }, 135);
      };
      homeQuipEl.addEventListener('click', () => {
        soundEngine.playClick();
        shuffleHomeQuip();
      });
      homeQuipEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          soundEngine.playClick();
          shuffleHomeQuip();
        }
      });
    }

    updateHomeClock();
    const stopHomeClock = ticker.on15s(updateHomeClock);
    const onAuthProfileReady = () => updateHomeClock();
    window.addEventListener('authProfileReady', onAuthProfileReady);

    const unsubSettings = Store.on('settings:changed', ({ key }) => {
      if (!containerEl.isConnected) return;
      if (key === 'clock24h' || key === null) {
        updateHomeClock();
      }
      if (key === 'seriousMode' || key === null) {
        currentNewTabQuip = getLoadingQuip(homeQuipDeck);
        if (homeQuipEl) {
          homeQuipEl.textContent = currentNewTabQuip;
          homeQuipEl.style.opacity = '1';
        }
      }
    });

    // ---- Search Engine Switcher ----------------------------------------------
    const syncEngineUI = () => {
      const eng = getActiveEngine();
      if (engineIconEl) engineIconEl.innerHTML = getUiIconSvg(eng.icon, { size: 13 });
      if (engineLabelEl) engineLabelEl.textContent = eng.short;
      if (homeSearchInput) {
        homeSearchInput.placeholder = isIncognito
          ? `Search privately with ${eng.name} or type a URL...`
          : `Search ${eng.name} or type a URL...`;
      }
      if (urlInput) {
        urlInput.placeholder = isIncognito
          ? `Search privately with ${eng.name} or type a URL...`
          : `Enter address or search with ${eng.name}...`;
      }

      if (engineMenuEl) {
        engineMenuEl.innerHTML = SEARCH_ENGINES.map(item => `
          <button type="button" class="${VBR_CLS.engineOpt} ${item.id === eng.id ? 'active' : ''}" data-engine-id="${item.id}" role="option" aria-selected="${item.id === eng.id}">
            <span class="${VBR_CLS.engineOptLeft}">
              <span style="display:inline-flex;align-items:center;">${getUiIconSvg(item.icon, { size: 13 })}</span>
              <span>${escapeHtml(item.name)}</span>
            </span>
            ${item.id === eng.id ? '<span aria-hidden="true">✓</span>' : ''}
          </button>
        `).join('');

        engineMenuEl.querySelectorAll('[data-engine-id]').forEach(opt => {
          opt.addEventListener('click', () => {
            state.activeEngineId = opt.dataset.engineId;
            if (!isIncognito) {
              try { localStorage.setItem(ENGINE_STORAGE_KEY, state.activeEngineId); } catch {}
            }
            soundEngine.playClick();
            engineMenuEl.classList.remove('open');
            engineBtn?.setAttribute('aria-expanded', 'false');
            syncEngineUI();
            homeSearchInput?.focus();
          });
        });
      }
    };

    const closeEngineMenu = (e) => {
      if (!engineMenuEl?.classList.contains('open')) return;
      if (e && (engineMenuEl.contains(e.target) || engineBtn?.contains(e.target))) return;
      engineMenuEl.classList.remove('open');
      engineBtn?.setAttribute('aria-expanded', 'false');
    };

    engineBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      soundEngine.playClick();
      const willOpen = !engineMenuEl.classList.contains('open');
      engineMenuEl.classList.toggle('open', willOpen);
      engineBtn.setAttribute('aria-expanded', String(willOpen));
    });
    document.addEventListener('click', closeEngineMenu);
    syncEngineUI();

    // ---- Editable Speed Dial -------------------------------------------------
    const renderDialIcon = (item) => {
      if (item.isApp && item.icon) return getAppIconSvg(item.icon, { size: 22, variant: 'glyph' });
      if (item.icon) return getUiIconSvg(item.icon, { size: 19 });
      const ch = (item.name || hostOf(item.url) || '?').trim().charAt(0).toUpperCase() || '?';
      return escapeHtml(ch);
    };

    const openAddShortcutModal = () => {
      viewport.querySelector('.vbr-modal-backdrop')?.remove();
      const backdrop = document.createElement('div');
      backdrop.className = VBR_CLS.modalBackdrop;
      backdrop.innerHTML = `
        <div class="${VBR_CLS.modalCard}" role="dialog" aria-modal="true" aria-label="Add Speed Dial Shortcut">
          <h3 class="${VBR_CLS.modalTitle}">Add Shortcut</h3>
          <form id="vbr-add-dial-form">
            <div class="${VBR_CLS.modalField}">
              <label for="vbr-dial-name-input" class="${VBR_CLS.modalLabel}">Name</label>
              <input id="vbr-dial-name-input" class="${VBR_CLS.modalInput}" type="text" maxlength="32" placeholder="e.g. Desmos" autocomplete="off">
            </div>
            <div class="${VBR_CLS.modalField}">
              <label for="vbr-dial-url-input" class="${VBR_CLS.modalLabel}">URL</label>
              <input id="vbr-dial-url-input" class="${VBR_CLS.modalInput}" type="text" placeholder="https://desmos.com" autocomplete="off">
            </div>
            <div id="vbr-dial-error" class="${VBR_CLS.modalError}"></div>
            <div class="${VBR_CLS.modalActions}">
              <button type="button" id="vbr-dial-cancel" class="${VBR_CLS.modalBtn}">Cancel</button>
              <button type="submit" class="${VBR_CLS.modalBtnPrimary}">Add</button>
            </div>
          </form>
        </div>
      `;

      const close = () => backdrop.remove();
      backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
      backdrop.querySelector('#vbr-dial-cancel')?.addEventListener('click', close);

      const form = backdrop.querySelector('#vbr-add-dial-form');
      const nameInput = backdrop.querySelector('#vbr-dial-name-input');
      const urlField = backdrop.querySelector('#vbr-dial-url-input');
      const errorEl = backdrop.querySelector('#vbr-dial-error');

      backdrop.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          close();
        }
      });

      form?.addEventListener('submit', (e) => {
        e.preventDefault();
        let rawUrl = (urlField?.value || '').trim();
        let rawName = (nameInput?.value || '').trim();
        if (!rawUrl) {
          if (errorEl) errorEl.textContent = 'Enter a website address.';
          urlField?.focus();
          return;
        }
        if (!rawUrl.startsWith('vault:') && !/^https?:\/\//i.test(rawUrl)) {
          rawUrl = 'https://' + rawUrl;
        }
        if (!rawUrl.startsWith('vault:') && !isHttpUrl(rawUrl)) {
          if (errorEl) errorEl.textContent = 'Enter a valid http:// or https:// URL.';
          urlField?.focus();
          return;
        }
        const finalName = (rawName || hostOf(rawUrl)).slice(0, 32);
        const nextItems = [
          ...state.speedDialItems,
          { id: `sd-${Date.now()}`, name: finalName, url: rawUrl }
        ];
        state.speedDialItems = nextItems;
        saveSpeedDial(nextItems, isIncognito);
        soundEngine.playClick();
        renderSpeedDial();
        close();
      });

      viewport.appendChild(backdrop);
      nameInput?.focus();
    };

    const renderSpeedDial = () => {
      if (!dialGridEl) return;
      if (dialResetBtn) {
        dialResetBtn.style.display = isSpeedDialCustom() ? '' : 'none';
      }

      const tilesHtml = state.speedDialItems.map((item, idx) => `
        <div class="${VBR_CLS.dialTile}" data-dial-idx="${idx}" data-url="${escapeHtml(item.url)}" role="button" tabindex="0" title="${escapeHtml(item.name)} — ${escapeHtml(item.url)}">
          <button type="button" class="${VBR_CLS.dialRemove}" data-remove-idx="${idx}" aria-label="Remove ${escapeHtml(item.name)}" title="Remove shortcut">×</button>
          <span class="${VBR_CLS.dialIcon}">${renderDialIcon(item)}</span>
          <span class="${VBR_CLS.dialName}">${escapeHtml(item.name)}</span>
        </div>
      `).join('');

      const addTileHtml = state.speedDialItems.length < 16 ? `
        <button type="button" class="${VBR_CLS.dialTile} vbr-dial-tile--add" id="vbr-dial-add-btn" title="Add shortcut">
          <span class="${VBR_CLS.dialIconAdd}">+</span>
          <span class="${VBR_CLS.dialName}">Add</span>
        </button>
      ` : '';

      dialGridEl.innerHTML = tilesHtml + addTileHtml;

      dialGridEl.querySelectorAll('.vbr-dial-tile[data-url]').forEach(tile => {
        tile.addEventListener('click', (e) => {
          if (e.target.closest('.vbr-dial-remove')) return;
          navigate(tile.dataset.url);
        });
        tile.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            navigate(tile.dataset.url);
          }
        });
      });

      dialGridEl.querySelectorAll('.vbr-dial-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = Number(btn.dataset.removeIdx);
          if (!Number.isNaN(idx)) {
            const next = state.speedDialItems.filter((_, i) => i !== idx);
            saveSpeedDial(next, isIncognito);
            soundEngine.playClick();
            renderSpeedDial();
          }
        });
      });

      dialGridEl.querySelector('#vbr-dial-add-btn')?.addEventListener('click', () => {
        soundEngine.playClick();
        openAddShortcutModal();
      });
    };

    dialResetBtn?.addEventListener('click', () => {
      try { localStorage.removeItem(SPEED_DIAL_STORAGE_KEY); } catch {}
      state.speedDialItems = DEFAULT_SPEED_DIAL.map(item => ({ ...item }));
      soundEngine.playClick();
      renderSpeedDial();
    });

    // ---- Recently Visited Sites ----------------------------------------------
    const renderRecentSites = () => {
      if (!recentSectionEl || !recentRowEl) return;
      if (!state.recentSites.length) {
        recentSectionEl.style.display = 'none';
        recentRowEl.innerHTML = '';
        return;
      }
      recentSectionEl.style.display = '';
      recentRowEl.innerHTML = state.recentSites.map((site) => {
        const domain = hostOf(site.url);
        const label = (site.title && site.title !== 'Home' ? site.title : domain).slice(0, 28);
        const badgeChar = (domain.charAt(0) || label.charAt(0) || 'W').toUpperCase();
        return `
          <button type="button" class="${VBR_CLS.recentItem}" data-recent-url="${escapeHtml(site.url)}" title="${escapeHtml(site.url)}">
            <span class="${VBR_CLS.recentBadge}">${escapeHtml(badgeChar)}</span>
            <span class="${VBR_CLS.recentLabel}">${escapeHtml(label)}</span>
          </button>
        `;
      }).join('');

      recentRowEl.querySelectorAll('.vbr-recent-item').forEach(btn => {
        btn.addEventListener('click', () => navigate(btn.dataset.recentUrl));
      });
    };

    const recordRecentSite = (url, title) => {
      if (isIncognito || !isHttpUrl(url)) return;
      const host = hostOf(url);
      if (!host) return;
      const cleanTitle = (title && title !== 'Home' && title !== 'New Tab') ? title.trim().slice(0, 60) : host;
      const filtered = state.recentSites.filter(item => hostOf(item.url).toLowerCase() !== host.toLowerCase());
      saveRecentSites([{ url, title: cleanTitle, visitedAt: Date.now() }, ...filtered], isIncognito);
      renderRecentSites();
    };

    recentClearBtn?.addEventListener('click', () => {
      saveRecentSites([], isIncognito);
      soundEngine.playClick();
      renderRecentSites();
    });

    renderSpeedDial();
    renderRecentSites();

    const refreshHomeQuip = () => {
      if (homeQuipEl) {
        currentNewTabQuip = getLoadingQuip(homeQuipDeck, currentNewTabQuip);
        homeQuipEl.textContent = currentNewTabQuip;
      }
    };

    const cleanupNewTab = () => {
      stopHomeClock();
      clearTimeout(quipFadeTimer);
    };

  return {
    updateHomeClock,
    onAuthProfileReady,
    unsubSettings,
    syncEngineUI,
    closeEngineMenu,
    renderSpeedDial,
    renderRecentSites,
    recordRecentSite,
    refreshHomeQuip,
    cleanupNewTab,
  };
}
