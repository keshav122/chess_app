export type VariantId = 'standard' | 'chaturanga' | 'shatranj' | 'makruk' | 'grand_elephant';

export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PieceColor = 'w' | 'b';

export interface VariantPiece {
  type: PieceType;
  color: PieceColor;
}

export interface VariantMove {
  from: string;
  to: string;
  captured?: VariantPiece;
  promotion?: PieceType;
  san: string;
}

export interface VariantMeta {
  id: VariantId;
  name: string;
  era: string;
  tagline: string;
  description: string;
  badgeColor: string;
  rulesSummary: string[];
  pieceNames: Record<PieceType, { name: string; move: string }>;
}

export const VARIANTS: VariantMeta[] = [
  {
    id: 'standard',
    name: 'Standard Chess',
    era: 'Modern FIDE',
    tagline: 'Classic tournament rules powered by Stockfish 17',
    description: 'Modern international chess with castling, en passant, and full-range Queen & Bishop.',
    badgeColor: '#10b981',
    rulesSummary: [
      'Standard FIDE movement & castling',
      'Powered by Stockfish 17 engine',
      'Full post-game mistake analysis'
    ],
    pieceNames: {
      k: { name: 'King', move: '1 square any direction (+ Castling)' },
      q: { name: 'Queen', move: 'Any distance orthogonally or diagonally' },
      b: { name: 'Bishop', move: 'Any distance diagonally' },
      n: { name: 'Knight', move: 'L-shape leap (2+1)' },
      r: { name: 'Rook', move: 'Any distance orthogonally' },
      p: { name: 'Pawn', move: '1-2 forward on start, 1 diag capture' }
    }
  },
  {
    id: 'chaturanga',
    name: 'Chaturanga',
    era: 'Ancient India • 600 AD',
    tagline: 'The original 6th-century ancestor of chess',
    description: 'Command the Raja (King), Mantri (Counselor), and Gaja (War Elephant) in the ancient four-division army.',
    badgeColor: '#f59e0b',
    rulesSummary: [
      'Gaja (Elephant) leaps 2 squares diagonally (jumps pieces)',
      'Mantri (Counselor) moves 1 square diagonally',
      'Padati (Soldier) moves 1 square forward (no 2-step jump)',
      'Stalemate or Bare King wins the battle!'
    ],
    pieceNames: {
      k: { name: 'Raja (King)', move: '1 square any direction (no castling)' },
      q: { name: 'Mantri (Counselor)', move: '1 square diagonally only' },
      b: { name: 'Gaja (War Elephant)', move: 'Leaps exactly 2 squares diagonally' },
      n: { name: 'Ashva (Horse)', move: 'L-shape leap (2+1)' },
      r: { name: 'Ratha (Chariot)', move: 'Any distance orthogonally' },
      p: { name: 'Padati (Soldier)', move: '1 step forward, captures 1 diag forward' }
    }
  },
  {
    id: 'shatranj',
    name: 'Shatranj',
    era: 'Medieval Persia • 900 AD',
    tagline: 'Classic Persian chess with Alfil elephants & Shah',
    description: 'The medieval powerhouse played across Persia and the Arab world for a millennium.',
    badgeColor: '#a855f7',
    rulesSummary: [
      'Alfil (Elephant) leaps 2 squares diagonally over pieces',
      'Fers (Vizier) steps 1 square diagonally',
      'Bare King rule: capture all non-King pieces to win',
      'Stalemating your opponent wins the game'
    ],
    pieceNames: {
      k: { name: 'Shah (King)', move: '1 square any direction (no castling)' },
      q: { name: 'Fers (Vizier)', move: '1 square diagonally only' },
      b: { name: 'Alfil (Elephant)', move: 'Leaps exactly 2 squares diagonally' },
      n: { name: 'Faras (Horse)', move: 'L-shape leap (2+1)' },
      r: { name: 'Rukh (Chariot)', move: 'Any distance orthogonally' },
      p: { name: 'Baidaq (Soldier)', move: '1 step forward, promotes to Fers' }
    }
  },
  {
    id: 'makruk',
    name: 'Makruk Siam',
    era: 'Thai Royal • 1400 AD',
    tagline: 'Southeast Asian chess with marching Elephants',
    description: 'Pawns start on the 3rd rank and the Khon (Elephant) marches 1 square forward or diagonally.',
    badgeColor: '#06b6d4',
    rulesSummary: [
      'Khon (Elephant) moves 1 square diagonally OR 1 square forward',
      'Met (Counselor) moves 1 square diagonally',
      'Bia (Pawns) start on 3rd & 6th ranks, promote on 6th/3rd rank',
      'Classic tactical close-quarters combat'
    ],
    pieceNames: {
      k: { name: 'Khun (King)', move: '1 square any direction' },
      q: { name: 'Met (Counselor)', move: '1 square diagonally only' },
      b: { name: 'Khon (Elephant)', move: '1 square diagonally or 1 square forward' },
      n: { name: 'Ma (Horse)', move: 'L-shape leap (2+1)' },
      r: { name: 'Rua (War Boat)', move: 'Any distance orthogonally' },
      p: { name: 'Bia (Soldier)', move: '1 step forward, starts on 3rd/6th rank' }
    }
  },
  {
    id: 'grand_elephant',
    name: 'Grand Elephant',
    era: 'Royal Battle • Classic',
    tagline: 'Literal royal court with mighty War Elephants',
    description: 'A heroic battle variant where War Elephants can leap 2 squares diagonally OR charge 1 square orthogonally!',
    badgeColor: '#ec4899',
    rulesSummary: [
      'War Elephant moves 1-2 squares diagonally (can leap) OR 1 square orthogonally',
      'Royal Queen & Chariot Rooks keep full sliding power',
      'Halberdier Pawns can advance 2 squares on first move',
      'Literal royal figurines on the board'
    ],
    pieceNames: {
      k: { name: 'Royal King', move: '1 square any direction' },
      q: { name: 'Royal Queen', move: 'Any distance orthogonally or diagonally' },
      b: { name: 'War Elephant', move: '1-2 diag (leaps) or 1 square orthogonal' },
      n: { name: 'Armored Knight', move: 'L-shape leap (2+1)' },
      r: { name: 'Fortress Chariot', move: 'Any distance orthogonally' },
      p: { name: 'Halberdier', move: '1-2 forward on start, 1 diag capture' }
    }
  }
];

export function getVariantMeta(id: VariantId): VariantMeta {
  return VARIANTS.find((v) => v.id === id) || VARIANTS[0];
}

export interface VariantGameState {
  variantId: VariantId;
  board: (VariantPiece | null)[][]; // [row 0..7 (rank 8..1)][col 0..7 (file a..h)]
  turn: PieceColor;
  moves: string[];
  status: 'playing' | 'checkmate' | 'stalemate' | 'bare_king';
  winner: PieceColor | null;
  inCheck: boolean;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function sqToRC(sq: string): [number, number] {
  const c = FILES.indexOf(sq[0]);
  const r = RANKS.indexOf(sq[1]);
  return [r, c];
}

function rcToSq(r: number, c: number): string {
  return `${FILES[c]}${RANKS[r]}`;
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function cloneBoard(board: (VariantPiece | null)[][]): (VariantPiece | null)[][] {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function createInitialVariantState(variantId: VariantId): VariantGameState {
  const board: (VariantPiece | null)[][] = Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, () => null)
  );

  const backRank: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  // In Chaturanga/Shatranj/Makruk, standard mirrored setup
  for (let c = 0; c < 8; c++) {
    board[0][c] = { type: backRank[c], color: 'b' };
    board[7][c] = { type: backRank[c], color: 'w' };
  }

  if (variantId === 'makruk') {
    // Pawns start on 3rd rank (row 5) for White and 6th rank (row 2) for Black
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

export function variantStateToFen(state: VariantGameState): string {
  const rows: string[] = [];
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

function getPseudoMovesForSquare(
  board: (VariantPiece | null)[][],
  variantId: VariantId,
  r: number,
  c: number
): { toR: number; toC: number; promo?: PieceType }[] {
  const piece = board[r][c];
  if (!piece) return [];
  const res: { toR: number; toC: number; promo?: PieceType }[] = [];
  const color = piece.color;
  const enemy: PieceColor = color === 'w' ? 'b' : 'w';

  const addIfValid = (tr: number, tc: number, promo?: PieceType) => {
    if (!inBounds(tr, tc)) return false;
    const target = board[tr][tc];
    if (!target) {
      res.push({ toR: tr, toC: tc, promo });
      return true; // empty
    }
    if (target.color === enemy) {
      res.push({ toR: tr, toC: tc, promo });
    }
    return false; // blocked
  };

  const slideDirs = (dirs: [number, number][]) => {
    for (const [dr, dc] of dirs) {
      let tr = r + dr;
      let tc = c + dc;
      while (inBounds(tr, tc)) {
        const cont = addIfValid(tr, tc);
        if (!cont) break;
        tr += dr;
        tc += dc;
      }
    }
  };

  switch (piece.type) {
    case 'k': {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr !== 0 || dc !== 0) addIfValid(r + dr, c + dc);
        }
      }
      break;
    }
    case 'r': {
      slideDirs([
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
      ]);
      break;
    }
    case 'n': {
      const jumps = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1]
      ];
      for (const [dr, dc] of jumps) addIfValid(r + dr, c + dc);
      break;
    }
    case 'q': {
      if (variantId === 'grand_elephant' || variantId === 'standard') {
        slideDirs([
          [1, 0], [-1, 0], [0, 1], [0, -1],
          [1, 1], [1, -1], [-1, 1], [-1, -1]
        ]);
      } else {
        // Mantri / Fers / Met: 1 square diagonally
        for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          addIfValid(r + dr, c + dc);
        }
      }
      break;
    }
    case 'b': {
      if (variantId === 'chaturanga' || variantId === 'shatranj') {
        // Gaja / Alfil: leaps exactly 2 squares diagonally
        for (const [dr, dc] of [[2, 2], [2, -2], [-2, 2], [-2, -2]]) {
          addIfValid(r + dr, c + dc);
        }
      } else if (variantId === 'makruk') {
        // Khon: 1 square diagonally OR 1 square forward
        const forward = color === 'w' ? -1 : 1;
        addIfValid(r + forward, c);
        for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          addIfValid(r + dr, c + dc);
        }
      } else if (variantId === 'grand_elephant') {
        // War Elephant: 1 or 2 squares diagonally (leaps!) OR 1 square orthogonally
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
    }
    case 'p': {
      const dir = color === 'w' ? -1 : 1;
      const promoRank = variantId === 'makruk' ? (color === 'w' ? 2 : 5) : (color === 'w' ? 0 : 7);
      const promoType: PieceType = variantId === 'grand_elephant' || variantId === 'standard' ? 'q' : 'q';

      // Forward 1
      const fr = r + dir;
      if (inBounds(fr, c) && !board[fr][c]) {
        res.push({ toR: fr, toC: c, promo: fr === promoRank ? promoType : undefined });
        // 2-step on start for grand_elephant
        if (variantId === 'grand_elephant') {
          const startRank = color === 'w' ? 6 : 1;
          const fr2 = r + dir * 2;
          if (r === startRank && inBounds(fr2, c) && !board[fr2][c]) {
            res.push({ toR: fr2, toC: c });
          }
        }
      }
      // Diagonal captures
      for (const dc of [-1, 1]) {
        const cr = r + dir;
        const cc = c + dc;
        if (inBounds(cr, cc) && board[cr][cc]?.color === enemy) {
          res.push({ toR: cr, toC: cc, promo: cr === promoRank ? promoType : undefined });
        }
      }
      break;
    }
  }

  return res;
}

function isKingInCheck(
  board: (VariantPiece | null)[][],
  variantId: VariantId,
  kingColor: PieceColor
): boolean {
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

  const enemy: PieceColor = kingColor === 'w' ? 'b' : 'w';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === enemy) {
        const moves = getPseudoMovesForSquare(board, variantId, r, c);
        if (moves.some((m) => m.toR === kr && m.toC === kc)) {
          return true;
        }
      }
    }
  }
  return false;
}

function countNonKingPieces(board: (VariantPiece | null)[][], color: PieceColor): number {
  let count = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type !== 'k') count++;
    }
  }
  return count;
}

export function getLegalVariantMoves(state: VariantGameState, fromSq?: string): VariantMove[] {
  if (state.status !== 'playing') return [];
  const legal: VariantMove[] = [];

  const startR = fromSq ? sqToRC(fromSq)[0] : 0;
  const endR = fromSq ? startR + 1 : 8;
  const startC = fromSq ? sqToRC(fromSq)[1] : 0;
  const endC = fromSq ? startC + 1 : 8;

  for (let r = startR; r < endR; r++) {
    for (let c = startC; c < endC; c++) {
      const p = state.board[r][c];
      if (!p || p.color !== state.turn) continue;
      const pseudo = getPseudoMovesForSquare(state.board, state.variantId, r, c);
      for (const m of pseudo) {
        const nextBoard = cloneBoard(state.board);
        const captured = nextBoard[m.toR][m.toC] || undefined;
        nextBoard[m.toR][m.toC] = m.promo ? { type: m.promo, color: p.color } : { ...p };
        nextBoard[r][c] = null;

        if (!isKingInCheck(nextBoard, state.variantId, state.turn)) {
          const from = rcToSq(r, c);
          const to = rcToSq(m.toR, m.toC);
          const piecePrefix = p.type === 'p' ? (captured ? from[0] : '') : p.type.toUpperCase();
          const capMark = captured ? 'x' : '';
          const promoMark = m.promo ? `=${m.promo.toUpperCase()}` : '';
          legal.push({
            from,
            to,
            captured,
            promotion: m.promo,
            san: `${piecePrefix}${capMark}${to}${promoMark}`
          });
        }
      }
    }
  }

  return legal;
}

export function applyVariantMove(
  state: VariantGameState,
  from: string,
  to: string
): VariantGameState | null {
  const legal = getLegalVariantMoves(state, from);
  const chosen = legal.find((m) => m.to === to);
  if (!chosen) return null;

  const [fr, fc] = sqToRC(from);
  const [tr, tc] = sqToRC(to);
  const nextBoard = cloneBoard(state.board);
  const moving = nextBoard[fr][fc]!;
  nextBoard[tr][tc] = chosen.promotion ? { type: chosen.promotion, color: moving.color } : { ...moving };
  nextBoard[fr][fc] = null;

  const nextTurn: PieceColor = state.turn === 'w' ? 'b' : 'w';
  const nextCheck = isKingInCheck(nextBoard, state.variantId, nextTurn);

  const tempState: VariantGameState = {
    variantId: state.variantId,
    board: nextBoard,
    turn: nextTurn,
    moves: [...state.moves, `${chosen.san}${nextCheck ? '+' : ''}`],
    status: 'playing',
    winner: null,
    inCheck: nextCheck
  };

  // Bare King win condition for Chaturanga & Shatranj
  if (state.variantId === 'chaturanga' || state.variantId === 'shatranj') {
    const oppPieces = countNonKingPieces(nextBoard, nextTurn);
    const myPieces = countNonKingPieces(nextBoard, state.turn);
    if (oppPieces === 0 && myPieces > 0) {
      return {
        ...tempState,
        status: 'bare_king',
        winner: state.turn
      };
    }
  }

  const oppMoves = getLegalVariantMoves(tempState);
  if (oppMoves.length === 0) {
    if (nextCheck) {
      return {
        ...tempState,
        moves: [...state.moves, `${chosen.san}#`],
        status: 'checkmate',
        winner: state.turn
      };
    }
    // In Chaturanga and Shatranj, stalemating the opponent is a win for the attacker
    const stalemateWinner =
      state.variantId === 'chaturanga' || state.variantId === 'shatranj' ? state.turn : null;
    return {
      ...tempState,
      status: 'stalemate',
      winner: stalemateWinner
    };
  }

  return tempState;
}

const PIECE_VALUES: Record<VariantId, Record<PieceType, number>> = {
  standard: { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 },
  chaturanga: { p: 100, q: 160, b: 180, n: 330, r: 520, k: 20000 },
  shatranj: { p: 100, q: 160, b: 180, n: 330, r: 520, k: 20000 },
  makruk: { p: 100, q: 170, b: 260, n: 330, r: 520, k: 20000 },
  grand_elephant: { p: 100, n: 320, b: 440, r: 500, q: 900, k: 20000 }
};

function evaluateVariantBoard(state: VariantGameState, perspective: PieceColor): number {
  if (state.status === 'checkmate' || state.status === 'bare_king') {
    return state.winner === perspective ? 50000 : -50000;
  }
  if (state.status === 'stalemate') {
    if (state.winner === perspective) return 45000;
    if (state.winner !== null) return -45000;
    return 0;
  }

  const values = PIECE_VALUES[state.variantId];
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p) continue;
      const centerBonus = (3.5 - Math.abs(3.5 - r)) * 6 + (3.5 - Math.abs(3.5 - c)) * 6;
      const val = values[p.type] + (p.type !== 'k' ? centerBonus : 0);
      score += p.color === perspective ? val : -val;
    }
  }
  return score;
}

export function getVariantAiMove(state: VariantGameState, depth = 2): VariantMove | null {
  const moves = getLegalVariantMoves(state);
  if (moves.length === 0) return null;

  const aiColor = state.turn;

  function alphabeta(s: VariantGameState, d: number, alpha: number, beta: number, maximizing: boolean): number {
    if (d === 0 || s.status !== 'playing') {
      return evaluateVariantBoard(s, aiColor);
    }
    const legal = getLegalVariantMoves(s);
    if (legal.length === 0) return evaluateVariantBoard(s, aiColor);

    // Order captures first
    legal.sort((a, b) => (b.captured ? 1 : 0) - (a.captured ? 1 : 0));

    if (maximizing) {
      let maxEval = -Infinity;
      for (const m of legal) {
        const next = applyVariantMove(s, m.from, m.to);
        if (!next) continue;
        const ev = alphabeta(next, d - 1, alpha, beta, false);
        if (ev > maxEval) maxEval = ev;
        if (ev > alpha) alpha = ev;
        if (beta <= alpha) break;
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (const m of legal) {
        const next = applyVariantMove(s, m.from, m.to);
        if (!next) continue;
        const ev = alphabeta(next, d - 1, alpha, beta, true);
        if (ev < minEval) minEval = ev;
        if (ev < beta) beta = ev;
        if (beta <= alpha) break;
      }
      return minEval;
    }
  }

  let bestMove = moves[0];
  let bestScore = -Infinity;
  // Shuffle slightly for variety among equal moves
  const shuffled = [...moves].sort(() => Math.random() - 0.5);
  shuffled.sort((a, b) => (b.captured ? 1 : 0) - (a.captured ? 1 : 0));

  for (const m of shuffled) {
    const next = applyVariantMove(state, m.from, m.to);
    if (!next) continue;
    const score = alphabeta(next, depth - 1, -Infinity, Infinity, false);
    if (score > bestScore) {
      bestScore = score;
      bestMove = m;
    }
  }

  return bestMove;
}
