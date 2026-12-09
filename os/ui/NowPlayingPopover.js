/**
 * @fileoverview Top Menu Bar "Now Playing" Live Trigger & Quick Popover
 * for The Vault WebOS.
 *
 * Mounts into the right tray of TopMenuBar, displaying online friend count,
 * unread request/nudge badge, quick Online/Appear Offline switcher, live friend
 * Now Playing rows with one-click Join and Wave, and pending request actions.
 *
 * @module os/ui/NowPlayingPopover
 */

import AppRegistry from '../core/AppRegistry.js';
import notificationManager from '../core/NotificationManager.js';
import socialService, {
  isSafeHttpUrl,
  formatElapsed
} from '../services/SocialService.js';
import activityTracker from '../services/ActivityTracker.js';
import { createAvatarEl, createCrownEl, createUiIconEl } from './IconRegistry.js';

const STYLE_ID = 'vault-nowplaying-styles';

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .vnp-trigger {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 22px;
      padding: 0 8px;
      border-radius: 5px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.05);
      color: #f3f0fa;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
      transition: background 0.14s, border-color 0.14s;
    }
    .vnp-trigger:hover, .vnp-trigger.open {
      background: rgba(255, 255, 255, 0.12);
      border-color: rgba(255, 255, 255, 0.2);
    }
    .vnp-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      flex: none;
    }
    .vnp-dot.on { background: #16a34a; }
    .vnp-dot.off { background: #64748b; }
    .vnp-dot.alert { background: #f59e0b; }

    .vnp-popover {
      position: fixed;
      top: 38px;
      right: 12px;
      width: 320px;
      max-width: calc(100vw - 24px);
      max-height: min(490px, calc(100vh - 70px));
      display: flex;
      flex-direction: column;
      background: rgba(17, 13, 30, 0.97);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 11px;
      box-shadow: 0 18px 44px rgba(0, 0, 0, 0.55);
      color: #f3f0fa;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      font-size: 12.5px;
      z-index: 9500;
      overflow: hidden;
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
    }
    .vnp-head {
      padding: 12px 14px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .vnp-head-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .vnp-me { display: flex; align-items: center; gap: 8px; min-width: 0; font-weight: 600; }
    .vnp-seg {
      display: inline-flex;
      background: rgba(255, 255, 255, 0.06);
      border-radius: 6px;
      padding: 2px;
      gap: 2px;
    }
    .vnp-seg-btn {
      border: none;
      background: transparent;
      color: #9a91b8;
      font-size: 11px;
      font-weight: 600;
      padding: 3px 7px;
      border-radius: 4px;
      cursor: pointer;
    }
    .vnp-seg-btn.active {
      background: rgba(255, 255, 255, 0.14);
      color: #fff;
    }
    .vnp-my-act {
      font-size: 11.5px;
      color: #9a91b8;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .vnp-scroll {
      flex: 1;
      overflow-y: auto;
    }
    .vnp-sec-label {
      padding: 8px 14px 4px;
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #7c729b;
    }
    .vnp-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 14px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    }
    .vnp-row:last-child { border-bottom: none; }
    .vnp-row:hover { background: rgba(255, 255, 255, 0.03); }
    .vnp-row-left { display: flex; align-items: center; gap: 9px; min-width: 0; flex: 1; }
    .vnp-av {
      width: 28px;
      height: 28px;
      border-radius: 7px;
      background: rgba(255, 255, 255, 0.05);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: visible;
      flex: none;
    }
    .vnp-info { min-width: 0; flex: 1; }
    .vnp-name {
      display: flex;
      align-items: center;
      gap: 5px;
      font-weight: 600;
      font-size: 12px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .vnp-sub {
      font-size: 11px;
      color: #9a91b8;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-variant-numeric: tabular-nums;
    }
    .vnp-actions { display: flex; align-items: center; gap: 4px; flex: none; }
    .vnp-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      height: 24px;
      padding: 0 8px;
      border-radius: 5px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.06);
      color: #f3f0fa;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
    .vnp-btn:hover:not(:disabled) { background: rgba(255, 255, 255, 0.13); }
    .vnp-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .vnp-btn.join {
      background: rgba(22, 163, 74, 0.2);
      border-color: rgba(22, 163, 74, 0.5);
      color: #86efac;
    }
    .vnp-btn.primary {
      background: #8b5cf6;
      border-color: transparent;
      color: #fff;
    }
    .vnp-empty {
      padding: 16px 14px;
      text-align: center;
      color: #8a81a8;
      font-size: 11.5px;
      line-height: 1.45;
    }
    .vnp-foot {
      padding: 9px 12px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      gap: 6px;
    }
    .vnp-foot-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      flex: 1;
      height: 28px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.05);
      color: #f3f0fa;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .vnp-foot-btn:hover { background: rgba(255, 255, 255, 0.11); }
  `;
  document.head.appendChild(style);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

export function mountNowPlayingTrigger(rightTrayEl, insertBeforeEl = null) {
  if (!rightTrayEl) return () => {};
  injectStyles();

  const trigger = el('button', 'vnp-trigger');
  trigger.type = 'button';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.title = 'Friends & Live Activity';

  if (insertBeforeEl && insertBeforeEl.parentNode === rightTrayEl) {
    rightTrayEl.insertBefore(trigger, insertBeforeEl);
  } else {
    rightTrayEl.appendChild(trigger);
  }

  let popoverEl = null;
  let isOpen = false;
  let socialSnap = socialService.getSnapshot();
  let activitySnap = activityTracker.getStatusSnapshot();

  const renderTrigger = () => {
    trigger.replaceChildren();
    const onCount = socialSnap.onlineFriendsCount;
    const dot = el('span', `vnp-dot ${onCount > 0 ? 'on' : 'off'}`);
    const label = !socialSnap.isLoggedIn
      ? 'Friends'
      : (onCount > 0 ? `${onCount} online` : 'Friends');
    trigger.append(dot, el('span', '', label));
    if (socialSnap.unreadCount > 0) {
      const alertDot = el('span', 'vnp-dot alert');
      alertDot.title = `${socialSnap.unreadCount} pending requests or nudges`;
      trigger.appendChild(alertDot);
    }
    trigger.classList.toggle('open', isOpen);
    trigger.setAttribute('aria-expanded', String(isOpen));
  };

  const closePopover = () => {
    if (!isOpen) return;
    isOpen = false;
    popoverEl?.remove();
    popoverEl = null;
    renderTrigger();
  };

  const renderPopover = () => {
    if (!isOpen) return;
    if (!popoverEl) {
      popoverEl = el('div', 'vnp-popover');
      popoverEl.setAttribute('role', 'dialog');
      popoverEl.setAttribute('aria-label', 'Friends and Live Activity');
      document.body.appendChild(popoverEl);
    }
    popoverEl.replaceChildren();

    if (!socialSnap.isLoggedIn) {
      const empty = el('div', 'vnp-empty');
      empty.appendChild(el('div', 'vnp-name', 'Friends & Live Activity'));
      const sub = el('div', 'vnp-sub', 'Sign in to add friends by @username, see what they are browsing, and join with one click.');
      sub.style.whiteSpace = 'normal';
      sub.style.marginTop = '6px';
      empty.appendChild(sub);
      popoverEl.appendChild(empty);

      const foot = el('div', 'vnp-foot');
      const signBtn = el('button', 'vnp-foot-btn', 'Sign In');
      signBtn.type = 'button';
      signBtn.style.background = '#8b5cf6';
      signBtn.style.borderColor = 'transparent';
      signBtn.addEventListener('click', () => {
        closePopover();
        window.authSystem?.showModal?.();
      });
      const openBtn = el('button', 'vnp-foot-btn', 'Local Stats');
      openBtn.type = 'button';
      openBtn.addEventListener('click', () => {
        closePopover();
        AppRegistry.launch('profile', { tab: 'profile' });
      });
      foot.append(signBtn, openBtn);
      popoverEl.appendChild(foot);
      return;
    }

    const me = socialSnap.myProfile;
    const isHidden = me?.privacy?.showNowPlaying === 'hidden';

    // Header: Me + Online / Appear Offline toggle
    const head = el('div', 'vnp-head');
    const headTop = el('div', 'vnp-head-top');
    const meBox = el('div', 'vnp-me');
    const myAct = activitySnap.activeActivity;
    const myStatus = isHidden ? 'offline' : (myAct ? 'playing' : 'online');
    const meAv = el('div', 'vnp-av');
    meAv.style.width = '24px';
    meAv.style.height = '24px';
    meAv.style.borderRadius = '6px';
    meAv.style.background = 'transparent';
    meAv.appendChild(createAvatarEl(me?.avatar || 'av_cipher', {
      size: 24,
      frame: me?.avatarFrame || 'none',
      status: myStatus
    }));
    meBox.append(meAv, el('span', '', `@${me?.username || 'user'}`));

    const seg = el('div', 'vnp-seg');
    const onBtn = el('button', `vnp-seg-btn${!isHidden ? ' active' : ''}`, 'Online');
    onBtn.type = 'button';
    onBtn.addEventListener('click', () => socialService.setAppearOffline(false));
    const offBtn = el('button', `vnp-seg-btn${isHidden ? ' active' : ''}`, 'Offline');
    offBtn.type = 'button';
    offBtn.addEventListener('click', () => socialService.setAppearOffline(true));
    seg.append(onBtn, offBtn);
    headTop.append(meBox, seg);

    const actText = isHidden
      ? 'Appearing Offline — activity hidden from friends'
      : (myAct ? `${myAct.type === 'game' ? 'Using' : 'Browsing'} ${myAct.title}` : 'Online · Open an app or site to share activity');
    head.append(headTop, el('div', 'vnp-my-act', actText));
    popoverEl.appendChild(head);

    // Scroll body
    const scroll = el('div', 'vnp-scroll');

    // Pending requests & nudges
    if (socialSnap.incomingRequests.length > 0 || socialSnap.nudges.length > 0) {
      scroll.appendChild(el('div', 'vnp-sec-label', 'Pending Requests & Nudges'));

      for (const req of socialSnap.incomingRequests.slice(0, 4)) {
        const row = el('div', 'vnp-row');
        const left = el('div', 'vnp-row-left');
        const reqAv = el('div', 'vnp-av');
        reqAv.appendChild(createAvatarEl(req.fromAvatar || 'av_cipher', { size: 28 }));
        left.appendChild(reqAv);
        const info = el('div', 'vnp-info');
        info.append(el('div', 'vnp-name', `@${req.fromUsername}`), el('div', 'vnp-sub', 'Friend request'));
        left.appendChild(info);

        const acts = el('div', 'vnp-actions');
        const acc = el('button', 'vnp-btn primary', 'Accept');
        acc.type = 'button';
        acc.addEventListener('click', () => socialService.acceptFriendRequest(req.fromUid));
        const dec = el('button', 'vnp-btn', '×');
        dec.type = 'button';
        dec.title = 'Decline';
        dec.addEventListener('click', () => socialService.declineFriendRequest(req.fromUid));
        acts.append(acc, dec);
        row.append(left, acts);
        scroll.appendChild(row);
      }

      for (const n of socialSnap.nudges.slice(0, 4)) {
        const row = el('div', 'vnp-row');
        const left = el('div', 'vnp-row-left');
        const nAv = el('div', 'vnp-av');
        nAv.appendChild(createUiIconEl(n.type === 'invite' ? 'sparkles' : 'wave', {
          size: 15,
          color: n.type === 'invite' ? '#c084fc' : '#a78bfa'
        }));
        left.appendChild(nAv);
        const info = el('div', 'vnp-info');
        info.append(
          el('div', 'vnp-name', `@${n.fromUsername}`),
          el('div', 'vnp-sub', n.type === 'invite' ? `Invite: ${n.title || 'App'}` : 'Waved at you!')
        );
        left.appendChild(info);

        const acts = el('div', 'vnp-actions');
        if (n.type === 'invite' && isSafeHttpUrl(n.url)) {
          const jBtn = el('button', 'vnp-btn join', 'Join');
          jBtn.type = 'button';
          jBtn.addEventListener('click', () => {
            socialService.joinActivityUrl(n.url, n.title || 'App', 'game');
            socialService.dismissNudge(n.id);
            closePopover();
          });
          acts.appendChild(jBtn);
        }
        const dis = el('button', 'vnp-btn', '×');
        dis.type = 'button';
        dis.title = 'Dismiss';
        dis.addEventListener('click', () => socialService.dismissNudge(n.id));
        acts.appendChild(dis);
        row.append(left, acts);
        scroll.appendChild(row);
      }
    }

    // Friends Live Activity
    scroll.appendChild(el('div', 'vnp-sec-label', `Live Activity (${socialSnap.onlineFriendsCount} online)`));

    if (socialSnap.onlineFriends.length === 0) {
      scroll.appendChild(el('div', 'vnp-empty', socialSnap.friendsList.length === 0
        ? 'No friends added yet. Open Profile & Friends to add friends by @username.'
        : 'No friends online right now.'));
    } else {
      for (const f of socialSnap.onlineFriends.slice(0, 8)) {
        const row = el('div', 'vnp-row');
        const left = el('div', 'vnp-row-left');
        left.style.cursor = 'pointer';
        left.addEventListener('click', () => {
          closePopover();
          AppRegistry.launch('profile', { tab: 'profile', inspectUid: f.uid });
        });
        const fAv = el('div', 'vnp-av');
        fAv.style.background = 'transparent';
        fAv.appendChild(createAvatarEl(f.profile?.avatar || 'av_cipher', {
          size: 28,
          frame: f.profile?.avatarFrame || 'none',
          status: f.presence?.state === 'playing' ? 'playing' : 'online'
        }));
        left.appendChild(fAv);
        const info = el('div', 'vnp-info');
        const nameEl = el('div', 'vnp-name');
        nameEl.appendChild(el('span', '', `@${f.profile?.username}`));
        if (f.isVaultPlus) {
          const crown = createCrownEl({ size: 12 });
          crown.title = 'Verified Vault+ Member';
          nameEl.appendChild(crown);
        }
        info.appendChild(nameEl);

        let sub = 'Online';
        if (f.presence && (f.presence.state === 'playing' || f.presence.state === 'browsing')) {
          const elap = formatElapsed(f.presence.startedAt);
          sub = `${f.presence.state === 'playing' ? 'Using' : 'Browsing'} ${f.presence.title}${elap ? ` · ${elap}` : ''}`;
        }
        info.appendChild(el('div', 'vnp-sub', sub));
        left.appendChild(info);

        const acts = el('div', 'vnp-actions');
        if (f.presence?.url && isSafeHttpUrl(f.presence.url)) {
          const jBtn = el('button', 'vnp-btn join', 'Join');
          jBtn.type = 'button';
          jBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            socialService.joinActivityUrl(f.presence.url, f.presence.title, f.presence.type === 'game' ? 'game' : 'site');
            closePopover();
          });
          acts.appendChild(jBtn);
        }
        const cd = socialService.getNudgeCooldownRemaining(f.uid);
        const wBtn = el('button', 'vnp-btn');
        wBtn.type = 'button';
        if (cd > 0) {
          wBtn.textContent = `${cd}s`;
        } else {
          wBtn.appendChild(createUiIconEl('wave', { size: 13 }));
        }
        wBtn.title = `Wave at @${f.profile?.username}`;
        wBtn.disabled = cd > 0;
        wBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          try {
            await socialService.sendWave(f.uid);
            notificationManager.notify({ title: 'Wave Sent', message: `Waved at @${f.profile?.username}!`, type: 'success' });
            renderPopover();
          } catch (err) {
            notificationManager.notify({ title: 'Wave', message: err.message, type: 'warning' });
          }
        });
        acts.appendChild(wBtn);

        row.append(left, acts);
        scroll.appendChild(row);
      }
    }

    popoverEl.appendChild(scroll);

    // Footer
    const foot = el('div', 'vnp-foot');
    const openProfileBtn = el('button', 'vnp-foot-btn', 'Open Profile & Friends');
    openProfileBtn.type = 'button';
    openProfileBtn.addEventListener('click', () => {
      closePopover();
      AppRegistry.launch('profile', { tab: 'friends' });
    });
    const lbBtn = el('button', 'vnp-foot-btn');
    lbBtn.type = 'button';
    lbBtn.append(createUiIconEl('trophy', { size: 13 }), el('span', '', 'Leaderboard'));
    lbBtn.addEventListener('click', () => {
      closePopover();
      AppRegistry.launch('profile', { tab: 'leaderboard' });
    });
    foot.append(openProfileBtn, lbBtn);
    popoverEl.appendChild(foot);
  };

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isOpen) {
      closePopover();
    } else {
      isOpen = true;
      renderTrigger();
      renderPopover();
    }
  });

  const onDocClick = (e) => {
    if (!isOpen) return;
    if (popoverEl && !popoverEl.contains(e.target) && !trigger.contains(e.target)) {
      closePopover();
    }
  };
  const onKeyDown = (e) => {
    if (isOpen && e.key === 'Escape') closePopover();
  };
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onKeyDown);

  const unsubSocial = socialService.subscribe((snap) => {
    socialSnap = snap;
    renderTrigger();
    if (isOpen) renderPopover();
  });

  const unsubAct = activityTracker.subscribe((snap) => {
    activitySnap = snap;
    if (isOpen) renderPopover();
  });

  renderTrigger();

  return () => {
    closePopover();
    trigger.remove();
    document.removeEventListener('click', onDocClick);
    document.removeEventListener('keydown', onKeyDown);
    unsubSocial();
    unsubAct();
  };
}
