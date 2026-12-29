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
  Lightbulb
} from 'lucide-react';
import { ChessBoard, BoardThemeId, BoardArrow } from './components/ChessBoard';
import { PieceSetId, ChessPieceSvg } from './components/ChessPieceSvg';
import { EvalBar } from './components/EvalBar';
import { ReviewView } from './components/ReviewView';
import { TrainerView } from './components/TrainerView';
import { WorldFinalsView } from './components/WorldFinalsView';
import { MultiplayerView } from './components/MultiplayerView';
import { AuthModal } from './components/AuthModal';
import { ImportModal } from './components/ImportModal';
import { DIFFICULTIES, DifficultyId, getDifficulty } from './engine/difficulties';
import { stockfish, uciToSan } from './engine/stockfishService';
import { analyzeGame, GameAnalysisResult } from './engine/gameAnalyzer';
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
import { fetchProfile, PlayerProfile, saveMatchResult } from './services/profileService';
import { AuthUser, getStoredUser, logoutAccount, verifySession } from './services/authService';
import { playChessSound } from './utils/sound';

type TabId = 'computer' | 'multiplayer' | 'finals' | 'trainer' | 'review';
type SidePanelTab = 'game' | 'setup';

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

  // Auth state
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => getStoredUser());
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Appearance state
  const [pieceSet, setPieceSet] = useState<PieceSetId>('classic');
  const [boardTheme, setBoardTheme] = useState<BoardThemeId>('green');
  const [showAppearance, setShowAppearance] = useState(false);

  // Play vs Computer / Variant state
  const [variantId, setVariantId] = useState<VariantId>('standard');
  const [difficulty, setDifficulty] = useState<DifficultyId>('medium');
  const [userColor, setUserColor] = useState<'w' | 'b'>('w');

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

  // Review state
  const [analyzingPct, setAnalyzingPct] = useState<number | null>(null);
  const [reviewData, setReviewData] = useState<{
    analysis: GameAnalysisResult;
    whiteName: string;
    blackName: string;
    resultText: string;
    userColor: 'w' | 'b' | 'both';
    startFen?: string;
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

  const isVariant = variantId !== 'standard';
  const activeVariantMeta = getVariantMeta(variantId);

  const currentFen = useMemo(() => {
    return isVariant ? variantStateToFen(variantState) : chess.fen();
  }, [isVariant, variantState, chess]);

  const activeMoves = isVariant ? variantState.moves : moves;
  const currentTurn = isVariant ? variantState.turn : chess.turn();

  const gameOverText = useMemo(() => {
    if (resigned) {
      return userColor === 'w' ? 'Black wins by Resignation' : 'White wins by Resignation';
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
  }, [chess, resigned, userColor, isVariant, variantState]);

  // Computer move loop (Standard Stockfish OR Variant AI)
  useEffect(() => {
    if (activeTab !== 'computer') return;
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
    newVariant: VariantId = variantId
  ) => {
    thinkingRef.current = false;
    setEngineThinking(false);
    setUserColor(newColor);
    setDifficulty(newDiff);
    setVariantId(newVariant);
    if (newVariant === 'standard') {
      setChess(new Chess());
      setMoves([]);
    } else {
      setVariantState(createInitialVariantState(newVariant));
      setVariantHistory([]);
      setPieceSet('royal');
    }
    setLastMove(null);
    setEvalCp(0);
    setMateIn(null);
    setResigned(false);
    setHintMove(null);
    setSideTab('game');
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
    return true;
  };

  const handleUndo = () => {
    if (engineThinking || activeMoves.length === 0 || resigned) return;
    setHintMove(null);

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

    const updatedProfile = await saveMatchResult(
      {
        id: `match_${Date.now()}`,
        mode: opts.returnTab,
        opponent,
        result: opts.resultText,
        accuracy: userAcc,
        mistakes,
        blunders,
        date: new Date().toISOString()
      },
      result.scenarios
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
              onClick={() => setActiveTab('computer')}
            >
              <Swords size={18} />
              <span>Play</span>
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
              onClick={() => setActiveTab('trainer')}
            >
              <Target size={18} />
              <span>Trainer</span>
              {totalMistakesTracked > 0 && (
                <span className="rail-badge">{totalMistakesTracked}</span>
              )}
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

        {activeTab === 'computer' && (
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
                  <SlidersHorizontal size={15} /> Mode & Variants
                </button>
              </div>

              {sideTab === 'game' ? (
                <div className="cc-panel-body">
                  {isVariant && (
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
                  )}

                  {/* 2-Column Move Table (Chess.com style) */}
                  <div className="cc-moves-box">
                    {movePairs.length === 0 ? (
                      <div className="cc-moves-empty">
                        Make a move on the board, or switch to <strong>Mode & Variants</strong> to play Chaturanga, Shatranj, Makruk, or Grand Elephant!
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

                  {/* Quick Actions */}
                  <div className="cc-actions-bar">
                    <button
                      className="btn-primary"
                      onClick={() => startNewComputerGame(userColor, difficulty, variantId)}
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

                  {!isVariant && (gameOverText || moves.length >= 4) && (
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

                  <button
                    className="cc-switch-variant-link"
                    onClick={() => setSideTab('setup')}
                  >
                    <span>Try Historical Elephant Variants & Bot Levels</span>
                    <ChevronRight size={15} />
                  </button>
                </div>
              ) : (
                <div className="cc-panel-body">
                  <div className="setup-section">
                    <div className="setup-label">Select Game Version</div>
                    <div className="variant-list">
                      {VARIANTS.map((v) => (
                        <button
                          key={v.id}
                          className={`variant-card ${variantId === v.id ? 'active' : ''}`}
                          onClick={() => {
                            setVariantId(v.id);
                            if (v.id !== 'standard') setPieceSet('royal');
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
                    onClick={() => startNewComputerGame(userColor, difficulty, variantId)}
                  >
                    <Swords size={16} /> Start {activeVariantMeta.name} Match
                  </button>
                </div>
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
            onOpenImport={() => setShowImportModal(true)}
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
              setVariantId('standard');
              setUserColor(pColor);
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
