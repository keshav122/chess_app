import { Chess } from 'chess.js';
import { DifficultyConfig, getDifficulty, DifficultyId } from './difficulties';
import { fallbackBestMove } from './fallbackEngine';

export interface EngineEval {
  bestMoveUci: string;
  evalCp: number; // Always from White's perspective (+ = White better, - = Black better)
  mateIn: number | null; // Positive = White mates, Negative = Black mates
  pv: string[];
}

export interface MultiPvLine {
  rank: number;
  moveUci: string;
  evalCp: number; // Always from White's perspective
  mateIn: number | null;
  pv: string[];
}

class StockfishService {
  private worker: Worker | null = null;
  private ready = false;
  private initPromise: Promise<void> | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  private init(): Promise<void> {
    if (this.ready && this.worker) return Promise.resolve();
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise((resolve, reject) => {
      try {
        const w = new Worker('/stockfish/stockfish-17.1-lite-single-03e3232.js');
        this.worker = w;

        const timeout = setTimeout(() => {
          reject(new Error('Stockfish init timeout'));
        }, 12000);

        const onMsg = (e: MessageEvent) => {
          const line = typeof e.data === 'string' ? e.data : String(e.data || '');
          if (line.includes('uciok')) {
            w.postMessage('isready');
          } else if (line.includes('readyok')) {
            clearTimeout(timeout);
            w.removeEventListener('message', onMsg);
            this.ready = true;
            resolve();
          }
        };

        w.addEventListener('message', onMsg);
        w.addEventListener('error', (err) => {
          clearTimeout(timeout);
          this.worker = null;
          this.ready = false;
          reject(err);
        });
        w.postMessage('uci');
      } catch (err) {
        reject(err);
      }
    });

    return this.initPromise;
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.queue.then(fn, fn);
    this.queue = next.catch(() => {});
    return next;
  }

  private runSearch(
    fen: string,
    opts: { skillLevel: number; depth: number; moveTimeMs: number; multiPv?: number }
  ): Promise<{ lines: Map<number, { cp: number; mate: number | null; pv: string[] }>; bestMove: string }> {
    return new Promise((resolve, reject) => {
      if (!this.worker || !this.ready) {
        reject(new Error('Worker not ready'));
        return;
      }

      const w = this.worker;
      const lines = new Map<number, { cp: number; mate: number | null; pv: string[] }>();
      const turn = fen.split(' ')[1] === 'b' ? -1 : 1;

      const timeout = setTimeout(() => {
        w.removeEventListener('message', onMsg);
        w.postMessage('stop');
        const first = lines.get(1);
        resolve({
          lines,
          bestMove: first?.pv[0] || ''
        });
      }, opts.moveTimeMs + 4000);

      const onMsg = (e: MessageEvent) => {
        const line = typeof e.data === 'string' ? e.data : String(e.data || '');
        if (line.startsWith('info ') && line.includes(' pv ')) {
          const multipvMatch = line.match(/\bmultipv (\d+)/);
          const mpv = multipvMatch ? parseInt(multipvMatch[1], 10) : 1;

          const cpMatch = line.match(/\bscore cp (-?\d+)/);
          const mateMatch = line.match(/\bscore mate (-?\d+)/);
          const pvMatch = line.match(/\bpv (.+)$/);

          let cp = 0;
          let mate: number | null = null;
          if (mateMatch) {
            const rawMate = parseInt(mateMatch[1], 10);
            mate = rawMate * turn;
            cp = mate > 0 ? 10000 - Math.abs(rawMate) * 10 : -10000 + Math.abs(rawMate) * 10;
          } else if (cpMatch) {
            cp = parseInt(cpMatch[1], 10) * turn;
          }

          const pv = pvMatch ? pvMatch[1].trim().split(/\s+/) : [];
          lines.set(mpv, { cp, mate, pv });
        } else if (line.startsWith('bestmove ')) {
          clearTimeout(timeout);
          w.removeEventListener('message', onMsg);
          const bestMove = line.split(/\s+/)[1] || '';
          resolve({ lines, bestMove });
        }
      };

      w.addEventListener('message', onMsg);
      w.postMessage(`setoption name Skill Level value ${opts.skillLevel}`);
      w.postMessage(`setoption name MultiPV value ${opts.multiPv || 1}`);
      w.postMessage(`position fen ${fen}`);
      w.postMessage(`go depth ${opts.depth} movetime ${opts.moveTimeMs}`);
    });
  }

  public async getBestMove(fen: string, difficultyId: DifficultyId): Promise<EngineEval> {
    const diff: DifficultyConfig = getDifficulty(difficultyId);
    return this.enqueue(async () => {
      try {
        await this.init();
        const useMultiPv = diff.blunderRate > 0 && Math.random() < diff.blunderRate;
        const res = await this.runSearch(fen, {
          skillLevel: diff.skillLevel,
          depth: diff.depth,
          moveTimeMs: diff.moveTimeMs,
          multiPv: useMultiPv ? 4 : 1
        });

        let chosenLine = res.lines.get(1);
        let bestMoveUci = res.bestMove;

        if (useMultiPv && res.lines.size > 1) {
          const candidates = Array.from(res.lines.entries())
            .sort((a, b) => a[0] - b[0])
            .map(([, val]) => val)
            .filter((v) => v.pv.length > 0);
          if (candidates.length > 1) {
            const pickIdx = Math.min(
              candidates.length - 1,
              1 + Math.floor(Math.random() * Math.min(3, candidates.length - 1))
            );
            chosenLine = candidates[pickIdx];
            bestMoveUci = chosenLine.pv[0];
          }
        }

        if (!bestMoveUci || bestMoveUci === '(none)') {
          const fb = fallbackBestMove(fen, 2);
          return { bestMoveUci: fb.moveUci, evalCp: fb.evalCp, mateIn: null, pv: [fb.moveUci] };
        }

        return {
          bestMoveUci,
          evalCp: chosenLine?.cp ?? 0,
          mateIn: chosenLine?.mate ?? null,
          pv: chosenLine?.pv ?? [bestMoveUci]
        };
      } catch {
        const fb = fallbackBestMove(fen, 2);
        return { bestMoveUci: fb.moveUci, evalCp: fb.evalCp, mateIn: null, pv: [fb.moveUci] };
      }
    });
  }

  public async evaluatePosition(fen: string, depth = 10, moveTimeMs = 260): Promise<EngineEval> {
    return this.enqueue(async () => {
      try {
        await this.init();
        const res = await this.runSearch(fen, {
          skillLevel: 20,
          depth,
          moveTimeMs,
          multiPv: 1
        });
        const top = res.lines.get(1);
        const bestMoveUci = res.bestMove && res.bestMove !== '(none)' ? res.bestMove : top?.pv[0] || '';
        return {
          bestMoveUci,
          evalCp: top?.cp ?? 0,
          mateIn: top?.mate ?? null,
          pv: top?.pv ?? []
        };
      } catch {
        const fb = fallbackBestMove(fen, 2);
        return { bestMoveUci: fb.moveUci, evalCp: fb.evalCp, mateIn: null, pv: [fb.moveUci] };
      }
    });
  }

  public async evaluatePositionMultiPv(
    fen: string,
    multiPv = 4,
    depth = 10,
    moveTimeMs = 280
  ): Promise<MultiPvLine[]> {
    return this.enqueue(async () => {
      try {
        await this.init();
        const res = await this.runSearch(fen, {
          skillLevel: 20,
          depth,
          moveTimeMs,
          multiPv
        });
        const entries = Array.from(res.lines.entries())
          .sort((a, b) => a[0] - b[0])
          .filter(([, val]) => val.pv.length > 0 && val.pv[0] !== '(none)')
          .map(([rank, val]) => ({
            rank,
            moveUci: val.pv[0],
            evalCp: val.cp,
            mateIn: val.mate,
            pv: val.pv
          }));
        if (entries.length > 0) return entries;
        if (res.bestMove && res.bestMove !== '(none)') {
          return [{ rank: 1, moveUci: res.bestMove, evalCp: 0, mateIn: null, pv: [res.bestMove] }];
        }
        return [];
      } catch {
        const fb = fallbackBestMove(fen, 2);
        return fb.moveUci
          ? [{ rank: 1, moveUci: fb.moveUci, evalCp: fb.evalCp, mateIn: null, pv: [fb.moveUci] }]
          : [];
      }
    });
  }
}

export const stockfish = new StockfishService();

export function uciToSan(fen: string, uci: string): string {
  if (!uci || uci.length < 4) return uci;
  try {
    const chess = new Chess(fen);
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;
    const move = chess.move({ from, to, promotion });
    return move ? move.san : uci;
  } catch {
    return uci;
  }
}
