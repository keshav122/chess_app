import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const PROFILES_FILE = path.join(DATA_DIR, 'profiles.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(PROFILES_FILE)) {
    fs.writeFileSync(PROFILES_FILE, JSON.stringify({}, null, 2), 'utf-8');
  }
}

function readProfiles() {
  ensureDataDir();
  try {
    const raw = fs.readFileSync(PROFILES_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function writeProfiles(profiles) {
  ensureDataDir();
  fs.writeFileSync(PROFILES_FILE, JSON.stringify(profiles, null, 2), 'utf-8');
}

function defaultProfile(playerId) {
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

export function getProfile(playerId) {
  const profiles = readProfiles();
  if (!profiles[playerId]) {
    profiles[playerId] = defaultProfile(playerId);
    writeProfiles(profiles);
  }
  return profiles[playerId];
}

export function recordMatch(playerId, payload) {
  const profiles = readProfiles();
  const profile = profiles[playerId] || defaultProfile(playerId);

  if (payload.match) {
    profile.matches.unshift({
      ...payload.match,
      date: payload.match.date || new Date().toISOString()
    });
    if (profile.matches.length > 50) {
      profile.matches = profile.matches.slice(0, 50);
    }
  }

  if (Array.isArray(payload.scenarios)) {
    for (const sc of payload.scenarios) {
      if (sc.category && profile.mistakeCounts[sc.category] !== undefined) {
        profile.mistakeCounts[sc.category] += 1;
      }
      const exists = profile.scenarios.some(
        (existing) => existing.fen === sc.fen && existing.playedMoveSan === sc.playedMoveSan
      );
      if (!exists) {
        profile.scenarios.unshift({
          ...sc,
          id: sc.id || `sc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          date: sc.date || new Date().toISOString(),
          attempts: 0,
          solvedCount: 0
        });
      }
    }
    if (profile.scenarios.length > 100) {
      profile.scenarios = profile.scenarios.slice(0, 100);
    }
  }

  profiles[playerId] = profile;
  writeProfiles(profiles);
  return profile;
}

export function updateScenarioProgress(playerId, scenarioId, solved) {
  const profiles = readProfiles();
  const profile = profiles[playerId] || defaultProfile(playerId);
  const scenario = profile.scenarios.find((s) => s.id === scenarioId);
  if (scenario) {
    scenario.attempts = (scenario.attempts || 0) + 1;
    if (solved) {
      scenario.solvedCount = (scenario.solvedCount || 0) + 1;
    }
    profiles[playerId] = profile;
    writeProfiles(profiles);
  }
  return profile;
}
