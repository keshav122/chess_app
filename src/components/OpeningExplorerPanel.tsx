import React, { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { Compass, RotateCcw, Undo2 } from 'lucide-react';
import { ChessBoard, BoardThemeId } from './ChessBoard';
import { PieceSetId } from './ChessPieceSvg';
import { PlayerProfile } from '../services/profileService';
import { classifyOpening } from '../data/openings';
import { deriveOutcomeFromResult } from '../engine/insightsExtractor';

interface OpeningExplorerPanelProps {
  profile: PlayerProfile;
  pieceSet?: PieceSetId;
  boardTheme?: BoardThemeId;
}

interface NextMoveStat {
  san: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
}

export const OpeningExplorerPanel: React.FC<OpeningExplorerPanelProps> = ({
  profile,
  pieceSet = 'classic',
  boardTheme = 'green'
}) => {
  const [lineSan, setLineSan] = useState<string[]>([]);
  const [orientation, setOrientation] = useState<'w' | 'b'>('w');

  const { fen, openingLabel } = useMemo(() => {
    const chess = new Chess();
    for (const san of lineSan) {
      try {
        chess.move(san);
      } catch {
        break;
      }
    }
    const op = classifyOpening(lineSan);
    return {
      fen: chess.fen(),
      openingLabel: lineSan.length > 0 ? `${op.eco} — ${op.name}` : 'Starting Position'
    };
  }, [lineSan]);

  const continuations = useMemo(() => {
    const map = new Map<string, NextMoveStat>();
    let matchingGames = 0;

    for (const m of profile.matches) {
      const moves = m.movesSan || [];
      if (moves.length <= lineSan.length) continue;
      let matches = true;
      for (let i = 0; i < lineSan.length; i++) {
        if (moves[i] !== lineSan[i]) {
          matches = false;
          break;
        }
      }
      if (!matches) continue;
      matchingGames += 1;
      const nextSan = moves[lineSan.length];
      const row = map.get(nextSan) || { san: nextSan, games: 0, wins: 0, draws: 0, losses: 0 };
      row.games += 1;
      const out = m.outcome || deriveOutcomeFromResult(m.result, m.userColor || 'w');
      if (out === 'win') row.wins += 1;
      else if (out === 'draw') row.draws += 1;
      else row.losses += 1;
      map.set(nextSan, row);
    }

    return {
      matchingGames,
      moves: Array.from(map.values()).sort((a, b) => b.games - a.games)
    };
  }, [profile.matches, lineSan]);

  const handleBoardMove = (from: string, to: string, promotion?: string) => {
    const chess = new Chess(fen);
    const mv = chess.move({ from, to, promotion: promotion || 'q' });
    if (!mv) return false;
    setLineSan((prev) => [...prev, mv.san]);
    return true;
  };

  return (
    <div className="trainer-layout">
      <div className="trainer-board-col">
        <div className="trainer-header-bar">
          <div>
            <span className="badge-pill">Opening Explorer</span>
            <span className="muted-text" style={{ marginLeft: 10 }}>{openingLabel}</span>
          </div>
          <div className="trainer-actions">
            <button
              className="btn-ghost"
              onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
            >
              Flip
            </button>
            <button
              className="btn-ghost"
              disabled={lineSan.length === 0}
              onClick={() => setLineSan((prev) => prev.slice(0, -1))}
            >
              <Undo2 size={15} /> Back
            </button>
            <button className="btn-ghost" onClick={() => setLineSan([])}>
              <RotateCcw size={15} /> Reset
            </button>
          </div>
        </div>

        <ChessBoard
          fen={fen}
          orientation={orientation}
          interactive={true}
          allowedColor="both"
          pieceSet={pieceSet}
          boardTheme={boardTheme}
          onMove={handleBoardMove}
        />
      </div>

      <div className="trainer-side-col">
        <div className="side-card">
          <div className="side-card-head">
            <Compass size={17} />
            <h3>Your Repertoire Tree</h3>
          </div>
          <p className="muted small">
            {lineSan.length > 0 ? `Line: ${lineSan.join(' ')}` : 'Play moves on the board or click a continuation below.'}
          </p>
          <p className="muted small">
            {continuations.matchingGames} of your recorded games reach this position.
          </p>

          {continuations.moves.length === 0 ? (
            <p className="muted small" style={{ marginTop: 12 }}>
              No recorded continuations from your games at this position yet. Play or import games to populate your tree!
            </p>
          ) : (
            <div className="explorer-moves-list">
              {continuations.moves.map((cm) => {
                const winPct = Math.round((cm.wins / cm.games) * 100);
                const drawPct = Math.round((cm.draws / cm.games) * 100);
                const lossPct = Math.max(0, 100 - winPct - drawPct);
                return (
                  <button
                    key={cm.san}
                    className="explorer-move-row"
                    onClick={() => setLineSan((prev) => [...prev, cm.san])}
                  >
                    <strong className="explorer-san">{cm.san}</strong>
                    <span className="muted small">{cm.games} games</span>
                    <div className="explorer-bar">
                      <span className="eb-win" style={{ width: `${winPct}%` }} />
                      <span className="eb-draw" style={{ width: `${drawPct}%` }} />
                      <span className="eb-loss" style={{ width: `${lossPct}%` }} />
                    </div>
                    <span className="small">{winPct}% W</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
