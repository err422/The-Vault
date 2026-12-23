/**
 * @fileoverview Complete legal Chess engine for Vault Versus (castling, en passant,
 * pawn promotion, check, checkmate, stalemate, captured pieces, algebraic notation).
 * @module os/apps/vault-versus/chessEngine
 */

const FILES = 'abcdefgh';

export const PIECE_GLYPHS = {
  wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
  bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
};

export function createInitialChessState() {
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  const back = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  for (let c = 0; c < 8; c++) {
    board[0][c] = `b${back[c]}`;
    board[1][c] = 'bP';
    board[6][c] = 'wP';
    board[7][c] = `w${back[c]}`;
  }
  return {
    board,
    turn: 'w', // 'w' = P1/Host, 'b' = P2/Guest
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: null, // { r, c } target square
    captured: { w: [], b: [] }, // pieces captured BY w / BY b
    history: [],
    lastMove: null,
    status: 'playing', // 'playing' | 'check' | 'checkmate' | 'stalemate'
    winner: null, // 'w' | 'b' | 'draw' | null
  };
}

function cloneBoard(b) {
  return b.map((row) => row.slice());
}

function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function findKing(board, color) {
  const target = `${color}K`;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === target) return { r, c };
    }
  }
  return null;
}

export function isSquareAttacked(board, r, c, byColor) {
  // Pawn attacks
  const pRow = byColor === 'w' ? r + 1 : r - 1;
  if (inBounds(pRow, c - 1) && board[pRow][c - 1] === `${byColor}P`) return true;
  if (inBounds(pRow, c + 1) && board[pRow][c + 1] === `${byColor}P`) return true;

  // Knight attacks
  const kDeltas = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  for (const [dr, dc] of kDeltas) {
    const nr = r + dr;
    const nc = c + dc;
    if (inBounds(nr, nc) && board[nr][nc] === `${byColor}N`) return true;
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc] === `${byColor}K`) return true;
    }
  }

  // Orthogonal (Rook / Queen)
  const ortho = [[-1,0],[1,0],[0,-1],[0,1]];
  for (const [dr, dc] of ortho) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p === `${byColor}R` || p === `${byColor}Q`) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Diagonal (Bishop / Queen)
  const diag = [[-1,-1],[-1,1],[1,-1],[1,1]];
  for (const [dr, dc] of diag) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p === `${byColor}B` || p === `${byColor}Q`) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isKingInCheck(board, color) {
  const king = findKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king.r, king.c, color === 'w' ? 'b' : 'w');
}

function pseudoMovesForPiece(state, r, c) {
  const { board, castling, enPassant } = state;
  const piece = board[r][c];
  if (!piece) return [];
  const color = piece[0];
  const type = piece[1];
  const enemy = color === 'w' ? 'b' : 'w';
  const moves = [];

  if (type === 'P') {
    const dir = color === 'w' ? -1 : 1;
    const startRow = color === 'w' ? 6 : 1;
    const r1 = r + dir;
    if (inBounds(r1, c) && !board[r1][c]) {
      moves.push({ fr: r, fc: c, tr: r1, tc: c });
      const r2 = r + dir * 2;
      if (r === startRow && !board[r2][c]) {
        moves.push({ fr: r, fc: c, tr: r2, tc: c, doublePush: true });
      }
    }
    for (const dc of [-1, 1]) {
      const nc = c + dc;
      if (!inBounds(r1, nc)) continue;
      if (board[r1][nc]?.[0] === enemy) {
        moves.push({ fr: r, fc: c, tr: r1, tc: nc });
      } else if (enPassant && enPassant.r === r1 && enPassant.c === nc) {
        moves.push({ fr: r, fc: c, tr: r1, tc: nc, enPassant: true });
      }
    }
  } else if (type === 'N') {
    for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc]?.[0] !== color) {
        moves.push({ fr: r, fc: c, tr: nr, tc: nc });
      }
    }
  } else if (type === 'B' || type === 'R' || type === 'Q') {
    const dirs = [];
    if (type !== 'R') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
    if (type !== 'B') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const occ = board[nr][nc];
        if (!occ) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc });
        } else {
          if (occ[0] === enemy) moves.push({ fr: r, fc: c, tr: nr, tc: nc });
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (type === 'K') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && board[nr][nc]?.[0] !== color) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc });
        }
      }
    }
    const homeRow = color === 'w' ? 7 : 0;
    if (r === homeRow && c === 4 && !isSquareAttacked(board, homeRow, 4, enemy)) {
      if (
        castling[`${color}K`] &&
        !board[homeRow][5] &&
        !board[homeRow][6] &&
        board[homeRow][7] === `${color}R` &&
        !isSquareAttacked(board, homeRow, 5, enemy) &&
        !isSquareAttacked(board, homeRow, 6, enemy)
      ) {
        moves.push({ fr: homeRow, fc: 4, tr: homeRow, tc: 6, castle: 'K' });
      }
      if (
        castling[`${color}Q`] &&
        !board[homeRow][3] &&
        !board[homeRow][2] &&
        !board[homeRow][1] &&
        board[homeRow][0] === `${color}R` &&
        !isSquareAttacked(board, homeRow, 3, enemy) &&
        !isSquareAttacked(board, homeRow, 2, enemy)
      ) {
        moves.push({ fr: homeRow, fc: 4, tr: homeRow, tc: 2, castle: 'Q' });
      }
    }
  }
  return moves;
}

function applyRawMove(board, mv) {
  const next = cloneBoard(board);
  const piece = next[mv.fr][mv.fc];
  next[mv.tr][mv.tc] = piece;
  next[mv.fr][mv.fc] = null;
  if (mv.enPassant) {
    next[mv.fr][mv.tc] = null;
  }
  if (mv.castle === 'K') {
    next[mv.fr][5] = next[mv.fr][7];
    next[mv.fr][7] = null;
  } else if (mv.castle === 'Q') {
    next[mv.fr][3] = next[mv.fr][0];
    next[mv.fr][0] = null;
  }
  return next;
}

export function getLegalMovesForSquare(state, r, c) {
  const piece = state.board[r]?.[c];
  if (!piece || piece[0] !== state.turn) return [];
  const color = piece[0];
  return pseudoMovesForPiece(state, r, c).filter((mv) => {
    const nextBoard = applyRawMove(state.board, mv);
    return !isKingInCheck(nextBoard, color);
  });
}

export function getAllLegalMoves(state) {
  const out = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (state.board[r][c]?.[0] === state.turn) {
        out.push(...getLegalMovesForSquare(state, r, c));
      }
    }
  }
  return out;
}

export function applyChessMove(state, fr, fc, tr, tc, promoteTo = 'Q') {
  const legal = getLegalMovesForSquare(state, fr, fc).find((m) => m.tr === tr && m.tc === tc);
  if (!legal) return null;

  const piece = state.board[fr][fc];
  const color = piece[0];
  const type = piece[1];
  const enemy = color === 'w' ? 'b' : 'w';
  const nextBoard = applyRawMove(state.board, legal);

  let capturedPiece = state.board[tr][tc];
  if (legal.enPassant) capturedPiece = `${enemy}P`;

  let promoted = false;
  if (type === 'P' && (tr === 0 || tr === 7)) {
    const validPromo = ['Q', 'R', 'B', 'N'].includes(promoteTo) ? promoteTo : 'Q';
    nextBoard[tr][tc] = `${color}${validPromo}`;
    promoted = true;
  }

  const nextCastling = { ...state.castling };
  if (piece === 'wK') { nextCastling.wK = false; nextCastling.wQ = false; }
  if (piece === 'bK') { nextCastling.bK = false; nextCastling.bQ = false; }
  if (fr === 7 && fc === 0) nextCastling.wQ = false;
  if (fr === 7 && fc === 7) nextCastling.wK = false;
  if (fr === 0 && fc === 0) nextCastling.bQ = false;
  if (fr === 0 && fc === 7) nextCastling.bK = false;
  if (tr === 7 && tc === 0) nextCastling.wQ = false;
  if (tr === 7 && tc === 7) nextCastling.wK = false;
  if (tr === 0 && tc === 0) nextCastling.bQ = false;
  if (tr === 0 && tc === 7) nextCastling.bK = false;

  const nextEnPassant = legal.doublePush
    ? { r: (fr + tr) / 2, c: fc }
    : null;

  const nextCaptured = {
    w: state.captured.w.slice(),
    b: state.captured.b.slice(),
  };
  if (capturedPiece) nextCaptured[color].push(capturedPiece);

  const sq = (row, col) => `${FILES[col]}${8 - row}`;
  let notation = '';
  if (legal.castle === 'K') notation = 'O-O';
  else if (legal.castle === 'Q') notation = 'O-O-O';
  else {
    const pPrefix = type === 'P' ? (capturedPiece ? FILES[fc] : '') : type;
    const cap = capturedPiece ? 'x' : '';
    const promo = promoted ? `=${nextBoard[tr][tc][1]}` : '';
    notation = `${pPrefix}${cap}${sq(tr, tc)}${promo}`;
  }

  const nextState = {
    board: nextBoard,
    turn: enemy,
    castling: nextCastling,
    enPassant: nextEnPassant,
    captured: nextCaptured,
    history: [...state.history, notation],
    lastMove: { fr, fc, tr, tc },
    status: 'playing',
    winner: null,
  };

  const enemyInCheck = isKingInCheck(nextBoard, enemy);
  const enemyMoves = getAllLegalMoves(nextState);
  if (enemyMoves.length === 0) {
    if (enemyInCheck) {
      nextState.status = 'checkmate';
      nextState.winner = color;
      nextState.history[nextState.history.length - 1] += '#';
    } else {
      nextState.status = 'stalemate';
      nextState.winner = 'draw';
    }
  } else if (enemyInCheck) {
    nextState.status = 'check';
    nextState.history[nextState.history.length - 1] += '+';
  }

  return nextState;
}
