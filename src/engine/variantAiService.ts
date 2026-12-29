import { getVariantAiMove, VariantGameState, VariantMove } from './variants';

let worker: Worker | null = null;
let reqId = 0;
const pending = new Map<number, (m: VariantMove | null) => void>();

function getWorker(): Worker | null {
  if (worker) return worker;
  if (typeof Worker === 'undefined') return null;
  try {
    worker = new Worker(new URL('./variantWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; move: VariantMove | null }>) => {
      const cb = pending.get(e.data.id);
      if (cb) {
        pending.delete(e.data.id);
        cb(e.data.move);
      }
    };
    worker.onerror = () => {
      worker = null;
    };
    return worker;
  } catch {
    return null;
  }
}

export function getVariantAiMoveAsync(
  state: VariantGameState,
  depth = 2
): Promise<VariantMove | null> {
  const w = getWorker();
  if (!w) {
    return Promise.resolve(getVariantAiMove(state, depth));
  }
  return new Promise((resolve) => {
    const id = ++reqId;
    const timer = setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        resolve(getVariantAiMove(state, depth));
      }
    }, 8000);
    pending.set(id, (move) => {
      clearTimeout(timer);
      resolve(move);
    });
    w.postMessage({ id, state, depth });
  });
}
