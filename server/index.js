import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { attachMultiplayer } from './multiplayer.js';
import { getProfile, recordMatch, updateScenarioProgress } from './storage.js';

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
  console.log(`AnanSen Chess server running at http://localhost:${PORT}`);
});
