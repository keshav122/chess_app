import { GameAnalysisResult, MistakeCategory, MistakeScenario } from '../engine/gameAnalyzer';
import { getStoredUser } from './authService';

export interface BrilliantMoveRecord {
  ply: number;
  san: string;
  fenBefore: string;
  uci: string;
}

export interface MatchSummary {
  id: string;
  mode: string;
  opponent: string;
  result: string;
  accuracy: number;
  mistakes: number;
  blunders: number;
  date: string;
  timeControl?: string;
  userColor?: 'w' | 'b' | 'both';
  outcome?: 'win' | 'loss' | 'draw';
  playerRatingBefore?: number;
  playerRatingAfter?: number;
  opponentRating?: number;
  difficultyId?: string;
  openingEco?: string;
  openingName?: string;
  phaseAccuracy?: {
    opening: number | null;
    middlegame: number | null;
    endgame: number | null;
  };
  openingMetrics?: {
    development: number;
    castled: boolean;
    kingSafety: number;
  };
  strategyMetrics?: {
    overall: number;
    balanced: number | null;
    advantage: number | null;
    disadvantage: number | null;
    pieceActivity: number;
    centerControl: number;
    pawnStructure: number;
  };
  endgameInfo?: {
    reached: boolean;
    type: 'kp' | 'rook' | 'minor' | 'queen' | 'other' | null;
    entryState: 'better' | 'equal' | 'worse' | null;
  };
  timeStats?: {
    timeAdvantageRate: number | null;
    lowTimeAccuracy: number | null;
    fastLoss: boolean;
    flagged: boolean;
    swindle: boolean;
  };
  tacticsFound?: Record<string, number>;
  tacticsAllowed?: Record<string, number>;
  brilliantMoves?: BrilliantMoveRecord[];
  movesSan?: string[];
  hasArchive?: boolean;
}

export interface GameArchivePayload {
  id: string;
  analysis: GameAnalysisResult;
  whiteName: string;
  blackName: string;
  resultText: string;
  userColor: 'w' | 'b' | 'both';
  startFen?: string;
}

export interface PlayerProfile {
  playerId: string;
  mistakeCounts: Record<MistakeCategory, number>;
  scenarios: MistakeScenario[];
  matches: MatchSummary[];
  ratings?: Record<string, number>;
  botWins?: Record<string, number>;
  completedLessons?: string[];
}

const PLAYER_ID_KEY = 'shatranj_player_id';
const PLAYER_NAME_KEY = 'shatranj_player_name';
const PROFILE_CACHE_KEY = 'shatranj_profile_cache';

export function getGuestPlayerId(): string {
  let id = localStorage.getItem(PLAYER_ID_KEY);
  if (!id) {
    id = `player_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(PLAYER_ID_KEY, id);
  }
  return id;
}

export function getOrCreatePlayerId(): string {
  const user = getStoredUser();
  if (user) return user.id;
  return getGuestPlayerId();
}

export function getPlayerName(): string {
  const user = getStoredUser();
  if (user) return user.displayName;
  return localStorage.getItem(PLAYER_NAME_KEY) || 'Guest Player';
}

export function setPlayerName(name: string) {
  localStorage.setItem(PLAYER_NAME_KEY, name.trim() || 'Player');
}

function emptyProfile(playerId: string): PlayerProfile {
  return {
    playerId,
    mistakeCounts: {
      hanging_piece: 0,
      missed_tactic: 0,
      king_safety: 0,
      opening_error: 0,
      endgame_error: 0,
      missed_mate: 0,
      positional_drop: 0
    },
    scenarios: [],
    matches: [],
    ratings: {
      rapid: 800,
      blitz: 800,
      ten_min: 800,
      untimed: 800,
      computer: 800,
      multiplayer: 800
    },
    botWins: {},
    completedLessons: []
  };
}

export function computeEloUpdate(
  playerRating: number,
  opponentRating: number,
  outcome: 'win' | 'draw' | 'loss'
): number {
  const expected = 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400));
  const actual = outcome === 'win' ? 1 : outcome === 'draw' ? 0.5 : 0;
  const k = 24;
  return Math.max(100, Math.round(playerRating + k * (actual - expected)));
}

export async function fetchProfile(): Promise<PlayerProfile> {
  const playerId = getOrCreatePlayerId();
  try {
    const res = await fetch(`/api/profile/${playerId}`);
    if (res.ok) {
      const data = (await res.json()) as PlayerProfile;
      localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(data));
      return data;
    }
  } catch {
    // fallback to localStorage cache
  }
  try {
    const cached = localStorage.getItem(PROFILE_CACHE_KEY);
    if (cached) return JSON.parse(cached) as PlayerProfile;
  } catch {
    // ignore
  }
  return emptyProfile(playerId);
}

export async function saveMatchResult(
  match: MatchSummary,
  scenarios: MistakeScenario[],
  extras?: {
    ratingUpdate?: { bucket: string; newRating: number };
    botWinDifficulty?: string;
    gameArchive?: GameArchivePayload;
  }
): Promise<PlayerProfile> {
  const playerId = getOrCreatePlayerId();
  try {
    const res = await fetch(`/api/profile/${playerId}/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        match,
        scenarios,
        ratingUpdate: extras?.ratingUpdate,
        botWinDifficulty: extras?.botWinDifficulty,
        gameArchive: extras?.gameArchive
      })
    });
    if (res.ok) {
      const data = (await res.json()) as PlayerProfile;
      localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(data));
      return data;
    }
  } catch {
    // fallback local update
  }
  const current = await fetchProfile();
  current.matches.unshift(match);
  if (extras?.ratingUpdate) {
    current.ratings = { ...(current.ratings || {}), [extras.ratingUpdate.bucket]: extras.ratingUpdate.newRating };
  }
  if (extras?.botWinDifficulty) {
    current.botWins = { ...(current.botWins || {}), [extras.botWinDifficulty]: ((current.botWins || {})[extras.botWinDifficulty] || 0) + 1 };
  }
  if (extras?.gameArchive) {
    try {
      localStorage.setItem(`shatranj_archive_${match.id}`, JSON.stringify(extras.gameArchive));
    } catch {
      // ignore quota errors
    }
  }
  for (const sc of scenarios) {
    if (sc.category && current.mistakeCounts[sc.category] !== undefined) {
      current.mistakeCounts[sc.category] += 1;
    }
    if (!current.scenarios.some((s) => s.fen === sc.fen && s.playedMoveSan === sc.playedMoveSan)) {
      current.scenarios.unshift(sc);
    }
  }
  localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(current));
  return current;
}

export async function recordScenarioAttempt(
  scenarioId: string,
  solved: boolean
): Promise<PlayerProfile> {
  const playerId = getOrCreatePlayerId();
  try {
    const res = await fetch(`/api/profile/${playerId}/scenarios/${scenarioId}/solve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ solved })
    });
    if (res.ok) {
      const data = (await res.json()) as PlayerProfile;
      localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(data));
      return data;
    }
  } catch {
    // ignore
  }
  const current = await fetchProfile();
  const scenario = current.scenarios.find((s) => s.id === scenarioId);
  if (scenario) {
    const now = new Date();
    scenario.attempts = (scenario.attempts || 0) + 1;
    scenario.lastReviewedAt = now.toISOString();
    const prevEase = typeof scenario.easeFactor === 'number' ? scenario.easeFactor : 2.5;
    const prevStreak = typeof scenario.streak === 'number' ? scenario.streak : 0;
    const prevInterval = typeof scenario.intervalDays === 'number' ? scenario.intervalDays : 0;
    if (solved) {
      scenario.solvedCount = (scenario.solvedCount || 0) + 1;
      scenario.streak = prevStreak + 1;
      scenario.intervalDays =
        scenario.streak === 1 ? 1 : scenario.streak === 2 ? 3 : Math.max(4, Math.round((prevInterval || 3) * prevEase));
      scenario.easeFactor = Math.min(2.8, Math.round((prevEase + 0.1) * 100) / 100);
      scenario.nextReviewAt = new Date(now.getTime() + scenario.intervalDays * 86400000).toISOString();
    } else {
      scenario.streak = 0;
      scenario.intervalDays = 0;
      scenario.easeFactor = Math.max(1.3, Math.round((prevEase - 0.2) * 100) / 100);
      scenario.nextReviewAt = now.toISOString();
    }
    localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(current));
  }
  return current;
}

export async function fetchGameArchive(matchId: string): Promise<GameArchivePayload | null> {
  const playerId = getOrCreatePlayerId();
  try {
    const res = await fetch(`/api/profile/${playerId}/games/${encodeURIComponent(matchId)}`);
    if (res.ok) {
      return (await res.json()) as GameArchivePayload;
    }
  } catch {
    // ignore
  }
  try {
    const cached = localStorage.getItem(`shatranj_archive_${matchId}`);
    if (cached) return JSON.parse(cached) as GameArchivePayload;
  } catch {
    // ignore
  }
  return null;
}

export async function completeLesson(lessonId: string): Promise<PlayerProfile> {
  const playerId = getOrCreatePlayerId();
  try {
    const res = await fetch(`/api/profile/${playerId}/lessons/${encodeURIComponent(lessonId)}/complete`, {
      method: 'POST'
    });
    if (res.ok) {
      const data = (await res.json()) as PlayerProfile;
      localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(data));
      return data;
    }
  } catch {
    // ignore
  }
  const current = await fetchProfile();
  const list = current.completedLessons || [];
  if (!list.includes(lessonId)) {
    current.completedLessons = [...list, lessonId];
    localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(current));
  }
  return current;
}
