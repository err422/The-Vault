/**
 * @fileoverview Vault Chat Share Modal for Obsidian Casino — Lets players send
 * gold-foil Big Win flex cards or playable 1v1 WebRTC Duel Challenge cards into
 * Public Lounge or any Private Vault Chat room/DM.
 * @module os/apps/casino/views/shareModal
 */

import casinoService, { formatChips, GAME_LABELS } from '../../../services/CasinoService.js';
import chatService, { PUBLIC_ROOM_ID } from '../../../services/ChatService.js';
import notificationManager from '../../../core/NotificationManager.js';
import soundEngine from '../../../core/SoundEngine.js';

export function openCasinoShareModal(hostEl, { mode = 'win', record = null, duel = null }) {
  const existing = hostEl.querySelector('.oc-modal-backdrop');
  if (existing) existing.remove();

  const chatSnap = chatService.getSnapshot();
  const rooms = [
    { id: PUBLIC_ROOM_ID, name: 'Public Lounge' },
    ...(chatSnap.privateRooms || []).map((r) => ({ id: r.id, name: r.name || 'Private Chat' })),
  ];

  const backdrop = document.createElement('div');
  backdrop.className = 'oc-modal-backdrop';

  const modal = document.createElement('div');
  modal.className = 'oc-modal';

  const title = mode === 'duel' ? 'Challenge in Vault Chat' : 'Share Big Win to Vault Chat';
  const previewText = mode === 'duel'
    ? `${duel.gameLabel} · ${formatChips(duel.wager)} Stake · Room ${duel.code}`
    : `${GAME_LABELS[record.game] || record.game} · Paid ${formatChips(record.payout ?? (record.wager + record.net))} (${record.mult}×)`;

  modal.innerHTML = `
    <div class="oc-modal-head">
      <strong>${title}</strong>
      <button type="button" class="oc-btn-subtle" data-close>✕</button>
    </div>
    <div class="oc-modal-preview">${previewText}</div>
    ${!chatSnap.isLoggedIn ? '<div class="oc-result-banner is-lose">Sign in to your VaultOS account to post cards in Vault Chat.</div>' : ''}
    <label class="oc-modal-field">
      <span>Destination Room</span>
      <select class="oc-select" data-room></select>
    </label>
    ${mode === 'win' ? `
      <label class="oc-modal-field">
        <span>Optional Caption</span>
        <input type="text" class="oc-bet-input" maxlength="160" placeholder="Look at this hit..." data-note />
      </label>
    ` : ''}
    <div class="oc-modal-actions">
      <button type="button" class="oc-btn-subtle" data-close>Cancel</button>
      <button type="button" class="oc-btn-gold" data-send ${!chatSnap.isLoggedIn ? 'disabled' : ''}>Send Card</button>
    </div>
  `;

  const sel = modal.querySelector('[data-room]');
  for (const r of rooms) {
    const opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = r.name;
    sel.appendChild(opt);
  }

  const close = () => backdrop.remove();
  modal.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });

  const sendBtn = modal.querySelector('[data-send]');
  sendBtn.addEventListener('click', async () => {
    if (!chatSnap.isLoggedIn) return;
    sendBtn.disabled = true;
    sendBtn.textContent = 'Sending...';
    try {
      const roomId = sel.value || PUBLIC_ROOM_ID;
      if (mode === 'duel') {
        await casinoService.shareDuelInviteToChat(roomId, duel);
      } else {
        const note = modal.querySelector('[data-note]')?.value || '';
        await casinoService.shareWinToChat(roomId, record, note);
      }
      try { soundEngine.playNotify('success'); } catch {}
      notificationManager.notify({
        title: 'Posted to Vault Chat',
        message: mode === 'duel' ? `Duel invite (${duel.code}) sent!` : 'Your Obsidian Casino win card is live in chat!',
        type: 'success',
      });
      close();
    } catch (err) {
      sendBtn.disabled = false;
      sendBtn.textContent = 'Send Card';
      notificationManager.notify({
        title: 'Could Not Share',
        message: err?.message || 'Rate limited or offline.',
        type: 'warning',
      });
    }
  });

  backdrop.appendChild(modal);
  hostEl.appendChild(backdrop);
}
