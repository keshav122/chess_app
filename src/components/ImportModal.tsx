import React, { useState } from 'react';
import { X, Download, Sparkles, Search, FileText } from 'lucide-react';
import {
  fetchChessComGames,
  fetchLichessGames,
  ImportedGameItem,
  parsePgnToAnalyzable,
  ParsedPgnPayload
} from '../services/importService';

interface ImportModalProps {
  onClose: () => void;
  onAnalyzeImported: (payload: ParsedPgnPayload) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({ onClose, onAnalyzeImported }) => {
  const [sourceTab, setSourceTab] = useState<'chesscom' | 'lichess' | 'pgn'>('chesscom');
  const [username, setUsername] = useState('');
  const [pgnText, setPgnText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [games, setGames] = useState<ImportedGameItem[]>([]);

  const handleFetchGames = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    setGames([]);
    try {
      const list =
        sourceTab === 'chesscom'
          ? await fetchChessComGames(username, 12)
          : await fetchLichessGames(username, 12);
      if (list.length === 0) {
        setError('No standard games found for this username.');
      }
      setGames(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch games');
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyzeItem = (item: ImportedGameItem) => {
    try {
      const parsed = parsePgnToAnalyzable(item.pgn, username);
      if (parsed.moves.length === 0) {
        setError('Could not extract moves from this game PGN.');
        return;
      }
      onAnalyzeImported({
        ...parsed,
        userColor: item.userColor !== 'both' ? item.userColor : parsed.userColor
      });
    } catch {
      setError('Failed to parse game PGN.');
    }
  };

  const handleAnalyzePgn = () => {
    setError(null);
    if (!pgnText.trim()) {
      setError('Paste a valid PGN first.');
      return;
    }
    try {
      const parsed = parsePgnToAnalyzable(pgnText);
      if (parsed.moves.length === 0) {
        setError('No valid chess moves found in PGN.');
        return;
      }
      onAnalyzeImported(parsed);
    } catch {
      setError('Could not parse that PGN. Check the formatting and try again.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="auth-modal import-modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close-btn" onClick={onClose}>
          <X size={18} />
        </button>

        <div className="auth-modal-head">
          <Download size={26} style={{ color: 'var(--accent)' }} />
          <h2>Import &amp; Analyze Your Games</h2>
          <p className="muted-text">
            Pull recent games from Chess.com or Lichess, or paste any PGN to build your personal mistake trainer.
          </p>
        </div>

        <div className="pill-group" style={{ width: '100%', marginBottom: 14 }}>
          <button
            className={`pill-btn ${sourceTab === 'chesscom' ? 'active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setSourceTab('chesscom');
              setGames([]);
              setError(null);
            }}
          >
            Chess.com
          </button>
          <button
            className={`pill-btn ${sourceTab === 'lichess' ? 'active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setSourceTab('lichess');
              setGames([]);
              setError(null);
            }}
          >
            Lichess
          </button>
          <button
            className={`pill-btn ${sourceTab === 'pgn' ? 'active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setSourceTab('pgn');
              setError(null);
            }}
          >
            Paste PGN
          </button>
        </div>

        {sourceTab !== 'pgn' ? (
          <>
            <form className="join-code-row" onSubmit={handleFetchGames}>
              <input
                className="text-input"
                placeholder={
                  sourceTab === 'chesscom' ? 'Chess.com username (e.g. hikaru)' : 'Lichess username'
                }
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <button type="submit" className="btn-primary" disabled={loading}>
                <Search size={15} /> {loading ? 'Loading...' : 'Fetch'}
              </button>
            </form>

            {error && <div className="auth-error" style={{ marginTop: 10 }}>{error}</div>}

            {games.length > 0 && (
              <div className="import-games-list">
                {games.map((g) => (
                  <div key={g.id} className="import-game-row">
                    <div>
                      <div className="ig-players">
                        ⬜ {g.white} vs ⬛ {g.black}
                      </div>
                      <div className="ig-meta">
                        {g.result} • {g.timeControl} {g.date ? `• ${g.date}` : ''}
                      </div>
                    </div>
                    <button className="btn-primary-xs" onClick={() => handleAnalyzeItem(g)}>
                      <Sparkles size={13} /> Analyze
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <div>
            <textarea
              className="pgn-textarea"
              rows={7}
              placeholder="Paste full PGN here (including headers or moves like 1. e4 e5 2. Nf3 Nc6...)"
              value={pgnText}
              onChange={(e) => setPgnText(e.target.value)}
            />
            {error && <div className="auth-error" style={{ marginTop: 8 }}>{error}</div>}
            <button
              className="btn-primary"
              style={{ width: '100%', justifyContent: 'center', marginTop: 12 }}
              onClick={handleAnalyzePgn}
            >
              <FileText size={15} /> Analyze PGN &amp; Extract Mistakes
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
