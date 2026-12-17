/**
 * @fileoverview WebRTC 1v1 Friend Duel Arena UI — Host or join P2P friend matches
 * with 6-character codes, Vault Chat challenge cards, live commit-reveal fairness,
 * and instant rematches.
 * @module os/apps/casino/games/duelArena
 */

import casinoService, { formatChips } from '../../../services/CasinoService.js';
import casinoDuelService, { DUEL_GAMES } from '../../../services/CasinoDuelService.js';
import soundEngine from '../../../core/SoundEngine.js';

export function mountDuelArena(container, { initialCode = '', onShareWin, onShareDuel }) {
  let selectedGame = 'dice';
  let stake = 100;
  let joinCode = initialCode || '';

  container.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'oc-duel-root';
  container.appendChild(root);

  function render() {
    const d = casinoDuelService.getSnapshot();
    const cas = casinoService.getSnapshot();
    root.replaceChildren();

    if (d.status === 'idle' || d.status === 'error') {
      const grid = document.createElement('div');
      grid.className = 'oc-duel-lobby-grid';

      // Host Panel
      const hostCard = document.createElement('div');
      hostCard.className = 'oc-panel-card';
      hostCard.innerHTML = `
        <div class="oc-section-heading">Host a 1v1 WebRTC Duel</div>
        <p class="oc-muted-label">Direct peer-to-peer match with SHA-256 commit-reveal fairness. Both players escrow the same stake; winner takes 2×.</p>
      `;

      const gameList = document.createElement('div');
      gameList.className = 'oc-duel-game-grid';
      for (const g of DUEL_GAMES) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `oc-duel-game-opt${selectedGame === g.id ? ' is-active' : ''}`;
        b.innerHTML = `<strong>${g.name}</strong><span>${g.desc}</span>`;
        b.addEventListener('click', () => {
          selectedGame = g.id;
          try { soundEngine.playClick(); } catch {}
          render();
        });
        gameList.appendChild(b);
      }

      const stakeRow = document.createElement('div');
      stakeRow.className = 'oc-duel-stake-row';
      const stakeInput = document.createElement('input');
      stakeInput.type = 'number';
      stakeInput.min = '10';
      stakeInput.max = String(cas.maxBet);
      stakeInput.step = '50';
      stakeInput.className = 'oc-bet-input tabular-nums';
      stakeInput.value = String(stake);
      stakeInput.addEventListener('input', () => {
        stake = Math.max(10, Math.floor(Number(stakeInput.value) || 100));
      });

      const hostBtn = document.createElement('button');
      hostBtn.type = 'button';
      hostBtn.className = 'oc-btn-gold';
      hostBtn.textContent = 'Create Duel Room';
      hostBtn.addEventListener('click', () => {
        try { soundEngine.playCasinoChip(3); } catch {}
        casinoDuelService.createRoom({ gameId: selectedGame, wager: stake });
      });
      stakeRow.append(stakeInput, hostBtn);
      hostCard.append(gameList, stakeRow);

      // Join Panel
      const joinCard = document.createElement('div');
      joinCard.className = 'oc-panel-card';
      joinCard.innerHTML = `
        <div class="oc-section-heading">Join a Friend’s Duel</div>
        <p class="oc-muted-label">Enter their 6-character room code or click Accept Duel on a challenge card in Vault Chat.</p>
      `;
      const joinRow = document.createElement('div');
      joinRow.className = 'oc-duel-stake-row';
      const codeInput = document.createElement('input');
      codeInput.type = 'text';
      codeInput.maxLength = 8;
      codeInput.placeholder = 'e.g. K7M4QX';
      codeInput.className = 'oc-bet-input oc-code-input';
      codeInput.value = joinCode;
      codeInput.addEventListener('input', () => {
        joinCode = codeInput.value.toUpperCase();
      });

      const joinBtn = document.createElement('button');
      joinBtn.type = 'button';
      joinBtn.className = 'oc-btn-outline';
      joinBtn.textContent = 'Connect P2P';
      joinBtn.addEventListener('click', () => {
        casinoDuelService.joinRoom(joinCode);
      });
      joinRow.append(codeInput, joinBtn);
      joinCard.appendChild(joinRow);

      if (d.error) {
        const err = document.createElement('div');
        err.className = 'oc-result-banner is-lose';
        err.textContent = d.error;
        joinCard.appendChild(err);
      }

      grid.append(hostCard, joinCard);
      root.appendChild(grid);
      return;
    }

    // Active / Hosting / Connected / Resolved Room view
    const gameMeta = DUEL_GAMES.find((g) => g.id === d.gameId) || DUEL_GAMES[0];
    const roomCard = document.createElement('div');
    roomCard.className = 'oc-panel-card oc-duel-room';

    const topBar = document.createElement('div');
    topBar.className = 'oc-duel-room-head';
    topBar.innerHTML = `
      <div>
        <div class="oc-section-heading">${gameMeta.name} · ${formatChips(d.wager)} Stake</div>
        <div class="oc-muted-label tabular-nums">Room Code: <strong class="oc-gold-text">${d.code}</strong> · Role: ${d.role === 'host' ? 'Host' : 'Challenger'}</div>
      </div>
    `;
    const headBtns = document.createElement('div');
    headBtns.className = 'oc-duel-head-btns';

    if (d.status === 'hosting' && onShareDuel) {
      const chatBtn = document.createElement('button');
      chatBtn.type = 'button';
      chatBtn.className = 'oc-btn-gold';
      chatBtn.textContent = 'Challenge in Vault Chat';
      chatBtn.addEventListener('click', () => {
        onShareDuel({ code: d.code, gameLabel: gameMeta.name, wager: d.wager });
      });
      headBtns.appendChild(chatBtn);
    }

    const leaveBtn = document.createElement('button');
    leaveBtn.type = 'button';
    leaveBtn.className = 'oc-btn-subtle';
    leaveBtn.textContent = 'Leave Room';
    leaveBtn.addEventListener('click', () => casinoDuelService.leaveRoom());
    headBtns.appendChild(leaveBtn);
    topBar.appendChild(headBtns);
    roomCard.appendChild(topBar);

    if (d.status === 'hosting') {
      const waitBox = document.createElement('div');
      waitBox.className = 'oc-duel-wait';
      waitBox.innerHTML = `
        <div class="oc-duel-big-code tabular-nums">${d.code}</div>
        <p class="oc-muted-label">Waiting for your opponent to connect over WebRTC... Share this code or click Challenge in Vault Chat.</p>
      `;
      roomCard.appendChild(waitBox);
    } else if (d.status === 'joining') {
      const waitBox = document.createElement('div');
      waitBox.className = 'oc-duel-wait';
      waitBox.innerHTML = `<p class="oc-muted-label">Negotiating direct WebRTC peer connection to room ${d.code}...</p>`;
      roomCard.appendChild(waitBox);
    } else {
      // Connected / Playing / Resolved
      const versus = document.createElement('div');
      versus.className = 'oc-duel-vs';
      versus.innerHTML = `
        <div class="oc-duel-player">
          <div class="oc-muted-label">You (${d.role === 'host' ? 'Host' : 'Guest'})</div>
          <strong>${d.myReady ? 'Wager Locked ✓' : d.result ? (d.role === 'host' ? d.result.hostDetail : d.result.guestDetail) : 'Ready to Lock'}</strong>
        </div>
        <div class="oc-duel-vs-badge">VS</div>
        <div class="oc-duel-player">
          <div class="oc-muted-label">${d.peerName || 'Opponent'}</div>
          <strong>${d.peerReady ? 'Wager Locked ✓' : d.result ? (d.role === 'host' ? d.result.guestDetail : d.result.hostDetail) : 'Connected'}</strong>
        </div>
      `;
      roomCard.appendChild(versus);

      if (d.result) {
        const resBanner = document.createElement('div');
        resBanner.className = `oc-result-banner is-${d.result.isPush ? 'neutral' : d.result.iWon ? 'win' : 'lose'}`;
        const txt = document.createElement('div');
        txt.className = 'oc-result-text';
        txt.textContent = `${d.result.summary} · Fair Proof: ${d.fairProof}`;
        resBanner.appendChild(txt);

        if (d.result.iWon && onShareWin && d.result.record) {
          const sb = document.createElement('button');
          sb.type = 'button';
          sb.className = 'oc-btn-subtle';
          sb.textContent = 'Share to Chat';
          sb.addEventListener('click', () => onShareWin(d.result.record));
          resBanner.appendChild(sb);
        }
        roomCard.appendChild(resBanner);

        const rematchBtn = document.createElement('button');
        rematchBtn.type = 'button';
        rematchBtn.className = 'oc-btn-gold';
        rematchBtn.textContent = `Rematch (${formatChips(d.wager)})`;
        rematchBtn.addEventListener('click', () => casinoDuelService.lockWagerAndReady());
        roomCard.appendChild(rematchBtn);
      } else {
        const lockBtn = document.createElement('button');
        lockBtn.type = 'button';
        lockBtn.className = 'oc-btn-gold';
        lockBtn.disabled = d.myReady;
        lockBtn.textContent = d.myReady
          ? 'Waiting for opponent to lock wager...'
          : `Lock ${formatChips(d.wager)} & Play Round`;
        lockBtn.addEventListener('click', () => casinoDuelService.lockWagerAndReady());
        roomCard.appendChild(lockBtn);
      }
    }

    root.appendChild(roomCard);
  }

  const unsub = casinoDuelService.subscribe(render);

  // If opened directly from a Vault Chat "Accept Duel" invite card, auto-join!
  if (initialCode) {
    casinoDuelService.joinRoom(initialCode);
  }

  return () => {
    unsub?.();
  };
}
