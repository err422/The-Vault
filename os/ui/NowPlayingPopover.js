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

const VNP_CLS = {
  trigger: 'vnp-trigger appearance-none inline-flex items-center gap-[6px] h-[22px] px-2 rounded-[5px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.1))] bg-[var(--vault-surface-raised,rgba(255,255,255,0.05))] text-[var(--vault-text-primary,#f3f0fa)] text-[11.5px] font-semibold cursor-pointer whitespace-nowrap tabular-nums transition-[background,border-color] duration-[140ms] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.12))] hover:border-[var(--vault-border-strong,rgba(255,255,255,0.2))] [&.open]:bg-[var(--vault-surface-hover,rgba(255,255,255,0.12))] [&.open]:border-[var(--vault-border-strong,rgba(255,255,255,0.2))]',
  dot: 'vnp-dot w-[6px] h-[6px] rounded-full flex-none',
  popover: 'vnp-popover fixed top-[38px] right-3 w-[320px] max-w-[calc(100vw-24px)] max-h-[min(490px,calc(100dvh-70px))] flex flex-col bg-[var(--vault-popover-bg,rgba(17,13,30,0.97))] border border-solid border-[var(--vault-border-default)] rounded-[14px] shadow-[var(--vault-shadow-lg,0_18px_44px_rgba(0,0,0,0.55))] text-[var(--vault-text-primary)] font-sans text-[12.5px] z-[9500] overflow-hidden [backdrop-filter:var(--vault-glass-blur)]',
  head: 'vnp-head py-3 px-[14px] border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] flex flex-col gap-2',
  headTop: 'vnp-head-top flex items-center justify-between gap-2',
  me: 'vnp-me flex items-center gap-2 min-w-0 font-semibold',
  seg: 'vnp-seg inline-flex bg-[var(--vault-surface-raised,rgba(255,255,255,0.06))] rounded-[6px] p-[2px] gap-[2px]',
  segBtn: 'vnp-seg-btn appearance-none border-0 bg-transparent text-[var(--vault-text-muted,#9a91b8)] text-[11px] font-semibold py-[3px] px-[7px] rounded-[4px] cursor-pointer [&.active]:bg-[var(--vault-surface-hover,rgba(255,255,255,0.14))] [&.active]:text-[var(--vault-text-primary,#ffffff)]',
  myAct: 'vnp-my-act text-[11.5px] text-[var(--vault-text-muted,#9a91b8)] whitespace-nowrap overflow-hidden text-ellipsis',
  scroll: 'vnp-scroll flex-1 overflow-y-auto',
  secLabel: 'vnp-sec-label pt-2 px-[14px] pb-1 text-[10.5px] font-bold uppercase tracking-[0.05em] text-[var(--vault-text-muted,#7c729b)]',
  row: 'vnp-row flex items-center justify-between gap-2 py-2 px-[14px] border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.05))] last:border-b-0 hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.03))]',
  rowLeft: 'vnp-row-left flex items-center gap-[9px] min-w-0 flex-1',
  av: 'vnp-av w-7 h-7 rounded-[7px] bg-[var(--vault-surface-raised,rgba(255,255,255,0.05))] flex items-center justify-center overflow-visible flex-none',
  info: 'vnp-info min-w-0 flex-1',
  name: 'vnp-name flex items-center gap-[5px] font-semibold text-[12px] whitespace-nowrap overflow-hidden text-ellipsis',
  sub: 'vnp-sub text-[11px] text-[var(--vault-text-muted,#9a91b8)] whitespace-nowrap overflow-hidden text-ellipsis tabular-nums',
  actions: 'vnp-actions flex items-center gap-1 flex-none',
  btn: 'vnp-btn appearance-none inline-flex items-center justify-center gap-1 h-6 px-2 rounded-[5px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.14))] bg-[var(--vault-surface-raised,rgba(255,255,255,0.06))] text-[var(--vault-text-primary,#f3f0fa)] text-[11px] font-semibold cursor-pointer enabled:hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.13))] disabled:opacity-45 disabled:cursor-not-allowed',
  btnJoin: 'vnp-btn join appearance-none inline-flex items-center justify-center gap-1 h-6 px-2 rounded-[5px] border border-solid border-[rgba(22,163,74,0.5)] bg-[rgba(22,163,74,0.2)] text-[#4ade80] in-data-[theme=light]:text-[#15803d] text-[11px] font-semibold cursor-pointer hover:bg-[rgba(22,163,74,0.3)]',
  btnPrimary: 'vnp-btn primary appearance-none inline-flex items-center justify-center gap-1 h-6 px-2 rounded-[5px] border border-solid border-transparent bg-[var(--vault-accent-primary,#8b5cf6)] text-white text-[11px] font-semibold cursor-pointer hover:brightness-110',
  empty: 'vnp-empty py-4 px-[14px] text-center text-[var(--vault-text-muted,#8a81a8)] text-[11.5px] leading-[1.45]',
  foot: 'vnp-foot py-[9px] px-3 border-t border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] flex gap-[6px]',
  footBtn: 'vnp-foot-btn appearance-none inline-flex items-center justify-center gap-[6px] flex-1 h-7 rounded-[6px] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.12))] bg-[var(--vault-surface-raised,rgba(255,255,255,0.05))] text-[var(--vault-text-primary,#f3f0fa)] text-[11.5px] font-semibold cursor-pointer hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.11))]'
};

const STYLE_ID = 'vault-nowplaying-styles';

function injectStyles() {
  /* Styles imported statically via CSS module */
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

  const trigger = el('button', VNP_CLS.trigger);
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
    const dot = el('span', `${VNP_CLS.dot} ${onCount > 0 ? 'on bg-[#16a34a]' : 'off bg-[#64748b]'}`);
    const label = !socialSnap.isLoggedIn
      ? 'Friends'
      : (onCount > 0 ? `${onCount} ${onCount === 1 ? 'friend' : 'friends'}` : 'Friends');
    trigger.append(dot, el('span', '', label));
    if (socialSnap.unreadCount > 0) {
      const alertDot = el('span', `${VNP_CLS.dot} alert bg-[#f59e0b]`);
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
      popoverEl = el('div', VNP_CLS.popover);
      popoverEl.setAttribute('role', 'dialog');
      popoverEl.setAttribute('aria-label', 'Friends and Live Activity');
      document.body.appendChild(popoverEl);
    }
    popoverEl.replaceChildren();

    if (!socialSnap.isLoggedIn) {
      const empty = el('div', VNP_CLS.empty);
      empty.appendChild(el('div', `${VNP_CLS.name} justify-center`, 'Friends & Live Activity'));
      const sub = el('div', `${VNP_CLS.sub} !whitespace-normal mt-[6px]`, 'Sign in to add friends by @username, see what they are browsing, and join with one click.');
      empty.appendChild(sub);
      popoverEl.appendChild(empty);

      const foot = el('div', VNP_CLS.foot);
      const signBtn = el('button', `${VNP_CLS.footBtn} !bg-[#8b5cf6] !border-transparent hover:!bg-[#7c3aed]`, 'Sign In');
      signBtn.type = 'button';
      signBtn.addEventListener('click', () => {
        closePopover();
        window.authSystem?.showModal?.();
      });
      const openBtn = el('button', VNP_CLS.footBtn, 'Local Stats');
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
    const head = el('div', VNP_CLS.head);
    const headTop = el('div', VNP_CLS.headTop);
    const meBox = el('div', VNP_CLS.me);
    const myAct = activitySnap.activeActivity;
    const myStatus = isHidden ? 'offline' : (myAct ? 'playing' : 'online');
    const meAv = el('div', `${VNP_CLS.av} !w-6 !h-6 !rounded-[6px] !bg-transparent`);
    meAv.appendChild(createAvatarEl(me?.avatar || 'av_cipher', {
      size: 24,
      frame: me?.avatarFrame || 'none',
      status: myStatus
    }));
    meBox.append(meAv, el('span', '', `@${me?.username || 'user'}`));

    const seg = el('div', VNP_CLS.seg);
    const onBtn = el('button', `${VNP_CLS.segBtn}${!isHidden ? ' active' : ''}`, 'Online');
    onBtn.type = 'button';
    onBtn.addEventListener('click', () => socialService.setAppearOffline(false));
    const offBtn = el('button', `${VNP_CLS.segBtn}${isHidden ? ' active' : ''}`, 'Offline');
    offBtn.type = 'button';
    offBtn.addEventListener('click', () => socialService.setAppearOffline(true));
    seg.append(onBtn, offBtn);
    headTop.append(meBox, seg);

    const actText = isHidden
      ? 'Appearing Offline — activity hidden from friends'
      : (myAct ? `${myAct.type === 'game' ? 'Using' : 'Browsing'} ${myAct.title}` : 'Online · Open an app or site to share activity');
    head.append(headTop, el('div', VNP_CLS.myAct, actText));
    popoverEl.appendChild(head);

    // Scroll body
    const scroll = el('div', VNP_CLS.scroll);

    // Pending requests & nudges
    if (socialSnap.incomingRequests.length > 0 || socialSnap.nudges.length > 0) {
      scroll.appendChild(el('div', VNP_CLS.secLabel, 'Pending Requests & Nudges'));

      for (const req of socialSnap.incomingRequests.slice(0, 4)) {
        const row = el('div', VNP_CLS.row);
        const left = el('div', VNP_CLS.rowLeft);
        const reqAv = el('div', VNP_CLS.av);
        reqAv.appendChild(createAvatarEl(req.fromAvatar || 'av_cipher', { size: 28 }));
        left.appendChild(reqAv);
        const info = el('div', VNP_CLS.info);
        info.append(el('div', VNP_CLS.name, `@${req.fromUsername}`), el('div', VNP_CLS.sub, 'Friend request'));
        left.appendChild(info);

        const acts = el('div', VNP_CLS.actions);
        const acc = el('button', VNP_CLS.btnPrimary, 'Accept');
        acc.type = 'button';
        acc.addEventListener('click', () => socialService.acceptFriendRequest(req.fromUid));
        const dec = el('button', VNP_CLS.btn, '×');
        dec.type = 'button';
        dec.title = 'Decline';
        dec.addEventListener('click', () => socialService.declineFriendRequest(req.fromUid));
        acts.append(acc, dec);
        row.append(left, acts);
        scroll.appendChild(row);
      }

      for (const n of socialSnap.nudges.slice(0, 4)) {
        const row = el('div', VNP_CLS.row);
        const left = el('div', VNP_CLS.rowLeft);
        const nAv = el('div', VNP_CLS.av);
        nAv.appendChild(createUiIconEl(n.type === 'invite' ? 'sparkles' : 'wave', {
          size: 15,
          color: n.type === 'invite' ? '#c084fc' : '#a78bfa'
        }));
        left.appendChild(nAv);
        const info = el('div', VNP_CLS.info);
        info.append(
          el('div', VNP_CLS.name, `@${n.fromUsername}`),
          el('div', VNP_CLS.sub, n.type === 'invite' ? `Invite: ${n.title || 'App'}` : 'Waved at you!')
        );
        left.appendChild(info);

        const acts = el('div', VNP_CLS.actions);
        if (n.type === 'invite' && isSafeHttpUrl(n.url)) {
          const jBtn = el('button', VNP_CLS.btnJoin, 'Join');
          jBtn.type = 'button';
          jBtn.addEventListener('click', () => {
            socialService.joinActivityUrl(n.url, n.title || 'App', 'game');
            socialService.dismissNudge(n.id);
            closePopover();
          });
          acts.appendChild(jBtn);
        }
        const dis = el('button', VNP_CLS.btn, '×');
        dis.type = 'button';
        dis.title = 'Dismiss';
        dis.addEventListener('click', () => socialService.dismissNudge(n.id));
        acts.appendChild(dis);
        row.append(left, acts);
        scroll.appendChild(row);
      }
    }

    // Friends Live Activity
    scroll.appendChild(el('div', VNP_CLS.secLabel, `Live Activity (${socialSnap.onlineFriendsCount} online)`));

    if (socialSnap.onlineFriends.length === 0) {
      scroll.appendChild(el('div', VNP_CLS.empty, socialSnap.friendsList.length === 0
        ? 'No friends added yet. Open Profile & Friends to add friends by @username.'
        : 'No friends online right now.'));
    } else {
      for (const f of socialSnap.onlineFriends.slice(0, 8)) {
        const row = el('div', VNP_CLS.row);
        const left = el('div', `${VNP_CLS.rowLeft} cursor-pointer`);
        left.addEventListener('click', () => {
          closePopover();
          AppRegistry.launch('profile', { tab: 'profile', inspectUid: f.uid });
        });
        const fAv = el('div', `${VNP_CLS.av} !bg-transparent`);
        fAv.appendChild(createAvatarEl(f.profile?.avatar || 'av_cipher', {
          size: 28,
          frame: f.profile?.avatarFrame || 'none',
          status: f.presence?.state === 'playing' ? 'playing' : 'online'
        }));
        left.appendChild(fAv);
        const info = el('div', VNP_CLS.info);
        const nameEl = el('div', VNP_CLS.name);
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
        info.appendChild(el('div', VNP_CLS.sub, sub));
        left.appendChild(info);

        const acts = el('div', VNP_CLS.actions);
        if (f.presence?.url && isSafeHttpUrl(f.presence.url)) {
          const jBtn = el('button', VNP_CLS.btnJoin, 'Join');
          jBtn.type = 'button';
          jBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            socialService.joinActivityUrl(f.presence.url, f.presence.title, f.presence.type === 'game' ? 'game' : 'site');
            closePopover();
          });
          acts.appendChild(jBtn);
        }
        const cd = socialService.getNudgeCooldownRemaining(f.uid);
        const wBtn = el('button', VNP_CLS.btn);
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
    const foot = el('div', VNP_CLS.foot);
    const openProfileBtn = el('button', VNP_CLS.footBtn, 'Open Profile & Friends');
    openProfileBtn.type = 'button';
    openProfileBtn.addEventListener('click', () => {
      closePopover();
      AppRegistry.launch('profile', { tab: 'friends' });
    });
    const lbBtn = el('button', VNP_CLS.footBtn);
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
