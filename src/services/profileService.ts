import { MistakeCategory, MistakeScenario } from '../engine/gameAnalyzer';
import { getStoredUser } from './authService';

export interface MatchSummary {
  id: string;
  mode: string;
  opponent: string;
  result: string;
  accuracy: number;
  mistakes: number;
  blunders: number;
  date: string;
}

export interface PlayerProfile {
  playerId: string;
  mistakeCounts: Record<MistakeCategory, number>;
  scenarios: MistakeScenario[];
  matches: MatchSummary[];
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
    matches: []
  };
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
  scenarios: MistakeScenario[]
): Promise<PlayerProfile> {
  const playerId = getOrCreatePlayerId();
  try {
    const res = await fetch(`/api/profile/${playerId}/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ match, scenarios })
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
