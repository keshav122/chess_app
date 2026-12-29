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
  FlipVertical2
} from 'lucide-react';
import { ChessBoard } from './components/ChessBoard';
import { EvalBar } from './components/EvalBar';
import { ReviewView } from './components/ReviewView';
import { TrainerView } from './components/TrainerView';
import { WorldFinalsView } from './components/WorldFinalsView';
import { MultiplayerView } from './components/MultiplayerView';
import { DIFFICULTIES, DifficultyId, getDifficulty } from './engine/difficulties';
import { stockfish } from './engine/stockfishService';
import { analyzeGame, GameAnalysisResult } from './engine/gameAnalyzer';
import { fetchProfile, PlayerProfile, saveMatchResult } from './services/profileService';
import { playChessSound } from './utils/sound';

type TabId = 'computer' | 'multiplayer' | 'finals' | 'trainer' | 'review';

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('computer');
  const [profile, setProfile] = useState<PlayerProfile | null>(null);

  // Play vs Computer state
  const [difficulty, setDifficulty] = useState<DifficultyId>('medium');
  const [userColor, setUserColor] = useState<'w' | 'b'>('w');
  const [chess, setChess] = useState<Chess>(() => new Chess());
  const [moves, setMoves] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [evalCp, setEvalCp] = useState<number>(0);
  const [mateIn, setMateIn] = useState<number | null>(null);
  const [engineThinking, setEngineThinking] = useState(false);
  const [resigned, setResigned] = useState(false);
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
    fetchProfile().then(setProfile);
  }, []);

  const gameOverText = useMemo(() => {
    if (resigned) {
      return userColor === 'w' ? 'Black wins by Resignation' : 'White wins by Resignation';
    }
    if (!chess.isGameOver()) return null;
    if (chess.isCheckmate()) {
      return chess.turn() === 'w' ? 'Black wins by Checkmate' : 'White wins by Checkmate';
    }
    if (chess.isStalemate()) return 'Draw by Stalemate';
    if (chess.isThreefoldRepetition()) return 'Draw by Repetition';
    if (chess.isInsufficientMaterial()) return 'Draw by Insufficient Material';
    return 'Game Drawn';
  }, [chess, resigned, userColor]);

  // Computer move loop
  useEffect(() => {
    if (activeTab !== 'computer') return;
    if (resigned || chess.isGameOver()) return;
    if (chess.turn() === userColor) return;
    if (thinkingRef.current) return;

    thinkingRef.current = true;
    setEngineThinking(true);

    const runEngine = async () => {
      await new Promise((r) => setTimeout(r, 140));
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
  }, [activeTab, chess, userColor, difficulty, resigned]);

  const startNewComputerGame = (newColor: 'w' | 'b' = userColor, newDiff: DifficultyId = difficulty) => {
    thinkingRef.current = false;
    setEngineThinking(false);
    setUserColor(newColor);
    setDifficulty(newDiff);
    setChess(new Chess());
    setMoves([]);
    setLastMove(null);
    setEvalCp(0);
    setMateIn(null);
    setResigned(false);
  };

  const handleUserMove = (from: string, to: string, promotion?: string) => {
    if (resigned || chess.isGameOver() || engineThinking) return false;
    if (chess.turn() !== userColor) return false;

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
    if (engineThinking || moves.length === 0 || resigned) return;
    // Undo back to user's last turn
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
      (pct) => setAnalyzingPct(pct)
    );

    const userAcc =
      opts.userColor === 'b' ? result.blackAccuracy : result.whiteAccuracy;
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

  const activeDiff = getDifficulty(difficulty);
  const compName = `${activeDiff.name} Bot (${activeDiff.elo})`;
  const whiteName = userColor === 'w' ? 'You' : compName;
  const blackName = userColor === 'b' ? 'You' : compName;

  const totalMistakesTracked = profile
    ? Object.values(profile.mistakeCounts).reduce((a, b) => a + b, 0)
    : 0;

  return (
    <div className="app-shell">
      <header className="top-nav">
        <div className="brand">
          <span className="brand-icon">♔</span>
          <div>
            <div className="brand-name">AnanSen Chess</div>
            <div className="brand-sub">Play • Review • Master</div>
          </div>
        </div>

        <nav className="nav-tabs">
          <button
            className={`nav-tab ${activeTab === 'computer' ? 'active' : ''}`}
            onClick={() => setActiveTab('computer')}
          >
            <Cpu size={16} /> vs Computer
          </button>
          <button
            className={`nav-tab ${activeTab === 'multiplayer' ? 'active' : ''}`}
            onClick={() => setActiveTab('multiplayer')}
          >
            <Users size={16} /> Online Match
          </button>
          <button
            className={`nav-tab ${activeTab === 'finals' ? 'active' : ''}`}
            onClick={() => setActiveTab('finals')}
          >
            <Crown size={16} /> World Finals
          </button>
          <button
            className={`nav-tab ${activeTab === 'trainer' ? 'active' : ''}`}
            onClick={() => setActiveTab('trainer')}
          >
            <Target size={16} /> Mistake Trainer
            {totalMistakesTracked > 0 && <span className="nav-badge">{totalMistakesTracked}</span>}
          </button>
        </nav>
      </header>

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

      <main className="main-content">
        {activeTab === 'computer' && (
          <div className="play-layout">
            <div className="play-board-col">
              <div className="player-banner">
                <span>{userColor === 'w' ? `⬛ ${blackName}` : `⬜ ${whiteName}`}</span>
                {engineThinking && <span className="thinking-pill">Thinking...</span>}
              </div>

              <div className="board-with-eval">
                <EvalBar evalCp={evalCp} mateIn={mateIn} orientation={userColor} />
                <ChessBoard
                  fen={chess.fen()}
                  orientation={userColor}
                  interactive={!gameOverText && !engineThinking}
                  allowedColor={userColor}
                  lastMove={lastMove}
                  onMove={handleUserMove}
                />
              </div>

              <div className="player-banner">
                <span>{userColor === 'w' ? `⬜ ${whiteName}` : `⬛ ${blackName}`}</span>
                <span className="turn-pill">
                  {gameOverText
                    ? gameOverText
                    : chess.turn() === userColor
                    ? 'Your Turn'
                    : `${activeDiff.name}'s Turn`}
                </span>
              </div>
            </div>

            <div className="play-side-col">
              <div className="panel-card">
                <h3 className="panel-title">
                  <Cpu size={18} /> Choose Difficulty
                </h3>
                <div className="difficulty-grid">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d.id}
                      className={`diff-card ${difficulty === d.id ? 'active' : ''}`}
                      onClick={() => setDifficulty(d.id)}
                    >
                      <div className="diff-top">
                        <span className="diff-name">{d.name}</span>
                        <span className="diff-elo" style={{ color: d.badgeColor }}>
                          {d.elo}
                        </span>
                      </div>
                      <div className="diff-tag">{d.tagline}</div>
                    </button>
                  ))}
                </div>

                <div className="side-picker-row">
                  <span className="field-label" style={{ margin: 0 }}>Play as:</span>
                  <div className="pill-group">
                    <button
                      className={`pill-btn ${userColor === 'w' ? 'active' : ''}`}
                      onClick={() => startNewComputerGame('w', difficulty)}
                    >
                      ⬜ White
                    </button>
                    <button
                      className={`pill-btn ${userColor === 'b' ? 'active' : ''}`}
                      onClick={() => startNewComputerGame('b', difficulty)}
                    >
                      ⬛ Black
                    </button>
                  </div>
                </div>

                <div className="game-controls-row">
                  <button
                    className="btn-primary"
                    onClick={() => startNewComputerGame(userColor, difficulty)}
                  >
                    <RotateCcw size={15} /> New Match
                  </button>
                  <button
                    className="btn-ghost"
                    onClick={handleUndo}
                    disabled={engineThinking || moves.length === 0 || Boolean(gameOverText)}
                  >
                    <Undo2 size={15} /> Undo
                  </button>
                  <button
                    className="btn-ghost"
                    onClick={() => setUserColor((c) => (c === 'w' ? 'b' : 'w'))}
                    title="Flip side"
                  >
                    <FlipVertical2 size={15} />
                  </button>
                  {!gameOverText && moves.length > 0 && (
                    <button className="btn-danger-ghost" onClick={() => setResigned(true)}>
                      <Flag size={15} /> Resign
                    </button>
                  )}
                </div>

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

              <div className="panel-card moves-panel">
                <h4 className="panel-subtitle">Move History</h4>
                <div className="moves-text-list">
                  {moves.length === 0 ? (
                    <span className="muted-text">Make a move on the board to begin!</span>
                  ) : (
                    moves.map((m, i) => (
                      <span key={i} className="move-token">
                        {i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}
                        {m}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'multiplayer' && (
          <MultiplayerView
            onReviewGame={(opts) => triggerReview({ ...opts, returnTab: 'multiplayer' })}
          />
        )}

        {activeTab === 'finals' && (
          <WorldFinalsView
            onReviewGame={(opts) => triggerReview({ ...opts, returnTab: 'finals' })}
          />
        )}

        {activeTab === 'trainer' && profile && (
          <TrainerView
            profile={profile}
            onProfileUpdate={setProfile}
            initialCustomScenario={customScenario}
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
            onBack={() => setActiveTab(reviewData.returnTab)}
            onPracticeScenario={(fen, bestUci, bestSan, playedSan) => {
              setCustomScenario({ fen, bestUci, bestSan, playedSan });
              setActiveTab('trainer');
            }}
          />
        )}
      </main>
    </div>
  );
}

export default App;
