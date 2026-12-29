import { MistakeScenario } from '../engine/gameAnalyzer';

export const STARTER_SCENARIOS: MistakeScenario[] = [
  {
    id: 'starter_fork_1',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    playerColor: 'w',
    playedMoveSan: 'Nc3',
    playedMoveUci: 'b1c3',
    bestMoveSan: 'Qxf7#',
    bestMoveUci: 'h5f7',
    category: 'missed_mate',
    explanation: 'Always check forcing captures near the enemy king — Qxf7# is Scholar\'s Mate!',
    evalLoss: 1000,
    opponent: 'Starter Drill'
  },
  {
    id: 'starter_tactic_1',
    fen: 'r2qkb1r/ppp2ppp/2n1bn2/3pp3/4P3/1NN5/PPPP1PPP/R1BQKB1R w KQkq - 0 6',
    playerColor: 'w',
    playedMoveSan: 'Be2',
    playedMoveUci: 'f1e2',
    bestMoveSan: 'exd5',
    bestMoveUci: 'e4d5',
    category: 'opening_error',
    explanation: 'Central tension: exd5 wins space and forces Black to recapture awkwardly.',
    evalLoss: 120,
    opponent: 'Starter Drill'
  },
  {
    id: 'starter_hanging_1',
    fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R b KQkq - 0 5',
    playerColor: 'b',
    playedMoveSan: 'Nxe4',
    playedMoveUci: 'f6e4',
    bestMoveSan: 'd6',
    bestMoveUci: 'd7d6',
    category: 'hanging_piece',
    explanation: 'The e4 pawn is defended by d3! Nxe4 loses a knight.',
    evalLoss: 310,
    opponent: 'Starter Drill'
  },
  {
    id: 'starter_backrank_1',
    fen: '6k1/5ppp/8/8/8/8/1R3PPP/4R1K1 w - - 0 1',
    playerColor: 'w',
    playedMoveSan: 'Rbe2',
    playedMoveUci: 'b2e2',
    bestMoveSan: 'Re8#',
    bestMoveUci: 'e1e8',
    category: 'missed_mate',
    explanation: 'Back-rank checkmate! Re8# wins immediately because Black\'s king has no luft.',
    evalLoss: 1000,
    opponent: 'Starter Drill'
  },
  {
    id: 'starter_endgame_1',
    fen: '8/8/4k3/8/4PK2/8/8/8 w - - 0 1',
    playerColor: 'w',
    playedMoveSan: 'e5',
    playedMoveUci: 'e4e5',
    bestMoveSan: 'Kg5',
    bestMoveUci: 'f4g5',
    category: 'endgame_error',
    explanation: 'In King & Pawn endgames, lead with your King! Kg5 seizes space in front of the pawn.',
    evalLoss: 180,
    opponent: 'Starter Drill'
  }
];
