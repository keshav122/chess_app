import { Chess, Square } from 'chess.js';
import { stockfish, uciToSan } from './stockfishService';

export type MoveQuality = 'brilliant' | 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

export type AlternateMoveRating = 'avg' | 'good' | 'better' | 'best';

export interface AlternateMove {
  uci: string;
  san: string;
  evalCp: number;
  mateIn: number | null;
  rating: AlternateMoveRating;
  reasoning: string;
}

export type MistakeCategory =
  | 'hanging_piece'
  | 'missed_tactic'
  | 'king_safety'
  | 'opening_error'
  | 'endgame_error'
  | 'missed_mate'
  | 'positional_drop';

export const CATEGORY_LABELS: Record<MistakeCategory, { title: string; tip: string }> = {
  hanging_piece: {
    title: 'Hanging Pieces',
    tip: 'Always check if your moved piece or another piece is left undefended before committing.'
  },
  missed_tactic: {
    title: 'Missed Tactics & Forks',
    tip: 'Scan for checks, captures, and double attacks (forks/pins/skewers) on every move.'
  },
  king_safety: {
    title: 'King Safety',
    tip: 'Avoid weakening pawns in front of your castled king or leaving the back rank vulnerable.'
  },
  opening_error: {
    title: 'Opening Principles',
    tip: 'Prioritize center control, rapid minor-piece development, and early castling.'
  },
  endgame_error: {
    title: 'Endgame Technique',
    tip: 'Activate your king in the endgame, push passed pawns, and calculate opposition carefully.'
  },
  missed_mate: {
    title: 'Missed Checkmate',
    tip: 'When the opponent king is exposed, calculate forcing checks before quiet moves.'
  },
  positional_drop: {
    title: 'Positional & Tempo Loss',
    tip: 'Avoid aimless pawn moves or retreating pieces that surrender central control.'
  }
};

export interface AnalyzedMove {
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  evalBeforeCp: number;
  evalAfterCp: number;
  mateBefore: number | null;
  mateAfter: number | null;
  bestMoveUci: string;
  bestMoveSan: string;
  evalLossCp: number;
  quality: MoveQuality;
  category?: MistakeCategory;
  explanation: string;
  blunderReason?: string;
  alternateMoves?: AlternateMove[];
}

export interface MistakeScenario {
  id: string;
  fen: string;
  playerColor: 'w' | 'b';
  playedMoveSan: string;
  playedMoveUci: string;
  bestMoveSan: string;
  bestMoveUci: string;
  category: MistakeCategory;
  explanation: string;
  evalLoss: number;
  opponent: string;
  date?: string;
  attempts?: number;
  solvedCount?: number;
}

export interface GameAnalysisResult {
  moves: AnalyzedMove[];
  whiteAccuracy: number;
  blackAccuracy: number;
  scenarios: MistakeScenario[];
}

function classifyMove(evalLossCp: number, isBest: boolean): MoveQuality {
  if (isBest || evalLossCp <= 10) return 'best';
  if (evalLossCp <= 35) return 'good';
  if (evalLossCp <= 90) return 'inaccuracy';
  if (evalLossCp <= 210) return 'mistake';
  return 'blunder';
}

function categorizeMistake(
  fenBefore: string,
  fenAfter: string,
  ply: number,
  evalLossCp: number,
  mateBefore: number | null,
  color: 'w' | 'b'
): { category: MistakeCategory; explanation: string } {
  const chessBefore = new Chess(fenBefore);
  const chessAfter = new Chess(fenAfter);

  if (mateBefore !== null && ((color === 'w' && mateBefore > 0) || (color === 'b' && mateBefore < 0))) {
    return {
      category: 'missed_mate',
      explanation: `You had a forced checkmate in ${Math.abs(mateBefore)}! Look for forcing checks first.`
    };
  }

  const pieceCount = chessAfter
    .board()
    .flat()
    .filter((p) => p && p.type !== 'k' && p.type !== 'p').length;

  if (ply <= 14) {
    return {
      category: 'opening_error',
      explanation: `Opening inaccuracy/mistake (${(evalLossCp / 100).toFixed(1)} pawns lost). Focus on development and center control.`
    };
  }

  if (pieceCount <= 6) {
    return {
      category: 'endgame_error',
      explanation: `Endgame slip (${(evalLossCp / 100).toFixed(1)} pawns lost). King activity and pawn breakthroughs are critical here.`
    };
  }

  if (chessAfter.inCheck() || chessBefore.inCheck()) {
    return {
      category: 'king_safety',
      explanation: `King safety issue (${(evalLossCp / 100).toFixed(1)} pawns lost). Protect your king and check for counter-checks.`
    };
  }

  if (evalLossCp >= 250) {
    return {
      category: 'hanging_piece',
      explanation: `Dropped significant material (${(evalLossCp / 100).toFixed(1)} pawns). Double-check undefended pieces and captures.`
    };
  }

  if (evalLossCp >= 110) {
    return {
      category: 'missed_tactic',
      explanation: `Missed a stronger tactical continuation (${(evalLossCp / 100).toFixed(1)} pawns lost).`
    };
  }

  return {
    category: 'positional_drop',
    explanation: `Suboptimal positional choice (${(evalLossCp / 100).toFixed(1)} pawns lost).`
  };
}

function cpToAccuracy(avgLoss: number): number {
  const acc = 103.1668 * Math.exp(-0.004 * avgLoss) - 3.1668;
  return Math.max(12, Math.min(99.5, Math.round(acc * 10) / 10));
}

const PIECE_NAMES: Record<string, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king'
};

const PIECE_VALS: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100
};

function findAttackedPieces(chess: Chess, targetColor: 'w' | 'b', byColor: 'w' | 'b') {
  const board = chess.board();
  const hits: { sq: Square; type: string; undefended: boolean }[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== targetColor || p.type === 'k') continue;
      const sq = p.square;
      if (chess.isAttacked(sq, byColor)) {
        const defenders = chess.attackers(sq, targetColor);
        hits.push({ sq, type: p.type, undefended: defenders.length === 0 });
      }
    }
  }
  return hits.sort((a, b) => PIECE_VALS[b.type] - PIECE_VALS[a.type]);
}

function explainBlunder(
  fenBefore: string,
  fenAfter: string,
  playedMove: { san: string; from: string; to: string; piece: string },
  color: 'w' | 'b',
  evalLossCp: number,
  mateBefore: number | null,
  nextEval: { evalCp: number; mateIn: number | null; pv: string[] },
  bestMoveSan: string
): string {
  const oppColor = color === 'w' ? 'b' : 'w';

  if (mateBefore !== null && ((color === 'w' && mateBefore > 0) || (color === 'b' && mateBefore < 0))) {
    return `Misses a forced checkmate in ${Math.abs(mateBefore)} moves (starting with ${bestMoveSan}).`;
  }

  const refUci = nextEval.pv[0] || '';
  const refSan = refUci ? uciToSan(fenAfter, refUci) : '';

  if (nextEval.mateIn !== null && ((color === 'w' && nextEval.mateIn < 0) || (color === 'b' && nextEval.mateIn > 0))) {
    return `Allows a forced checkmate in ${Math.abs(nextEval.mateIn)} moves${refSan ? ` starting with ${refSan}` : ''}.`;
  }

  const chessAfter = new Chess(fenAfter);
  if (refUci.length >= 4) {
    try {
      const chessRef = new Chess(fenAfter);
      const refMove = chessRef.move({
        from: refUci.slice(0, 2),
        to: refUci.slice(2, 4),
        promotion: refUci.length > 4 ? refUci[4] : undefined
      });

      if (refMove) {
        if (refMove.captured) {
          const capName = PIECE_NAMES[refMove.captured] || 'piece';
          if (refMove.to === playedMove.to) {
            const wasUndefended = chessAfter.attackers(refMove.to as Square, color).length === 0;
            if (wasUndefended) {
              return `Places the ${PIECE_NAMES[playedMove.piece]} on ${playedMove.to} where it is undefended and lost to ${refMove.san}.`;
            }
            return `Allows ${refMove.san}, winning the ${capName} on ${refMove.to} (losing ${(evalLossCp / 100).toFixed(1)} pawns of advantage).`;
          }
          return `Leaves the ${capName} on ${refMove.to} vulnerable to ${refMove.san}, losing ${(evalLossCp / 100).toFixed(1)} pawns.`;
        }

        if (chessRef.inCheck()) {
          const hits = findAttackedPieces(chessRef, color, oppColor).filter(
            (h) => h.undefended || PIECE_VALS[h.type] >= 3
          );
          if (hits.length > 0) {
            return `Walks into a forcing check (${refMove.san}) that also threatens the ${PIECE_NAMES[hits[0].type]} on ${hits[0].sq}.`;
          }
          return `Weakens king safety, allowing a dangerous check with ${refMove.san}.`;
        }

        if (refMove.promotion) {
          return `Fails to stop the opponent's passed pawn from promoting via ${refMove.san}.`;
        }

        const hits = findAttackedPieces(chessRef, color, oppColor).filter(
          (h) => h.undefended || PIECE_VALS[h.type] > PIECE_VALS[refMove.piece]
        );
        if (hits.length >= 2) {
          return `Allows a double attack after ${refMove.san}, putting multiple pieces (${PIECE_NAMES[hits[0].type]} on ${hits[0].sq} and ${PIECE_NAMES[hits[1].type]} on ${hits[1].sq}) under threat.`;
        }
        if (hits.length === 1) {
          return `Allows ${refMove.san}, attacking the ${PIECE_NAMES[hits[0].type]} on ${hits[0].sq} and giving up ${(evalLossCp / 100).toFixed(1)} pawns.`;
        }

        return `Allows ${refMove.san}, surrendering ${(evalLossCp / 100).toFixed(1)} pawns of evaluation and handing over the initiative.`;
      }
    } catch {
      // Fallback if PV move cannot be parsed
    }
  }

  // Fallback using fenBefore context
  const chessBefore = new Chess(fenBefore);
  const pieceCount = chessBefore.board().flat().filter((p) => p && p.type !== 'k' && p.type !== 'p').length;
  if (pieceCount <= 6) {
    return `Critical endgame mistake losing ${(evalLossCp / 100).toFixed(1)} pawns.`;
  }
  return `Drops ${(evalLossCp / 100).toFixed(1)} pawns of evaluation, giving the opponent a decisive advantage.`;
}

function explainGoodMove(
  fenBefore: string,
  moveUci: string,
  color: 'w' | 'b',
  ply: number,
  mateIn: number | null
): string {
  const oppColor = color === 'w' ? 'b' : 'w';
  const chessBefore = new Chess(fenBefore);
  const chessAfter = new Chess(fenBefore);

  try {
    const moveObj = chessAfter.move({
      from: moveUci.slice(0, 2),
      to: moveUci.slice(2, 4),
      promotion: moveUci.length > 4 ? moveUci[4] : undefined
    });
    if (!moveObj) return 'Strong engine continuation.';

    if (chessAfter.isCheckmate()) {
      return 'Delivers immediate checkmate!';
    }
    if (mateIn !== null && ((color === 'w' && mateIn > 0) || (color === 'b' && mateIn < 0))) {
      return `Forces checkmate in ${Math.abs(mateIn)} moves.`;
    }

    const parts: string[] = [];

    if (moveObj.captured) {
      const capName = PIECE_NAMES[moveObj.captured] || 'piece';
      parts.push(
        `Captures the ${capName} on ${moveObj.to}${chessAfter.inCheck() ? ' with check' : ''}`
      );
    } else if (chessAfter.inCheck()) {
      parts.push('Gives check, forcing the opponent to respond immediately');
    } else if (moveObj.flags.includes('k') || moveObj.flags.includes('q')) {
      parts.push('Castles to tuck the king to safety and connect the rooks');
    } else if (moveObj.promotion) {
      parts.push(`Promotes the pawn to a ${PIECE_NAMES[moveObj.promotion]}`);
    }

    // Check if it rescues a piece that was attacked before
    const threatenedBefore = findAttackedPieces(chessBefore, color, oppColor);
    const rescued = threatenedBefore.find((t) => {
      if (t.sq === moveObj.from) {
        return !chessAfter.isAttacked(moveObj.to as Square, oppColor);
      }
      return (
        !chessAfter.isAttacked(t.sq, oppColor) ||
        chessAfter.attackers(t.sq, color).length > chessBefore.attackers(t.sq, color).length
      );
    });
    if (rescued && parts.length === 0) {
      parts.push(`Protects/rescues the threatened ${PIECE_NAMES[rescued.type]} on ${rescued.sq}`);
    } else if (rescued && !moveObj.captured) {
      parts.push(`defends the ${PIECE_NAMES[rescued.type]} on ${rescued.sq}`);
    }

    // Check if it creates new threats against enemy pieces
    const enemyTargetsAfter = findAttackedPieces(chessAfter, oppColor, color).filter(
      (h) => h.undefended || PIECE_VALS[h.type] > PIECE_VALS[moveObj.piece]
    );
    const enemyTargetsBeforeSq = new Set(findAttackedPieces(chessBefore, oppColor, color).map((h) => h.sq));
    const newTargets = enemyTargetsAfter.filter((t) => !enemyTargetsBeforeSq.has(t.sq));

    if (newTargets.length >= 2) {
      parts.push(
        parts.length > 0
          ? 'while creating a double attack'
          : `Creates a double attack against enemy ${PIECE_NAMES[newTargets[0].type]} and ${PIECE_NAMES[newTargets[1].type]}`
      );
    } else if (newTargets.length === 1 && parts.length === 0) {
      parts.push(
        `Attacks the ${PIECE_NAMES[newTargets[0].type]} on ${newTargets[0].sq} to seize the initiative`
      );
    }

    if (parts.length === 0) {
      const isBackRank = moveObj.from[1] === (color === 'w' ? '1' : '8');
      if (ply <= 16 && (moveObj.piece === 'n' || moveObj.piece === 'b') && isBackRank) {
        parts.push(`Develops the ${PIECE_NAMES[moveObj.piece]} to an active square`);
      } else if (['d4', 'd5', 'e4', 'e5', 'c4', 'c5', 'f4', 'f5'].includes(moveObj.to)) {
        parts.push(`Fights for central control around ${moveObj.to}`);
      } else {
        parts.push('Improves piece coordination and keeps the position solid');
      }
    }

    const sentence = parts.join(' and ');
    return sentence.charAt(0).toUpperCase() + sentence.slice(1) + '.';
  } catch {
    return 'Maintains a strong, well-coordinated position.';
  }
}

async function buildAlternateMoves(
  fenBefore: string,
  color: 'w' | 'b',
  ply: number,
  playedUci: string,
  evalAfterMover: number
): Promise<AlternateMove[]> {
  const rawLines = await stockfish.evaluatePositionMultiPv(fenBefore, 4, 10, 260);
  if (rawLines.length === 0) return [];

  const withMoverEval = rawLines
    .filter((l) => l.moveUci && l.moveUci !== playedUci)
    .map((l) => ({
      ...l,
      evalMover: color === 'w' ? l.evalCp : -l.evalCp,
      mateMover: l.mateIn !== null ? (color === 'w' ? l.mateIn : -l.mateIn) : null
    }))
    .sort((a, b) => b.evalMover - a.evalMover);

  if (withMoverEval.length === 0) return [];

  const best = withMoverEval[0];
  const appropriate = withMoverEval.filter((cand, idx) => {
    if (idx === 0) return true;
    if (best.mateMover !== null && best.mateMover > 0) {
      return (cand.mateMover !== null && cand.mateMover > 0) || cand.evalMover >= 350;
    }
    const lossVsBest = best.evalMover - cand.evalMover;
    const gainVsPlayed = cand.evalMover - evalAfterMover;
    return lossVsBest <= 130 && gainVsPlayed >= 80;
  });

  return appropriate.slice(0, 4).map((cand, idx) => {
    const lossVsBest = best.evalMover - cand.evalMover;
    let rating: AlternateMoveRating;
    if (idx === 0) {
      rating = 'best';
    } else if (idx === 1) {
      rating = lossVsBest <= 45 ? 'better' : lossVsBest <= 85 ? 'good' : 'avg';
    } else if (idx === 2) {
      rating = lossVsBest <= 80 ? 'good' : 'avg';
    } else {
      rating = 'avg';
    }

    return {
      uci: cand.moveUci,
      san: uciToSan(fenBefore, cand.moveUci),
      evalCp: cand.evalCp,
      mateIn: cand.mateIn,
      rating,
      reasoning: explainGoodMove(fenBefore, cand.moveUci, color, ply, cand.mateIn)
    };
  });
}

export async function analyzeGame(
  moveSans: string[],
  userColor: 'w' | 'b' | 'both',
  opponentName: string,
  startFen?: string,
  onProgress?: (pct: number) => void
): Promise<GameAnalysisResult> {
  const chess = startFen ? new Chess(startFen) : new Chess();
  const analyzed: AnalyzedMove[] = [];
  const scenarios: MistakeScenario[] = [];

  // Evaluate initial position
  let prevEval = await stockfish.evaluatePosition(chess.fen(), 9, 160);

  for (let i = 0; i < moveSans.length; i++) {
    const fenBefore = chess.fen();
    const color = chess.turn();
    const moveObj = chess.move(moveSans[i]);
    if (!moveObj) break;

    const fenAfter = chess.fen();
    const uci = `${moveObj.from}${moveObj.to}${moveObj.promotion || ''}`;
    const bestMoveUci = prevEval.bestMoveUci;
    const bestMoveSan = uciToSan(fenBefore, bestMoveUci);

    const nextEval = await stockfish.evaluatePosition(fenAfter, 9, 160);

    // Compute eval loss from the mover's perspective
    const evalBeforeMover = color === 'w' ? prevEval.evalCp : -prevEval.evalCp;
    const evalAfterMover = color === 'w' ? nextEval.evalCp : -nextEval.evalCp;
    const rawLoss = Math.max(0, evalBeforeMover - evalAfterMover);
    const isBest = uci === bestMoveUci;
    const evalLossCp = isBest ? 0 : Math.min(1500, rawLoss);
    const quality = classifyMove(evalLossCp, isBest);

    let category: MistakeCategory | undefined;
    let explanation = 'Solid move.';
    let blunderReason: string | undefined;
    let alternateMoves: AlternateMove[] | undefined;

    if (quality === 'best') {
      explanation = 'Best engine move!';
    } else if (quality === 'good') {
      explanation = 'Good move, maintains the balance.';
    } else {
      const cat = categorizeMistake(
        fenBefore,
        fenAfter,
        i + 1,
        evalLossCp,
        prevEval.mateIn,
        color
      );
      category = cat.category;
      explanation = `${cat.explanation} Better was ${bestMoveSan}.`;

      if (quality === 'blunder') {
        blunderReason = explainBlunder(
          fenBefore,
          fenAfter,
          { san: moveObj.san, from: moveObj.from, to: moveObj.to, piece: moveObj.piece },
          color,
          evalLossCp,
          prevEval.mateIn,
          nextEval,
          bestMoveSan
        );
        explanation = blunderReason;
        alternateMoves = await buildAlternateMoves(fenBefore, color, i + 1, uci, evalAfterMover);
      }

      if ((quality === 'mistake' || quality === 'blunder') && (userColor === 'both' || userColor === color)) {
        scenarios.push({
          id: `sc_${Date.now()}_${i}`,
          fen: fenBefore,
          playerColor: color,
          playedMoveSan: moveObj.san,
          playedMoveUci: uci,
          bestMoveSan,
          bestMoveUci,
          category,
          explanation,
          evalLoss: Math.round(evalLossCp),
          opponent: opponentName
        });
      }
    }

    analyzed.push({
      ply: i + 1,
      moveNumber: Math.floor(i / 2) + 1,
      color,
      san: moveObj.san,
      uci,
      fenBefore,
      fenAfter,
      evalBeforeCp: prevEval.evalCp,
      evalAfterCp: nextEval.evalCp,
      mateBefore: prevEval.mateIn,
      mateAfter: nextEval.mateIn,
      bestMoveUci,
      bestMoveSan,
      evalLossCp,
      quality,
      category,
      explanation,
      blunderReason,
      alternateMoves
    });

    prevEval = nextEval;
    if (onProgress) {
      onProgress(Math.round(((i + 1) / moveSans.length) * 100));
    }
  }

  const whiteLosses = analyzed.filter((m) => m.color === 'w').map((m) => m.evalLossCp);
  const blackLosses = analyzed.filter((m) => m.color === 'b').map((m) => m.evalLossCp);

  const avgW = whiteLosses.length ? whiteLosses.reduce((a, b) => a + b, 0) / whiteLosses.length : 0;
  const avgB = blackLosses.length ? blackLosses.reduce((a, b) => a + b, 0) / blackLosses.length : 0;

  return {
    moves: analyzed,
    whiteAccuracy: cpToAccuracy(avgW),
    blackAccuracy: cpToAccuracy(avgB),
    scenarios
  };
}
