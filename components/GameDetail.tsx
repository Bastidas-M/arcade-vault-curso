'use client';

import { useState, useEffect } from 'react';
import { fetchGame } from '@/lib/games';
import { seededScores } from '@/lib/data';
import type { GameRow } from '@/lib/games';
import type { Route } from '@/lib/types';

interface GameDetailProps {
  id: string;
  navigate: (r: Route) => void;
}

export default function GameDetail({ id, navigate }: GameDetailProps) {
  const [game, setGame] = useState<GameRow | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(false);
    fetchGame(id).then((data) => {
      setGame(data);
      setLoaded(true);
    });
  }, [id]);

  const scores = seededScores(id.length * 17 + 3, 10);

  if (!loaded) {
    return (
      <div className="av-detail fade-in" style={{ opacity: 0.4 }}>
        <div>
          <div className="detail-cover"><div className="cover-bg" /></div>
          <div style={{ marginTop: 20 }} className="detail-info">
            <div className="pixel" style={{ fontSize: 12, color: 'var(--ink-dim)', letterSpacing: '0.16em' }}>
              CARGANDO…
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!game) {
    return (
      <div className="av-detail fade-in" style={{ textAlign: 'center', padding: '80px 0' }}>
        <div className="pixel neon-magenta" style={{ fontSize: 16, marginBottom: 16 }}>JUEGO NO ENCONTRADO</div>
        <button className="btn ghost lg" onClick={() => navigate({ name: 'biblioteca' })}>VOLVER AL VAULT</button>
      </div>
    );
  }

  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={'cover-bg ' + game.cover} />
        </div>
        <div style={{ marginTop: 20 }} className="detail-info">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>TECLADO / TÁCTIL</span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          <div className="stat-strip">
            <div>
              <div className="l">Partidas</div>
              <div className="v">{game.plays}</div>
            </div>
            <div>
              <div className="l">Mejor global</div>
              <div className="v" style={{ color: 'var(--magenta)', textShadow: '0 0 6px rgba(255,0,110,0.5)' }}>
                {game.best.toLocaleString('es-ES')}
              </div>
            </div>
            <div>
              <div className="l">Dificultad</div>
              <div className="v" style={{ color: 'var(--yellow)', textShadow: '0 0 6px rgba(245,255,0,0.5)' }}>
                ★ ★ ★ ☆ ☆
              </div>
            </div>
          </div>
          <div className="detail-actions">
            <button
              className="btn xl pulse"
              onClick={() => navigate({ name: 'player', id: game.id })}
            >
              ▶  JUGAR AHORA
            </button>
            <button
              className="btn ghost lg"
              onClick={() => navigate({ name: 'biblioteca' })}
            >
              VOLVER AL VAULT
            </button>
          </div>
        </div>
      </div>

      <aside>
        <div className="leaderboard">
          <h3>MEJORES PUNTUACIONES</h3>
          {scores.map((r, i) => (
            <div
              key={r.name}
              className={'lb-row' + (i === 0 ? ' top1' : i === 1 ? ' top2' : i === 2 ? ' top3' : '')}
            >
              <div className="rk">#{String(r.rank).padStart(2, '0')}</div>
              <div className="pl">
                {r.name}
                <div style={{ fontSize: 10, color: 'var(--ink-faint)', letterSpacing: '0.1em' }}>
                  {r.date}
                </div>
              </div>
              <div className="sc">{r.score.toLocaleString('es-ES')}</div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
