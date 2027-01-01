import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Chess } from 'chess.js';
import {
  Target,
  CheckCircle2,
  XCircle,
  Lightbulb,
  RotateCcw,
  Award,
  Swords,
  Share2,
  Download,
  Flame,
  BookOpen,
  Compass
} from 'lucide-react';
import { ChessBoard, BoardArrow, BoardThemeId } from './ChessBoard';
import { PieceSetId } from './ChessPieceSvg';
import { LessonsPanel } from './LessonsPanel';
import { OpeningExplorerPanel } from './OpeningExplorerPanel';
import { CATEGORY_LABELS, MistakeCategory, MistakeScenario } from '../engine/gameAnalyzer';
import { PlayerProfile, recordScenarioAttempt } from '../services/profileService';
import { STARTER_SCENARIOS } from '../data/curatedScenarios';
import { stockfish } from '../engine/stockfishService';
import { playChessSound } from '../utils/sound';

function isScenarioDue(sc: MistakeScenario, nowMs: number): boolean {
  if (!sc.nextReviewAt) return true;
  const t = Date.parse(sc.nextReviewAt);
  return Number.isNaN(t) || t <= nowMs;
}

interface TrainerViewProps {
  profile: PlayerProfile;
  onProfileUpdate: (p: PlayerProfile) => void;
  pieceSet?: PieceSetId;
  boardTheme?: BoardThemeId;
  initialCustomScenario?: {
    fen: string;
    bestUci: string;
    bestSan: string;
    playedSan: string;
  } | null;
  initialMode?: 'drills' | 'lessons' | 'explorer';
  initialMotifFilter?: string | null;
  onOpenImport?: () => void;
}

export const TrainerView: React.FC<TrainerViewProps> = ({
  profile,
  onProfileUpdate,
  pieceSet = 'classic',
  boardTheme = 'green',
  initialCustomScenario,
  initialMode = 'drills',
  initialMotifFilter = null,
  onOpenImport
}) => {
  const [trainerMode, setTrainerMode] = useState<'drills' | 'lessons' | 'explorer'>(initialMode);
  const [motifFilter, setMotifFilter] = useState<string | null>(initialMotifFilter);
  const [filterMode, setFilterMode] = useState<'due' | 'all'>('all');

  useEffect(() => {
    setTrainerMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setMotifFilter(initialMotifFilter);
  }, [initialMotifFilter]);

  const allScenarios: MistakeScenario[] = useMemo(() => {
    const list = [...profile.scenarios];
    if (initialCustomScenario) {
      list.unshift({
        id: 'custom_retry',
        fen: initialCustomScenario.fen,
        playerColor: initialCustomScenario.fen.split(' ')[1] === 'b' ? 'b' : 'w',
        playedMoveSan: initialCustomScenario.playedSan,
        playedMoveUci: '',
        bestMoveSan: initialCustomScenario.bestSan,
        bestMoveUci: initialCustomScenario.bestUci,
        category: 'missed_tactic',
        explanation: `In your game you played ${initialCustomScenario.playedSan}. Find the best move (${initialCustomScenario.bestSan})!`,
        evalLoss: 150,
        opponent: 'Shared / Recent Match'
      });
    }
    for (const st of STARTER_SCENARIOS) {
      if (!list.some((s) => s.id === st.id)) {
        list.push(st);
      }
    }
    return list;
  }, [profile.scenarios, initialCustomScenario]);

  const nowMs = Date.now();
  const dueScenarios = useMemo(
    () => allScenarios.filter((s) => isScenarioDue(s, nowMs)),
    [allScenarios, nowMs]
  );

  const visibleScenarios = useMemo(() => {
    if (filterMode === 'due' && dueScenarios.length > 0) return dueScenarios;
    return allScenarios;
  }, [filterMode, dueScenarios, allScenarios]);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [boardFen, setBoardFen] = useState<string | null>(null);
  const [status, setStatus] = useState<'playing' | 'solved' | 'wrong'>('playing');
  const [showHint, setShowHint] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Play-out vs Bot sparring state
  const [playOutActive, setPlayOutActive] = useState(false);
  const [playOutChess, setPlayOutChess] = useState<Chess>(() => new Chess());
  const [playOutLastMove, setPlayOutLastMove] = useState<{ from: string; to: string } | null>(null);
  const [botThinking, setBotThinking] = useState(false);
  const thinkingRef = useRef(false);

  const safeIdx = selectedIdx < visibleScenarios.length ? selectedIdx : 0;
  const activeScenario = visibleScenarios[safeIdx] || allScenarios[0];
  const displayFen = playOutActive ? playOutChess.fen() : boardFen || activeScenario.fen;

  useEffect(() => {
    if (initialCustomScenario) {
      setSelectedIdx(0);
      setBoardFen(null);
      setStatus('playing');
      setShowHint(false);
      setPlayOutActive(false);
    }
  }, [initialCustomScenario]);

  const selectScenario = (idx: number) => {
    setSelectedIdx(idx);
    setBoardFen(null);
    setStatus('playing');
    setShowHint(false);
    setPlayOutActive(false);
  };

  const startPlayOut = () => {
    const startFen = boardFen && status === 'solved' ? boardFen : activeScenario.fen;
    setPlayOutChess(new Chess(startFen));
    setPlayOutLastMove(null);
    setPlayOutActive(true);
    setShowHint(false);
    thinkingRef.current = false;
    setBotThinking(false);
  };

  useEffect(() => {
    if (!playOutActive || playOutChess.isGameOver()) return;
    if (playOutChess.turn() === activeScenario.playerColor) return;
    if (thinkingRef.current) return;

    thinkingRef.current = true;
    setBotThinking(true);
    const runBot = async () => {
      await new Promise((r) => setTimeout(r, 200));
      const res = await stockfish.getBestMove(playOutChess.fen(), 'medium');
      if (res.bestMoveUci && res.bestMoveUci.length >= 4) {
        const next = new Chess(playOutChess.fen());
        const m = next.move({
          from: res.bestMoveUci.slice(0, 2),
          to: res.bestMoveUci.slice(2, 4),
          promotion: res.bestMoveUci.length > 4 ? res.bestMoveUci[4] : undefined
        });
        if (m) {
          playChessSound(next.isGameOver() ? 'gameover' : m.captured ? 'capture' : next.inCheck() ? 'check' : 'move');
          setPlayOutChess(next);
          setPlayOutLastMove({ from: m.from, to: m.to });
        }
      }
      thinkingRef.current = false;
      setBotThinking(false);
    };
    runBot();
  }, [playOutActive, playOutChess, activeScenario.playerColor]);

  const handleMove = (from: string, to: string, promotion?: string) => {
    if (playOutActive) {
      if (botThinking || playOutChess.isGameOver()) return false;
      if (playOutChess.turn() !== activeScenario.playerColor) return false;
      const next = new Chess(playOutChess.fen());
      const m = next.move({ from, to, promotion });
      if (!m) return false;
      playChessSound(next.isGameOver() ? 'gameover' : m.captured ? 'capture' : next.inCheck() ? 'check' : 'move');
      setPlayOutChess(next);
      setPlayOutLastMove({ from: m.from, to: m.to });
      return true;
    }

    if (status === 'solved') return false;
    const chess = new Chess(activeScenario.fen);
    const move = chess.move({ from, to, promotion });
    if (!move) return false;

    const uci = `${from}${to}${promotion || ''}`;
    const isCorrect =
      uci === activeScenario.bestMoveUci || move.san === activeScenario.bestMoveSan;

    setBoardFen(chess.fen());
    if (isCorrect) {
      setStatus('solved');
      playChessSound('gameover');
    } else {
      setStatus('wrong');
      playChessSound('error');
    }

    if (activeScenario.id !== 'custom_retry') {
      recordScenarioAttempt(activeScenario.id, isCorrect).then(onProfileUpdate);
    }
    return true;
  };

  const sortedCategories = useMemo(() => {
    return (Object.entries(profile.mistakeCounts) as [MistakeCategory, number][]).sort(
      (a, b) => b[1] - a[1]
    );
  }, [profile.mistakeCounts]);

  const maxCount = Math.max(1, ...sortedCategories.map(([, c]) => c));

  const hintArrows: BoardArrow[] = useMemo(() => {
    if (!showHint || !activeScenario.bestMoveUci || activeScenario.bestMoveUci.length < 4) return [];
    return [
      {
        from: activeScenario.bestMoveUci.slice(0, 2),
        to: activeScenario.bestMoveUci.slice(2, 4),
        color: '#22c55e'
      }
    ];
  }, [showHint, activeScenario]);

  const topWeakness = sortedCategories[0];

  return (
    <div className="trainer-shell">
      <div className="trainer-mode-bar">
        <button
          className={`trainer-mode-btn ${trainerMode === 'drills' ? 'active' : ''}`}
          onClick={() => setTrainerMode('drills')}
        >
          <Target size={16} /> Mistake Drills
        </button>
        <button
          className={`trainer-mode-btn ${trainerMode === 'lessons' ? 'active' : ''}`}
          onClick={() => setTrainerMode('lessons')}
        >
          <BookOpen size={16} /> Guided Lessons
        </button>
        <button
          className={`trainer-mode-btn ${trainerMode === 'explorer' ? 'active' : ''}`}
          onClick={() => setTrainerMode('explorer')}
        >
          <Compass size={16} /> Opening Explorer
        </button>
        {motifFilter && trainerMode === 'drills' && (
          <button className="badge-pill" onClick={() => setMotifFilter(null)} title="Clear motif filter">
            Filter: {motifFilter} ✕
          </button>
        )}
      </div>

      {trainerMode === 'lessons' ? (
        <LessonsPanel
          profile={profile}
          onProfileUpdate={onProfileUpdate}
          pieceSet={pieceSet}
          boardTheme={boardTheme}
        />
      ) : trainerMode === 'explorer' ? (
        <OpeningExplorerPanel
          profile={profile}
          pieceSet={pieceSet}
          boardTheme={boardTheme}
        />
      ) : (
        <div className="trainer-layout">
      <div className="trainer-board-col">
        <div className="trainer-header-bar">
          <div>
            <span className="badge-pill">
              {activeScenario.motifTag || CATEGORY_LABELS[activeScenario.category]?.title || 'Tactic'}
            </span>
            <span className="muted-text" style={{ marginLeft: 10 }}>
              vs {activeScenario.opponent} • You played <strong>{activeScenario.playedMoveSan}</strong>
            </span>
          </div>
          <div className="trainer-actions">
            {!playOutActive ? (
              <>
                <button className="btn-ghost" onClick={() => setShowHint((h) => !h)}>
                  <Lightbulb size={15} /> {showHint ? 'Hide Hint' : 'Hint'}
                </button>
                <button className="btn-ghost" onClick={startPlayOut} title="Play out this position vs Stockfish">
                  <Swords size={15} /> Play Out
                </button>
                <button
                  className="btn-ghost"
                  onClick={() => {
                    const payload = {
                      fen: activeScenario.fen,
                      bestUci: activeScenario.bestMoveUci,
                      bestSan: activeScenario.bestMoveSan,
                      playedSan: activeScenario.playedMoveSan
                    };
                    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
                    const url = `${window.location.origin}${window.location.pathname}?challenge=${encodeURIComponent(encoded)}`;
                    navigator.clipboard?.writeText(url);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2000);
                  }}
                >
                  <Share2 size={15} /> {copiedLink ? 'Copied!' : 'Share'}
                </button>
              </>
            ) : (
              <button className="btn-ghost" onClick={() => setPlayOutActive(false)}>
                <RotateCcw size={15} /> Back to Drill
              </button>
            )}
            <button
              className="btn-ghost"
              onClick={() => {
                setBoardFen(null);
                setStatus('playing');
                setPlayOutActive(false);
              }}
            >
              <RotateCcw size={15} /> Reset
            </button>
          </div>
        </div>

        <ChessBoard
          fen={displayFen}
          orientation={activeScenario.playerColor}
          interactive={playOutActive ? !playOutChess.isGameOver() && !botThinking : status === 'playing'}
          allowedColor={activeScenario.playerColor}
          lastMove={playOutActive ? playOutLastMove : null}
          arrows={playOutActive ? [] : hintArrows}
          pieceSet={pieceSet}
          boardTheme={boardTheme}
          onMove={handleMove}
        />

        {playOutActive && (
          <div className="trainer-feedback success">
            <Swords size={20} />
            <div>
              {playOutChess.isGameOver()
                ? playOutChess.isCheckmate()
                  ? `Checkmate! ${playOutChess.turn() === activeScenario.playerColor ? 'Bot' : 'You'} won the sparring game.`
                  : 'Sparring game drawn.'
                : botThinking
                ? 'Sparring Bot is thinking...'
                : `Sparring Mode: Play out the position as ${activeScenario.playerColor === 'w' ? 'White' : 'Black'}!`}
            </div>
          </div>
        )}

        {!playOutActive && status === 'solved' && (
          <div className="trainer-feedback success">
            <CheckCircle2 size={20} />
            <div>
              <strong>Correct! {activeScenario.bestMoveSan}</strong> — {activeScenario.explanation}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn-ghost" onClick={startPlayOut}>
                <Swords size={14} /> Play Out
              </button>
              {safeIdx < visibleScenarios.length - 1 && (
                <button className="btn-primary-xs" onClick={() => selectScenario(safeIdx + 1)}>
                  Next
                </button>
              )}
            </div>
          </div>
        )}

        {!playOutActive && status === 'wrong' && (
          <div className="trainer-feedback error">
            <XCircle size={20} />
            <div>
              Not quite! Try finding a stronger move than that. (In your game,{' '}
              <strong>{activeScenario.playedMoveSan}</strong> lost{' '}
              {(activeScenario.evalLoss / 100).toFixed(1)} pawns.)
            </div>
            <button
              className="btn-ghost"
              onClick={() => {
                setBoardFen(null);
                setStatus('playing');
              }}
            >
              Try Again
            </button>
          </div>
        )}
      </div>

      <div className="trainer-side-col">
        <div className="panel-card">
          <h3 className="panel-title">
            <Award size={18} /> Your Common Mistakes
          </h3>
          {topWeakness && topWeakness[1] > 0 ? (
            <div className="weakness-callout">
              <strong>Top Focus Area: {CATEGORY_LABELS[topWeakness[0]].title}</strong>
              <p>{CATEGORY_LABELS[topWeakness[0]].tip}</p>
            </div>
          ) : (
            <p className="muted-text">
              Play matches and run Review Mode to automatically track your personal mistake patterns!
            </p>
          )}

          <div className="mistake-bars">
            {sortedCategories.map(([cat, count]) => (
              <div key={cat} className="mistake-bar-row">
                <div className="mb-label">
                  <span>{CATEGORY_LABELS[cat].title}</span>
                  <span>{count}</span>
                </div>
                <div className="mb-track">
                  <div
                    className="mb-fill"
                    style={{ width: `${count === 0 ? 0 : Math.max(8, (count / maxCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel-card scenario-list-card">
          <div className="scenario-list-head">
            <h3 className="panel-title" style={{ marginBottom: 0 }}>
              <Target size={18} /> Practice ({visibleScenarios.length})
            </h3>
            {onOpenImport && (
              <button className="btn-primary-xs" onClick={onOpenImport}>
                <Download size={12} /> Import
              </button>
            )}
          </div>
          <div className="pill-group" style={{ marginTop: 10, marginBottom: 10 }}>
            <button
              className={`pill-btn ${filterMode === 'due' ? 'active' : ''}`}
              onClick={() => {
                setFilterMode('due');
                setSelectedIdx(0);
              }}
            >
              Due Today ({dueScenarios.length})
            </button>
            <button
              className={`pill-btn ${filterMode === 'all' ? 'active' : ''}`}
              onClick={() => {
                setFilterMode('all');
                setSelectedIdx(0);
              }}
            >
              All ({allScenarios.length})
            </button>
          </div>
          <div className="scenario-list">
            {visibleScenarios.map((sc, idx) => (
              <button
                key={sc.id}
                className={`scenario-item ${idx === safeIdx ? 'active' : ''}`}
                onClick={() => selectScenario(idx)}
              >
                <div className="sc-item-top">
                  <span className="sc-cat">{sc.motifTag || CATEGORY_LABELS[sc.category]?.title || sc.category}</span>
                  <span className="sc-opp">
                    {sc.streak && sc.streak > 0 ? (
                      <span className="streak-inline">
                        <Flame size={11} /> {sc.streak} ({sc.intervalDays || 1}d)
                      </span>
                    ) : sc.solvedCount ? (
                      `✓ ${sc.solvedCount}`
                    ) : (
                      'Due'
                    )}
                  </span>
                </div>
                <div className="sc-item-sub">
                  Mistake: <code>{sc.playedMoveSan}</code> (-{(sc.evalLoss / 100).toFixed(1)}) • vs{' '}
                  {sc.opponent}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
      )}
    </div>
  );
};
