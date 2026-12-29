import { getVariantAiMove, VariantGameState } from './variants';

self.onmessage = (e: MessageEvent<{ id: number; state: VariantGameState; depth: number }>) => {
  const { id, state, depth } = e.data;
  try {
    const move = getVariantAiMove(state, depth);
    self.postMessage({ id, move });
  } catch {
    self.postMessage({ id, move: null });
  }
};
