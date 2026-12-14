import notificationManager from '../../core/NotificationManager.js';
import socialService, {
  formatDuration,
  applyBannerToElement,
  resolveNameStyleClass,
  resolveCardEffectClass,
  resolveTitleLabel,
} from '../../services/SocialService.js';
import { createAvatarEl, createUiIconEl } from '../../ui/IconRegistry.js';
import { UI } from '../../ui/uiPrimitives.js';
import {
  clickSfx,
  el,
  createVaultPlusCrown,
  createTagPillsEl,
  createLevelBadgeEl,
  createReigningChampBadge,
} from './helpers.js';

let _hoverCardEl = null;
let _hoverHideTimer = 0;
let _outsideCleanup = null;

function removeHoverCard() {
  window.clearTimeout(_hoverHideTimer);
  if (_outsideCleanup) {
    _outsideCleanup();
    _outsideCleanup = null;
  }
  if (_hoverCardEl) {
    _hoverCardEl.remove();
    _hoverCardEl = null;
  }
}

function scheduleHideHoverCard() {
  window.clearTimeout(_hoverHideTimer);
  _hoverHideTimer = window.setTimeout(removeHoverCard, 180);
}

function showMiniProfileCard(anchorEl, row, ctx, { pinned = false } = {}) {
  window.clearTimeout(_hoverHideTimer);
  removeHoverCard();

  const card = document.createElement('div');
  const fxCls = resolveCardEffectClass(row.cardEffect, row.rewards);
  card.className = `fixed z-[9500] w-[min(300px,calc(100vw-24px))] rounded-[13px] overflow-hidden ${UI.popover} text-[var(--vault-text-primary,#f4f4f7)] font-[var(--vault-font-sans,system-ui,sans-serif)] pointer-events-auto ${fxCls}`;
  card.style.setProperty('--vp-accent', row.accentColor || '#8b5cf6');
  card.addEventListener('click', (e) => e.stopPropagation());

  if (!pinned) {
    card.addEventListener('pointerenter', () => window.clearTimeout(_hoverHideTimer));
    card.addEventListener('pointerleave', scheduleHideHoverCard);
  }

  // Banner
  const banner = document.createElement('div');
  banner.className = 'relative h-[66px] bg-cover bg-center border-0 border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.1))]';
  applyBannerToElement(banner, row.banner || 'nebula');
  const scrim = document.createElement('div');
  scrim.className = 'absolute inset-0 [background:linear-gradient(to_top,rgba(12,13,20,0.78),rgba(12,13,20,0.12))]';
  banner.appendChild(scrim);
  if (pinned) {
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close preview');
    closeBtn.className = 'appearance-none absolute top-2 right-2 z-[3] w-7 h-7 rounded-full bg-black/55 hover:bg-black/75 text-white/90 text-[12px] border border-solid border-white/20 flex items-center justify-center cursor-pointer';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      removeHoverCard();
    });
    banner.appendChild(closeBtn);
  }
  card.appendChild(banner);

  // Body
  const body = document.createElement('div');
  body.className = 'p-3 pt-0 flex flex-col gap-2';

  const topRow = document.createElement('div');
  topRow.className = 'flex items-end justify-between gap-2';
  const avAnchor = document.createElement('div');
  avAnchor.className = '-mt-7 relative z-[2] rounded-[14px] p-[3px] bg-[var(--vault-surface-elevated,#11121b)] shadow-lg';
  const status = row.online ? (row.presence?.state === 'playing' ? 'playing' : 'online') : null;
  avAnchor.appendChild(createAvatarEl(row.avatar || 'av_cipher', {
    size: 48,
    frame: row.avatarFrame || 'none',
    status,
  }));
  topRow.appendChild(avAnchor);
  topRow.appendChild(createLevelBadgeEl(row.xp || 0, row.rebirths || 0));
  body.appendChild(topRow);

  // Identity
  const idBlock = document.createElement('div');
  idBlock.className = 'flex flex-col gap-0.5 min-w-0';
  const nameLine = document.createElement('div');
  nameLine.className = 'flex items-center gap-1.5 flex-wrap';
  const nameSpan = document.createElement('span');
  const nameStyleCls = resolveNameStyleClass(row.nameColor, row.rewards);
  nameSpan.className = `text-[14px] font-bold truncate ${nameStyleCls}`;
  nameSpan.textContent = row.displayName || row.username;
  nameLine.appendChild(nameSpan);
  if (row.isVaultPlus) nameLine.appendChild(createVaultPlusCrown());
  idBlock.appendChild(nameLine);

  const subLine = document.createElement('div');
  subLine.className = 'text-[11px] text-[var(--vault-text-muted,#9696ac)] flex items-center gap-1.5 flex-wrap';
  const titleLabel = resolveTitleLabel(row.title);
  subLine.textContent = titleLabel ? `@${row.username} · ${titleLabel}` : `@${row.username}`;
  idBlock.appendChild(subLine);

  const pillsWrap = document.createElement('div');
  pillsWrap.className = 'flex items-center gap-1 flex-wrap pt-0.5';
  if (row.isReigningChamp) pillsWrap.appendChild(createReigningChampBadge());
  const tagEl = createTagPillsEl(row.tags, row.crewTag);
  if (tagEl.childNodes.length) pillsWrap.appendChild(tagEl);
  if (pillsWrap.childNodes.length) idBlock.appendChild(pillsWrap);

  body.appendChild(idBlock);

  // Stats grid
  const statsGrid = document.createElement('div');
  statsGrid.className = 'grid grid-cols-3 gap-1.5 p-2 rounded-[9px] bg-[var(--vault-surface-raised,rgba(255,255,255,0.04))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.07))] text-center';
  [
    ['This Week', formatDuration(row.weeklySeconds)],
    ['All-Time', formatDuration(row.totalSeconds)],
    ['Streak', `${row.currentStreak}d`],
  ].forEach(([lbl, val]) => {
    const cell = document.createElement('div');
    const v = document.createElement('div');
    v.className = 'text-[12px] font-bold font-mono text-[var(--vault-text-primary,#f4f4f7)]';
    v.textContent = val;
    const l = document.createElement('div');
    l.className = 'text-[10px] text-[var(--vault-text-muted,#9696ac)]';
    l.textContent = lbl;
    cell.append(v, l);
    statsGrid.appendChild(cell);
  });
  body.appendChild(statsGrid);

  // Actions (respecting privacy)
  const actions = document.createElement('div');
  actions.className = 'flex items-center gap-1.5 pt-0.5';

  if (row.isSelf) {
    const selfBtn = el('button', 'vp-btn sm flex-1', 'View My Profile');
    selfBtn.type = 'button';
    selfBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      removeHoverCard();
      ctx.state.inspectedData = null;
      ctx.state.activeTab = 'profile';
      ctx.render();
    });
    actions.appendChild(selfBtn);
  } else {
    const isFriend = Boolean(row.isFriend || ctx.state.socialSnap.friends?.[row.uid]);
    if (isFriend) {
      const friendTag = document.createElement('span');
      friendTag.className = 'flex-1 text-center text-[11px] font-semibold text-emerald-300 py-1 px-2 rounded-lg bg-emerald-500/15 border border-solid border-emerald-400/30';
      friendTag.textContent = 'Friends ✓';
      actions.appendChild(friendTag);
    } else {
      const addBtn = el('button', 'vp-btn primary sm flex-1', 'Add Friend');
      addBtn.type = 'button';
      addBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        clickSfx();
        addBtn.disabled = true;
        addBtn.textContent = 'Sending...';
        try {
          const res = await socialService.sendFriendRequestByUsername(row.username);
          addBtn.textContent = res.status === 'accepted' ? 'Friends ✓' : 'Request Sent';
          notificationManager.notify({
            title: 'Friend Request',
            message: res.status === 'accepted'
              ? `You and @${row.username} are now friends!`
              : `Sent friend request to @${row.username}.`,
            type: 'success',
          });
        } catch (err) {
          addBtn.disabled = false;
          addBtn.textContent = 'Add Friend';
          notificationManager.notify({ title: 'Could not add friend', message: err?.message || 'Try again.', type: 'warning' });
        }
      });
      actions.appendChild(addBtn);
    }

    const canInspect = isFriend || row.profileVisibility === 'public' || ctx.state.socialSnap.myIsAdmin;
    if (canInspect) {
      const viewBtn = el('button', 'vp-btn sm', 'Profile');
      viewBtn.type = 'button';
      viewBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        removeHoverCard();
        ctx.inspectUserByUid(row.uid, row.username);
      });
      actions.appendChild(viewBtn);
    }
  }

  body.appendChild(actions);
  card.appendChild(body);
  document.body.appendChild(card);
  _hoverCardEl = card;

  // Position cleanly near anchor without clipping off viewport
  const rect = anchorEl.getBoundingClientRect();
  const cardRect = card.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let left = vw < 520 ? Math.max(12, (vw - cardRect.width) / 2) : rect.left + 12;
  let top = rect.bottom + 8;
  if (left + cardRect.width > vw - 12) {
    left = Math.max(12, vw - cardRect.width - 12);
  }
  if (top + cardRect.height > vh - 16) {
    top = Math.max(16, rect.top - cardRect.height - 8);
  }
  if (top + cardRect.height > vh - 16) {
    top = Math.max(16, Math.round((vh - cardRect.height) / 2));
  }
  card.style.left = `${Math.round(left)}px`;
  card.style.top = `${Math.round(top)}px`;

  const onOutside = (ev) => {
    if (_hoverCardEl && !_hoverCardEl.contains(ev.target) && !anchorEl.contains(ev.target)) {
      removeHoverCard();
    }
  };
  const onEsc = (ev) => {
    if (ev.key === 'Escape') removeHoverCard();
  };
  window.setTimeout(() => {
    if (_hoverCardEl !== card) return;
    document.addEventListener('pointerdown', onOutside, true);
    document.addEventListener('keydown', onEsc);
    _outsideCleanup = () => {
      document.removeEventListener('pointerdown', onOutside, true);
      document.removeEventListener('keydown', onEsc);
    };
  }, 0);
}

function attachHoverPreview(targetEl, row, ctx) {
  let enterTimer = 0;
  targetEl.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'touch') return;
    window.clearTimeout(enterTimer);
    enterTimer = window.setTimeout(() => showMiniProfileCard(targetEl, row, ctx, { pinned: false }), 140);
  });
  targetEl.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'touch') return;
    window.clearTimeout(enterTimer);
    scheduleHideHoverCard();
  });
}

export function renderLeaderboardView(ctx) {
  const { state, stack, openSignIn, inspectUserByUid, render } = ctx;
  removeHoverCard();

  if (!state.socialSnap.isLoggedIn) {
    const sec = el('section', 'vp-section');
    const empty = el('div', 'vp-empty-center');
    empty.appendChild(el('div', 'vp-section-title', 'Weekly Global Leaderboard'));
    empty.appendChild(el('p', '', 'Sign in to compete in the site-wide weekly Top 10, earn evolving Top 5 & Champion cosmetics, and level up to Lv. 50 Rebirth.'));
    const btn = el('button', 'vp-btn primary', 'Sign In');
    btn.type = 'button';
    btn.addEventListener('click', openSignIn);
    empty.appendChild(btn);
    sec.appendChild(empty);
    stack.appendChild(sec);
    return;
  }

  if (!state.lbScope) state.lbScope = 'global'; // 'global' | 'friends'

  // Trigger fresh global leaderboard fetch when switching to global or if stale (>25s)
  if (
    state.lbScope === 'global' &&
    !state.globalLbLoading &&
    (!state.globalLbData || Date.now() - (state.globalLbFetchedAt || 0) > 25_000)
  ) {
    state.globalLbLoading = true;
    socialService.fetchGlobalWeeklyLeaderboard().then((data) => {
      state.globalLbData = data;
      state.globalLbFetchedAt = Date.now();
      state.globalLbLoading = false;
      if (state.activeTab === 'leaderboard') render();
    }).catch(() => {
      state.globalLbLoading = false;
    });
  }

  const isGlobal = state.lbScope === 'global';
  const friendsLb = socialService.getWeeklyLeaderboard();
  const globalLb = state.globalLbData;
  const optedIn = state.socialSnap.myProfile?.privacy?.showOnLeaderboard !== false;

  // Top Bar: Scope Toggle + Week Summary
  const summary = el('div', 'vp-lb-summary');
  const sLeft = el('div', 'flex flex-col gap-1');
  sLeft.append(
    el('div', 'vp-section-title', `Week of ${friendsLb.weekRangeLabel}`),
    el('div', 'vp-section-sub', isGlobal
      ? 'Site-wide Top 10 active seconds · Auto-claims Top 5 & Top 10 rewards every Monday'
      : 'Active focused time across mutual friends · Resets Mondays')
  );

  const sRight = el('div', 'flex items-center gap-2 flex-wrap');
  const seg = el('div', 'vp-seg-bar');
  [
    { id: 'global', label: 'Global Top 10' },
    { id: 'friends', label: 'Friends' },
  ].forEach((tab) => {
    const b = el('button', `vp-seg-btn${state.lbScope === tab.id ? ' active' : ''}`, tab.label);
    b.type = 'button';
    b.addEventListener('click', () => {
      clickSfx();
      state.lbScope = tab.id;
      render();
    });
    seg.appendChild(b);
  });
  sRight.appendChild(seg);

  if (isGlobal) {
    const refreshBtn = el('button', 'vp-btn sm', state.globalLbLoading ? 'Loading...' : 'Refresh');
    refreshBtn.type = 'button';
    refreshBtn.disabled = Boolean(state.globalLbLoading);
    refreshBtn.addEventListener('click', () => {
      clickSfx();
      state.globalLbFetchedAt = 0;
      render();
    });
    sRight.appendChild(refreshBtn);

    if (state.socialSnap.myIsAdmin) {
      const syncBtn = el('button', 'vp-btn primary sm', state.adminSyncingLb ? 'Syncing...' : 'Sync All Accounts');
      syncBtn.type = 'button';
      syncBtn.disabled = Boolean(state.adminSyncingLb);
      syncBtn.title = 'Admin: populate this week\'s global leaderboard from all existing opted-in profiles';
      syncBtn.addEventListener('click', async () => {
        clickSfx();
        state.adminSyncingLb = true;
        render();
        try {
          const count = await socialService.adminBackfillGlobalLeaderboard();
          notificationManager.notify({
            title: 'Global Leaderboard Synced',
            message: `Populated ${count} opted-in accounts onto this week's board.`,
            type: 'success',
          });
          state.globalLbFetchedAt = 0;
        } catch (err) {
          notificationManager.notify({
            title: 'Sync Failed',
            message: err?.message || 'Make sure the updated database.rules.json is published in Firebase Console.',
            type: 'error',
          });
        } finally {
          state.adminSyncingLb = false;
          render();
        }
      });
      sRight.appendChild(syncBtn);
    }
  }
  summary.append(sLeft, sRight);
  stack.appendChild(summary);

  // Opt-out banner if user chose to hide themselves from the global board
  if (isGlobal && !optedIn) {
    const notice = el('div', 'vp-banner-notice');
    const nText = el('div');
    nText.append(
      el('div', 'vp-section-title', 'You are hidden from the Global Leaderboard'),
      el('div', 'vp-section-sub', 'Opt back in to appear in the Top 10 and earn weekly Champion, Top 5, and Top 10 cosmetics.')
    );
    const optInBtn = el('button', 'vp-btn primary sm', 'Opt In');
    optInBtn.type = 'button';
    optInBtn.addEventListener('click', async () => {
      clickSfx();
      optInBtn.disabled = true;
      await socialService.updateMyProfile({
        privacy: { ...(state.socialSnap.myProfile?.privacy || {}), showOnLeaderboard: true }
      });
      state.globalLbFetchedAt = 0;
      render();
    });
    notice.append(nText, optInBtn);
    stack.appendChild(notice);
  }

  // Reward Tiers info strip
  if (isGlobal) {
    const strip = document.createElement('div');
    strip.className = 'vp-rewards-strip flex items-center gap-1.5 overflow-x-auto sm:flex-wrap px-3.5 py-2 rounded-[10px] border border-solid border-[var(--vp-border)] bg-[var(--vp-surface)] text-[11px] text-[var(--vp-muted)]';
    const label = document.createElement('span');
    label.className = 'inline-flex items-center gap-1 font-semibold text-[var(--vp-text)] whitespace-nowrap shrink-0';
    label.append(createUiIconEl('trophy', { size: 13 }), document.createTextNode('Weekly Rewards:'));
    strip.appendChild(label);
    const tiers = [
      { text: '#1 Reigning Crown + 500 XP', cls: 'bg-yellow-500/15 text-yellow-300 in-data-[theme=light]:text-amber-700 border-yellow-400/35' },
      { text: '#2 +350 XP', cls: 'bg-slate-400/15 text-slate-300 in-data-[theme=light]:text-slate-700 border-slate-400/30' },
      { text: '#3 +250 XP', cls: 'bg-amber-600/15 text-amber-300 in-data-[theme=light]:text-amber-800 border-amber-500/35' },
      { text: '#4-#5 Evolving Top 5', cls: 'bg-violet-500/15 text-violet-300 in-data-[theme=light]:text-violet-700 border-violet-400/30' },
      { text: '#6-#10 Top 10 Badge', cls: 'bg-cyan-500/15 text-cyan-300 in-data-[theme=light]:text-cyan-700 border-cyan-400/30' },
    ];
    for (const t of tiers) {
      const chip = document.createElement('span');
      chip.className = `whitespace-nowrap shrink-0 px-2 py-0.5 rounded border border-solid font-medium ${t.cls}`;
      chip.textContent = t.text;
      strip.appendChild(chip);
    }
    stack.appendChild(strip);
  }

  const displayRows = isGlobal ? (globalLb?.top10 || []) : friendsLb.rows.slice(0, 10);
  const selfRow = isGlobal ? globalLb?.selfRow : friendsLb.rows.find((r) => r.isSelf);
  const showEleventhRow = Boolean(selfRow && selfRow.rank > 10);
  const topSec = Math.max(1, displayRows[0]?.weeklySeconds || 1);

  if (isGlobal && state.globalLbLoading && displayRows.length === 0) {
    const sec = el('section', 'vp-section');
    sec.appendChild(el('div', 'vp-empty-center', 'Loading Global Top 10...'));
    stack.appendChild(sec);
    return;
  }

  // Top 3 Podium Cards
  const topThree = displayRows.slice(0, 3);
  if (topThree.length > 0) {
    const podium = el('div', 'vp-podium-grid');
    const ordered = topThree.length === 3 ? [topThree[1], topThree[0], topThree[2]] : topThree;

    for (const row of ordered) {
      const fxCls = resolveCardEffectClass(row.cardEffect, row.rewards);
      const card = el('div', `vp-podium-card rank-${row.rank}`);
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', `Inspect ${row.displayName || row.username}, rank ${row.rank}`);
      if (fxCls) card.classList.add(fxCls);
      attachHoverPreview(card, row, ctx);
      const activatePodium = (e) => {
        if (e) e.stopPropagation();
        clickSfx();
        if (row.isSelf) {
          removeHoverCard();
          state.inspectedData = null;
          state.activeTab = 'profile';
          render();
        } else if (window.matchMedia?.('(pointer: coarse)').matches) {
          showMiniProfileCard(card, row, ctx, { pinned: true });
        } else if (row.isFriend || row.profileVisibility === 'public' || state.socialSnap.myIsAdmin) {
          removeHoverCard();
          inspectUserByUid(row.uid, row.username);
        } else {
          showMiniProfileCard(card, row, ctx, { pinned: true });
        }
      };
      card.addEventListener('click', activatePodium);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activatePodium();
        }
      });

      const rankLabels = { 1: '1st Place', 2: '2nd Place', 3: '3rd Place' };
      card.appendChild(el('div', `vp-podium-rank vp-num r${row.rank}`, rankLabels[row.rank] || `#${row.rank}`));

      const status = row.online ? (row.presence?.state === 'playing' ? 'playing' : 'online') : null;
      card.appendChild(createAvatarEl(row.avatar || 'av_cipher', {
        size: row.rank === 1 ? 58 : 48,
        frame: row.avatarFrame || 'none',
        status
      }));

      const pName = el('div', 'vp-podium-name');
      const nameSpan = document.createElement('span');
      const nameCls = resolveNameStyleClass(row.nameColor, row.rewards);
      if (nameCls) nameSpan.className = nameCls;
      nameSpan.textContent = row.isSelf ? `${row.displayName} (You)` : row.displayName;
      pName.appendChild(nameSpan);
      if (row.isVaultPlus) pName.appendChild(createVaultPlusCrown());
      card.appendChild(pName);

      if (row.isReigningChamp) card.appendChild(createReigningChampBadge());
      const tagPills = createTagPillsEl(row.tags, row.crewTag);
      if (tagPills.childNodes.length) card.appendChild(tagPills);

      card.appendChild(el('div', 'vp-podium-sub', `@${row.username} · ${row.currentStreak}d streak`));
      card.appendChild(el('div', 'vp-podium-hours vp-num', formatDuration(row.weeklySeconds)));
      card.appendChild(el('div', 'vp-podium-sub', row.topItem || 'No tracked activity yet'));
      podium.appendChild(card);
    }
    stack.appendChild(podium);
  }

  // Ranked Standings Table (Top 10 + 11th Self Row if outside Top 10)
  const sec = el('section', 'vp-section');
  const head = el('div', 'vp-section-head');
  const totalCount = isGlobal ? (globalLb?.totalPlayers || displayRows.length) : friendsLb.rows.length;
  head.append(
    el('span', 'vp-section-title', isGlobal ? 'Global Top 10 Standings' : 'Friends Standings'),
    el('span', 'vp-section-sub vp-num', `${totalCount} ${totalCount === 1 ? 'player' : 'players'} · Tap or hover to preview`)
  );
  sec.appendChild(head);

  if (displayRows.length === 0) {
    sec.appendChild(el('div', 'vp-empty-center', 'No opted-in players on this week\'s board yet. Spend a few seconds active to claim #1!'));
    stack.appendChild(sec);
    return;
  }

  const tableWrap = el('div', 'vp-table-wrap overflow-x-auto');
  const table = el('table', 'vp-table');
  const thead = el('thead');
  const hr = el('tr');
  [
    { label: 'Rank', hideMobile: false },
    { label: 'Player', hideMobile: false },
    { label: 'Top App / Site', hideMobile: true },
    { label: 'Activity', hideMobile: true },
    { label: 'Streak', hideMobile: false, right: true },
    { label: 'This Week', hideMobile: false, right: true },
  ].forEach((col) => {
    const th = el('th', col.hideMobile ? 'vp-col-hide-mobile' : '', col.label);
    if (col.right) th.style.textAlign = 'right';
    hr.appendChild(th);
  });
  thead.appendChild(hr);
  table.appendChild(thead);

  const tbody = el('tbody');

  const appendRow = (row, isPinnedEleventh = false) => {
    const tr = el('tr', row.isSelf ? 'is-self' : '');
    tr.setAttribute('tabindex', '0');
    tr.setAttribute('role', 'button');
    tr.setAttribute('aria-label', `Inspect ${row.displayName || row.username}, rank ${row.rank}`);
    if (isPinnedEleventh) {
      tr.style.borderTop = '2px dashed rgba(139, 92, 246, 0.45)';
    }
    const activateRow = (e) => {
      if (e) e.stopPropagation();
      clickSfx();
      if (row.isSelf) {
        removeHoverCard();
        state.inspectedData = null;
        state.activeTab = 'profile';
        render();
      } else if (window.matchMedia?.('(pointer: coarse)').matches) {
        showMiniProfileCard(tr, row, ctx, { pinned: true });
      } else if (row.isFriend || row.profileVisibility === 'public' || state.socialSnap.myIsAdmin) {
        removeHoverCard();
        inspectUserByUid(row.uid, row.username);
      } else {
        showMiniProfileCard(tr, row, ctx, { pinned: true });
      }
    };
    tr.addEventListener('click', activateRow);
    tr.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activateRow();
      }
    });

    const tdRank = el('td');
    const rClass = row.rank === 1 ? 'r1' : (row.rank === 2 ? 'r2' : (row.rank === 3 ? 'r3' : ''));
    tdRank.appendChild(el('span', `vp-rank-medal vp-num ${rClass}`, `#${row.rank}`));

    const tdPlayer = el('td');
    const pWrap = el('div', 'vp-friend-left');
    attachHoverPreview(pWrap, row, ctx);

    const lbAv = el('div', 'vp-avatar-sm');
    const status = row.online ? (row.presence?.state === 'playing' ? 'playing' : 'online') : null;
    lbAv.appendChild(createAvatarEl(row.avatar || 'av_cipher', {
      size: 32,
      frame: row.avatarFrame || 'none',
      status
    }));
    lbAv.addEventListener('click', (e) => {
      e.stopPropagation();
      clickSfx();
      showMiniProfileCard(lbAv, row, ctx, { pinned: true });
    });
    pWrap.appendChild(lbAv);

    const pInfo = el('div', 'vp-friend-info');
    const pName = el('div', 'vp-friend-name');
    const nameSpan = document.createElement('span');
    const nameCls = resolveNameStyleClass(row.nameColor, row.rewards);
    if (nameCls) nameSpan.className = nameCls;
    nameSpan.textContent = row.isSelf ? `${row.displayName} (You)` : row.displayName;
    pName.appendChild(nameSpan);
    pName.appendChild(createLevelBadgeEl(row.xp || 0, row.rebirths || 0));
    if (row.isReigningChamp) pName.appendChild(createReigningChampBadge());
    if (row.isVaultPlus) pName.appendChild(createVaultPlusCrown());
    const tagPills = createTagPillsEl(row.tags, row.crewTag, 1);
    if (tagPills.childNodes.length) pName.appendChild(tagPills);

    const pSub = el('div', 'vp-friend-act');
    const titleLabel = resolveTitleLabel(row.title);
    pSub.appendChild(el('span', '', titleLabel ? `@${row.username} · ${titleLabel}` : `@${row.username}`));
    pSub.appendChild(el('span', 'vp-col-hide-mobile', `All-time ${formatDuration(row.totalSeconds)}`));
    pInfo.append(pName, pSub);
    pWrap.appendChild(pInfo);
    tdPlayer.appendChild(pWrap);

    const tdTop = el('td', 'vp-col-hide-mobile', row.topItem || '-');

    const tdBar = el('td', 'vp-col-hide-mobile');
    const barWrap = el('div', 'vp-lb-bar');
    const track = el('div', 'vp-bar-track');
    const fill = el('div', 'vp-bar-fill');
    const pct = row.weeklySeconds > 0 ? Math.max(6, Math.round((row.weeklySeconds / topSec) * 100)) : 0;
    fill.style.width = `${pct}%`;
    track.appendChild(fill);
    barWrap.appendChild(track);
    tdBar.appendChild(barWrap);

    const tdStreak = el('td', 'vp-num', `${row.currentStreak}d`);
    tdStreak.style.textAlign = 'right';

    const tdWeek = el('td', 'vp-num', formatDuration(row.weeklySeconds));
    tdWeek.style.textAlign = 'right';
    tdWeek.style.fontWeight = '700';

    tr.append(tdRank, tdPlayer, tdTop, tdBar, tdStreak, tdWeek);
    tbody.appendChild(tr);
  };

  for (const row of displayRows) {
    appendRow(row, false);
  }
  if (showEleventhRow) {
    appendRow(selfRow, true);
  }

  table.appendChild(tbody);
  tableWrap.appendChild(table);
  sec.appendChild(tableWrap);
  stack.appendChild(sec);
}
