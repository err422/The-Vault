import AppRegistry from '../../core/AppRegistry.js';
import notificationManager from '../../core/NotificationManager.js';
import socialService, {
  DEFAULT_PRIVACY,
  applyBannerToElement,
  isSafeHttpUrl,
  formatDuration,
  formatElapsed,
  formatRelativeTime,
  computeBadges,
  computeLevelInfo,
  resolveNameStyleClass,
  resolveCardEffectClass,
  resolveTitleLabel,
  getCurrentWeekKey,
} from '../../services/SocialService.js';
import {
  createAvatarEl,
  createCrownEl,
  createUiIconEl,
  normalizeAvatarId,
  normalizeAvatarFrame,
} from '../../ui/IconRegistry.js';
import {
  clickSfx,
  el,
  createVaultPlusCrown,
  createTagPillsEl,
  createLevelBadgeEl,
  createReigningChampBadge,
} from './helpers.js';

export function renderProfileView(ctx) {
  const { state, stack, openSignIn, goCustomize, inspectUserByUid, render } = ctx;
      if (state.lookupLoading) {
        const sec = el('section', 'vp-section');
        sec.appendChild(el('div', 'vp-empty-center', 'Loading profile...'));
        stack.appendChild(sec);
        return;
      }
      if (state.lookupError) {
        stack.appendChild(el('div', 'vp-inline-msg error', state.lookupError));
      }

      if (state.inspectedData && state.inspectedData.visibilityBlocked) {
        const privSection = el('section', 'vp-section');
        const pad = el('div', 'vp-form-pad');
        const titleRow = el('div', 'vp-name-row');
        titleRow.appendChild(el('span', 'vp-display-name', `@${state.inspectedData.username}`));
        if (state.inspectedData.isVaultPlus) titleRow.appendChild(createVaultPlusCrown());
        pad.appendChild(titleRow);
        pad.appendChild(el('div', 'vp-bio-line', 'This profile is set to Mutual Friends Only. Send a friend request to view their stats, pinned favorites, and Live Activity status.'));

        const actions = el('div', 'vp-row-actions');
        const alreadySent = state.socialSnap.sentRequests.some(r => r.toUid === state.inspectedData.uid);
        const incoming = state.socialSnap.incomingRequests.find(r => r.fromUid === state.inspectedData.uid);

        if (incoming) {
          const accBtn = el('button', 'vp-btn primary', 'Accept Friend Request');
          accBtn.type = 'button';
          accBtn.addEventListener('click', async () => {
            clickSfx();
            await socialService.acceptFriendRequest(state.inspectedData.uid);
            await inspectUserByUid(state.inspectedData.uid, state.inspectedData.username);
          });
          actions.appendChild(accBtn);
        } else if (alreadySent) {
          actions.appendChild(el('span', 'vp-section-sub', 'Friend request pending...'));
        } else if (state.socialSnap.isLoggedIn) {
          const addBtn = el('button', 'vp-btn primary', 'Send Friend Request');
          addBtn.type = 'button';
          addBtn.addEventListener('click', async () => {
            clickSfx();
            try {
              await socialService.sendFriendRequestToUid(state.inspectedData.uid, state.inspectedData.username);
              notificationManager.notify({ title: 'Request Sent', message: `Sent friend request to @${state.inspectedData.username}.`, type: 'success' });
              render();
            } catch (err) {
              notificationManager.notify({ title: 'Could Not Add', message: err.message, type: 'warning' });
            }
          });
          actions.appendChild(addBtn);
        } else {
          const signBtn = el('button', 'vp-btn primary', 'Sign In to Add Friend');
          signBtn.type = 'button';
          signBtn.addEventListener('click', openSignIn);
          actions.appendChild(signBtn);
        }

        pad.appendChild(actions);
        privSection.appendChild(pad);
        stack.appendChild(privSection);
        return;
      }

      const isInspecting = !!state.inspectedData;
      const liveFriend = isInspecting ? state.socialSnap.friendsList.find(f => f.uid === state.inspectedData.uid) : null;
      const profile = isInspecting
        ? (liveFriend?.profile || state.inspectedData.profile)
        : (state.socialSnap.isLoggedIn
          ? state.socialSnap.myProfile
          : {
              uid: null,
              username: 'guest',
              displayName: 'Guest User',
              avatar: 'av_cipher',
              avatarFrame: 'none',
              banner: 'pat_grid',
              accentColor: '#8b5cf6',
              bio: 'Browsing locally in Guest Mode. Sign in to sync your profile, custom emblem, and friends across VaultOS.',
              customStatus: '',
              privacy: DEFAULT_PRIVACY,
              pinnedItems: [],
              stats: state.activitySnap.localStats
            });

      if (!profile) {
        const sec = el('section', 'vp-section');
        sec.appendChild(el('div', 'vp-empty-center', 'Loading your profile...'));
        stack.appendChild(sec);
        return;
      }

      const isVaultPlus = isInspecting
        ? (liveFriend ? liveFriend.isVaultPlus : state.inspectedData.isVaultPlus)
        : state.socialSnap.myVaultPlus;
      const presence = isInspecting ? (liveFriend ? liveFriend.presence : state.inspectedData.presence) : null;
      const isOnline = isInspecting
        ? (liveFriend ? liveFriend.online : state.inspectedData.online)
        : (state.socialSnap.isLoggedIn && profile.privacy?.showNowPlaying !== 'hidden');

      if (!isInspecting && !state.socialSnap.isLoggedIn) {
        const notice = el('div', 'vp-banner-notice');
        const msgWrap = el('div');
        msgWrap.append(
          el('div', 'vp-section-title', 'Guest Mode · Local Tracking Only'),
          el('div', 'vp-section-sub', 'Sign in to unlock custom banners, Emblem Studio, mutual friends, and the weekly leaderboard.')
        );
        const signBtn = el('button', 'vp-btn primary', 'Sign In');
        signBtn.type = 'button';
        signBtn.addEventListener('click', openSignIn);
        notice.append(msgWrap, signBtn);
        stack.appendChild(notice);
      }

      // ── Overlapping Hero Showcase ─────────────────────────────
      const hero = el('section', 'vp-hero');
      const cardFxCls = resolveCardEffectClass(profile.cardEffect, profile.rewards);
      if (cardFxCls) hero.classList.add(cardFxCls);

      const banner = el('div', 'vp-hero-banner');
      applyBannerToElement(banner, profile.banner);
      banner.appendChild(el('div', 'vp-hero-scrim'));
      hero.appendChild(banner);

      const lower = el('div', 'vp-hero-lower');
      const topRow = el('div', 'vp-hero-top-row');

      const avAnchor = el('div', 'vp-hero-avatar-anchor');
      const heroStatus = isInspecting
        ? (isOnline ? (presence?.state === 'playing' ? 'playing' : 'online') : 'offline')
        : (profile.privacy?.showNowPlaying === 'hidden'
          ? 'offline'
          : (state.activitySnap.activeActivity ? 'playing' : 'online'));
      avAnchor.appendChild(createAvatarEl(profile.avatar || 'av_cipher', {
        size: 84,
        frame: profile.avatarFrame || 'none',
        status: heroStatus
      }));

      const heroActions = el('div', 'vp-hero-actions');
      if (!isInspecting && state.socialSnap.isLoggedIn) {
        const editBtn = el('button', 'vp-btn', 'Edit Profile');
        editBtn.type = 'button';
        editBtn.addEventListener('click', () => goCustomize('identity'));
        heroActions.appendChild(editBtn);

        const bannerBtn = el('button', 'vp-btn ghost', 'Change Banner');
        bannerBtn.type = 'button';
        bannerBtn.addEventListener('click', () => goCustomize('banner'));
        heroActions.appendChild(bannerBtn);
      } else if (isInspecting) {
        const isMutual = !!liveFriend;
        if (isOnline && presence?.url && isSafeHttpUrl(presence.url)) {
          const joinBtn = el('button', 'vp-btn join');
          joinBtn.type = 'button';
          joinBtn.append(el('span', '', 'Join Now'), createUiIconEl('arrow-up-right', { size: 13 }));
          joinBtn.addEventListener('click', () => {
            clickSfx();
            socialService.joinActivityUrl(presence.url, presence.title, presence.type === 'game' ? 'game' : 'site');
          });
          heroActions.appendChild(joinBtn);
        }
        if (isMutual) {
          const cd = socialService.getNudgeCooldownRemaining(state.inspectedData.uid);
          const waveBtn = el('button', 'vp-btn');
          waveBtn.type = 'button';
          if (cd > 0) waveBtn.textContent = `Waved (${cd}s)`;
          else waveBtn.append(createUiIconEl('wave', { size: 13 }), el('span', '', 'Wave'));
          waveBtn.disabled = cd > 0;
          waveBtn.addEventListener('click', async () => {
            clickSfx();
            try {
              await socialService.sendWave(state.inspectedData.uid);
              notificationManager.notify({ title: 'Wave Sent', message: `Waved at @${profile.username}!`, type: 'success' });
              render();
            } catch (err) {
              notificationManager.notify({ title: 'Wave', message: err.message, type: 'warning' });
            }
          });
          heroActions.appendChild(waveBtn);

          if (state.activitySnap.activeActivity && isSafeHttpUrl(state.activitySnap.activeActivity.url)) {
            const invBtn = el('button', 'vp-btn primary', 'Invite to Join');
            invBtn.type = 'button';
            invBtn.disabled = cd > 0;
            invBtn.addEventListener('click', async () => {
              clickSfx();
              try {
                await socialService.sendInvite(state.inspectedData.uid, state.activitySnap.activeActivity);
                notificationManager.notify({ title: 'Invite Sent', message: `Invited @${profile.username} to ${state.activitySnap.activeActivity.title}.`, type: 'success' });
                render();
              } catch (err) {
                notificationManager.notify({ title: 'Invite', message: err.message, type: 'warning' });
              }
            });
            heroActions.appendChild(invBtn);
          }
        } else if (state.socialSnap.isLoggedIn) {
          const alreadySent = state.socialSnap.sentRequests.some(r => r.toUid === state.inspectedData.uid);
          const addBtn = el('button', 'vp-btn primary', alreadySent ? 'Request Sent' : 'Add Friend');
          addBtn.type = 'button';
          addBtn.disabled = alreadySent;
          addBtn.addEventListener('click', async () => {
            clickSfx();
            try {
              const res = await socialService.sendFriendRequestToUid(state.inspectedData.uid, profile.username);
              notificationManager.notify({
                title: res.status === 'accepted' ? 'Now Friends' : 'Request Sent',
                message: res.status === 'accepted' ? `You and @${profile.username} are now friends!` : `Friend request sent to @${profile.username}.`,
                type: 'success'
              });
              render();
            } catch (err) {
              notificationManager.notify({ title: 'Add Friend', message: err.message, type: 'warning' });
            }
          });
          heroActions.appendChild(addBtn);
        }
      }

      topRow.append(avAnchor, heroActions);
      lower.appendChild(topRow);

      const ident = el('div', 'vp-hero-identity');
      const nameRow = el('div', 'vp-name-row');
      const nameEl = el('span', 'vp-display-name', profile.displayName || profile.username);
      const nameStyleCls = resolveNameStyleClass(profile.nameColor, profile.rewards);
      if (nameStyleCls) nameEl.classList.add(nameStyleCls);
      nameRow.appendChild(nameEl);
      nameRow.appendChild(el('span', 'vp-handle-text', `@${profile.username}`));
      nameRow.appendChild(createLevelBadgeEl(profile.stats?.xp || 0, profile.stats?.rebirths || 0));
      if (profile.rewards?.lastReigningWeek === getCurrentWeekKey()) {
        nameRow.appendChild(createReigningChampBadge());
      }
      if (isVaultPlus) nameRow.appendChild(createVaultPlusCrown());
      ident.appendChild(nameRow);

      const titleLabel = resolveTitleLabel(profile.title);
      const tagPills = createTagPillsEl(profile.tags, profile.crewTag);
      if (titleLabel || tagPills.childNodes.length) {
        const flairRow = document.createElement('div');
        flairRow.className = 'flex items-center gap-2 flex-wrap pt-0.5';
        if (titleLabel) {
          const tSpan = document.createElement('span');
          tSpan.className = 'text-[11.5px] font-semibold text-[var(--vp-accent,#a78bfa)]';
          tSpan.textContent = titleLabel;
          flairRow.appendChild(tSpan);
        }
        if (tagPills.childNodes.length) flairRow.appendChild(tagPills);
        ident.appendChild(flairRow);
      }

      const statusLine = el('div', 'vp-status-line');
      if (isInspecting) {
        statusLine.appendChild(el('span', `vp-dot ${isOnline ? 'online' : 'offline'}`));
        if (isOnline && presence && (presence.state === 'playing' || presence.state === 'browsing')) {
          const verb = presence.state === 'playing' ? 'Using' : 'Browsing';
          const elapsed = formatElapsed(presence.startedAt);
          statusLine.appendChild(el('span', '', `${verb} ${presence.title}${elapsed ? ` · ${elapsed}` : ''}`));
        } else {
          statusLine.appendChild(el('span', '', isOnline ? 'Online' : 'Offline'));
        }
      } else {
        const myAct = state.activitySnap.activeActivity;
        const hidden = profile.privacy?.showNowPlaying === 'hidden';
        statusLine.appendChild(el('span', `vp-dot ${hidden ? 'offline' : 'online'}`));
        if (hidden) statusLine.appendChild(el('span', '', 'Appearing Offline'));
        else if (myAct) statusLine.appendChild(el('span', '', `${myAct.type === 'game' ? 'Using' : 'Browsing'} ${myAct.title}`));
        else statusLine.appendChild(el('span', '', state.socialSnap.isLoggedIn ? 'Online' : 'Local Session'));
      }
      if (profile.customStatus) {
        statusLine.appendChild(el('span', '', `· "${profile.customStatus}"`));
      }
      ident.appendChild(statusLine);

      if (profile.bio) {
        ident.appendChild(el('div', 'vp-bio-line', profile.bio));
      }
      lower.appendChild(ident);
      hero.appendChild(lower);

      // 4-Column Tabular KPI Strip
      const stats = profile.stats || {};
      const strip = el('div', 'vp-stats-strip');
      const kpis = [
        { label: 'Active Time', value: formatDuration(stats.totalSeconds || 0) },
        { label: 'This Week', value: formatDuration(stats.weeklySeconds || 0) },
        { label: 'Current Streak', value: `${stats.currentStreak || 0}d` },
        isInspecting
          ? { label: 'Best Streak', value: `${stats.longestStreak || 0}d` }
          : { label: 'Friends', value: String(state.socialSnap.friendsList.length) }
      ];
      for (const kpi of kpis) {
        const cell = el('div', 'vp-stat-cell');
        cell.append(el('div', 'vp-stat-label', kpi.label), el('div', 'vp-stat-value vp-num', kpi.value));
        strip.appendChild(cell);
      }
      hero.appendChild(strip);
      stack.appendChild(hero);

      // XP & Level 50 Rebirth Progress Bar
      if (state.socialSnap.isLoggedIn || isInspecting) {
        const lv = computeLevelInfo(stats.xp || 0, stats.rebirths || 0);
        const xpSec = el('section', 'vp-section');
        const xpRow = document.createElement('div');
        xpRow.className = 'p-3.5 px-4 flex flex-col gap-2';
        const xpTop = document.createElement('div');
        xpTop.className = 'flex items-center justify-between gap-2 flex-wrap';
        const xpLeft = document.createElement('div');
        xpLeft.className = 'flex items-center gap-2 flex-wrap';
        const lvTitle = el('span', 'vp-section-title vp-num', lv.rebirths > 0
          ? `Rebirth ★${lv.rebirths} · Level ${lv.level} / 50`
          : `Level ${lv.level} / 50`);
        const xpSub = el('span', 'vp-section-sub vp-num', lv.canRebirth
          ? `${lv.xp.toLocaleString()} XP · MAX LEVEL READY FOR REBIRTH`
          : `${lv.currentLevelXp.toLocaleString()} / ${lv.nextLevelXp.toLocaleString()} XP to Lv.${lv.level + 1}`);
        xpLeft.append(lvTitle, xpSub);
        xpTop.appendChild(xpLeft);

        if (!isInspecting && lv.canRebirth) {
          const rbBtn = el('button', 'vp-btn primary sm', `Rebirth ★${lv.rebirths + 1}`);
          rbBtn.type = 'button';
          rbBtn.addEventListener('click', async () => {
            clickSfx();
            rbBtn.disabled = true;
            rbBtn.textContent = 'Rebirthing...';
            try {
              await socialService.performRebirth();
              render();
            } catch (err) {
              notificationManager.notify({ title: 'Rebirth', message: err?.message || 'Could not Rebirth yet.', type: 'warning' });
              rbBtn.disabled = false;
              rbBtn.textContent = `Rebirth ★${lv.rebirths + 1}`;
            }
          });
          xpTop.appendChild(rbBtn);
        } else if (profile.rewards?.top5Finishes > 0 || profile.rewards?.champWins > 0) {
          const rewSub = el('span', 'vp-section-sub vp-num inline-flex items-center gap-1');
          rewSub.append(
            createUiIconEl('trophy', { size: 12 }),
            document.createTextNode(`${profile.rewards.champWins || 0}× Champ · ${profile.rewards.top5Finishes || 0}× Top 5 · ${profile.rewards.top10Finishes || 0}× Top 10`)
          );
          xpTop.appendChild(rewSub);
        }

        const xpTrack = el('div', 'vp-bar-track');
        xpTrack.style.height = '7px';
        const xpFill = el('div', 'vp-bar-fill');
        xpFill.style.width = `${lv.progressPct}%`;
        xpTrack.appendChild(xpFill);
        xpRow.append(xpTop, xpTrack);
        xpSec.appendChild(xpRow);
        stack.appendChild(xpSec);
      }

      // ── Pinned Favorites Showcase ─────────────────────────────
      const pins = profile.pinnedItems || [];
      if (pins.length > 0 || !isInspecting) {
        const pinSec = el('section', 'vp-section');
        const pHead = el('div', 'vp-section-head');
        pHead.appendChild(el('span', 'vp-section-title', 'Pinned Favorites'));
        const pRight = el('div', 'vp-section-head-right');
        pRight.appendChild(el('span', 'vp-section-sub vp-num', `${pins.length} / 3 pinned`));
        if (!isInspecting && state.socialSnap.isLoggedIn && pins.length > 0) {
          const editPinsBtn = el('button', 'vp-btn sm ghost', 'Edit');
          editPinsBtn.type = 'button';
          editPinsBtn.addEventListener('click', () => goCustomize('identity'));
          pRight.appendChild(editPinsBtn);
        }
        pHead.appendChild(pRight);
        pinSec.appendChild(pHead);

        if (pins.length === 0) {
          const compact = el('div', 'vp-empty-compact');
          const txt = el('div', 'vp-empty-compact-text');
          txt.append(
            el('div', 'vp-empty-compact-title', 'Showcase your top 3 picks'),
            el('div', 'vp-empty-compact-sub', 'Pin favorite web apps or study sites so friends can jump in from your profile.')
          );
          compact.appendChild(txt);
          if (state.socialSnap.isLoggedIn) {
            const pinBtn = el('button', 'vp-btn sm', 'Pin Favorites');
            pinBtn.type = 'button';
            pinBtn.addEventListener('click', () => goCustomize('identity'));
            compact.appendChild(pinBtn);
          }
          pinSec.appendChild(compact);
        } else {
          const grid = el('div', 'vp-pinned-grid');
          for (const pin of pins) {
            const card = el('div', 'vp-pinned-item');
            const left = el('div', 'vp-pinned-left');
            const iconBox = el('div', 'vp-pinned-icon');
            iconBox.appendChild(createUiIconEl(pin.type === 'game' ? 'layers' : 'globe', { size: 15 }));
            const info = el('div', 'vp-pinned-info');
            info.append(
              el('div', 'vp-pinned-title', pin.title),
              el('div', 'vp-pinned-meta', pin.type === 'game' ? 'Pinned App' : 'Pinned Site')
            );
            left.append(iconBox, info);

            const launchBtn = el('button', 'vp-btn sm');
            launchBtn.type = 'button';
            launchBtn.append(el('span', '', 'Launch'), createUiIconEl('arrow-up-right', { size: 12 }));
            launchBtn.addEventListener('click', () => {
              clickSfx();
              socialService.joinActivityUrl(pin.url, pin.title, pin.type);
            });
            card.append(left, launchBtn);
            grid.appendChild(card);
          }
          pinSec.appendChild(grid);
        }
        stack.appendChild(pinSec);
      }

      // ── Two-Column Top Apps & Most Visited Sites ──────────────
      const twoCol = el('div', 'vp-two-col');

      // Activity Hub Column
      const gamesSec = el('section', 'vp-section');
      const gamesList = Object.values(stats.games || {})
        .filter(g => g && typeof g.title === 'string')
        .sort((a, b) => (b.seconds || 0) - (a.seconds || 0))
        .slice(0, 6);
      const gHead = el('div', 'vp-section-head');
      gHead.append(el('span', 'vp-section-title', 'Most Used Apps'), el('span', 'vp-section-sub vp-num', `${gamesList.length} tracked`));
      gamesSec.appendChild(gHead);

      if (gamesList.length === 0) {
        const empty = el('div', 'vp-empty-compact');
        const txt = el('div', 'vp-empty-compact-text');
        txt.append(
          el('div', 'vp-empty-compact-title', 'No apps logged yet'),
          el('div', 'vp-empty-compact-sub', isInspecting
            ? `@${profile.username} hasn’t logged app activity yet.`
            : 'Open an Activity Hub item to start recording active time automatically.')
        );
        empty.appendChild(txt);
        if (!isInspecting) {
          const launchGames = el('button', 'vp-btn sm', 'Open Activity Hub');
          launchGames.type = 'button';
          launchGames.addEventListener('click', () => {
            clickSfx();
            AppRegistry.launch('games');
          });
          empty.appendChild(launchGames);
        }
        gamesSec.appendChild(empty);
      } else {
        const maxSec = Math.max(1, gamesList[0].seconds || 1);
        gamesList.forEach((g, idx) => {
          const row = el('div', 'vp-rank-row');
          row.appendChild(el('span', 'vp-rank-idx vp-num', `#${idx + 1}`));
          const mainCol = el('div', 'vp-rank-main');
          mainCol.appendChild(el('div', 'vp-rank-title', g.title));
          const sess = Math.max(1, Number(g.sessions) || 1);
          mainCol.appendChild(el('div', 'vp-rank-meta', `${sess} ${sess === 1 ? 'session' : 'sessions'} · ${formatRelativeTime(g.lastPlayedAt)}`));
          const barTrack = el('div', 'vp-bar-track');
          const barFill = el('div', 'vp-bar-fill');
          barFill.style.width = `${Math.max(4, Math.round(((g.seconds || 0) / maxSec) * 100))}%`;
          barFill.style.background = profile.accentColor || 'var(--vp-accent)';
          barTrack.appendChild(barFill);
          mainCol.appendChild(barTrack);

          const rightCol = el('div', 'vp-rank-right');
          rightCol.appendChild(el('span', 'vp-duration vp-num', formatDuration(g.seconds || 0)));
          if (isSafeHttpUrl(g.url)) {
            const playBtn = el('button', 'vp-btn sm', 'Open');
            playBtn.type = 'button';
            playBtn.addEventListener('click', () => {
              clickSfx();
              socialService.joinActivityUrl(g.url, g.title, 'game');
            });
            rightCol.appendChild(playBtn);
          }
          row.append(mainCol, rightCol);
          gamesSec.appendChild(row);
        });
      }

      // Sites Column
      const sitesSec = el('section', 'vp-section');
      const hideSitesForVisitor = isInspecting && profile.privacy?.showSites === false;
      const sitesList = hideSitesForVisitor
        ? []
        : Object.values(stats.sites || {})
            .filter(s => s && typeof s.title === 'string')
            .sort((a, b) => (b.seconds || 0) - (a.seconds || 0))
            .slice(0, 6);
      const sHead = el('div', 'vp-section-head');
      sHead.append(
        el('span', 'vp-section-title', 'Most Visited Sites'),
        el('span', 'vp-section-sub vp-num', hideSitesForVisitor ? 'Private' : `${sitesList.length} tracked`)
      );
      sitesSec.appendChild(sHead);

      if (hideSitesForVisitor) {
        const empty = el('div', 'vp-empty-compact');
        const txt = el('div', 'vp-empty-compact-text');
        txt.append(
          el('div', 'vp-empty-compact-title', 'Sites hidden'),
          el('div', 'vp-empty-compact-sub', `@${profile.username} keeps their visited websites private.`)
        );
        empty.appendChild(txt);
        sitesSec.appendChild(empty);
      } else if (sitesList.length === 0) {
        const empty = el('div', 'vp-empty-compact');
        const txt = el('div', 'vp-empty-compact-text');
        txt.append(
          el('div', 'vp-empty-compact-title', 'No sites logged yet'),
          el('div', 'vp-empty-compact-sub', isInspecting
            ? `@${profile.username} hasn’t logged browser activity yet.`
            : 'Browse inside Vault Browser to see your top destinations.')
        );
        empty.appendChild(txt);
        if (!isInspecting) {
          const launchBrowser = el('button', 'vp-btn sm', 'Open Browser');
          launchBrowser.type = 'button';
          launchBrowser.addEventListener('click', () => {
            clickSfx();
            AppRegistry.launch('browser');
          });
          empty.appendChild(launchBrowser);
        }
        sitesSec.appendChild(empty);
      } else {
        const maxSec = Math.max(1, sitesList[0].seconds || 1);
        sitesList.forEach((s, idx) => {
          const row = el('div', 'vp-rank-row');
          row.appendChild(el('span', 'vp-rank-idx vp-num', `#${idx + 1}`));
          const mainCol = el('div', 'vp-rank-main');
          mainCol.appendChild(el('div', 'vp-rank-title', s.title || s.host));
          const visits = Math.max(1, Number(s.visits) || 1);
          mainCol.appendChild(el('div', 'vp-rank-meta', `${s.host || ''} · ${visits} ${visits === 1 ? 'visit' : 'visits'} · ${formatRelativeTime(s.lastVisitedAt)}`));
          const barTrack = el('div', 'vp-bar-track');
          const barFill = el('div', 'vp-bar-fill');
          barFill.style.width = `${Math.max(4, Math.round(((s.seconds || 0) / maxSec) * 100))}%`;
          barFill.style.background = profile.accentColor || 'var(--vp-accent)';
          barTrack.appendChild(barFill);
          mainCol.appendChild(barTrack);

          const rightCol = el('div', 'vp-rank-right');
          rightCol.appendChild(el('span', 'vp-duration vp-num', formatDuration(s.seconds || 0)));
          if (isSafeHttpUrl(s.url)) {
            const openBtn = el('button', 'vp-btn sm', 'Open');
            openBtn.type = 'button';
            openBtn.addEventListener('click', () => {
              clickSfx();
              socialService.joinActivityUrl(s.url, s.title || s.host, 'site');
            });
            rightCol.appendChild(openBtn);
          }
          row.append(mainCol, rightCol);
          sitesSec.appendChild(row);
        });
      }

      twoCol.append(gamesSec, sitesSec);
      stack.appendChild(twoCol);

      // ── Badges & Milestones Showcase ──────────────────────────
      const badgeSec = el('section', 'vp-section');
      const badges = computeBadges(profile, isInspecting ? 0 : state.socialSnap.friendsList.length, isVaultPlus);
      const earnedCount = badges.filter(b => b.earned).length;
      const visibleBadges = state.badgesFilter === 'unlocked' ? badges.filter(b => b.earned) : badges;

      const bHead = el('div', 'vp-section-head');
      bHead.appendChild(el('span', 'vp-section-title', 'Badges & Milestones'));
      const bRight = el('div', 'vp-section-head-right');
      bRight.appendChild(el('span', 'vp-section-sub vp-num', `${earnedCount} / ${badges.length} unlocked`));

      const bSeg = el('div', 'vp-seg-bar');
      for (const opt of [{ id: 'all', label: 'All' }, { id: 'unlocked', label: 'Unlocked' }]) {
        const btn = el('button', `vp-seg-btn${state.badgesFilter === opt.id ? ' active' : ''}`, opt.label);
        btn.type = 'button';
        btn.addEventListener('click', () => {
          clickSfx();
          state.badgesFilter = opt.id;
          render();
        });
        bSeg.appendChild(btn);
      }
      bRight.appendChild(bSeg);
      bHead.appendChild(bRight);
      badgeSec.appendChild(bHead);

      if (visibleBadges.length === 0) {
        const empty = el('div', 'vp-empty-compact');
        const txt = el('div', 'vp-empty-compact-text');
        txt.append(
          el('div', 'vp-empty-compact-title', 'No unlocked milestones yet'),
          el('div', 'vp-empty-compact-sub', 'Log 5 minutes of active session time to earn your First Steps badge.')
        );
        empty.appendChild(txt);
        badgeSec.appendChild(empty);
      } else {
        const bGrid = el('div', 'vp-badges-grid');
        for (const b of visibleBadges) {
          const cell = el('div', `vp-badge-cell${b.earned ? '' : ' locked'}`);
          const top = el('div', 'vp-badge-top');
          const bIconWrap = el('span', 'vp-badge-icon');
          if (b.icon === 'crown-gold') {
            bIconWrap.appendChild(createCrownEl({ size: 16 }));
          } else {
            bIconWrap.appendChild(createUiIconEl(b.icon, {
              size: 16,
              color: b.earned ? (profile.accentColor || '#a78bfa') : '#71717a'
            }));
          }
          top.append(bIconWrap, el('span', 'vp-badge-name', b.name));
          cell.appendChild(top);
          cell.appendChild(el('div', 'vp-badge-desc', b.description));

          const progRow = el('div', 'vp-badge-prog vp-num');
          progRow.append(el('span', '', b.progressText), el('span', '', `${b.progressPct}%`));
          cell.appendChild(progRow);

          const track = el('div', 'vp-bar-track');
          const fill = el('div', 'vp-bar-fill');
          fill.style.width = `${b.progressPct}%`;
          fill.style.background = b.isGold ? '#f59e0b' : (b.earned ? (profile.accentColor || '#8b5cf6') : '#64748b');
          track.appendChild(fill);
          cell.appendChild(track);
          bGrid.appendChild(cell);
        }
        badgeSec.appendChild(bGrid);
      }
      stack.appendChild(badgeSec);
    };
