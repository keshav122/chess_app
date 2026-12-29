import { Chess } from 'chess.js';

export interface ImportedGameItem {
  id: string;
  source: 'chesscom' | 'lichess' | 'pgn';
  white: string;
  black: string;
  result: string;
  timeControl: string;
  opening?: string;
  date: string;
  userColor: 'w' | 'b' | 'both';
  pgn: string;
}

export interface ParsedPgnPayload {
  moves: string[];
  clocksSec: (number | null)[];
  whiteName: string;
  blackName: string;
  resultText: string;
  startFen?: string;
  userColor: 'w' | 'b' | 'both';
}

function parseClockToSeconds(comment: string): number | null {
  const m = comment.match(/\[%clk\s+(\d+):(\d+)(?::(\d+(?:\.\d+)?))?\]/);
  if (!m) return null;
  if (m[3] !== undefined) {
    return parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + Math.floor(parseFloat(m[3]));
  }
  return parseInt(m[1], 10) * 60 + Math.floor(parseFloat(m[2]));
}

export function parsePgnToAnalyzable(
  pgn: string,
  perspectiveUsername?: string
): ParsedPgnPayload {
  const loader = new Chess();
  loader.loadPgn(pgn);
  const headers = loader.header();
  const startFen = headers.FEN || undefined;
  const verbose = loader.history({ verbose: true });
  const commentsMap = new Map<string, string>();
  for (const c of loader.getComments()) {
    commentsMap.set(c.fen, c.comment);
  }

  const replay = startFen ? new Chess(startFen) : new Chess();
  const moves: string[] = [];
  const clocksSec: (number | null)[] = [];

  for (const mv of verbose) {
    const applied = replay.move(mv.san);
    if (!applied) break;
    moves.push(applied.san);
    const comment = commentsMap.get(replay.fen());
    clocksSec.push(comment ? parseClockToSeconds(comment) : null);
  }

  const whiteName = headers.White || 'White';
  const blackName = headers.Black || 'Black';
  const resultText = headers.Result || 'Imported Game';

  let userColor: 'w' | 'b' | 'both' = 'both';
  if (perspectiveUsername) {
    const target = perspectiveUsername.trim().toLowerCase();
    if (whiteName.toLowerCase() === target) userColor = 'w';
    else if (blackName.toLowerCase() === target) userColor = 'b';
  }

  return {
    moves,
    clocksSec,
    whiteName,
    blackName,
    resultText,
    startFen,
    userColor
  };
}

export async function fetchChessComGames(
  username: string,
  limit = 12
): Promise<ImportedGameItem[]> {
  const clean = username.trim().toLowerCase();
  if (!clean) throw new Error('Enter a Chess.com username.');

  const archRes = await fetch(
    `https://api.chess.com/pub/player/${encodeURIComponent(clean)}/games/archives`
  );
  if (!archRes.ok) {
    throw new Error(
      archRes.status === 404
        ? `Chess.com user "${username}" not found.`
        : 'Could not reach Chess.com public API.'
    );
  }
  const archData = (await archRes.json()) as { archives?: string[] };
  const archives = archData.archives || [];
  if (archives.length === 0) return [];

  const collected: ImportedGameItem[] = [];
  for (let i = archives.length - 1; i >= 0 && collected.length < limit; i--) {
    const gRes = await fetch(archives[i]);
    if (!gRes.ok) continue;
    const gData = (await gRes.json()) as {
      games?: Array<{
        url?: string;
        pgn?: string;
        rules?: string;
        time_class?: string;
        time_control?: string;
        end_time?: number;
        white?: { username?: string; rating?: number; result?: string };
        black?: { username?: string; rating?: number; result?: string };
      }>;
    };
    const games = (gData.games || []).slice().reverse();
    for (const g of games) {
      if (g.rules && g.rules !== 'chess') continue;
      if (!g.pgn) continue;
      const wName = g.white?.username || 'White';
      const bName = g.black?.username || 'Black';
      const userColor: 'w' | 'b' | 'both' =
        wName.toLowerCase() === clean ? 'w' : bName.toLowerCase() === clean ? 'b' : 'both';
      const resultStr =
        g.white?.result === 'win'
          ? '1-0'
          : g.black?.result === 'win'
          ? '0-1'
          : '1/2-1/2';
      collected.push({
        id: g.url || `cc_${collected.length}`,
        source: 'chesscom',
        white: `${wName}${g.white?.rating ? ` (${g.white.rating})` : ''}`,
        black: `${bName}${g.black?.rating ? ` (${g.black.rating})` : ''}`,
        result: resultStr,
        timeControl: g.time_class || g.time_control || 'Chess',
        date: g.end_time ? new Date(g.end_time * 1000).toLocaleDateString() : '',
        userColor,
        pgn: g.pgn
      });
      if (collected.length >= limit) break;
    }
  }
  return collected;
}

export async function fetchLichessGames(
  username: string,
  limit = 12
): Promise<ImportedGameItem[]> {
  const clean = username.trim();
  if (!clean) throw new Error('Enter a Lichess username.');

  const res = await fetch(
    `https://lichess.org/api/games/user/${encodeURIComponent(clean)}?max=${limit}&pgnInJson=true&clocks=true&perfType=bullet,blitz,rapid,classical`,
    { headers: { Accept: 'application/x-ndjson' } }
  );
  if (!res.ok) {
    throw new Error(
      res.status === 404
        ? `Lichess user "${username}" not found.`
        : 'Could not reach Lichess public API.'
    );
  }
  const text = await res.text();
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const items: ImportedGameItem[] = [];
  for (const line of lines) {
    try {
      const g = JSON.parse(line) as {
        id: string;
        speed?: string;
        createdAt?: number;
        winner?: 'white' | 'black';
        status?: string;
        pgn?: string;
        players?: {
          white?: { user?: { name?: string }; rating?: number };
          black?: { user?: { name?: string }; rating?: number };
        };
      };
      if (!g.pgn) continue;
      const wName = g.players?.white?.user?.name || 'White';
      const bName = g.players?.black?.user?.name || 'Black';
      const userColor: 'w' | 'b' | 'both' =
        wName.toLowerCase() === clean.toLowerCase()
          ? 'w'
          : bName.toLowerCase() === clean.toLowerCase()
          ? 'b'
          : 'both';
      const resultStr =
        g.winner === 'white' ? '1-0' : g.winner === 'black' ? '0-1' : '1/2-1/2';

      items.push({
        id: g.id,
        source: 'lichess',
        white: `${wName}${g.players?.white?.rating ? ` (${g.players.white.rating})` : ''}`,
        black: `${bName}${g.players?.black?.rating ? ` (${g.players.black.rating})` : ''}`,
        result: resultStr,
        timeControl: g.speed || 'Chess',
        date: g.createdAt ? new Date(g.createdAt).toLocaleDateString() : '',
        userColor,
        pgn: g.pgn
      });
    } catch {
      // ignore malformed ndjson line
    }
  }
  return items;
}
