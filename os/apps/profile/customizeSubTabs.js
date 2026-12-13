import notificationManager from '../../core/NotificationManager.js';
import socialService, {
  BANNERS,
  BANNER_PATTERNS,
  ACCENT_COLORS,
  DEFAULT_PRIVACY,
  parseBanner,
  applyBannerToElement,
  isSafeHttpUrl,
} from '../../services/SocialService.js';
import activityTracker from '../../services/ActivityTracker.js';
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
        urlInput.style.flex = '1';
        urlInput.style.minWidth = '220px';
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
        uInput.style.flex = '1';
        uInput.style.minWidth = '200px';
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
