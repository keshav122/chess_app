import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Chess } from 'chess.js';
import {
  Crown,
  Search,
  Play,
  ChevronLeft,
  ChevronRight,
  SkipBack,
  SkipForward,
  Cpu,
  Sparkles,
  RotateCcw,
  Share2,
  Bookmark,
  Lightbulb
} from 'lucide-react';
import { WORLD_FINALS, WorldFinalGame } from '../data/worldFinals';
import { ChessBoard, BoardThemeId, BoardArrow } from './ChessBoard';
import { PieceSetId } from './ChessPieceSvg';
import { DIFFICULTIES, DifficultyId, getDifficulty } from '../engine/difficulties';
import { stockfish, uciToSan } from '../engine/stockfishService';
import { playChessSound } from '../utils/sound';

interface WorldFinalsViewProps {
  pieceSet?: PieceSetId;
  boardTheme?: BoardThemeId;
  initialFinalId?: string;
  initialPly?: number;
  onReviewGame: (opts: {
    moves: string[];
    whiteName: string;
    blackName: string;
    resultText: string;
    userColor: 'w' | 'b' | 'both';
    startFen?: string;
  }) => void;
}

export const WorldFinalsView: React.FC<WorldFinalsViewProps> = ({
  pieceSet = 'classic',
  boardTheme = 'green',
  initialFinalId,
  initialPly,
  onReviewGame
}) => {
  const [search, setSearch] = useState('');
  const [selectedGame, setSelectedGame] = useState<WorldFinalGame>(() => {
    if (initialFinalId) {
      const found = WORLD_FINALS.find((g) => g.id === initialFinalId);
      if (found) return found;
    }
    return WORLD_FINALS[WORLD_FINALS.length - 1];
  });
  const [replayPly, setReplayPly] = useState(() => (typeof initialPly === 'number' && initialPly >= 0 ? initialPly : 0));
  const [copiedFinalLink, setCopiedFinalLink] = useState(false);

  // Play-as-GM state
  const [playMode, setPlayMode] = useState<{
    active: boolean;
    userColor: 'w' | 'b';
    difficulty: DifficultyId;
    deviated: boolean;
    startPly: number;
  }>({
    active: false,
    userColor: 'w',
    difficulty: 'medium',
    deviated: false,
    startPly: 0
  });

  const [playChess, setPlayChess] = useState<Chess>(() => new Chess());
  const [playMoves, setPlayMoves] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [engineThinking, setEngineThinking] = useState(false);
  const [adaptiveDiff, setAdaptiveDiff] = useState<DifficultyId>('medium');
  const [hintMove, setHintMove] = useState<{ from: string; to: string; san: string } | null>(null);
  const [hintLoading, setHintLoading] = useState(false);
  const thinkingRef = useRef(false);

  const filteredFinals = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return WORLD_FINALS;
    return WORLD_FINALS.filter(
      (g) =>
        String(g.year).includes(q) ||
        g.white.toLowerCase().includes(q) ||
        g.black.toLowerCase().includes(q) ||
        g.title.toLowerCase().includes(q) ||
        g.opening.toLowerCase().includes(q)
    );
  }, [search]);

  const historicalMoves = useMemo(() => {
    const c = new Chess();
    try {
      c.loadPgn(selectedGame.pgn);
      return c.history({ verbose: true });
    } catch {
      return [];
    }
  }, [selectedGame]);

  const replayState = useMemo(() => {
    const c = new Chess();
    let lm: { from: string; to: string } | null = null;
    for (let i = 0; i < replayPly && i < historicalMoves.length; i++) {
      const m = c.move(historicalMoves[i]);
      if (m) lm = { from: m.from, to: m.to };
    }
    return { fen: c.fen(), lastMove: lm };
  }, [historicalMoves, replayPly]);

  const selectHistoricalGame = (g: WorldFinalGame) => {
    setSelectedGame(g);
    setReplayPly(0);
    setPlayMode((p) => ({ ...p, active: false }));
  };

  const startPlayingAs = (color: 'w' | 'b', fromCurrentPly: boolean) => {
    const startPly = fromCurrentPly ? replayPly : 0;
    const c = new Chess();
    const moves: string[] = [];
    let lm: { from: string; to: string } | null = null;
    for (let i = 0; i < startPly && i < historicalMoves.length; i++) {
      const m = c.move(historicalMoves[i]);
      if (m) {
        moves.push(m.san);
        lm = { from: m.from, to: m.to };
      }
    }
    setPlayChess(c);
    setPlayMoves(moves);
    setLastMove(lm);
    setHintMove(null);
    setPlayMode({
      active: true,
      userColor: color,
      difficulty: adaptiveDiff,
      deviated: false,
      startPly
    });
  };

  // Trigger computer move in Play-as-GM mode
  useEffect(() => {
    if (!playMode.active) return;
    if (playChess.isGameOver()) return;
    if (playChess.turn() === playMode.userColor) return;
    if (thinkingRef.current) return;

    thinkingRef.current = true;
    setEngineThinking(true);

    const runComputerTurn = async () => {
      const currentPly = playMoves.length;
      const histMove = historicalMoves[currentPly];

      // Check if we are still on the exact historical line
      let isStillOnLine = !playMode.deviated && Boolean(histMove);
      if (isStillOnLine) {
        const test = new Chess();
        for (let i = 0; i < currentPly; i++) {
          if (!historicalMoves[i] || playMoves[i] !== historicalMoves[i].san) {
            isStillOnLine = false;
            break;
          }
        }
      }

      if (isStillOnLine && histMove) {
        await new Promise((r) => setTimeout(r, 420));
        const next = new Chess(playChess.fen());
        const m = next.move(histMove.san);
        if (m) {
          playChessSound(m.captured ? 'capture' : next.inCheck() ? 'check' : 'move');
          setPlayChess(next);
          setPlayMoves((prev) => [...prev, m.san]);
          setLastMove({ from: m.from, to: m.to });
          thinkingRef.current = false;
          setEngineThinking(false);
          return;
        }
      }

      // Deviated or past historical moves -> Adaptive Stockfish engine!
      const evalRes = await stockfish.getBestMove(playChess.fen(), adaptiveDiff);
      const next = new Chess(playChess.fen());
      if (evalRes.bestMoveUci && evalRes.bestMoveUci.length >= 4) {
        const m = next.move({
          from: evalRes.bestMoveUci.slice(0, 2),
          to: evalRes.bestMoveUci.slice(2, 4),
          promotion: evalRes.bestMoveUci.length > 4 ? evalRes.bestMoveUci[4] : undefined
        });
        if (m) {
          playChessSound(m.captured ? 'capture' : next.inCheck() ? 'check' : 'move');
          setPlayChess(next);
          setPlayMoves((prev) => [...prev, m.san]);
          setLastMove({ from: m.from, to: m.to });
        }
      }
      thinkingRef.current = false;
      setEngineThinking(false);
    };

    runComputerTurn();
  }, [playMode, playChess, playMoves, historicalMoves, adaptiveDiff]);

  const handleUserPlayMove = (from: string, to: string, promotion?: string) => {
    if (!playMode.active || playChess.isGameOver() || engineThinking) return false;
    if (playChess.turn() !== playMode.userColor) return false;
    setHintMove(null);

    const next = new Chess(playChess.fen());
    const m = next.move({ from, to, promotion });
    if (!m) return false;

    const expectedHist = historicalMoves[playMoves.length];
    const deviatedNow = playMode.deviated || !expectedHist || m.san !== expectedHist.san;

    playChessSound(m.captured ? 'capture' : next.inCheck() ? 'check' : 'move');
    setPlayChess(next);
    setPlayMoves((prev) => [...prev, m.san]);
    setLastMove({ from: m.from, to: m.to });
    if (deviatedNow !== playMode.deviated) {
      setPlayMode((p) => ({ ...p, deviated: deviatedNow }));
    }
    return true;
  };

  const gameOverText = useMemo(() => {
    if (!playMode.active || !playChess.isGameOver()) return null;
    if (playChess.isCheckmate()) {
      return playChess.turn() === 'w' ? 'Black wins by Checkmate' : 'White wins by Checkmate';
    }
    return 'Game Drawn';
  }, [playMode.active, playChess]);

  const whiteDisplay = playMode.active
    ? playMode.userColor === 'w'
      ? `You (as ${selectedGame.white})`
      : `${selectedGame.white} • Adaptive (${getDifficulty(adaptiveDiff).name})`
    : selectedGame.white;

  const blackDisplay = playMode.active
    ? playMode.userColor === 'b'
      ? `You (as ${selectedGame.black})`
      : `${selectedGame.black} • Adaptive (${getDifficulty(adaptiveDiff).name})`
    : selectedGame.black;

  return (
    <div className="finals-layout">
      {/* Left column: Finals Catalog */}
      <div className="finals-catalog-col">
        <div className="panel-card">
          <h3 className="panel-title">
            <Crown size={18} /> World Championship Finals
          </h3>
          <div className="search-input-wrap">
            <Search size={15} />
            <input
              type="text"
              placeholder="Search year, Carlsen, Anand, Fischer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="finals-list">
            {filteredFinals.map((g) => (
              <button
                key={g.id}
                className={`final-item ${selectedGame.id === g.id ? 'active' : ''}`}
                onClick={() => selectHistoricalGame(g)}
              >
                <div className="fi-top">
                  <span className="fi-year">{g.year}</span>
                  <span className="fi-result">{g.result}</span>
                </div>
                <div className="fi-players">
                  {g.white} vs {g.black}
                </div>
                <div className="fi-sub">
                  {g.gameLabel} • {g.opening}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Center column: Board */}
      <div className="finals-board-col">
        <div className="player-banner">
          <span>⬛ {blackDisplay}</span>
          {playMode.active && (
            <span className={`adaptive-badge ${playMode.deviated ? 'adapted' : 'historical'}`}>
              <Cpu size={13} />
              {playMode.deviated
                ? `Deviated from GM • Engine (${getDifficulty(adaptiveDiff).name}) Adapted`
                : 'On Historical GM Line'}
            </span>
          )}
        </div>

        <ChessBoard
          fen={playMode.active ? playChess.fen() : replayState.fen}
          orientation={playMode.active ? playMode.userColor : 'w'}
          interactive={playMode.active && !playChess.isGameOver() && !engineThinking}
          allowedColor={playMode.active ? playMode.userColor : 'both'}
          lastMove={playMode.active ? lastMove : replayState.lastMove}
          arrows={
            playMode.active && hintMove
              ? ([{ from: hintMove.from, to: hintMove.to, color: '#22c55e' }] as BoardArrow[])
              : []
          }
          pieceSet={pieceSet}
          boardTheme={boardTheme}
          onMove={handleUserPlayMove}
        />

        <div className="player-banner">
          <span>⬜ {whiteDisplay}</span>
          {engineThinking && <span className="thinking-pill">Computer thinking...</span>}
        </div>

        {!playMode.active ? (
          <div className="review-nav-controls">
            <button className="btn-icon" onClick={() => setReplayPly(0)}>
              <SkipBack size={18} />
            </button>
            <button className="btn-icon" onClick={() => setReplayPly((p) => Math.max(0, p - 1))}>
              <ChevronLeft size={18} />
            </button>
            <span className="ply-counter">
              Move {replayPly} / {historicalMoves.length}
            </span>
            <button
              className="btn-icon"
              onClick={() => setReplayPly((p) => Math.min(historicalMoves.length, p + 1))}
            >
              <ChevronRight size={18} />
            </button>
            <button
              className="btn-icon"
              onClick={() => setReplayPly(historicalMoves.length)}
            >
              <SkipForward size={18} />
            </button>
          </div>
        ) : (
          <div className="review-nav-controls">
            {gameOverText && <span className="review-result-pill">{gameOverText}</span>}
            {!gameOverText && (
              <button
                className="btn-ghost"
                disabled={engineThinking || hintLoading || playChess.turn() !== playMode.userColor}
                onClick={async () => {
                  if (hintMove) {
                    setHintMove(null);
                    return;
                  }
                  setHintLoading(true);
                  try {
                    const res = await stockfish.evaluatePosition(playChess.fen(), 12, 350);
                    if (res.bestMoveUci && res.bestMoveUci.length >= 4) {
                      setHintMove({
                        from: res.bestMoveUci.slice(0, 2),
                        to: res.bestMoveUci.slice(2, 4),
                        san: uciToSan(playChess.fen(), res.bestMoveUci)
                      });
                    }
                  } finally {
                    setHintLoading(false);
                  }
                }}
              >
                <Lightbulb size={15} /> {hintLoading ? '...' : hintMove ? `Hint: ${hintMove.san}` : 'Hint'}
              </button>
            )}
            <button
              className="btn-ghost"
              onClick={() => {
                setHintMove(null);
                setPlayMode((p) => ({ ...p, active: false }));
              }}
            >
              <RotateCcw size={15} /> Exit to Replay
            </button>
            {playMoves.length > 0 && (
              <button
                className="btn-primary-xs"
                onClick={() =>
                  onReviewGame({
                    moves: playMoves,
                    whiteName: whiteDisplay,
                    blackName: blackDisplay,
                    resultText: gameOverText || 'Practice Match',
                    userColor: playMode.userColor
                  })
                }
              >
                <Sparkles size={14} /> Review Match
              </button>
            )}
          </div>
        )}
      </div>

      {/* Right column: Game Info & Play-as-Opponent Controls */}
      <div className="finals-info-col">
        <div className="panel-card">
          <div className="finals-meta-tag">
            {selectedGame.year} • {selectedGame.location}
          </div>
          <h3 className="finals-game-title">{selectedGame.title}</h3>
          <div className="finals-opening">{selectedGame.opening}</div>
          <p className="finals-summary">{selectedGame.summary}</p>

          {selectedGame.turningPoints && selectedGame.turningPoints.length > 0 && (
            <div className="turning-points-box">
              <div className="tp-title">
                <Bookmark size={14} /> Key Turning Points
              </div>
              <div className="tp-chips">
                {selectedGame.turningPoints.map((tp) => (
                  <button
                    key={tp.ply}
                    className={`tp-chip ${replayPly === tp.ply ? 'active' : ''}`}
                    onClick={() => {
                      setPlayMode((p) => ({ ...p, active: false }));
                      setReplayPly(Math.min(tp.ply, historicalMoves.length));
                    }}
                    title={tp.description}
                  >
                    {tp.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            className="btn-ghost"
            style={{ width: '100%', justifyContent: 'center', marginTop: 10 }}
            onClick={() => {
              const url = `${window.location.origin}${window.location.pathname}?final=${encodeURIComponent(selectedGame.id)}&ply=${replayPly}`;
              navigator.clipboard?.writeText(url);
              setCopiedFinalLink(true);
              setTimeout(() => setCopiedFinalLink(false), 2000);
            }}
          >
            <Share2 size={14} /> {copiedFinalLink ? 'Copied Moment Link!' : 'Share This Moment'}
          </button>
        </div>

        <div className="panel-card">
          <h3 className="panel-title">
            <Play size={18} /> Play as a Championship Opponent
          </h3>
          <p className="muted-text">
            Take the seat of either Grandmaster. When your moves differ from the historical game, the computer smoothly adapts at your chosen skill level.
          </p>

          <label className="field-label">Adaptive Computer Strength</label>
          <select
            className="select-input"
            value={adaptiveDiff}
            onChange={(e) => setAdaptiveDiff(e.target.value as DifficultyId)}
          >
            {DIFFICULTIES.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.elo})
              </option>
            ))}
          </select>

          <div className="play-as-buttons">
            <button
              className="btn-primary"
              onClick={() => startPlayingAs('w', replayPly > 0)}
            >
              ⬜ Play as {selectedGame.white.split(' ').pop()}
              {replayPly > 0 ? ` (from move ${Math.ceil(replayPly / 2)})` : ''}
            </button>
            <button
              className="btn-secondary"
              onClick={() => startPlayingAs('b', replayPly > 0)}
            >
              ⬛ Play as {selectedGame.black.split(' ').pop()}
              {replayPly > 0 ? ` (from move ${Math.ceil(replayPly / 2)})` : ''}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
