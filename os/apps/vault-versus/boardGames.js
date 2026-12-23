/**
 * @fileoverview Turn-based board games for Vault Versus:
 * Chess, Connect 4, Battleship, and Ultimate Tic-Tac-Toe.
 * Each game supports both Online WebRTC P2P (`mode === 'online'`) and Local Pass-and-Play (`mode === 'local'`).
 * @module os/apps/vault-versus/boardGames
 */

import {
  PIECE_GLYPHS,
  createInitialChessState,
  getLegalMovesForSquare,
  applyChessMove,
} from './chessEngine.js';

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ============================================================================
// 1. CHESS
// ============================================================================
export function mountChessGame(stageEl, ctx) {
  let state = createInitialChessState();
  let selected = null;
  let legalTargets = [];

  const myColor = ctx.mode === 'online' ? (ctx.role === 'host' ? 'w' : 'b') : null;
  const flipBoard = ctx.mode === 'online' && ctx.role === 'guest';

  function canInteract() {
    if (state.winner) return false;
    if (ctx.mode === 'online') return state.turn === myColor;
    return true;
  }

  function applyMoveAndSync(fr, fc, tr, tc, fromPeer = false) {
    const next = applyChessMove(state, fr, fc, tr, tc, 'Q');
    if (!next) return;
    state = next;
    selected = null;
    legalTargets = [];
    if (!fromPeer && ctx.mode === 'online') {
      ctx.send({ t: 'move', g: 'chess', fr, fc, tr, tc });
    }
    if (state.winner) {
      if (state.winner === 'w') ctx.recordWin(1);
      else if (state.winner === 'b') ctx.recordWin(2);
      ctx.playWin();
    } else {
      ctx.playTick();
    }
    render();
  }

  function render() {
    const p1 = ctx.p1Name;
    const p2 = ctx.p2Name;
    const turnOwner = state.turn === 'w' ? `${p1} (White)` : `${p2} (Black)`;

    let banner = `${turnOwner}'s Turn`;
    let bannerCls = 'text-[#d4d5e4] bg-white/[0.04] border-white/[0.1]';
    if (state.status === 'check') {
      banner = `Check! ${turnOwner} to move`;
      bannerCls = 'text-[#fbbf24] bg-[rgba(245,158,11,0.14)] border-[rgba(245,158,11,0.35)]';
    } else if (state.status === 'checkmate') {
      const champ = state.winner === 'w' ? p1 : p2;
      banner = `Checkmate — ${champ} Wins!`;
      bannerCls = 'text-[#34d399] bg-[rgba(16,185,129,0.16)] border-[rgba(16,185,129,0.4)]';
    } else if (state.status === 'stalemate') {
      banner = 'Stalemate — Draw!';
      bannerCls = 'text-[#c4b5fd] bg-[rgba(139,92,246,0.16)] border-[rgba(139,92,246,0.38)]';
    }

    const rows = flipBoard ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
    const cols = flipBoard ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

    const squaresHtml = rows
      .map((r) =>
        cols
          .map((c) => {
            const dark = (r + c) % 2 === 1;
            const piece = state.board[r][c];
            const isSel = selected && selected.r === r && selected.c === c;
            const isTarget = legalTargets.some((m) => m.tr === r && m.tc === c);
            const isLast =
              state.lastMove &&
              ((state.lastMove.fr === r && state.lastMove.fc === c) ||
                (state.lastMove.tr === r && state.lastMove.tc === c));

            let bg = dark ? 'bg-[#2a2740]' : 'bg-[#464264]';
            if (isLast) bg = dark ? 'bg-[#4b3f72]' : 'bg-[#5f508d]';
            if (isSel) bg = 'bg-[#7c3aed]';

            const pieceHtml = piece
              ? `<span class="select-none text-[26px] sm:text-[30px] leading-none ${
                  piece[0] === 'w'
                    ? 'text-[#f8fafc] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
                    : 'text-[#0e0f17] drop-shadow-[0_1px_1px_rgba(255,255,255,0.45)]'
                }">${PIECE_GLYPHS[piece]}</span>`
              : '';

            const dotHtml = isTarget
              ? piece
                ? `<span class="absolute inset-[3px] rounded-full border-[3px] border-solid border-[#34d399]/80 pointer-events-none"></span>`
                : `<span class="w-[11px] h-[11px] rounded-full bg-[#34d399]/75 pointer-events-none"></span>`
              : '';

            return `<button type="button" data-sq="${r},${c}" class="relative aspect-square flex items-center justify-center border-0 p-0 cursor-pointer ${bg} transition-colors duration-100 hover:brightness-110">${pieceHtml}${dotHtml}</button>`;
          })
          .join('')
      )
      .join('');

    const capW = state.captured.w.map((p) => PIECE_GLYPHS[p]).join(' ');
    const capB = state.captured.b.map((p) => PIECE_GLYPHS[p]).join(' ');
    const recentMoves = state.history.slice(-16);

    stageEl.innerHTML = `
      <div class="flex flex-col lg:flex-row items-center lg:items-start justify-center gap-[18px] w-full max-w-[820px] mx-auto">
        <div class="flex flex-col items-center gap-[10px] w-full max-w-[440px]">
          <div class="w-full py-[8px] px-[12px] rounded-[8px] border border-solid text-[12.5px] font-semibold text-center ${bannerCls}">${esc(banner)}</div>
          <div class="w-full grid grid-cols-8 rounded-[10px] overflow-hidden border-2 border-solid border-white/[0.14] shadow-[0_14px_34px_rgba(0,0,0,0.45)]">
            ${squaresHtml}
          </div>
          <div class="w-full flex items-center justify-between text-[12px] text-[#9b9cb2] px-[2px]">
            <span>White captures: <span class="text-[#e4e4ee] text-[14px]">${capW || '—'}</span></span>
            <span>Black captures: <span class="text-[#e4e4ee] text-[14px]">${capB || '—'}</span></span>
          </div>
        </div>

        <div class="w-full lg:w-[230px] flex flex-col gap-[10px] p-[12px] rounded-[10px] bg-[rgba(14,15,24,0.85)] border border-solid border-white/[0.09]">
          <div class="flex items-center justify-between">
            <span class="text-[12px] font-bold uppercase tracking-[0.06em] text-[#a5a7be]">Move Log</span>
            <button type="button" id="vv-chess-reset" class="appearance-none border border-solid border-white/[0.12] bg-white/[0.05] text-[#e4e4ee] text-[11px] font-semibold px-[9px] py-[4px] rounded-[6px] cursor-pointer hover:bg-white/[0.11]">Rematch</button>
          </div>
          <div class="grid grid-cols-2 gap-x-[8px] gap-y-[3px] text-[11.5px] font-[var(--vault-font-mono,monospace)] text-[#cfd1e2] max-h-[260px] overflow-y-auto">
            ${
              recentMoves.length
                ? recentMoves
                    .map((m, idx) => {
                      const moveNum = state.history.length - recentMoves.length + idx;
                      const prefix = moveNum % 2 === 0 ? `${Math.floor(moveNum / 2) + 1}. ` : '';
                      return `<div class="py-[2px] px-[5px] rounded-[4px] bg-white/[0.03]">${prefix}${esc(m)}</div>`;
                    })
                    .join('')
                : '<div class="col-span-2 text-[#7d7f96] py-[6px]">Select a piece to begin.</div>'
            }
          </div>
        </div>
      </div>
    `;

    stageEl.querySelectorAll('[data-sq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!canInteract()) return;
        const [r, c] = btn.dataset.sq.split(',').map(Number);
        if (selected && legalTargets.some((m) => m.tr === r && m.tc === c)) {
          applyMoveAndSync(selected.r, selected.c, r, c, false);
          return;
        }
        const piece = state.board[r][c];
        if (piece && piece[0] === state.turn) {
          selected = { r, c };
          legalTargets = getLegalMovesForSquare(state, r, c);
        } else {
          selected = null;
          legalTargets = [];
        }
        render();
      });
    });

    stageEl.querySelector('#vv-chess-reset')?.addEventListener('click', () => {
      state = createInitialChessState();
      selected = null;
      legalTargets = [];
      if (ctx.mode === 'online') ctx.send({ t: 'reset', g: 'chess' });
      render();
    });
  }

  render();

  return {
    onPeerMessage(msg) {
      if (msg.g !== 'chess') return;
      if (msg.t === 'move') applyMoveAndSync(msg.fr, msg.fc, msg.tr, msg.tc, true);
      if (msg.t === 'reset') {
        state = createInitialChessState();
        selected = null;
        legalTargets = [];
        render();
      }
    },
    destroy() {},
  };
}

// ============================================================================
// 2. CONNECT 4
// ============================================================================
export function mountConnect4Game(stageEl, ctx) {
  const ROWS = 6;
  const COLS = 7;
  let grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  let turn = 1; // 1 = P1/Host (Violet), 2 = P2/Guest (Amber)
  let winner = 0; // 0 playing, 1, 2, 3 draw
  let winCells = [];
  let lastDrop = null;

  const myPlayer = ctx.mode === 'online' ? (ctx.role === 'host' ? 1 : 2) : null;

  function checkWinner(r, c, p) {
    const dirs = [[0,1],[1,0],[1,1],[1,-1]];
    for (const [dr, dc] of dirs) {
      const cells = [[r, c]];
      for (const s of [-1, 1]) {
        let nr = r + dr * s;
        let nc = c + dc * s;
        while (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && grid[nr][nc] === p) {
          cells.push([nr, nc]);
          nr += dr * s;
          nc += dc * s;
        }
      }
      if (cells.length >= 4) return cells;
    }
    return null;
  }

  function dropInCol(col, fromPeer = false) {
    if (winner) return;
    if (!fromPeer && ctx.mode === 'online' && turn !== myPlayer) return;
    let targetRow = -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (grid[r][col] === 0) {
        targetRow = r;
        break;
      }
    }
    if (targetRow === -1) return;

    grid[targetRow][col] = turn;
    lastDrop = `${targetRow},${col}`;
    const win = checkWinner(targetRow, col, turn);
    if (win) {
      winner = turn;
      winCells = win.map(([rr, cc]) => `${rr},${cc}`);
      ctx.recordWin(turn);
      ctx.playWin();
    } else if (grid[0].every((v) => v !== 0)) {
      winner = 3;
      ctx.playTick();
    } else {
      turn = turn === 1 ? 2 : 1;
      ctx.playTick();
    }
    if (!fromPeer && ctx.mode === 'online') {
      ctx.send({ t: 'move', g: 'connect4', col });
    }
    render();
  }

  function reset(fromPeer = false) {
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    turn = 1;
    winner = 0;
    winCells = [];
    lastDrop = null;
    if (!fromPeer && ctx.mode === 'online') ctx.send({ t: 'reset', g: 'connect4' });
    render();
  }

  function render() {
    let statusText = `${turn === 1 ? ctx.p1Name : ctx.p2Name}'s Turn`;
    if (winner === 1) statusText = `${ctx.p1Name} Connects Four!`;
    else if (winner === 2) statusText = `${ctx.p2Name} Connects Four!`;
    else if (winner === 3) statusText = 'Board Full — Draw!';

    const canClick = !winner && (ctx.mode === 'local' || turn === myPlayer);

    const colButtons = Array.from({ length: COLS }, (_, c) => {
      const full = grid[0][c] !== 0;
      return `<button type="button" data-c4-col="${c}" ${full || !canClick ? 'disabled' : ''} class="h-[28px] rounded-[6px] border border-solid border-white/[0.1] bg-white/[0.04] text-[11px] font-bold text-[#c4c6d8] cursor-pointer hover:bg-[rgba(139,92,246,0.22)] hover:text-white disabled:opacity-30 disabled:cursor-default">▼</button>`;
    }).join('');

    const cells = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const v = grid[r][c];
        const key = `${r},${c}`;
        const isWin = winCells.includes(key);
        const isLast = lastDrop === key;
        const discCls =
          v === 1
            ? 'bg-gradient-to-br from-[#a78bfa] to-[#6d28d9] shadow-[inset_0_2px_6px_rgba(255,255,255,0.3)]'
            : v === 2
              ? 'bg-gradient-to-br from-[#fbbf24] to-[#d97706] shadow-[inset_0_2px_6px_rgba(255,255,255,0.3)]'
              : 'bg-[#090a11] shadow-[inset_0_3px_8px_rgba(0,0,0,0.8)]';
        cells.push(`
          <button type="button" data-c4-col="${c}" class="aspect-square p-[5px] border-0 bg-transparent cursor-pointer flex items-center justify-center">
            <span class="w-full h-full rounded-full ${discCls} ${isWin ? 'ring-[3px] ring-[#34d399]' : isLast ? 'ring-2 ring-white/50' : ''} transition-transform duration-150"></span>
          </button>
        `);
      }
    }

    stageEl.innerHTML = `
      <div class="flex flex-col items-center gap-[12px] w-full max-w-[460px] mx-auto">
        <div class="w-full flex items-center justify-between gap-[10px] py-[8px] px-[12px] rounded-[9px] bg-white/[0.04] border border-solid border-white/[0.1]">
          <div class="flex items-center gap-[8px]">
            <span class="w-[12px] h-[12px] rounded-full ${turn === 1 ? 'bg-[#8b5cf6]' : 'bg-[#f59e0b]'}"></span>
            <span class="text-[13px] font-semibold text-[#f4f4f7]">${esc(statusText)}</span>
          </div>
          <button type="button" id="vv-c4-reset" class="appearance-none border border-solid border-white/[0.12] bg-white/[0.06] text-[#f4f4f7] text-[11.5px] font-semibold px-[10px] py-[4px] rounded-[6px] cursor-pointer hover:bg-white/[0.12]">Rematch</button>
        </div>
        <div class="w-full grid grid-cols-7 gap-[6px] px-[10px]">${colButtons}</div>
        <div class="w-full grid grid-cols-7 gap-[4px] p-[10px] rounded-[12px] bg-[#181a2c] border-2 border-solid border-[#313454] shadow-[0_14px_34px_rgba(0,0,0,0.45)]">
          ${cells.join('')}
        </div>
      </div>
    `;

    stageEl.querySelectorAll('[data-c4-col]').forEach((btn) => {
      btn.addEventListener('click', () => dropInCol(Number(btn.dataset.c4Col), false));
    });
    stageEl.querySelector('#vv-c4-reset')?.addEventListener('click', () => reset(false));
  }

  render();

  return {
    onPeerMessage(msg) {
      if (msg.g !== 'connect4') return;
      if (msg.t === 'move') dropInCol(msg.col, true);
      if (msg.t === 'reset') reset(true);
    },
    destroy() {},
  };
}

// ============================================================================
// 3. BATTLESHIP (10x10 Fleet, Auto-Randomize + Privacy Handoff in Local)
// ============================================================================
const SHIP_DEFS = [
  { id: 'carrier', name: 'Carrier', len: 5 },
  { id: 'battleship', name: 'Battleship', len: 4 },
  { id: 'cruiser', name: 'Cruiser', len: 3 },
  { id: 'sub', name: 'Submarine', len: 3 },
  { id: 'destroyer', name: 'Destroyer', len: 2 },
];

function generateRandomFleet() {
  const grid = Array.from({ length: 10 }, () => Array(10).fill(null));
  const ships = [];
  for (const def of SHIP_DEFS) {
    let placed = false;
    for (let attempt = 0; attempt < 200 && !placed; attempt++) {
      const horiz = Math.random() < 0.5;
      const r = Math.floor(Math.random() * (horiz ? 10 : 10 - def.len + 1));
      const c = Math.floor(Math.random() * (horiz ? 10 - def.len + 1 : 10));
      let ok = true;
      const cells = [];
      for (let i = 0; i < def.len; i++) {
        const rr = r + (horiz ? 0 : i);
        const cc = c + (horiz ? i : 0);
        if (grid[rr][cc]) { ok = false; break; }
        cells.push([rr, cc]);
      }
      if (ok) {
        for (const [rr, cc] of cells) grid[rr][cc] = def.id;
        ships.push({ ...def, cells, hits: 0 });
        placed = true;
      }
    }
  }
  return { grid, ships };
}

export function mountBattleshipGame(stageEl, ctx) {
  const myPlayer = ctx.mode === 'online' ? (ctx.role === 'host' ? 1 : 2) : null;

  let fleets = { 1: generateRandomFleet(), 2: generateRandomFleet() };
  // shots[attacker] = 10x10 of null | 'miss' | 'hit'
  let shots = {
    1: Array.from({ length: 10 }, () => Array(10).fill(null)),
    2: Array.from({ length: 10 }, () => Array(10).fill(null)),
  };
  let ready = { 1: false, 2: false };
  let phase = 'setup'; // 'setup' | 'handoff' | 'battle' | 'over'
  let setupPlayer = ctx.mode === 'online' ? myPlayer : 1;
  let turn = 1;
  let winner = 0;
  let callout = 'Arrange your fleet and lock in to start battle.';
  let handoffTarget = 1;

  function remainingShips(player) {
    return fleets[player].ships.filter((s) => s.hits < s.len).length;
  }

  function fireShot(attacker, r, c, fromPeer = false) {
    if (phase !== 'battle' || winner) return;
    if (attacker !== turn) return;
    if (shots[attacker][r][c]) return;

    const defender = attacker === 1 ? 2 : 1;
    if (ctx.mode === 'online' && !fromPeer) {
      // Send shot coordinate to defender so defender verifies against their real fleet
      ctx.send({ t: 'bs-fire', g: 'battleship', r, c });
      return;
    }

    const shipId = fleets[defender].grid[r][c];
    const hit = Boolean(shipId);
    let sunkName = '';
    if (hit) {
      shots[attacker][r][c] = 'hit';
      const ship = fleets[defender].ships.find((s) => s.id === shipId);
      if (ship) {
        ship.hits++;
        if (ship.hits >= ship.len) sunkName = ship.name;
      }
      ctx.playTick();
    } else {
      shots[attacker][r][c] = 'miss';
      ctx.playTick();
    }

    const coord = `${'ABCDEFGHIJ'[c]}${r + 1}`;
    const shooterName = attacker === 1 ? ctx.p1Name : ctx.p2Name;
    if (remainingShips(defender) === 0) {
      winner = attacker;
      phase = 'over';
      callout = `${shooterName} sunk the last ship at ${coord} — Victory!`;
      ctx.recordWin(attacker);
      ctx.playWin();
    } else if (sunkName) {
      callout = `${shooterName} hit ${coord} and SUNK ${sunkName}!`;
      turn = defender;
      if (ctx.mode === 'local') {
        phase = 'handoff';
        handoffTarget = defender;
      }
    } else {
      callout = `${shooterName} fired at ${coord} — ${hit ? 'DIRECT HIT!' : 'Splash (Miss).'}`;
      turn = defender;
      if (ctx.mode === 'local') {
        phase = 'handoff';
        handoffTarget = defender;
      }
    }
    render();
  }

  function resetAll(fromPeer = false) {
    fleets = { 1: generateRandomFleet(), 2: generateRandomFleet() };
    shots = {
      1: Array.from({ length: 10 }, () => Array(10).fill(null)),
      2: Array.from({ length: 10 }, () => Array(10).fill(null)),
    };
    ready = { 1: false, 2: false };
    phase = 'setup';
    setupPlayer = ctx.mode === 'online' ? myPlayer : 1;
    turn = 1;
    winner = 0;
    callout = 'Arrange your fleet and lock in to start battle.';
    if (!fromPeer && ctx.mode === 'online') ctx.send({ t: 'reset', g: 'battleship' });
    render();
  }

  function renderGrid(gridData, shotGrid, isInteractive, hideShips) {
    const cells = [];
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        const hasShip = !hideShips && Boolean(gridData[r][c]);
        const shot = shotGrid[r][c];
        let bg = hasShip ? 'bg-[#4c3a7a]' : 'bg-[#0c1020]';
        let mark = '';
        if (shot === 'hit') {
          bg = 'bg-[#7f1d1d]';
          mark = '<span class="w-[10px] h-[10px] rounded-full bg-[#f87171] shadow-[0_0_8px_#ef4444]"></span>';
        } else if (shot === 'miss') {
          bg = 'bg-[#162038]';
          mark = '<span class="w-[7px] h-[7px] rounded-full bg-[#64748b]"></span>';
        }
        cells.push(`
          <button type="button" ${isInteractive ? `data-bs-fire="${r},${c}"` : 'disabled'} class="aspect-square flex items-center justify-center border border-solid border-white/[0.06] p-0 ${bg} ${isInteractive && !shot ? 'cursor-pointer hover:bg-[#1e2a4a]' : 'cursor-default'}">
            ${mark}
          </button>
        `);
      }
    }
    return `<div class="grid grid-cols-10 w-full max-w-[290px] rounded-[8px] overflow-hidden border border-solid border-white/[0.14]">${cells.join('')}</div>`;
  }

  function render() {
    if (phase === 'handoff') {
      const nextName = handoffTarget === 1 ? ctx.p1Name : ctx.p2Name;
      stageEl.innerHTML = `
        <div class="flex flex-col items-center justify-center gap-[14px] py-[44px] px-[20px] max-w-[420px] mx-auto text-center rounded-[12px] bg-[rgba(14,15,25,0.92)] border border-solid border-white/[0.12]">
          <div class="text-[12px] uppercase tracking-[0.08em] text-[#a78bfa] font-bold">Pass-and-Play Privacy Curtain</div>
          <div class="text-[14px] text-[#cfd1e2]">${esc(callout)}</div>
          <div class="text-[16px] font-bold text-white">Pass screen to ${esc(nextName)}</div>
          <button type="button" id="vv-bs-reveal" class="appearance-none border border-solid border-[rgba(196,181,253,0.4)] bg-[#8b5cf6] text-white text-[13px] font-semibold px-[18px] py-[9px] rounded-[8px] cursor-pointer hover:bg-[#7c3aed]">I'm ${esc(nextName)} — Show My Fleet</button>
        </div>
      `;
      stageEl.querySelector('#vv-bs-reveal')?.addEventListener('click', () => {
        phase = ready[1] && ready[2] ? 'battle' : 'setup';
        render();
      });
      return;
    }

    if (phase === 'setup') {
      const who = setupPlayer === 1 ? ctx.p1Name : ctx.p2Name;
      const waitingPeer = ctx.mode === 'online' && ready[myPlayer];
      stageEl.innerHTML = `
        <div class="flex flex-col items-center gap-[12px] w-full max-w-[460px] mx-auto">
          <div class="text-[14px] font-bold text-[#f4f4f7]">${esc(who)} — Fleet Deployment</div>
          <div class="text-[12px] text-[#9b9cb2]">5 ships (5, 4, 3, 3, 2). Randomize until you like your layout, then lock in.</div>
          ${renderGrid(fleets[setupPlayer].grid, shots[setupPlayer === 1 ? 2 : 1], false, false)}
          <div class="flex items-center gap-[8px]">
            ${
              waitingPeer
                ? `<span class="text-[12.5px] font-semibold text-[#fbbf24]">Fleet locked — waiting for ${esc(ctx.p2Name === who ? ctx.p1Name : ctx.p2Name)}...</span>`
                : `
                  <button type="button" id="vv-bs-rand" class="appearance-none border border-solid border-white/[0.14] bg-white/[0.06] text-[#e4e4ee] text-[12.5px] font-semibold px-[14px] py-[7px] rounded-[8px] cursor-pointer hover:bg-white/[0.12]">Randomize Fleet</button>
                  <button type="button" id="vv-bs-lock" class="appearance-none border border-solid border-[rgba(196,181,253,0.4)] bg-[#8b5cf6] text-white text-[12.5px] font-semibold px-[16px] py-[7px] rounded-[8px] cursor-pointer hover:bg-[#7c3aed]">Lock In Fleet</button>
                `
            }
          </div>
        </div>
      `;
      stageEl.querySelector('#vv-bs-rand')?.addEventListener('click', () => {
        fleets[setupPlayer] = generateRandomFleet();
        render();
      });
      stageEl.querySelector('#vv-bs-lock')?.addEventListener('click', () => {
        ready[setupPlayer] = true;
        if (ctx.mode === 'online') {
          ctx.send({ t: 'bs-ready', g: 'battleship' });
          if (ready[1] && ready[2]) {
            phase = 'battle';
            callout = `All fleets locked! ${ctx.p1Name} fires first.`;
          }
        } else if (setupPlayer === 1) {
          setupPlayer = 2;
          phase = 'handoff';
          handoffTarget = 2;
          callout = `${ctx.p1Name}'s fleet is hidden.`;
        } else {
          phase = 'handoff';
          handoffTarget = 1;
          callout = 'Both fleets locked! Ready for battle.';
        }
        render();
      });
      return;
    }

    const viewer = ctx.mode === 'online' ? myPlayer : turn;
    const enemy = viewer === 1 ? 2 : 1;
    const myTurn = !winner && turn === viewer;

    stageEl.innerHTML = `
      <div class="flex flex-col items-center gap-[12px] w-full max-w-[660px] mx-auto">
        <div class="w-full flex items-center justify-between gap-[10px] py-[8px] px-[12px] rounded-[9px] bg-white/[0.04] border border-solid border-white/[0.1]">
          <div class="text-[12.5px] font-semibold text-[#f4f4f7]">${esc(callout)}</div>
          <button type="button" id="vv-bs-reset" class="appearance-none border border-solid border-white/[0.12] bg-white/[0.06] text-[#e4e4ee] text-[11px] font-semibold px-[10px] py-[4px] rounded-[6px] cursor-pointer hover:bg-white/[0.12]">Rematch</button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-[16px] w-full justify-items-center">
          <div class="flex flex-col items-center gap-[6px] w-full">
            <div class="text-[12px] font-bold text-[#a78bfa]">Enemy Radar ${myTurn ? '(Click to Fire)' : '(Waiting...)'}</div>
            ${renderGrid(fleets[enemy].grid, shots[viewer], myTurn, phase !== 'over')}
          </div>
          <div class="flex flex-col items-center gap-[6px] w-full">
            <div class="text-[12px] font-bold text-[#9b9cb2]">Your Fleet (${remainingShips(viewer)}/5 afloat)</div>
            ${renderGrid(fleets[viewer].grid, shots[enemy], false, false)}
          </div>
        </div>
      </div>
    `;

    stageEl.querySelectorAll('[data-bs-fire]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [r, c] = btn.dataset.bsFire.split(',').map(Number);
        fireShot(viewer, r, c, false);
      });
    });
    stageEl.querySelector('#vv-bs-reset')?.addEventListener('click', () => resetAll(false));
  }

  render();

  return {
    onPeerMessage(msg) {
      if (msg.g !== 'battleship') return;
      if (msg.t === 'reset') { resetAll(true); return; }
      if (msg.t === 'bs-ready') {
        const peerPlayer = myPlayer === 1 ? 2 : 1;
        ready[peerPlayer] = true;
        if (ready[1] && ready[2]) {
          phase = 'battle';
          callout = `All fleets locked! ${ctx.p1Name} fires first.`;
        }
        render();
        return;
      }
      if (msg.t === 'bs-fire') {
        // Peer fired at my fleet — resolve authoritatively and report back
        const r = msg.r;
        const c = msg.c;
        const attacker = myPlayer === 1 ? 2 : 1;
        const shipId = fleets[myPlayer].grid[r][c];
        const hit = Boolean(shipId);
        let sunkName = '';
        if (hit) {
          shots[attacker][r][c] = 'hit';
          const ship = fleets[myPlayer].ships.find((s) => s.id === shipId);
          if (ship) {
            ship.hits++;
            if (ship.hits >= ship.len) sunkName = ship.name;
          }
        } else {
          shots[attacker][r][c] = 'miss';
        }
        const defeated = remainingShips(myPlayer) === 0;
        ctx.send({ t: 'bs-result', g: 'battleship', r, c, hit, sunkName, defeated });
        if (defeated) {
          winner = attacker;
          phase = 'over';
          callout = `${attacker === 1 ? ctx.p1Name : ctx.p2Name} sunk your final ship!`;
          ctx.recordWin(attacker);
          ctx.playWin();
        } else {
          callout = `${attacker === 1 ? ctx.p1Name : ctx.p2Name} fired at ${'ABCDEFGHIJ'[c]}${r + 1} — ${sunkName ? `SUNK ${sunkName}!` : hit ? 'HIT!' : 'Miss.'}`;
          turn = myPlayer;
          ctx.playTick();
        }
        render();
        return;
      }
      if (msg.t === 'bs-result') {
        const { r, c, hit, sunkName, defeated } = msg;
        shots[myPlayer][r][c] = hit ? 'hit' : 'miss';
        if (defeated) {
          winner = myPlayer;
          phase = 'over';
          callout = `Victory! You eliminated the enemy fleet!`;
          ctx.recordWin(myPlayer);
          ctx.playWin();
        } else {
          callout = `Shot ${'ABCDEFGHIJ'[c]}${r + 1}: ${sunkName ? `SUNK ${sunkName}!` : hit ? 'DIRECT HIT!' : 'Miss.'}`;
          turn = myPlayer === 1 ? 2 : 1;
          ctx.playTick();
        }
        render();
      }
    },
    destroy() {},
  };
}

// ============================================================================
// 4. ULTIMATE TIC-TAC-TOE (3x3 Macro of 3x3 Micro Boards)
// ============================================================================
const LINES_3X3 = [
  [0,1,2],[3,4,5],[6,7,8],
  [0,3,6],[1,4,7],[2,5,8],
  [0,4,8],[2,4,6],
];

function checkLine3(arr) {
  for (const [a, b, c] of LINES_3X3) {
    if (arr[a] && arr[a] !== 'D' && arr[a] === arr[b] && arr[a] === arr[c]) {
      return arr[a];
    }
  }
  return null;
}

export function mountUltimateTttGame(stageEl, ctx) {
  let boards = Array.from({ length: 9 }, () => Array(9).fill(''));
  let macro = Array(9).fill(''); // '', 'X', 'O', 'D'
  let turn = 'X'; // X = P1, O = P2
  let activeBoard = -1; // -1 = any open board
  let winner = '';

  const myMark = ctx.mode === 'online' ? (ctx.role === 'host' ? 'X' : 'O') : null;

  function playCell(bi, ci, fromPeer = false) {
    if (winner) return;
    if (!fromPeer && ctx.mode === 'online' && turn !== myMark) return;
    if (activeBoard !== -1 && activeBoard !== bi) return;
    if (macro[bi] || boards[bi][ci]) return;

    boards[bi][ci] = turn;
    const microWin = checkLine3(boards[bi]);
    if (microWin) macro[bi] = microWin;
    else if (boards[bi].every(Boolean)) macro[bi] = 'D';

    const macroWin = checkLine3(macro);
    if (macroWin) {
      winner = macroWin;
      ctx.recordWin(macroWin === 'X' ? 1 : 2);
      ctx.playWin();
    } else if (macro.every(Boolean)) {
      winner = 'D';
      ctx.playTick();
    } else {
      activeBoard = macro[ci] ? -1 : ci;
      turn = turn === 'X' ? 'O' : 'X';
      ctx.playTick();
    }

    if (!fromPeer && ctx.mode === 'online') {
      ctx.send({ t: 'move', g: 'uttt', bi, ci });
    }
    render();
  }

  function reset(fromPeer = false) {
    boards = Array.from({ length: 9 }, () => Array(9).fill(''));
    macro = Array(9).fill('');
    turn = 'X';
    activeBoard = -1;
    winner = '';
    if (!fromPeer && ctx.mode === 'online') ctx.send({ t: 'reset', g: 'uttt' });
    render();
  }

  function render() {
    const canMove = !winner && (ctx.mode === 'local' || turn === myMark);
    let status = `${turn === 'X' ? `${ctx.p1Name} (X)` : `${ctx.p2Name} (O)`}'s Turn — ${
      activeBoard === -1 ? 'Play in any open board' : `Must play in highlighted board #${activeBoard + 1}`
    }`;
    if (winner === 'X') status = `${ctx.p1Name} (X) wins Ultimate Tic-Tac-Toe!`;
    else if (winner === 'O') status = `${ctx.p2Name} (O) wins Ultimate Tic-Tac-Toe!`;
    else if (winner === 'D') status = 'Macro Board Draw!';

    const macroHtml = boards
      .map((sub, bi) => {
        const won = macro[bi];
        const isAllowed = canMove && !won && (activeBoard === -1 || activeBoard === bi);
        const borderCls = isAllowed
          ? 'border-[#8b5cf6] bg-[rgba(139,92,246,0.09)] shadow-[0_0_0_1px_rgba(139,92,246,0.4)]'
          : 'border-white/[0.1] bg-[rgba(12,13,22,0.8)]';

        const overlay = won
          ? `<div class="absolute inset-0 flex items-center justify-center rounded-[7px] bg-[rgba(9,10,18,0.82)] text-[40px] font-black ${
              won === 'X' ? 'text-[#a78bfa]' : won === 'O' ? 'text-[#fbbf24]' : 'text-[#64748b]'
            }">${won === 'D' ? '—' : won}</div>`
          : '';

        const cellsHtml = sub
          .map((v, ci) => {
            const cls = v === 'X' ? 'text-[#a78bfa]' : v === 'O' ? 'text-[#fbbf24]' : 'text-transparent';
            return `<button type="button" data-uttt="${bi},${ci}" ${!isAllowed || v ? 'disabled' : ''} class="aspect-square flex items-center justify-center rounded-[4px] border border-solid border-white/[0.08] bg-[rgba(255,255,255,0.03)] text-[15px] font-extrabold ${cls} ${isAllowed && !v ? 'cursor-pointer hover:bg-white/[0.1]' : 'cursor-default'}">${v || '·'}</button>`;
          })
          .join('');

        return `<div class="relative grid grid-cols-3 gap-[3px] p-[5px] rounded-[8px] border border-solid ${borderCls}">${cellsHtml}${overlay}</div>`;
      })
      .join('');

    stageEl.innerHTML = `
      <div class="flex flex-col items-center gap-[12px] w-full max-w-[460px] mx-auto">
        <div class="w-full flex items-center justify-between gap-[10px] py-[8px] px-[12px] rounded-[9px] bg-white/[0.04] border border-solid border-white/[0.1]">
          <span class="text-[12.5px] font-semibold text-[#f4f4f7]">${esc(status)}</span>
          <button type="button" id="vv-uttt-reset" class="appearance-none border border-solid border-white/[0.12] bg-white/[0.06] text-[#e4e4ee] text-[11px] font-semibold px-[10px] py-[4px] rounded-[6px] cursor-pointer hover:bg-white/[0.12]">Rematch</button>
        </div>
        <div class="w-full grid grid-cols-3 gap-[8px]">${macroHtml}</div>
      </div>
    `;

    stageEl.querySelectorAll('[data-uttt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [bi, ci] = btn.dataset.uttt.split(',').map(Number);
        playCell(bi, ci, false);
      });
    });
    stageEl.querySelector('#vv-uttt-reset')?.addEventListener('click', () => reset(false));
  }

  render();

  return {
    onPeerMessage(msg) {
      if (msg.g !== 'uttt') return;
      if (msg.t === 'move') playCell(msg.bi, msg.ci, true);
      if (msg.t === 'reset') reset(true);
    },
    destroy() {},
  };
}
