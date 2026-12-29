import { Chess } from 'chess.js';
import { stockfish, uciToSan } from './stockfishService';

export type MoveQuality = 'brilliant' | 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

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
      explanation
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
