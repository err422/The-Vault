import appRegistry from '../../core/AppRegistry.js';
import appPackageManager from '../../core/AppPackageManager.js';
import soundEngine from '../../core/SoundEngine.js';
import notificationManager from '../../core/NotificationManager.js';
import { getUiIconSvg, renderIconInto } from '../../ui/IconRegistry.js';
import { NAV_ITEMS } from './constants.js';

export function createCardsAndModal(ctx) {
  const {
    state, mainEl, modalHost, navEl, footerEl, searchInput, storeQuip,
    ensureGamesLoaded, handleInstallClick, openDetail, renderMain,
  } = ctx;
    const renderModal = () => {
      modalHost.innerHTML = '';
      if (!state.uninstallModalTarget) return;

      const backdrop = document.createElement('div');
      backdrop.className = 'vas-modal-backdrop';
      backdrop.addEventListener('pointerdown', (e) => {
        if (e.target === backdrop) {
          state.uninstallModalTarget = null;
          renderModal();
        }
      });

      const modal = document.createElement('div');
      modal.className = 'vas-modal';

      const title = document.createElement('h3');
      title.className = 'vas-modal-title';
      title.textContent = `Uninstall ${state.uninstallModalTarget.name}?`;

      const desc = document.createElement('p');
      desc.className = 'vas-modal-desc';
      desc.textContent = 'This will close any open windows and remove the app from your Desktop, Dock, and Launcher. You can reinstall it anytime from the Vault App Store.';

      const actions = document.createElement('div');
      actions.className = 'vas-modal-actions';

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'vas-btn';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.addEventListener('click', () => {
        state.uninstallModalTarget = null;
        renderModal();
      });

      const confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.className = 'vas-btn vas-btn--danger';
      confirmBtn.textContent = 'Uninstall';
      confirmBtn.addEventListener('click', () => {
        const target = state.uninstallModalTarget;
        state.uninstallModalTarget = null;
        renderModal();
        if (appPackageManager.uninstallApp(target.id)) {
          notificationManager.notify({
            title: `${target.name} Uninstalled`,
            message: 'Removed from Desktop, Dock, and Launcher.',
            type: 'info',
            duration: 2600
          });
          if (state.detailItem && state.detailItem.id === target.id && state.detailItem.section === 'custom-web') {
            state.detailItem = null;
          }
          renderSidebar();
          renderMain();
        }
      });

      actions.append(cancelBtn, confirmBtn);
      modal.append(title, desc, actions);
      backdrop.appendChild(modal);
      modalHost.appendChild(backdrop);
    };

    const renderSidebar = () => {
      navEl.innerHTML = '';
      const installedCount = appPackageManager.getAllInstalledIds().length;

      for (const nav of NAV_ITEMS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'vas-nav-btn' + (!state.searchQuery && !state.detailItem && state.activeNav === nav.id ? ' is-active' : '');
        btn.innerHTML = `${getUiIconSvg(nav.icon, { size: 15 })}<span>${nav.label}</span>${nav.id === 'library' ? `<span class="vas-nav-count">${installedCount}</span>` : ''}`;
        btn.addEventListener('click', () => {
          soundEngine.playClick();
          state.activeNav = nav.id;
          state.detailItem = null;
          state.searchQuery = '';
          searchInput.value = '';
          if (nav.id !== 'create') state.editingCustomId = null;
          if (nav.id === 'games') ensureGamesLoaded();
          mainEl.scrollTop = 0;
          renderSidebar();
          renderMain();
        });
        navEl.appendChild(btn);
      }

      const signedIn = Boolean(window.AuthCore?.currentUser);
      footerEl.innerHTML = `
        <a class="vas-discord-card" href="https://discord.gg/Gd3UAGHhn" target="_blank" rel="noopener noreferrer">
          <span class="vas-discord-card-ico">${getUiIconSvg('discord', { size: 15 })}</span>
          <span class="vas-discord-card-text">
            <span class="vas-discord-card-title">Join our Discord</span>
            <span class="vas-discord-card-sub">Request apps &amp; updates</span>
          </span>
        </a>
        <div class="vas-sync-note">
          <span class="vas-sync-dot ${signedIn ? '' : 'vas-sync-dot--local'}"></span>
          <span>${signedIn ? 'Cloud sync active' : 'Saved locally'}</span>
        </div>
        <div class="vas-quip">${storeQuip}</div>
      `;
    };

    const createActionButton = (item, { small = true } = {}) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const installed = appPackageManager.isInstalled(item.id);
      const installing = state.installingIds.has(item.id);

      if (installing) {
        btn.className = `vas-btn vas-btn--primary ${small ? 'vas-btn--sm' : ''}`;
        btn.innerHTML = `<span class="vas-spin"></span>`;
      } else if (installed) {
        btn.className = `vas-btn vas-btn--open ${small ? 'vas-btn--sm' : ''}`;
        btn.textContent = 'Open';
      } else {
        btn.className = `vas-btn vas-btn--primary ${small ? 'vas-btn--sm' : ''}`;
        btn.textContent = 'Get';
      }

      btn.addEventListener('click', (e) => handleInstallClick(item, e));
      return btn;
    };

    const createAppCard = (item) => {
      const card = document.createElement('article');
      card.className = 'vas-app-card';
      card.addEventListener('click', () => openDetail(item));

      const iconWrap = document.createElement('div');
      iconWrap.className = 'vas-app-card-icon';
      renderIconInto(iconWrap, item.id, { size: 50 });

      const info = document.createElement('div');
      info.className = 'vas-app-card-info';

      const name = document.createElement('div');
      name.className = 'vas-app-card-name';
      name.textContent = item.name;

      const tagline = document.createElement('div');
      tagline.className = 'vas-app-card-tagline';
      tagline.textContent = item.tagline || item.description || '';

      const meta = document.createElement('div');
      meta.className = 'vas-app-card-meta';
      meta.textContent = `${item.category} · ${Number(item.rating || 4.8).toFixed(1)} ★`;

      info.append(name, tagline, meta);
      card.append(iconWrap, info, createActionButton(item, { small: true }));
      return card;
    };

    const createGameCard = (rawGame) => {
      const item = {
        ...appPackageManager._gameToCatalogItem(rawGame),
        _rawGame: rawGame
      };

      const card = document.createElement('article');
      card.className = 'vas-game-card';

      const art = document.createElement('div');
      art.className = 'vas-game-art';
      art.style.cursor = 'pointer';
      art.addEventListener('click', () => openDetail(item));

      if (rawGame.icon) {
        const img = document.createElement('img');
        img.src = rawGame.icon;
        img.alt = rawGame.title;
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        img.addEventListener('error', () => {
          art.innerHTML = getUiIconSvg('gamepad', { size: 36, color: '#64748b' });
        });
        art.appendChild(img);
      } else {
        art.innerHTML = getUiIconSvg('gamepad', { size: 36, color: '#64748b' });
      }

      const body = document.createElement('div');
      body.className = 'vas-game-body';

      const top = document.createElement('div');
      top.className = 'vas-game-top';
      top.style.cursor = 'pointer';
      top.addEventListener('click', () => openDetail(item));

      const title = document.createElement('div');
      title.className = 'vas-game-title';
      title.textContent = rawGame.title;
      top.appendChild(title);

      const desc = document.createElement('div');
      desc.className = 'vas-game-desc';
      desc.textContent = rawGame.description || 'Interactive web app from Activity Hub.';

      const foot = document.createElement('div');
      foot.className = 'vas-game-foot';

      const meta = document.createElement('span');
      meta.className = 'vas-game-meta';
      meta.textContent = `${rawGame.category} · ${Number(rawGame.rating || 4.6).toFixed(1)} ★`;

      foot.append(meta, createActionButton(item, { small: true }));
      body.append(top, desc, foot);
      card.append(art, body);
      return card;
    };

    // ── VIEW 1: TODAY ────────────────────────────────────────────────────

  return {
    renderModal,
    renderSidebar,
    createActionButton,
    createAppCard,
    createGameCard,
  };
}
