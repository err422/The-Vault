import notificationManager from '../../core/NotificationManager.js';
import socialService, {
  BANNERS,
  BANNER_PATTERNS,
  ACCENT_COLORS,
  DEFAULT_PRIVACY,
  parseBanner,
  applyBannerToElement,
  isSafeHttpUrl,
  NAME_STYLES,
  PROFILE_TITLES,
  PROFILE_TAGS,
  CARD_EFFECTS,
  isCosmeticUnlocked,
  getEvolvingTier,
} from '../../services/SocialService.js';
import activityTracker from '../../services/ActivityTracker.js';
import { createUiIconEl } from '../../ui/IconRegistry.js';
import { clickSfx, el } from './helpers.js';

export function renderBannerAndPrivacySubTabs(ctx) {
  const { state, stack, refreshCustomizePreview, updateSaveBar, render } = ctx;
      if (state.customizeSubTab === 'banner') {
        const parsedCurrent = parseBanner(state.customizeDraft.banner);

        // Curated Gradients
        const gradSec = el('section', 'vp-section');
        const gHead = el('div', 'vp-section-head');
        gHead.append(el('span', 'vp-section-title', 'Curated Obsidian Gradients'), el('span', 'vp-section-sub', `${BANNERS.length} presets`));
        gradSec.appendChild(gHead);
        const gPad = el('div', 'vp-form-pad');
        const gradGrid = el('div', 'vp-banner-grid');
        for (const ban of BANNERS) {
          const b = el('button', `vp-banner-opt${state.customizeDraft.banner === ban.id ? ' selected' : ''}`, ban.name);
          b.type = 'button';
          b.style.background = ban.css;
          b.addEventListener('click', () => {
            clickSfx();
            state.customizeDraft.banner = ban.id;
            state.bannerUrlMsg = { type: '', text: '' };
            render();
          });
          gradGrid.appendChild(b);
        }
        gPad.appendChild(gradGrid);
        gradSec.appendChild(gPad);
        stack.appendChild(gradSec);

        // Geometric Patterns
        const patSec = el('section', 'vp-section');
        const pHead = el('div', 'vp-section-head');
        pHead.append(el('span', 'vp-section-title', 'Geometric Patterns'), el('span', 'vp-section-sub', 'Crisp architectural linework'));
        patSec.appendChild(pHead);
        const pPad = el('div', 'vp-form-pad');
        const patGrid = el('div', 'vp-banner-grid');
        for (const pat of BANNER_PATTERNS) {
          const b = el('button', `vp-banner-opt${state.customizeDraft.banner === pat.id ? ' selected' : ''}`, pat.name);
          b.type = 'button';
          b.style.background = pat.css;
          b.addEventListener('click', () => {
            clickSfx();
            state.customizeDraft.banner = pat.id;
            state.bannerUrlMsg = { type: '', text: '' };
            render();
          });
          patGrid.appendChild(b);
        }
        pPad.appendChild(patGrid);
        patSec.appendChild(pPad);
        stack.appendChild(patSec);

        // Custom Cover Image URL
        const imgSec = el('section', 'vp-section');
        const iHead = el('div', 'vp-section-head');
        iHead.append(
          el('span', 'vp-section-title', 'Custom Banner Image URL'),
          el('span', 'vp-section-sub', 'Direct HTTPS image link')
        );
        imgSec.appendChild(iHead);
        const iPad = el('div', 'vp-form-pad');

        const urlForm = el('form');
        urlForm.style.cssText = 'display:flex; gap:8px; flex-wrap:wrap; align-items:center;';
        const urlInput = el('input', 'vp-input');
        urlInput.type = 'url';
        urlInput.placeholder = 'https://example.com/banner.jpg';
        urlInput.style.flex = '1 1 160px';
        urlInput.style.minWidth = '0';
        urlInput.value = parsedCurrent.kind === 'image' ? parsedCurrent.imageUrl : '';
        const applyUrlBtn = el('button', 'vp-btn primary', 'Apply Image');
        applyUrlBtn.type = 'submit';
        urlForm.append(urlInput, applyUrlBtn);

        if (parsedCurrent.kind === 'image') {
          const clearBtn = el('button', 'vp-btn ghost', 'Clear');
          clearBtn.type = 'button';
          clearBtn.addEventListener('click', () => {
            clickSfx();
            state.customizeDraft.banner = 'nebula';
            state.bannerUrlMsg = { type: '', text: '' };
            render();
          });
          urlForm.appendChild(clearBtn);
        }

        urlForm.addEventListener('submit', (e) => {
          e.preventDefault();
          clickSfx();
          const candidate = urlInput.value.trim();
          if (!candidate) {
            state.customizeDraft.banner = 'nebula';
            state.bannerUrlMsg = { type: '', text: '' };
            render();
            return;
          }
          if (!isSafeHttpUrl(candidate)) {
            state.bannerUrlMsg = { type: 'error', text: 'Enter a valid http:// or https:// image URL.' };
            render();
            return;
          }
          state.customizeDraft.banner = `url:${candidate}`;
          state.failedBannerUrl = '';
          state.bannerUrlMsg = { type: 'success', text: 'Banner preview updated. Click Save Changes below to publish.' };
          render();
        });

        iPad.appendChild(urlForm);
        if (state.bannerUrlMsg.text) {
          iPad.appendChild(el('div', `vp-inline-msg ${state.bannerUrlMsg.type}`, state.bannerUrlMsg.text));
        }
        imgSec.appendChild(iPad);
        stack.appendChild(imgSec);

        // Profile Accent Color
        const accSec = el('section', 'vp-section');
        const aHead = el('div', 'vp-section-head');
        aHead.append(el('span', 'vp-section-title', 'Profile Accent Color'), el('span', 'vp-section-sub', 'Highlights bars, active controls, and buttons'));
        accSec.appendChild(aHead);
        const aPad = el('div', 'vp-form-pad');
        const accGrid = el('div', 'vp-accent-grid');
        for (const acc of ACCENT_COLORS) {
          const b = el('button', `vp-accent-opt${state.customizeDraft.accentColor.toLowerCase() === acc.hex.toLowerCase() ? ' selected' : ''}`);
          b.type = 'button';
          const sw = el('span', 'vp-accent-swatch');
          sw.style.background = acc.hex;
          b.append(sw, el('span', '', acc.name));
          b.addEventListener('click', () => {
            clickSfx();
            state.customizeDraft.accentColor = acc.hex;
            render();
          });
          accGrid.appendChild(b);
        }
        aPad.appendChild(accGrid);
        accSec.appendChild(aPad);
        stack.appendChild(accSec);
      }

      // ── Sub-Tab 4: Privacy & Account Tools ────────────────────
      if (state.customizeSubTab === 'flair') {
        const me = state.socialSnap.myProfile;
        const isAdmin = Boolean(state.socialSnap.myIsAdmin);
        const top5Tier = getEvolvingTier(me?.rewards?.top5Finishes || 0);

        if (isAdmin) {
          const adminBanner = document.createElement('div');
          adminBanner.className = 'px-4 py-2.5 rounded-[10px] border border-solid border-emerald-400/40 bg-emerald-500/12 text-[12px] text-emerald-200 in-data-[theme=light]:text-emerald-800 flex items-center justify-between gap-2';
          adminBanner.innerHTML = '<span><strong>Admin &amp; Playtester Perks Active:</strong> Exclusive OWNER, DEV, PLAYTESTER tags, titles, Dev Matrix &amp; Admin Prismatic styles unlocked.</span>';
          stack.appendChild(adminBanner);
        }

        // 1. Name Colors & Animated Styles
        const nameSec = el('section', 'vp-section');
        const nHead = el('div', 'vp-section-head');
        nHead.append(
          el('span', 'vp-section-title', 'Name Colors & Styles'),
          el('span', 'vp-section-sub', top5Tier > 0 ? `Top 5 Evolving Tier ${top5Tier}/4` : 'Solid, gradient & unlockable styles')
        );
        nameSec.appendChild(nHead);
        const nPad = el('div', 'vp-form-pad');
        const nGrid = document.createElement('div');
        nGrid.className = 'grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3 gap-2';
        for (const st of NAME_STYLES) {
          const unlocked = isCosmeticUnlocked(st, me, isAdmin);
          const selected = (state.customizeDraft.nameColor || 'default') === st.id;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.disabled = !unlocked;
          btn.className = `appearance-none flex items-center gap-2.5 p-2.5 rounded-[9px] border border-solid text-left transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
            selected
              ? 'border-[var(--vp-accent,#8b5cf6)] bg-[var(--vp-accent,#8b5cf6)]/20 text-[var(--vp-text)]'
              : 'border-[var(--vp-border)] bg-[var(--vp-surface-2)] text-[var(--vp-text)] hover:bg-[var(--vp-surface-hover)]'
          }`;
          const sw = document.createElement('span');
          sw.className = 'w-5 h-5 rounded-full shrink-0 border border-solid border-[var(--vp-border-strong)]';
          sw.style.background = st.swatch;
          const meta = document.createElement('div');
          meta.className = 'min-w-0 flex-1';
          const lbl = document.createElement('div');
          lbl.className = 'text-[12px] font-semibold truncate';
          lbl.textContent = st.name;
          const sub = document.createElement('div');
          sub.className = 'text-[10px] text-[var(--vp-muted)] truncate flex items-center gap-1';
          if (unlocked) {
            sub.textContent = selected ? 'Equipped' : 'Unlocked';
          } else {
            sub.append(createUiIconEl('lock', { size: 10 }), document.createTextNode(st.unlock.label));
          }
          meta.append(lbl, sub);
          btn.append(sw, meta);
          btn.addEventListener('click', () => {
            clickSfx();
            state.customizeDraft.nameColor = st.id;
            refreshCustomizePreview();
            render();
          });
          nGrid.appendChild(btn);
        }
        nPad.appendChild(nGrid);
        nameSec.appendChild(nPad);
        stack.appendChild(nameSec);

        // 2. Profile Titles
        const titleSec = el('section', 'vp-section');
        const tHead = el('div', 'vp-section-head');
        tHead.append(el('span', 'vp-section-title', 'Profile Titles'), el('span', 'vp-section-sub', 'Shown below your display name'));
        titleSec.appendChild(tHead);
        const tPad = el('div', 'vp-form-pad');
        const tGrid = document.createElement('div');
        tGrid.className = 'flex flex-wrap gap-2';
        for (const t of PROFILE_TITLES) {
          const unlocked = isCosmeticUnlocked(t, me, isAdmin);
          const selected = (state.customizeDraft.title || 'none') === t.id;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.disabled = !unlocked;
          btn.title = unlocked ? t.label : `Unlock: ${t.unlock.label}`;
          btn.className = `appearance-none inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] border border-solid text-[12px] font-semibold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            selected
              ? 'border-[var(--vp-accent,#8b5cf6)] bg-[var(--vp-accent,#8b5cf6)]/22 text-[var(--vp-text)]'
              : 'border-[var(--vp-border)] bg-[var(--vp-surface-2)] text-[var(--vp-text)] hover:bg-[var(--vp-surface-hover)]'
          }`;
          if (unlocked) {
            btn.textContent = t.label;
          } else {
            btn.append(createUiIconEl('lock', { size: 11 }), document.createTextNode(t.label));
          }
          btn.addEventListener('click', () => {
            clickSfx();
            state.customizeDraft.title = t.id;
            refreshCustomizePreview();
            render();
          });
          tGrid.appendChild(btn);
        }
        tPad.appendChild(tGrid);
        titleSec.appendChild(tPad);
        stack.appendChild(titleSec);

        // 3. Profile Tags (up to 3) + Custom Crew Tag
        const tagSec = el('section', 'vp-section');
        const tgHead = el('div', 'vp-section-head');
        const curTags = Array.isArray(state.customizeDraft.tags) ? state.customizeDraft.tags : [];
        tgHead.append(el('span', 'vp-section-title', 'Profile Tags & Crew Tag'), el('span', 'vp-section-sub vp-num', `${curTags.length} / 3 tags selected`));
        tagSec.appendChild(tgHead);
        const tgPad = el('div', 'vp-form-pad');

        const crewRow = document.createElement('div');
        crewRow.className = 'flex items-center gap-2.5 flex-wrap';
        const crewLbl = el('span', 'vp-section-sub', 'Custom Crew Tag (2–4 chars, e.g. VLT):');
        const crewInput = el('input', 'vp-input');
        crewInput.type = 'text';
        crewInput.maxLength = 4;
        crewInput.placeholder = 'VLT';
        crewInput.value = state.customizeDraft.crewTag || '';
        crewInput.style.width = '90px';
        crewInput.style.textTransform = 'uppercase';
        crewInput.addEventListener('input', () => {
          state.customizeDraft.crewTag = crewInput.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4);
          crewInput.value = state.customizeDraft.crewTag;
          updateSaveBar();
        });
        crewRow.append(crewLbl, crewInput);
        tgPad.appendChild(crewRow);

        const tgGrid = document.createElement('div');
        tgGrid.className = 'flex flex-wrap gap-2';
        for (const tag of PROFILE_TAGS) {
          const unlocked = isCosmeticUnlocked(tag, me, isAdmin);
          const selected = curTags.includes(tag.id);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.disabled = !unlocked || (!selected && curTags.length >= 3);
          btn.title = unlocked ? tag.label : `Unlock: ${tag.unlock.label}`;
          btn.className = `appearance-none inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] border border-solid text-[11px] font-bold tracking-[0.04em] transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            selected
              ? 'border-[var(--vp-accent,#8b5cf6)] bg-[var(--vp-accent,#8b5cf6)]/25 text-[var(--vp-text)]'
              : 'border-[var(--vp-border)] bg-[var(--vp-surface-2)] text-[var(--vp-text)] hover:bg-[var(--vp-surface-hover)]'
          }`;
          if (unlocked) {
            btn.textContent = tag.label;
          } else {
            btn.append(createUiIconEl('lock', { size: 10 }), document.createTextNode(tag.label));
          }
          btn.addEventListener('click', () => {
            clickSfx();
            const next = selected ? curTags.filter((id) => id !== tag.id) : [...curTags, tag.id].slice(0, 3);
            state.customizeDraft.tags = next;
            updateSaveBar();
            render();
          });
          tgGrid.appendChild(btn);
        }
        tgPad.appendChild(tgGrid);
        tagSec.appendChild(tgPad);
        stack.appendChild(tagSec);

        // 4. Card Effects & Borders
        const fxSec = el('section', 'vp-section');
        const fxHead = el('div', 'vp-section-head');
        fxHead.append(el('span', 'vp-section-title', 'Card Effects & Borders'), el('span', 'vp-section-sub', 'Applied to your Profile & Hover Preview Card'));
        fxSec.appendChild(fxHead);
        const fxPad = el('div', 'vp-form-pad');
        const fxGrid = document.createElement('div');
        fxGrid.className = 'grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3 gap-2';
        for (const fx of CARD_EFFECTS) {
          const unlocked = isCosmeticUnlocked(fx, me, isAdmin);
          const selected = (state.customizeDraft.cardEffect || 'none') === fx.id;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.disabled = !unlocked;
          btn.className = `appearance-none p-2.5 rounded-[9px] border border-solid text-left transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
            selected
              ? 'border-[var(--vp-accent,#8b5cf6)] bg-[var(--vp-accent,#8b5cf6)]/20 text-[var(--vp-text)]'
              : 'border-[var(--vp-border)] bg-[var(--vp-surface-2)] text-[var(--vp-text)] hover:bg-[var(--vp-surface-hover)]'
          }`;
          const lbl = document.createElement('div');
          lbl.className = 'text-[12px] font-semibold truncate';
          lbl.textContent = fx.name;
          const sub = document.createElement('div');
          sub.className = 'text-[10px] text-[var(--vp-muted)] truncate mt-0.5 flex items-center gap-1';
          if (unlocked) {
            sub.textContent = selected ? 'Equipped' : 'Unlocked';
          } else {
            sub.append(createUiIconEl('lock', { size: 10 }), document.createTextNode(fx.unlock.label));
          }
          btn.append(lbl, sub);
          btn.addEventListener('click', () => {
            clickSfx();
            state.customizeDraft.cardEffect = fx.id;
            refreshCustomizePreview();
            render();
          });
          fxGrid.appendChild(btn);
        }
        fxPad.appendChild(fxGrid);
        fxSec.appendChild(fxPad);
        stack.appendChild(fxSec);
      }

      if (state.customizeSubTab === 'privacy') {
        const privSec = el('section', 'vp-section');
        const privHead = el('div', 'vp-section-head');
        privHead.append(el('span', 'vp-section-title', 'Privacy Controls'), el('span', 'vp-section-sub', 'Enforced by Firebase security rules'));
        privSec.appendChild(privHead);
        const privPad = el('div', 'vp-form-pad');

        const addSelectRow = (title, desc, value, options, onChange) => {
          const row = el('div', 'vp-toggle-row');
          const txt = el('div', 'vp-toggle-copy');
          txt.append(el('div', 'vp-section-title', title), el('div', 'vp-section-sub', desc));
          const select = el('select', 'vp-select');
          for (const opt of options) {
            const o = el('option', '', opt.label);
            o.value = opt.value;
            if (opt.value === value) o.selected = true;
            select.appendChild(o);
          }
          select.addEventListener('change', () => {
            onChange(select.value);
            updateSaveBar();
          });
          row.append(txt, select);
          privPad.appendChild(row);
        };

        const addSwitchRow = (title, desc, checked, onChange) => {
          const row = el('div', 'vp-toggle-row');
          const txt = el('div', 'vp-toggle-copy');
          txt.append(el('div', 'vp-section-title', title), el('div', 'vp-section-sub', desc));
          const sw = el('button', 'vp-switch');
          sw.type = 'button';
          sw.setAttribute('role', 'switch');
          sw.setAttribute('aria-checked', checked ? 'true' : 'false');
          sw.setAttribute('aria-label', title);
          sw.addEventListener('click', () => {
            clickSfx();
            onChange(!checked);
            render();
          });
          row.append(txt, sw);
          privPad.appendChild(row);
        };

        addSelectRow(
          'Profile Visibility',
          'Control who can view your full profile when looking up your @username.',
          state.customizeDraft.privacy.profileVisibility,
          [
            { value: 'friends', label: 'Mutual Friends Only' },
            { value: 'public', label: 'Anyone with @username' }
          ],
          (v) => { state.customizeDraft.privacy.profileVisibility = v; }
        );

        addSelectRow(
          'Live Activity Status',
          'Choose who can see your real-time app or website activity.',
          state.customizeDraft.privacy.showNowPlaying,
          [
            { value: 'friends', label: 'Mutual Friends Only' },
            { value: 'everyone', label: 'Everyone' },
            { value: 'hidden', label: 'Appear Offline (Hidden)' }
          ],
          (v) => { state.customizeDraft.privacy.showNowPlaying = v; }
        );

        addSwitchRow(
          'Show Me on Global Leaderboard',
          'Opt in to appear in the site-wide Weekly Top 10 and automatically earn weekly Top 5, Top 10, and Champion rewards.',
          state.customizeDraft.privacy.showOnLeaderboard !== false,
          (v) => { state.customizeDraft.privacy.showOnLeaderboard = v; }
        );

        addSwitchRow(
          'Allow One-Click Join',
          'Include a Join button on your Live Activity status so friends can open the same app or site.',
          state.customizeDraft.privacy.allowJoin,
          (v) => { state.customizeDraft.privacy.allowJoin = v; }
        );

        addSwitchRow(
          'Show Most Visited Sites',
          'Display your top visited websites alongside your Most Used Apps.',
          state.customizeDraft.privacy.showSites,
          (v) => { state.customizeDraft.privacy.showSites = v; }
        );

        privSec.appendChild(privPad);
        stack.appendChild(privSec);

        // Account Tools: @username & Reset Tracked Data
        const acctSec = el('section', 'vp-section');
        const acHead = el('div', 'vp-section-head');
        const me = state.socialSnap.myProfile;
        acHead.append(el('span', 'vp-section-title', 'Username & Tracked Data'), el('span', 'vp-section-sub vp-num', `@${me?.username || ''}`));
        acctSec.appendChild(acHead);
        const acPad = el('div', 'vp-form-pad');

        const uForm = el('form');
        uForm.style.cssText = 'display:flex; gap:8px; flex-wrap:wrap; align-items:center;';
        const uInput = el('input', 'vp-input');
        uInput.type = 'text';
        uInput.placeholder = 'New @username (3–20 characters)';
        uInput.maxLength = 20;
        uInput.style.flex = '1 1 160px';
        uInput.style.minWidth = '0';
        const uBtn = el('button', 'vp-btn', 'Change @username');
        uBtn.type = 'submit';
        uForm.append(uInput, uBtn);
        uForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const nextHandle = uInput.value.trim().replace(/^@+/, '');
          if (!nextHandle) return;
          clickSfx();
          if (!window.AuthCore?.changeUsername) {
            state.usernameMsg = { type: 'error', text: 'Username service unavailable.' };
            render();
            return;
          }
          uBtn.disabled = true;
          try {
            const res = await window.AuthCore.changeUsername(nextHandle);
            if (res?.success) {
              uInput.value = '';
              state.usernameMsg = { type: 'success', text: `Username updated to @${res.username}.` };
            } else {
              state.usernameMsg = { type: 'error', text: res?.message || 'Could not update username.' };
            }
          } catch (err) {
            state.usernameMsg = { type: 'error', text: err?.message || 'Could not update username.' };
          } finally {
            uBtn.disabled = false;
            render();
          }
        });
        acPad.appendChild(uForm);

        if (state.usernameMsg.text) {
          acPad.appendChild(el('div', `vp-inline-msg ${state.usernameMsg.type}`, state.usernameMsg.text));
        }

        const resetRow = el('div', 'vp-toggle-row');
        const resetTxt = el('div', 'vp-toggle-copy');
        resetTxt.append(
          el('div', 'vp-section-title', 'Clear Tracked Activity & Visited Sites'),
          el('div', 'vp-section-sub', 'Resets your total hours, weekly hours, streaks, and top items to zero.')
        );
        const resetBtn = el('button', 'vp-btn sm danger', state.confirmResetStats ? 'Click Again to Confirm' : 'Reset Stats');
        resetBtn.type = 'button';
        resetBtn.addEventListener('click', async () => {
          clickSfx();
          if (!state.confirmResetStats) {
            state.confirmResetStats = true;
            render();
            return;
          }
          state.confirmResetStats = false;
          await socialService.clearTrackedStats();
          notificationManager.notify({ title: 'Stats Reset', message: 'Your tracked activity and site history have been cleared.', type: 'info' });
          render();
        });
        resetRow.append(resetTxt, resetBtn);
        acPad.appendChild(resetRow);

        acctSec.appendChild(acPad);
        stack.appendChild(acctSec);
      }
}
