"use client";

import { useState, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import { fetchGame } from "@/lib/games";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/context/UserContext";
import type { GameRow } from "@/lib/games";
import type { Route } from "@/lib/types";
import { SKIN_OPTIONS, SKINNABLE_GAMES, type SkinId } from "@/lib/skins";
import TouchControls from "@/components/TouchControls";
import GameHud from "@/components/GameHud";
import { createGameStatsStore, type GameStatsStore } from "@/lib/gameStats";

const RocasGame = dynamic(() => import("@/components/games/RocasGame"), { ssr: false });
const CaidaGame = dynamic(() => import("@/components/games/CaidaGame"), { ssr: false });
const BloqueBusterGame = dynamic(() => import("@/components/games/BloqueBusterGame"), {
  ssr: false,
});
const SerpienteGame = dynamic(() => import("@/components/games/SerpienteGame"), { ssr: false });
const CruceNeonGame = dynamic(() => import("@/components/games/CruceNeonGame"), { ssr: false });
const FroggerGame = dynamic(() => import("@/components/games/FroggerGame"), { ssr: false });

interface GamePlayerProps {
  id: string;
  navigate: (r: Route) => void;
}

/** Arena de relleno para ids sin juego implementado: genera puntuación y nivel falsos. */
function PlaceholderArena({
  store,
  paused,
  over,
}: {
  store: GameStatsStore;
  paused: boolean;
  over: boolean;
}) {
  useEffect(() => {
    if (over || paused) return;
    const t = setInterval(() => {
      const score = store.get().score + Math.floor(10 + Math.random() * 90);
      const level = store.get().level;
      store.set({ score, level: score % 2500 < 100 ? level + 1 : level });
    }, 220);
    return () => clearInterval(t);
  }, [store, over, paused]);

  return (
    <div className="game-arena">
      <div className="grid-floor" />
      <div className="enemy e1" />
      <div className="enemy e2" />
      <div className="enemy e3" />
      <div className="player-ship" />
    </div>
  );
}

export default function GamePlayer({ id, navigate }: GamePlayerProps) {
  const { user, loading } = useUser();
  const [game, setGame] = useState<GameRow | null>(null);
  const [store] = useState(createGameStatsStore);

  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [restartKey, setRestartKey] = useState(0);
  const [skin, setSkin] = useState<SkinId>("clasico");

  const isRocas = id === "rocas";
  const isCaida = id === "caida";
  const isBloqueBuster = id === "bloque-buster";
  const isSerpiente = id === "serpiente";
  const isCruceNeon = id === "cruce-neon";
  const isFrogger = id === "frogger";
  const hasSkins = SKINNABLE_GAMES.includes(id);

  useEffect(() => {
    fetchGame(id).then(setGame);
  }, [id]);

  // Callbacks con identidad estable: los juegos no se re-renderizan al cambiar el marcador.
  const handleScore = useCallback((score: number) => store.set({ score }), [store]);
  const handleLives = useCallback((lives: number) => store.set({ lives }), [store]);
  const handleLevel = useCallback((level: number) => store.set({ level }), [store]);
  const handleGameOver = useCallback(() => setOver(true), []);

  const restart = () => {
    store.reset();
    setPaused(false);
    setOver(false);
    setSaved(false);
    setSaveError(false);
    setRestartKey((k) => k + 1);
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    setSaveError(false);
    // Cliente con la sesión en cookies: la RLS solo admite al dueño de la puntuación.
    const { error } = await createClient().from("scores").insert({
      game_id: id,
      user_id: user.id,
      player_name: user.name,
      score: store.get().score,
    });
    setSaving(false);
    if (error) setSaveError(true);
    else setSaved(true);
  };

  if (!game) return null;

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <GameHud store={store} name={user?.name ?? "INVITADO"} />
        <div className="hud-actions">
          {hasSkins && (
            <select
              className="skin-select"
              aria-label="Tema"
              value={skin}
              onChange={(e) => setSkin(e.target.value as SkinId)}
            >
              {SKIN_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  TEMA: {o.label}
                </option>
              ))}
            </select>
          )}
          <button className="btn yellow" onClick={() => setPaused((p) => !p)}>
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button className="btn magenta" onClick={() => setOver(true)}>
            FIN
          </button>
          <button className="btn ghost" onClick={() => navigate({ name: "detalle", id: game.id })}>
            SALIR
          </button>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {isRocas ? (
            <RocasGame
              key={restartKey}
              skin={skin}
              paused={paused}
              onScoreChange={handleScore}
              onLivesChange={handleLives}
              onLevelChange={handleLevel}
              onGameOver={handleGameOver}
            />
          ) : isCaida ? (
            <CaidaGame
              key={restartKey}
              skin={skin}
              paused={paused}
              onScoreChange={handleScore}
              onLivesChange={handleLives}
              onLevelChange={handleLevel}
              onGameOver={handleGameOver}
            />
          ) : isBloqueBuster ? (
            <BloqueBusterGame
              key={restartKey}
              paused={paused}
              onScoreChange={handleScore}
              onLivesChange={handleLives}
              onLevelChange={handleLevel}
              onGameOver={handleGameOver}
            />
          ) : isSerpiente ? (
            <SerpienteGame
              key={restartKey}
              skin={skin}
              paused={paused}
              onScoreChange={handleScore}
              onLivesChange={handleLives}
              onLevelChange={handleLevel}
              onGameOver={handleGameOver}
            />
          ) : isCruceNeon ? (
            <CruceNeonGame
              key={restartKey}
              paused={paused}
              onScoreChange={handleScore}
              onLivesChange={handleLives}
              onLevelChange={handleLevel}
              onGameOver={handleGameOver}
            />
          ) : isFrogger ? (
            <FroggerGame
              key={restartKey}
              skin={skin}
              paused={paused}
              onScoreChange={handleScore}
              onLivesChange={handleLives}
              onLevelChange={handleLevel}
              onGameOver={handleGameOver}
            />
          ) : (
            <PlaceholderArena store={store} paused={paused} over={over} />
          )}
          {paused && (
            <div className="crt-content" style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}>
              <div>
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                  EN PAUSA
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: "var(--ink-dim)",
                    marginTop: 10,
                    letterSpacing: "0.16em",
                  }}
                >
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {!over && <TouchControls key={restartKey} gameId={game.id} paused={paused} />}

      {over && (
        <div className="modal-bd">
          <div className="modal">
            <h2>FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{store.get().score.toLocaleString("es-ES")}</div>
            {saved ? (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            ) : user ? (
              <>
                {saveError && (
                  <p className="auth-msg error" role="alert">
                    No se pudo guardar la puntuación. Revisa tu conexión y reintenta.
                  </p>
                )}
                <div className="input-row" style={{ justifyContent: "center" }}>
                  <button className="btn yellow" onClick={handleSave} disabled={saving}>
                    {saving ? "GUARDANDO…" : `GUARDAR COMO ${user.name}`}
                  </button>
                </div>
              </>
            ) : loading ? null : (
              <>
                <div className="input-row" style={{ justifyContent: "center" }}>
                  <button className="btn yellow" onClick={() => navigate({ name: "auth" })}>
                    INICIA SESIÓN PARA GUARDAR
                  </button>
                </div>
                <p className="auth-hint">
                  Esta partida de invitado no se conservará. Entra antes de jugar para aparecer en
                  el Salón de la Fama.
                </p>
              </>
            )}
            <div className="actions">
              <button className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <button className="btn magenta" onClick={() => navigate({ name: "biblioteca" })}>
                VOLVER AL VAULT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
