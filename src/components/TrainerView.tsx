import React, { useState, useMemo } from 'react';
import { Chess } from 'chess.js';
import { Target, CheckCircle2, XCircle, Lightbulb, RotateCcw, Award } from 'lucide-react';
import { ChessBoard, BoardArrow, BoardThemeId } from './ChessBoard';
import { PieceSetId } from './ChessPieceSvg';
import { CATEGORY_LABELS, MistakeCategory, MistakeScenario } from '../engine/gameAnalyzer';
import { PlayerProfile, recordScenarioAttempt } from '../services/profileService';
import { STARTER_SCENARIOS } from '../data/curatedScenarios';
import { playChessSound } from '../utils/sound';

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
}

export const TrainerView: React.FC<TrainerViewProps> = ({
  profile,
  onProfileUpdate,
  pieceSet = 'classic',
  boardTheme = 'green',
  initialCustomScenario
}) => {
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
        opponent: 'Recent Match'
      });
    }
    for (const st of STARTER_SCENARIOS) {
      if (!list.some((s) => s.id === st.id)) {
        list.push(st);
      }
    }
    return list;
  }, [profile.scenarios, initialCustomScenario]);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [boardFen, setBoardFen] = useState<string | null>(null);
  const [status, setStatus] = useState<'playing' | 'solved' | 'wrong'>('playing');
  const [showHint, setShowHint] = useState(false);

  const activeScenario = allScenarios[selectedIdx] || allScenarios[0];
  const displayFen = boardFen || activeScenario.fen;

  const selectScenario = (idx: number) => {
    setSelectedIdx(idx);
    setBoardFen(null);
    setStatus('playing');
    setShowHint(false);
  };

  const handleMove = (from: string, to: string, promotion?: string) => {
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
    <div className="trainer-layout">
      <div className="trainer-board-col">
        <div className="trainer-header-bar">
          <div>
            <span className="badge-pill">{CATEGORY_LABELS[activeScenario.category]?.title || 'Tactic'}</span>
            <span className="muted-text" style={{ marginLeft: 10 }}>
              vs {activeScenario.opponent} • You played <strong>{activeScenario.playedMoveSan}</strong>
            </span>
          </div>
          <div className="trainer-actions">
            <button className="btn-ghost" onClick={() => setShowHint((h) => !h)}>
              <Lightbulb size={15} /> {showHint ? 'Hide Hint' : 'Hint'}
            </button>
            <button
              className="btn-ghost"
              onClick={() => {
                setBoardFen(null);
                setStatus('playing');
              }}
            >
              <RotateCcw size={15} /> Reset
            </button>
          </div>
        </div>

        <ChessBoard
          fen={displayFen}
          orientation={activeScenario.playerColor}
          interactive={status === 'playing'}
          allowedColor={activeScenario.playerColor}
          arrows={hintArrows}
          pieceSet={pieceSet}
          boardTheme={boardTheme}
          onMove={handleMove}
        />

        {status === 'solved' && (
          <div className="trainer-feedback success">
            <CheckCircle2 size={20} />
            <div>
              <strong>Correct! {activeScenario.bestMoveSan}</strong> — {activeScenario.explanation}
            </div>
            {selectedIdx < allScenarios.length - 1 && (
              <button className="btn-primary-xs" onClick={() => selectScenario(selectedIdx + 1)}>
                Next Scenario
              </button>
            )}
          </div>
        )}

        {status === 'wrong' && (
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
          <h3 className="panel-title">
            <Target size={18} /> Practice Scenarios ({allScenarios.length})
          </h3>
          <div className="scenario-list">
            {allScenarios.map((sc, idx) => (
              <button
                key={sc.id}
                className={`scenario-item ${idx === selectedIdx ? 'active' : ''}`}
                onClick={() => selectScenario(idx)}
              >
                <div className="sc-item-top">
                  <span className="sc-cat">{CATEGORY_LABELS[sc.category]?.title || sc.category}</span>
                  <span className="sc-opp">
                    {sc.solvedCount ? `✓ ${sc.solvedCount}` : 'New'}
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
  );
};
