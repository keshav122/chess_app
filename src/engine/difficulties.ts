export type DifficultyId =
  | 'easy'
  | 'medium'
  | 'hard'
  | 'very_hard'
  | 'expert'
  | 'chanakya';

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  elo: string;
  tagline: string;
  skillLevel: number; // Stockfish Skill Level 0..20
  depth: number;
  moveTimeMs: number;
  blunderRate: number; // probability of picking a suboptimal move (for lower levels)
  badgeColor: string;
}

export const DIFFICULTIES: DifficultyConfig[] = [
  {
    id: 'easy',
    name: 'Easy',
    elo: '~600',
    tagline: 'Casual & forgiving — great for learning',
    skillLevel: 0,
    depth: 2,
    moveTimeMs: 120,
    blunderRate: 0.38,
    badgeColor: '#22c55e'
  },
  {
    id: 'medium',
    name: 'Medium',
    elo: '~1100',
    tagline: 'Club beginner — spots simple captures',
    skillLevel: 4,
    depth: 4,
    moveTimeMs: 220,
    blunderRate: 0.18,
    badgeColor: '#84cc16'
  },
  {
    id: 'hard',
    name: 'Hard',
    elo: '~1550',
    tagline: 'Solid club player — punishes hanging pieces',
    skillLevel: 9,
    depth: 7,
    moveTimeMs: 380,
    blunderRate: 0.05,
    badgeColor: '#eab308'
  },
  {
    id: 'very_hard',
    name: 'Very Hard',
    elo: '~1950',
    tagline: 'Strong tournament tactician',
    skillLevel: 14,
    depth: 10,
    moveTimeMs: 550,
    blunderRate: 0,
    badgeColor: '#f97316'
  },
  {
    id: 'expert',
    name: 'Expert',
    elo: '~2300',
    tagline: 'Master-level precision & endgame squeeze',
    skillLevel: 18,
    depth: 13,
    moveTimeMs: 800,
    blunderRate: 0,
    badgeColor: '#ef4444'
  },
  {
    id: 'chanakya',
    name: 'Chanakya',
    elo: '2850+',
    tagline: 'Master strategist — grandmaster precision & endgame mastery',
    skillLevel: 20,
    depth: 16,
    moveTimeMs: 1200,
    blunderRate: 0,
    badgeColor: '#a855f7'
  }
];

export function getDifficulty(id: DifficultyId): DifficultyConfig {
  return DIFFICULTIES.find((d) => d.id === id) || DIFFICULTIES[1];
}
