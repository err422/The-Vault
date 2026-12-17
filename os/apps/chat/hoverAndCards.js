/**
 * @fileoverview Public Lounge hover/tap mini-profile preview card & Shareable Rich Cards
 * (Wallpaper Studio VWS1 recipes + Game Invites) for Vault Chat.
 * @module os/apps/chat/hoverAndCards
 */

import AppRegistry from '../../core/AppRegistry.js';
import settingsManager from '../../core/SettingsManager.js';
import notificationManager from '../../core/NotificationManager.js';
import soundEngine from '../../core/SoundEngine.js';
import socialService, {
  formatDuration,
  applyBannerToElement,
  resolveNameStyleClass,
  resolveCardEffectClass,
  resolveTitleLabel,
  isSafeHttpUrl,
} from '../../services/SocialService.js';
import chatService from '../../services/ChatService.js';
import { createAvatarEl } from '../../ui/IconRegistry.js';
import { createTagPillsEl, createLevelBadgeEl, createVaultPlusCrown } from '../profile/helpers.js';

let _hoverEl = null;
let _hideTimer = 0;
let _outsideCleanup = null;

export function hideChatHoverCard() {
  window.clearTimeout(_hideTimer);
  if (_outsideCleanup) {
    _outsideCleanup();
    _outsideCleanup = null;
  }
  if (_hoverEl) {
    _hoverEl.remove();
    _hoverEl = null;
  }
}

function scheduleHide() {
  window.clearTimeout(_hideTimer);
  _hideTimer = window.setTimeout(hideChatHoverCard, 170);
}

export function attachChatHoverPreview(anchorEl, msg) {
  let enterTimer = 0;
  anchorEl.style.cursor = 'pointer';
  anchorEl.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'touch') return;
    window.clearTimeout(enterTimer);
    enterTimer = window.setTimeout(() => showHoverCard(anchorEl, msg, { pinned: false }), 150);
  });
  anchorEl.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'touch') return;
    window.clearTimeout(enterTimer);
    scheduleHide();
  });
  anchorEl.addEventListener('click', (e) => {
    e.stopPropagation();
    window.clearTimeout(enterTimer);
    try { soundEngine.playClick(); } catch {}
    showHoverCard(anchorEl, msg, { pinned: true });
  });
}

function showHoverCard(anchorEl, msg, { pinned = false } = {}) {
  window.clearTimeout(_hideTimer);
  hideChatHoverCard();

  const socialSnap = socialService.getSnapshot();
  const isSelf = socialSnap.uid === msg.uid;
  const isFriend = Boolean(socialSnap.friends?.[msg.uid]);
  const isAdminViewer = Boolean(socialSnap.myIsAdmin);

  const card = document.createElement('div');
  const fxCls = resolveCardEffectClass(msg.cardEffect);
  card.className = `fixed z-[9600] w-[min(296px,calc(100vw-24px))] rounded-[14px] overflow-hidden border border-solid border-white/15 bg-[#11121b]/96 shadow-[0_20px_50px_rgba(0,0,0,0.74)] text-[#f4f4f7] font-[var(--vault-font-sans,system-ui,sans-serif)] pointer-events-auto ${fxCls}`;
  card.style.setProperty('--vp-accent', msg.accentColor || '#8b5cf6');
  card.addEventListener('click', (e) => e.stopPropagation());
  if (!pinned) {
    card.addEventListener('pointerenter', () => window.clearTimeout(_hideTimer));
    card.addEventListener('pointerleave', scheduleHide);
  }

  const banner = document.createElement('div');
  banner.className = 'relative h-[60px] bg-cover bg-center border-0 border-b border-solid border-white/10';
  applyBannerToElement(banner, msg.banner || 'nebula');
  const scrim = document.createElement('div');
  scrim.className = 'absolute inset-0 [background:linear-gradient(to_top,rgba(12,13,20,0.78),rgba(12,13,20,0.1))]';
  banner.appendChild(scrim);

  if (pinned) {
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close profile preview');
    closeBtn.className = 'appearance-none absolute top-2 right-2 z-[3] w-7 h-7 rounded-full bg-black/55 hover:bg-black/75 text-white/90 text-[12px] border border-solid border-white/20 flex items-center justify-center cursor-pointer';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      hideChatHoverCard();
    });
    banner.appendChild(closeBtn);
  }
  card.appendChild(banner);

  const body = document.createElement('div');
  body.className = 'p-3 pt-0 flex flex-col gap-2';

  const topRow = document.createElement('div');
  topRow.className = 'flex items-end justify-between gap-2';
  const avWrap = document.createElement('div');
  avWrap.className = '-mt-6 relative z-[2] rounded-[13px] p-[3px] bg-[#11121b] shadow-lg';
  avWrap.appendChild(createAvatarEl(msg.avatar || 'av_cipher', {
    size: 44,
    frame: msg.avatarFrame || 'none',
  }));
  topRow.append(avWrap, createLevelBadgeEl(msg.xp || 0, msg.rebirths || 0));
  body.appendChild(topRow);

  const idBox = document.createElement('div');
  idBox.className = 'flex flex-col gap-0.5 min-w-0';
  const nLine = document.createElement('div');
  nLine.className = 'flex items-center gap-1.5 flex-wrap';
  const nSpan = document.createElement('span');
  nSpan.className = `text-[13.5px] font-bold truncate ${resolveNameStyleClass(msg.nameColor)}`;
  nSpan.textContent = msg.displayName || msg.username;
  nLine.appendChild(nSpan);
  if (msg.isVaultPlus) nLine.appendChild(createVaultPlusCrown());
  idBox.appendChild(nLine);

  const titleLbl = resolveTitleLabel(msg.title);
  const sub = document.createElement('div');
  sub.className = 'text-[11px] text-[#9e9eb8] truncate';
  sub.textContent = titleLbl ? `@${msg.username} · ${titleLbl}` : `@${msg.username}`;
  idBox.appendChild(sub);

  const tagsEl = createTagPillsEl(msg.tags, msg.crewTag);
  if (tagsEl.childNodes.length) {
    tagsEl.className += ' pt-0.5';
    idBox.appendChild(tagsEl);
  }
  body.appendChild(idBox);

  const stats = document.createElement('div');
  stats.className = 'grid grid-cols-3 gap-1 p-1.5 rounded-[9px] bg-white/[0.04] border border-solid border-white/[0.07] text-center';
  [
    ['Week', formatDuration(msg.weeklySeconds || 0)],
    ['All-Time', formatDuration(msg.totalSeconds || 0)],
    ['Streak', `${msg.currentStreak || 0}d`],
  ].forEach(([l, v]) => {
    const c = document.createElement('div');
    const ve = document.createElement('div');
    ve.className = 'text-[11.5px] font-bold font-mono text-white';
    ve.textContent = v;
    const le = document.createElement('div');
    le.className = 'text-[9.5px] text-[#9e9eb8]';
    le.textContent = l;
    c.append(ve, le);
    stats.appendChild(c);
  });
  body.appendChild(stats);

  if (!isSelf && socialSnap.isLoggedIn) {
    const actions = document.createElement('div');
    actions.className = 'flex items-center gap-1.5 flex-wrap';

    if (isFriend) {
      const tag = document.createElement('span');
      tag.className = 'flex-1 text-center text-[11px] font-semibold text-emerald-300 py-1.5 px-2 rounded-lg bg-emerald-500/15 border border-solid border-emerald-400/30';
      tag.textContent = 'Friends ✓';
      actions.appendChild(tag);
    } else {
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'appearance-none flex-1 min-h-[34px] py-1.5 px-2.5 rounded-lg text-[11.5px] font-semibold bg-[var(--vault-accent-primary,#8b5cf6)] text-white border-0 cursor-pointer hover:brightness-110';
      addBtn.textContent = 'Add Friend';
      addBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        addBtn.disabled = true;
        addBtn.textContent = 'Sending...';
        try {
          const res = await socialService.sendFriendRequestByUsername(msg.username);
          addBtn.textContent = res.status === 'accepted' ? 'Friends ✓' : 'Sent ✓';
        } catch (err) {
          addBtn.disabled = false;
          addBtn.textContent = 'Add Friend';
          notificationManager.notify({ title: 'Friend Request', message: err?.message || 'Failed.', type: 'warning' });
        }
      });
      actions.appendChild(addBtn);
    }

    if (isAdminViewer && !msg.isAdmin) {
      const muteBtn = document.createElement('button');
      muteBtn.type = 'button';
      muteBtn.className = 'appearance-none min-h-[34px] py-1.5 px-2.5 rounded-lg text-[11px] font-semibold bg-rose-500/20 text-rose-200 border border-solid border-rose-400/40 cursor-pointer hover:bg-rose-500/30';
      muteBtn.textContent = 'Mute 10m';
      muteBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        try {
          await chatService.adminMuteUser(msg.uid, 10 * 60 * 1000);
          notificationManager.notify({ title: 'User Muted', message: `Muted @${msg.username} in Public Lounge for 10 minutes.`, type: 'success' });
          hideChatHoverCard();
        } catch (err) {
          notificationManager.notify({ title: 'Mute Failed', message: err?.message || 'Error.', type: 'error' });
        }
      });
      actions.appendChild(muteBtn);
    }

    body.appendChild(actions);
  }

  card.appendChild(body);
  document.body.appendChild(card);
  _hoverEl = card;

  const rect = anchorEl.getBoundingClientRect();
  const cRect = card.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let left = vw < 520 ? Math.max(12, (vw - cRect.width) / 2) : rect.left + 8;
  let top = rect.bottom + 6;
  if (left + cRect.width > vw - 12) left = Math.max(12, vw - cRect.width - 12);
  if (top + cRect.height > vh - 16) top = Math.max(16, rect.top - cRect.height - 6);
  if (top + cRect.height > vh - 16) top = Math.max(16, Math.round((vh - cRect.height) / 2));
  card.style.left = `${Math.round(left)}px`;
  card.style.top = `${Math.round(top)}px`;

  const onOutsidePointer = (ev) => {
    if (_hoverEl && !_hoverEl.contains(ev.target) && !anchorEl.contains(ev.target)) {
      hideChatHoverCard();
    }
  };
  const onEsc = (ev) => {
    if (ev.key === 'Escape') hideChatHoverCard();
  };
  window.setTimeout(() => {
    if (_hoverEl !== card) return;
    document.addEventListener('pointerdown', onOutsidePointer, true);
    document.addEventListener('keydown', onEsc);
    _outsideCleanup = () => {
      document.removeEventListener('pointerdown', onOutsidePointer, true);
      document.removeEventListener('keydown', onEsc);
    };
  }, 0);
}

export function renderRichCard(card) {
  if (!card || typeof card !== 'object') return null;

  if (card.kind === 'wallpaper' && card.code) {
    const wrap = document.createElement('div');
    wrap.className = 'mt-1.5 w-[min(236px,100%)] max-w-full rounded-[12px] overflow-hidden border border-solid border-white/15 bg-black/35';
    const preview = document.createElement('div');
    preview.className = 'h-[58px] w-full flex items-end p-2';
    const c1 = card.c1 || '#8b5cf6';
    const c2 = card.c2 || '#38bdf8';
    const bg = card.bg || '#07070f';
    preview.style.background = `linear-gradient(135deg, ${bg} 0%, ${c1} 55%, ${c2} 100%)`;
    const badge = document.createElement('span');
    badge.className = 'px-1.5 py-0.5 rounded bg-black/55 text-[10px] font-bold uppercase tracking-wider text-white';
    badge.textContent = card.engine || 'Wallpaper';
    preview.appendChild(badge);

    const foot = document.createElement('div');
    foot.className = 'p-2.5 flex items-center justify-between gap-2';
    const meta = document.createElement('div');
    meta.className = 'min-w-0';
    const t = document.createElement('div');
    t.className = 'text-[12px] font-semibold text-white truncate';
    t.textContent = card.name || 'Custom Wallpaper';
    const sub = document.createElement('div');
    sub.className = 'text-[10px] text-white/60';
    sub.textContent = 'Wallpaper Studio Recipe';
    meta.append(t, sub);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'appearance-none shrink-0 min-h-[32px] px-3 py-1 rounded-lg text-[11.5px] font-semibold bg-white/15 hover:bg-white/25 text-white border border-solid border-white/20 cursor-pointer';
    btn.textContent = 'Apply';
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      try { soundEngine.playClick(); } catch {}
      try {
        const { decodeRecipeCode } = await import('../../ui/wallpapers/studio/recipe.js');
        const decoded = decodeRecipeCode(card.code);
        if (!decoded) throw new Error('Invalid wallpaper recipe.');
        settingsManager.set('customWallpaperRecipe', decoded);
        settingsManager.set('customWallpaperEnabled', true);
        notificationManager.notify({
          title: 'Wallpaper Applied',
          message: `Loaded "${decoded.name}" from Vault Chat!`,
          type: 'success',
        });
      } catch (err) {
        notificationManager.notify({ title: 'Could not apply', message: err?.message || 'Invalid recipe.', type: 'warning' });
      }
    });

    foot.append(meta, btn);
    wrap.append(preview, foot);
    return wrap;
  }

  if (card.kind === 'game' && isSafeHttpUrl(card.url)) {
    const wrap = document.createElement('div');
    wrap.className = 'mt-1.5 w-[min(236px,100%)] max-w-full rounded-[12px] p-2.5 border border-solid border-emerald-400/30 bg-emerald-950/35 flex items-center justify-between gap-2';
    const meta = document.createElement('div');
    meta.className = 'min-w-0';
    const lbl = document.createElement('div');
    lbl.className = 'text-[10px] font-bold uppercase tracking-wider text-emerald-300';
    lbl.textContent = 'Game Invite';
    const t = document.createElement('div');
    t.className = 'text-[12.5px] font-semibold text-white truncate';
    t.textContent = card.title || 'Open Game';
    meta.append(lbl, t);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'appearance-none shrink-0 min-h-[32px] px-3 py-1 rounded-lg text-[11.5px] font-semibold bg-emerald-500/85 hover:bg-emerald-400 text-black border-0 cursor-pointer';
    btn.textContent = 'Join';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      try { soundEngine.playClick(); } catch {}
      AppRegistry.launch('browser', { url: card.url, title: card.title || 'Game', source: 'game' });
    });
    wrap.append(meta, btn);
    return wrap;
  }

  if (card.kind === 'casino-win') {
    const wrap = document.createElement('div');
    wrap.className = 'mt-1.5 w-[min(256px,100%)] max-w-full rounded-[12px] overflow-hidden border border-solid border-amber-400/40 bg-[#0d0e15] shadow-[0_10px_28px_rgba(0,0,0,0.45)]';
    const top = document.createElement('div');
    top.className = 'px-3 py-1.5 flex items-center justify-between gap-2 bg-[linear-gradient(90deg,rgba(212,175,55,0.22),rgba(212,175,55,0.04))] border-0 border-b border-solid border-amber-400/20';
    const tag = document.createElement('span');
    tag.className = 'text-[10px] font-bold uppercase tracking-[0.12em] text-amber-300';
    tag.textContent = 'Obsidian Casino · Big Win';
    const vip = document.createElement('span');
    vip.className = 'text-[10px] font-semibold text-amber-200/80';
    vip.textContent = `${card.vip || 'Bronze'} VIP`;
    top.append(tag, vip);

    const body = document.createElement('div');
    body.className = 'p-2.5 flex items-center justify-between gap-2';
    const meta = document.createElement('div');
    meta.className = 'min-w-0';
    const payout = Number(card.payout) || 0;
    const mult = Number(card.mult) || 0;
    const amt = document.createElement('div');
    amt.className = 'text-[15px] font-extrabold font-mono tabular-nums text-amber-300 leading-tight';
    amt.textContent = `+${payout.toLocaleString()} VC`;
    const sub = document.createElement('div');
    sub.className = 'text-[11px] text-white/75 truncate mt-0.5';
    sub.textContent = `${card.game || 'Casino'}${mult > 0 ? ` · ${mult}x` : ''}`;
    meta.append(amt, sub);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'appearance-none shrink-0 min-h-[32px] px-3 py-1 rounded-lg text-[11.5px] font-bold bg-[linear-gradient(135deg,#f5c84c,#b48216)] hover:brightness-110 text-[#0b0c12] border-0 cursor-pointer';
    btn.textContent = 'Play';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      try { soundEngine.playClick(); } catch {}
      AppRegistry.launch('obsidian-casino');
    });

    body.append(meta, btn);
    wrap.append(top, body);
    return wrap;
  }

  if (card.kind === 'casino-duel' && card.code) {
    const wrap = document.createElement('div');
    wrap.className = 'mt-1.5 w-[min(256px,100%)] max-w-full rounded-[12px] overflow-hidden border border-solid border-amber-400/45 bg-[#10111a] shadow-[0_10px_28px_rgba(0,0,0,0.45)]';
    const top = document.createElement('div');
    top.className = 'px-3 py-1.5 flex items-center justify-between gap-2 bg-[linear-gradient(90deg,rgba(245,200,76,0.22),rgba(139,92,246,0.14))] border-0 border-b border-solid border-amber-400/25';
    const tag = document.createElement('span');
    tag.className = 'text-[10px] font-bold uppercase tracking-[0.12em] text-amber-300';
    tag.textContent = '1v1 WebRTC Duel';
    const codeBadge = document.createElement('span');
    codeBadge.className = 'text-[10.5px] font-mono font-bold tracking-wider text-white/90';
    codeBadge.textContent = String(card.code).toUpperCase();
    top.append(tag, codeBadge);

    const body = document.createElement('div');
    body.className = 'p-2.5 flex items-center justify-between gap-2';
    const meta = document.createElement('div');
    meta.className = 'min-w-0';
    const title = document.createElement('div');
    title.className = 'text-[12.5px] font-bold text-white truncate';
    title.textContent = card.game || '1v1 Duel';
    const wager = Number(card.wager) || 0;
    const sub = document.createElement('div');
    sub.className = 'text-[11px] font-mono tabular-nums text-amber-300/90 mt-0.5';
    sub.textContent = `Stake: ${wager.toLocaleString()} VC`;
    meta.append(title, sub);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'appearance-none shrink-0 min-h-[32px] px-3 py-1 rounded-lg text-[11.5px] font-bold bg-[linear-gradient(135deg,#f5c84c,#b48216)] hover:brightness-110 text-[#0b0c12] border-0 cursor-pointer';
    btn.textContent = 'Accept';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      try { soundEngine.playClick(); } catch {}
      const detail = { view: 'duel', duelCode: String(card.code).toUpperCase() };
      AppRegistry.launch('obsidian-casino', detail);
      window.dispatchEvent(new CustomEvent('vault:casino-navigate', { detail }));
    });

    body.append(meta, btn);
    wrap.append(top, body);
    return wrap;
  }

  return null;
}
