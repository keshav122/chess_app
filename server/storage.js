import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const PROFILES_FILE = path.join(DATA_DIR, 'profiles.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const GAMES_DIR = path.join(DATA_DIR, 'games');

function ensureFile(filePath, defaultContent) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(defaultContent, null, 2), 'utf-8');
  }
}

function readJson(filePath, fallback) {
  ensureFile(filePath, fallback);
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, data) {
  ensureFile(filePath, data);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function readProfiles() {
  return readJson(PROFILES_FILE, {});
}

function writeProfiles(profiles) {
  writeJson(PROFILES_FILE, profiles);
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, key] = (stored || '').split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function sanitizeUser(user) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    createdAt: user.createdAt
  };
}

export function registerUser({ username, password, displayName, guestPlayerId }) {
  const cleanUsername = (username || '').trim().toLowerCase();
  if (!cleanUsername || cleanUsername.length < 3) {
    throw new Error('Username must be at least 3 characters.');
  }
  if (!/^[a-z0-9_.-]+$/.test(cleanUsername)) {
    throw new Error('Username can only contain letters, numbers, underscores, dots, or hyphens.');
  }
  if (!password || password.length < 4) {
    throw new Error('Password must be at least 4 characters.');
  }

  const users = readJson(USERS_FILE, {});
  if (users[cleanUsername]) {
    throw new Error('That username is already taken.');
  }

  const userId = `user_${crypto.randomBytes(6).toString('hex')}`;
  const user = {
    id: userId,
    username: cleanUsername,
    displayName: (displayName || username).trim().slice(0, 28) || cleanUsername,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString()
  };

  users[cleanUsername] = user;
  writeJson(USERS_FILE, users);

  // Migrate guest profile if present
  if (guestPlayerId && guestPlayerId !== userId) {
    const profiles = readProfiles();
    if (profiles[guestPlayerId] && !profiles[userId]) {
      profiles[userId] = {
        ...profiles[guestPlayerId],
        playerId: userId
      };
      writeProfiles(profiles);
    }
  }

  const token = crypto.randomBytes(24).toString('hex');
  const sessions = readJson(SESSIONS_FILE, {});
  sessions[token] = { userId, username: cleanUsername, createdAt: new Date().toISOString() };
  writeJson(SESSIONS_FILE, sessions);

  return { token, user: sanitizeUser(user) };
}

export function loginUser({ username, password }) {
  const cleanUsername = (username || '').trim().toLowerCase();
  const users = readJson(USERS_FILE, {});
  const user = users[cleanUsername];
  if (!user || !verifyPassword(password || '', user.passwordHash)) {
    throw new Error('Invalid username or password.');
  }

  const token = crypto.randomBytes(24).toString('hex');
  const sessions = readJson(SESSIONS_FILE, {});
  sessions[token] = { userId: user.id, username: cleanUsername, createdAt: new Date().toISOString() };
  writeJson(SESSIONS_FILE, sessions);

  return { token, user: sanitizeUser(user) };
}

export function getUserByToken(token) {
  if (!token) return null;
  const sessions = readJson(SESSIONS_FILE, {});
  const session = sessions[token];
  if (!session) return null;
  const users = readJson(USERS_FILE, {});
  const user = users[session.username];
  return user ? sanitizeUser(user) : null;
}

export function logoutToken(token) {
  if (!token) return;
  const sessions = readJson(SESSIONS_FILE, {});
  if (sessions[token]) {
    delete sessions[token];
    writeJson(SESSIONS_FILE, sessions);
  }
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

function readPlayerGames(playerId) {
  const safeId = String(playerId).replace(/[^a-zA-Z0-9_-]/g, '_');
  const filePath = path.join(GAMES_DIR, `${safeId}.json`);
  if (!fs.existsSync(GAMES_DIR)) {
    fs.mkdirSync(GAMES_DIR, { recursive: true });
  }
  return readJson(filePath, {});
}

function writePlayerGames(playerId, games) {
  const safeId = String(playerId).replace(/[^a-zA-Z0-9_-]/g, '_');
  const filePath = path.join(GAMES_DIR, `${safeId}.json`);
  if (!fs.existsSync(GAMES_DIR)) {
    fs.mkdirSync(GAMES_DIR, { recursive: true });
  }
  writeJson(filePath, games);
}

export function getProfile(playerId) {
  const profiles = readProfiles();
  if (!profiles[playerId]) {
    profiles[playerId] = defaultProfile(playerId);
    writeProfiles(profiles);
  }
  const p = profiles[playerId];
  if (!p.ratings) p.ratings = defaultProfile(playerId).ratings;
  if (!p.botWins) p.botWins = {};
  if (!Array.isArray(p.completedLessons)) p.completedLessons = [];
  return p;
}

export function recordMatch(playerId, payload) {
  const profiles = readProfiles();
  const profile = profiles[playerId] || defaultProfile(playerId);
  if (!profile.ratings) profile.ratings = defaultProfile(playerId).ratings;
  if (!profile.botWins) profile.botWins = {};
  if (!Array.isArray(profile.completedLessons)) profile.completedLessons = [];

  if (payload.match) {
    profile.matches.unshift({
      ...payload.match,
      date: payload.match.date || new Date().toISOString()
    });
    if (profile.matches.length > 150) {
      profile.matches = profile.matches.slice(0, 150);
    }
  }

  if (payload.ratingUpdate && payload.ratingUpdate.bucket && typeof payload.ratingUpdate.newRating === 'number') {
    profile.ratings[payload.ratingUpdate.bucket] = payload.ratingUpdate.newRating;
  }

  if (payload.botWinDifficulty) {
    const key = String(payload.botWinDifficulty);
    profile.botWins[key] = (profile.botWins[key] || 0) + 1;
  }

  if (payload.gameArchive && payload.match?.id) {
    const games = readPlayerGames(playerId);
    games[payload.match.id] = payload.gameArchive;
    const keys = Object.keys(games);
    if (keys.length > 60) {
      for (const oldKey of keys.slice(0, keys.length - 60)) {
        delete games[oldKey];
      }
    }
    writePlayerGames(playerId, games);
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
        scenario.streak === 1
          ? 1
          : scenario.streak === 2
          ? 3
          : Math.max(4, Math.round((prevInterval || 3) * prevEase));
      scenario.easeFactor = Math.min(2.8, Math.round((prevEase + 0.1) * 100) / 100);
      scenario.nextReviewAt = new Date(
        now.getTime() + scenario.intervalDays * 24 * 60 * 60 * 1000
      ).toISOString();
    } else {
      scenario.streak = 0;
      scenario.intervalDays = 0;
      scenario.easeFactor = Math.max(1.3, Math.round((prevEase - 0.2) * 100) / 100);
      scenario.nextReviewAt = now.toISOString();
    }

    profiles[playerId] = profile;
    writeProfiles(profiles);
  }
  return profile;
}

export function getGameArchive(playerId, matchId) {
  const games = readPlayerGames(playerId);
  return games[matchId] || null;
}

export function markLessonCompleted(playerId, lessonId) {
  const profiles = readProfiles();
  const profile = profiles[playerId] || defaultProfile(playerId);
  if (!Array.isArray(profile.completedLessons)) profile.completedLessons = [];
  if (lessonId && !profile.completedLessons.includes(lessonId)) {
    profile.completedLessons.push(lessonId);
    profiles[playerId] = profile;
    writeProfiles(profiles);
  }
  return profile;
}
