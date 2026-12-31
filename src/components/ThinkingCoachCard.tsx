import React from 'react';
import { MessageSquare, X, Send, Play, BellOff, Sparkles } from 'lucide-react';
import { CandidateMoveFeedback, MoveQuality } from '../engine/gameAnalyzer';

interface ThinkingCoachCardProps {
  open: boolean;
  evaluating: boolean;
  moveInput: string;
  feedback: CandidateMoveFeedback | null;
  selectionNotice?: { kind: 'own' | 'opponent'; text: string } | null;
  onMoveInputChange: (val: string) => void;
  onSubmitMove: (input: string) => void;
  onPlayMove: (from: string, to: string, promotion?: string) => void;
  onDismissForTurn: () => void;
  onDisableForever: () => void;
}

const QUALITY_LABELS: Record<MoveQuality, string> = {
  brilliant: 'Brilliant',
  best: 'Best',
  good: 'Good',
  inaccuracy: 'Inaccuracy',
  mistake: 'Mistake',
  blunder: 'Blunder'
};

function formatEvalText(evalCp?: number, mateIn?: number | null): string {
  if (mateIn !== undefined && mateIn !== null) {
    return `M${Math.abs(mateIn)}`;
  }
  if (evalCp === undefined) return '';
  const val = evalCp / 100;
  return `${val >= 0 ? '+' : ''}${val.toFixed(1)}`;
}

export const ThinkingCoachCard: React.FC<ThinkingCoachCardProps> = ({
  open,
  evaluating,
  moveInput,
  feedback,
  selectionNotice,
  onMoveInputChange,
  onSubmitMove,
  onPlayMove,
  onDismissForTurn,
  onDisableForever
}) => {
  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveInput.trim() || evaluating) return;
    onSubmitMove(moveInput);
  };

  return (
    <div className="thinking-coach-card" role="region" aria-label="Next move coach">
      <div className="tcc-header">
        <div className="tcc-title-wrap">
          <MessageSquare size={15} className="tcc-icon" />
          <span className="tcc-title">What are you thinking as your next move?</span>
        </div>
        <button
          type="button"
          className="tcc-close-btn"
          onClick={onDismissForTurn}
          title="Dismiss for this turn"
          aria-label="Dismiss prompt for this turn"
        >
          <X size={14} />
        </button>
      </div>

      <form className="tcc-form" onSubmit={handleSubmit}>
        <input
          type="text"
          className="tcc-input"
          placeholder="e.g. Nf3, Qxe4, Red8, O-O, or g1f3..."
          value={moveInput}
          onChange={(e) => onMoveInputChange(e.target.value)}
          disabled={evaluating}
          autoFocus
        />
        <button
          type="submit"
          className="tcc-submit-btn"
          disabled={evaluating || !moveInput.trim()}
        >
          <Send size={13} />
          <span>{evaluating ? 'Checking...' : 'Check'}</span>
        </button>
      </form>

      {selectionNotice && (
        <div className={`tcc-selection-notice ${selectionNotice.kind}`}>
          {selectionNotice.text}
        </div>
      )}

      <div className="tcc-pgn-guide" title="Standard PGN / Algebraic Chess Notation">
        <span className="tcc-pgn-label">Pieces:</span>
        <span><strong>K</strong> King · <strong>Q</strong> Queen · <strong>R</strong> Rook · <strong>B</strong> Bishop · <strong>N</strong> Knight · Pawn = square (<code>e4</code>)</span>
        <span className="tcc-pgn-examples">
          Move: <code>Nf3</code> · Capture: <code>Bxc4</code> / <code>exd5</code> · Exact piece: <code>Red8</code> · Castle: <code>O-O</code>
        </span>
      </div>

      {feedback && (
        <div className={`tcc-feedback ${feedback.valid ? `q-${feedback.quality || 'good'}` : 'invalid'}`}>
          {!feedback.valid ? (
            <div className="tcc-feedback-text">{feedback.error}</div>
          ) : (
            <>
              <div className="tcc-feedback-head">
                <span className={`tcc-quality-badge q-${feedback.quality || 'good'}`}>
                  {QUALITY_LABELS[feedback.quality || 'good']}
                </span>
                <strong className="tcc-move-san">{feedback.san}</strong>
                <span className="tcc-eval">
                  {formatEvalText(feedback.evalAfterCp, feedback.mateAfter)}
                </span>
                <span className="tcc-summary">{feedback.summary}</span>
              </div>
              {feedback.details && <div className="tcc-feedback-text">{feedback.details}</div>}
              {feedback.bestMoveSan &&
                feedback.bestMoveSan !== feedback.san &&
                (feedback.quality === 'inaccuracy' ||
                  feedback.quality === 'mistake' ||
                  feedback.quality === 'blunder') && (
                  <div className="tcc-alt-hint">
                    <Sparkles size={13} />
                    <span>
                      Stronger on this board: <strong>{feedback.bestMoveSan}</strong>
                    </span>
                  </div>
                )}
              {feedback.from && feedback.to && (
                <div className="tcc-feedback-actions">
                  <button
                    type="button"
                    className="tcc-play-btn"
                    onClick={() => onPlayMove(feedback.from!, feedback.to!, feedback.promotion)}
                  >
                    <Play size={12} />
                    <span>Play {feedback.san}</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <div className="tcc-footer">
        <span className="tcc-hint-note">Prompts after 30s of thinking</span>
        <button
          type="button"
          className="tcc-disable-btn"
          onClick={onDisableForever}
          title="Turn off 30s prompts until you turn them back on"
        >
          <BellOff size={12} />
          <span>Turn off prompts</span>
        </button>
      </div>
    </div>
  );
};
