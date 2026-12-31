import React, { useState, useMemo } from 'react';
import { Chess, Square } from 'chess.js';
import { ChessPieceSvg, PieceSetId } from './ChessPieceSvg';

export type BoardThemeId = 'green' | 'wood' | 'slate' | 'royal';

export interface BoardArrow {
  from: string;
  to: string;
  color: string;
}

export interface SquareSelectInfo {
  square: string;
  piece: { type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k'; color: 'w' | 'b' } | null;
  isOwnPiece: boolean;
  isOpponentPiece: boolean;
}

interface ChessBoardProps {
  fen: string;
  orientation?: 'w' | 'b';
  interactive?: boolean;
  allowedColor?: 'w' | 'b' | 'both';
  lastMove?: { from: string; to: string } | null;
  arrows?: BoardArrow[];
  pieceSet?: PieceSetId;
  boardTheme?: BoardThemeId;
  customLegalMoves?: (fromSq: string) => { to: string; captured: boolean }[];
  customInCheck?: boolean;
  onMove?: (from: string, to: string, promotion?: string) => boolean | void;
  onSquareSelect?: (info: SquareSelectInfo) => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function squareCenter(sq: string, orientation: 'w' | 'b'): { x: number; y: number } {
  const fileIdx = FILES.indexOf(sq[0]);
  const rankIdx = RANKS.indexOf(sq[1]);
  const col = orientation === 'w' ? fileIdx : 7 - fileIdx;
  const row = orientation === 'w' ? rankIdx : 7 - rankIdx;
  return { x: col * 12.5 + 6.25, y: row * 12.5 + 6.25 };
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  orientation = 'w',
  interactive = true,
  allowedColor = 'both',
  lastMove = null,
  arrows = [],
  pieceSet = 'classic',
  boardTheme = 'green',
  customLegalMoves,
  customInCheck,
  onMove,
  onSquareSelect
}) => {
  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<string | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: string; to: string; color: 'w' | 'b' } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const legalTargets = useMemo(() => {
    if (!selectedSq || !interactive) return new Map<string, boolean>();
    const map = new Map<string, boolean>();
    if (customLegalMoves) {
      for (const m of customLegalMoves(selectedSq)) {
        map.set(m.to, m.captured);
      }
      return map;
    }
    const moves = chess.moves({ square: selectedSq as Square, verbose: true });
    for (const m of moves) {
      map.set(m.to, Boolean(m.captured));
    }
    return map;
  }, [chess, selectedSq, interactive, customLegalMoves]);

  const checkSquare = useMemo(() => {
    const inCheck = customInCheck !== undefined ? customInCheck : chess.inCheck();
    if (!inCheck) return null;
    const turn = chess.turn();
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type === 'k' && p.color === turn) {
          return `${FILES[c]}${RANKS[r]}`;
        }
      }
    }
    return null;
  }, [chess, customInCheck]);

  const canControlPiece = (pieceColor: 'w' | 'b') => {
    if (!interactive) return false;
    if (chess.turn() !== pieceColor) return false;
    if (allowedColor !== 'both' && allowedColor !== pieceColor) return false;
    return true;
  };

  const tryMove = (from: string, to: string) => {
    if (customLegalMoves) {
      const matching = customLegalMoves(from).filter((m) => m.to === to);
      if (matching.length === 0) return false;
      setSelectedSq(null);
      onMove?.(from, to);
      return true;
    }

    const moves = chess.moves({ square: from as Square, verbose: true });
    const matching = moves.filter((m) => m.to === to);
    if (matching.length === 0) return false;

    const isPromo = matching.some((m) => m.promotion);
    if (isPromo) {
      setPendingPromo({ from, to, color: chess.turn() });
      setSelectedSq(null);
      return true;
    }

    setSelectedSq(null);
    onMove?.(from, to);
    return true;
  };

  const handleSquareClick = (sq: string) => {
    if (!interactive) return;

    if (selectedSq) {
      if (selectedSq === sq) {
        setSelectedSq(null);
        onSquareSelect?.({ square: sq, piece: null, isOwnPiece: false, isOpponentPiece: false });
        return;
      }
      if (legalTargets.has(sq)) {
        tryMove(selectedSq, sq);
        return;
      }
    }

    const piece = chess.get(sq as Square);
    if (piece && canControlPiece(piece.color)) {
      setSelectedSq(sq);
      onSquareSelect?.({
        square: sq,
        piece: { type: piece.type, color: piece.color },
        isOwnPiece: true,
        isOpponentPiece: false
      });
    } else if (piece) {
      setSelectedSq(null);
      onSquareSelect?.({
        square: sq,
        piece: { type: piece.type, color: piece.color },
        isOwnPiece: false,
        isOpponentPiece: true
      });
    } else {
      setSelectedSq(null);
      onSquareSelect?.({
        square: sq,
        piece: null,
        isOwnPiece: false,
        isOpponentPiece: false
      });
    }
  };

  const displayRanks = orientation === 'w' ? RANKS : [...RANKS].reverse();
  const displayFiles = orientation === 'w' ? FILES : [...FILES].reverse();
  const boardGrid = chess.board();

  return (
    <div className={`chessboard-wrapper theme-${boardTheme}`}>
      <div className="chessboard-grid">
        {displayRanks.map((rank, rIdx) =>
          displayFiles.map((file, fIdx) => {
            const sq = `${file}${rank}`;
            const actualR = RANKS.indexOf(rank);
            const actualF = FILES.indexOf(file);
            const isLight = (actualR + actualF) % 2 === 0;
            const piece = boardGrid[actualR][actualF];
            const isSelected = selectedSq === sq;
            const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);
            const isCheck = checkSquare === sq;
            const isLegal = legalTargets.has(sq);
            const isCapture = legalTargets.get(sq) === true;

            return (
              <div
                key={sq}
                className={`board-square ${isLight ? 'sq-light' : 'sq-dark'} ${isSelected ? 'sq-selected' : ''} ${isLast ? 'sq-last' : ''} ${isCheck ? 'sq-check' : ''}`}
                onClick={() => handleSquareClick(sq)}
                onDragOver={(e) => {
                  if (interactive) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragFrom && dragFrom !== sq) {
                    tryMove(dragFrom, sq);
                  }
                  setDragFrom(null);
                }}
              >
                {fIdx === 0 && <span className="coord-rank">{rank}</span>}
                {rIdx === 7 && <span className="coord-file">{file}</span>}

                {isLegal && !isCapture && <span className="legal-dot" />}
                {isLegal && isCapture && <span className="legal-capture-ring" />}

                {piece && (
                  <div
                    className={`piece-container ${canControlPiece(piece.color) ? 'piece-draggable' : ''}`}
                    draggable={canControlPiece(piece.color)}
                    onDragStart={() => {
                      if (canControlPiece(piece.color)) {
                        setDragFrom(sq);
                        setSelectedSq(sq);
                      }
                    }}
                    onDragEnd={() => setDragFrom(null)}
                  >
                    <ChessPieceSvg type={piece.type} color={piece.color} pieceSet={pieceSet} />
                  </div>
                )}
              </div>
            );
          })
        )}

        {arrows.length > 0 && (
          <svg className="board-arrows-overlay" viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs>
              {arrows.map((a, idx) => (
                <marker
                  key={`m_${idx}`}
                  id={`arrowhead_${idx}`}
                  markerWidth="3.5"
                  markerHeight="3.5"
                  refX="2.3"
                  refY="1.75"
                  orient="auto"
                >
                  <polygon points="0 0, 3.5 1.75, 0 3.5" fill={a.color} />
                </marker>
              ))}
            </defs>
            {arrows.map((a, idx) => {
              const p1 = squareCenter(a.from, orientation);
              const p2 = squareCenter(a.to, orientation);
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const len = Math.hypot(dx, dy) || 1;
              const endX = p2.x - (dx / len) * 2.4;
              const endY = p2.y - (dy / len) * 2.4;
              return (
                <line
                  key={`arr_${idx}`}
                  x1={p1.x}
                  y1={p1.y}
                  x2={endX}
                  y2={endY}
                  stroke={a.color}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  opacity="0.88"
                  markerEnd={`url(#arrowhead_${idx})`}
                />
              );
            })}
          </svg>
        )}
      </div>

      {pendingPromo && (
        <div className="promo-modal-backdrop" onClick={() => setPendingPromo(null)}>
          <div className="promo-modal" onClick={(e) => e.stopPropagation()}>
            <div className="promo-title">Promote Pawn</div>
            <div className="promo-choices">
              {(['q', 'r', 'b', 'n'] as const).map((p) => (
                <button
                  key={p}
                  className="promo-btn"
                  onClick={() => {
                    onMove?.(pendingPromo.from, pendingPromo.to, p);
                    setPendingPromo(null);
                  }}
                >
                  <ChessPieceSvg type={p} color={pendingPromo.color} pieceSet={pieceSet} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
