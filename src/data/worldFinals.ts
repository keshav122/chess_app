export interface TurningPoint {
  ply: number;
  label: string;
  description: string;
}

export interface WorldFinalGame {
  id: string;
  year: number;
  title: string;
  gameLabel: string;
  white: string;
  black: string;
  result: string;
  opening: string;
  location: string;
  summary: string;
  turningPoints?: TurningPoint[];
  pgn: string;
}

export const WORLD_FINALS: WorldFinalGame[] = [
  {
    id: '1886-steinitz-zukertort',
    year: 1886,
    title: 'First Official World Championship',
    gameLabel: 'Game 1',
    white: 'Johannes Zukertort',
    black: 'Wilhelm Steinitz',
    result: '0-1',
    opening: 'Queen\'s Gambit Declined, Slav',
    location: 'New York, USA',
    summary: 'The historic opening game of the first official World Chess Championship, won by Steinitz with a classic kingside attack.',
    pgn: '1. d4 d5 2. c4 c6 3. e3 Bf5 4. Nc3 e6 5. Nf3 Nd7 6. a3 Bd6 7. c5 Bc7 8. b4 e5 9. Be2 Ngf6 10. Bb2 e4 11. Nd2 h5 12. h3 Nf8 13. a4 Ng6 14. b5 Nh4 15. g3 Ng2+ 16. Kf1 Nxe3+ 17. fxe3 Bxg3 18. Kg2 Bc7 19. Qg1 Rh6 20. Kf1 Rg6 21. Qf2 Qd7 22. bxc6 bxc6 23. Rg1 Bxh3+ 24. Ke1 Ng4 25. Bxg4 Bxg4 26. Ne2 Qe7 27. Nf4 Rh6 28. Bc3 g5 29. Ne2 Rf6 30. Qg2 Rf3 31. Nf1 Rb8 32. Kd2 f5 33. a5 f4 34. Rh1 Qf7 35. Re1 fxe3+ 36. Nxe3 Rf2 37. Qxf2 Qxf2 38. Nxg4 Bf4+ 39. Kc2 hxg4 40. Bd2 e3 41. Bc1 Qg2 42. Kc3 Kd7 43. Rh7+ Ke6 44. Rh6+ Kf5 45. Bxe3 Bxe3 46. Rf1+ Bf4'
  },
  {
    id: '1921-capablanca-lasker',
    year: 1921,
    title: 'Capablanca vs Lasker',
    gameLabel: 'Game 10',
    white: 'Emanuel Lasker',
    black: 'Jose Raul Capablanca',
    result: '0-1',
    opening: 'Queen\'s Gambit Declined',
    location: 'Havana, Cuba',
    summary: 'Capablanca demonstrates crystal-clear endgame mastery, outplaying the long-reigning champion Lasker in a classic Queen\'s Gambit.',
    pgn: '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 Nbd7 7. Qc2 c5 8. cxd5 Nxd5 9. Bxe7 Qxe7 10. Nxd5 exd5 11. Bd3 g6 12. dxc5 Nxc5 13. O-O Bg4 14. Nd4 Rac8 15. Qd2 Nxd3 16. Qxd3 Qg5 17. Rfc1 Bh3 18. g3 Qe7 19. Qb3 Qe4 20. f3 Qe7 21. Kf2 Bd7 22. Qxd5 Rfe8 23. Qb3 Rxc1 24. Rxc1 Bc6 25. e4 Qd7 26. Ke3 Rd8 27. Qc3 Qd6 28. Qc5 Qxc5 29. Rxc5 Rd6 30. Nxc6 bxc6 31. Ra5 Rd7 32. Ra6 Rb7 33. b3 Rc7 34. Kd4 Kf8 35. Kc5 Ke7 36. Rxc6 Rd7 37. Ra6 Rc7+ 38. Kd4 Rd7+ 39. Ke3 Rc7 40. h4 h5 41. Kf4 f6 42. g4 hxg4 43. fxg4 Kf7 44. g5 fxg5+ 45. Kxg5 Rc5+ 46. Kf4 Rc7 47. h5 gxh5 48. Kg5 Re7 49. Kxh5 Rxe4 50. Rxa7+ Kf6 51. Ra6+ Kf5 52. Ra5+ Kf6 53. a3 Re3 54. b4 Rb3 55. Kg4 Ke6 56. Kf4 Kd6 57. Ke4 Kc6 58. Kd4 Kb6 59. Kc4 Rh3 60. Rb5+ Ka6 61. Ra5+ Kb6 62. a4 Rh4+ 63. Kd5 Rh5+ 64. Kc4 Rh4+ 65. Kb3 Rh3+ 66. Kc2 Rg3 67. Rf5 Ra3 68. a5+ Kb7'
  },
  {
    id: '1927-alekhine-capablanca',
    year: 1927,
    title: 'Alekhine vs Capablanca',
    gameLabel: 'Game 34 (Decisive)',
    white: 'Alexander Alekhine',
    black: 'Jose Raul Capablanca',
    result: '1-0',
    opening: 'Queen\'s Gambit Declined',
    location: 'Buenos Aires, Argentina',
    summary: 'The final game of the marathon 1927 match where Alekhine dethroned the "invincible" Capablanca.',
    pgn: '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Nbd7 5. e3 c6 6. a3 Be7 7. Nf3 O-O 8. Bd3 dxc4 9. Bxc4 Nd5 10. Bxe7 Qxe7 11. Ne4 N5f6 12. Ng3 c5 13. O-O Nb6 14. Ba2 cxd4 15. Nxd4 g6 16. Rc1 Bd7 17. Qe2 Rac8 18. e4 e5 19. Nf3 Kg7 20. h3 h6 21. Qd2 Be6 22. Bxe6 Qxe6 23. Qa5 Nc4 24. Qxa7 Nxb2 25. Rxc8 Rxc8 26. Qxb7 Nc4 27. Qb4 Ra8 28. Ra1 Qc6 29. a4 Nxe4 30. Nxe5 Qd6 31. Qxc4 Qxe5 32. Re1 Nd6 33. Qc1 Qf6 34. Ne4 Nxe4 35. Rxe4 Rb8 36. Re2 Ra8 37. Ra2 Ra5 38. Qc7 Qa6 39. Qc3+ Kh7 40. Rd2 Qb6 41. Rd7 Qb1+ 42. Kh2 Qb8+ 43. g3 Rf5 44. Qd4 Qe8 45. Rd5 Rf3 46. h4 Qh8 47. Qb6 Qa1 48. Kg2 Rf6 49. Qd4 Qxd4 50. Rxd4 Kg7 51. a5 Ra6 52. Ra4 Kf6 53. Kf3 Ke5 54. Ke3 h5 55. Kd3 Kd5 56. Kc3 Kc5 57. Ra2 Kb5 58. Kb3 Kc5 59. Kc3 Kb5 60. Kd4 Rd6+ 61. Ke5 Re6+ 62. Kf4 Ka6 63. Kg5 Re5+ 64. Kh6 Rf5 65. f4 Rc5 66. Ra3 Rc7 67. Kg7 Rd7 68. f5 gxf5 69. Kh6 f4 70. gxf4 Rd5 71. Kg7 Rf5 72. Ra4 Kb5 73. Re4 Ka6 74. Kh6 Rxa5 75. Re5 Ra1 76. Kxh5 Rg1 77. Rg5 Rf1 78. Rf5 Rg1 79. Rxf7 Kb6 80. Re7 Kc6 81. f5 Kd6 82. f6'
  },
  {
    id: '1960-tal-botvinnik',
    year: 1960,
    title: 'Tal vs Botvinnik',
    gameLabel: 'Game 6 (The Magician from Riga)',
    white: 'Mikhail Botvinnik',
    black: 'Mikhail Tal',
    result: '0-1',
    opening: 'King\'s Indian Defense',
    location: 'Moscow, USSR',
    summary: 'Mikhail Tal unleashes the famous 21...Nf4! knight sacrifice, shattering Botvinnik\'s position in one of the greatest World Championship games ever played.',
    turningPoints: [
      { ply: 41, label: 'Move 21: Tal\'s Nf4!!', description: 'Before 21...Nf4! — jump in and play the Magician\'s attack or defend as Botvinnik.' },
      { ply: 49, label: 'Move 25: ...fxe2', description: 'Tal\'s passed pawn storms down the board.' }
    ],
    pgn: '1. c4 Nf6 2. Nf3 g6 3. g3 Bg7 4. Bg2 O-O 5. d4 d6 6. Nc3 Nbd7 7. O-O e5 8. e4 c6 9. h3 Qb6 10. d5 cxd5 11. cxd5 Nc5 12. Ne1 Bd7 13. Nd3 Nxd3 14. Qxd3 Rfc8 15. Rb1 Nh5 16. Be3 Qb4 17. Qe2 Rc4 18. Rfc1 Rac8 19. Kh2 f5 20. exf5 Bxf5 21. Ra1 Nf4 22. gxf4 exf4 23. Bd2 Qxb2 24. Rab1 f3 25. Rxb2 fxe2 26. Rb3 Rd4 27. Be1 Be5+ 28. Kg1 Bf4 29. Nxe2 Rxc1 30. Nxd4 Rxe1+ 31. Bf1 Be4 32. Ne2 Be5 33. f4 Bf6 34. Rxb7 Bxd5 35. Rc7 Bxa2 36. Rxa7 Bc4 37. Ra8+ Kf7 38. Ra7+ Ke6 39. Ra3 d5 40. Kf2 Bh4+ 41. Kg2 Kd6 42. Ng3 Bxg3 43. Bxc4 dxc4 44. Kxg3 Kd5 45. Ra7 c3 46. Rc7 Kd4 47. Rd7+'
  },
  {
    id: '1972-fischer-spassky',
    year: 1972,
    title: 'Match of the Century: Fischer vs Spassky',
    gameLabel: 'Game 6',
    white: 'Bobby Fischer',
    black: 'Boris Spassky',
    result: '1-0',
    opening: 'Queen\'s Gambit Declined, Tartakower',
    location: 'Reykjavik, Iceland',
    summary: 'Fischer surprises Spassky by opening 1. c4 instead of 1. e4, then conducts a symphony of positional pressure that earns applause from Spassky himself.',
    pgn: '1. c4 e6 2. Nf3 d5 3. d4 Nf6 4. Nc3 Be7 5. Bg5 O-O 6. e3 h6 7. Bh4 b6 8. cxd5 Nxd5 9. Bxe7 Qxe7 10. Nxd5 exd5 11. Rc1 Be6 12. Qa4 c5 13. Qa3 Rc8 14. Bb5 a6 15. dxc5 bxc5 16. O-O Ra7 17. Be2 Nd7 18. Nd4 Qf8 19. Nxe6 fxe6 20. e4 d4 21. f4 Qe7 22. e5 Rb8 23. Bc4 Kh8 24. Qh3 Nf8 25. b3 a5 26. f5 exf5 27. Rxf5 Nh7 28. Rcf1 Qd8 29. Qg3 Re7 30. h4 Rbb7 31. e6 Rbc7 32. Qe5 Qe8 33. a4 Qd8 34. R1f2 Qe8 35. R2f3 Qd8 36. Bd3 Qe8 37. Qe4 Nf6 38. Rxf6 gxf6 39. Rxf6 Kg8 40. Bc4 Kh8 41. Qf4'
  },
  {
    id: '1985-kasparov-karpov',
    year: 1985,
    title: 'Kasparov vs Karpov',
    gameLabel: 'Game 16 (The Octopus Knight)',
    white: 'Anatoly Karpov',
    black: 'Garry Kasparov',
    result: '0-1',
    opening: 'Sicilian Defense, Scheveningen',
    location: 'Moscow, USSR',
    summary: 'Kasparov\'s immortal ...d5 pawn sacrifice plants a monster knight on d3 — the famous "Octopus" — paralyzing Karpov\'s entire army.',
    turningPoints: [
      { ply: 22, label: 'Move 11: ...d5!?', description: 'Kasparov\'s audacious pawn sacrifice to seize dark squares.' },
      { ply: 32, label: 'Move 16: The Octopus Nd3', description: 'Just before 16...Nd3 plants the monster knight.' }
    ],
    pgn: '1. e4 c5 2. Nf3 e6 3. d4 cxd4 4. Nxd4 Nc6 5. Nb5 d6 6. c4 Nf6 7. N1c3 a6 8. Na3 d5 9. cxd5 exd5 10. exd5 Nb4 11. Be2 Bc5 12. O-O O-O 13. Bf3 Bf5 14. Bg5 Re8 15. Qd2 b5 16. Rad1 Nd3 17. Nab1 h6 18. Bh4 b4 19. Na4 Bd6 20. Bg3 Rc8 21. b3 g5 22. Bxd6 Qxd6 23. g3 Nd7 24. Bg2 Qf6 25. a3 a5 26. axb4 axb4 27. Qa2 Bg6 28. d6 g4 29. Qd2 Kg7 30. f3 Qxd6 31. fxg4 Qd4+ 32. Kh1 Nf6 33. Rf4 Ne4 34. Qxd3 Nf2+ 35. Rxf2 Bxd3 36. Rfd2 Qe3 37. Rxd3 Rc1 38. Nb2 Qf2 39. Nd2 Rxd1+ 40. Nxd1 Re1+'
  },
  {
    id: '2000-kramnik-kasparov',
    year: 2000,
    title: 'Kramnik vs Kasparov',
    gameLabel: 'Game 2 (The Berlin Wall)',
    white: 'Vladimir Kramnik',
    black: 'Garry Kasparov',
    result: '1-0',
    opening: 'Ruy Lopez, Berlin Defense',
    location: 'London, UK',
    summary: 'Kramnik unveils deep preparation to crack Kasparov\'s Grünfeld/Nimzo setups and win the match without losing a single game.',
    pgn: '1. d4 Nf6 2. c4 g6 3. Nc3 d5 4. cxd5 Nxd5 5. e4 Nxc3 6. bxc3 Bg7 7. Nf3 c5 8. Be3 Qa5 9. Qd2 Bg4 10. Rb1 b6 11. Bb5+ Bd7 12. Be2 cxd4 13. cxd4 Qxd2+ 14. Kxd2 O-O 15. Rhc1 Nc6 16. d5 Na5 17. Rc7 Rfd8 18. Ba6 e6 19. Bg5 f6 20. Bf4 exd5 21. exd5 Bf5 22. Rb5 Bf8 23. Nd4 Bd7 24. Rb1 Bc5 25. Rxc5 bxc5 26. Nb5 Bxb5 27. Rxb5 Nc4+ 28. Kc3 Nb6 29. Bb7 Nxd5+ 30. Kc4 Nxf4 31. Bxa8 Rxa8 32. Rxc5 Nxg2 33. Kb5 Nf4 34. Ka6 Ne6 35. Rc3 Kf7 36. Kb7 Rd8 37. Kxa7 Rd2 38. a4 Rxf2 39. a5 Rxh2'
  },
  {
    id: '2010-anand-topalov',
    year: 2010,
    title: 'Anand vs Topalov',
    gameLabel: 'Game 12 (Title Clincher)',
    white: 'Veselin Topalov',
    black: 'Viswanathan Anand',
    result: '0-1',
    opening: 'Queen\'s Gambit Declined, Lasker',
    location: 'Sofia, Bulgaria',
    summary: 'Tied 5.5–5.5 in the final classical game, Viswanathan Anand plays the Lasker Defense with Black and launches a fearless counterattack to retain his crown.',
    turningPoints: [
      { ply: 60, label: 'Move 30: ...e5!', description: 'Anand strikes in the center to seize the initiative.' },
      { ply: 64, label: 'Move 32: ...Qxe4+', description: 'The queenside/center counterattack breaks through.' }
    ],
    pgn: '1. d4 d5 2. c4 e6 3. Nf3 Nf6 4. Nc3 Be7 5. Bg5 h6 6. Bh4 O-O 7. e3 Ne4 8. Bxe7 Qxe7 9. Rc1 c6 10. Be2 Nxc3 11. Rxc3 dxc4 12. Bxc4 Nd7 13. O-O b6 14. Bd3 c5 15. Be4 Rb8 16. Qc2 Nf6 17. dxc5 Nxe4 18. Qxe4 bxc5 19. Qc2 Bb7 20. Nd2 Rfd8 21. f3 Ba6 22. Rf2 Rd7 23. g3 Rbd8 24. Kg2 Bd3 25. Qc1 Ba6 26. Ra3 Bb7 27. Nb3 Rc7 28. Na5 Ba8 29. Nc4 e5 30. e4 f5 31. exf5 e4 32. fxe4 Qxe4+ 33. Kh3 Rd4 34. Ne3 Qe8 35. g4 h5 36. Kh4 g5+ 37. fxg6 Qxg6 38. Qf1 Rxg4+ 39. Kh3 Re7 40. Rf8+ Kg7 41. Nf5+ Kh7 42. Rg3 Rxg3+ 43. hxg3 Qg4+ 44. Kh2 Re2+ 45. Kg1 Rg2+ 46. Qxg2 Bxg2 47. Kxg2 Qe2+ 48. Kh3 c4 49. a4 a5 50. Rf6 Kg8 51. Nh6+ Kg7 52. Rb6 Qe4 53. Kh2 Kh7 54. Rd6 Qe5 55. Nf7 Qxb2+ 56. Kh3 Qg7'
  },
  {
    id: '2013-carlsen-anand',
    year: 2013,
    title: 'Carlsen vs Anand',
    gameLabel: 'Game 5 (The Endgame Squeeze)',
    white: 'Magnus Carlsen',
    black: 'Viswanathan Anand',
    result: '1-0',
    opening: 'Queen\'s Gambit Declined, Semi-Slav',
    location: 'Chennai, India',
    summary: 'Magnus Carlsen breaks the deadlock in Chennai, grinding down a seemingly equal rook-and-bishop endgame in trademark Carlsen style.',
    turningPoints: [
      { ply: 72, label: 'Move 36: Carlsen\'s Endgame Grind', description: 'Enter the rook-and-bishop squeeze in Chennai.' }
    ],
    pgn: '1. c4 e6 2. d4 d5 3. Nc3 c6 4. e4 dxe4 5. Nxe4 Bb4+ 6. Nc3 c5 7. a3 Ba5 8. Nf3 Nf6 9. Be3 Nc6 10. Qd3 cxd4 11. Nxd4 Ng4 12. O-O-O Nxe3 13. fxe3 Bc7 14. Nxc6 bxc6 15. Qxd8+ Bxd8 16. Be2 Ke7 17. Bf3 Bd7 18. Ne4 Bb6 19. c5 f5 20. cxb6 fxe4 21. b7 Rab8 22. Bxe4 Rxb7 23. Rhf1 Rb5 24. Rf4 g5 25. Rf3 h5 26. Rdf1 Be8 27. Bc2 Rc5 28. Rf6 h4 29. e4 a5 30. Kd2 Rb5 31. b3 Bh5 32. Kc3 Rc5+ 33. Kb2 Rd8 34. R1f2 Rd4 35. Rh6 Bd1 36. Bb1 Rb5 37. Kc3 c5 38. Rb2 e5 39. Rg6 a4 40. Rxg5 Rxb3+ 41. Rxb3 Bxb3 42. Rxe5+ Kd6 43. Rh5 Rd1 44. e5+ Kd5 45. Bh7 Rc1+ 46. Kb2 Rg1 47. Bg8+ Kc6 48. Rh6+ Kd7 49. Bxb3 axb3 50. Kxb3 Rxg2 51. Rxh4 Ke6 52. a4 Kxe5 53. a5 Kd6 54. Rh7 Kd5 55. a6 c4+ 56. Kc3 Ra2 57. a7 Kc5 58. h4'
  },
  {
    id: '2016-carlsen-karjakin',
    year: 2016,
    title: 'Carlsen vs Karjakin',
    gameLabel: 'Game 10',
    white: 'Magnus Carlsen',
    black: 'Sergey Karjakin',
    result: '1-0',
    opening: 'Ruy Lopez',
    location: 'New York, USA',
    summary: 'Trailing in the match after Game 8, Carlsen strikes back in Game 10 with relentless endgame pressure to level the score.',
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 4. d3 Bc5 5. c3 O-O 6. Bg5 h6 7. Bh4 Be7 8. O-O d6 9. Nbd2 Nh5 10. Bxe7 Qxe7 11. Nc4 Nf4 12. Ne3 Qf6 13. g3 Nh3+ 14. Kh1 Ne7 15. Bc4 c6 16. Bb3 Ng6 17. Qe2 a5 18. a4 Be6 19. Bxe6 fxe6 20. Nd2 d5 21. Qh5 Ng5 22. h4 Nf3 23. Nxf3 Qxf3+ 24. Qxf3 Rxf3 25. Kg2 Rf7 26. Rfe1 h5 27. Nf1 Kf8 28. Nd2 Ke7 29. Re2 Kd6 30. Nf3 Raf8 31. Ng5 Re7 32. Rae1 Rfe8 33. Nf3 Nh8 34. d4 exd4 35. Nxd4 g6 36. Re3 Nf7 37. e5+ Kd7 38. Rf3 Nh6 39. Rf6 Rg7 40. b4 axb4 41. cxb4 Ng8 42. Rf3 Nh6 43. a5 Nf5 44. Nb3 Kc7 45. Nc5 Kb8 46. Rb1 Ka7 47. Rd3 Rc7 48. Ra3 Nd4 49. Rd1 Nf5 50. Kh3 Nh6 51. f3 Rf7 52. Rd4 Nf5 53. Rd2 Rh7 54. Rb3 Ree7 55. Rdd3 Rh8 56. Rb1 Rhh7 57. b5 cxb5 58. Rxb5 d4 59. Rb6 Rc7 60. Nxe6 Rc3 61. Nf4 Rhc7 62. Nd5 Rxd3 63. Nxc7 Kb8 64. Nb5 Kc8 65. Rxg6 Rxf3 66. Kg2 Rb3 67. Nd6+ Nxd6 68. Rxd6 Re3 69. e6 Kc7 70. Rxd4 Rxe6 71. Rd5 Rh6 72. Kf3 Kb8 73. Kf4 Ka7 74. Kg5 Rh8 75. Kf6'
  },
  {
    id: '2021-carlsen-nepomniachtchi',
    year: 2021,
    title: 'Carlsen vs Nepomniachtchi',
    gameLabel: 'Game 6 (Longest WCC Game)',
    white: 'Magnus Carlsen',
    black: 'Ian Nepomniachtchi',
    result: '1-0',
    opening: 'Queen\'s Pawn Game',
    location: 'Dubai, UAE',
    summary: 'A 136-move epic — the longest game in World Chess Championship history — where Carlsen converts Queen vs Rook+Knight+Pawns.',
    pgn: '1. d4 Nf6 2. Nf3 d5 3. g3 e6 4. Bg2 Be7 5. O-O O-O 6. b3 c5 7. dxc5 Bxc5 8. c4 dxc4 9. Qc2 Qe7 10. Nbd2 Nc6 11. Nxc4 b5 12. Nce5 Nb4 13. Qb2 Bb7 14. a3 Nc6 15. Nd3 Bb6 16. Bg5 Rfd8 17. Bxf6 gxf6 18. Rac1 Nd4 19. Nxd4 Bxd4 20. Qa2 Bxg2 21. Kxg2 Qb7+ 22. Kg1 Qe4 23. Qc2 a5 24. Rfd1 Kg7 25. Rd2 Rac8 26. Qxc8 Rxc8 27. Rxc8 Qd5 28. b4 a4 29. e3 Be5 30. h4 h5 31. Kh2 Bb2 32. Rc5 Qd6 33. Rd1 Bxa3 34. Rxb5 Qd7 35. Rc5 e5 36. Rc2 Qd5 37. Rdd2 Qb3 38. Ra2 e4 39. Nc5 Qxb4 40. Nxe4 Qb3 41. Rac2 Bf8 42. Nc5 Qb5 43. Nd3 a3 44. Nf4 Qa5 45. Ra2 Bb4 46. Rd3 Kh6 47. Rd1 Qa4 48. Rda1 Bd6 49. Kg1 Qb3 50. Ne2 Qd3 51. Nd4 Kh7 52. Kh2 Qe4 53. Rxa3 Qxh4+ 54. Kg1 Qe4 55. Ra4 Be5 56. Ne2 Qc2 57. R1a2 Qb3 58. Kg2 Qd5+ 59. f3 Qd1 60. f4 Bc7 61. Kf2 Bb6 62. Ra1 Qb3 63. Re4 Kg7 64. Re8 f5 65. Raa8 Qb4 66. Rac8 Ba5 67. Rc1 Bb6 68. Re5 Qb3 69. Re8 Qd5 70. Rcc8 Qh1 71. Rc1 Qd5 72. Rb1 Ba7 73. Re7 Bc5 74. Re5 Qd3 75. Rb7 Qc2 76. Rb5 Ba7 77. Ra5 Bb6 78. Rab5 Ba7 79. Rxf5 Qd3 80. Rxf7+ Kxf7 81. Rb7+ Kg6 82. Rxa7 Qd5 83. Ra6+ Kh7 84. Ra1 Kg6 85. Nd4 Qb7 86. Ra2 Qh1 87. Ra6+ Kf7 88. Nf3 Qb1 89. Rd6 Kg7 90. Rd5 Qa2+ 91. Rd2 Qb1 92. Re2 Qb6 93. Rc2 Qb1 94. Nd4 Qh1 95. Rc7+ Kf6 96. Rc6+ Kf7 97. Nf3 Qb1 98. Ng5+ Kg7 99. Ne6+ Kf7 100. Nd4 Qh1 101. Rc7+ Kf6 102. Nf3 Qb1 103. Rd7 Qb2+ 104. Rd2 Qb1 105. Ng5 Qb4 106. Rd6+ Kg7 107. Rd7+ Kg8 108. Rd8+ Kg7 109. Rd7+ Kg8 110. Rd4 Qb2+ 111. Kf3 Qb7+ 112. Kf2 Qb2+ 113. Kg1 Qb1+ 114. Kh2 Qb2+ 115. Kh3 Qb1 116. Rd8+ Kg7 117. Rd7+ Kg8 118. Kg2 Qb2+ 119. Kf3 Qb1 120. Rd8+ Kg7 121. Ne6+ Kf7 122. Nd4 Qh1+ 123. Ke2 Qg2+ 124. Kd3 Qf1+ 125. Kd2 Qf2+ 126. Ne2 Qg2 127. Rd7+ Ke8 128. Rd4 Qf1 129. e4 Qf2 130. Rd3 Kf7 131. e5 h4 132. gxh4 Qxh4 133. Rd7+ Ke8 134. Rd4 Qh1 135. Nc3 Qg2+ 136. Kd3'
  },
  {
    id: '2023-ding-nepo',
    year: 2023,
    title: 'Ding Liren vs Nepomniachtchi',
    gameLabel: 'Game 18 (Rapid Tiebreak Clincher)',
    white: 'Ian Nepomniachtchi',
    black: 'Ding Liren',
    result: '0-1',
    opening: 'Ruy Lopez, Closed',
    location: 'Astana, Kazakhstan',
    summary: 'In the final rapid tiebreak game, Ding Liren plays the famous self-pin 46...Rg6!! to dodge a draw and claim the 2023 World Championship.',
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. d3 b5 7. Bb3 d6 8. a4 Bd7 9. h3 O-O 10. Be3 Na5 11. Ba2 bxa4 12. Nc3 Rb8 13. Bb1 Qe8 14. b3 c5 15. Nxa4 Nc6 16. Nc3 a5 17. Nd2 Be6 18. Nc4 d5 19. exd5 Nxd5 20. Bd2 Nxc3 21. Bxc3 Bxc4 22. bxc4 Bd8 23. Bd2 Bc7 24. c3 f5 25. Re1 Rd8 26. Ra2 Qg6 27. Qe2 Qd6 28. g3 Rde8 29. Qf3 e4 30. dxe4 Ne5 31. Qg2 Nd3 32. Bxd3 Qxd3 33. exf5 Rxe1+ 34. Bxe1 Qxc4 35. Ra1 Rxf5 36. Bd2 h6 37. Qc6 Rf7 38. Re1 Kh7 39. Be3 Be5 40. Qe8 Bxc3 41. Rc1 Rf6 42. Qd7 Bb4'
  },
  {
    id: '2024-gukesh-ding',
    year: 2024,
    title: 'Gukesh D vs Ding Liren',
    gameLabel: 'Game 14 (Youngest World Champion)',
    white: 'Ding Liren',
    black: 'Gukesh Dommaraju',
    result: '0-1',
    opening: 'King\'s Indian Attack / Reversed Grunfeld',
    location: 'Singapore',
    summary: 'At 18 years old, Gukesh D becomes the youngest undisputed World Chess Champion in history after a tense Game 14 endgame.',
    turningPoints: [
      { ply: 60, label: 'Move 30: Equal Endgame', description: 'Ding and Gukesh enter the critical bishop-and-rook endgame.' },
      { ply: 108, label: 'Move 55: Before 55.Rf2??', description: 'Can you hold the draw as Ding Liren — or press for the title as Gukesh?' }
    ],
    pgn: '1. Nf3 d5 2. g3 c5 3. Bg2 Nc6 4. d4 e6 5. O-O cxd4 6. Nxd4 Nge7 7. c4 Nxd4 8. Qxd4 Nc6 9. Qd1 d4 10. e3 Bc5 11. exd4 Bxd4 12. Nc3 O-O 13. Nb5 Bb6 14. b3 a6 15. Nc3 Bd4 16. Bb2 e5 17. Qd2 Be6 18. Nd5 b5 19. cxb5 axb5 20. Nf4 exf4 21. Bxc6 Bxb2 22. Qxb2 Rb8 23. Rfd1 Qb6 24. Bf3 fxg3 25. hxg3 Rbd8 26. Qe5 h6 27. Rac1 Rxd1+ 28. Rxd1 Qa6 29. Rd2 Rc8 30. Kg2 Qb6 31. Be4 Re8 32. Rd6 Bh3+ 33. Kxh3 Rxe5 34. Rxb6 Rxe4 35. Rxb5 Re2 36. a4 Rxf2 37. a5 Ra2 38. b4 g6 39. g4 Ra3+ 40. Kg2 Kg7 41. Rb6 h5 42. gxh5 gxh5 43. a6 h4 44. b5 f6 45. Rb7+ Kg6 46. a7 h3+ 47. Kh2 Kf5 48. b6 Kg4 49. Rg7+ Kf3 50. Rg8 Ra2+ 51. Kxh3 Ra1 52. Kh2 Ra2+ 53. Kh1 Ra1+ 54. Rg1 Ra2'
  }
];
