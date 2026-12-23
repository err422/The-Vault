/**
 * @fileoverview Vault Versus — 1v1 Multiplayer Arena App (WebRTC P2P Room Codes + Local Pass-and-Play).
 * Features 6 complete games: Chess, Connect 4, Battleship, Ultimate Tic-Tac-Toe, Live Typing Race, and Reaction Duel.
 * @module os/apps/vault-versus/index
 */

import { getAppIconSvg } from '../../ui/IconRegistry.js';
import versusPeerService from '../../services/VersusPeerService.js';
import soundEngine from '../../core/SoundEngine.js';
import {
  mountChessGame,
  mountConnect4Game,
  mountBattleshipGame,
  mountUltimateTttGame,
} from './boardGames.js';
import {
  mountTypingRaceGame,
  mountReactionDuelGame,
} from './speedGames.js';

const mountedCleanup = new WeakMap();

export const VERSUS_GAMES = [
  {
    id: 'chess',
    name: 'Chess',
    tag: 'Strategy',
    desc: 'Full legal moves, castling, en passant, checkmate detection & live move log.',
    accent: '#a78bfa',
    mount: mountChessGame,
  },
  {
    id: 'connect4',
    name: 'Connect 4',
    tag: 'Classic',
    desc: '7×6 vertical gravity grid — line up four discs horizontally, vertically, or diagonally.',
    accent: '#fbbf24',
    mount: mountConnect4Game,
  },
  {
    id: 'battleship',
    name: 'Battleship',
    tag: 'Tactical',
    desc: '10×10 naval radar warfare with pass-and-play privacy curtain & hit/sunk callouts.',
    accent: '#38bdf8',
    mount: mountBattleshipGame,
  },
  {
    id: 'uttt',
    name: 'Ultimate Tic-Tac-Toe',
    tag: 'Mind Game',
    desc: '9 nested micro-boards — every move dictates which board your rival must play next.',
    accent: '#34d399',
    mount: mountUltimateTttGame,
  },
  {
    id: 'typing',
    name: 'Live Typing Race',
    tag: 'Speed',
    desc: 'Head-to-head WPM sprint with live dual progress bars and accuracy tracking.',
    accent: '#f472b6',
    mount: mountTypingRaceGame,
  },
  {
    id: 'reaction',
    name: 'Reaction Duel',
    tag: 'Reflex',
    desc: 'Best-of-5 millisecond reflex flash — split-key [A] vs [L] locally or synced online.',
    accent: '#fb7185',
    mount: mountReactionDuelGame,
  },
];

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const AppManifest = {
  id: 'vault-versus',
  name: 'Vault Versus',
  icon: 'vault-versus',
  category: 'Web Apps',
  version: '4.7.0',
  singleton: true,
  defaultSize: { width: 980, height: 680 },
  minSize: { width: 640, height: 480 },

  mount(containerEl, context = {}) {
    mountedCleanup.get(containerEl)?.();

    let disposed = false;
    let mode = 'local'; // 'local' | 'online'
    let selectedGameId = context?.gameId || 'chess';
    let inMatch = false;
    let activeGameController = null;
    let peerState = versusPeerService.getSnapshot();
    let sessionScore = { 1: 0, 2: 0 };
    let joinInputVal = '';
    let copyNotice = '';

    const getGameDef = (id) => VERSUS_GAMES.find((g) => g.id === id) || VERSUS_GAMES[0];

    function destroyActiveGame() {
      try { activeGameController?.destroy?.(); } catch {}
      activeGameController = null;
    }

    function playTick() {
      try { soundEngine.playClick(); } catch {}
    }

    function playWin() {
      try { soundEngine.playCasinoWin('small'); } catch {}
    }

    function recordWin(slot) {
      if (slot === 1 || slot === 2) {
        sessionScore[slot] = (sessionScore[slot] || 0) + 1;
        updateScoreHud();
      }
    }

    function updateScoreHud() {
      const s1 = containerEl.querySelector('#vv-score-1');
      const s2 = containerEl.querySelector('#vv-score-2');
      if (s1) s1.textContent = String(sessionScore[1]);
      if (s2) s2.textContent = String(sessionScore[2]);
    }

    function getPlayerNames() {
      if (mode === 'online' && peerState.status === 'connected') {
        const hostName = peerState.role === 'host' ? peerState.myName : (peerState.peerName || 'Host');
        const guestName = peerState.role === 'guest' ? peerState.myName : (peerState.peerName || 'Guest');
        return { p1Name: hostName, p2Name: guestName };
      }
      return { p1Name: 'Player 1', p2Name: 'Player 2' };
    }

    function launchGameInStage() {
      destroyActiveGame();
      const stageEl = containerEl.querySelector('#vv-game-stage');
      if (!stageEl) return;
      const def = getGameDef(selectedGameId);
      const { p1Name, p2Name } = getPlayerNames();
      activeGameController = def.mount(stageEl, {
        mode,
        role: peerState.role,
        p1Name,
        p2Name,
        send: (payload) => versusPeerService.send(payload),
        recordWin,
        playTick,
        playWin,
      });
    }

    function render() {
      if (disposed) return;
      destroyActiveGame();
      const def = getGameDef(selectedGameId);
      const { p1Name, p2Name } = getPlayerNames();
      const isOnlineConnected = mode === 'online' && peerState.status === 'connected';

      containerEl.innerHTML = `
        <div class="flex flex-col h-full bg-[var(--vault-window-content-bg,#0a0b11)] text-[#f4f4f7] font-[var(--vault-font-sans,'DM_Sans',sans-serif)] overflow-hidden">
          <header class="flex items-center justify-between gap-[12px] py-[11px] px-[16px] bg-[rgba(14,15,23,0.96)] border-b border-solid border-white/[0.085] shrink-0 flex-wrap">
            <div class="flex items-center gap-[10px]">
              ${getAppIconSvg('vault-versus', { size: 28, variant: 'tile' })}
              <div>
                <div class="font-[var(--vault-font-display,'Plus_Jakarta_Sans',sans-serif)] text-[15px] font-bold tracking-[-0.015em] text-[#f4f4f7]">Vault Versus</div>
                <div class="text-[11.5px] text-[#9698ae]">1v1 WebRTC P2P &amp; Local Pass-and-Play Arena</div>
              </div>
            </div>

            <div class="flex items-center gap-[8px] flex-wrap">
              <div class="inline-flex items-center gap-[2px] p-[3px] rounded-[8px] bg-[rgba(8,9,15,0.82)] border border-solid border-white/[0.09]">
                <button type="button" data-vv-mode="local" class="appearance-none border-0 h-[28px] px-[10px] rounded-[6px] text-[12px] font-semibold cursor-pointer ${mode === 'local' ? 'bg-[rgba(139,92,246,0.24)] text-[#ddd6fe]' : 'bg-transparent text-[#9b9cb2] hover:text-white'}">Pass &amp; Play</button>
                <button type="button" data-vv-mode="online" class="appearance-none border-0 h-[28px] px-[10px] rounded-[6px] text-[12px] font-semibold cursor-pointer ${mode === 'online' ? 'bg-[rgba(16,185,129,0.22)] text-[#6ee7b7]' : 'bg-transparent text-[#9b9cb2] hover:text-white'}">Online P2P</button>
              </div>
              ${
                inMatch
                  ? `<button type="button" id="vv-back-lobby" class="appearance-none border border-solid border-white/[0.12] bg-white/[0.05] text-[#e4e4ee] text-[12px] font-semibold h-[32px] px-[12px] rounded-[8px] cursor-pointer hover:bg-white/[0.1]">← Game Lobby</button>`
                  : ''
              }
            </div>
          </header>

          <div class="flex-1 overflow-y-auto p-[16px] flex flex-col gap-[14px]">
            ${
              mode === 'online'
                ? renderOnlineBar()
                : ''
            }

            ${
              inMatch
                ? `
                  <div class="flex items-center justify-between gap-[10px] flex-wrap py-[8px] px-[12px] rounded-[10px] bg-[rgba(16,17,28,0.9)] border border-solid border-white/[0.09]">
                    <div class="flex items-center gap-[8px]">
                      <span class="text-[14px] font-bold text-white">${esc(def.name)}</span>
                      <span class="text-[11px] font-semibold font-[var(--vault-font-mono,monospace)] px-[6px] py-[2px] rounded-[4px] bg-white/[0.06] text-[#a5a7be]">${isOnlineConnected ? `Room ${esc(peerState.code)}` : 'Local 1v1'}</span>
                    </div>
                    <div class="flex items-center gap-[12px] text-[12px] font-[var(--vault-font-mono,monospace)]">
                      <span class="text-[#c4b5fd]">${esc(p1Name)}: <strong id="vv-score-1" class="text-white">${sessionScore[1]}</strong></span>
                      <span class="text-[#5e6076]">vs</span>
                      <span class="text-[#fbbf24]">${esc(p2Name)}: <strong id="vv-score-2" class="text-white">${sessionScore[2]}</strong></span>
                    </div>
                  </div>
                  <div id="vv-game-stage" class="flex-1 flex flex-col justify-center py-[6px]"></div>
                `
                : `
                  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[10px]">
                    ${VERSUS_GAMES.map((g) => {
                      const active = g.id === selectedGameId;
                      return `
                        <button type="button" data-vv-pick="${g.id}" class="text-left p-[14px] rounded-[11px] bg-[rgba(17,18,28,0.86)] border border-solid ${active ? 'border-[#8b5cf6] shadow-[0_0_0_1px_rgba(139,92,246,0.4)]' : 'border-white/[0.08] hover:border-white/[0.18]'} cursor-pointer flex flex-col gap-[8px] transition-all duration-140">
                          <div class="flex items-center justify-between gap-[8px]">
                            <span class="text-[14.5px] font-bold text-[#f4f4f7]">${esc(g.name)}</span>
                            <span class="text-[10.5px] font-semibold font-[var(--vault-font-mono,monospace)] px-[6px] py-[2px] rounded-[4px] bg-white/[0.06]" style="color:${g.accent}">${esc(g.tag)}</span>
                          </div>
                          <p class="m-0 text-[12px] leading-[1.5] text-[#9b9cb2]">${esc(g.desc)}</p>
                          <div class="mt-auto pt-[4px] flex items-center justify-between text-[11.5px] font-semibold" style="color:${g.accent}">
                            <span>${mode === 'local' ? 'Play Pass & Play →' : isOnlineConnected ? 'Launch with Peer →' : 'Select for Room'}</span>
                          </div>
                        </button>
                      `;
                    }).join('')}
                  </div>
                `
            }
          </div>
        </div>
      `;

      wireHandlers();
      if (inMatch) launchGameInStage();
    }

    function renderOnlineBar() {
      const st = peerState;
      if (st.status === 'connected') {
        return `
          <div class="flex items-center justify-between gap-[10px] flex-wrap py-[9px] px-[12px] rounded-[10px] bg-[rgba(16,185,129,0.12)] border border-solid border-[rgba(16,185,129,0.34)]">
            <div class="flex items-center gap-[8px] text-[12.5px]">
              <span class="w-[8px] h-[8px] rounded-full bg-[#34d399]"></span>
              <span class="font-semibold text-[#d1fae5]">Connected P2P to ${esc(st.peerName || 'Opponent')} · Room <strong class="font-[var(--vault-font-mono,monospace)]">${esc(st.code)}</strong> (${st.role === 'host' ? 'Host / P1' : 'Guest / P2'})</span>
            </div>
            <button type="button" id="vv-leave-room" class="appearance-none border border-solid border-white/[0.16] bg-white/[0.06] text-white text-[11.5px] font-semibold px-[10px] py-[5px] rounded-[6px] cursor-pointer hover:bg-white/[0.14]">Disconnect</button>
          </div>
        `;
      }

      if (st.status === 'hosting') {
        return `
          <div class="flex items-center justify-between gap-[10px] flex-wrap py-[10px] px-[14px] rounded-[10px] bg-[rgba(139,92,246,0.12)] border border-solid border-[rgba(139,92,246,0.36)]">
            <div class="flex items-center gap-[10px] flex-wrap">
              <span class="text-[12.5px] text-[#ddd6fe]">Share Room Code:</span>
              <span class="font-[var(--vault-font-mono,monospace)] text-[18px] font-black tracking-[0.14em] text-white px-[10px] py-[2px] rounded-[6px] bg-black/40 border border-solid border-white/[0.14]">${esc(st.code)}</span>
              <button type="button" id="vv-copy-code" class="appearance-none border border-solid border-white/[0.14] bg-white/[0.08] text-white text-[11.5px] font-semibold px-[10px] py-[5px] rounded-[6px] cursor-pointer hover:bg-white/[0.15]">${copyNotice || 'Copy Code'}</button>
              <span class="text-[11.5px] text-[#a5a7be]">Waiting for friend to join...</span>
            </div>
            <button type="button" id="vv-leave-room" class="appearance-none border border-solid border-white/[0.14] bg-white/[0.06] text-[#e4e4ee] text-[11.5px] font-semibold px-[10px] py-[5px] rounded-[6px] cursor-pointer hover:bg-white/[0.12]">Cancel</button>
          </div>
        `;
      }

      return `
        <div class="flex flex-col gap-[8px] py-[10px] px-[14px] rounded-[10px] bg-[rgba(16,17,28,0.9)] border border-solid border-white/[0.1]">
          <div class="flex items-center justify-between gap-[10px] flex-wrap">
            <div class="flex items-center gap-[8px] flex-wrap">
              <button type="button" id="vv-host-btn" class="appearance-none border border-solid border-[rgba(196,181,253,0.4)] bg-[#8b5cf6] text-white text-[12px] font-semibold h-[34px] px-[14px] rounded-[8px] cursor-pointer hover:bg-[#7c3aed]">Host Room (${esc(getGameDef(selectedGameId).name)})</button>
              <span class="text-[12px] text-[#7e8098]">or</span>
              <input type="text" id="vv-join-input" value="${esc(joinInputVal)}" maxlength="6" placeholder="6-char code" autocomplete="off"
                class="w-[126px] h-[34px] px-[10px] rounded-[8px] bg-[#080910] border border-solid border-white/[0.14] font-[var(--vault-font-mono,monospace)] text-[13px] uppercase tracking-[0.12em] text-white focus:outline-none focus:border-[#8b5cf6]" />
              <button type="button" id="vv-join-btn" class="appearance-none border border-solid border-white/[0.14] bg-white/[0.07] text-white text-[12px] font-semibold h-[34px] px-[14px] rounded-[8px] cursor-pointer hover:bg-white/[0.14]">Join Room</button>
            </div>
            <span class="text-[11.5px] text-[#8d8fa6]">Direct browser-to-browser WebRTC P2P</span>
          </div>
          ${st.error ? `<div class="text-[12px] text-[#fca5a5]">${esc(st.error)}</div>` : ''}
        </div>
      `;
    }

    function wireHandlers() {
      containerEl.querySelectorAll('[data-vv-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = btn.dataset.vvMode;
          if (next === mode) return;
          if (next === 'local') {
            versusPeerService.leaveRoom();
          }
          mode = next;
          inMatch = false;
          sessionScore = { 1: 0, 2: 0 };
          render();
        });
      });

      containerEl.querySelector('#vv-back-lobby')?.addEventListener('click', () => {
        inMatch = false;
        render();
      });

      containerEl.querySelectorAll('[data-vv-pick]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedGameId = btn.dataset.vvPick;
          if (mode === 'local') {
            inMatch = true;
            render();
          } else if (peerState.status === 'connected') {
            versusPeerService.send({ t: 'switch-game', gameId: selectedGameId });
            inMatch = true;
            render();
          } else {
            render();
          }
        });
      });

      containerEl.querySelector('#vv-host-btn')?.addEventListener('click', () => {
        versusPeerService.hostRoom(selectedGameId);
      });

      const joinInput = containerEl.querySelector('#vv-join-input');
      joinInput?.addEventListener('input', () => {
        joinInputVal = joinInput.value.toUpperCase();
      });
      containerEl.querySelector('#vv-join-btn')?.addEventListener('click', () => {
        versusPeerService.joinRoom(joinInput?.value || joinInputVal);
      });

      containerEl.querySelector('#vv-copy-code')?.addEventListener('click', () => {
        navigator.clipboard?.writeText(peerState.code).catch(() => {});
        copyNotice = 'Copied!';
        render();
        window.setTimeout(() => {
          copyNotice = '';
          if (!disposed && peerState.status === 'hosting') render();
        }, 1800);
      });

      containerEl.querySelector('#vv-leave-room')?.addEventListener('click', () => {
        versusPeerService.leaveRoom();
        inMatch = false;
        render();
      });
    }

    const unsubPeer = versusPeerService.subscribe((snap) => {
      const prevStatus = peerState.status;
      peerState = snap;
      if (snap.status === 'connected' && prevStatus !== 'connected') {
        mode = 'online';
        selectedGameId = snap.gameId || selectedGameId;
        inMatch = true;
        sessionScore = { 1: 0, 2: 0 };
        render();
      } else if (snap.status !== prevStatus || snap.error) {
        if (snap.status === 'error') inMatch = false;
        render();
      }
    });

    const unsubMsg = versusPeerService.onMessage((msg) => {
      if (disposed) return;
      if (msg.t === 'switch-game' && msg.gameId) {
        selectedGameId = msg.gameId;
        inMatch = true;
        render();
        return;
      }
      activeGameController?.onPeerMessage?.(msg);
    });

    render();

    mountedCleanup.set(containerEl, () => {
      disposed = true;
      destroyActiveGame();
      unsubPeer?.();
      unsubMsg?.();
      versusPeerService.leaveRoom();
      containerEl.replaceChildren();
    });
  },

  unmount(containerEl) {
    mountedCleanup.get(containerEl)?.();
    mountedCleanup.delete(containerEl);
  },
};

export default AppManifest;
