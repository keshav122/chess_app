import React, { useState } from 'react';
import { Chess } from 'chess.js';
import { BookOpen, CheckCircle2, ChevronRight, Lightbulb, RotateCcw } from 'lucide-react';
import { ChessBoard, BoardThemeId } from './ChessBoard';
import { PieceSetId } from './ChessPieceSvg';
import { CHESS_LESSONS, ChessLesson } from '../data/lessons';
import { PlayerProfile, completeLesson } from '../services/profileService';
import { playChessSound } from '../utils/sound';

interface LessonsPanelProps {
  profile: PlayerProfile;
  onProfileUpdate: (p: PlayerProfile) => void;
  pieceSet?: PieceSetId;
  boardTheme?: BoardThemeId;
}

export const LessonsPanel: React.FC<LessonsPanelProps> = ({
  profile,
  onProfileUpdate,
  pieceSet = 'classic',
  boardTheme = 'green'
}) => {
  const [selectedLesson, setSelectedLesson] = useState<ChessLesson>(CHESS_LESSONS[0]);
  const [stepIdx, setStepIdx] = useState(0);
  const [stepStatus, setStepStatus] = useState<'playing' | 'solved' | 'wrong'>('playing');
  const [showHint, setShowHint] = useState(false);

  const completedIds = profile.completedLessons || [];
  const step = selectedLesson.steps[stepIdx];
  const turnColor: 'w' | 'b' = step.fen.split(' ')[1] === 'b' ? 'b' : 'w';

  const selectLesson = (lesson: ChessLesson) => {
    setSelectedLesson(lesson);
    setStepIdx(0);
    setStepStatus('playing');
    setShowHint(false);
  };

  const handleMove = (from: string, to: string, promotion?: string): boolean => {
    if (stepStatus === 'solved') return false;
    const game = new Chess(step.fen);
    const move = game.move({ from, to, promotion: promotion || 'q' });
    if (!move) return false;

    const uci = `${from}${to}${move.promotion || ''}`;
    if (uci === step.bestUci || move.san === step.bestSan) {
      playChessSound('capture');
      setStepStatus('solved');
      if (stepIdx === selectedLesson.steps.length - 1) {
        void completeLesson(selectedLesson.id).then(onProfileUpdate);
      }
      return true;
    } else {
      playChessSound('error');
      setStepStatus('wrong');
      return false;
    }
  };

  const nextStep = () => {
    if (stepIdx < selectedLesson.steps.length - 1) {
      setStepIdx((i) => i + 1);
      setStepStatus('playing');
      setShowHint(false);
    }
  };

  const displayFen =
    stepStatus === 'solved'
      ? (() => {
          const g = new Chess(step.fen);
          g.move({
            from: step.bestUci.slice(0, 2),
            to: step.bestUci.slice(2, 4),
            promotion: step.bestUci[4]
          });
          return g.fen();
        })()
      : step.fen;

  return (
    <div className="trainer-layout">
      <div className="trainer-board-col">
        <div className="trainer-header-bar">
          <div>
            <span className="badge-pill">{selectedLesson.category}</span>
            <span className="muted-text" style={{ marginLeft: 10 }}>
              Step {stepIdx + 1} of {selectedLesson.steps.length} • {selectedLesson.title}
            </span>
          </div>
          <div className="trainer-actions">
            <button className="btn-ghost" onClick={() => setShowHint((h) => !h)}>
              <Lightbulb size={15} /> {showHint ? 'Hide Hint' : 'Hint'}
            </button>
            <button
              className="btn-ghost"
              onClick={() => {
                setStepStatus('playing');
                setShowHint(false);
              }}
            >
              <RotateCcw size={15} /> Retry
            </button>
          </div>
        </div>

        <ChessBoard
          fen={displayFen}
          orientation={turnColor}
          interactive={stepStatus !== 'solved'}
          allowedColor={turnColor}
          arrows={
            showHint && stepStatus !== 'solved'
              ? [{ from: step.bestUci.slice(0, 2), to: step.bestUci.slice(2, 4), color: 'rgba(129, 182, 76, 0.85)' }]
              : []
          }
          pieceSet={pieceSet}
          boardTheme={boardTheme}
          onMove={handleMove}
        />
      </div>

      <div className="trainer-side-col">
        <div className="side-card">
          <div className="side-card-head">
            <BookOpen size={17} />
            <h3>{selectedLesson.title}</h3>
          </div>
          <p className="muted small">{selectedLesson.summary}</p>
          <div className="lesson-prompt-box">
            <strong>Task:</strong> {step.prompt}
          </div>
          {showHint && stepStatus !== 'solved' && (
            <div className="lesson-hint-box">Hint: {step.hint}</div>
          )}
          {stepStatus === 'wrong' && (
            <div className="lesson-feedback wrong">Not quite—try another move or use Hint!</div>
          )}
          {stepStatus === 'solved' && (
            <div className="lesson-feedback solved">
              <div>
                <strong>Correct! ({step.bestSan})</strong>
                <p className="small">{step.explanation}</p>
              </div>
              {stepIdx < selectedLesson.steps.length - 1 ? (
                <button className="btn-primary btn-sm" onClick={nextStep}>
                  Next Step <ChevronRight size={14} />
                </button>
              ) : (
                <span className="accent-green small">
                  <CheckCircle2 size={14} /> Lesson Completed!
                </span>
              )}
            </div>
          )}
        </div>

        <div className="side-card">
          <h4 className="side-card-title">All Guided Lessons</h4>
          <div className="lessons-list">
            {CHESS_LESSONS.map((lesson) => {
              const done = completedIds.includes(lesson.id);
              const active = lesson.id === selectedLesson.id;
              return (
                <button
                  key={lesson.id}
                  className={`lesson-item-btn ${active ? 'active' : ''}`}
                  onClick={() => selectLesson(lesson)}
                >
                  <div>
                    <strong>{lesson.title}</strong>
                    <span className="muted small">
                      {lesson.category} • {lesson.level} • {lesson.steps.length} steps
                    </span>
                  </div>
                  {done && <CheckCircle2 size={16} className="accent-green" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
