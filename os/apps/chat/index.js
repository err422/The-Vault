/**
 * @fileoverview Vault Chat — Apple iMessage–inspired Obsidian chat app for VaultOS.
 * Public Lounge (guests read-only, hover/tap mini-profile cards, slur filter, mention-only
 * notifications, Admin mod tools) + user-created Private Group Chats & DMs (free speech,
 * notifications on by default, iMessage Force Notify through DND), Tapback emoji reactions,
 * Reply quotes, Shareable Wallpaper/Game cards, and native iOS drill-down navigation on Phone.
 * @module os/apps/chat/index
 */

import settingsManager from '../../core/SettingsManager.js';
import notificationManager from '../../core/NotificationManager.js';
import soundEngine from '../../core/SoundEngine.js';
import deviceModeManager from '../../core/DeviceModeManager.js';
import { createScope } from '../../core/Scope.js';
import socialService, { resolveNameStyleClass } from '../../services/SocialService.js';
import activityTracker from '../../services/ActivityTracker.js';
import chatService, {
  PUBLIC_ROOM_ID,
  MAX_MESSAGE_LEN,
  TAPBACK_EMOJIS,
} from '../../services/ChatService.js';
import { createAvatarEl } from '../../ui/IconRegistry.js';
import { createTagPillsEl, createLevelBadgeEl } from '../profile/helpers.js';
import { attachChatHoverPreview, hideChatHoverCard, renderRichCard } from './hoverAndCards.js';

function formatTimeShort(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function mount(containerEl) {
  const scope = createScope();
  chatService.init();

  let activeRoomId = PUBLIC_ROOM_ID;
  let searchQuery = '';
  let replyTo = null;
  let forceNotify = false;
  let shareMenuOpen = false;
  let reactionPickerForMsgId = null;
  let selectedMsgId = null;
  let modalMode = null; // null | 'new-group' | 'members' | 'pin'
  let newGroupSelected = new Map(); // uid -> { uid, username, displayName, avatar }
  let snap = chatService.getSnapshot();
  let socialSnap = socialService.getSnapshot();
  let lastRenderedRoomId = null;
  let lastRenderedMsgCount = 0;

  const isCompactLayout = () => (
    deviceModeManager.getMode() === 'phone' ||
    Boolean(containerEl.closest('[data-touch-layout="tablet-slideover"]')) ||
    (containerEl.clientWidth > 0 && containerEl.clientWidth < 600)
  );

  // On phone / narrow slide-over, open on the iOS Messages conversation list first
  let mobileShowingThread = !isCompactLayout();

  chatService.setWindowContext({
    open: true,
    activeRoomId: mobileShowingThread ? activeRoomId : undefined,
  });

  const root = document.createElement('div');
  root.className = 'vc-root h-full w-full flex bg-[var(--vault-window-content-bg,#0b0c12)] text-[var(--vault-text-primary,#f4f4f7)] font-[var(--vault-font-sans,-apple-system,BlinkMacSystemFont,system-ui,sans-serif)] text-[13px] overflow-hidden relative select-none';
  if (mobileShowingThread) root.classList.add('vc-mobile-thread');
  containerEl.textContent = '';
  containerEl.appendChild(root);

  const setMobileThread = (showing) => {
    mobileShowingThread = Boolean(showing);
    root.classList.toggle('vc-mobile-thread', mobileShowingThread);
    if (mobileShowingThread) {
      chatService.setWindowContext({ open: true, activeRoomId });
    }
  };

  // Left Sidebar (Full-width Messages list on Phone / Slide-Over)
  const sidebar = document.createElement('aside');
  sidebar.className = 'vc-sidebar w-[244px] shrink-0 max-[680px]:w-[200px] flex flex-col border-0 border-r border-solid border-white/[0.08] bg-[#10111a]/95 min-h-0';

  const sideTop = document.createElement('div');
  sideTop.className = 'p-3 pb-2.5 flex flex-col gap-2 border-0 border-b border-solid border-white/[0.06]';
  const sideTitleRow = document.createElement('div');
  sideTitleRow.className = 'flex items-center justify-between gap-2';
  const sideTitle = document.createElement('span');
  sideTitle.className = 'text-[15px] font-bold tracking-[-0.02em] text-white';
  sideTitle.textContent = 'Messages';
  const composeBtn = document.createElement('button');
  composeBtn.type = 'button';
  composeBtn.className = 'appearance-none w-8 h-8 rounded-full flex items-center justify-center bg-[var(--vault-accent-primary,#3b82f6)] text-white text-[18px] leading-none font-bold border-0 cursor-pointer hover:brightness-110 active:scale-95 transition';
  composeBtn.title = 'New Group Chat or DM';
  composeBtn.setAttribute('aria-label', 'New Group Chat or DM');
  composeBtn.textContent = '+';
  composeBtn.addEventListener('click', () => {
    if (!snap.isLoggedIn) {
      notificationManager.notify({ title: 'Sign In Required', message: 'Sign in to create private groups or DMs.', type: 'info' });
      return;
    }
    try { soundEngine.playClick(); } catch {}
    newGroupSelected.clear();
    modalMode = 'new-group';
    renderModal();
  });
  sideTitleRow.append(sideTitle, composeBtn);

  const searchInput = document.createElement('input');
  searchInput.type = 'text';
  searchInput.placeholder = 'Search chats...';
  searchInput.className = 'w-full px-3 py-2 sm:py-1.5 rounded-[10px] text-[16px] sm:text-[12px] bg-white/[0.06] border border-solid border-white/[0.08] text-white placeholder:text-white/40 focus:outline-none focus:border-[var(--vault-accent-primary,#3b82f6)] box-border';
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value.trim().toLowerCase();
    renderSidebar();
  });
  sideTop.append(sideTitleRow, searchInput);

  const roomListEl = document.createElement('div');
  roomListEl.className = 'flex-1 overflow-y-auto p-2 flex flex-col gap-1';
  sidebar.append(sideTop, roomListEl);

  // Right Thread Column
  const main = document.createElement('section');
  main.className = 'vc-main flex-1 min-w-0 min-h-0 flex flex-col bg-[#0c0d14] relative';

  const headerEl = document.createElement('header');
  headerEl.className = 'vc-header shrink-0 min-h-[52px] px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2 border-0 border-b border-solid border-white/[0.08] bg-[#11121c]/90';

  const pinnedBar = document.createElement('div');
  pinnedBar.className = 'hidden shrink-0 px-3.5 sm:px-4 py-2 text-[11.5px] bg-amber-500/12 border-0 border-b border-solid border-amber-400/25 text-amber-100 flex items-center justify-between gap-2';

  const messagesEl = document.createElement('div');
  messagesEl.className = 'flex-1 min-h-0 overflow-y-auto px-3 sm:px-4 py-3 flex flex-col gap-1.5 select-text';
  messagesEl.addEventListener('click', () => {
    if (selectedMsgId || reactionPickerForMsgId) {
      selectedMsgId = null;
      reactionPickerForMsgId = null;
      renderMessages(getActiveRoom());
    }
  });

  const composerWrap = document.createElement('div');
  composerWrap.className = 'vc-composer shrink-0 px-3 sm:px-3.5 py-2.5 border-0 border-t border-solid border-white/[0.08] bg-[#10111a]/95 flex flex-col gap-2 relative';

  const replyPreviewBar = document.createElement('div');
  replyPreviewBar.className = 'hidden flex items-center justify-between gap-2 px-3 py-1.5 rounded-[10px] bg-white/[0.05] border-0 border-l-2 border-solid border-[var(--vault-accent-primary,#3b82f6)] text-[11.5px]';

  const sharePopover = document.createElement('div');
  sharePopover.className = 'hidden absolute bottom-[62px] left-3 z-[30] w-[min(240px,calc(100vw-24px))] rounded-[12px] p-1.5 border border-solid border-white/15 bg-[#151624]/98 shadow-[0_14px_36px_rgba(0,0,0,0.7)] flex flex-col gap-1';

  const composerRow = document.createElement('form');
  composerRow.className = 'flex items-center gap-2';

  const attachBtn = document.createElement('button');
  attachBtn.type = 'button';
  attachBtn.className = 'appearance-none w-9 h-9 sm:w-8 sm:h-8 shrink-0 rounded-full flex items-center justify-center bg-white/[0.08] hover:bg-white/[0.15] text-white/90 text-[18px] leading-none border border-solid border-white/10 cursor-pointer transition';
  attachBtn.title = 'Share Wallpaper or Game Invite';
  attachBtn.setAttribute('aria-label', 'Share Wallpaper or Game Invite');
  attachBtn.textContent = '+';

  const forceBtn = document.createElement('button');
  forceBtn.type = 'button';
  forceBtn.className = 'hidden appearance-none h-9 sm:h-8 px-2.5 shrink-0 rounded-full text-[11px] font-semibold border border-solid cursor-pointer transition whitespace-nowrap';
  forceBtn.title = 'iMessage Force Notify: delivers notification even if recipients have DND or chat muted';

  const msgInput = document.createElement('input');
  msgInput.type = 'text';
  msgInput.maxLength = MAX_MESSAGE_LEN;
  msgInput.placeholder = 'iMessage...';
  msgInput.className = 'flex-1 min-w-0 h-[38px] sm:h-[36px] px-3.5 rounded-full text-[16px] sm:text-[13px] bg-white/[0.06] border border-solid border-white/12 text-white placeholder:text-white/40 focus:outline-none focus:border-[var(--vault-accent-primary,#3b82f6)]';

  const sendBtn = document.createElement('button');
  sendBtn.type = 'submit';
  sendBtn.className = 'appearance-none w-9 h-9 sm:w-8 sm:h-8 shrink-0 rounded-full flex items-center justify-center bg-[#0a84ff] hover:brightness-110 active:scale-95 text-white text-[15px] font-bold border-0 cursor-pointer transition disabled:opacity-40';
  sendBtn.title = 'Send';
  sendBtn.setAttribute('aria-label', 'Send message');
  sendBtn.textContent = '↑';

  composerRow.append(attachBtn, forceBtn, msgInput, sendBtn);

  const guestBar = document.createElement('div');
  guestBar.className = 'hidden items-center justify-between gap-2.5 px-1.5 py-1 text-[12px] text-[#a6a6bd] flex-wrap';
  const guestTxt = document.createElement('span');
  guestTxt.className = 'flex-1 min-w-[160px]';
  guestTxt.textContent = 'Viewing Public Lounge (read-only) — Sign in to chat, react, or create group chats.';
  const guestBtn = document.createElement('button');
  guestBtn.type = 'button';
  guestBtn.className = 'appearance-none px-3.5 py-2 sm:py-1.5 rounded-full text-[12px] font-semibold bg-[#0a84ff] text-white border-0 cursor-pointer hover:brightness-110 shrink-0';
  guestBtn.textContent = 'Sign In';
  guestBtn.addEventListener('click', () => window.AuthUI?.showLoginModal?.());
  guestBar.append(guestTxt, guestBtn);

  composerWrap.append(replyPreviewBar, sharePopover, composerRow, guestBar);
  main.append(headerEl, pinnedBar, messagesEl, composerWrap);

  const modalOverlay = document.createElement('div');
  modalOverlay.className = 'hidden absolute inset-0 z-[50] bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4';
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) {
      modalMode = null;
      renderModal();
    }
  });
  root.append(sidebar, main, modalOverlay);

  const getActiveRoom = () => {
    if (activeRoomId === PUBLIC_ROOM_ID) {
      return {
        id: PUBLIC_ROOM_ID,
        isPublic: true,
        name: 'Public Lounge',
        messages: snap.publicMessages,
        muted: snap.publicMuted,
      };
    }
    const found = snap.privateRooms.find((r) => r.id === activeRoomId);
    if (!found) {
      activeRoomId = PUBLIC_ROOM_ID;
      return {
        id: PUBLIC_ROOM_ID,
        isPublic: true,
        name: 'Public Lounge',
        messages: snap.publicMessages,
        muted: snap.publicMuted,
      };
    }
    return { ...found, isPublic: false };
  };

  const syncForceBtn = () => {
    const isPrivate = activeRoomId !== PUBLIC_ROOM_ID;
    forceBtn.classList.toggle('hidden', !isPrivate);
    if (isPrivate) {
      const compact = isCompactLayout();
      forceBtn.textContent = forceNotify ? (compact ? '⚡ ON' : '⚡ Notify Anyway ON') : '⚡';
      forceBtn.className = `appearance-none h-9 sm:h-8 px-2.5 shrink-0 rounded-full text-[11px] font-semibold border border-solid cursor-pointer transition whitespace-nowrap ${
        forceNotify
          ? 'bg-amber-500/25 border-amber-400/60 text-amber-200'
          : 'bg-white/[0.06] border-white/10 text-white/70 hover:bg-white/[0.12]'
      }`;
    }
  };

  const syncReplyBar = () => {
    if (!replyTo) {
      replyPreviewBar.classList.add('hidden');
      replyPreviewBar.replaceChildren();
      return;
    }
    replyPreviewBar.classList.remove('hidden');
    replyPreviewBar.replaceChildren();
    const copy = document.createElement('div');
    copy.className = 'min-w-0 truncate text-white/80';
    const prefix = document.createElement('span');
    prefix.className = 'text-white/50';
    prefix.textContent = 'Replying to ';
    const who = document.createElement('strong');
    who.textContent = replyTo.displayName || replyTo.username || 'User';
    const snippet = document.createTextNode(`: ${String(replyTo.text || 'Card').slice(0, 70)}`);
    copy.append(prefix, who, snippet);
    const xBtn = document.createElement('button');
    xBtn.type = 'button';
    xBtn.setAttribute('aria-label', 'Cancel reply');
    xBtn.className = 'appearance-none bg-transparent border-0 text-white/60 hover:text-white cursor-pointer text-[14px] min-w-[28px] min-h-[28px] flex items-center justify-center';
    xBtn.textContent = '✕';
    xBtn.addEventListener('click', () => {
      replyTo = null;
      syncReplyBar();
    });
    replyPreviewBar.append(copy, xBtn);
  };

  const syncShareMenu = () => {
    sharePopover.classList.toggle('hidden', !shareMenuOpen);
    if (!shareMenuOpen) return;
    sharePopover.replaceChildren();

    const makeItem = (title, sub, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'appearance-none w-full text-left px-3 py-2.5 rounded-[9px] bg-transparent hover:bg-white/[0.08] border-0 cursor-pointer flex flex-col gap-0.5';
      const t = document.createElement('span');
      t.className = 'text-[12.5px] font-semibold text-white';
      t.textContent = title;
      const s = document.createElement('span');
      s.className = 'text-[10.5px] text-[#9e9eb8]';
      s.textContent = sub;
      b.append(t, s);
      b.addEventListener('click', () => {
        shareMenuOpen = false;
        syncShareMenu();
        onClick();
      });
      return b;
    };

    sharePopover.appendChild(makeItem('Share My Wallpaper', 'Send clickable Wallpaper Studio card', async () => {
      try {
        const { encodeRecipeCode, DEFAULT_STUDIO_RECIPE } = await import('../../ui/wallpapers/studio/recipe.js');
        const recipe = settingsManager.get('customWallpaperRecipe') || DEFAULT_STUDIO_RECIPE;
        const code = encodeRecipeCode(recipe);
        await chatService.sendMessage(activeRoomId, {
          text: msgInput.value.trim(),
          replyTo,
          forceNotify,
          card: {
            kind: 'wallpaper',
            name: recipe.name || 'Custom Wallpaper',
            engine: recipe.engine === 'three' ? `3D · ${recipe.threeScene}` : recipe.engine,
            bg: recipe.colors?.bg || '#07070f',
            c1: recipe.colors?.c1 || '#8b5cf6',
            c2: recipe.colors?.c2 || '#38bdf8',
            code,
          },
        });
        msgInput.value = '';
        replyTo = null;
        forceNotify = false;
        syncReplyBar();
        syncForceBtn();
      } catch (err) {
        notificationManager.notify({ title: 'Share Failed', message: err?.message || 'Could not share wallpaper.', type: 'warning' });
      }
    }));

    const act = activityTracker.getCurrentActivity();
    sharePopover.appendChild(makeItem(
      'Invite to Current Game',
      act ? `Playing: ${act.title}` : 'Open a game first to invite',
      async () => {
        if (!act || !act.url) {
          notificationManager.notify({ title: 'No Active Game', message: 'Open a game in Activity Hub or Vault Browser first.', type: 'info' });
          return;
        }
        try {
          await chatService.sendMessage(activeRoomId, {
            text: msgInput.value.trim(),
            replyTo,
            forceNotify,
            card: { kind: 'game', title: act.title, url: act.url },
          });
          msgInput.value = '';
          replyTo = null;
          forceNotify = false;
          syncReplyBar();
          syncForceBtn();
        } catch (err) {
          notificationManager.notify({ title: 'Invite Failed', message: err?.message || 'Could not send invite.', type: 'warning' });
        }
      }
    ));
  };

  attachBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    shareMenuOpen = !shareMenuOpen;
    syncShareMenu();
  });

  forceBtn.addEventListener('click', () => {
    try { soundEngine.playClick(); } catch {}
    forceNotify = !forceNotify;
    syncForceBtn();
  });

  composerRow.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = msgInput.value.trim();
    if (!text) return;
    sendBtn.disabled = true;
    try {
      await chatService.sendMessage(activeRoomId, { text, replyTo, forceNotify });
      msgInput.value = '';
      replyTo = null;
      forceNotify = false;
      syncReplyBar();
      syncForceBtn();
    } catch (err) {
      notificationManager.notify({ title: 'Vault Chat', message: err?.message || 'Could not send message.', type: 'warning' });
    } finally {
      sendBtn.disabled = false;
      msgInput.focus();
    }
  });

  const renderSidebar = () => {
    roomListEl.replaceChildren();
    const items = [
      {
        id: PUBLIC_ROOM_ID,
        title: 'Public Lounge',
        sub: snap.publicMessages[snap.publicMessages.length - 1]
          ? `${snap.publicMessages[snap.publicMessages.length - 1].displayName}: ${snap.publicMessages[snap.publicMessages.length - 1].text || 'Shared card'}`
          : 'Site-wide public hangout',
        unread: snap.publicUnread,
        muted: snap.publicMuted,
        badge: '🌐',
      },
      ...snap.privateRooms.map((r) => ({
        id: r.id,
        title: r.name || 'Private Chat',
        sub: r.lastMessage
          ? `${r.lastMessage.displayName}: ${r.lastMessage.text || 'Shared card'}`
          : `${r.memberUids.length} members`,
        unread: r.unread,
        muted: r.muted,
        badge: r.memberUids.length > 2 ? '👥' : '💬',
      })),
    ].filter((it) => !searchQuery || it.title.toLowerCase().includes(searchQuery) || it.sub.toLowerCase().includes(searchQuery));

    for (const item of items) {
      const active = item.id === activeRoomId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `vc-room-btn appearance-none w-full flex items-center gap-2.5 p-2.5 sm:p-2 rounded-[12px] border border-solid text-left cursor-pointer transition ${
        active
          ? 'bg-[#0a84ff]/20 border-[#0a84ff]/45 text-white'
          : 'bg-transparent border-transparent text-[#d4d4e0] hover:bg-white/[0.06]'
      }`;

      const ico = document.createElement('div');
      ico.className = 'w-10 h-10 sm:w-9 sm:h-9 rounded-full shrink-0 flex items-center justify-center bg-white/[0.08] text-[17px]';
      ico.textContent = item.badge;

      const meta = document.createElement('div');
      meta.className = 'min-w-0 flex-1';
      const top = document.createElement('div');
      top.className = 'flex items-center justify-between gap-1';
      const ttl = document.createElement('span');
      ttl.className = 'text-[13.5px] sm:text-[12.5px] font-semibold truncate text-white';
      ttl.textContent = item.title;
      top.appendChild(ttl);
      if (item.muted) {
        const m = document.createElement('span');
        m.className = 'text-[10px] opacity-55';
        m.textContent = '🔕';
        top.appendChild(m);
      }

      const sub = document.createElement('div');
      sub.className = 'text-[11.5px] sm:text-[11px] text-[#9e9eb8] truncate mt-0.5';
      sub.textContent = item.sub;
      meta.append(top, sub);

      btn.append(ico, meta);
      if (item.unread > 0) {
        const dot = document.createElement('span');
        dot.className = 'px-1.5 py-0.5 min-w-[20px] text-center rounded-full bg-[#0a84ff] text-white text-[10.5px] font-bold';
        dot.textContent = String(item.unread);
        btn.appendChild(dot);
      }

      const chev = document.createElement('span');
      chev.className = 'vc-room-chevron text-[16px] text-white/35 pl-0.5';
      chev.setAttribute('aria-hidden', 'true');
      chev.textContent = '›';
      btn.appendChild(chev);

      btn.addEventListener('click', () => {
        try { soundEngine.playClick(); } catch {}
        activeRoomId = item.id;
        replyTo = null;
        forceNotify = false;
        reactionPickerForMsgId = null;
        selectedMsgId = null;
        setMobileThread(true);
        chatService.setWindowContext({ open: true, activeRoomId });
        syncReplyBar();
        syncForceBtn();
        renderAll();
      });

      roomListEl.appendChild(btn);
    }
  };

  const renderHeader = (room) => {
    headerEl.replaceChildren();
    const compact = isCompactLayout();

    const leftWrap = document.createElement('div');
    leftWrap.className = 'min-w-0 flex items-center gap-2 flex-1';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'vc-mobile-back appearance-none items-center gap-1 min-h-[36px] px-2.5 rounded-full bg-white/[0.08] active:bg-white/[0.16] text-[#60a5fa] text-[13px] font-semibold border border-solid border-white/10 cursor-pointer shrink-0 whitespace-nowrap';
    const otherUnread = Math.max(0, (snap.totalUnread || 0) - (room.isPublic ? (snap.publicUnread || 0) : (room.unread || 0)));
    const backLbl = document.createElement('span');
    backLbl.textContent = '‹ Chats';
    backBtn.appendChild(backLbl);
    if (otherUnread > 0) {
      const bdg = document.createElement('span');
      bdg.className = 'px-1.5 py-[1px] rounded-full bg-[#0a84ff] text-white text-[10px] font-bold leading-tight';
      bdg.textContent = otherUnread > 99 ? '99+' : String(otherUnread);
      backBtn.appendChild(bdg);
    }
    backBtn.addEventListener('click', () => {
      try { soundEngine.playClick(); } catch {}
      selectedMsgId = null;
      reactionPickerForMsgId = null;
      shareMenuOpen = false;
      syncShareMenu();
      hideChatHoverCard();
      setMobileThread(false);
    });
    leftWrap.appendChild(backBtn);

    const left = document.createElement('div');
    left.className = 'min-w-0 flex flex-col';
    const title = document.createElement('div');
    title.className = 'text-[13.5px] font-bold text-white truncate';
    title.textContent = room.name;
    const sub = document.createElement('div');
    sub.className = 'text-[11px] text-[#9e9eb8] truncate';
    sub.textContent = room.isPublic
      ? (compact ? 'Public Lounge · 70 msg cap' : 'Public Lounge · Mentions notify · Auto-prunes to 70 msgs')
      : (compact ? `${room.memberUids?.length || 1} members` : `${room.memberUids?.length || 1} members · Notifications ON · Free speech`);
    left.append(title, sub);
    leftWrap.appendChild(left);

    const right = document.createElement('div');
    right.className = 'flex items-center gap-1.5 shrink-0';

    const muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.className = 'appearance-none min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded-[9px] text-[11.5px] font-semibold border border-solid border-white/10 bg-white/[0.05] text-[#d4d4e0] hover:bg-white/[0.11] cursor-pointer whitespace-nowrap';
    muteBtn.title = room.muted ? 'Unmute room alerts' : 'Mute room alerts';
    muteBtn.textContent = compact ? (room.muted ? '🔕' : '🔔') : (room.muted ? '🔕 Muted' : '🔔 Alerts');
    muteBtn.addEventListener('click', () => {
      chatService.toggleRoomMute(room.id);
    });
    right.appendChild(muteBtn);

    if (room.isPublic && socialSnap.myIsAdmin) {
      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = 'appearance-none min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded-[9px] text-[11.5px] font-semibold border border-solid border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 cursor-pointer whitespace-nowrap';
      pinBtn.title = 'Pin announcement';
      pinBtn.textContent = compact ? '📌' : '📌 Pin';
      pinBtn.addEventListener('click', () => {
        modalMode = 'pin';
        renderModal();
      });
      right.appendChild(pinBtn);
    }

    if (!room.isPublic) {
      const memBtn = document.createElement('button');
      memBtn.type = 'button';
      memBtn.className = 'appearance-none min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded-[9px] text-[11.5px] font-semibold border border-solid border-white/10 bg-white/[0.05] text-[#d4d4e0] hover:bg-white/[0.11] cursor-pointer whitespace-nowrap';
      memBtn.textContent = compact ? '👥' : 'Members';
      memBtn.title = 'Room members';
      memBtn.addEventListener('click', () => {
        modalMode = 'members';
        renderModal();
      });
      right.appendChild(memBtn);
    }

    headerEl.append(leftWrap, right);

    // Pinned bar (Public Lounge only)
    if (room.isPublic && snap.publicPinned?.text) {
      pinnedBar.classList.remove('hidden');
      pinnedBar.replaceChildren();
      const t = document.createElement('span');
      t.className = 'min-w-0 break-words';
      t.textContent = `📌 ${snap.publicPinned.text}`;
      pinnedBar.appendChild(t);
      if (socialSnap.myIsAdmin) {
        const clr = document.createElement('button');
        clr.type = 'button';
        clr.className = 'appearance-none bg-transparent border-0 text-amber-200/80 hover:text-white cursor-pointer text-[11.5px] shrink-0 px-1.5 py-1';
        clr.textContent = 'Clear';
        clr.addEventListener('click', () => chatService.adminSetPinned(''));
        pinnedBar.appendChild(clr);
      }
    } else {
      pinnedBar.classList.add('hidden');
    }
  };

  const renderMessages = (room) => {
    hideChatHoverCard();
    const wasNearBottom = messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight < 90;
    const roomChanged = lastRenderedRoomId !== room.id;
    const countChanged = lastRenderedMsgCount !== room.messages.length;
    lastRenderedRoomId = room.id;
    lastRenderedMsgCount = room.messages.length;

    messagesEl.replaceChildren();

    if (!room.messages.length) {
      const empty = document.createElement('div');
      empty.className = 'm-auto text-center text-[#8f8fa6] max-w-[32ch] space-y-1 px-4';
      const eTitle = document.createElement('div');
      eTitle.className = 'text-[14px] font-semibold text-white/85';
      eTitle.textContent = room.isPublic ? 'Welcome to Public Lounge' : 'Start the conversation';
      const eSub = document.createElement('div');
      eSub.className = 'text-[12px]';
      eSub.textContent = room.isPublic
        ? 'Be the first to drop a message or share your Wallpaper Studio build.'
        : 'Private messages here are unfiltered and notify members by default.';
      empty.append(eTitle, eSub);
      messagesEl.appendChild(empty);
      return;
    }

    let prevUid = null;
    let prevTs = 0;

    for (const msg of room.messages) {
      const isMe = Boolean(snap.uid && msg.uid === snap.uid);
      const grouped = prevUid === msg.uid && (msg.createdAt - prevTs) < 120_000;
      prevUid = msg.uid;
      prevTs = msg.createdAt;
      const isSelected = selectedMsgId === msg.id;

      const row = document.createElement('div');
      row.dataset.msgId = msg.id;
      row.className = `group/msg flex flex-col ${isMe ? 'items-end' : 'items-start'} ${grouped ? 'mt-0.5' : 'mt-2.5'}`;

      // Sender header (for incoming messages when not grouped)
      if (!isMe && !grouped) {
        const sRow = document.createElement('div');
        sRow.className = 'flex items-center gap-1.5 mb-1 pl-9 flex-wrap';
        const nameEl = document.createElement('span');
        nameEl.className = `text-[11.5px] font-bold ${resolveNameStyleClass(msg.nameColor)}`;
        nameEl.textContent = msg.displayName || msg.username;
        if (room.isPublic) attachChatHoverPreview(nameEl, msg);
        sRow.appendChild(nameEl);
        sRow.appendChild(createLevelBadgeEl(msg.xp || 0, msg.rebirths || 0));
        const tagsEl = createTagPillsEl(msg.tags, msg.crewTag);
        if (tagsEl.childNodes.length) sRow.appendChild(tagsEl);
        const ts = document.createElement('span');
        ts.className = 'text-[10px] text-[#787890] ml-0.5';
        ts.textContent = formatTimeShort(msg.createdAt);
        sRow.appendChild(ts);
        row.appendChild(sRow);
      }

      const line = document.createElement('div');
      line.className = `flex items-end gap-2 max-w-[90%] sm:max-w-[82%] ${isMe ? 'flex-row-reverse' : 'flex-row'}`;

      if (!isMe) {
        const avSlot = document.createElement('div');
        avSlot.className = 'w-7 shrink-0 flex items-end justify-center';
        if (!grouped) {
          const av = createAvatarEl(msg.avatar || 'av_cipher', { size: 28, frame: msg.avatarFrame || 'none' });
          if (room.isPublic) attachChatHoverPreview(av, msg);
          avSlot.appendChild(av);
        }
        line.appendChild(avSlot);
      }

      // iMessage Bubble
      const bubbleWrap = document.createElement('div');
      bubbleWrap.className = 'relative flex flex-col min-w-0';

      const bubble = document.createElement('div');
      bubble.className = isMe
        ? `px-3.5 py-2 rounded-[18px] rounded-br-[5px] bg-[#0a84ff] text-white text-[13.5px] sm:text-[13px] leading-[1.42] shadow-[0_4px_14px_rgba(10,132,255,0.28)] break-words ${isSelected ? 'ring-2 ring-white/60' : ''}`
        : `px-3.5 py-2 rounded-[18px] rounded-bl-[5px] bg-[#1e2030] border border-solid border-white/[0.08] text-[#f4f4f7] text-[13.5px] sm:text-[13px] leading-[1.42] break-words ${isSelected ? 'ring-2 ring-[#60a5fa]/70' : ''}`;

      if (snap.isLoggedIn) {
        bubble.addEventListener('click', (e) => {
          if (e.target.closest('button, a')) return;
          e.stopPropagation();
          try { soundEngine.playClick(); } catch {}
          selectedMsgId = selectedMsgId === msg.id ? null : msg.id;
          reactionPickerForMsgId = null;
          renderMessages(room);
        });
      }

      if (msg.replyTo) {
        const q = document.createElement('button');
        q.type = 'button';
        q.className = `appearance-none block w-full text-left mb-1.5 px-2.5 py-1 rounded-[9px] border-0 border-l-2 border-solid text-[11px] cursor-pointer ${
          isMe ? 'bg-black/20 border-white/60 text-white/90' : 'bg-black/30 border-[var(--vault-accent-primary,#8b5cf6)] text-white/75'
        }`;
        q.textContent = `↩ ${msg.replyTo.displayName || msg.replyTo.username}: ${msg.replyTo.text || 'Card'}`;
        q.addEventListener('click', (e) => {
          e.stopPropagation();
          const target = messagesEl.querySelector(`[data-msg-id="${CSS.escape(String(msg.replyTo.id || ''))}"]`);
          target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
        bubble.appendChild(q);
      }

      if (msg.text) {
        const txt = document.createElement('div');
        txt.className = 'whitespace-pre-wrap break-words';
        txt.textContent = msg.text;
        bubble.appendChild(txt);
      }

      const rich = renderRichCard(msg.card);
      if (rich) bubble.appendChild(rich);

      bubbleWrap.appendChild(bubble);

      // Tapback Reactions
      const reactEntries = Object.entries(msg.reactions || {})
        .map(([em, users]) => [em, Object.keys(users || {}).filter((u) => users[u] === true)])
        .filter(([, uids]) => uids.length > 0);

      if (reactEntries.length > 0) {
        const rRow = document.createElement('div');
        rRow.className = `flex items-center gap-1 flex-wrap mt-1 ${isMe ? 'justify-end' : 'justify-start'}`;
        for (const [em, uids] of reactEntries) {
          const reacted = Boolean(snap.uid && uids.includes(snap.uid));
          const pill = document.createElement('button');
          pill.type = 'button';
          pill.className = `appearance-none inline-flex items-center gap-1 px-2 py-0.5 min-h-[26px] rounded-full text-[11.5px] border border-solid cursor-pointer transition ${
            reacted
              ? 'bg-[#0a84ff]/25 border-[#0a84ff]/60 text-white'
              : 'bg-[#171825] border-white/12 text-white/85 hover:bg-white/10'
          }`;
          pill.textContent = `${em} ${uids.length}`;
          pill.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!snap.isLoggedIn) return;
            chatService.toggleReaction(room.id, msg.id, em);
          });
          rRow.appendChild(pill);
        }
        bubbleWrap.appendChild(rRow);
      }

      // Desktop Hover Action Controls (Reply, React, Delete)
      if (snap.isLoggedIn) {
        const acts = document.createElement('div');
        acts.className = 'vc-desktop-msg-acts opacity-0 group-hover/msg:opacity-100 transition-opacity flex items-center gap-1 self-center shrink-0';

        const mkAct = (label, title, fn) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.title = title;
          b.className = 'appearance-none w-6 h-6 rounded-full bg-white/[0.07] hover:bg-white/[0.16] text-white/80 text-[11px] border-0 cursor-pointer flex items-center justify-center';
          b.textContent = label;
          b.addEventListener('click', (e) => {
            e.stopPropagation();
            fn();
          });
          return b;
        };

        acts.appendChild(mkAct('☺', 'React', () => {
          reactionPickerForMsgId = reactionPickerForMsgId === msg.id ? null : msg.id;
          renderMessages(room);
        }));
        acts.appendChild(mkAct('↩', 'Reply', () => {
          replyTo = msg;
          syncReplyBar();
          msgInput.focus();
        }));
        if (isMe || (room.isPublic && socialSnap.myIsAdmin)) {
          acts.appendChild(mkAct('🗑', 'Delete', () => chatService.deleteMessage(room.id, msg.id)));
        }

        if (reactionPickerForMsgId === msg.id) {
          const picker = document.createElement('div');
          picker.className = 'flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#1a1c2c] border border-solid border-white/15 shadow-lg';
          for (const em of TAPBACK_EMOJIS) {
            const eb = document.createElement('button');
            eb.type = 'button';
            eb.className = 'appearance-none bg-transparent border-0 text-[13px] p-1 hover:scale-125 transition cursor-pointer';
            eb.textContent = em;
            eb.addEventListener('click', (e) => {
              e.stopPropagation();
              reactionPickerForMsgId = null;
              chatService.toggleReaction(room.id, msg.id, em);
            });
            picker.appendChild(eb);
          }
          acts.appendChild(picker);
        }

        line.append(bubbleWrap, acts);
      } else {
        line.appendChild(bubbleWrap);
      }

      row.appendChild(line);

      // Touch / Tap Action & Tapback Tray (accessible on mobile & desktop tap)
      if (snap.isLoggedIn && isSelected) {
        const tray = document.createElement('div');
        tray.className = `mt-1.5 ${isMe ? 'mr-1' : 'ml-9'} flex flex-wrap items-center gap-1 px-2 py-1.5 rounded-[14px] bg-[#171928]/98 border border-solid border-white/15 shadow-[0_10px_28px_rgba(0,0,0,0.55)] max-w-[calc(100%-36px)]`;
        tray.addEventListener('click', (e) => e.stopPropagation());

        for (const em of TAPBACK_EMOJIS) {
          const eb = document.createElement('button');
          eb.type = 'button';
          eb.className = 'appearance-none min-w-[34px] min-h-[34px] rounded-full bg-white/[0.06] active:bg-white/[0.2] hover:bg-white/[0.14] border-0 text-[15px] flex items-center justify-center cursor-pointer transition';
          eb.textContent = em;
          eb.addEventListener('click', (e) => {
            e.stopPropagation();
            selectedMsgId = null;
            chatService.toggleReaction(room.id, msg.id, em);
          });
          tray.appendChild(eb);
        }

        const divider = document.createElement('span');
        divider.className = 'w-px h-5 bg-white/15 mx-0.5';
        tray.appendChild(divider);

        const repBtn = document.createElement('button');
        repBtn.type = 'button';
        repBtn.className = 'appearance-none min-h-[34px] px-2.5 rounded-full bg-[#0a84ff]/20 border border-solid border-[#0a84ff]/45 text-[#93c5fd] text-[12px] font-semibold cursor-pointer';
        repBtn.textContent = '↩ Reply';
        repBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          replyTo = msg;
          selectedMsgId = null;
          syncReplyBar();
          renderMessages(room);
          msgInput.focus();
        });
        tray.appendChild(repBtn);

        if (isMe || (room.isPublic && socialSnap.myIsAdmin)) {
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'appearance-none min-h-[34px] px-2.5 rounded-full bg-rose-500/20 border border-solid border-rose-400/40 text-rose-200 text-[12px] font-semibold cursor-pointer';
          delBtn.textContent = '🗑 Delete';
          delBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            selectedMsgId = null;
            chatService.deleteMessage(room.id, msg.id);
          });
          tray.appendChild(delBtn);
        }

        row.appendChild(tray);
      }

      if (msg.forceNotify) {
        const fnLbl = document.createElement('div');
        fnLbl.className = 'text-[10px] text-amber-300/80 mt-0.5 px-1';
        fnLbl.textContent = '⚡ Delivered with Notify Anyway';
        row.appendChild(fnLbl);
      }

      messagesEl.appendChild(row);
    }

    if (roomChanged || (countChanged && wasNearBottom)) {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }
  };

  const renderComposerAccess = (room) => {
    const canSend = snap.isLoggedIn;
    composerRow.classList.toggle('hidden', !canSend);
    guestBar.classList.toggle('hidden', canSend);
    guestBar.classList.toggle('flex', !canSend);
    msgInput.placeholder = room.isPublic ? 'Message Public Lounge...' : `iMessage ${room.name}...`;
    syncForceBtn();
  };

  const renderModal = () => {
    modalOverlay.classList.toggle('hidden', !modalMode);
    modalOverlay.replaceChildren();
    if (!modalMode) return;

    const box = document.createElement('div');
    box.className = 'w-full max-w-[400px] max-h-[82dvh] overflow-y-auto rounded-[14px] border border-solid border-white/15 bg-[#131420] p-4 flex flex-col gap-3 shadow-2xl';
    box.addEventListener('click', (e) => e.stopPropagation());

    const closeModal = () => {
      modalMode = null;
      renderModal();
    };

    if (modalMode === 'new-group') {
      const head = document.createElement('div');
      head.className = 'flex items-center justify-between';
      const headTitle = document.createElement('span');
      headTitle.className = 'text-[14px] font-bold text-white';
      headTitle.textContent = 'New Group Chat / DM';
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'appearance-none bg-transparent border-0 text-white/60 hover:text-white cursor-pointer min-w-[32px] min-h-[32px] flex items-center justify-center';
      x.textContent = '✕';
      x.addEventListener('click', closeModal);
      head.append(headTitle, x);
      box.appendChild(head);

      const nameInp = document.createElement('input');
      nameInp.type = 'text';
      nameInp.placeholder = 'Group name (optional for 1-on-1 DM)';
      nameInp.className = 'w-full px-3 py-2 rounded-[9px] text-[16px] sm:text-[12.5px] bg-white/[0.06] border border-solid border-white/12 text-white box-border';
      box.appendChild(nameInp);

      const userSearch = document.createElement('input');
      userSearch.type = 'text';
      userSearch.placeholder = 'Search friends or @username to add...';
      userSearch.className = 'w-full px-3 py-2 rounded-[9px] text-[16px] sm:text-[12.5px] bg-white/[0.06] border border-solid border-white/12 text-white box-border';
      box.appendChild(userSearch);

      const selectedChips = document.createElement('div');
      selectedChips.className = 'flex flex-wrap gap-1.5';
      const resultsBox = document.createElement('div');
      resultsBox.className = 'max-h-[160px] overflow-y-auto flex flex-col gap-1';

      const syncSelected = () => {
        selectedChips.replaceChildren();
        for (const u of newGroupSelected.values()) {
          const ch = document.createElement('button');
          ch.type = 'button';
          ch.className = 'appearance-none px-2.5 py-1 rounded-full text-[11.5px] font-semibold bg-[#0a84ff]/25 border border-solid border-[#0a84ff]/55 text-white cursor-pointer';
          ch.textContent = `@${u.username} ✕`;
          ch.addEventListener('click', () => {
            newGroupSelected.delete(u.uid);
            syncSelected();
          });
          selectedChips.appendChild(ch);
        }
      };

      const renderCandidates = (list) => {
        resultsBox.replaceChildren();
        for (const u of list) {
          if (!u?.uid || u.uid === snap.uid) continue;
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'appearance-none w-full flex items-center gap-2.5 p-2.5 sm:p-2 rounded-[9px] bg-white/[0.03] hover:bg-white/[0.09] border-0 text-left text-white cursor-pointer';
          b.appendChild(createAvatarEl(u.avatar || 'av_cipher', { size: 26 }));
          const sp = document.createElement('span');
          sp.className = 'text-[12.5px] font-medium truncate';
          sp.textContent = `${u.displayName || u.username} (@${u.username})`;
          b.appendChild(sp);
          b.addEventListener('click', () => {
            newGroupSelected.set(u.uid, u);
            syncSelected();
          });
          resultsBox.appendChild(b);
        }
      };

      // Default show friends
      renderCandidates((socialSnap.friendsList || []).map((f) => ({
        uid: f.uid,
        username: f.profile?.username || 'friend',
        displayName: f.profile?.displayName || f.profile?.username || 'Friend',
        avatar: f.profile?.avatar,
      })));

      let tmr = 0;
      userSearch.addEventListener('input', () => {
        window.clearTimeout(tmr);
        const q = userSearch.value.trim();
        tmr = window.setTimeout(async () => {
          if (!q) {
            renderCandidates((socialSnap.friendsList || []).map((f) => ({
              uid: f.uid,
              username: f.profile?.username || 'friend',
              displayName: f.profile?.displayName || f.profile?.username || 'Friend',
              avatar: f.profile?.avatar,
            })));
            return;
          }
          const matches = await socialService.searchUsersByPrefix(q);
          renderCandidates(matches);
        }, 160);
      });

      const createBtn = document.createElement('button');
      createBtn.type = 'button';
      createBtn.className = 'appearance-none w-full min-h-[40px] py-2 rounded-[10px] bg-[#0a84ff] hover:brightness-110 text-white text-[13px] font-semibold border-0 cursor-pointer';
      createBtn.textContent = 'Create Chat';
      createBtn.addEventListener('click', async () => {
        if (newGroupSelected.size === 0) {
          notificationManager.notify({ title: 'Add Members', message: 'Pick at least 1 person to chat with.', type: 'info' });
          return;
        }
        createBtn.disabled = true;
        try {
          const roomId = await chatService.createPrivateRoom({
            name: nameInp.value.trim(),
            members: [...newGroupSelected.values()],
          });
          activeRoomId = roomId;
          setMobileThread(true);
          chatService.setWindowContext({ open: true, activeRoomId });
          closeModal();
          renderAll();
        } catch (err) {
          createBtn.disabled = false;
          notificationManager.notify({ title: 'Could not create chat', message: err?.message || 'Error.', type: 'error' });
        }
      });

      box.append(selectedChips, resultsBox, createBtn);
    } else if (modalMode === 'members') {
      const room = getActiveRoom();
      const mTitle = document.createElement('div');
      mTitle.className = 'text-[14px] font-bold text-white truncate';
      mTitle.textContent = `${room.name} · Members`;
      box.appendChild(mTitle);
      const list = document.createElement('div');
      list.className = 'flex flex-col gap-1 max-h-[160px] overflow-y-auto text-[12px] text-white/85';
      for (const uid of (room.memberUids || [])) {
        const r = document.createElement('div');
        r.className = 'px-2.5 py-2 rounded bg-white/[0.04]';
        r.textContent = room.memberNames?.[uid] || uid;
        list.appendChild(r);
      }
      const addInp = document.createElement('input');
      addInp.type = 'text';
      addInp.placeholder = 'Add person by exact @username...';
      addInp.className = 'w-full px-3 py-2 rounded-[9px] text-[16px] sm:text-[12px] bg-white/[0.06] border border-solid border-white/12 text-white box-border';
      const foot = document.createElement('div');
      foot.className = 'flex items-center justify-between gap-2 pt-1 flex-wrap';

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'appearance-none min-h-[36px] px-3 py-1.5 rounded-[8px] bg-[#0a84ff] text-white text-[12px] font-semibold border-0 cursor-pointer';
      addBtn.textContent = 'Add Member';
      addBtn.addEventListener('click', async () => {
        const matches = await socialService.searchUsersByPrefix(addInp.value.trim());
        const exact = matches.find((m) => m.username.toLowerCase() === addInp.value.replace(/^@/, '').trim().toLowerCase()) || matches[0];
        if (!exact) {
          notificationManager.notify({ title: 'User Not Found', message: 'No matching @username found.', type: 'warning' });
          return;
        }
        await chatService.addMemberToRoom(room.id, exact);
        addInp.value = '';
        notificationManager.notify({ title: 'Added', message: `Added @${exact.username} to ${room.name}.`, type: 'success' });
        closeModal();
      });

      const leaveBtn = document.createElement('button');
      leaveBtn.type = 'button';
      leaveBtn.className = 'appearance-none min-h-[36px] px-3 py-1.5 rounded-[8px] bg-rose-500/20 text-rose-200 border border-solid border-rose-400/40 text-[12px] font-semibold cursor-pointer';
      leaveBtn.textContent = 'Leave Chat';
      leaveBtn.addEventListener('click', async () => {
        await chatService.leavePrivateRoom(room.id);
        activeRoomId = PUBLIC_ROOM_ID;
        if (isCompactLayout()) setMobileThread(false);
        closeModal();
        renderAll();
      });

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'appearance-none min-h-[36px] px-3 py-1.5 rounded-[8px] bg-white/[0.08] text-white text-[12px] border-0 cursor-pointer';
      closeBtn.textContent = 'Done';
      closeBtn.addEventListener('click', closeModal);

      foot.append(addBtn, leaveBtn, closeBtn);
      box.append(list, addInp, foot);
    } else if (modalMode === 'pin') {
      const pTitle = document.createElement('div');
      pTitle.className = 'text-[14px] font-bold text-white';
      pTitle.textContent = 'Pin Public Lounge Announcement';
      box.appendChild(pTitle);
      const pinInp = document.createElement('input');
      pinInp.type = 'text';
      pinInp.maxLength = 280;
      pinInp.value = snap.publicPinned?.text || '';
      pinInp.placeholder = 'Announcement text (leave blank to clear)...';
      pinInp.className = 'w-full px-3 py-2 rounded-[9px] text-[16px] sm:text-[12.5px] bg-white/[0.06] border border-solid border-white/12 text-white box-border';
      const foot = document.createElement('div');
      foot.className = 'flex justify-end gap-2 flex-wrap';
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.className = 'appearance-none min-h-[36px] px-3 py-1.5 rounded-[8px] bg-white/[0.08] text-white text-[12px] border-0 cursor-pointer';
      cancel.textContent = 'Cancel';
      cancel.addEventListener('click', closeModal);
      const save = document.createElement('button');
      save.type = 'button';
      save.className = 'appearance-none min-h-[36px] px-3 py-1.5 rounded-[8px] bg-amber-500 text-black text-[12px] font-bold border-0 cursor-pointer';
      save.textContent = 'Save Pin';
      save.addEventListener('click', async () => {
        await chatService.adminSetPinned(pinInp.value);
        closeModal();
      });
      foot.append(cancel, save);
      box.append(pinInp, foot);
    }

    modalOverlay.appendChild(box);
  };

  const renderAll = () => {
    const room = getActiveRoom();
    renderSidebar();
    renderHeader(room);
    renderMessages(room);
    renderComposerAccess(room);
  };

  scope.on(document, 'click', () => {
    if (shareMenuOpen) {
      shareMenuOpen = false;
      syncShareMenu();
    }
  });

  scope.on(window, 'resize', () => {
    renderHeader(getActiveRoom());
    syncForceBtn();
  });

  scope.add(chatService.subscribe((next) => {
    snap = next;
    renderAll();
  }));
  scope.add(socialService.subscribe((next) => {
    socialSnap = next;
    renderAll();
  }));

  renderAll();

  return () => {
    hideChatHoverCard();
    chatService.setWindowContext({ open: false });
    scope.dispose();
    containerEl.textContent = '';
  };
}

export default {
  id: 'vault-chat',
  name: 'Vault Chat',
  icon: 'vault-chat',
  category: 'Social',
  version: '1.0.0',
  singleton: true,
  defaultSize: { width: 840, height: 590 },
  minSize: { width: 340, height: 400 },
  mount,
};
