import socialService, { formatDuration } from '../../services/SocialService.js';
import { createAvatarEl } from '../../ui/IconRegistry.js';
import { clickSfx, el, createVaultPlusCrown } from './helpers.js';

export function renderLeaderboardView(ctx) {
  const { state, stack, openSignIn, inspectUserByUid, render } = ctx;
      if (!state.socialSnap.isLoggedIn) {
        const sec = el('section', 'vp-section');
        const empty = el('div', 'vp-empty-center');
        empty.appendChild(el('div', 'vp-section-title', 'Weekly Friends Leaderboard'));
        empty.appendChild(el('p', '', 'Sign in and add friends to compare active weekly hours and daily streaks.'));
        const btn = el('button', 'vp-btn primary', 'Sign In');
        btn.type = 'button';
        btn.addEventListener('click', openSignIn);
        empty.appendChild(btn);
        sec.appendChild(empty);
        stack.appendChild(sec);
        return;
      }

      const lb = socialService.getWeeklyLeaderboard();
      const myRow = lb.rows.find(r => r.isSelf);
      const topSec = Math.max(1, lb.rows[0]?.weeklySeconds || 1);

      // Week Summary Strip
      const summary = el('div', 'vp-lb-summary');
      const sLeft = el('div');
      sLeft.append(
        el('div', 'vp-section-title', `Week of ${lb.weekRangeLabel}`),
        el('div', 'vp-section-sub', 'Active focused time across mutual friends · Resets Mondays')
      );
      summary.appendChild(sLeft);
      if (myRow) {
        summary.appendChild(el('div', 'vp-section-title vp-num', `Your Rank #${myRow.rank} · ${formatDuration(myRow.weeklySeconds)}`));
      }
      stack.appendChild(summary);

      // Top 3 Podium Cards (ordered 2nd - 1st - 3rd when 3+ players exist)
      const topThree = lb.rows.slice(0, 3);
      if (topThree.length > 0) {
        const podium = el('div', 'vp-podium-grid');
        const ordered = topThree.length === 3 ? [topThree[1], topThree[0], topThree[2]] : topThree;

        for (const row of ordered) {
          const card = el('div', `vp-podium-card rank-${row.rank}`);
          card.addEventListener('click', () => {
            clickSfx();
            if (row.isSelf) {
              state.inspectedData = null;
              state.activeTab = 'profile';
              render();
            } else {
              inspectUserByUid(row.uid, row.username);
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
          pName.appendChild(el('span', '', row.isSelf ? `${row.displayName} (You)` : row.displayName));
          if (row.isVaultPlus) pName.appendChild(createVaultPlusCrown());
          card.appendChild(pName);

          card.appendChild(el('div', 'vp-podium-sub', `@${row.username} · ${row.currentStreak}d streak`));
          card.appendChild(el('div', 'vp-podium-hours vp-num', formatDuration(row.weeklySeconds)));
          card.appendChild(el('div', 'vp-podium-sub', row.topItem || 'No tracked activity yet'));
          podium.appendChild(card);
        }
        stack.appendChild(podium);
      }

      // Full High-Density Ranked Table
      const sec = el('section', 'vp-section');
      const head = el('div', 'vp-section-head');
      head.append(
        el('span', 'vp-section-title', 'Full Standings'),
        el('span', 'vp-section-sub vp-num', `${lb.rows.length} ${lb.rows.length === 1 ? 'member' : 'members'}`)
      );
      sec.appendChild(head);

      const table = el('table', 'vp-table');
      const thead = el('thead');
      const hr = el('tr');
      ['Rank', 'Member', 'Top App / Site', 'Activity', 'Streak', 'This Week'].forEach((label, i) => {
        const th = el('th', '', label);
        if (i >= 4) th.style.textAlign = 'right';
        hr.appendChild(th);
      });
      thead.appendChild(hr);
      table.appendChild(thead);

      const tbody = el('tbody');
      for (const row of lb.rows) {
        const tr = el('tr', row.isSelf ? 'is-self' : '');
        tr.addEventListener('click', () => {
          clickSfx();
          if (row.isSelf) {
            state.inspectedData = null;
            state.activeTab = 'profile';
            render();
          } else {
            inspectUserByUid(row.uid, row.username);
          }
        });

        const tdRank = el('td');
        const rClass = row.rank === 1 ? 'r1' : (row.rank === 2 ? 'r2' : (row.rank === 3 ? 'r3' : ''));
        tdRank.appendChild(el('span', `vp-rank-medal vp-num ${rClass}`, `#${row.rank}`));

        const tdPlayer = el('td');
        const pWrap = el('div', 'vp-friend-left');
        const lbAv = el('div', 'vp-avatar-sm');
        const lbStatus = row.online ? (row.presence?.state === 'playing' ? 'playing' : 'online') : null;
        lbAv.appendChild(createAvatarEl(row.avatar || 'av_cipher', {
          size: 34,
          frame: row.avatarFrame || 'none',
          status: lbStatus
        }));
        pWrap.appendChild(lbAv);

        const pInfo = el('div', 'vp-friend-info');
        const pName = el('div', 'vp-friend-name');
        pName.appendChild(el('span', '', row.isSelf ? `${row.displayName} (You)` : row.displayName));
        pName.appendChild(el('span', 'vp-handle-text', `@${row.username}`));
        if (row.isVaultPlus) pName.appendChild(createVaultPlusCrown());
        pInfo.appendChild(pName);

        const pSub = el('div', 'vp-friend-act');
        if (row.online && row.presence?.state === 'playing') {
          pSub.append(el('span', 'vp-dot playing'), el('span', '', `Using ${row.presence.title}`));
        } else if (row.online && row.presence?.state === 'browsing') {
          pSub.append(el('span', 'vp-dot online'), el('span', '', `Browsing ${row.presence.title}`));
        } else {
          pSub.appendChild(el('span', '', `All-time ${formatDuration(row.totalSeconds)}`));
        }
        pInfo.appendChild(pSub);
        pWrap.appendChild(pInfo);
        tdPlayer.appendChild(pWrap);

        const tdTop = el('td', '', row.topItem || '—');

        const tdBar = el('td');
        tdBar.style.width = '110px';
        const track = el('div', 'vp-bar-track');
        const fill = el('div', 'vp-bar-fill');
        const pct = row.weeklySeconds > 0 ? Math.max(6, Math.round((row.weeklySeconds / topSec) * 100)) : 0;
        fill.style.width = `${pct}%`;
        track.appendChild(fill);
        tdBar.appendChild(track);

        const tdStreak = el('td', 'vp-num', `${row.currentStreak}d`);
        tdStreak.style.textAlign = 'right';

        const tdWeek = el('td', 'vp-num', formatDuration(row.weeklySeconds));
        tdWeek.style.textAlign = 'right';
        tdWeek.style.fontWeight = '700';

        tr.append(tdRank, tdPlayer, tdTop, tdBar, tdStreak, tdWeek);
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      sec.appendChild(table);
      stack.appendChild(sec);
    };

