export interface GameStats {
  score: number;
  lives: number;
  level: number;
}

export interface GameStatsStore {
  /** Snapshot actual. Mantiene la misma referencia mientras no cambie ningún valor. */
  get(): GameStats;
  /** Actualiza valores y notifica solo si alguno cambió. */
  set(patch: Partial<GameStats>): void;
  /** Vuelve a score 0, lives 3, level 1. */
  reset(): void;
  /** Para useSyncExternalStore. Devuelve la función que cancela la suscripción. */
  subscribe(listener: () => void): () => void;
}

const INITIAL: GameStats = { score: 0, lives: 3, level: 1 };

/** Almacén de puntuación, vidas y nivel de una partida, leído solo por el HUD. */
export function createGameStatsStore(): GameStatsStore {
  let stats: GameStats = INITIAL;
  const listeners = new Set<() => void>();

  const emit = () => {
    for (const l of listeners) l();
  };

  return {
    get: () => stats,
    set(patch) {
      const next = { ...stats, ...patch };
      if (next.score === stats.score && next.lives === stats.lives && next.level === stats.level) {
        return;
      }
      stats = next;
      emit();
    },
    reset() {
      if (stats === INITIAL) return;
      stats = INITIAL;
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
