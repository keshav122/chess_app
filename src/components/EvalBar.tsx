import React from 'react';

interface EvalBarProps {
  evalCp: number; // from White's perspective
  mateIn: number | null;
  orientation?: 'w' | 'b';
}

export const EvalBar: React.FC<EvalBarProps> = ({ evalCp, mateIn, orientation = 'w' }) => {
  // Convert centipawns to White percentage [5..95] using sigmoid
  let whitePct = 50;
  if (mateIn !== null) {
    whitePct = mateIn > 0 ? 98 : 2;
  } else {
    const clamped = Math.max(-1200, Math.min(1200, evalCp));
    whitePct = 50 + 48 * (2 / (1 + Math.exp(-0.004 * clamped)) - 1);
  }

  const label =
    mateIn !== null
      ? `M${Math.abs(mateIn)}`
      : `${evalCp >= 0 ? '+' : ''}${(evalCp / 100).toFixed(1)}`;

  const isWhiteWinning = mateIn !== null ? mateIn > 0 : evalCp >= 0;

  return (
    <div className={`eval-bar-container ${orientation === 'b' ? 'eval-flipped' : ''}`}>
      <div className="eval-bar-black" />
      <div className="eval-bar-white" style={{ height: `${whitePct}%` }} />
      <span className={`eval-bar-label ${isWhiteWinning ? 'eval-label-bottom' : 'eval-label-top'}`}>
        {label}
      </span>
    </div>
  );
};
