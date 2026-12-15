/**
 * profile/index.js - Profile, Friends, Weekly Leaderboard, and Cosmetics Customizer.
 * Uses a dirty-draft guard so switching tabs doesn't quietly nuke your unsaved bio or tags.
 * All Firebase reads/writes go through SocialService so we don't duplicate listeners.
 */
import store from '../../core/Store.js';
import notificationManager from '../../core/NotificationManager.js';
import socialService, {
  DEFAULT_PRIVACY,
  normalizeBannerValue,
  applyBannerToElement,
  isSafeHttpUrl,
  resolveNameStyleClass,
  resolveCardEffectClass,
  resolveTitleLabel,
} from '../../services/SocialService.js';
import activityTracker from '../../services/ActivityTracker.js';
import {
  createAvatarEl,
  createCrownEl,
  createUiIconEl,
  normalizeAvatarId,
  normalizeAvatarFrame,
} from '../../ui/IconRegistry.js';
import { clickSfx, el, createVaultPlusCrown, isDraftDirty } from './helpers.js';
import { renderProfileView } from './profileView.js';
import { renderFriendsView } from './friendsView.js';
import { renderLeaderboardView } from './leaderboardView.js';
import { renderCustomizeView } from './customizeView.js';

const mountedCleanups = new WeakMap();

export { isDraftDirty };

export const AppManifest = {
  id: 'profile',
  name: 'Profile & Friends',
  icon: 'profile',
  category: 'Social',
  version: '2.0.0',
  singleton: true,
  defaultSize: { width: 980, height: 680 },
  minSize: { width: 760, height: 520 },

  mount(containerEl, context) {
    mountedCleanups.get(containerEl)?.();
    containerEl.replaceChildren();

    const state = {
      activeTab: context?.launchOptions?.tab || 'profile',
      customizeSubTab: 'identity',
      friendsFilter: 'all',
      badgesFilter: 'all',
      inspectedData: null,
      lookupError: '',
      lookupLoading: false,
      friendFormMsg: { type: '', text: '' },
      customizeDraft: null,
      customizeMsg: { type: '', text: '' },
      bannerUrlMsg: { type: '', text: '' },
      failedBannerUrl: '',
      usernameMsg: { type: '', text: '' },
      confirmRemoveUid: null,
      confirmResetStats: false,
      isSavingProfile: false,
      catalogGames: [],
      previewRefs: null,
      socialSnap: socialService.getSnapshot(),
      activitySnap: activityTracker.getStatusSnapshot(),
    };

    fetch('Data/games.json')
      .then(r => (r.ok ? r.json() : []))
      .then(list => {
        if (Array.isArray(list)) {
          state.catalogGames = list
            .filter(g => g && g.title && isSafeHttpUrl(g.url))
            .slice(0, 30)
            .map(g => ({
              key: g.title.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
              title: g.title,
              url: g.url,
              type: 'game'
            }));
        }
      })
      .catch(() => {});

    // Root DOM Skeleton
    const root = el('div', 'vp-root');
    const sidebar = el('aside', 'vp-sidebar');
    const main = el('div', 'vp-main');

    const header = el('header', 'vp-header');
    const headerLeft = el('div', 'vp-header-left');
    const lookupWrap = document.createElement('div');
    lookupWrap.className = 'vp-lookup-wrap relative max-w-[320px] w-full';
    const lookupForm = el('form', 'vp-lookup-form');
    const lookupInput = el('input', 'vp-input');
    lookupInput.type = 'text';
    lookupInput.placeholder = 'Search players @username...';
    lookupInput.setAttribute('aria-label', 'Search players by username');
    lookupInput.autocomplete = 'off';
    const lookupBtn = el('button', 'vp-btn', 'Search');
    lookupBtn.type = 'submit';
    lookupForm.append(lookupInput, lookupBtn);

    const searchDropdown = document.createElement('div');
    searchDropdown.className = 'hidden absolute left-0 right-0 top-[38px] z-[60] max-h-[260px] overflow-y-auto rounded-[10px] border border-solid border-[var(--vault-border-strong,rgba(255,255,255,0.16))] bg-[var(--vault-surface-elevated,rgba(18,19,30,0.98))] shadow-[0_18px_40px_rgba(0,0,0,0.5)] py-1';
    lookupWrap.append(lookupForm, searchDropdown);
    header.append(headerLeft, lookupWrap);

    let searchTimer = 0;
    let searchSeq = 0;
    const hideSearchDropdown = () => {
      searchDropdown.classList.add('hidden');
      searchDropdown.replaceChildren();
    };
    lookupInput.addEventListener('input', () => {
      window.clearTimeout(searchTimer);
      const q = lookupInput.value.trim();
      if (!q) {
        hideSearchDropdown();
        return;
      }
      const seq = ++searchSeq;
      searchTimer = window.setTimeout(async () => {
        const matches = await socialService.searchUsersByPrefix(q);
        if (seq !== searchSeq) return;
        searchDropdown.replaceChildren();
        if (!matches.length) {
          const emptyRow = document.createElement('div');
          emptyRow.className = 'px-3 py-2.5 text-[11.5px] text-[var(--vault-text-muted,#9696ac)]';
          emptyRow.textContent = `No players matching "${q}". Press Enter for exact lookup.`;
          searchDropdown.appendChild(emptyRow);
        } else {
          for (const m of matches) {
            const item = document.createElement('button');
            item.type = 'button';
            item.className = 'w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 text-left bg-transparent border-0 text-[var(--vault-text-primary,#f4f4f7)] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.08))] active:bg-[var(--vault-surface-hover,rgba(255,255,255,0.14))] cursor-pointer transition';
            item.appendChild(createAvatarEl(m.avatar || 'av_cipher', { size: 28 }));
            const meta = document.createElement('div');
            meta.className = 'min-w-0 flex-1';
            const n = document.createElement('div');
            n.className = `text-[12.5px] font-semibold truncate ${resolveNameStyleClass(m.nameColor)}`;
            n.textContent = m.displayName || m.username;
            const u = document.createElement('div');
            u.className = 'text-[10.5px] text-[var(--vault-text-muted,#9696ac)] truncate';
            u.textContent = `@${m.username}${m.isFriend ? ' · Friend' : ''}`;
            meta.append(n, u);
            item.appendChild(meta);
            const pickMatch = (ev) => {
              ev.preventDefault();
              clickSfx();
              hideSearchDropdown();
              lookupInput.value = '';
              lookupInput.blur();
              inspectUserByUid(m.uid, m.username);
            };
            item.addEventListener('pointerdown', pickMatch);
            searchDropdown.appendChild(item);
          }
        }
        searchDropdown.classList.remove('hidden');
      }, 150);
    });
    lookupInput.addEventListener('blur', () => window.setTimeout(hideSearchDropdown, 220));
    lookupInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') hideSearchDropdown();
    });

    const body = el('div', 'vp-body');
    const stack = el('div', 'vp-stack');
    body.appendChild(stack);

    // Sticky Unsaved-Changes Save Bar
    const saveBar = el('div', 'vp-save-bar');
    const saveBarLeft = el('div', 'vp-save-bar-left');
    const saveBarDot = el('span', 'vp-dot idle');
    const saveBarText = el('span', '', 'You have unsaved profile changes');
    saveBarLeft.append(saveBarDot, saveBarText);

    const saveBarActions = el('div', 'vp-save-bar-actions');
    const discardBtn = el('button', 'vp-btn ghost', 'Discard');
    discardBtn.type = 'button';
    const saveChangesBtn = el('button', 'vp-btn primary', 'Save Changes');
    saveChangesBtn.type = 'button';
    saveBarActions.append(discardBtn, saveChangesBtn);
    saveBar.append(saveBarLeft, saveBarActions);

    main.append(header, body, saveBar);
    root.append(sidebar, main);
    containerEl.appendChild(root);



    const syncDraftFromProfile = (force = false) => {
      const p = state.socialSnap.myProfile;
      if (!p) {
        state.customizeDraft = null;
        return;
      }
      if (!state.customizeDraft || force) {
        state.customizeDraft = {
          displayName: p.displayName || p.username || '',
          avatar: normalizeAvatarId(p.avatar),
          avatarFrame: normalizeAvatarFrame(p.avatarFrame),
          banner: normalizeBannerValue(p.banner),
          accentColor: p.accentColor || '#8b5cf6',
          nameColor: p.nameColor || 'default',
          title: p.title || 'none',
          tags: Array.isArray(p.tags) ? [...p.tags] : [],
          crewTag: p.crewTag || '',
          cardEffect: p.cardEffect || 'none',
          bio: p.bio || '',
          customStatus: p.customStatus || '',
          pinnedItems: (p.pinnedItems || []).map(item => ({ ...item })),
          privacy: { ...DEFAULT_PRIVACY, ...(p.privacy || {}) }
        };
      }
    };

    const updateSaveBar = () => {
      const dirty = state.activeTab === 'customize' && state.socialSnap.isLoggedIn && isDraftDirty(state.customizeDraft, state.socialSnap.myProfile);
      saveBar.classList.toggle('visible', dirty);
      saveChangesBtn.disabled = state.isSavingProfile;
      discardBtn.disabled = state.isSavingProfile;
      saveChangesBtn.textContent = state.isSavingProfile ? 'Saving...' : 'Save Changes';
    };

    const saveProfileDraft = async () => {
      if (!state.customizeDraft || state.isSavingProfile) return;
      state.isSavingProfile = true;
      state.customizeMsg = { type: '', text: '' };
      updateSaveBar();
      try {
        await socialService.updateMyProfile(state.customizeDraft);
        syncDraftFromProfile(true);
        state.customizeMsg = { type: 'success', text: 'Profile and privacy settings saved.' };
        notificationManager.notify({
          title: 'Profile Updated',
          message: 'Your profile changes are live across VaultOS.',
          type: 'success'
        });
      } catch (err) {
        state.customizeMsg = { type: 'error', text: err?.message || 'Could not save changes.' };
        notificationManager.notify({
          title: 'Save Failed',
          message: state.customizeMsg.text,
          type: 'error'
        });
      } finally {
        state.isSavingProfile = false;
        render();
      }
    };

    discardBtn.addEventListener('click', () => {
      clickSfx();
      syncDraftFromProfile(true);
      state.customizeMsg = { type: '', text: '' };
      state.bannerUrlMsg = { type: '', text: '' };
      render();
    });

    saveChangesBtn.addEventListener('click', () => {
      clickSfx();
      saveProfileDraft();
    });

    const inspectUserByUid = async (uid, fallbackUsername = '') => {
      if (!uid) return;
      if (uid === state.socialSnap.uid) {
        state.inspectedData = null;
        state.activeTab = 'profile';
        render();
        return;
      }
      state.lookupLoading = true;
      state.lookupError = '';
      state.activeTab = 'profile';
      render();
      try {
        state.inspectedData = await socialService.fetchUserProfile(uid, fallbackUsername);
      } catch (err) {
        state.lookupError = err?.message || 'Could not load that profile.';
        state.inspectedData = null;
      } finally {
        state.lookupLoading = false;
        render();
      }
    };

    lookupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const raw = lookupInput.value.trim();
      if (!raw) return;
      clickSfx();
      state.lookupLoading = true;
      state.lookupError = '';
      state.activeTab = 'profile';
      render();
      try {
        const res = await socialService.lookupUserByUsername(raw);
        state.inspectedData = res.isSelf ? null : res;
        lookupInput.value = '';
      } catch (err) {
        state.lookupError = err?.message || 'User not found.';
      } finally {
        state.lookupLoading = false;
        render();
      }
    });

    if (context?.launchOptions?.inspectUid) {
      inspectUserByUid(context.launchOptions.inspectUid);
    }

    const openSignIn = () => {
      clickSfx();
      if (window.authSystem?.showModal) {
        window.authSystem.showModal();
      } else {
        notificationManager.notify({
          title: 'Sign In',
          message: 'Click your profile badge in the top-right menu bar to sign in.',
          type: 'info'
        });
      }
    };

    const goCustomize = (subTab = 'identity') => {
      clickSfx();
      state.activeTab = 'customize';
      state.customizeSubTab = subTab;
      syncDraftFromProfile(false);
      state.customizeMsg = { type: '', text: '' };
      render();
    };

    // ── Sidebar Renderer ───────────────────────────────────────────
    const renderSidebar = () => {
      sidebar.replaceChildren();
      const me = state.socialSnap.myProfile;
      const accent = (state.activeTab === 'customize' && state.customizeDraft?.accentColor) || me?.accentColor || '';
      if (accent) root.style.setProperty('--vp-accent', accent);
      else root.style.removeProperty('--vp-accent');

      const tile = el('button', 'vp-me-tile');
      tile.type = 'button';
      tile.title = 'View My Profile';
      tile.addEventListener('click', () => {
        clickSfx();
        state.activeTab = 'profile';
        state.inspectedData = null;
        state.lookupError = '';
        render();
      });

      const meAv = el('div', 'vp-me-avatar');
      const myLiveStatus = !state.socialSnap.isLoggedIn
        ? null
        : (me?.privacy?.showNowPlaying === 'hidden'
          ? 'offline'
          : (state.activitySnap.activeActivity ? 'playing' : 'online'));
      meAv.appendChild(createAvatarEl(me?.avatar || 'av_cipher', {
        size: 36,
        frame: me?.avatarFrame || 'none',
        status: myLiveStatus
      }));
      tile.appendChild(meAv);

      const meta = el('div', 'vp-me-meta');
      const handleRow = el('div', 'vp-me-handle');
      handleRow.appendChild(el('span', '', state.socialSnap.isLoggedIn ? `@${me?.username || 'user'}` : 'Guest Mode'));
      if (state.socialSnap.myVaultPlus) {
        const crownMark = createCrownEl({ size: 12 });
        crownMark.title = 'Verified Vault+ Member';
        handleRow.appendChild(crownMark);
      }
      const subText = !state.socialSnap.isLoggedIn
        ? 'Local session'
        : (me?.privacy?.showNowPlaying === 'hidden'
          ? 'Appearing Offline'
          : (state.activitySnap.activeActivity ? state.activitySnap.activeActivity.title : 'Online'));
      meta.append(handleRow, el('div', 'vp-me-sub', subText));
      tile.appendChild(meta);
      sidebar.appendChild(tile);

      const nav = el('nav', 'vp-nav');
      const pendingAlert = state.socialSnap.unreadCount > 0;
      const navItems = [
        { id: 'profile', icon: 'user', label: 'My Profile', count: '' },
        {
          id: 'friends',
          icon: 'users',
          label: 'Friends',
          count: pendingAlert
            ? String(state.socialSnap.unreadCount)
            : (state.socialSnap.onlineFriendsCount > 0 ? `${state.socialSnap.onlineFriendsCount} on` : ''),
          alert: pendingAlert
        },
        { id: 'leaderboard', icon: 'trophy', label: 'Leaderboard', count: '' },
        { id: 'customize', icon: 'palette', label: 'Customize', count: '' }
      ];

      for (const item of navItems) {
        const btn = el('button', `vp-nav-btn${state.activeTab === item.id ? ' active' : ''}`);
        btn.type = 'button';
        const left = el('span', 'vp-nav-left');
        left.append(createUiIconEl(item.icon, { size: 15 }), el('span', '', item.label));
        btn.appendChild(left);
        if (item.count) {
          btn.appendChild(el('span', `vp-nav-count vp-num${item.alert ? ' alert' : ''}`, item.count));
        }
        btn.addEventListener('click', () => {
          clickSfx();
          state.activeTab = item.id;
          if (item.id === 'profile') {
            state.inspectedData = null;
            state.lookupError = '';
          }
          if (item.id === 'customize') {
            syncDraftFromProfile(false);
            state.customizeMsg = { type: '', text: '' };
          }
          render();
        });
        nav.appendChild(btn);
      }
      sidebar.appendChild(nav);

      const tracker = el('div', 'vp-tracker-box');
      const act = state.activitySnap.activeActivity;
      const lbl = el('div', 'vp-tracker-label');
      const dotClass = state.activitySnap.isCounting ? 'online' : (act ? 'idle' : 'offline');
      lbl.append(
        el('span', `vp-dot ${dotClass}`),
        el('span', '', state.activitySnap.isCounting ? 'Tracking Active' : (act ? 'Tracking Paused' : 'Tracker Ready'))
      );
      tracker.appendChild(lbl);
      tracker.appendChild(el('div', '', act
        ? `${act.type === 'game' ? 'Using' : 'Browsing'} ${act.title}`
        : 'Open an app or browse a site to log active time.'));
      sidebar.appendChild(tracker);
    };

    // ── Header Renderer ────────────────────────────────────────────
    const renderHeader = () => {
      headerLeft.replaceChildren();
      if (state.activeTab === 'profile' && state.inspectedData) {
        const backBtn = el('button', 'vp-btn sm', '← My Profile');
        backBtn.type = 'button';
        backBtn.addEventListener('click', () => {
          clickSfx();
          state.inspectedData = null;
          state.lookupError = '';
          render();
        });
        headerLeft.append(backBtn, el('span', 'vp-header-title', `@${state.inspectedData.username}`));
      } else {
        const titles = {
          profile: 'My Profile',
          friends: 'Friends & Live Activity',
          leaderboard: 'Weekly Leaderboard',
          customize: 'Customize & Privacy'
        };
        headerLeft.appendChild(el('span', 'vp-header-title', titles[state.activeTab] || 'Profile & Friends'));
      }
    };


    const refreshCustomizePreview = () => {
      if (!state.previewRefs || !state.customizeDraft) return;
      const me = state.socialSnap.myProfile;
      root.style.setProperty('--vp-accent', state.customizeDraft.accentColor || '#8b5cf6');
      applyBannerToElement(state.previewRefs.banner, state.customizeDraft.banner);
      state.previewRefs.avatarAnchor.replaceChildren(createAvatarEl(state.customizeDraft.avatar, {
        size: 64,
        frame: state.customizeDraft.avatarFrame || 'none',
        status: 'online'
      }));
      state.previewRefs.displayName.textContent = state.customizeDraft.displayName.trim() || me?.username || 'User';
      if (state.previewRefs.nameBaseClass) {
        const nCls = resolveNameStyleClass(state.customizeDraft.nameColor, me?.rewards);
        state.previewRefs.displayName.className = nCls ? `${state.previewRefs.nameBaseClass} ${nCls}` : state.previewRefs.nameBaseClass;
      }
      if (state.previewRefs.hero && state.previewRefs.heroBaseClass) {
        const fxCls = resolveCardEffectClass(state.customizeDraft.cardEffect, me?.rewards);
        state.previewRefs.hero.className = fxCls ? `${state.previewRefs.heroBaseClass} ${fxCls}` : state.previewRefs.heroBaseClass;
      }
      if (state.previewRefs.titleEl) {
        const tLbl = resolveTitleLabel(state.customizeDraft.title);
        state.previewRefs.titleEl.textContent = tLbl;
        state.previewRefs.titleEl.style.display = tLbl ? '' : 'none';
      }
      state.previewRefs.statusText.textContent = state.customizeDraft.customStatus.trim()
        ? `Online · "${state.customizeDraft.customStatus.trim()}"`
        : 'Online';
      const cleanBio = state.customizeDraft.bio.trim();
      state.previewRefs.bio.textContent = cleanBio;
      state.previewRefs.bio.style.display = cleanBio ? '' : 'none';
      updateSaveBar();
    };


    const ctx = {
      state,
      stack,
      syncDraftFromProfile,
      refreshCustomizePreview,
      updateSaveBar,
      openSignIn,
      goCustomize,
      inspectUserByUid,
      render: () => render(),
    };

    const render = () => {
      renderSidebar();
      renderHeader();
      stack.replaceChildren();
      if (state.activeTab === 'profile') renderProfileView(ctx);
      else if (state.activeTab === 'friends') renderFriendsView(ctx);
      else if (state.activeTab === 'leaderboard') renderLeaderboardView(ctx);
      else if (state.activeTab === 'customize') renderCustomizeView(ctx);
      updateSaveBar();
    };

    const unsubSocial = socialService.subscribe((snap) => {
      state.socialSnap = snap;
      if (state.activeTab !== 'customize') {
        render();
      } else {
        renderSidebar();
        updateSaveBar();
      }
    });

    const unsubActivity = activityTracker.subscribe((snap) => {
      state.activitySnap = snap;
      if (state.activeTab !== 'customize') {
        renderSidebar();
      }
    });

    const unsubRelaunch = store.on('app:relaunch', (payload) => {
      if (payload?.appId !== 'profile') return;
      const opts = payload.options || {};
      if (opts.inspectUid) {
        inspectUserByUid(opts.inspectUid);
      } else if (opts.tab) {
        state.activeTab = opts.tab;
        if (opts.subTab) state.customizeSubTab = opts.subTab;
        if (opts.tab === 'profile') state.inspectedData = null;
        if (opts.tab === 'customize') syncDraftFromProfile(false);
        render();
      }
    });

    render();

    mountedCleanups.set(containerEl, () => {
      unsubSocial();
      unsubActivity();
      if (typeof unsubRelaunch === 'function') unsubRelaunch();
      containerEl.replaceChildren();
    });
  },

  unmount(containerEl) {
    mountedCleanups.get(containerEl)?.();
    mountedCleanups.delete(containerEl);
  }
};

export default AppManifest;

