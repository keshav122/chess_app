import React from 'react';

export type PieceSetId = 'classic' | 'royal';

interface PieceProps {
  type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
  color: 'w' | 'b';
  pieceSet?: PieceSetId;
  className?: string;
}

export const ChessPieceSvg: React.FC<PieceProps> = ({
  type,
  color,
  pieceSet = 'classic',
  className = ''
}) => {
  const fill = color === 'w' ? '#f8fafc' : '#1e293b';
  const stroke = color === 'w' ? '#1e293b' : '#0b0f17';
  const detailStroke = color === 'w' ? '#334155' : '#e2e8f0';
  const gold = color === 'w' ? '#d97706' : '#fbbf24';
  const accentFill = color === 'w' ? '#cbd5e1' : '#334155';

  if (pieceSet === 'royal') {
    return (
      <svg viewBox="0 0 45 45" className={`piece-svg ${className}`} aria-hidden="true">
        {/* Literal Foot Soldier (Pawn) */}
        {type === 'p' && (
          <g stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 39h21l-1.5-3.5h-18z" fill={fill} />
            <path d="M15.5 35.5l1.5-10.5h11l1.5 10.5z" fill={fill} />
            <path d="M13 24c0 5 3.5 8 5.5 9 2-1 5.5-4 5.5-9v-3H13z" fill={accentFill} />
            <path d="M18.5 22v9M15 26h7" stroke={gold} strokeWidth="1.3" />
            <circle cx="24" cy="16" r="4.5" fill={fill} />
            <path d="M19 15c0-4 2.5-6.5 5-6.5s5 2.5 5 6.5z" fill={accentFill} />
            <line x1="32" y1="35.5" x2="32" y2="8" stroke={detailStroke} strokeWidth="1.8" />
            <path d="M32 6l-2 4h4z" fill={gold} stroke={stroke} strokeWidth="1" />
          </g>
        )}

        {/* Literal Fortress Chariot / Keep (Rook) */}
        {type === 'r' && (
          <g stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 39h27v-3H9z" fill={fill} />
            <path d="M12 36v-3h21v3z" fill={accentFill} />
            <path d="M13 33V16h19v17z" fill={fill} />
            <path d="M11 16V9h4.5v3h4V9h6v3h4V9H34v7z" fill={fill} />
            <path d="M19 33v-7a3.5 3.5 0 0 1 7 0v7z" fill={accentFill} />
            <line x1="22.5" y1="9" x2="22.5" y2="4" stroke={gold} strokeWidth="1.5" />
            <path d="M22.5 4l6 2-6 2z" fill={gold} stroke="none" />
          </g>
        )}

        {/* Literal Armored Warhorse (Knight) */}
        {type === 'n' && (
          <g stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 39h25l-1.5-3.5h-22z" fill={fill} />
            <path
              d="M15 35.5c0-6 2-10 5-13l-4 1c-2.5.5-5-1-5-3.5 0-2 3-5 6-7l2-4 3.5 2.5c5-1 11.5 2.5 13 9.5 1 4.5.5 10-.5 14.5z"
              fill={fill}
            />
            <path d="M19 10.5c2-3 5.5-4 8.5-3-1.5 1.5-2 3-2 4.5" fill={gold} />
            <path d="M18 22c3-1 7 0 9 3" stroke={gold} strokeWidth="1.6" fill="none" />
            <circle cx="17.5" cy="16" r="1.1" fill={detailStroke} stroke="none" />
            <path d="M12.5 21.5l3 1" stroke={detailStroke} strokeWidth="1.2" />
          </g>
        )}

        {/* Literal War Elephant (Bishop / Gaja / Alfil) */}
        {type === 'b' && (
          <g stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 39h27l-1.5-3h-24z" fill={fill} />
            <rect x="13" y="28" width="4.5" height="8" rx="1" fill={fill} />
            <rect x="24.5" y="28" width="4.5" height="8" rx="1" fill={fill} />
            <path
              d="M12 29c-1-5 1-11 6-13 3-1.5 8-1.5 11.5.5 3.5 2 5 6 4.5 10.5-.2 2-1.5 3.5-3 3.5s-2.5-1-2.5-3c0-1.5.5-3-1-3.5-1 3-3 5-6 5H12z"
              fill={fill}
            />
            <path
              d="M32.5 21.5c3 1 5 3.5 4.5 6.5-.3 2-2 3.2-3.5 2.5-1-.5-.8-2 .2-2.2.8-.2 1-.9.8-1.8-.3-1.2-1.5-2-2.5-2.2"
              fill={fill}
            />
            <path d="M31 25.5c2 1.2 4.2 1 5.5-.5-1.5.3-3.2 0-4.5-1z" fill="#fef3c7" stroke={stroke} strokeWidth="1" />
            <path d="M23 18c-3.5 0-5.5 2.5-5 6 .5 2.5 2.5 3.5 4.5 2.5 1.5-.8 2-3.5 1.5-6-.2-1.5-.5-2.5-1-2.5z" fill={accentFill} />
            <circle cx="29.5" cy="19.5" r="1" fill={detailStroke} stroke="none" />
            <path d="M15 16.5l2-4.5h9l1.5 4.5z" fill={gold} />
            <path d="M14.5 17.5h12v4.5h-12z" fill={gold} opacity="0.85" />
          </g>
        )}

        {/* Literal Royal Queen / Counselor */}
        {type === 'q' && (
          <g stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 39h25l-1.5-3.5h-22z" fill={fill} />
            <path d="M13 35.5l4-14h11l4 14z" fill={fill} />
            <path d="M20 21.5l2.5 14 2.5-14" fill={accentFill} />
            <circle cx="22.5" cy="15.5" r="4.5" fill={fill} />
            <circle cx="21" cy="15" r="0.7" fill={detailStroke} stroke="none" />
            <circle cx="24" cy="15" r="0.7" fill={detailStroke} stroke="none" />
            <path d="M17.5 12.5l1.5-5 3.5 3 3.5-3 1.5 5z" fill={gold} />
            <circle cx="22.5" cy="6.5" r="1.2" fill={gold} />
          </g>
        )}

        {/* Literal Crowned King */}
        {type === 'k' && (
          <g stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 39h27l-1.5-3.5h-24z" fill={fill} />
            <path d="M12.5 35.5l3.5-13.5h13l3.5 13.5z" fill={fill} />
            <path d="M15.5 22h14l-1.5 3.5h-11z" fill={accentFill} />
            <path d="M22.5 25.5v10" stroke={gold} strokeWidth="2" />
            <circle cx="22.5" cy="16" r="4.6" fill={fill} />
            <path d="M18.5 17.5c1 3 2.5 4.5 4 4.5s3-1.5 4-4.5" fill={accentFill} />
            <circle cx="21" cy="15" r="0.75" fill={detailStroke} stroke="none" />
            <circle cx="24" cy="15" r="0.75" fill={detailStroke} stroke="none" />
            <path d="M17 12.5l1-5.5 4.5 2.5 4.5-2.5 1 5.5z" fill={gold} />
            <path d="M22.5 7V3.5M20.5 5h4" stroke={gold} strokeWidth="1.6" />
            <line x1="34" y1="35.5" x2="34" y2="17" stroke={gold} strokeWidth="1.6" />
            <circle cx="34" cy="16" r="2" fill={gold} />
          </g>
        )}
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 45 45" className={`piece-svg ${className}`} aria-hidden="true">
      {type === 'p' && (
        <path
          d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      )}
      {type === 'r' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" />
          <path d="M34 14l-3 3H14l-3-3" />
          <path d="M31 17v12.5H14V17" />
          <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" />
          <path d="M11 14h23" stroke={detailStroke} strokeWidth="1.2" />
        </g>
      )}
      {type === 'n' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" />
          <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" />
          <circle cx="15" cy="15.5" r="1" fill={detailStroke} stroke="none" />
        </g>
      )}
      {type === 'b' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z" />
          <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
          <circle cx="22.5" cy="8" r="2.5" />
          <path d="M17.5 26h10M15 30h15M22.5 15.5v5M20 18h5" stroke={detailStroke} strokeWidth="1.4" />
        </g>
      )}
      {type === 'q' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="6" cy="12" r="2.5" />
          <circle cx="14" cy="9" r="2.5" />
          <circle cx="22.5" cy="8" r="2.5" />
          <circle cx="31" cy="9" r="2.5" />
          <circle cx="39" cy="12" r="2.5" />
          <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z" />
          <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" />
          <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" stroke={detailStroke} strokeWidth="1.2" />
        </g>
      )}
      {type === 'k' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22.5 11.63V6M20 8h5" />
          <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
          <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" />
          <path d="M11.5 30c5.5-3 15.5-3 21 0M11.5 33.5c5.5-3 15.5-3 21 0M11.5 37c5.5-3 15.5-3 21 0" stroke={detailStroke} strokeWidth="1.2" />
        </g>
      )}
    </svg>
  );
};
