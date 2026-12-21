export interface StatCallbacks {
  onScoreChange: (score: number) => void;
  onLivesChange: (lives: number) => void;
  onLevelChange: (level: number) => void;
}

/**
 * Emite puntuación, vidas y nivel al HUD solo cuando el valor cambia respecto al
 * último emitido. La primera llamada de cada valor siempre se emite.
 * `get` se evalúa en cada emisión para usar siempre los callbacks más recientes.
 */
export function createStatEmitter(get: () => StatCallbacks) {
  let score = NaN;
  let lives = NaN;
  let level = NaN;
  return {
    score(v: number) {
      if (v === score) return;
      score = v;
      get().onScoreChange(v);
    },
    lives(v: number) {
      if (v === lives) return;
      lives = v;
      get().onLivesChange(v);
    },
    level(v: number) {
      if (v === level) return;
      level = v;
      get().onLevelChange(v);
    },
  };
}
