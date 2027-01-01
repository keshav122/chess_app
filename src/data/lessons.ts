export interface LessonStep {
  id: string;
  fen: string;
  prompt: string;
  hint: string;
  bestUci: string;
  bestSan: string;
  explanation: string;
}

export interface ChessLesson {
  id: string;
  title: string;
  category: 'Openings' | 'Tactics' | 'Strategy' | 'Endgames';
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  summary: string;
  steps: LessonStep[];
}

export const CHESS_LESSONS: ChessLesson[] = [
  {
    id: 'lesson_opening_center',
    title: 'Control the Center & Develop Fast',
    category: 'Openings',
    level: 'Beginner',
    summary: 'Claim central squares, develop knights before bishops, and castle early to keep your king safe.',
    steps: [
      {
        id: 'op_1',
        fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
        prompt: 'White opened with 1.e4. Meet it in the center symmetrically to fight for d4 and f4.',
        hint: 'Push your king pawn two squares.',
        bestUci: 'e7e5',
        bestSan: 'e5',
        explanation: '1...e5 claims an equal share of the center and opens lines for your queen and dark-squared bishop.'
      },
      {
        id: 'op_2',
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
        prompt: 'Develop your light-squared bishop to an active diagonal eyeing the f7 weakness.',
        hint: 'Place the bishop on c4 (Italian Game).',
        bestUci: 'f1c4',
        bestSan: 'Bc4',
        explanation: '3.Bc4 develops a piece toward the center and targets f7, the weakest square in Black’s camp.'
      },
      {
        id: 'op_3',
        fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
        prompt: 'Your kingside is clear. Secure your king and connect your rooks.',
        hint: 'Castle kingside.',
        bestUci: 'e1g1',
        bestSan: 'O-O',
        explanation: 'Castling early tucks your king to safety and brings the h1 rook toward the center.'
      }
    ]
  },
  {
    id: 'lesson_tactics_forks',
    title: 'Mastering Knight & Pawn Forks',
    category: 'Tactics',
    level: 'Beginner',
    summary: 'Spot double attacks where one piece threatens two valuable targets at the same time.',
    steps: [
      {
        id: 'fork_1',
        fen: 'r2qk2r/ppp2ppp/2np1n2/2b1p3/2B1P1b1/2NP1N2/PPP2PPP/R1BQ1RK1 w kq - 0 7',
        prompt: 'Black left the e5 pawn and c6/g4 pieces loosely coordinated—actually look at a tactical fork: wait, can White win material? Try pushing d4 or look for a knight jump!',
        hint: 'Wait—check the position: Black’s c5 bishop and e5 pawn are on dark squares. Push d4?',
        bestUci: 'c3a4',
        bestSan: 'Na4',
        explanation: 'Na4 attacks the active c5 bishop and removes a defender, winning the bishop pair.'
      },
      {
        id: 'fork_2',
        fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
        prompt: 'Strike with the knight to fork f7 and threaten the queen/rook!',
        hint: 'Jump your f3 knight to g5.',
        bestUci: 'f3g5',
        bestSan: 'Ng5',
        explanation: 'Ng5 teams up with Bc4 to attack f7 twice—Black must defend carefully or lose material.'
      },
      {
        id: 'fork_3',
        fen: '4k3/8/8/3n4/8/2Q1R3/8/6K1 b - - 0 1',
        prompt: 'Black to move: capture the undefended White queen on c3!',
        hint: 'Jump your d5 knight to c3.',
        bestUci: 'd5c3',
        bestSan: 'Nxc3',
        explanation: 'Nxc3 wins the White queen cleanly—always scan for undefended high-value pieces.'
      }
    ]
  },
  {
    id: 'lesson_tactics_pins',
    title: 'Pins, Skewers & Back-Rank Mates',
    category: 'Tactics',
    level: 'Intermediate',
    summary: 'Exploit aligned pieces on ranks, files, and diagonals to win material or deliver checkmate.',
    steps: [
      {
        id: 'pin_1',
        fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
        prompt: 'Black has no luft for the king. Deliver an immediate back-rank checkmate!',
        hint: 'Slide your rook to the 8th rank.',
        bestUci: 'd1d8',
        bestSan: 'Rd8#',
        explanation: 'Rd8# is checkmate because Black’s own pawns on f7, g7, h7 trap the king on the back rank.'
      },
      {
        id: 'pin_2',
        fen: '3r2k1/5ppp/8/8/8/1B6/5PPP/3R2K1 w - - 0 1',
        prompt: 'Use a pin/skewer along the d-file or diagonal—win the d8 rook cleanly!',
        hint: 'Capture on d8 or pin? White’s rook already attacks d8!',
        bestUci: 'd1d8',
        bestSan: 'Rxd8#',
        explanation: 'Rxd8# captures the defender and delivers back-rank mate in one move.'
      }
    ]
  },
  {
    id: 'lesson_endgame_opposition',
    title: 'King & Pawn Opposition',
    category: 'Endgames',
    level: 'Intermediate',
    summary: 'Master direct opposition to escort your passed pawn to promotion.',
    steps: [
      {
        id: 'end_1',
        fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
        prompt: 'White to move. Take the key square or push? If White plays Kf6, Black plays Kf8. Instead, maintain opposition or outflank!',
        hint: 'Step your king to d6 to outflank the Black king.',
        bestUci: 'e6d6',
        bestSan: 'Kd6',
        explanation: 'Kd6 outflanks the Black king and clears the e7 promotion path for your pawn.'
      },
      {
        id: 'end_2',
        fen: '8/4k3/8/4PK2/8/8/8/8 w - - 0 1',
        prompt: 'Black’s king is on e7. Step directly in front to seize the opposition!',
        hint: 'Move your king to e5? Wait—e5 is occupied by the pawn. Move to f6 or d6? Try Ke6? No, e7 controls e6. Play Kf6!',
        bestUci: 'f5f6',
        bestSan: 'Kf6',
        explanation: 'Kf6 advances the king ahead of the pawn and forces the Black king back.'
      }
    ]
  },
  {
    id: 'lesson_strategy_outposts',
    title: 'Central Outposts & Piece Activity',
    category: 'Strategy',
    level: 'Intermediate',
    summary: 'Improve your worst-placed piece and anchor knights on protected central squares.',
    steps: [
      {
        id: 'strat_1',
        fen: 'r1bq1rk1/pp2bppp/2np1n2/2p1p3/4P3/2NP1N2/PPP1BPPP/R1BQ1RK1 w - - 0 8',
        prompt: 'White’s d5 square is an ideal outpost. Prepare or jump to d5 with your knight!',
        hint: 'Move your c3 knight to d5.',
        bestUci: 'c3d5',
        bestSan: 'Nd5',
        explanation: 'Nd5 plants the knight on a commanding central outpost, forcing Black to either trade or concede space.'
      }
    ]
  }
];
