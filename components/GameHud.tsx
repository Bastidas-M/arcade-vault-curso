"use client";

import { memo, useSyncExternalStore } from "react";
import type { GameStatsStore } from "@/lib/gameStats";

interface GameHudProps {
  store: GameStatsStore;
  name: string;
}

/**
 * Marcador de la partida: jugador, puntuación, vidas y nivel.
 * Lee el almacén con useSyncExternalStore, así que un cambio de puntuación
 * solo re-renderiza este componente y no el resto de la página de juego.
 */
function GameHud({ store, name }: GameHudProps) {
  const { score, lives, level } = useSyncExternalStore(store.subscribe, store.get, store.get);

  return (
    <div className="hud-stats">
      <div className="hud-stat">
        <div className="l">Jugador</div>
        <div className="v" style={{ color: "var(--ink)" }}>
          {name}
        </div>
      </div>
      <div className="hud-stat">
        <div className="l">Puntuación</div>
        <div className="v">{score.toLocaleString("es-ES")}</div>
      </div>
      <div className="hud-stat lives">
        <div className="l">Vidas</div>
        <div className="v">{"♥ ".repeat(lives).trim() || "—"}</div>
      </div>
      <div className="hud-stat level">
        <div className="l">Nivel</div>
        <div className="v">{String(level).padStart(2, "0")}</div>
      </div>
    </div>
  );
}

export default memo(GameHud);
