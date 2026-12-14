'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { fetchGames } from '@/lib/games';
import type { GameRow } from '@/lib/games';
import type { Route } from '@/lib/types';

const CATS = ['TODOS', 'ARCADE', 'PUZZLE', 'SHOOTER', 'VERSUS'];
const SKELETON = Array.from({ length: 8 }, (_, i) => i);

interface GameCardProps {
  game: GameRow;
  onSelect: (game: GameRow) => void;
}

function GameCard({ game, onSelect }: GameCardProps) {
  const tiltRef = useRef<HTMLDivElement>(null);

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = tiltRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `translateY(-6px) rotateX(${-py * 6}deg) rotateY(${px * 8}deg)`;
  };

  const onLeave = () => {
    if (tiltRef.current) tiltRef.current.style.transform = '';
  };

  return (
    <div
      ref={tiltRef}
      className="card"
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      onClick={() => onSelect(game)}
    >
      <div className="cover">
        <div className={'cover-bg ' + game.cover} />
        <div className="label">{game.cat}</div>
      </div>
      <div className="meta">
        <div className="title">{game.title}</div>
        <div className="desc">{game.short}</div>
        <div className="row">
          <div className="score-badge">
            <span>MEJOR PUNTUACIÓN</span>
            <b>{game.best.toLocaleString('es-ES')}</b>
          </div>
          <button
            className={'btn ' + (game.color === 'magenta' ? 'magenta' : game.color === 'yellow' ? 'yellow' : '')}
            onClick={(e) => { e.stopPropagation(); onSelect(game); }}
          >
            JUGAR
          </button>
        </div>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="card" style={{ opacity: 0.3, pointerEvents: 'none' }}>
      <div className="cover"><div className="cover-bg" /></div>
      <div className="meta">
        <div className="title pixel" style={{ width: '60%', background: 'var(--ink-faint)', height: 14 }} />
        <div className="desc" style={{ width: '80%', background: 'var(--ink-faint)', height: 10, marginTop: 8 }} />
      </div>
    </div>
  );
}

interface LibraryProps {
  navigate: (r: Route) => void;
}

export default function Library({ navigate }: LibraryProps) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('TODOS');
  const [games, setGames] = useState<GameRow[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetchGames().then((data) => {
      setGames(data);
      setLoaded(true);
    });
  }, []);

  const filtered = useMemo(
    () => games.filter(
      (g) => (cat === 'TODOS' || g.cat === cat) && g.title.toLowerCase().includes(q.toLowerCase())
    ),
    [games, q, cat]
  );

  return (
    <div className="fade-in">
      <section className="av-hero">
        <h1 className="flicker">ARCADE VAULT</h1>
        <div className="sub">
          INSERTA UNA MONEDA PARA JUGAR <span className="blink">_</span>
        </div>
      </section>

      <div className="av-filters">
        <div className="av-search">
          <span className="ico">⌕</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar un juego por nombre…"
          />
        </div>
        <div className="av-chips">
          {CATS.map((c) => (
            <button
              key={c}
              className={'chip' + (cat === c ? ' active' : '')}
              onClick={() => setCat(c)}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="av-grid">
        {!loaded ? (
          SKELETON.map((i) => <SkeletonCard key={i} />)
        ) : filtered.length === 0 ? (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 80, color: 'var(--ink-faint)' }}>
            <div className="pixel" style={{ fontSize: 14, color: 'var(--magenta)', marginBottom: 12 }}>
              NO HAY RESULTADOS
            </div>
            <div>Intenta otra búsqueda o categoría.</div>
          </div>
        ) : (
          filtered.map((g) => (
            <GameCard
              key={g.id}
              game={g}
              onSelect={(game) => navigate({ name: 'detalle', id: game.id })}
            />
          ))
        )}
      </div>
    </div>
  );
}
