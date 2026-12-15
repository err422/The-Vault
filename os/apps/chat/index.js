/**
 * @fileoverview Vault Chat — Apple iMessage–inspired Obsidian chat app for VaultOS.
 * Public Lounge (guests read-only, hover mini-profile cards, slur filter, mention-only
 * notifications, Admin mod tools) + user-created Private Group Chats & DMs (free speech,
 * notifications on by default, iMessage Force Notify through DND), Tapback emoji reactions,
 * Reply quotes, and Shareable Wallpaper/Game cards.
 * @module os/apps/chat/index
 */

import settingsManager from '../../core/SettingsManager.js';
import notificationManager from '../../core/NotificationManager.js';
import soundEngine from '../../core/SoundEngine.js';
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
  let modalMode = null; // null | 'new-group' | 'members' | 'pin'
  let newGroupSelected = new Map(); // uid -> { uid, username, displayName, avatar }
  let snap = chatService.getSnapshot();
  let socialSnap = socialService.getSnapshot();
  let lastRenderedRoomId = null;
  let lastRenderedMsgCount = 0;

  chatService.setWindowContext({ open: true, activeRoomId });

  const root = document.createElement('div');
  root.className = 'h-full w-full flex bg-[var(--vault-window-content-bg,#0b0c12)] text-[var(--vault-text-primary,#f4f4f7)] font-[var(--vault-font-sans,-apple-system,BlinkMacSystemFont,system-ui,sans-serif)] text-[13px] overflow-hidden relative select-none';
  containerEl.textContent = '';
  containerEl.appendChild(root);

  // Left Sidebar
  const sidebar = document.createElement('aside');
  sidebar.className = 'w-[244px] shrink-0 max-[680px]:w-[184px] flex flex-col border-0 border-r border-solid border-white/[0.08] bg-[#10111a]/95 min-h-0';

  const sideTop = document.createElement('div');
  sideTop.className = 'p-3 pb-2 flex flex-col gap-2 border-0 border-b border-solid border-white/[0.06]';
  const sideTitleRow = document.createElement('div');
  sideTitleRow.className = 'flex items-center justify-between gap-2';
  const sideTitle = document.createElement('span');
  sideTitle.className = 'text-[14px] font-bold tracking-[-0.02em] text-white';
  sideTitle.textContent = 'Messages';
  const composeBtn = document.createElement('button');
  composeBtn.type = 'button';
  composeBtn.className = 'appearance-none w-7 h-7 rounded-full flex items-center justify-center bg-[var(--vault-accent-primary,#3b82f6)] text-white text-[16px] font-bold border-0 cursor-pointer hover:brightness-110 active:scale-95 transition';
  composeBtn.title = 'New Group Chat or DM';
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
  searchInput.className = 'w-full px-2.5 py-1.5 rounded-[9px] text-[12px] bg-white/[0.06] border border-solid border-white/[0.08] text-white placeholder:text-white/40 focus:outline-none focus:border-[var(--vault-accent-primary,#3b82f6)] box-border';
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
  main.className = 'flex-1 min-w-0 min-h-0 flex flex-col bg-[#0c0d14] relative';

  const headerEl = document.createElement('header');
  headerEl.className = 'shrink-0 h-[52px] px-4 flex items-center justify-between gap-3 border-0 border-b border-solid border-white/[0.08] bg-[#11121c]/90';

  const pinnedBar = document.createElement('div');
  pinnedBar.className = 'hidden shrink-0 px-4 py-2 text-[11.5px] bg-amber-500/12 border-0 border-b border-solid border-amber-400/25 text-amber-100 flex items-center justify-between gap-2';

  const messagesEl = document.createElement('div');
  messagesEl.className = 'flex-1 min-h-0 overflow-y-auto px-4 py-3 flex flex-col gap-1.5 select-text';

  const composerWrap = document.createElement('div');
  composerWrap.className = 'shrink-0 px-3.5 py-2.5 border-0 border-t border-solid border-white/[0.08] bg-[#10111a]/95 flex flex-col gap-2 relative';

  const replyPreviewBar = document.createElement('div');
  replyPreviewBar.className = 'hidden flex items-center justify-between gap-2 px-3 py-1.5 rounded-[10px] bg-white/[0.05] border-0 border-l-2 border-solid border-[var(--vault-accent-primary,#3b82f6)] text-[11.5px]';

  const sharePopover = document.createElement('div');
  sharePopover.className = 'hidden absolute bottom-[58px] left-3.5 z-[30] w-[220px] rounded-[12px] p-1.5 border border-solid border-white/15 bg-[#151624]/98 shadow-[0_14px_36px_rgba(0,0,0,0.7)] flex flex-col gap-1';

  const composerRow = document.createElement('form');
  composerRow.className = 'flex items-center gap-2';

  const attachBtn = document.createElement('button');
  attachBtn.type = 'button';
  attachBtn.className = 'appearance-none w-8 h-8 shrink-0 rounded-full flex items-center justify-center bg-white/[0.08] hover:bg-white/[0.15] text-white/90 text-[16px] border border-solid border-white/10 cursor-pointer transition';
  attachBtn.title = 'Share Wallpaper or Game Invite';
  attachBtn.textContent = '+';

  const forceBtn = document.createElement('button');
  forceBtn.type = 'button';
  forceBtn.className = 'hidden appearance-none h-8 px-2.5 shrink-0 rounded-full text-[11px] font-semibold border border-solid cursor-pointer transition';
  forceBtn.title = 'iMessage Force Notify: delivers notification even if recipients have DND or chat muted';

  const msgInput = document.createElement('input');
  msgInput.type = 'text';
  msgInput.maxLength = MAX_MESSAGE_LEN;
  msgInput.placeholder = 'iMessage...';
  msgInput.className = 'flex-1 min-w-0 h-[36px] px-3.5 rounded-full text-[13px] bg-white/[0.06] border border-solid border-white/12 text-white placeholder:text-white/40 focus:outline-none focus:border-[var(--vault-accent-primary,#3b82f6)]';

  const sendBtn = document.createElement('button');
  sendBtn.type = 'submit';
  sendBtn.className = 'appearance-none w-8 h-8 shrink-0 rounded-full flex items-center justify-center bg-[#0a84ff] hover:brightness-110 active:scale-95 text-white text-[14px] font-bold border-0 cursor-pointer transition disabled:opacity-40';
  sendBtn.title = 'Send';
  sendBtn.textContent = '↑';

  composerRow.append(attachBtn, forceBtn, msgInput, sendBtn);

  const guestBar = document.createElement('div');
  guestBar.className = 'hidden items-center justify-between gap-3 px-2 py-1 text-[12px] text-[#a6a6bd]';
  const guestTxt = document.createElement('span');
  guestTxt.textContent = 'Viewing Public Lounge (read-only) — Sign in to chat, react, or create group chats.';
  const guestBtn = document.createElement('button');
  guestBtn.type = 'button';
  guestBtn.className = 'appearance-none px-3 py-1.5 rounded-full text-[12px] font-semibold bg-[#0a84ff] text-white border-0 cursor-pointer hover:brightness-110 shrink-0';
  guestBtn.textContent = 'Sign In';
  guestBtn.addEventListener('click', () => window.AuthUI?.showLoginModal?.());
  guestBar.append(guestTxt, guestBtn);

  composerWrap.append(replyPreviewBar, sharePopover, composerRow, guestBar);
  main.append(headerEl, pinnedBar, messagesEl, composerWrap);

  const modalOverlay = document.createElement('div');
  modalOverlay.className = 'hidden absolute inset-0 z-[50] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4';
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
      forceBtn.textContent = forceNotify ? '⚡ Notify Anyway ON' : '⚡';
      forceBtn.className = `appearance-none h-8 px-2.5 shrink-0 rounded-full text-[11px] font-semibold border border-solid cursor-pointer transition ${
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
    copy.innerHTML = `<span class="text-white/50">Replying to</span> <strong>${replyTo.displayName || replyTo.username}</strong>: ${String(replyTo.text || 'Card').replace(/</g, '&lt;').slice(0, 70)}`;
    const xBtn = document.createElement('button');
    xBtn.type = 'button';
    xBtn.className = 'appearance-none bg-transparent border-0 text-white/60 hover:text-white cursor-pointer text-[13px] px-1';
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
      b.className = 'appearance-none w-full text-left px-2.5 py-2 rounded-[9px] bg-transparent hover:bg-white/[0.08] border-0 cursor-pointer flex flex-col gap-0.5';
      const t = document.createElement('span');
      t.className = 'text-[12px] font-semibold text-white';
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
          notificationManager.notify({ title: 'No Active Game', message: 'Open a game in UGS Hub or Vault Browser first.', type: 'info' });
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
      btn.className = `appearance-none w-full flex items-center gap-2.5 p-2 rounded-[11px] border border-solid text-left cursor-pointer transition ${
        active
          ? 'bg-[#0a84ff]/20 border-[#0a84ff]/45 text-white'
          : 'bg-transparent border-transparent text-[#d4d4e0] hover:bg-white/[0.06]'
      }`;

      const ico = document.createElement('div');
      ico.className = 'w-9 h-9 rounded-full shrink-0 flex items-center justify-center bg-white/[0.08] text-[16px]';
      ico.textContent = item.badge;

      const meta = document.createElement('div');
      meta.className = 'min-w-0 flex-1';
      const top = document.createElement('div');
      top.className = 'flex items-center justify-between gap-1';
      const ttl = document.createElement('span');
      ttl.className = 'text-[12.5px] font-semibold truncate text-white';
      ttl.textContent = item.title;
      top.appendChild(ttl);
      if (item.muted) {
        const m = document.createElement('span');
        m.className = 'text-[10px] opacity-55';
        m.textContent = '🔕';
        top.appendChild(m);
      }

      const sub = document.createElement('div');
      sub.className = 'text-[11px] text-[#9e9eb8] truncate mt-0.5';
      sub.textContent = item.sub;
      meta.append(top, sub);

      btn.append(ico, meta);
      if (item.unread > 0) {
        const dot = document.createElement('span');
        dot.className = 'px-1.5 py-0.5 min-w-[18px] text-center rounded-full bg-[#0a84ff] text-white text-[10px] font-bold';
        dot.textContent = String(item.unread);
        btn.appendChild(dot);
      }

      btn.addEventListener('click', () => {
        try { soundEngine.playClick(); } catch {}
        activeRoomId = item.id;
        replyTo = null;
        forceNotify = false;
        reactionPickerForMsgId = null;
        chatService.setWindowContext({ activeRoomId });
        syncReplyBar();
        syncForceBtn();
        renderAll();
      });

      roomListEl.appendChild(btn);
    }
  };

  const renderHeader = (room) => {
    headerEl.replaceChildren();
    const left = document.createElement('div');
    left.className = 'min-w-0 flex flex-col';
    const title = document.createElement('div');
    title.className = 'text-[13.5px] font-bold text-white truncate';
    title.textContent = room.name;
    const sub = document.createElement('div');
    sub.className = 'text-[11px] text-[#9e9eb8] truncate';
    sub.textContent = room.isPublic
      ? 'Public Lounge · Mentions notify · Auto-prunes to 70 msgs'
      : `${room.memberUids?.length || 1} members · Notifications ON · Free speech`;
    left.append(title, sub);

    const right = document.createElement('div');
    right.className = 'flex items-center gap-1.5 shrink-0';

    const muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.className = 'appearance-none px-2.5 py-1 rounded-[8px] text-[11.5px] font-semibold border border-solid border-white/10 bg-white/[0.05] text-[#d4d4e0] hover:bg-white/[0.11] cursor-pointer';
    muteBtn.textContent = room.muted ? '🔕 Muted' : '🔔 Alerts';
    muteBtn.addEventListener('click', () => {
      chatService.toggleRoomMute(room.id);
    });
    right.appendChild(muteBtn);

    if (room.isPublic && socialSnap.myIsAdmin) {
      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = 'appearance-none px-2.5 py-1 rounded-[8px] text-[11.5px] font-semibold border border-solid border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 cursor-pointer';
      pinBtn.textContent = '📌 Pin';
      pinBtn.addEventListener('click', () => {
        modalMode = 'pin';
        renderModal();
      });
      right.appendChild(pinBtn);
    }

    if (!room.isPublic) {
      const memBtn = document.createElement('button');
      memBtn.type = 'button';
      memBtn.className = 'appearance-none px-2.5 py-1 rounded-[8px] text-[11.5px] font-semibold border border-solid border-white/10 bg-white/[0.05] text-[#d4d4e0] hover:bg-white/[0.11] cursor-pointer';
      memBtn.textContent = 'Members';
      memBtn.addEventListener('click', () => {
        modalMode = 'members';
        renderModal();
      });
      right.appendChild(memBtn);
    }

    headerEl.append(left, right);

    // Pinned bar (Public Lounge only)
    if (room.isPublic && snap.publicPinned?.text) {
      pinnedBar.classList.remove('hidden');
      pinnedBar.replaceChildren();
      const t = document.createElement('span');
      t.textContent = `📌 ${snap.publicPinned.text}`;
      pinnedBar.appendChild(t);
      if (socialSnap.myIsAdmin) {
        const clr = document.createElement('button');
        clr.type = 'button';
        clr.className = 'appearance-none bg-transparent border-0 text-amber-200/80 hover:text-white cursor-pointer text-[11px]';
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
      empty.className = 'm-auto text-center text-[#8f8fa6] max-w-[32ch] space-y-1';
      empty.innerHTML = `<div class="text-[14px] font-semibold text-white/85">${room.isPublic ? 'Welcome to Public Lounge' : 'Start the conversation'}</div><div class="text-[12px]">${room.isPublic ? 'Be the first to drop a message or share your Wallpaper Studio build.' : 'Private messages here are unfiltered and notify members by default.'}</div>`;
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

      const row = document.createElement('div');
      row.dataset.msgId = msg.id;
      row.className = `group/msg flex flex-col ${isMe ? 'items-end' : 'items-start'} ${grouped ? 'mt-0.5' : 'mt-2.5'}`;

      // Sender header (for incoming messages when not grouped)
      if (!isMe && !grouped) {
        const sRow = document.createElement('div');
        sRow.className = 'flex items-center gap-1.5 mb-1 pl-9 flex-wrap';
        const nameEl = document.createElement('span');
        nameEl.className = `text-[11.5px] font-bold cursor-default ${resolveNameStyleClass(msg.nameColor)}`;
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
      line.className = `flex items-end gap-2 max-w-[82%] ${isMe ? 'flex-row-reverse' : 'flex-row'}`;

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
      bubbleWrap.className = 'relative flex flex-col';

      const bubble = document.createElement('div');
      bubble.className = isMe
        ? 'px-3.5 py-2 rounded-[18px] rounded-br-[5px] bg-[#0a84ff] text-white text-[13px] leading-[1.42] shadow-[0_4px_14px_rgba(10,132,255,0.28)] break-words'
        : 'px-3.5 py-2 rounded-[18px] rounded-bl-[5px] bg-[#1e2030] border border-solid border-white/[0.08] text-[#f4f4f7] text-[13px] leading-[1.42] break-words';

      if (msg.replyTo) {
        const q = document.createElement('button');
        q.type = 'button';
        q.className = `appearance-none block w-full text-left mb-1.5 px-2.5 py-1 rounded-[9px] border-0 border-l-2 border-solid text-[11px] cursor-pointer ${
          isMe ? 'bg-black/20 border-white/60 text-white/90' : 'bg-black/30 border-[var(--vault-accent-primary,#8b5cf6)] text-white/75'
        }`;
        q.textContent = `↩ ${msg.replyTo.displayName || msg.replyTo.username}: ${msg.replyTo.text || 'Card'}`;
        q.addEventListener('click', () => {
          const target = messagesEl.querySelector(`[data-msg-id="${msg.replyTo.id}"]`);
          target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
        bubble.appendChild(q);
      }

      if (msg.text) {
        const txt = document.createElement('div');
        txt.className = 'whitespace-pre-wrap';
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
          pill.className = `appearance-none inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] border border-solid cursor-pointer transition ${
            reacted
              ? 'bg-[#0a84ff]/25 border-[#0a84ff]/60 text-white'
              : 'bg-[#171825] border-white/12 text-white/85 hover:bg-white/10'
          }`;
          pill.textContent = `${em} ${uids.length}`;
          pill.addEventListener('click', () => {
            if (!snap.isLoggedIn) return;
            chatService.toggleReaction(room.id, msg.id, em);
          });
          rRow.appendChild(pill);
        }
        bubbleWrap.appendChild(rRow);
      }

      // Hover Action Controls (Reply, React, Delete)
      if (snap.isLoggedIn) {
        const acts = document.createElement('div');
        acts.className = 'opacity-0 group-hover/msg:opacity-100 transition-opacity flex items-center gap-1 self-center';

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
    box.className = 'w-full max-w-[400px] rounded-[14px] border border-solid border-white/15 bg-[#131420] p-4 flex flex-col gap-3 shadow-2xl';

    const closeModal = () => {
      modalMode = null;
      renderModal();
    };

    if (modalMode === 'new-group') {
      const head = document.createElement('div');
      head.className = 'flex items-center justify-between';
      head.innerHTML = '<span class="text-[14px] font-bold text-white">New Group Chat / DM</span>';
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'appearance-none bg-transparent border-0 text-white/60 hover:text-white cursor-pointer';
      x.textContent = '✕';
      x.addEventListener('click', closeModal);
      head.appendChild(x);
      box.appendChild(head);

      const nameInp = document.createElement('input');
      nameInp.type = 'text';
      nameInp.placeholder = 'Group name (optional for 1-on-1 DM)';
      nameInp.className = 'w-full px-3 py-2 rounded-[9px] text-[12.5px] bg-white/[0.06] border border-solid border-white/12 text-white box-border';
      box.appendChild(nameInp);

      const userSearch = document.createElement('input');
      userSearch.type = 'text';
      userSearch.placeholder = 'Search friends or @username to add...';
      userSearch.className = 'w-full px-3 py-2 rounded-[9px] text-[12.5px] bg-white/[0.06] border border-solid border-white/12 text-white box-border';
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
          ch.className = 'appearance-none px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#0a84ff]/25 border border-solid border-[#0a84ff]/55 text-white cursor-pointer';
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
          b.className = 'appearance-none w-full flex items-center gap-2 p-2 rounded-[8px] bg-white/[0.03] hover:bg-white/[0.09] border-0 text-left text-white cursor-pointer';
          b.appendChild(createAvatarEl(u.avatar || 'av_cipher', { size: 24 }));
          const sp = document.createElement('span');
          sp.className = 'text-[12px] font-medium truncate';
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
      createBtn.className = 'appearance-none w-full py-2 rounded-[9px] bg-[#0a84ff] hover:brightness-110 text-white text-[12.5px] font-semibold border-0 cursor-pointer';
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
          chatService.setWindowContext({ activeRoomId });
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
      box.innerHTML = `<div class="text-[14px] font-bold text-white">${room.name} · Members</div>`;
      const list = document.createElement('div');
      list.className = 'flex flex-col gap-1 max-h-[160px] overflow-y-auto text-[12px] text-white/85';
      for (const uid of (room.memberUids || [])) {
        const r = document.createElement('div');
        r.className = 'px-2.5 py-1.5 rounded bg-white/[0.04]';
        r.textContent = room.memberNames?.[uid] || uid;
        list.appendChild(r);
      }
      const addInp = document.createElement('input');
      addInp.type = 'text';
      addInp.placeholder = 'Add person by exact @username...';
      addInp.className = 'w-full px-3 py-2 rounded-[9px] text-[12px] bg-white/[0.06] border border-solid border-white/12 text-white box-border';
      const foot = document.createElement('div');
      foot.className = 'flex items-center justify-between gap-2 pt-1';

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'appearance-none px-3 py-1.5 rounded-[8px] bg-[#0a84ff] text-white text-[12px] font-semibold border-0 cursor-pointer';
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
      leaveBtn.className = 'appearance-none px-3 py-1.5 rounded-[8px] bg-rose-500/20 text-rose-200 border border-solid border-rose-400/40 text-[12px] font-semibold cursor-pointer';
      leaveBtn.textContent = 'Leave Chat';
      leaveBtn.addEventListener('click', async () => {
        await chatService.leavePrivateRoom(room.id);
        activeRoomId = PUBLIC_ROOM_ID;
        closeModal();
        renderAll();
      });

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'appearance-none px-3 py-1.5 rounded-[8px] bg-white/[0.08] text-white text-[12px] border-0 cursor-pointer';
      closeBtn.textContent = 'Done';
      closeBtn.addEventListener('click', closeModal);

      foot.append(addBtn, leaveBtn, closeBtn);
      box.append(list, addInp, foot);
    } else if (modalMode === 'pin') {
      box.innerHTML = '<div class="text-[14px] font-bold text-white">Pin Public Lounge Announcement</div>';
      const pinInp = document.createElement('input');
      pinInp.type = 'text';
      pinInp.maxLength = 280;
      pinInp.value = snap.publicPinned?.text || '';
      pinInp.placeholder = 'Announcement text (leave blank to clear)...';
      pinInp.className = 'w-full px-3 py-2 rounded-[9px] text-[12.5px] bg-white/[0.06] border border-solid border-white/12 text-white box-border';
      const foot = document.createElement('div');
      foot.className = 'flex justify-end gap-2';
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.className = 'appearance-none px-3 py-1.5 rounded-[8px] bg-white/[0.08] text-white text-[12px] border-0 cursor-pointer';
      cancel.textContent = 'Cancel';
      cancel.addEventListener('click', closeModal);
      const save = document.createElement('button');
      save.type = 'button';
      save.className = 'appearance-none px-3 py-1.5 rounded-[8px] bg-amber-500 text-black text-[12px] font-bold border-0 cursor-pointer';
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
  minSize: { width: 520, height: 420 },
  mount,
};
