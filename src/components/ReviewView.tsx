import React, { useState, useMemo, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  SkipBack,
  SkipForward,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  Target,
  ArrowLeft,
  Clock,
  Swords,
  Share2
} from 'lucide-react';
import { ChessBoard, BoardArrow, BoardThemeId } from './ChessBoard';
import { PieceSetId } from './ChessPieceSvg';
import { EvalBar } from './EvalBar';
import { AnalyzedMove, AlternateMoveRating, GameAnalysisResult, MoveQuality } from '../engine/gameAnalyzer';

const ALT_RATING_META: Record<AlternateMoveRating, { label: string; cls: string }> = {
  best: { label: 'Best', cls: 'alt-best' },
  better: { label: 'Better', cls: 'alt-better' },
  good: { label: 'Good', cls: 'alt-good' },
  avg: { label: 'Avg', cls: 'alt-avg' }
};

function formatEvalText(evalCp: number, mateIn: number | null): string {
  if (mateIn !== null) {
    return mateIn > 0 ? `M${mateIn}` : `-M${Math.abs(mateIn)}`;
  }
  const pawns = evalCp / 100;
  return `${pawns >= 0 ? '+' : ''}${pawns.toFixed(1)}`;
}

interface ReviewViewProps {
  analysis: GameAnalysisResult;
  whiteName: string;
  blackName: string;
  resultText: string;
  userColor: 'w' | 'b' | 'both';
  startFen?: string;
  initialPly?: number;
  pieceSet?: PieceSetId;
  boardTheme?: BoardThemeId;
  onBack: () => void;
  onPracticeScenario?: (fen: string, bestUci: string, bestSan: string, playedSan: string) => void;
  onPlayOutPosition?: (fen: string, playerColor: 'w' | 'b') => void;
}

const QUALITY_BADGE: Record<MoveQuality, { label: string; cls: string }> = {
  brilliant: { label: '!!', cls: 'q-brilliant' },
  best: { label: '★', cls: 'q-best' },
  good: { label: '✓', cls: 'q-good' },
  inaccuracy: { label: '?!', cls: 'q-inaccuracy' },
  mistake: { label: '?', cls: 'q-mistake' },
  blunder: { label: '??', cls: 'q-blunder' }
};

export const ReviewView: React.FC<ReviewViewProps> = ({
  analysis,
  whiteName,
  blackName,
  resultText,
  userColor,
  startFen,
  initialPly,
  pieceSet = 'classic',
  boardTheme = 'green',
  onBack,
  onPracticeScenario,
  onPlayOutPosition
}) => {
  const [plyIndex, setPlyIndex] = useState<number>(
    typeof initialPly === 'number'
      ? Math.max(0, Math.min(analysis.moves.length, initialPly))
      : analysis.moves.length
  ); // 0..moves.length
  const [orientation, setOrientation] = useState<'w' | 'b'>(userColor === 'b' ? 'b' : 'w');
  const [selectedAltUci, setSelectedAltUci] = useState<string | null>(null);
  const [copiedChallenge, setCopiedChallenge] = useState(false);

  useEffect(() => {
    setSelectedAltUci(null);
  }, [plyIndex]);

  const currentMove: AnalyzedMove | null =
    plyIndex > 0 ? analysis.moves[plyIndex - 1] : null;

  const currentFen = useMemo(() => {
    if (plyIndex === 0) {
      return startFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    }
    return analysis.moves[plyIndex - 1]?.fenAfter || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  }, [plyIndex, analysis.moves, startFen]);

  const arrows: BoardArrow[] = useMemo(() => {
    if (!currentMove) return [];
    const arr: BoardArrow[] = [];
    if (
      (currentMove.quality === 'inaccuracy' ||
        currentMove.quality === 'mistake' ||
        currentMove.quality === 'blunder') &&
      currentMove.bestMoveUci &&
      currentMove.bestMoveUci.length >= 4
    ) {
      const altMatch =
        selectedAltUci &&
        currentMove.alternateMoves?.find((a) => a.uci === selectedAltUci);
      const greenUci = altMatch ? altMatch.uci : currentMove.bestMoveUci;
      arr.push({
        from: greenUci.slice(0, 2),
        to: greenUci.slice(2, 4),
        color: '#22c55e'
      });
      if (currentMove.uci.length >= 4) {
        arr.push({
          from: currentMove.uci.slice(0, 2),
          to: currentMove.uci.slice(2, 4),
          color: '#ef4444'
        });
      }
    }
    return arr;
  }, [currentMove, selectedAltUci]);

  const mistakeIndices = useMemo(
    () =>
      analysis.moves
        .map((m, idx) => ({ m, ply: idx + 1 }))
        .filter(
          ({ m }) =>
            (m.quality === 'mistake' || m.quality === 'blunder' || m.quality === 'inaccuracy') &&
            (userColor === 'both' || m.color === userColor)
        )
        .map((x) => x.ply),
    [analysis.moves, userColor]
  );

  const jumpNextMistake = () => {
    const next = mistakeIndices.find((p) => p > plyIndex);
    if (next !== undefined) setPlyIndex(next);
    else if (mistakeIndices.length > 0) setPlyIndex(mistakeIndices[0]);
  };

  const counts = useMemo(() => {
    const targetMoves = analysis.moves.filter((m) => userColor === 'both' || m.color === userColor);
    return {
      best: targetMoves.filter((m) => m.quality === 'best' || m.quality === 'brilliant').length,
      inaccuracy: targetMoves.filter((m) => m.quality === 'inaccuracy').length,
      mistake: targetMoves.filter((m) => m.quality === 'mistake').length,
      blunder: targetMoves.filter((m) => m.quality === 'blunder').length
    };
  }, [analysis.moves, userColor]);

  const evalCp = currentMove ? currentMove.evalAfterCp : 0;
  const mateIn = currentMove ? currentMove.mateAfter : null;

  return (
    <div className="review-layout">
      <div className="review-board-col">
        <div className="review-top-bar">
          <button className="btn-ghost" onClick={onBack}>
            <ArrowLeft size={16} /> Back
          </button>
          <span className="review-result-pill">{resultText}</span>
          <button
            className="btn-ghost"
            onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
          >
            Flip Board
          </button>
        </div>

        <div className="board-with-eval">
          <EvalBar evalCp={evalCp} mateIn={mateIn} orientation={orientation} />
          <ChessBoard
            fen={currentFen}
            orientation={orientation}
            interactive={false}
            pieceSet={pieceSet}
            boardTheme={boardTheme}
            lastMove={
              currentMove && currentMove.uci.length >= 4
                ? { from: currentMove.uci.slice(0, 2), to: currentMove.uci.slice(2, 4) }
                : null
            }
            arrows={arrows}
          />
        </div>

        <div className="review-nav-controls">
          <button className="btn-icon" onClick={() => setPlyIndex(0)} title="Start">
            <SkipBack size={18} />
          </button>
          <button
            className="btn-icon"
            onClick={() => setPlyIndex((p) => Math.max(0, p - 1))}
            title="Previous Move"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="ply-counter">
            Move {plyIndex} / {analysis.moves.length}
          </span>
          <button
            className="btn-icon"
            onClick={() => setPlyIndex((p) => Math.min(analysis.moves.length, p + 1))}
            title="Next Move"
          >
            <ChevronRight size={18} />
          </button>
          <button
            className="btn-icon"
            onClick={() => setPlyIndex(analysis.moves.length)}
            title="End"
          >
            <SkipForward size={18} />
          </button>
          {mistakeIndices.length > 0 && (
            <button className="btn-accent-sm" onClick={jumpNextMistake}>
              <AlertTriangle size={14} /> Next Mistake ({mistakeIndices.length})
            </button>
          )}
        </div>
      </div>

      <div className="review-side-col">
        <div className="panel-card">
          <h3 className="panel-title">
            <Sparkles size={18} /> Match Review
          </h3>
          <div className="accuracy-grid">
            <div className="acc-box">
              <div className="acc-player">⬜ {whiteName}</div>
              <div className="acc-value">{analysis.whiteAccuracy}%</div>
            </div>
            <div className="acc-box">
              <div className="acc-player">⬛ {blackName}</div>
              <div className="acc-value">{analysis.blackAccuracy}%</div>
            </div>
          </div>

          <div className="quality-summary-row">
            <span className="qs-pill q-best">★ {counts.best} Best</span>
            <span className="qs-pill q-inaccuracy">?! {counts.inaccuracy} Inacc</span>
            <span className="qs-pill q-mistake">? {counts.mistake} Mistake</span>
            <span className="qs-pill q-blunder">?? {counts.blunder} Blunder</span>
          </div>
          {(analysis.timeTroubleMistakes.w > 0 || analysis.timeTroubleMistakes.b > 0) && (
            <div className="tt-summary-pill">
              <Clock size={13} /> Time-trouble mistakes (&le;30s): ⬜ {analysis.timeTroubleMistakes.w} • ⬛ {analysis.timeTroubleMistakes.b}
            </div>
          )}
        </div>

        {/* Eval Graph */}
        <div className="panel-card">
          <div className="eval-graph-header">Evaluation Graph (click to jump)</div>
          <div className="eval-graph-bars">
            {analysis.moves.map((m, idx) => {
              const clamped = Math.max(-700, Math.min(700, m.evalAfterCp));
              const pct = 50 + (clamped / 700) * 48;
              const active = plyIndex === idx + 1;
              return (
                <div
                  key={m.ply}
                  className={`eval-graph-col ${active ? 'active' : ''}`}
                  onClick={() => setPlyIndex(idx + 1)}
                  title={`${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.san} (${(m.evalAfterCp / 100).toFixed(1)})`}
                >
                  <div className="eval-graph-fill" style={{ height: `${pct}%` }} />
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Move Feedback */}
        <div className="panel-card">
          {currentMove ? (
            <div className="move-feedback">
              <div className="move-feedback-head">
                <span className="move-san-big">
                  {currentMove.moveNumber}
                  {currentMove.color === 'w' ? '.' : '...'} {currentMove.san}
                </span>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  {currentMove.motifTag && (
                    <span className="motif-pill">{currentMove.motifTag}</span>
                  )}
                  {currentMove.clockSec !== null && currentMove.clockSec !== undefined && (
                    <span className={`clock-mini-pill ${currentMove.timeTrouble ? 'tt' : ''}`}>
                      <Clock size={11} /> {Math.floor(currentMove.clockSec / 60)}:
                      {String(currentMove.clockSec % 60).padStart(2, '0')}
                    </span>
                  )}
                  <span className={`quality-pill ${QUALITY_BADGE[currentMove.quality].cls}`}>
                    {QUALITY_BADGE[currentMove.quality].label} {currentMove.quality.toUpperCase()}
                  </span>
                </div>
              </div>
              {currentMove.quality === 'blunder' && currentMove.blunderReason ? (
                <div className="blunder-reason-box">
                  <div className="blunder-reason-title">
                    <AlertTriangle size={14} /> Why it&apos;s a blunder
                  </div>
                  <p className="move-explanation" style={{ marginBottom: 0 }}>
                    {currentMove.blunderReason}
                  </p>
                </div>
              ) : (
                <p className="move-explanation">{currentMove.explanation}</p>
              )}

              {(currentMove.quality === 'blunder' || currentMove.quality === 'mistake') &&
                currentMove.alternateMoves &&
                currentMove.alternateMoves.length > 0 && (
                  <div className="alt-moves-section">
                    <div className="alt-moves-header">
                      <span>Appropriate Moves</span>
                      <span className="alt-moves-count">
                        {currentMove.alternateMoves.length === 1
                          ? 'Only 1 appropriate move'
                          : `${currentMove.alternateMoves.length} options`}
                      </span>
                    </div>
                    <div className="alt-moves-list">
                      {currentMove.alternateMoves.map((alt) => {
                        const meta = ALT_RATING_META[alt.rating];
                        const isSelected = selectedAltUci === alt.uci;
                        return (
                          <button
                            key={alt.uci}
                            type="button"
                            className={`alt-move-item ${isSelected ? 'selected' : ''}`}
                            onClick={() =>
                              setSelectedAltUci((prev) => (prev === alt.uci ? null : alt.uci))
                            }
                            title="Click to preview arrow on board"
                          >
                            <div className="alt-move-top">
                              <span className={`alt-rating-badge ${meta.cls}`}>{meta.label}</span>
                              <span className="alt-move-san">{alt.san}</span>
                              <span className="alt-move-eval">
                                {formatEvalText(alt.evalCp, alt.mateIn)}
                              </span>
                            </div>
                            <div className="alt-move-reason">{alt.reasoning}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

              {(currentMove.quality === 'mistake' ||
                currentMove.quality === 'blunder' ||
                currentMove.quality === 'inaccuracy') && (
                <div className="best-move-callout">
                  <span>
                    <CheckCircle2 size={15} /> Best move: <strong>{currentMove.bestMoveSan}</strong>
                  </span>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {onPracticeScenario && (
                      <button
                        className="btn-primary-xs"
                        onClick={() =>
                          onPracticeScenario(
                            currentMove.fenBefore,
                            currentMove.bestMoveUci,
                            currentMove.bestMoveSan,
                            currentMove.san
                          )
                        }
                      >
                        <Target size={13} /> Retry Position
                      </button>
                    )}
                    {onPlayOutPosition && (
                      <button
                        className="btn-ghost"
                        style={{ padding: '4px 9px', fontSize: 12 }}
                        onClick={() => onPlayOutPosition(currentMove.fenBefore, currentMove.color)}
                        title="Play out this position vs Stockfish"
                      >
                        <Swords size={13} /> Play Out
                      </button>
                    )}
                    <button
                      className="btn-ghost"
                      style={{ padding: '4px 9px', fontSize: 12 }}
                      onClick={() => {
                        const payload = {
                          fen: currentMove.fenBefore,
                          bestUci: currentMove.bestMoveUci,
                          bestSan: currentMove.bestMoveSan,
                          playedSan: currentMove.san
                        };
                        const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
                        const url = `${window.location.origin}${window.location.pathname}?challenge=${encodeURIComponent(encoded)}`;
                        navigator.clipboard?.writeText(url);
                        setCopiedChallenge(true);
                        setTimeout(() => setCopiedChallenge(false), 2000);
                      }}
                      title="Copy zero-signup challenge link"
                    >
                      <Share2 size={13} /> {copiedChallenge ? 'Copied!' : 'Share'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="muted-text">Starting position. Step forward to inspect each move.</p>
          )}
        </div>

        {/* Move List */}
        <div className="panel-card move-list-card">
          <div className="review-moves-grid">
            {analysis.moves.map((m, idx) => (
              <button
                key={m.ply}
                className={`review-move-chip ${plyIndex === idx + 1 ? 'selected' : ''}`}
                onClick={() => setPlyIndex(idx + 1)}
              >
                <span className="rm-num">
                  {m.moveNumber}
                  {m.color === 'w' ? '.' : '...'}
                </span>
                <span className="rm-san">{m.san}</span>
                {m.quality !== 'good' && (
                  <span className={`rm-q ${QUALITY_BADGE[m.quality].cls}`}>
                    {QUALITY_BADGE[m.quality].label}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
