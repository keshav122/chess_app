import { Chess } from 'chess.js';
import { classifyOpening } from '../data/openings';
import { AnalyzedMove, GameAnalysisResult } from './gameAnalyzer';
import { BrilliantMoveRecord, MatchSummary } from '../services/profileService';

const PIECE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

function countNonKingMaterial(fen: string): { total: number; queens: number; rooks: number; minors: number; pawns: number } {
  const placement = fen.split(' ')[0] || '';
  let total = 0;
  let queens = 0;
  let rooks = 0;
  let minors = 0;
  let pawns = 0;

  for (const ch of placement) {
    const lower = ch.toLowerCase();
    if (lower === 'q') { queens += 1; total += 9; }
    else if (lower === 'r') { rooks += 1; total += 5; }
    else if (lower === 'b' || lower === 'n') { minors += 1; total += 3; }
    else if (lower === 'p') { pawns += 1; total += 1; }
  }
  return { total, queens, rooks, minors, pawns };
}

function avgAccuracy(moves: AnalyzedMove[]): number | null {
  if (moves.length === 0) return null;
  const totalLoss = moves.reduce((sum, m) => sum + m.winProbLoss, 0);
  const avgLoss = totalLoss / moves.length;
  return Math.max(0, Math.min(100, Math.round(103.1668 * Math.exp(-4.354 * avgLoss) - 3.1668)));
}

function normalizeMotifKey(tag?: string, category?: string): string {
  const t = (tag || '').toLowerCase();
  if (t.includes('fork')) return 'Forks';
  if (t.includes('pin')) return 'Pins';
  if (t.includes('discover')) return 'Discoveries';
  if (t.includes('skewer')) return 'Skewers';
  if (t.includes('sac')) return 'Sacrifices';
  if (t.includes('mate')) return 'Mate Threats';
  if (t.includes('hang') || category === 'hanging_piece') return 'Hanging Pieces';
  if (category === 'missed_mate') return 'Mate Threats';
  if (category === 'missed_tactic') return 'Tactical Shots';
  return 'Other Tactics';
}

export interface ExtractedMatchTelemetry {
  openingEco: string;
  openingName: string;
  phaseAccuracy: NonNullable<MatchSummary['phaseAccuracy']>;
  openingMetrics: NonNullable<MatchSummary['openingMetrics']>;
  strategyMetrics: NonNullable<MatchSummary['strategyMetrics']>;
  endgameInfo: NonNullable<MatchSummary['endgameInfo']>;
  timeStats: NonNullable<MatchSummary['timeStats']>;
  tacticsFound: Record<string, number>;
  tacticsAllowed: Record<string, number>;
  brilliantMoves: BrilliantMoveRecord[];
  movesSan: string[];
}

export function extractMatchTelemetry(
  analysis: GameAnalysisResult,
  userColor: 'w' | 'b' | 'both',
  resultText: string,
  outcome?: 'win' | 'loss' | 'draw'
): ExtractedMatchTelemetry {
  const allMoves = analysis.moves;
  const movesSan = allMoves.map((m) => m.san);
  const { eco, name } = classifyOpening(movesSan);

  const userMoves = allMoves.filter((m) => userColor === 'both' || m.color === userColor);
  const perspective: 'w' | 'b' = userColor === 'b' ? 'b' : 'w';
  const sign = perspective === 'w' ? 1 : -1;

  // Phase classification per move
  const openingMoves: AnalyzedMove[] = [];
  const middlegameMoves: AnalyzedMove[] = [];
  const endgameMoves: AnalyzedMove[] = [];
  let endgameStartMove: AnalyzedMove | null = null;
  let endgameMatSnapshot: ReturnType<typeof countNonKingMaterial> | null = null;

  for (const m of allMoves) {
    const mat = countNonKingMaterial(m.fenBefore);
    const isEndgame = mat.total <= 24 || (mat.queens === 0 && mat.total <= 28);
    if (isEndgame) {
      if (!endgameStartMove) {
        endgameStartMove = m;
        endgameMatSnapshot = mat;
      }
      if (userColor === 'both' || m.color === userColor) endgameMoves.push(m);
    } else if (m.moveNumber <= 10) {
      if (userColor === 'both' || m.color === userColor) openingMoves.push(m);
    } else {
      if (userColor === 'both' || m.color === userColor) middlegameMoves.push(m);
    }
  }

  const phaseAccuracy = {
    opening: avgAccuracy(openingMoves),
    middlegame: avgAccuracy(middlegameMoves),
    endgame: avgAccuracy(endgameMoves)
  };

  // Opening metrics: development & castling within first 12 moves
  const earlyUserMoves = userMoves.filter((m) => m.moveNumber <= 12);
  const castled = earlyUserMoves.some((m) => m.san.startsWith('O-O'));
  const developedSquares = new Set<string>();
  for (const m of earlyUserMoves) {
    const piece = m.san[0];
    if (piece === 'N' || piece === 'B') {
      developedSquares.add(m.uci.slice(2, 4));
    }
  }
  const development = Math.min(100, Math.round((developedSquares.size / 4) * 100));
  const kingSafetyErrors = earlyUserMoves.filter((m) => m.category === 'king_safety').length;
  const kingSafety = Math.max(0, Math.min(100, (castled ? 85 : 55) - kingSafetyErrors * 20));

  // Strategy metrics by position evaluation
  const balancedMoves: AnalyzedMove[] = [];
  const advMoves: AnalyzedMove[] = [];
  const disadvMoves: AnalyzedMove[] = [];
  let centerMoves = 0;

  for (const m of userMoves) {
    const evalPersp = m.evalBeforeCp * sign;
    if (evalPersp >= 120) advMoves.push(m);
    else if (evalPersp <= -120) disadvMoves.push(m);
    else balancedMoves.push(m);

    const toSq = m.uci.slice(2, 4);
    if (['d4', 'd5', 'e4', 'e5', 'c4', 'c5', 'f4', 'f5'].includes(toSq)) {
      centerMoves += 1;
    }
  }

  const overallStrat = avgAccuracy(userMoves) ?? 75;
  const posDrops = userMoves.filter((m) => m.category === 'positional_drop').length;
  const strategyMetrics = {
    overall: overallStrat,
    balanced: avgAccuracy(balancedMoves),
    advantage: avgAccuracy(advMoves),
    disadvantage: avgAccuracy(disadvMoves),
    pieceActivity: Math.max(20, Math.min(100, overallStrat - posDrops * 6)),
    centerControl: userMoves.length > 0 ? Math.min(100, Math.round((centerMoves / Math.max(1, userMoves.length)) * 220)) : 50,
    pawnStructure: Math.max(25, Math.min(100, overallStrat - userMoves.filter((m) => m.san.length <= 3 && m.quality !== 'best' && m.quality !== 'good').length * 4))
  };

  // Endgame info
  let endgameType: NonNullable<MatchSummary['endgameInfo']>['type'] = null;
  let entryState: NonNullable<MatchSummary['endgameInfo']>['entryState'] = null;
  if (endgameStartMove && endgameMatSnapshot) {
    if (endgameMatSnapshot.queens > 0) endgameType = 'queen';
    else if (endgameMatSnapshot.rooks > 0 && endgameMatSnapshot.minors === 0) endgameType = 'rook';
    else if (endgameMatSnapshot.rooks === 0 && endgameMatSnapshot.minors > 0) endgameType = 'minor';
    else if (endgameMatSnapshot.rooks === 0 && endgameMatSnapshot.minors === 0) endgameType = 'kp';
    else endgameType = 'other';

    const entryEval = endgameStartMove.evalBeforeCp * sign;
    entryState = entryEval >= 120 ? 'better' : entryEval <= -120 ? 'worse' : 'equal';
  }

  // Tactics Found vs Allowed
  const tacticsFound: Record<string, number> = {};
  const tacticsAllowed: Record<string, number> = {};
  const brilliantMoves: BrilliantMoveRecord[] = [];

  for (const m of userMoves) {
    if (m.quality === 'brilliant') {
      brilliantMoves.push({ ply: m.ply, san: m.san, fenBefore: m.fenBefore, uci: m.uci });
    }
    if ((m.quality === 'brilliant' || m.quality === 'best') && m.motifTag) {
      const k = normalizeMotifKey(m.motifTag);
      tacticsFound[k] = (tacticsFound[k] || 0) + 1;
    } else if (m.quality === 'best' && m.san.includes('x') && m.evalAfterCp * sign - m.evalBeforeCp * sign > 80) {
      tacticsFound['Tactical Shots'] = (tacticsFound['Tactical Shots'] || 0) + 1;
    }

    if (m.quality === 'mistake' || m.quality === 'blunder') {
      if (m.category === 'missed_tactic' || m.category === 'hanging_piece' || m.category === 'missed_mate' || m.motifTag) {
        const k = normalizeMotifKey(m.motifTag, m.category);
        tacticsAllowed[k] = (tacticsAllowed[k] || 0) + 1;
      }
    }
  }

  // Time management stats
  const timedUserMoves = userMoves.filter((m) => typeof m.clockSec === 'number' && m.clockSec !== null);
  const lowTimeMoves = userMoves.filter((m) => m.timeTrouble);
  const lowTimeAccuracy = avgAccuracy(lowTimeMoves);

  let clockLeads = 0;
  let clockComparisons = 0;
  for (let i = 1; i < allMoves.length; i++) {
    const prev = allMoves[i - 1];
    const curr = allMoves[i];
    if (typeof prev.clockSec === 'number' && typeof curr.clockSec === 'number') {
      if (curr.color === perspective) {
        clockComparisons += 1;
        if (curr.clockSec > prev.clockSec) clockLeads += 1;
      }
    }
  }

  const timeAdvantageRate = clockComparisons > 0 ? Math.round((clockLeads / clockComparisons) * 100) : null;
  const flagged = /time|flag/i.test(resultText) && outcome === 'loss';
  const lastUserClock = timedUserMoves.length > 0 ? timedUserMoves[timedUserMoves.length - 1].clockSec || 0 : 0;
  const fastLoss = outcome === 'loss' && userMoves.length <= 22 && (timedUserMoves.length === 0 || lastUserClock > 120);

  let wasSignificantlyWorse = false;
  for (const m of userMoves) {
    if (m.evalBeforeCp * sign <= -220) {
      wasSignificantlyWorse = true;
      break;
    }
  }
  const swindle = outcome === 'win' && wasSignificantlyWorse;

  return {
    openingEco: eco,
    openingName: name,
    phaseAccuracy,
    openingMetrics: {
      development,
      castled,
      kingSafety
    },
    strategyMetrics,
    endgameInfo: {
      reached: Boolean(endgameStartMove),
      type: endgameType,
      entryState
    },
    timeStats: {
      timeAdvantageRate,
      lowTimeAccuracy,
      fastLoss,
      flagged,
      swindle
    },
    tacticsFound,
    tacticsAllowed,
    brilliantMoves,
    movesSan
  };
}

export function deriveOutcomeFromResult(resultText: string, userColor: 'w' | 'b' | 'both'): 'win' | 'loss' | 'draw' {
  const lower = resultText.toLowerCase();
  if (lower.includes('draw') || lower.includes('1/2') || lower.includes('stalemate')) return 'draw';
  if (userColor === 'w') {
    if (lower.includes('white wins') || lower.startsWith('1-0') || lower.includes('you win')) return 'win';
    if (lower.includes('black wins') || lower.startsWith('0-1') || lower.includes('you lost')) return 'loss';
  }
  if (userColor === 'b') {
    if (lower.includes('black wins') || lower.startsWith('0-1') || lower.includes('you win')) return 'win';
    if (lower.includes('white wins') || lower.startsWith('1-0') || lower.includes('you lost')) return 'loss';
  }
  if (lower.includes('win') || lower.includes('victory')) return 'win';
  if (lower.includes('loss') || lower.includes('lost') || lower.includes('resign')) return 'loss';
  return 'draw';
}
