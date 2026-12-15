import socialService, {
  applyBannerToElement,
  isSafeHttpUrl,
  resolveNameStyleClass,
  resolveCardEffectClass,
  resolveTitleLabel,
} from '../../services/SocialService.js';
import {
  createAvatarEl,
  createUiIconEl,
  normalizeAvatarId,
  normalizeAvatarFrame,
} from '../../ui/IconRegistry.js';
import { mountAvatarStudio } from '../../ui/avatar-studio/index.js';
import { clickSfx, el, createVaultPlusCrown, createTagPillsEl } from './helpers.js';
import { renderBannerAndPrivacySubTabs } from './customizeSubTabs.js';

export function renderCustomizeView(ctx) {
  const { state, stack, syncDraftFromProfile, refreshCustomizePreview, updateSaveBar, openSignIn, render } = ctx;
      state.previewRefs = null;
      if (!state.socialSnap.isLoggedIn) {
        const sec = el('section', 'vp-section');
        const empty = el('div', 'vp-empty-center');
        empty.appendChild(el('div', 'vp-section-title', 'Sign in to customize your profile'));
        empty.appendChild(el('p', '', 'Design a custom emblem or avatar, pick a gradient, pattern, or image banner, pin favorite apps, and configure privacy rules.'));
        const btn = el('button', 'vp-btn primary', 'Sign In');
        btn.type = 'button';
        btn.addEventListener('click', openSignIn);
        empty.appendChild(btn);
        sec.appendChild(empty);
        stack.appendChild(sec);
        return;
      }

      syncDraftFromProfile(false);
      if (!state.customizeDraft) return;
      const me = state.socialSnap.myProfile;

      if (state.customizeMsg.text) {
        stack.appendChild(el('div', `vp-inline-msg ${state.customizeMsg.type}`, state.customizeMsg.text));
      }

      // Compact Live Profile Preview Card
      const previewHero = el('section', 'vp-hero');
      const heroBaseClass = previewHero.className;
      const previewFxCls = resolveCardEffectClass(state.customizeDraft.cardEffect, me.rewards);
      if (previewFxCls) previewHero.classList.add(previewFxCls);
      const pBanner = el('div', 'vp-hero-banner compact');
      const isFailedBanner = state.failedBannerUrl && state.customizeDraft.banner === state.failedBannerUrl;
      applyBannerToElement(pBanner, isFailedBanner ? 'slate' : state.customizeDraft.banner, {
        onImageError: () => {
          if (state.failedBannerUrl !== state.customizeDraft.banner) {
            state.failedBannerUrl = state.customizeDraft.banner;
            state.bannerUrlMsg = { type: 'error', text: 'Image could not be loaded from that URL. Showing obsidian fallback.' };
            render();
          }
        }
      });
      pBanner.appendChild(el('div', 'vp-hero-scrim'));
      previewHero.appendChild(pBanner);

      const pLower = el('div', 'vp-hero-lower compact');
      const pTopRow = el('div', 'vp-hero-top-row');
      const pAvAnchor = el('div', 'vp-hero-avatar-anchor compact');
      pAvAnchor.appendChild(createAvatarEl(state.customizeDraft.avatar, {
        size: 64,
        frame: state.customizeDraft.avatarFrame || 'none',
        status: 'online'
      }));
      const pLabel = el('span', 'vp-section-sub', 'Live Profile Preview');
      pLabel.style.paddingTop = '10px';
      pTopRow.append(pAvAnchor, pLabel);
      pLower.appendChild(pTopRow);

      const pIdent = el('div', 'vp-hero-identity');
      const pNameRow = el('div', 'vp-name-row');
      const pDisplayName = el('span', 'vp-display-name compact', state.customizeDraft.displayName || me.username);
      const nameBaseClass = pDisplayName.className;
      const previewNameCls = resolveNameStyleClass(state.customizeDraft.nameColor, me.rewards);
      if (previewNameCls) pDisplayName.classList.add(previewNameCls);
      pNameRow.append(pDisplayName, el('span', 'vp-handle-text', `@${me.username}`));
      if (state.socialSnap.myVaultPlus) pNameRow.appendChild(createVaultPlusCrown());
      pIdent.appendChild(pNameRow);

      const pFlairRow = document.createElement('div');
      pFlairRow.className = 'flex items-center gap-2 flex-wrap';
      const pTitleEl = document.createElement('span');
      pTitleEl.className = 'text-[11px] font-semibold text-[var(--vp-accent,#a78bfa)]';
      const tLbl = resolveTitleLabel(state.customizeDraft.title);
      pTitleEl.textContent = tLbl;
      if (!tLbl) pTitleEl.style.display = 'none';
      pFlairRow.appendChild(pTitleEl);
      const pTagPills = createTagPillsEl(state.customizeDraft.tags, state.customizeDraft.crewTag);
      if (pTagPills.childNodes.length) pFlairRow.appendChild(pTagPills);
      pIdent.appendChild(pFlairRow);

      const pStatusLine = el('div', 'vp-status-line');
      pStatusLine.appendChild(el('span', 'vp-dot online'));
      const pStatusText = el('span', '', state.customizeDraft.customStatus ? `Online · "${state.customizeDraft.customStatus}"` : 'Online');
      pStatusLine.appendChild(pStatusText);
      pIdent.appendChild(pStatusLine);

      const pBio = el('div', 'vp-bio-line', state.customizeDraft.bio || '');
      if (!state.customizeDraft.bio) pBio.style.display = 'none';
      pIdent.appendChild(pBio);

      pLower.appendChild(pIdent);
      previewHero.appendChild(pLower);
      stack.appendChild(previewHero);

      state.previewRefs = {
        hero: previewHero,
        heroBaseClass,
        banner: pBanner,
        avatarAnchor: pAvAnchor,
        displayName: pDisplayName,
        nameBaseClass,
        titleEl: pTitleEl,
        statusText: pStatusText,
        bio: pBio
      };

      // Horizontal Sub-Tabs
      const subBar = el('div', 'vp-seg-bar full');
      const subTabs = [
        { id: 'identity', label: 'Identity & Pins' },
        { id: 'avatar', label: 'Avatar & Emblem' },
        { id: 'banner', label: 'Banner & Style' },
        { id: 'flair', label: 'Flair & Rewards' },
        { id: 'privacy', label: 'Privacy & Account' }
      ];
      for (const st of subTabs) {
        const btn = el('button', `vp-seg-btn${state.customizeSubTab === st.id ? ' active' : ''}`, st.label);
        btn.type = 'button';
        btn.addEventListener('click', () => {
          clickSfx();
          state.customizeSubTab = st.id;
          render();
        });
        subBar.appendChild(btn);
      }
      stack.appendChild(subBar);

      // ── Sub-Tab 1: Identity & Pinned Favorites ────────────────
      if (state.customizeSubTab === 'identity') {
        const idSec = el('section', 'vp-section');
        const idHead = el('div', 'vp-section-head');
        idHead.append(el('span', 'vp-section-title', 'Public Identity'), el('span', 'vp-section-sub', 'Shown on your profile card and friends list'));
        idSec.appendChild(idHead);

        const pad = el('div', 'vp-form-pad');
        const row1 = el('div', 'vp-two-col');

        const dnWrap = el('div');
        dnWrap.appendChild(el('div', 'vp-field-label', 'Display Name'));
        const dnInput = el('input', 'vp-input');
        dnInput.style.width = '100%';
        dnInput.maxLength = 40;
        dnInput.value = state.customizeDraft.displayName;
        dnInput.addEventListener('input', () => {
          state.customizeDraft.displayName = dnInput.value;
          refreshCustomizePreview();
        });
        dnWrap.appendChild(dnInput);

        const stWrap = el('div');
        const stLbl = el('div', 'vp-field-label');
        const stCount = el('span', 'vp-section-sub vp-num', `${state.customizeDraft.customStatus.length}/60`);
        stLbl.append(el('span', '', 'Custom Status'), stCount);
        stWrap.appendChild(stLbl);
        const stInput = el('input', 'vp-input');
        stInput.style.width = '100%';
        stInput.maxLength = 60;
        stInput.placeholder = 'e.g. Studying calc or organizing notes';
        stInput.value = state.customizeDraft.customStatus;
        stInput.addEventListener('input', () => {
          state.customizeDraft.customStatus = stInput.value;
          stCount.textContent = `${stInput.value.length}/60`;
          refreshCustomizePreview();
        });
        stWrap.appendChild(stInput);
        row1.append(dnWrap, stWrap);
        pad.appendChild(row1);

        const bioWrap = el('div');
        const bioLbl = el('div', 'vp-field-label');
        const bioCount = el('span', 'vp-section-sub vp-num', `${state.customizeDraft.bio.length}/160`);
        bioLbl.append(el('span', '', 'Bio'), bioCount);
        bioWrap.appendChild(bioLbl);
        const bioArea = el('textarea', 'vp-textarea');
        bioArea.rows = 3;
        bioArea.maxLength = 160;
        bioArea.style.width = '100%';
        bioArea.style.resize = 'vertical';
        bioArea.placeholder = 'Tell your friends about your favorite projects, music, or classes...';
        bioArea.value = state.customizeDraft.bio;
        bioArea.addEventListener('input', () => {
          state.customizeDraft.bio = bioArea.value;
          bioCount.textContent = `${bioArea.value.length}/160`;
          refreshCustomizePreview();
        });
        bioWrap.appendChild(bioArea);
        pad.appendChild(bioWrap);
        idSec.appendChild(pad);
        stack.appendChild(idSec);

        // Pinned Favorites Manager
        const pinSec = el('section', 'vp-section');
        const pinHead = el('div', 'vp-section-head');
        pinHead.append(
          el('span', 'vp-section-title', 'Pinned Favorites'),
          el('span', 'vp-section-sub vp-num', `${state.customizeDraft.pinnedItems.length} / 3 pinned`)
        );
        pinSec.appendChild(pinHead);
        const pinPad = el('div', 'vp-form-pad');

        if (state.customizeDraft.pinnedItems.length > 0) {
          for (const item of state.customizeDraft.pinnedItems) {
            const row = el('div', 'vp-toggle-row');
            const lbl = el('span');
            lbl.style.cssText = 'display:inline-flex;align-items:center;gap:9px;min-width:0;';
            lbl.append(
              createUiIconEl(item.type === 'game' ? 'layers' : 'globe', { size: 15, color: 'var(--vp-accent)' }),
              el('span', '', item.title)
            );
            row.appendChild(lbl);
            const rm = el('button', 'vp-btn sm ghost', 'Unpin');
            rm.type = 'button';
            rm.addEventListener('click', () => {
              clickSfx();
              state.customizeDraft.pinnedItems = state.customizeDraft.pinnedItems.filter(p => p.url !== item.url);
              render();
            });
            row.appendChild(rm);
            pinPad.appendChild(row);
          }
        } else {
          pinPad.appendChild(el('div', 'vp-section-sub', 'No pinned items yet. Pick up to 3 favorites below to highlight on your profile.'));
        }

        const trackedCandidates = [
          ...Object.entries(me.stats?.games || {}).map(([k, g]) => ({ key: k, title: g.title, url: g.url, type: 'game' })),
          ...Object.entries(me.stats?.sites || {}).map(([k, s]) => ({ key: k, title: s.title || s.host, url: s.url, type: 'site' })),
          ...(state.catalogGames || [])
        ].filter((item, idx, arr) => isSafeHttpUrl(item.url) && arr.findIndex(x => x.url === item.url) === idx);

        if (state.customizeDraft.pinnedItems.length < 3 && trackedCandidates.length > 0) {
          const addRow = el('div');
          addRow.style.cssText = 'display:flex; gap:8px; flex-wrap:wrap;';
          const sel = el('select', 'vp-select');
          sel.style.flex = '1';
          sel.style.minWidth = '200px';
          for (const cand of trackedCandidates.slice(0, 40)) {
            if (state.customizeDraft.pinnedItems.some(p => p.url === cand.url)) continue;
            const opt = el('option', '', `${cand.type === 'game' ? 'App' : 'Site'} · ${cand.title}`);
            opt.value = cand.url;
            sel.appendChild(opt);
          }
          const addPinBtn = el('button', 'vp-btn', 'Pin Selected');
          addPinBtn.type = 'button';
          addPinBtn.addEventListener('click', () => {
            clickSfx();
            const chosen = trackedCandidates.find(c => c.url === sel.value);
            if (chosen && state.customizeDraft.pinnedItems.length < 3) {
              state.customizeDraft.pinnedItems.push(chosen);
              render();
            }
          });
          if (sel.options.length > 0) {
            addRow.append(sel, addPinBtn);
            pinPad.appendChild(addRow);
          }
        }
        pinSec.appendChild(pinPad);
        stack.appendChild(pinSec);
      }

      // ── Sub-Tab 2: Avatar & Emblem Studio (Full Width) ────────
      if (state.customizeSubTab === 'avatar') {
        const avSec = el('section', 'vp-section');
        const avHead = el('div', 'vp-section-head');
        avHead.append(
          el('span', 'vp-section-title', 'Avatar & Emblem Studio'),
          el('span', 'vp-section-sub', 'Syncs across Lock Screen, Profile, and Friends')
        );
        avSec.appendChild(avHead);

        const pad = el('div', 'vp-form-pad');
        const studioHost = el('div');
        mountAvatarStudio(studioHost, {
          initialAvatar: state.customizeDraft.avatar,
          initialFrame: state.customizeDraft.avatarFrame || 'none',
          displayName: state.customizeDraft.displayName || me.username,
          onChange: ({ avatar, avatarFrame }) => {
            state.customizeDraft.avatar = avatar;
            state.customizeDraft.avatarFrame = avatarFrame;
            refreshCustomizePreview();
          }
        });
        pad.appendChild(studioHost);
        avSec.appendChild(pad);
        stack.appendChild(avSec);
      }

      // ── Sub-Tab 3: Banner & Style (Gradients, Patterns, Image URL, Accent) ──
  renderBannerAndPrivacySubTabs(ctx);
}
