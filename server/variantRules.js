const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export const SUPPORTED_VARIANTS = ['standard', 'chaturanga', 'shatranj', 'makruk', 'grand_elephant'];

function sqToRC(sq) {
  return [RANKS.indexOf(sq[1]), FILES.indexOf(sq[0])];
}

function rcToSq(r, c) {
  return `${FILES[c]}${RANKS[r]}`;
}

function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function cloneBoard(board) {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function createInitialVariantState(variantId) {
  const board = Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => null));
  const backRank = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let c = 0; c < 8; c++) {
    board[0][c] = { type: backRank[c], color: 'b' };
    board[7][c] = { type: backRank[c], color: 'w' };
  }
  if (variantId === 'makruk') {
    for (let c = 0; c < 8; c++) {
      board[2][c] = { type: 'p', color: 'b' };
      board[5][c] = { type: 'p', color: 'w' };
    }
  } else {
    for (let c = 0; c < 8; c++) {
      board[1][c] = { type: 'p', color: 'b' };
      board[6][c] = { type: 'p', color: 'w' };
    }
  }
  return {
    variantId,
    board,
    turn: 'w',
    moves: [],
    status: 'playing',
    winner: null,
    inCheck: false
  };
}

export function variantStateToFen(state) {
  const rows = [];
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    let rowStr = '';
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          rowStr += String(empty);
          empty = 0;
        }
        rowStr += p.color === 'w' ? p.type.toUpperCase() : p.type.toLowerCase();
      }
    }
    if (empty > 0) rowStr += String(empty);
    rows.push(rowStr);
  }
  return `${rows.join('/')} ${state.turn} - - 0 ${Math.floor(state.moves.length / 2) + 1}`;
}

function getPseudoMovesForSquare(board, variantId, r, c) {
  const piece = board[r][c];
  if (!piece) return [];
  const res = [];
  const color = piece.color;
  const enemy = color === 'w' ? 'b' : 'w';

  const addIfValid = (tr, tc, promo) => {
    if (!inBounds(tr, tc)) return false;
    const target = board[tr][tc];
    if (!target) {
      res.push({ toR: tr, toC: tc, promo });
      return true;
    }
    if (target.color === enemy) {
      res.push({ toR: tr, toC: tc, promo });
    }
    return false;
  };

  const slideDirs = (dirs) => {
    for (const [dr, dc] of dirs) {
      let tr = r + dr;
      let tc = c + dc;
      while (inBounds(tr, tc)) {
        if (!addIfValid(tr, tc)) break;
        tr += dr;
        tc += dc;
      }
    }
  };

  switch (piece.type) {
    case 'k':
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr !== 0 || dc !== 0) addIfValid(r + dr, c + dc);
        }
      }
      break;
    case 'r':
      slideDirs([[1, 0], [-1, 0], [0, 1], [0, -1]]);
      break;
    case 'n':
      for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
        addIfValid(r + dr, c + dc);
      }
      break;
    case 'q':
      if (variantId === 'grand_elephant' || variantId === 'standard') {
        slideDirs([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]);
      } else {
        for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) addIfValid(r + dr, c + dc);
      }
      break;
    case 'b':
      if (variantId === 'chaturanga' || variantId === 'shatranj') {
        for (const [dr, dc] of [[2, 2], [2, -2], [-2, 2], [-2, -2]]) addIfValid(r + dr, c + dc);
      } else if (variantId === 'makruk') {
        const forward = color === 'w' ? -1 : 1;
        addIfValid(r + forward, c);
        for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) addIfValid(r + dr, c + dc);
      } else if (variantId === 'grand_elephant') {
        for (const [dr, dc] of [
          [1, 1], [1, -1], [-1, 1], [-1, -1],
          [2, 2], [2, -2], [-2, 2], [-2, -2],
          [1, 0], [-1, 0], [0, 1], [0, -1]
        ]) {
          addIfValid(r + dr, c + dc);
        }
      } else {
        slideDirs([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
      }
      break;
    case 'p': {
      const dir = color === 'w' ? -1 : 1;
      const promoRank = variantId === 'makruk' ? (color === 'w' ? 2 : 5) : (color === 'w' ? 0 : 7);
      const fr = r + dir;
      if (inBounds(fr, c) && !board[fr][c]) {
        res.push({ toR: fr, toC: c, promo: fr === promoRank ? 'q' : undefined });
        if (variantId === 'grand_elephant') {
          const startRank = color === 'w' ? 6 : 1;
          const fr2 = r + dir * 2;
          if (r === startRank && inBounds(fr2, c) && !board[fr2][c]) {
            res.push({ toR: fr2, toC: c });
          }
        }
      }
      for (const dc of [-1, 1]) {
        const cr = r + dir;
        const cc = c + dc;
        if (inBounds(cr, cc) && board[cr][cc]?.color === enemy) {
          res.push({ toR: cr, toC: cc, promo: cr === promoRank ? 'q' : undefined });
        }
      }
      break;
    }
  }
  return res;
}

function isKingInCheck(board, variantId, kingColor) {
  let kr = -1;
  let kc = -1;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.type === 'k' && p.color === kingColor) {
        kr = r;
        kc = c;
        break;
      }
    }
    if (kr !== -1) break;
  }
  if (kr === -1) return true;
  const enemy = kingColor === 'w' ? 'b' : 'w';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === enemy) {
        if (getPseudoMovesForSquare(board, variantId, r, c).some((m) => m.toR === kr && m.toC === kc)) {
          return true;
        }
      }
    }
  }
  return false;
}

function countNonKingPieces(board, color) {
  let count = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type !== 'k') count++;
    }
  }
  return count;
}

export function getLegalVariantMoves(state, fromSq) {
  if (state.status !== 'playing') return [];
  const legal = [];
  const startR = fromSq ? sqToRC(fromSq)[0] : 0;
  const endR = fromSq ? startR + 1 : 8;
  const startC = fromSq ? sqToRC(fromSq)[1] : 0;
  const endC = fromSq ? startC + 1 : 8;

  for (let r = startR; r < endR; r++) {
    for (let c = startC; c < endC; c++) {
      const p = state.board[r][c];
      if (!p || p.color !== state.turn) continue;
      for (const m of getPseudoMovesForSquare(state.board, state.variantId, r, c)) {
        const nextBoard = cloneBoard(state.board);
        const captured = nextBoard[m.toR][m.toC] || undefined;
        nextBoard[m.toR][m.toC] = m.promo ? { type: m.promo, color: p.color } : { ...p };
        nextBoard[r][c] = null;
        if (!isKingInCheck(nextBoard, state.variantId, state.turn)) {
          const from = rcToSq(r, c);
          const to = rcToSq(m.toR, m.toC);
          const prefix = p.type === 'p' ? (captured ? from[0] : '') : p.type.toUpperCase();
          legal.push({
            from,
            to,
            captured,
            promotion: m.promo,
            san: `${prefix}${captured ? 'x' : ''}${to}${m.promo ? `=${m.promo.toUpperCase()}` : ''}`
          });
        }
      }
    }
  }
  return legal;
}

export function applyVariantMove(state, from, to) {
  const chosen = getLegalVariantMoves(state, from).find((m) => m.to === to);
  if (!chosen) return null;

  const [fr, fc] = sqToRC(from);
  const [tr, tc] = sqToRC(to);
  const nextBoard = cloneBoard(state.board);
  const moving = nextBoard[fr][fc];
  nextBoard[tr][tc] = chosen.promotion ? { type: chosen.promotion, color: moving.color } : { ...moving };
  nextBoard[fr][fc] = null;

  const nextTurn = state.turn === 'w' ? 'b' : 'w';
  const nextCheck = isKingInCheck(nextBoard, state.variantId, nextTurn);

  const tempState = {
    variantId: state.variantId,
    board: nextBoard,
    turn: nextTurn,
    moves: [...state.moves, `${chosen.san}${nextCheck ? '+' : ''}`],
    status: 'playing',
    winner: null,
    inCheck: nextCheck
  };

  if (state.variantId === 'chaturanga' || state.variantId === 'shatranj') {
    if (countNonKingPieces(nextBoard, nextTurn) === 0 && countNonKingPieces(nextBoard, state.turn) > 0) {
      return { ...tempState, status: 'bare_king', winner: state.turn };
    }
  }

  if (getLegalVariantMoves(tempState).length === 0) {
    if (nextCheck) {
      return {
        ...tempState,
        moves: [...state.moves, `${chosen.san}#`],
        status: 'checkmate',
        winner: state.turn
      };
    }
    const stalemateWinner =
      state.variantId === 'chaturanga' || state.variantId === 'shatranj' ? state.turn : null;
    return { ...tempState, status: 'stalemate', winner: stalemateWinner };
  }

  return tempState;
}
