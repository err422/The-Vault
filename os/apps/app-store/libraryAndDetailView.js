import appRegistry from '../../core/AppRegistry.js';
import appPackageManager from '../../core/AppPackageManager.js';
import soundEngine from '../../core/SoundEngine.js';
import notificationManager from '../../core/NotificationManager.js';
import { getUiIconSvg, renderIconInto } from '../../ui/IconRegistry.js';
import { _renderStarsHtml, AS_CLS } from './constants.js';

export function createLibraryAndDetailViews(ctx) {
  const {
    state, getRunningAppIds, handleInstallClick, openDetail, openUninstallModal,
    renderSidebar, renderMain, createActionButton,
  } = ctx;
    const renderLibraryView = (wrap) => {
      const installedIds = appPackageManager.getAllInstalledIds();
      const runningIds = getRunningAppIds();
      const items = installedIds
        .map((id) => appPackageManager.getCatalogItem(id))
        .filter(Boolean);

      const head = document.createElement('div');
      head.className = AS_CLS.pageHead;
      head.innerHTML = `
        <div>
          <div class="${AS_CLS.pageKicker}">Installed Packages</div>
          <h1 class="${AS_CLS.pageTitle}">Library</h1>
          <p class="${AS_CLS.pageSub}" style="font-variant-numeric:tabular-nums;">${items.length} installed · ${runningIds.size} running · Only App Store and Settings are protected.</p>
        </div>
      `;
      wrap.appendChild(head);

      const filters = ['All', 'Running', 'Originals', 'Web Apps', 'Custom', 'Activity Hub', 'System'];
      const tabs = document.createElement('div');
      tabs.className = AS_CLS.tabs;
      for (const f of filters) {
        const t = document.createElement('button');
        t.type = 'button';
        t.className = AS_CLS.tab + (state.libraryFilter === f ? ' is-active' : '');
        t.textContent = f;
        t.addEventListener('click', () => {
          soundEngine.playClick();
          state.libraryFilter = f;
          renderMain();
        });
        tabs.appendChild(t);
      }
      wrap.appendChild(tabs);

      const filtered = items.filter((it) => {
        if (state.libraryFilter === 'All') return true;
        if (state.libraryFilter === 'Running') return runningIds.has(it.id);
        if (state.libraryFilter === 'Originals') return it.section === 'mini-app';
        if (state.libraryFilter === 'Web Apps') return it.section === 'web-app';
        if (state.libraryFilter === 'Custom') return it.section === 'custom-web';
        if (state.libraryFilter === 'Activity Hub') return it.section === 'game';
        if (state.libraryFilter === 'System') return it.section === 'builtin';
        return true;
      });

      if (!filtered.length) {
        const empty = document.createElement('div');
        empty.className = AS_CLS.emptyState;
        empty.textContent = 'No installed apps in this category yet.';
        wrap.appendChild(empty);
        return;
      }

      const list = document.createElement('div');
      list.className = AS_CLS.libList;

      for (const item of filtered) {
        const row = document.createElement('div');
        row.className = AS_CLS.libRow;

        const ico = document.createElement('div');
        ico.className = AS_CLS.libIcon;
        renderIconInto(ico, item.id, { size: 38 });
        ico.addEventListener('click', () => openDetail(item));

        const info = document.createElement('div');
        info.className = AS_CLS.libInfo;
        info.addEventListener('click', () => openDetail(item));
        const isRunning = runningIds.has(item.id);
        const typeLabel =
          item.section === 'mini-app' ? 'Vault Original' :
          item.section === 'web-app' ? 'Web App' :
          item.section === 'custom-web' ? 'Custom Web App' :
          item.section === 'game' ? 'Installed Game' : 'Built-In';
        info.innerHTML = `
          <div class="${AS_CLS.libName}">
            <span>${item.name}</span>
            ${isRunning ? `<span class="${AS_CLS.runningDot}" title="Currently running"></span>` : ''}
          </div>
          <div class="${AS_CLS.libMeta}">${typeLabel} · ${item.category} · ${item.size || '1.0 MB'}</div>
        `;

        const acts = document.createElement('div');
        acts.className = AS_CLS.libActions;

        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = `${AS_CLS.btn} vas-btn--open vas-btn--sm`;
        openBtn.textContent = isRunning ? 'Focus' : 'Open';
        openBtn.addEventListener('click', () => {
          soundEngine.playClick();
          appRegistry.launch(item.id);
        });

        const dockBtn = document.createElement('button');
        dockBtn.type = 'button';
        dockBtn.className = `${AS_CLS.btn} vas-btn--sm`;
        const pinned = appPackageManager.isPinnedToDock(item.id);
        dockBtn.textContent = pinned ? 'Pinned' : 'Pin Dock';
        dockBtn.addEventListener('click', () => {
          soundEngine.playClick();
          appPackageManager.togglePinToDock(item.id);
          renderMain();
        });

        const deskBtn = document.createElement('button');
        deskBtn.type = 'button';
        deskBtn.className = `${AS_CLS.btn} vas-btn--sm`;
        const onDesk = appPackageManager.isOnDesktop(item.id);
        deskBtn.textContent = onDesk ? 'On Desktop' : 'Add Desktop';
        deskBtn.addEventListener('click', () => {
          soundEngine.playClick();
          appPackageManager.toggleDesktopIcon(item.id);
          renderMain();
        });

        acts.append(openBtn, dockBtn, deskBtn);

        if (item.section === 'custom-web') {
          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = `${AS_CLS.btn} vas-btn--sm`;
          editBtn.textContent = 'Edit';
          editBtn.addEventListener('click', () => {
            const raw = appPackageManager.getCustomWebApps().find((c) => c.id === item.id);
            if (!raw) return;
            state.editingCustomId = raw.id;
            state.builderState = {
              name: raw.name,
              url: raw.url,
              category: raw.category || 'Web Apps',
              compatMode: raw.compatMode !== false,
              iconMode: raw.iconMode || 'favicon',
              glyph: raw.glyph || 'globe',
              accent: raw.accent || '#3b82f6',
              error: ''
            };
            state.activeNav = 'create';
            renderSidebar();
            renderMain();
          });
          acts.appendChild(editBtn);
        }

        if (appPackageManager.isProtected(item.id)) {
          const note = document.createElement('span');
          note.className = AS_CLS.protectedNote;
          note.textContent = 'System Essential';
          acts.appendChild(note);
        } else {
          const unBtn = document.createElement('button');
          unBtn.type = 'button';
          unBtn.className = `${AS_CLS.btn} vas-btn--danger vas-btn--sm`;
          unBtn.textContent = 'Uninstall';
          unBtn.addEventListener('click', () => openUninstallModal(item.id, item.name));
          acts.appendChild(unBtn);
        }

        row.append(ico, info, acts);
        list.appendChild(row);
      }

      wrap.appendChild(list);
    };

    // ── VIEW 6: LIVE SEARCH RESULTS ──────────────────────────────────────

    const renderDetailView = (wrap) => {
      const item = state.detailItem;
      const installed = appPackageManager.isInstalled(item.id);
      const protectedApp = appPackageManager.isProtected(item.id);
      const reviews = appPackageManager.getCombinedReviews(item.id);

      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = AS_CLS.detailBack;
      backBtn.innerHTML = `${getUiIconSvg('arrow-left', { size: 14 })}<span>Back</span>`;
      backBtn.addEventListener('click', () => {
        soundEngine.playClick();
        state.detailItem = null;
        state.activeNav = state.prevNav || 'today';
        renderSidebar();
        renderMain();
      });
      wrap.appendChild(backBtn);

      // Contiguous Detail Header
      const hero = document.createElement('section');
      hero.className = AS_CLS.detailHero;

      const iconWrap = document.createElement('div');
      iconWrap.className = AS_CLS.detailIcon;
      if (item.section === 'game' && item.iconUrl && !installed) {
        const img = document.createElement('img');
        img.src = item.iconUrl;
        img.alt = item.name;
        img.referrerPolicy = 'no-referrer';
        img.style.cssText = 'width:80px;height:80px;border-radius:18px;object-fit:cover;border:1px solid rgba(255,255,255,0.14);';
        img.addEventListener('error', () => renderIconInto(iconWrap, 'games', { size: 78 }));
        iconWrap.appendChild(img);
      } else {
        renderIconInto(iconWrap, item.id, { size: 78 });
      }

      const info = document.createElement('div');
      info.className = AS_CLS.detailHeadInfo;
      info.innerHTML = `
        <h1 class="${AS_CLS.detailName}">${item.name}</h1>
        <div class="${AS_CLS.detailDev}">${item.developer || 'VaultOS'}</div>
        <div class="${AS_CLS.detailMeta}">${item.category} · v${item.version || '1.0'} · ${item.size || '1.0 MB'} · ${Number(item.rating || 4.8).toFixed(1)} ★ (${(item.ratingCount || 120).toLocaleString()})</div>
      `;

      const actions = document.createElement('div');
      actions.className = AS_CLS.detailActions;
      actions.appendChild(createActionButton(item, { small: false }));

      if (installed) {
        const dockBtn = document.createElement('button');
        dockBtn.type = 'button';
        dockBtn.className = AS_CLS.btn;
        dockBtn.textContent = appPackageManager.isPinnedToDock(item.id) ? 'Pinned to Dock' : 'Pin to Dock';
        dockBtn.addEventListener('click', () => {
          soundEngine.playClick();
          appPackageManager.togglePinToDock(item.id);
          renderMain();
        });

        const deskBtn = document.createElement('button');
        deskBtn.type = 'button';
        deskBtn.className = AS_CLS.btn;
        deskBtn.textContent = appPackageManager.isOnDesktop(item.id) ? 'On Desktop' : 'Add to Desktop';
        deskBtn.addEventListener('click', () => {
          soundEngine.playClick();
          appPackageManager.toggleDesktopIcon(item.id);
          renderMain();
        });

        actions.append(dockBtn, deskBtn);

        if (protectedApp) {
          const prot = document.createElement('span');
          prot.className = AS_CLS.protectedNote;
          prot.textContent = 'System Essential';
          actions.appendChild(prot);
        } else {
          const unBtn = document.createElement('button');
          unBtn.type = 'button';
          unBtn.className = `${AS_CLS.btn} vas-btn--danger`;
          unBtn.textContent = 'Uninstall';
          unBtn.addEventListener('click', () => openUninstallModal(item.id, item.name));
          actions.appendChild(unBtn);
        }
      }

      info.appendChild(actions);
      hero.append(iconWrap, info);
      wrap.appendChild(hero);

      // Overview + Highlights Grid
      const detailGrid = document.createElement('div');
      detailGrid.className = AS_CLS.detailGrid;

      const overviewPanel = document.createElement('div');
      overviewPanel.className = AS_CLS.panel;
      overviewPanel.innerHTML = `
        <h2 class="${AS_CLS.panelTitle}">About ${item.name}</h2>
        <p class="${AS_CLS.detailDesc}">${item.description || item.tagline || ''}</p>
      `;

      const highlightsPanel = document.createElement('div');
      highlightsPanel.className = AS_CLS.panel;
      highlightsPanel.innerHTML = `<h2 class="${AS_CLS.panelTitle}">Highlights</h2>`;
      const ul = document.createElement('ul');
      ul.className = AS_CLS.highlights;
      const listPoints = Array.isArray(item.highlights) && item.highlights.length
        ? item.highlights
        : ['Runs cleanly inside a VaultOS desktop window', 'Instant launch from Desktop, Dock, and Launcher'];
      for (const pt of listPoints) {
        const li = document.createElement('li');
        li.innerHTML = `${getUiIconSvg('check', { size: 15 })}<span>${pt}</span>`;
        ul.appendChild(li);
      }
      highlightsPanel.appendChild(ul);
      detailGrid.append(overviewPanel, highlightsPanel);
      wrap.appendChild(detailGrid);

      // Ratings & Sarcastic VaultOS Community Reviews
      const revPanel = document.createElement('section');
      revPanel.className = AS_CLS.panel;

      const revSummary = document.createElement('div');
      revSummary.className = AS_CLS.ratingSummary;
      revSummary.innerHTML = `
        <div>
          <h2 class="${AS_CLS.panelTitle}" style="margin-bottom:6px;">Ratings &amp; Reviews</h2>
          <div class="${AS_CLS.ratingBig}">
            <span class="${AS_CLS.ratingNum}">${Number(item.rating || 4.8).toFixed(1)}</span>
            <div>
              ${_renderStarsHtml(item.rating || 4.8, 14)}
              <div class="${AS_CLS.ratingSub}">${(item.ratingCount || 120).toLocaleString()} VaultOS ratings</div>
            </div>
          </div>
        </div>
      `;

      const writeBtn = document.createElement('button');
      writeBtn.type = 'button';
      writeBtn.className = AS_CLS.btn;
      writeBtn.textContent = state.reviewFormOpen ? 'Cancel Review' : 'Write a Review';
      writeBtn.addEventListener('click', () => {
        soundEngine.playClick();
        state.reviewFormOpen = !state.reviewFormOpen;
        renderMain();
      });
      revSummary.appendChild(writeBtn);
      revPanel.appendChild(revSummary);

      if (state.reviewFormOpen) {
        const rForm = document.createElement('form');
        rForm.className = AS_CLS.reviewForm;

        const picker = document.createElement('div');
        picker.className = AS_CLS.starPicker;
        const renderPicker = () => {
          picker.innerHTML = '<span style="font-size:12px;color:#c4c4d4;margin-right:4px;">Your rating:</span>';
          for (let i = 1; i <= 5; i++) {
            const sb = document.createElement('button');
            sb.type = 'button';
            sb.className = AS_CLS.starBtn + (i <= state.draftRating ? ' is-lit' : '');
            sb.innerHTML = getUiIconSvg(i <= state.draftRating ? 'star-filled' : 'star', { size: 18 });
            sb.addEventListener('click', () => {
              state.draftRating = i;
              renderPicker();
            });
            picker.appendChild(sb);
          }
        };
        renderPicker();

        const rTitle = document.createElement('input');
        rTitle.type = 'text';
        rTitle.className = AS_CLS.input;
        rTitle.placeholder = 'Headline (e.g., Saved my GPA at 2 AM)';
        rTitle.maxLength = 72;
        rTitle.required = true;

        const rBody = document.createElement('textarea');
        rBody.className = AS_CLS.textarea;
        rBody.rows = 3;
        rBody.placeholder = 'Share your honest (or slightly unhinged) review...';
        rBody.maxLength = 320;
        rBody.required = true;

        const rSubmit = document.createElement('button');
        rSubmit.type = 'submit';
        rSubmit.className = `${AS_CLS.btn} vas-btn--primary`;
        rSubmit.style.alignSelf = 'flex-start';
        rSubmit.textContent = 'Post Review';

        rForm.addEventListener('submit', (e) => {
          e.preventDefault();
          soundEngine.playClick();
          if (appPackageManager.submitReview(item.id, { rating: state.draftRating, title: rTitle.value, body: rBody.value })) {
            state.reviewFormOpen = false;
            notificationManager.notify({
              title: 'Review Posted',
              message: `Your review for ${item.name} has been saved.`,
              type: 'success',
              duration: 2400
            });
            renderMain();
          }
        });

        rForm.append(picker, rTitle, rBody, rSubmit);
        revPanel.appendChild(rForm);
      }

      if (reviews.length) {
        const revGrid = document.createElement('div');
        revGrid.className = AS_CLS.reviewList;
        for (const rev of reviews) {
          const card = document.createElement('article');
          card.className = AS_CLS.reviewCard;
          card.innerHTML = `
            <div class="${AS_CLS.reviewHead}">
              ${_renderStarsHtml(rev.rating, 12)}
              <span>${rev.author} · ${rev.date}</span>
            </div>
            <div class="${AS_CLS.reviewTitle}"></div>
            <div class="${AS_CLS.reviewBody}"></div>
          `;
          card.querySelector('.vas-review-title').textContent = rev.title;
          card.querySelector('.vas-review-body').textContent = rev.body;
          revGrid.appendChild(card);
        }
        revPanel.appendChild(revGrid);
      } else {
        const noRev = document.createElement('div');
        noRev.style.cssText = 'font-size:12.5px;color:#7e7e94;';
        noRev.textContent = 'No reviews yet. Be the first to rate this app.';
        revPanel.appendChild(noRev);
      }

      wrap.appendChild(revPanel);
    };


  return {
    renderLibraryView,
    renderDetailView,
  };
}
