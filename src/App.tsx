import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Chess } from 'chess.js';
import {
  Cpu,
  Users,
  Crown,
  Target,
  Sparkles,
  RotateCcw,
  Flag,
  Undo2,
  FlipVertical2,
  LogIn,
  LogOut,
  SlidersHorizontal,
  BookOpen,
  Swords,
  ChevronRight,
  Palette,
  Download,
  Lightbulb,
  Landmark,
  Clock,
  Zap,
  Timer,
  Infinity as InfinityIcon,
  MessageSquare,
  BellOff,
  BarChart3
} from 'lucide-react';
import { ChessBoard, BoardThemeId, BoardArrow, SquareSelectInfo } from './components/ChessBoard';
import { PieceSetId, ChessPieceSvg } from './components/ChessPieceSvg';
import { EvalBar } from './components/EvalBar';
import { ReviewView } from './components/ReviewView';
import { TrainerView } from './components/TrainerView';
import { StatsView } from './components/StatsView';
import { WorldFinalsView } from './components/WorldFinalsView';
import { MultiplayerView } from './components/MultiplayerView';
import { AuthModal } from './components/AuthModal';
import { ImportModal } from './components/ImportModal';
import { ThinkingCoachCard } from './components/ThinkingCoachCard';
import { DIFFICULTIES, DifficultyId, getDifficulty } from './engine/difficulties';
import { stockfish, uciToSan } from './engine/stockfishService';
import {
  analyzeGame,
  GameAnalysisResult,
  evaluateCandidateMove,
  CandidateMoveFeedback
} from './engine/gameAnalyzer';
import {
  VARIANTS,
  VariantId,
  VariantGameState,
  getVariantMeta,
  createInitialVariantState,
  variantStateToFen,
  getLegalVariantMoves,
  applyVariantMove
} from './engine/variants';
import { getVariantAiMoveAsync } from './engine/variantAiService';
import {
  fetchProfile,
  PlayerProfile,
  saveMatchResult,
  computeEloUpdate,
  fetchGameArchive,
  getPlayerName
} from './services/profileService';
import { extractMatchTelemetry, deriveOutcomeFromResult } from './engine/insightsExtractor';
import { AuthUser, getStoredUser, logoutAccount, verifySession } from './services/authService';
import { playChessSound } from './utils/sound';

type TabId = 'computer' | 'variants' | 'multiplayer' | 'finals' | 'trainer' | 'stats' | 'review';
type SidePanelTab = 'game' | 'setup';
type PlayTimeControlId = 'ten_min' | 'rapid' | 'blitz' | 'untimed';

interface PlayTimeControl {
  id: PlayTimeControlId;
  label: string;
  sub: string;
  minutes: number;
  incrementSec: number;
}

const PLAY_TIME_CONTROLS: PlayTimeControl[] = [
  { id: 'ten_min', label: '10 Min', sub: '10+0', minutes: 10, incrementSec: 0 },
  { id: 'rapid', label: 'Rapid', sub: '15+10', minutes: 15, incrementSec: 10 },
  { id: 'blitz', label: 'Blitz', sub: '5+0', minutes: 5, incrementSec: 0 },
  { id: 'untimed', label: 'Untimed', sub: 'No clock', minutes: 0, incrementSec: 0 }
];

const ANCIENT_VARIANTS = VARIANTS.filter((v) => v.id !== 'standard');

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const PIECE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

function computeCapturedAndMaterial(fen: string) {
  const startCounts: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const currentW: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0 };
  const currentB: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0 };

  const placement = fen.split(' ')[0] || '';
  for (const ch of placement) {
    const lower = ch.toLowerCase();
    if (!PIECE_VALUES[lower]) continue;
    if (ch === lower) currentB[lower] += 1;
    else currentW[lower] += 1;
  }

  const capturedByWhite: ('p' | 'n' | 'b' | 'r' | 'q')[] = [];
  const capturedByBlack: ('p' | 'n' | 'b' | 'r' | 'q')[] = [];
  let whiteMat = 0;
  let blackMat = 0;

  for (const t of ['q', 'r', 'b', 'n', 'p'] as const) {
    whiteMat += currentW[t] * PIECE_VALUES[t];
    blackMat += currentB[t] * PIECE_VALUES[t];
    const lostB = Math.max(0, startCounts[t] - currentB[t]);
    const lostW = Math.max(0, startCounts[t] - currentW[t]);
    for (let i = 0; i < lostB; i++) capturedByWhite.push(t);
    for (let i = 0; i < lostW; i++) capturedByBlack.push(t);
  }

  return {
    capturedByWhite,
    capturedByBlack,
    diff: whiteMat - blackMat
  };
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('computer');
  const [sideTab, setSideTab] = useState<SidePanelTab>('game');
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [initialFinal, setInitialFinal] = useState<{ id?: string; ply?: number }>({});
  const [initialRoomCode, setInitialRoomCode] = useState<string>('');
  const [trainerMode, setTrainerMode] = useState<'drills' | 'lessons' | 'explorer'>('drills');
  const [trainerMotif, setTrainerMotif] = useState<string | null>(null);

  // Auth state
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => getStoredUser());
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Appearance state
  const [pieceSet, setPieceSet] = useState<PieceSetId>('classic');
  const [boardTheme, setBoardTheme] = useState<BoardThemeId>('green');
  const [showAppearance, setShowAppearance] = useState(false);

  // Play vs Computer / Variant state
  const [ancientVariantId, setAncientVariantId] = useState<Exclude<VariantId, 'standard'>>('chaturanga');
  const [difficulty, setDifficulty] = useState<DifficultyId>('medium');
  const [userColor, setUserColor] = useState<'w' | 'b'>('w');
  const [timeControlId, setTimeControlId] = useState<PlayTimeControlId>('ten_min');
  const [clocks, setClocks] = useState<{ w: number; b: number }>({
    w: 10 * 60_000,
    b: 10 * 60_000
  });
  const [flaggedWinner, setFlaggedWinner] = useState<'w' | 'b' | null>(null);
  const [playStarted, setPlayStarted] = useState(false);

  // Standard chess state
  const [chess, setChess] = useState<Chess>(() => new Chess());
  const [moves, setMoves] = useState<string[]>([]);

  // Historical variant state
  const [variantState, setVariantState] = useState<VariantGameState>(() =>
    createInitialVariantState('chaturanga')
  );
  const [variantHistory, setVariantHistory] = useState<VariantGameState[]>([]);

  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [evalCp, setEvalCp] = useState<number>(0);
  const [mateIn, setMateIn] = useState<number | null>(null);
  const [engineThinking, setEngineThinking] = useState(false);
  const [resigned, setResigned] = useState(false);
  const [hintMove, setHintMove] = useState<{
    from: string;
    to: string;
    san: string;
    evalCp?: number;
    mateIn?: number | null;
  } | null>(null);
  const [hintLoading, setHintLoading] = useState(false);
  const thinkingRef = useRef(false);

  // 30s Thinking Coach prompt state
  const [coachPromptEnabled, setCoachPromptEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('shatranj_move_coach_enabled');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [coachPromptOpen, setCoachPromptOpen] = useState(false);
  const [coachMoveInput, setCoachMoveInput] = useState('');
  const [coachEvaluating, setCoachEvaluating] = useState(false);
  const [coachFeedback, setCoachFeedback] = useState<CandidateMoveFeedback | null>(null);
  const [coachDismissedForPly, setCoachDismissedForPly] = useState<number | null>(null);
  const [boardSelectionNotice, setBoardSelectionNotice] = useState<{
    kind: 'own' | 'opponent';
    text: string;
  } | null>(null);

  // Review state
  const [analyzingPct, setAnalyzingPct] = useState<number | null>(null);
  const [reviewData, setReviewData] = useState<{
    analysis: GameAnalysisResult;
    whiteName: string;
    blackName: string;
    resultText: string;
    userColor: 'w' | 'b' | 'both';
    startFen?: string;
    initialPly?: number;
    returnTab: TabId;
  } | null>(null);

  // Custom scenario retry from Review -> Trainer
  const [customScenario, setCustomScenario] = useState<{
    fen: string;
    bestUci: string;
    bestSan: string;
    playedSan: string;
  } | null>(null);

  useEffect(() => {
    verifySession().then((u) => {
      setAuthUser(u);
      fetchProfile().then(setProfile);
    });

    // Handle zero-signup shareable deep links
    const params = new URLSearchParams(window.location.search);
    const challengeParam = params.get('challenge');
    const finalParam = params.get('final');
    const plyParam = params.get('ply');
    const roomParam = params.get('room');

    if (challengeParam) {
      try {
        const decoded = JSON.parse(decodeURIComponent(escape(atob(challengeParam))));
        if (decoded && decoded.fen && decoded.bestUci) {
          setCustomScenario({
            fen: decoded.fen,
            bestUci: decoded.bestUci,
            bestSan: decoded.bestSan || decoded.bestUci,
            playedSan: decoded.playedSan || '?'
          });
          setActiveTab('trainer');
        }
      } catch {
        // ignore malformed challenge link
      }
    } else if (finalParam) {
      setInitialFinal({
        id: finalParam,
        ply: plyParam ? parseInt(plyParam, 10) : 0
      });
      setActiveTab('finals');
    } else if (roomParam) {
      setInitialRoomCode(roomParam.toUpperCase());
      setActiveTab('multiplayer');
    }
  }, []);

  const isVariant = activeTab === 'variants';
  const variantId: VariantId = isVariant ? ancientVariantId : 'standard';
  const activeVariantMeta = getVariantMeta(variantId);
  const activeTc = useMemo(
    () => PLAY_TIME_CONTROLS.find((t) => t.id === timeControlId) || PLAY_TIME_CONTROLS[0],
    [timeControlId]
  );
  const isTimedPlay = activeTab === 'computer' && activeTc.minutes > 0;

  const currentFen = useMemo(() => {
    return isVariant ? variantStateToFen(variantState) : chess.fen();
  }, [isVariant, variantState, chess]);

  const activeMoves = isVariant ? variantState.moves : moves;
  const currentTurn = isVariant ? variantState.turn : chess.turn();

  const gameOverText = useMemo(() => {
    if (resigned) {
      return userColor === 'w' ? 'Black wins by Resignation' : 'White wins by Resignation';
    }
    if (!isVariant && flaggedWinner) {
      return flaggedWinner === 'w' ? 'White wins on Time' : 'Black wins on Time';
    }
    if (isVariant) {
      if (variantState.status === 'playing') return null;
      const winName = variantState.winner === 'w' ? 'White' : 'Black';
      if (variantState.status === 'checkmate') return `${winName} wins by Checkmate`;
      if (variantState.status === 'bare_king') return `${winName} wins by Bare King!`;
      if (variantState.status === 'stalemate') {
        return variantState.winner ? `${winName} wins by Stalemate` : 'Draw by Stalemate';
      }
      return 'Game Over';
    }
    if (!chess.isGameOver()) return null;
    if (chess.isCheckmate()) {
      return chess.turn() === 'w' ? 'Black wins by Checkmate' : 'White wins by Checkmate';
    }
    if (chess.isStalemate()) return 'Draw by Stalemate';
    if (chess.isThreefoldRepetition()) return 'Draw by Repetition';
    if (chess.isInsufficientMaterial()) return 'Draw by Insufficient Material';
    return 'Game Drawn';
  }, [chess, resigned, flaggedWinner, userColor, isVariant, variantState]);

  // Local clock tick for timed Standard Play
  useEffect(() => {
    if (!isTimedPlay || moves.length === 0 || gameOverText || resigned) return;
    let lastTick = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const dt = now - lastTick;
      lastTick = now;
      const turn = chess.turn();
      setClocks((prev) => {
        const nextVal = Math.max(0, prev[turn] - dt);
        if (nextVal <= 0) {
          setFlaggedWinner(turn === 'w' ? 'b' : 'w');
          playChessSound('gameover');
        }
        return { ...prev, [turn]: nextVal };
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [isTimedPlay, moves.length, gameOverText, resigned, chess]);

  // Computer move loop (Standard Stockfish OR Variant AI)
  useEffect(() => {
    if (activeTab !== 'computer' && activeTab !== 'variants') return;
    if (resigned || gameOverText) return;
    if (currentTurn === userColor) return;
    if (thinkingRef.current) return;

    thinkingRef.current = true;
    setEngineThinking(true);

    const runEngine = async () => {
      await new Promise((r) => setTimeout(r, isVariant ? 260 : 140));

      if (isVariant) {
        const depth = difficulty === 'easy' ? 1 : difficulty === 'expert' || difficulty === 'chanakya' ? 3 : 2;
        const aiMove = await getVariantAiMoveAsync(variantState, depth);
        if (aiMove) {
          const next = applyVariantMove(variantState, aiMove.from, aiMove.to);
          if (next) {
            playChessSound(
              next.status !== 'playing'
                ? 'gameover'
                : aiMove.captured
                ? 'capture'
                : next.inCheck
                ? 'check'
                : 'move'
            );
            setVariantHistory((prev) => [...prev, variantState]);
            setVariantState(next);
            setLastMove({ from: aiMove.from, to: aiMove.to });
          }
        }
        thinkingRef.current = false;
        setEngineThinking(false);
        return;
      }

      const res = await stockfish.getBestMove(chess.fen(), difficulty);
      const next = new Chess(chess.fen());
      if (res.bestMoveUci && res.bestMoveUci.length >= 4) {
        const m = next.move({
          from: res.bestMoveUci.slice(0, 2),
          to: res.bestMoveUci.slice(2, 4),
          promotion: res.bestMoveUci.length > 4 ? res.bestMoveUci[4] : undefined
        });
        if (m) {
          playChessSound(
            next.isGameOver()
              ? 'gameover'
              : m.captured
              ? 'capture'
              : next.inCheck()
              ? 'check'
              : 'move'
          );
          setChess(next);
          setMoves((prev) => [...prev, m.san]);
          setLastMove({ from: m.from, to: m.to });
          setEvalCp(res.evalCp);
          setMateIn(res.mateIn);
          if (activeTc.minutes > 0 && activeTc.incrementSec > 0) {
            const movedColor = m.color;
            setClocks((prev) => ({
              ...prev,
              [movedColor]: prev[movedColor] + activeTc.incrementSec * 1000
            }));
          }
        }
      }
      thinkingRef.current = false;
      setEngineThinking(false);
    };

    runEngine();
  }, [activeTab, chess, variantState, isVariant, currentTurn, userColor, difficulty, resigned, gameOverText]);

  const startNewComputerGame = (
    newColor: 'w' | 'b' = userColor,
    newDiff: DifficultyId = difficulty,
    newVariant: VariantId = variantId,
    newTcId: PlayTimeControlId = timeControlId
  ) => {
    thinkingRef.current = false;
    setEngineThinking(false);
    setUserColor(newColor);
    setDifficulty(newDiff);
    if (newVariant === 'standard') {
      const tc = PLAY_TIME_CONTROLS.find((t) => t.id === newTcId) || PLAY_TIME_CONTROLS[0];
      setTimeControlId(newTcId);
      setClocks({ w: tc.minutes * 60_000, b: tc.minutes * 60_000 });
      setFlaggedWinner(null);
      setChess(new Chess());
      setMoves([]);
      setPlayStarted(true);
    } else {
      setAncientVariantId(newVariant);
      setVariantState(createInitialVariantState(newVariant));
      setVariantHistory([]);
      setPieceSet('royal');
    }
    setLastMove(null);
    setEvalCp(0);
    setMateIn(null);
    setResigned(false);
    setHintMove(null);
    setCoachPromptOpen(false);
    setCoachFeedback(null);
    setCoachMoveInput('');
    setCoachDismissedForPly(null);
    setSideTab('game');
  };

  const resetCoachPrompt = () => {
    setCoachPromptOpen(false);
    setCoachFeedback(null);
    setCoachMoveInput('');
    setCoachDismissedForPly(null);
    setBoardSelectionNotice(null);
  };

  const handleSquareSelect = (info: SquareSelectInfo) => {
    if (activeTab !== 'computer' || isVariant) {
      setBoardSelectionNotice(null);
      return;
    }
    if (!info.piece) {
      setBoardSelectionNotice(null);
      return;
    }
    const pieceNames: Record<string, string> = {
      p: 'Pawn',
      n: 'Knight',
      b: 'Bishop',
      r: 'Rook',
      q: 'Queen',
      k: 'King'
    };
    const pName = pieceNames[info.piece.type] || 'Piece';
    if (info.isOwnPiece) {
      setBoardSelectionNotice({
        kind: 'own',
        text: `${pName} on ${info.square} to ______`
      });
      if (coachPromptOpen) {
        setCoachMoveInput(`${info.square}-`);
      }
    } else if (info.isOpponentPiece) {
      const funnyLines = [
        `Hands off! You cannot move your opponent's ${pName} on ${info.square}!`,
        `Nice try! That ${pName} on ${info.square} works for the other side — you can't move it!`,
        `Sneaky! Trying to command the enemy ${pName} on ${info.square}? Only your own pieces listen to you!`
      ];
      const idx = (info.square.charCodeAt(0) + info.square.charCodeAt(1)) % funnyLines.length;
      setBoardSelectionNotice({
        kind: 'opponent',
        text: funnyLines[idx]
      });
    }
  };

  const handleToggleCoachPrompt = (next: boolean) => {
    setCoachPromptEnabled(next);
    try {
      localStorage.setItem('shatranj_move_coach_enabled', String(next));
    } catch {
      // ignore storage errors
    }
    if (!next) {
      resetCoachPrompt();
    }
  };

  const handleCoachMoveSubmit = async (input: string) => {
    if (coachEvaluating || isVariant || gameOverText || resigned) return;
    setCoachEvaluating(true);
    try {
      const res = await evaluateCandidateMove(chess.fen(), input, moves.length + 1);
      setCoachFeedback(res);
    } finally {
      setCoachEvaluating(false);
    }
  };

  // Prompt after 30s of waiting on user's turn (when toggle is ON)
  useEffect(() => {
    if (!coachPromptEnabled) return;
    if (activeTab !== 'computer') return;
    if (!playStarted && moves.length === 0) return;
    if (resigned || gameOverText || engineThinking) return;
    if (currentTurn !== userColor) return;
    if (coachPromptOpen || coachDismissedForPly === moves.length) return;

    const timer = window.setTimeout(() => {
      setCoachPromptOpen(true);
    }, 30_000);

    return () => window.clearTimeout(timer);
  }, [
    coachPromptEnabled,
    activeTab,
    playStarted,
    moves.length,
    resigned,
    gameOverText,
    engineThinking,
    currentTurn,
    userColor,
    coachPromptOpen,
    coachDismissedForPly
  ]);

  const handleSelectTimeControl = (tcId: PlayTimeControlId) => {
    setTimeControlId(tcId);
    if (moves.length === 0) {
      const tc = PLAY_TIME_CONTROLS.find((t) => t.id === tcId) || PLAY_TIME_CONTROLS[0];
      setClocks({ w: tc.minutes * 60_000, b: tc.minutes * 60_000 });
      setFlaggedWinner(null);
    }
  };

  const handleGetHint = async () => {
    if (resigned || gameOverText || engineThinking || hintLoading) return;
    if (currentTurn !== userColor) return;
    if (hintMove) {
      setHintMove(null);
      return;
    }
    setHintLoading(true);
    try {
      if (isVariant) {
        const best = await getVariantAiMoveAsync(variantState, 3);
        if (best) {
          setHintMove({ from: best.from, to: best.to, san: best.san });
        }
      } else {
        const res = await stockfish.evaluatePosition(chess.fen(), 12, 350);
        if (res.bestMoveUci && res.bestMoveUci.length >= 4) {
          const san = uciToSan(chess.fen(), res.bestMoveUci);
          setHintMove({
            from: res.bestMoveUci.slice(0, 2),
            to: res.bestMoveUci.slice(2, 4),
            san,
            evalCp: res.evalCp,
            mateIn: res.mateIn
          });
        }
      }
    } finally {
      setHintLoading(false);
    }
  };

  const handleUserMove = (from: string, to: string, promotion?: string) => {
    if (resigned || gameOverText || engineThinking) return false;
    if (currentTurn !== userColor) return false;
    setHintMove(null);
    resetCoachPrompt();

    if (isVariant) {
      const legal = getLegalVariantMoves(variantState, from);
      const matched = legal.find((m) => m.to === to);
      if (!matched) return false;
      const next = applyVariantMove(variantState, from, to);
      if (!next) return false;

      playChessSound(
        next.status !== 'playing'
          ? 'gameover'
          : matched.captured
          ? 'capture'
          : next.inCheck
          ? 'check'
          : 'move'
      );
      setVariantHistory((prev) => [...prev, variantState]);
      setVariantState(next);
      setLastMove({ from, to });
      return true;
    }

    const next = new Chess(chess.fen());
    const m = next.move({ from, to, promotion });
    if (!m) return false;

    playChessSound(
      next.isGameOver()
        ? 'gameover'
        : m.captured
        ? 'capture'
        : next.inCheck()
        ? 'check'
        : 'move'
    );
    setChess(next);
    setMoves((prev) => [...prev, m.san]);
    setLastMove({ from: m.from, to: m.to });
    setPlayStarted(true);
    if (isTimedPlay && activeTc.incrementSec > 0) {
      setClocks((prev) => ({
        ...prev,
        [m.color]: prev[m.color] + activeTc.incrementSec * 1000
      }));
    }
    return true;
  };

  const handleUndo = () => {
    if (engineThinking || activeMoves.length === 0 || resigned) return;
    setHintMove(null);
    resetCoachPrompt();

    if (isVariant) {
      const stepsBack = variantState.turn === userColor ? 2 : 1;
      const targetIdx = Math.max(0, variantHistory.length - stepsBack);
      const restored = variantHistory[targetIdx] || createInitialVariantState(variantId);
      setVariantState(restored);
      setVariantHistory(variantHistory.slice(0, targetIdx));
      setLastMove(null);
      return;
    }

    const targetLen =
      chess.turn() === userColor ? Math.max(0, moves.length - 2) : Math.max(0, moves.length - 1);
    const trimmed = moves.slice(0, targetLen);
    const rebuilt = new Chess();
    let lm: { from: string; to: string } | null = null;
    for (const san of trimmed) {
      const m = rebuilt.move(san);
      if (m) lm = { from: m.from, to: m.to };
    }
    setChess(rebuilt);
    setMoves(trimmed);
    setLastMove(lm);
  };

  const triggerReview = async (opts: {
    moves: string[];
    whiteName: string;
    blackName: string;
    resultText: string;
    userColor: 'w' | 'b' | 'both';
    startFen?: string;
    clocksSec?: (number | null)[];
    returnTab: TabId;
  }) => {
    if (opts.moves.length === 0) return;
    setAnalyzingPct(1);
    const opponent =
      opts.userColor === 'w' ? opts.blackName : opts.userColor === 'b' ? opts.whiteName : opts.blackName;
    const result = await analyzeGame(
      opts.moves,
      opts.userColor,
      opponent,
      opts.startFen,
      (pct) => setAnalyzingPct(pct),
      opts.clocksSec
    );

    const userAcc = opts.userColor === 'b' ? result.blackAccuracy : result.whiteAccuracy;
    const userMoves = result.moves.filter(
      (m) => opts.userColor === 'both' || m.color === opts.userColor
    );
    const mistakes = userMoves.filter((m) => m.quality === 'mistake').length;
    const blunders = userMoves.filter((m) => m.quality === 'blunder').length;

    const matchId = `match_${Date.now()}`;
    const outcome = deriveOutcomeFromResult(opts.resultText, opts.userColor);
    const telemetry = extractMatchTelemetry(result, opts.userColor, opts.resultText, outcome);
    const tcBucket =
      opts.returnTab === 'computer'
        ? timeControlId
        : opts.returnTab === 'multiplayer'
        ? 'multiplayer'
        : 'rapid';
    const currentRating = profile?.ratings?.[tcBucket] ?? profile?.ratings?.rapid ?? 800;
    const diffCfg = opts.returnTab === 'computer' ? getDifficulty(difficulty) : null;
    const oppEloNum = diffCfg ? parseInt(diffCfg.elo.replace(/[^0-9]/g, ''), 10) || 1000 : 1000;
    const nextRating =
      opts.userColor === 'both'
        ? currentRating
        : computeEloUpdate(currentRating, oppEloNum, outcome);

    const gameArchive = {
      id: matchId,
      analysis: result,
      whiteName: opts.whiteName,
      blackName: opts.blackName,
      resultText: opts.resultText,
      userColor: opts.userColor,
      startFen: opts.startFen
    };

    const updatedProfile = await saveMatchResult(
      {
        id: matchId,
        mode: opts.returnTab,
        opponent,
        result: opts.resultText,
        accuracy: userAcc,
        mistakes,
        blunders,
        date: new Date().toISOString(),
        timeControl: tcBucket,
        userColor: opts.userColor,
        outcome,
        playerRatingBefore: currentRating,
        playerRatingAfter: nextRating,
        opponentRating: oppEloNum,
        difficultyId: diffCfg?.id,
        ...telemetry,
        hasArchive: true
      },
      result.scenarios,
      {
        ratingUpdate: opts.userColor === 'both' ? undefined : { bucket: tcBucket, newRating: nextRating },
        botWinDifficulty: opts.returnTab === 'computer' && outcome === 'win' ? difficulty : undefined,
        gameArchive
      }
    );
    setProfile(updatedProfile);
    setAnalyzingPct(null);
    setReviewData({
      analysis: result,
      whiteName: opts.whiteName,
      blackName: opts.blackName,
      resultText: opts.resultText,
      userColor: opts.userColor,
      startFen: opts.startFen,
      returnTab: opts.returnTab
    });
    setActiveTab('review');
  };

  const handleOpenReviewForMatch = async (matchId: string, jumpToPly?: number) => {
    const archive = await fetchGameArchive(matchId);
    if (!archive) return;
    setReviewData({
      analysis: archive.analysis,
      whiteName: archive.whiteName,
      blackName: archive.blackName,
      resultText: archive.resultText,
      userColor: archive.userColor,
      startFen: archive.startFen,
      initialPly: jumpToPly,
      returnTab: 'stats'
    });
    setActiveTab('review');
  };

  const handleAuthSuccess = async (user: AuthUser) => {
    setAuthUser(user);
    setShowAuthModal(false);
    const refreshed = await fetchProfile();
    setProfile(refreshed);
  };

  const handleLogout = async () => {
    await logoutAccount();
    setAuthUser(null);
    const refreshed = await fetchProfile();
    setProfile(refreshed);
  };

  const activeDiff = getDifficulty(difficulty);
  const compName = isVariant
    ? `${activeVariantMeta.name} AI`
    : `${activeDiff.name} (${activeDiff.elo})`;
  const userName = authUser ? authUser.displayName : 'You';
  const whiteName = userColor === 'w' ? userName : compName;
  const blackName = userColor === 'b' ? userName : compName;

  const totalMistakesTracked = profile
    ? Object.values(profile.mistakeCounts).reduce((a, b) => a + b, 0)
    : 0;

  const material = useMemo(() => computeCapturedAndMaterial(currentFen), [currentFen]);

  // Group moves into pairs for Chess.com-style 2-column table
  const movePairs = useMemo(() => {
    const pairs: { num: number; w: string; b?: string }[] = [];
    for (let i = 0; i < activeMoves.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        w: activeMoves[i],
        b: activeMoves[i + 1]
      });
    }
    return pairs;
  }, [activeMoves]);

  const topColor = userColor === 'w' ? 'b' : 'w';
  const bottomColor = userColor;
  const topCaptured = topColor === 'w' ? material.capturedByWhite : material.capturedByBlack;
  const bottomCaptured = bottomColor === 'w' ? material.capturedByWhite : material.capturedByBlack;
  const topAdv = topColor === 'w' ? material.diff : -material.diff;
  const bottomAdv = bottomColor === 'w' ? material.diff : -material.diff;

  return (
    <div className="chesscom-shell">
      {/* Left Navigation Rail (Chess.com inspired) */}
      <aside className="left-rail">
        <div className="rail-top">
          <div className="rail-brand" onClick={() => setActiveTab('computer')}>
            <span className="brand-mark">♔</span>
            <div>
              <div className="brand-title">Shatranj</div>
              <div className="brand-tag">Chess Studio</div>
            </div>
          </div>

          <nav className="rail-nav">
            <button
              className={`rail-link ${activeTab === 'computer' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('computer');
                setPieceSet('classic');
              }}
            >
              <Swords size={18} />
              <span>Play</span>
            </button>
            <button
              className={`rail-link ${activeTab === 'variants' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('variants');
                setPieceSet('royal');
              }}
            >
              <Landmark size={18} />
              <span>Ancient Chess</span>
            </button>
            <button
              className={`rail-link ${activeTab === 'multiplayer' ? 'active' : ''}`}
              onClick={() => setActiveTab('multiplayer')}
            >
              <Users size={18} />
              <span>Online</span>
            </button>
            <button
              className={`rail-link ${activeTab === 'finals' ? 'active' : ''}`}
              onClick={() => setActiveTab('finals')}
            >
              <Crown size={18} />
              <span>World Finals</span>
            </button>
            <button
              className={`rail-link ${activeTab === 'trainer' ? 'active' : ''}`}
              onClick={() => {
                setTrainerMode('drills');
                setTrainerMotif(null);
                setActiveTab('trainer');
              }}
            >
              <Target size={18} />
              <span>Trainer</span>
              {totalMistakesTracked > 0 && (
                <span className="rail-badge">{totalMistakesTracked}</span>
              )}
            </button>
            <button
              className={`rail-link ${activeTab === 'stats' ? 'active' : ''}`}
              onClick={() => setActiveTab('stats')}
            >
              <BarChart3 size={18} />
              <span>Stats & Insights</span>
            </button>
            <button
              className="rail-link"
              onClick={() => setShowImportModal(true)}
            >
              <Download size={18} />
              <span>Import Games</span>
            </button>
          </nav>
        </div>

        <div className="rail-bottom">
          {/* Quick Board & Piece Theme Toggle */}
          <div className="appearance-wrap">
            <button
              className={`rail-link ${showAppearance ? 'active' : ''}`}
              onClick={() => setShowAppearance((s) => !s)}
            >
              <Palette size={18} />
              <span>Board & Pieces</span>
            </button>

            {showAppearance && (
              <div className="appearance-popover">
                <div className="pop-label">Piece Style</div>
                <div className="pop-row">
                  <button
                    className={`pop-chip ${pieceSet === 'classic' ? 'active' : ''}`}
                    onClick={() => setPieceSet('classic')}
                  >
                    Staunton
                  </button>
                  <button
                    className={`pop-chip ${pieceSet === 'royal' ? 'active' : ''}`}
                    onClick={() => setPieceSet('royal')}
                  >
                    Royal Literal
                  </button>
                </div>
                <div className="pop-label" style={{ marginTop: 10 }}>
                  Board Theme
                </div>
                <div className="theme-swatches">
                  {(
                    [
                      { id: 'green', label: 'Tournament', c1: '#eeeed2', c2: '#769656' },
                      { id: 'wood', label: 'Walnut', c1: '#e6cba8', c2: '#8b5a2b' },
                      { id: 'slate', label: 'Slate', c1: '#dee3e6', c2: '#6b7f94' },
                      { id: 'royal', label: 'Imperial', c1: '#f0e2c8', c2: '#7c2d12' }
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      className={`swatch-btn ${boardTheme === t.id ? 'active' : ''}`}
                      onClick={() => setBoardTheme(t.id)}
                      title={t.label}
                    >
                      <span className="swatch-half" style={{ background: t.c1 }} />
                      <span className="swatch-half" style={{ background: t.c2 }} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Account / Sign In Card */}
          {authUser ? (
            <div className="rail-account-card">
              <div className="account-avatar">{authUser.displayName[0]?.toUpperCase()}</div>
              <div className="account-info">
                <div className="account-name">{authUser.displayName}</div>
                <div className="account-sub">
                  @{authUser.username} • {profile?.matches.length || 0} games
                </div>
              </div>
              <button
                className="account-logout-btn"
                onClick={handleLogout}
                title="Sign Out"
              >
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <button className="rail-signin-btn" onClick={() => setShowAuthModal(true)}>
              <LogIn size={16} />
              <span>Sign In / Join</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="workspace">
        {analyzingPct !== null && (
          <div className="analyzing-overlay">
            <div className="analyzing-card">
              <Sparkles size={28} className="spin-slow" />
              <h3>Analyzing Your Match...</h3>
              <p className="muted-text">
                Stockfish is evaluating every move to highlight mistakes and build training scenarios.
              </p>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${analyzingPct}%` }} />
              </div>
              <span className="progress-pct">{analyzingPct}%</span>
            </div>
          </div>
        )}

        {(activeTab === 'computer' || activeTab === 'variants') && (
          <div className="cc-play-layout">
            {/* Board Stage */}
            <div className="board-stage">
              {/* Top Player Bar */}
              <div className="cc-player-bar">
                <div className="cc-player-left">
                  <div className={`cc-avatar ${topColor === 'w' ? 'av-w' : 'av-b'}`}>
                    {isVariant ? '🐘' : <Cpu size={16} />}
                  </div>
                  <div>
                    <div className="cc-player-name">
                      {topColor === 'w' ? whiteName : blackName}
                      {isVariant && (
                        <span
                          className="variant-pill"
                          style={{ borderColor: activeVariantMeta.badgeColor, color: activeVariantMeta.badgeColor }}
                        >
                          {activeVariantMeta.name}
                        </span>
                      )}
                    </div>
                    <div className="cc-captured-row">
                      {topCaptured.map((pt, i) => (
                        <span key={i} className="mini-cap-piece">
                          <ChessPieceSvg
                            type={pt}
                            color={topColor === 'w' ? 'b' : 'w'}
                            pieceSet={pieceSet}
                          />
                        </span>
                      ))}
                      {topAdv > 0 && <span className="mat-adv">+{topAdv}</span>}
                    </div>
                  </div>
                </div>
                <div className="cc-player-right">
                  {engineThinking && <span className="thinking-pill">Thinking...</span>}
                  {isTimedPlay && (
                    <span
                      className={`clock-pill ${
                        moves.length > 0 && currentTurn === topColor && !gameOverText ? 'active' : ''
                      } ${
                        (topColor === 'w' ? clocks.w : clocks.b) <= 30_000 ? 'low' : ''
                      }`}
                    >
                      {formatClock(topColor === 'w' ? clocks.w : clocks.b)}
                    </span>
                  )}
                </div>
              </div>

              {/* Board + Optional Eval Bar */}
              <div className="board-with-eval">
                {!isVariant && (
                  <EvalBar evalCp={evalCp} mateIn={mateIn} orientation={userColor} />
                )}
                <ChessBoard
                  fen={currentFen}
                  orientation={userColor}
                  interactive={!gameOverText && !engineThinking}
                  allowedColor={userColor}
                  lastMove={lastMove}
                  arrows={
                    hintMove
                      ? ([{ from: hintMove.from, to: hintMove.to, color: '#22c55e' }] as BoardArrow[])
                      : coachPromptOpen && coachFeedback?.valid && coachFeedback.from && coachFeedback.to
                      ? ([
                          {
                            from: coachFeedback.from,
                            to: coachFeedback.to,
                            color:
                              coachFeedback.quality === 'blunder' || coachFeedback.quality === 'mistake'
                                ? '#ef4444'
                                : coachFeedback.quality === 'inaccuracy'
                                ? '#f59e0b'
                                : '#22c55e'
                          }
                        ] as BoardArrow[])
                      : []
                  }
                  pieceSet={pieceSet}
                  boardTheme={boardTheme}
                  customLegalMoves={
                    isVariant
                      ? (sq) =>
                          getLegalVariantMoves(variantState, sq).map((m) => ({
                            to: m.to,
                            captured: Boolean(m.captured)
                          }))
                      : undefined
                  }
                  customInCheck={isVariant ? variantState.inCheck : undefined}
                  onMove={handleUserMove}
                  onSquareSelect={handleSquareSelect}
                />
              </div>

              {/* Bottom Player Bar */}
              <div className="cc-player-bar">
                <div className="cc-player-left">
                  <div className={`cc-avatar ${bottomColor === 'w' ? 'av-w' : 'av-b'}`}>
                    {userName[0]?.toUpperCase()}
                  </div>
                  <div>
                    <div className="cc-player-name">{bottomColor === 'w' ? whiteName : blackName}</div>
                    <div className="cc-captured-row">
                      {bottomCaptured.map((pt, i) => (
                        <span key={i} className="mini-cap-piece">
                          <ChessPieceSvg
                            type={pt}
                            color={bottomColor === 'w' ? 'b' : 'w'}
                            pieceSet={pieceSet}
                          />
                        </span>
                      ))}
                      {bottomAdv > 0 && <span className="mat-adv">+{bottomAdv}</span>}
                    </div>
                  </div>
                </div>
                <div className="cc-player-right">
                  {isTimedPlay && (
                    <span
                      className={`clock-pill ${
                        moves.length > 0 && currentTurn === bottomColor && !gameOverText ? 'active' : ''
                      } ${
                        (bottomColor === 'w' ? clocks.w : clocks.b) <= 30_000 ? 'low' : ''
                      }`}
                    >
                      {formatClock(bottomColor === 'w' ? clocks.w : clocks.b)}
                    </span>
                  )}
                  <span className={`turn-pill ${gameOverText ? 'over' : currentTurn === userColor ? 'yours' : ''}`}>
                    {gameOverText
                      ? gameOverText
                      : currentTurn === userColor
                      ? 'Your Turn'
                      : 'Opponent Turn'}
                  </span>
                </div>
              </div>
            </div>

            {/* Contextual Right Sidebar */}
            <aside className="cc-right-panel">
              {activeTab === 'computer' ? (
                !playStarted && moves.length === 0 ? (
                  <div className="cc-panel-body">
                    <div className="play-simple-header">
                      <h3>Play Chess</h3>
                      <p className="muted-text" style={{ margin: 0, fontSize: 12 }}>
                        Pick a time control and start playing, or move a piece on the board.
                      </p>
                    </div>

                    <div className="setup-section">
                      <div className="setup-label">Time Control</div>
                      <div className="tc-grid">
                        {PLAY_TIME_CONTROLS.map((tc) => {
                          const Icon =
                            tc.id === 'blitz'
                              ? Zap
                              : tc.id === 'rapid'
                              ? Timer
                              : tc.id === 'untimed'
                              ? InfinityIcon
                              : Clock;
                          return (
                            <button
                              key={tc.id}
                              className={`tc-card ${timeControlId === tc.id ? 'active' : ''}`}
                              onClick={() => handleSelectTimeControl(tc.id)}
                            >
                              <div className="tc-card-top">
                                <Icon size={15} />
                                <span className="tc-name">{tc.label}</span>
                              </div>
                              <span className="tc-sub">{tc.sub}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="setup-section">
                      <div className="setup-label">Strength</div>
                      <div className="difficulty-pills">
                        {DIFFICULTIES.map((d) => (
                          <button
                            key={d.id}
                            className={`diff-pill ${difficulty === d.id ? 'active' : ''}`}
                            onClick={() => setDifficulty(d.id)}
                          >
                            <span>{d.name}</span>
                            <span style={{ color: d.badgeColor, fontSize: 11 }}>{d.elo}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="setup-section">
                      <div className="setup-label">Play As</div>
                      <div className="pill-group" style={{ width: '100%' }}>
                        <button
                          className={`pill-btn ${userColor === 'w' ? 'active' : ''}`}
                          style={{ flex: 1 }}
                          onClick={() => setUserColor('w')}
                        >
                          ⬜ White
                        </button>
                        <button
                          className={`pill-btn ${userColor === 'b' ? 'active' : ''}`}
                          style={{ flex: 1 }}
                          onClick={() => setUserColor('b')}
                        >
                          ⬛ Black
                        </button>
                      </div>
                    </div>

                    <div className="coach-toggle-row">
                      <div className="coach-toggle-info">
                        <MessageSquare size={15} />
                        <div>
                          <div className="coach-toggle-title">30s Move Coach</div>
                          <div className="coach-toggle-sub">Ask &amp; review your next move after 30s</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={coachPromptEnabled}
                        className={`coach-switch ${coachPromptEnabled ? 'on' : 'off'}`}
                        onClick={() => handleToggleCoachPrompt(!coachPromptEnabled)}
                      >
                        <span className="coach-switch-knob" />
                      </button>
                    </div>

                    <button
                      className="btn-primary start-game-cta"
                      onClick={() => startNewComputerGame(userColor, difficulty, 'standard', timeControlId)}
                    >
                      <Swords size={16} /> Play {activeTc.label}
                    </button>
                  </div>
                ) : (
                  <div className="cc-panel-body">
                    <div className="play-active-bar">
                      <span className="play-mode-badge">
                        {activeTc.label} ({activeTc.sub}) • {activeDiff.name}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <button
                          type="button"
                          className={`coach-pill-toggle ${coachPromptEnabled ? 'on' : 'off'}`}
                          onClick={() => handleToggleCoachPrompt(!coachPromptEnabled)}
                          title={
                            coachPromptEnabled
                              ? '30s Move Coach is ON (click to turn off)'
                              : '30s Move Coach is OFF (click to turn on)'
                          }
                          aria-pressed={coachPromptEnabled}
                        >
                          {coachPromptEnabled ? <MessageSquare size={12} /> : <BellOff size={12} />}
                          <span>Coach: {coachPromptEnabled ? 'On' : 'Off'}</span>
                        </button>
                        <button
                          className="btn-ghost"
                          style={{ padding: '4px 9px', fontSize: 12 }}
                          onClick={() => {
                            if (moves.length === 0) setPlayStarted(false);
                            else startNewComputerGame(userColor, difficulty, 'standard', timeControlId);
                            setPlayStarted(false);
                          }}
                        >
                          Options
                        </button>
                      </div>
                    </div>

                    <ThinkingCoachCard
                      open={coachPromptOpen && !gameOverText && !resigned && currentTurn === userColor}
                      evaluating={coachEvaluating}
                      moveInput={coachMoveInput}
                      feedback={coachFeedback}
                      selectionNotice={boardSelectionNotice}
                      onMoveInputChange={setCoachMoveInput}
                      onSubmitMove={handleCoachMoveSubmit}
                      onPlayMove={(from, to, promo) => {
                        handleUserMove(from, to, promo);
                      }}
                      onDismissForTurn={() => {
                        setCoachPromptOpen(false);
                        setCoachDismissedForPly(moves.length);
                      }}
                      onDisableForever={() => handleToggleCoachPrompt(false)}
                    />

                    {!coachPromptOpen && boardSelectionNotice && (
                      <div className={`tcc-selection-notice ${boardSelectionNotice.kind}`}>
                        {boardSelectionNotice.text}
                      </div>
                    )}

                    <div className="cc-moves-box">
                      {movePairs.length === 0 ? (
                        <div className="cc-moves-empty">
                          Make your first move on the board to begin!
                        </div>
                      ) : (
                        <table className="cc-moves-table">
                          <tbody>
                            {movePairs.map((pair) => (
                              <tr key={pair.num}>
                                <td className="move-num">{pair.num}.</td>
                                <td className="move-cell">{pair.w}</td>
                                <td className="move-cell">{pair.b || ''}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>

                    <div className="cc-actions-bar">
                      <button
                        className="btn-primary"
                        onClick={() => startNewComputerGame(userColor, difficulty, 'standard', timeControlId)}
                      >
                        <RotateCcw size={15} /> New Game
                      </button>
                      {!gameOverText && (
                        <button
                          className={`btn-ghost ${hintMove ? 'active' : ''}`}
                          onClick={handleGetHint}
                          disabled={engineThinking || hintLoading || currentTurn !== userColor}
                          title="Show best possible move"
                        >
                          <Lightbulb size={15} /> {hintLoading ? '...' : 'Hint'}
                        </button>
                      )}
                      <button
                        className="btn-ghost"
                        onClick={handleUndo}
                        disabled={engineThinking || activeMoves.length === 0 || resigned}
                        title="Undo move"
                      >
                        <Undo2 size={15} />
                      </button>
                      <button
                        className="btn-ghost"
                        onClick={() => setUserColor((c) => (c === 'w' ? 'b' : 'w'))}
                        title="Flip board"
                      >
                        <FlipVertical2 size={15} />
                      </button>
                      {!gameOverText && activeMoves.length > 0 && (
                        <button
                          className="btn-danger-ghost"
                          onClick={() => setResigned(true)}
                          title="Resign"
                        >
                          <Flag size={15} />
                        </button>
                      )}
                    </div>

                    {hintMove && !gameOverText && (
                      <div className="hint-banner">
                        <Lightbulb size={15} />
                        <span>
                          Best move: <strong>{hintMove.san}</strong>
                          {hintMove.mateIn !== undefined && hintMove.mateIn !== null
                            ? ` (Mate in ${Math.abs(hintMove.mateIn)})`
                            : hintMove.evalCp !== undefined
                            ? ` (${hintMove.evalCp >= 0 ? '+' : ''}${(hintMove.evalCp / 100).toFixed(1)})`
                            : ''}
                        </span>
                      </div>
                    )}

                    {(gameOverText || moves.length >= 4) && (
                      <button
                        className="btn-review-cta"
                        onClick={() =>
                          triggerReview({
                            moves,
                            whiteName,
                            blackName,
                            resultText: gameOverText || 'In Progress Review',
                            userColor,
                            returnTab: 'computer'
                          })
                        }
                      >
                        <Sparkles size={16} />
                        {gameOverText ? 'Review Match & Find Mistakes' : 'Analyze Current Game'}
                      </button>
                    )}
                  </div>
                )
              ) : (
                <>
                  <div className="cc-panel-tabs">
                    <button
                      className={`cc-panel-tab ${sideTab === 'game' ? 'active' : ''}`}
                      onClick={() => setSideTab('game')}
                    >
                      <BookOpen size={15} /> Game
                    </button>
                    <button
                      className={`cc-panel-tab ${sideTab === 'setup' ? 'active' : ''}`}
                      onClick={() => setSideTab('setup')}
                    >
                      <SlidersHorizontal size={15} /> Ancient Formats
                    </button>
                  </div>

                  {sideTab === 'game' ? (
                    <div className="cc-panel-body">
                      <div className="variant-info-banner">
                        <div className="vib-head">
                          <strong>{activeVariantMeta.name}</strong>
                          <span className="vib-era">{activeVariantMeta.era}</span>
                        </div>
                        <p className="vib-desc">{activeVariantMeta.description}</p>
                        <div className="vib-pieces-grid">
                          {(['k', 'b', 'q', 'n', 'r', 'p'] as const).map((pt) => (
                            <div key={pt} className="vib-piece-item" title={activeVariantMeta.pieceNames[pt].move}>
                              <div className="vib-piece-icon">
                                <ChessPieceSvg type={pt} color="w" pieceSet={pieceSet} />
                              </div>
                              <div>
                                <div className="vib-piece-name">{activeVariantMeta.pieceNames[pt].name}</div>
                                <div className="vib-piece-move">{activeVariantMeta.pieceNames[pt].move}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="cc-moves-box">
                        {movePairs.length === 0 ? (
                          <div className="cc-moves-empty">
                            Make a move on the board, or switch to <strong>Ancient Formats</strong> to pick Chaturanga, Shatranj, Makruk, or Grand Elephant!
                          </div>
                        ) : (
                          <table className="cc-moves-table">
                            <tbody>
                              {movePairs.map((pair) => (
                                <tr key={pair.num}>
                                  <td className="move-num">{pair.num}.</td>
                                  <td className="move-cell">{pair.w}</td>
                                  <td className="move-cell">{pair.b || ''}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>

                      <div className="cc-actions-bar">
                        <button
                          className="btn-primary"
                          onClick={() => startNewComputerGame(userColor, difficulty, ancientVariantId)}
                        >
                          <RotateCcw size={15} /> New Game
                        </button>
                        {!gameOverText && (
                          <button
                            className={`btn-ghost ${hintMove ? 'active' : ''}`}
                            onClick={handleGetHint}
                            disabled={engineThinking || hintLoading || currentTurn !== userColor}
                            title="Show best possible move"
                          >
                            <Lightbulb size={15} /> {hintLoading ? '...' : 'Hint'}
                          </button>
                        )}
                        <button
                          className="btn-ghost"
                          onClick={handleUndo}
                          disabled={engineThinking || activeMoves.length === 0 || resigned}
                          title="Undo move"
                        >
                          <Undo2 size={15} />
                        </button>
                        <button
                          className="btn-ghost"
                          onClick={() => setUserColor((c) => (c === 'w' ? 'b' : 'w'))}
                          title="Flip board"
                        >
                          <FlipVertical2 size={15} />
                        </button>
                        {!gameOverText && activeMoves.length > 0 && (
                          <button
                            className="btn-danger-ghost"
                            onClick={() => setResigned(true)}
                            title="Resign"
                          >
                            <Flag size={15} />
                          </button>
                        )}
                      </div>

                      {hintMove && !gameOverText && (
                        <div className="hint-banner">
                          <Lightbulb size={15} />
                          <span>
                            Best move: <strong>{hintMove.san}</strong>
                          </span>
                        </div>
                      )}

                      <button
                        className="cc-switch-variant-link"
                        onClick={() => setSideTab('setup')}
                      >
                        <span>Switch Ancient Chess Format & Bot Level</span>
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  ) : (
                    <div className="cc-panel-body">
                      <div className="setup-section">
                        <div className="setup-label">Select Ancient Format</div>
                        <div className="variant-list">
                          {ANCIENT_VARIANTS.map((v) => (
                            <button
                              key={v.id}
                              className={`variant-card ${ancientVariantId === v.id ? 'active' : ''}`}
                              onClick={() => {
                                const vid = v.id as Exclude<VariantId, 'standard'>;
                                setAncientVariantId(vid);
                                setVariantState(createInitialVariantState(vid));
                                setVariantHistory([]);
                                setLastMove(null);
                                setResigned(false);
                                setHintMove(null);
                                setPieceSet('royal');
                              }}
                            >
                              <div className="vc-top">
                                <span className="vc-name">{v.name}</span>
                                <span className="vc-era" style={{ color: v.badgeColor }}>
                                  {v.era}
                                </span>
                              </div>
                              <div className="vc-tag">{v.tagline}</div>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="setup-section">
                        <div className="setup-label">Engine Strength</div>
                        <div className="difficulty-pills">
                          {DIFFICULTIES.map((d) => (
                            <button
                              key={d.id}
                              className={`diff-pill ${difficulty === d.id ? 'active' : ''}`}
                              onClick={() => setDifficulty(d.id)}
                            >
                              <span>{d.name}</span>
                              <span style={{ color: d.badgeColor, fontSize: 11 }}>{d.elo}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="setup-section">
                        <div className="setup-label">Play As</div>
                        <div className="pill-group" style={{ width: '100%' }}>
                          <button
                            className={`pill-btn ${userColor === 'w' ? 'active' : ''}`}
                            style={{ flex: 1 }}
                            onClick={() => setUserColor('w')}
                          >
                            ⬜ White
                          </button>
                          <button
                            className={`pill-btn ${userColor === 'b' ? 'active' : ''}`}
                            style={{ flex: 1 }}
                            onClick={() => setUserColor('b')}
                          >
                            ⬛ Black
                          </button>
                        </div>
                      </div>

                      <button
                        className="btn-primary start-game-cta"
                        onClick={() => startNewComputerGame(userColor, difficulty, ancientVariantId)}
                      >
                        <Swords size={16} /> Start {activeVariantMeta.name} Match
                      </button>
                    </div>
                  )}
                </>
              )}
            </aside>
          </div>
        )}

        {activeTab === 'multiplayer' && (
          <MultiplayerView
            pieceSet={pieceSet}
            boardTheme={boardTheme}
            initialRoomCode={initialRoomCode}
            onReviewGame={(opts) => triggerReview({ ...opts, returnTab: 'multiplayer' })}
          />
        )}

        {activeTab === 'finals' && (
          <WorldFinalsView
            pieceSet={pieceSet}
            boardTheme={boardTheme}
            initialFinalId={initialFinal.id}
            initialPly={initialFinal.ply}
            onReviewGame={(opts) => triggerReview({ ...opts, returnTab: 'finals' })}
          />
        )}

        {activeTab === 'trainer' && profile && (
          <TrainerView
            profile={profile}
            onProfileUpdate={setProfile}
            pieceSet={pieceSet}
            boardTheme={boardTheme}
            initialCustomScenario={customScenario}
            initialMode={trainerMode}
            initialMotifFilter={trainerMotif}
            onOpenImport={() => setShowImportModal(true)}
          />
        )}

        {activeTab === 'stats' && profile && (
          <StatsView
            profile={profile}
            authUser={authUser}
            playerName={getPlayerName()}
            pieceSet={pieceSet}
            boardTheme={boardTheme}
            onOpenReviewForMatch={handleOpenReviewForMatch}
            onPracticeMotif={(motif) => {
              setTrainerMode('drills');
              setTrainerMotif(motif || null);
              setActiveTab('trainer');
            }}
            onOpenImport={() => setShowImportModal(true)}
            onOpenLessons={() => {
              setTrainerMode('lessons');
              setActiveTab('trainer');
            }}
            onPlayComputer={() => setActiveTab('computer')}
          />
        )}

        {activeTab === 'review' && reviewData && (
          <ReviewView
            analysis={reviewData.analysis}
            whiteName={reviewData.whiteName}
            blackName={reviewData.blackName}
            resultText={reviewData.resultText}
            userColor={reviewData.userColor}
            startFen={reviewData.startFen}
            initialPly={reviewData.initialPly}
            pieceSet={pieceSet}
            boardTheme={boardTheme}
            onBack={() => setActiveTab(reviewData.returnTab)}
            onPracticeScenario={(fen, bestUci, bestSan, playedSan) => {
              setCustomScenario({ fen, bestUci, bestSan, playedSan });
              setActiveTab('trainer');
            }}
            onPlayOutPosition={(fen, pColor) => {
              thinkingRef.current = false;
              setEngineThinking(false);
              setUserColor(pColor);
              setTimeControlId('untimed');
              setClocks({ w: 0, b: 0 });
              setFlaggedWinner(null);
              setPlayStarted(true);
              setChess(new Chess(fen));
              setMoves([]);
              setLastMove(null);
              setEvalCp(0);
              setMateIn(null);
              setResigned(false);
              setSideTab('game');
              setActiveTab('computer');
            }}
          />
        )}
      </main>

      {showAuthModal && (
        <AuthModal onClose={() => setShowAuthModal(false)} onSuccess={handleAuthSuccess} />
      )}
      {showImportModal && (
        <ImportModal
          onClose={() => setShowImportModal(false)}
          onAnalyzeImported={(parsed) => {
            setShowImportModal(false);
            triggerReview({
              ...parsed,
              returnTab: 'trainer'
            });
          }}
        />
      )}
    </div>
  );
}

export default App;
