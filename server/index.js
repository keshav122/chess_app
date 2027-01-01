import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { attachMultiplayer } from './multiplayer.js';
import {
  getProfile,
  recordMatch,
  updateScenarioProgress,
  getGameArchive,
  markLessonCompleted,
  registerUser,
  loginUser,
  getUserByToken,
  logoutToken
} from './storage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.join(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const STOCKFISH_DIR = path.join(ROOT_DIR, 'node_modules', 'stockfish', 'src');

const app = express();
app.use(express.json({ limit: '2mb' }));

// Serve Stockfish engine files directly so Web Worker can load them cleanly
if (fs.existsSync(STOCKFISH_DIR)) {
  app.use('/stockfish', express.static(STOCKFISH_DIR));
}

// Auth endpoints
app.post('/api/auth/register', (req, res) => {
  try {
    const result = registerUser(req.body || {});
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Registration failed' });
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const result = loginUser(req.body || {});
    res.json(result);
  } catch (err) {
    res.status(401).json({ error: err.message || 'Login failed' });
  }
});

app.get('/api/auth/me', (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const user = getUserByToken(token);
  if (!user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  res.json({ user });
});

app.post('/api/auth/logout', (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  logoutToken(token);
  res.json({ ok: true });
});

// REST API for mistake tracking, match history, and training scenarios
app.get('/api/profile/:playerId', (req, res) => {
  try {
    const profile = getProfile(req.params.playerId);
    res.json(profile);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load profile' });
  }
});

app.post('/api/profile/:playerId/match', (req, res) => {
  try {
    const profile = recordMatch(req.params.playerId, req.body || {});
    res.json(profile);
  } catch (err) {
    res.status(500).json({ error: 'Failed to record match' });
  }
});

app.post('/api/profile/:playerId/scenarios/:scenarioId/solve', (req, res) => {
  try {
    const { solved } = req.body || {};
    const profile = updateScenarioProgress(req.params.playerId, req.params.scenarioId, Boolean(solved));
    res.json(profile);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update scenario' });
  }
});

app.get('/api/profile/:playerId/games/:matchId', (req, res) => {
  try {
    const archive = getGameArchive(req.params.playerId, req.params.matchId);
    if (!archive) {
      return res.status(404).json({ error: 'Archived game not found' });
    }
    res.json(archive);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load archived game' });
  }
});

app.post('/api/profile/:playerId/lessons/:lessonId/complete', (req, res) => {
  try {
    const profile = markLessonCompleted(req.params.playerId, req.params.lessonId);
    res.json(profile);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update lesson progress' });
  }
});

// Serve built frontend
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws') || req.path.startsWith('/stockfish')) {
      return next();
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const server = http.createServer(app);
attachMultiplayer(server);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Shatranj server running at http://localhost:${PORT}`);
});
