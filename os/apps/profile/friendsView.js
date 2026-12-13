import AppRegistry from '../../core/AppRegistry.js';
import notificationManager from '../../core/NotificationManager.js';
import socialService, {
  isSafeHttpUrl,
  formatElapsed,
  formatRelativeTime,
} from '../../services/SocialService.js';
import { createAvatarEl, createUiIconEl } from '../../ui/IconRegistry.js';
import { clickSfx, el, createVaultPlusCrown } from './helpers.js';

export function renderFriendsView(ctx) {
  const { state, stack, openSignIn, inspectUserByUid, render } = ctx;
      if (!state.socialSnap.isLoggedIn) {
        const sec = el('section', 'vp-section');
        const empty = el('div', 'vp-empty-center');
        empty.appendChild(el('div', 'vp-section-title', 'Sign in to connect with friends'));
        empty.appendChild(el('p', '', 'Add mutual friends by @username, see their live activity in real time, join in one click, and exchange waves or invites.'));
        const btn = el('button', 'vp-btn primary', 'Sign In');
        btn.type = 'button';
        btn.addEventListener('click', openSignIn);
        empty.appendChild(btn);
        sec.appendChild(empty);
        stack.appendChild(sec);
        return;
      }

      const onlineFriends = state.socialSnap.friendsList.filter(f => f.online);
      const playingFriends = state.socialSnap.friendsList.filter(
        f => f.online && f.presence && (f.presence.state === 'playing' || f.presence.state === 'browsing')
      );
      const requestsTotal = state.socialSnap.incomingRequests.length + state.socialSnap.sentRequests.length;

      // Top Filter Tabs + Inline Add Friend Bar
      const toolbar = el('div', 'vp-friends-toolbar');
      const filterBar = el('div', 'vp-seg-bar');
      const filterDefs = [
        { id: 'all', label: 'All', count: state.socialSnap.friendsList.length },
        { id: 'online', label: 'Online', count: onlineFriends.length },
        { id: 'playing', label: 'Active', count: playingFriends.length },
        { id: 'requests', label: 'Requests', count: requestsTotal }
      ];
      for (const f of filterDefs) {
        const btn = el('button', `vp-seg-btn${state.friendsFilter === f.id ? ' active' : ''}`);
        btn.type = 'button';
        btn.append(el('span', '', f.label), el('span', 'vp-seg-count vp-num', String(f.count)));
        btn.addEventListener('click', () => {
          clickSfx();
          state.friendsFilter = f.id;
          render();
        });
        filterBar.appendChild(btn);
      }

      const addForm = el('form', 'vp-add-friend-inline');
      const addInput = el('input', 'vp-input');
      addInput.type = 'text';
      addInput.placeholder = 'Add friend by @username...';
      addInput.setAttribute('aria-label', 'Add friend by username');
      const addBtn = el('button', 'vp-btn primary', 'Add Friend');
      addBtn.type = 'submit';
      addForm.append(addInput, addBtn);
      addForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const handle = addInput.value.trim();
        if (!handle) return;
        clickSfx();
        addBtn.disabled = true;
        state.friendFormMsg = { type: '', text: '' };
        try {
          const res = await socialService.sendFriendRequestByUsername(handle);
          addInput.value = '';
          state.friendFormMsg = {
            type: 'success',
            text: res.status === 'accepted'
              ? `You and @${res.username} are now mutual friends!`
              : `Friend request sent to @${res.username}.`
          };
        } catch (err) {
          state.friendFormMsg = { type: 'error', text: err?.message || 'Could not send friend request.' };
        } finally {
          addBtn.disabled = false;
          render();
        }
      });

      toolbar.append(filterBar, addForm);
      stack.appendChild(toolbar);

      if (state.friendFormMsg.text) {
        stack.appendChild(el('div', `vp-inline-msg ${state.friendFormMsg.type}`, state.friendFormMsg.text));
      }

      // Nudge Inbox (Waves & Invites)
      if (state.socialSnap.nudges.length > 0 && (state.friendsFilter === 'all' || state.friendsFilter === 'requests')) {
        const nudgeSec = el('section', 'vp-section');
        const nHead = el('div', 'vp-section-head');
        nHead.append(
          el('span', 'vp-section-title', 'Nudge Inbox'),
          el('span', 'vp-section-sub vp-num', `${state.socialSnap.nudges.length} active`)
        );
        nudgeSec.appendChild(nHead);

        for (const n of state.socialSnap.nudges) {
          const row = el('div', 'vp-list-row');
          const left = el('div', 'vp-friend-left');
          const nAv = el('div', 'vp-avatar-sm');
          if (n.type === 'invite') {
            nAv.appendChild(createUiIconEl('sparkles', { size: 18, color: 'var(--vp-accent)' }));
          } else {
            nAv.appendChild(createAvatarEl(n.fromAvatar || 'av_cipher', { size: 36 }));
          }
          left.appendChild(nAv);

          const info = el('div', 'vp-friend-info');
          info.appendChild(el('div', 'vp-friend-name', n.type === 'invite'
            ? `@${n.fromUsername} invited you to "${n.title || 'App'}"`
            : `@${n.fromUsername} waved at you`));
          info.appendChild(el('div', 'vp-friend-act', formatRelativeTime(n.createdAt)));
          left.appendChild(info);

          const actions = el('div', 'vp-row-actions');
          if (n.type === 'invite' && isSafeHttpUrl(n.url)) {
            const joinBtn = el('button', 'vp-btn sm join');
            joinBtn.type = 'button';
            joinBtn.append(el('span', '', 'Join'), createUiIconEl('arrow-up-right', { size: 12 }));
            joinBtn.addEventListener('click', () => {
              clickSfx();
              socialService.joinActivityUrl(n.url, n.title || 'App', 'game');
              socialService.dismissNudge(n.id);
            });
            actions.appendChild(joinBtn);
          } else {
            const waveBack = el('button', 'vp-btn sm');
            waveBack.type = 'button';
            waveBack.append(createUiIconEl('wave', { size: 13 }), el('span', '', 'Wave Back'));
            waveBack.addEventListener('click', async () => {
              clickSfx();
              try {
                await socialService.sendWave(n.fromUid);
                await socialService.dismissNudge(n.id);
                notificationManager.notify({ title: 'Waved Back', message: `Waved back at @${n.fromUsername}!`, type: 'success' });
              } catch (err) {
                notificationManager.notify({ title: 'Wave', message: err.message, type: 'warning' });
              }
            });
            actions.appendChild(waveBack);
          }
          const dismissBtn = el('button', 'vp-btn sm ghost', 'Dismiss');
          dismissBtn.type = 'button';
          dismissBtn.addEventListener('click', () => {
            clickSfx();
            socialService.dismissNudge(n.id);
          });
          actions.appendChild(dismissBtn);

          row.append(left, actions);
          nudgeSec.appendChild(row);
        }
        stack.appendChild(nudgeSec);
      }

      // Friend Requests Panel
      if (state.friendsFilter === 'requests' || (state.friendsFilter === 'all' && requestsTotal > 0)) {
        const reqSec = el('section', 'vp-section');
        const rHead = el('div', 'vp-section-head');
        rHead.append(
          el('span', 'vp-section-title', 'Friend Requests'),
          el('span', 'vp-section-sub vp-num', `${state.socialSnap.incomingRequests.length} incoming · ${state.socialSnap.sentRequests.length} sent`)
        );
        reqSec.appendChild(rHead);

        if (requestsTotal === 0) {
          const empty = el('div', 'vp-empty-compact');
          const txt = el('div', 'vp-empty-compact-text');
          txt.append(
            el('div', 'vp-empty-compact-title', 'No pending friend requests'),
            el('div', 'vp-empty-compact-sub', 'Enter a friend’s @username in the bar above to send a request.')
          );
          empty.appendChild(txt);
          reqSec.appendChild(empty);
        } else {
          for (const req of state.socialSnap.incomingRequests) {
            const row = el('div', 'vp-list-row');
            const left = el('div', 'vp-friend-left');
            const reqAv = el('div', 'vp-avatar-sm');
            reqAv.appendChild(createAvatarEl(req.fromAvatar || 'av_cipher', { size: 36 }));
            left.appendChild(reqAv);
            const info = el('div', 'vp-friend-info');
            info.append(
              el('div', 'vp-friend-name', `@${req.fromUsername}`),
              el('div', 'vp-friend-act', `Incoming request · ${formatRelativeTime(req.createdAt)}`)
            );
            left.appendChild(info);

            const actions = el('div', 'vp-row-actions');
            const acc = el('button', 'vp-btn sm primary', 'Accept');
            acc.type = 'button';
            acc.addEventListener('click', () => { clickSfx(); socialService.acceptFriendRequest(req.fromUid); });
            const dec = el('button', 'vp-btn sm', 'Decline');
            dec.type = 'button';
            dec.addEventListener('click', () => { clickSfx(); socialService.declineFriendRequest(req.fromUid); });
            actions.append(acc, dec);
            row.append(left, actions);
            reqSec.appendChild(row);
          }

          for (const sent of state.socialSnap.sentRequests) {
            const row = el('div', 'vp-list-row');
            const left = el('div', 'vp-friend-left');
            const sentAv = el('div', 'vp-avatar-sm');
            sentAv.appendChild(createUiIconEl('mail', { size: 17, color: 'var(--vp-accent)' }));
            left.appendChild(sentAv);
            const info = el('div', 'vp-friend-info');
            info.append(
              el('div', 'vp-friend-name', `@${sent.toUsername}`),
              el('div', 'vp-friend-act', 'Sent · Waiting for acceptance')
            );
            left.appendChild(info);

            const cancelBtn = el('button', 'vp-btn sm', 'Cancel');
            cancelBtn.type = 'button';
            cancelBtn.addEventListener('click', () => { clickSfx(); socialService.cancelFriendRequest(sent.toUid); });
            row.append(left, cancelBtn);
            reqSec.appendChild(row);
          }
        }
        stack.appendChild(reqSec);
        if (state.friendsFilter === 'requests') return;
      }

      // Live Activity Spotlight Cards
      if (playingFriends.length > 0 && (state.friendsFilter === 'all' || state.friendsFilter === 'online' || state.friendsFilter === 'playing')) {
        const spotSec = el('section', 'vp-section');
        const spHead = el('div', 'vp-section-head');
        spHead.append(
          el('span', 'vp-section-title', 'Live Activity'),
          el('span', 'vp-section-sub vp-num', `${playingFriends.length} active`)
        );
        spotSec.appendChild(spHead);

        const spGrid = el('div', 'vp-spotlight-grid');
        for (const f of playingFriends) {
          const p = f.profile;
          const card = el('div', 'vp-spotlight-card');
          const left = el('div', 'vp-friend-left clickable');
          left.addEventListener('click', () => {
            clickSfx();
            inspectUserByUid(f.uid, p?.username);
          });

          const fAv = el('div', 'vp-avatar-sm');
          fAv.appendChild(createAvatarEl(p?.avatar || 'av_cipher', {
            size: 38,
            frame: p?.avatarFrame || 'none',
            status: 'playing'
          }));
          left.appendChild(fAv);

          const info = el('div', 'vp-friend-info');
          const nameLine = el('div', 'vp-friend-name');
          nameLine.appendChild(el('span', '', p?.displayName || p?.username || 'Friend'));
          if (f.isVaultPlus) nameLine.appendChild(createVaultPlusCrown());
          info.appendChild(nameLine);

          const verb = f.presence.state === 'playing' ? 'Using' : 'Browsing';
          const elap = formatElapsed(f.presence.startedAt);
          const actLine = el('div', 'vp-friend-act');
          actLine.append(
            el('span', 'vp-dot playing'),
            el('span', '', `${verb} ${f.presence.title}${elap ? ` · ${elap}` : ''}`)
          );
          info.appendChild(actLine);
          left.appendChild(info);

          card.appendChild(left);
          if (f.presence?.url && isSafeHttpUrl(f.presence.url)) {
            const joinBtn = el('button', 'vp-btn sm join');
            joinBtn.type = 'button';
            joinBtn.append(el('span', '', 'Join'), createUiIconEl('arrow-up-right', { size: 12 }));
            joinBtn.addEventListener('click', () => {
              clickSfx();
              socialService.joinActivityUrl(f.presence.url, f.presence.title, f.presence.type === 'game' ? 'game' : 'site');
            });
            card.appendChild(joinBtn);
          }
          spGrid.appendChild(card);
        }
        spotSec.appendChild(spGrid);
        stack.appendChild(spotSec);
      }

      // Filtered Friends Roster
      const roster = state.friendsFilter === 'online'
        ? onlineFriends
        : (state.friendsFilter === 'playing' ? playingFriends : state.socialSnap.friendsList);

      const listSec = el('section', 'vp-section');
      const lHead = el('div', 'vp-section-head');
      const listTitles = {
        all: 'Mutual Friends',
        online: 'Online Friends',
        playing: 'Currently Active'
      };
      lHead.append(
        el('span', 'vp-section-title', listTitles[state.friendsFilter] || 'Mutual Friends'),
        el('span', 'vp-section-sub vp-num', `${state.socialSnap.onlineFriendsCount} online · ${state.socialSnap.friendsList.length} total`)
      );
      listSec.appendChild(lHead);

      if (roster.length === 0) {
        const empty = el('div', 'vp-empty-compact');
        const txt = el('div', 'vp-empty-compact-text');
        const msgMap = {
          all: ['No friends yet', 'Add a friend by @username above to see live activity and compare weekly streaks.'],
          online: ['No friends online right now', 'When your friends open VaultOS, they will appear here automatically.'],
          playing: ['Nobody is active in an app right now', 'Open an app or site and invite a friend to jump in with you.']
        };
        const [title, sub] = msgMap[state.friendsFilter] || msgMap.all;
        txt.append(el('div', 'vp-empty-compact-title', title), el('div', 'vp-empty-compact-sub', sub));
        empty.appendChild(txt);
        listSec.appendChild(empty);
      } else {
        const myAct = state.activitySnap.activeActivity;
        const canInviteNow = !!(myAct && isSafeHttpUrl(myAct.url));

        for (const f of roster) {
          const p = f.profile;
          const row = el('div', 'vp-list-row');

          const left = el('div', 'vp-friend-left clickable');
          left.title = `Inspect @${p?.username || 'friend'}`;
          left.addEventListener('click', () => {
            clickSfx();
            inspectUserByUid(f.uid, p?.username);
          });

          const fAv = el('div', 'vp-avatar-sm');
          const fStatus = f.online
            ? (f.presence?.state === 'playing' ? 'playing' : 'online')
            : 'offline';
          fAv.appendChild(createAvatarEl(p?.avatar || 'av_cipher', {
            size: 38,
            frame: p?.avatarFrame || 'none',
            status: fStatus
          }));
          left.appendChild(fAv);

          const info = el('div', 'vp-friend-info');
          const nameLine = el('div', 'vp-friend-name');
          nameLine.appendChild(el('span', '', p?.displayName || p?.username || 'Friend'));
          nameLine.appendChild(el('span', 'vp-handle-text', `@${p?.username || 'user'}`));
          if (f.isVaultPlus) nameLine.appendChild(createVaultPlusCrown());
          info.appendChild(nameLine);

          const actLine = el('div', 'vp-friend-act');
          actLine.appendChild(el('span', `vp-dot ${f.online ? 'online' : 'offline'}`));
          if (f.online && f.presence && (f.presence.state === 'playing' || f.presence.state === 'browsing')) {
            const verb = f.presence.state === 'playing' ? 'Playing' : 'Browsing';
            const elap = formatElapsed(f.presence.startedAt);
            actLine.appendChild(el('span', '', `${verb} ${f.presence.title}${elap ? ` · ${elap}` : ''}`));
          } else if (f.online) {
            actLine.appendChild(el('span', '', p?.customStatus ? `Online · "${p.customStatus}"` : 'Online'));
          } else {
            actLine.appendChild(el('span', '', p?.customStatus ? `Offline · "${p.customStatus}"` : 'Offline'));
          }
          info.appendChild(actLine);
          left.appendChild(info);

          const actions = el('div', 'vp-row-actions');
          if (f.online && f.presence?.url && isSafeHttpUrl(f.presence.url)) {
            const joinBtn = el('button', 'vp-btn sm join');
            joinBtn.type = 'button';
            joinBtn.append(el('span', '', 'Join'), createUiIconEl('arrow-up-right', { size: 12 }));
            joinBtn.addEventListener('click', () => {
              clickSfx();
              socialService.joinActivityUrl(f.presence.url, f.presence.title, f.presence.type === 'game' ? 'game' : 'site');
            });
            actions.appendChild(joinBtn);
          }

          const cd = socialService.getNudgeCooldownRemaining(f.uid);
          const waveBtn = el('button', 'vp-btn sm');
          waveBtn.type = 'button';
          if (cd > 0) waveBtn.textContent = `${cd}s`;
          else waveBtn.append(createUiIconEl('wave', { size: 13 }), el('span', '', 'Wave'));
          waveBtn.disabled = cd > 0;
          waveBtn.addEventListener('click', async () => {
            clickSfx();
            try {
              await socialService.sendWave(f.uid);
              notificationManager.notify({ title: 'Wave Sent', message: `Waved at @${p?.username}!`, type: 'success' });
              render();
            } catch (err) {
              notificationManager.notify({ title: 'Wave', message: err.message, type: 'warning' });
            }
          });
          actions.appendChild(waveBtn);

          if (canInviteNow) {
            const invBtn = el('button', 'vp-btn sm primary', 'Invite');
            invBtn.type = 'button';
            invBtn.disabled = cd > 0;
            invBtn.title = `Invite @${p?.username} to join ${myAct.title}`;
            invBtn.addEventListener('click', async () => {
              clickSfx();
              try {
                await socialService.sendInvite(f.uid, myAct);
                notificationManager.notify({ title: 'Invite Sent', message: `Invited @${p?.username} to ${myAct.title}.`, type: 'success' });
                render();
              } catch (err) {
                notificationManager.notify({ title: 'Invite', message: err.message, type: 'warning' });
              }
            });
            actions.appendChild(invBtn);
          }

          const remBtn = el('button', `vp-btn sm ${state.confirmRemoveUid === f.uid ? 'danger' : 'ghost'}`, state.confirmRemoveUid === f.uid ? 'Confirm?' : 'Remove');
          remBtn.type = 'button';
          remBtn.addEventListener('click', async () => {
            clickSfx();
            if (state.confirmRemoveUid !== f.uid) {
              state.confirmRemoveUid = f.uid;
              render();
              return;
            }
            state.confirmRemoveUid = null;
            await socialService.removeFriend(f.uid);
            notificationManager.notify({ title: 'Friend Removed', message: `Removed @${p?.username} from your friends list.`, type: 'info' });
          });
          actions.appendChild(remBtn);

          row.append(left, actions);
          listSec.appendChild(row);
        }
      }
      stack.appendChild(listSec);
    };
