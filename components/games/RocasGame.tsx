'use client';

import { useEffect, useRef } from 'react';

export type SkinId = 'clasico' | 'neon' | 'retro';

interface Palette {
  bg: string;
  ship: string;
  thrust: string;
  rock: string;
  ufo: string;
  bullet: string;
  ufoBullet: string;
  glow: number;
  pixelated: boolean;
}

export const SKINS: Record<SkinId, Palette> = {
  clasico: {
    bg: '#000', ship: '#fff', thrust: '#ff0', rock: '#aaa',
    ufo: '#0ff', bullet: '#ff0', ufoBullet: '#f0f', glow: 0, pixelated: false,
  },
  neon: {
    bg: '#0a0a18', ship: '#00f5ff', thrust: '#f5ff00', rock: '#00ff88',
    ufo: '#ff2bd6', bullet: '#f5ff00', ufoBullet: '#ff2bd6', glow: 12, pixelated: false,
  },
  retro: {
    bg: '#0f380f', ship: '#9bbc0f', thrust: '#8bac0f', rock: '#8bac0f',
    ufo: '#9bbc0f', bullet: '#9bbc0f', ufoBullet: '#8bac0f', glow: 0, pixelated: true,
  },
};

interface RocasGameProps {
  skin?: SkinId;
  paused: boolean;
  onScoreChange: (n: number) => void;
  onLivesChange: (n: number) => void;
  onLevelChange: (n: number) => void;
  onGameOver: () => void;
}

interface Vec2 { x: number; y: number; }

interface Ship {
  pos: Vec2;
  vel: Vec2;
  angle: number;
  thrusting: boolean;
  invincible: number;
}

interface Bullet {
  pos: Vec2;
  vel: Vec2;
  life: number;
}

interface Rock {
  pos: Vec2;
  vel: Vec2;
  radius: number;
  angle: number;
  spin: number;
  verts: Vec2[];
}

interface Ufo {
  pos: Vec2;
  vel: Vec2;
  cooldown: number;
}

interface UfoBullet {
  pos: Vec2;
  vel: Vec2;
  life: number;
}

const SHIP_RADIUS = 12;
const BULLET_RADIUS = 4;
const BULLET_SPEED = 7;
const BULLET_LIFE = 60;
const MAX_BULLETS = 5;
const THRUST = 0.1;
const FRICTION = 0.99;
const ROT_SPEED = 0.09;
const ROCK_RADII = [48, 24, 12] as const;
const ROCK_SCORE = [100, 200, 300] as const;
const UFO_SCORE = 500;
const UFO_INTERVAL = 1200;
const UFO_COOLDOWN = 120;

function randomVerts(radius: number, seed: number): Vec2[] {
  const count = 8 + (seed % 4);
  const verts: Vec2[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const r = radius * (0.75 + 0.25 * Math.sin(seed * (i + 1) * 7.3));
    verts.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
  }
  return verts;
}

function makeRock(pos: Vec2, radius: number, seed: number): Rock {
  const speed = (1.5 + Math.random()) * (48 / radius);
  const dir = Math.random() * Math.PI * 2;
  return {
    pos: { ...pos },
    vel: { x: Math.cos(dir) * speed, y: Math.sin(dir) * speed },
    radius,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.04,
    verts: randomVerts(radius, seed),
  };
}

function wrap(val: number, max: number) {
  if (val < 0) return val + max;
  if (val > max) return val - max;
  return val;
}

function dist(a: Vec2, b: Vec2) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export default function RocasGame({
  skin = 'clasico',
  paused,
  onScoreChange,
  onLivesChange,
  onLevelChange,
  onGameOver,
}: RocasGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({
    ship: null as Ship | null,
    bullets: [] as Bullet[],
    rocks: [] as Rock[],
    ufo: null as Ufo | null,
    ufoBullets: [] as UfoBullet[],
    ufoTimer: UFO_INTERVAL,
    score: 0,
    lives: 3,
    level: 1,
    keys: {} as Record<string, boolean>,
    over: false,
    shootCooldown: 0,
  });
  const pausedRef = useRef(paused);
  const skinRef = useRef<SkinId>(skin);
  const rafRef = useRef<number>(0);
  const callbacksRef = useRef({ onScoreChange, onLivesChange, onLevelChange, onGameOver });

  useEffect(() => {
    callbacksRef.current = { onScoreChange, onLivesChange, onLevelChange, onGameOver };
  });

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    skinRef.current = skin;
  }, [skin]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d')!;
    const s = stateRef.current;

    function resize() {
      if (!canvas) return;
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    }

    function initShip(): Ship {
      return {
        pos: { x: canvas!.width / 2, y: canvas!.height / 2 },
        vel: { x: 0, y: 0 },
        angle: -Math.PI / 2,
        thrusting: false,
        invincible: 180,
      };
    }

    function spawnRocks(level: number) {
      const count = 3 + level;
      s.rocks = [];
      for (let i = 0; i < count; i++) {
        let pos: Vec2;
        let tries = 0;
        do {
          pos = { x: Math.random() * canvas!.width, y: Math.random() * canvas!.height };
        } while (dist(pos, s.ship!.pos) < 120 && ++tries < 100);
        s.rocks.push(makeRock(pos, 48, Math.floor(Math.random() * 1000)));
      }
    }

    function init() {
      resize();
      s.ship = initShip();
      s.bullets = [];
      s.rocks = [];
      s.ufo = null;
      s.ufoBullets = [];
      s.ufoTimer = UFO_INTERVAL;
      s.score = 0;
      s.lives = 3;
      s.level = 1;
      s.over = false;
      s.shootCooldown = 0;
      spawnRocks(1);
      callbacksRef.current.onScoreChange(0);
      callbacksRef.current.onLivesChange(3);
      callbacksRef.current.onLevelChange(1);
    }

    function loop() {
      if (!pausedRef.current && !s.over) {
        update();
      }
      draw();
      rafRef.current = requestAnimationFrame(loop);
    }

    function update() {
      const ship = s.ship!;
      const w = canvas!.width;
      const h = canvas!.height;

      // Rotation
      if (s.keys['ArrowLeft'] || s.keys['a']) ship.angle -= ROT_SPEED;
      if (s.keys['ArrowRight'] || s.keys['d']) ship.angle += ROT_SPEED;

      // Thrust
      ship.thrusting = !!(s.keys['ArrowUp'] || s.keys['w']);
      if (ship.thrusting) {
        ship.vel.x += Math.cos(ship.angle) * THRUST;
        ship.vel.y += Math.sin(ship.angle) * THRUST;
      }
      ship.vel.x *= FRICTION;
      ship.vel.y *= FRICTION;
      ship.pos.x = wrap(ship.pos.x + ship.vel.x, w);
      ship.pos.y = wrap(ship.pos.y + ship.vel.y, h);
      if (ship.invincible > 0) ship.invincible--;

      // Shoot
      if (s.shootCooldown > 0) s.shootCooldown--;
      if ((s.keys[' '] || s.keys['shoot']) && s.shootCooldown === 0 && s.bullets.length < MAX_BULLETS) {
        s.bullets.push({
          pos: { x: ship.pos.x + Math.cos(ship.angle) * SHIP_RADIUS, y: ship.pos.y + Math.sin(ship.angle) * SHIP_RADIUS },
          vel: { x: Math.cos(ship.angle) * BULLET_SPEED + ship.vel.x, y: Math.sin(ship.angle) * BULLET_SPEED + ship.vel.y },
          life: BULLET_LIFE,
        });
        s.shootCooldown = 10;
      }

      // Bullets
      s.bullets = s.bullets.filter(b => {
        b.pos.x = wrap(b.pos.x + b.vel.x, w);
        b.pos.y = wrap(b.pos.y + b.vel.y, h);
        b.life--;
        return b.life > 0;
      });

      // Rocks
      s.rocks.forEach(r => {
        r.pos.x = wrap(r.pos.x + r.vel.x, w);
        r.pos.y = wrap(r.pos.y + r.vel.y, h);
        r.angle += r.spin;
      });

      // UFO timer (level >= 2)
      if (s.level >= 2 && !s.ufo) {
        s.ufoTimer--;
        if (s.ufoTimer <= 0) spawnUfo();
      }

      // UFO movement
      if (s.ufo) {
        s.ufo.pos.x = wrap(s.ufo.pos.x + s.ufo.vel.x, w);
        s.ufo.pos.y = wrap(s.ufo.pos.y + s.ufo.vel.y, h);
        s.ufo.cooldown--;
        if (s.ufo.cooldown <= 0) {
          fireUfo();
          s.ufo.cooldown = UFO_COOLDOWN;
        }
      }

      // UFO bullets
      s.ufoBullets = s.ufoBullets.filter(b => {
        b.pos.x = wrap(b.pos.x + b.vel.x, w);
        b.pos.y = wrap(b.pos.y + b.vel.y, h);
        b.life--;
        return b.life > 0;
      });

      checkCollisions();

      // Next level
      if (s.rocks.length === 0 && !s.ufo) {
        const newLevel = s.level + 1;
        s.level = newLevel;
        s.ufoTimer = UFO_INTERVAL;
        s.bullets = [];
        s.ufoBullets = [];
        ship.pos = { x: w / 2, y: h / 2 };
        ship.vel = { x: 0, y: 0 };
        ship.invincible = 180;
        spawnRocks(newLevel);
        callbacksRef.current.onLevelChange(newLevel);
      }
    }

    function spawnUfo() {
      const w = canvas!.width;
      const h = canvas!.height;
      const side = Math.floor(Math.random() * 4);
      let pos: Vec2;
      if (side === 0) pos = { x: 0, y: Math.random() * h };
      else if (side === 1) pos = { x: w, y: Math.random() * h };
      else if (side === 2) pos = { x: Math.random() * w, y: 0 };
      else pos = { x: Math.random() * w, y: h };
      const speed = 1.5;
      const dir = Math.random() * Math.PI * 2;
      s.ufo = { pos, vel: { x: Math.cos(dir) * speed, y: Math.sin(dir) * speed }, cooldown: UFO_COOLDOWN };
    }

    function fireUfo() {
      if (!s.ufo || !s.ship) return;
      const dx = s.ship.pos.x - s.ufo.pos.x;
      const dy = s.ship.pos.y - s.ufo.pos.y;
      const len = Math.hypot(dx, dy) || 1;
      const speed = 3.5;
      s.ufoBullets.push({
        pos: { ...s.ufo.pos },
        vel: { x: (dx / len) * speed, y: (dy / len) * speed },
        life: 90,
      });
    }

    function checkCollisions() {
      const ship = s.ship!;

      // Bullets vs rocks
      const hitBullets = new Set<number>();
      const survivingRocks: Rock[] = [];
      s.rocks.forEach(rock => {
        let hit = false;
        s.bullets.forEach((b, bi) => {
          if (hit || hitBullets.has(bi)) return;
          if (dist(b.pos, rock.pos) < BULLET_RADIUS + rock.radius) {
            hit = true;
            hitBullets.add(bi);
            const idx = ROCK_RADII.indexOf(rock.radius as typeof ROCK_RADII[number]);
            s.score += ROCK_SCORE[idx] ?? 100;
            callbacksRef.current.onScoreChange(s.score);
            if (rock.radius > 12) {
              const nextR = rock.radius === 48 ? 24 : 12;
              for (let k = 0; k < 2; k++) {
                survivingRocks.push(makeRock(rock.pos, nextR, Math.floor(Math.random() * 1000)));
              }
            }
          }
        });
        if (!hit) survivingRocks.push(rock);
      });
      s.rocks = survivingRocks;
      s.bullets = s.bullets.filter((_, bi) => !hitBullets.has(bi));

      // Bullets vs UFO
      if (s.ufo) {
        for (let bi = s.bullets.length - 1; bi >= 0; bi--) {
          if (dist(s.bullets[bi].pos, s.ufo!.pos) < BULLET_RADIUS + 20) {
            s.bullets.splice(bi, 1);
            s.score += UFO_SCORE;
            callbacksRef.current.onScoreChange(s.score);
            s.ufo = null;
            s.ufoTimer = UFO_INTERVAL;
            break;
          }
        }
      }

      // Ship vs rocks
      if (ship.invincible === 0) {
        for (const rock of s.rocks) {
          if (dist(ship.pos, rock.pos) < SHIP_RADIUS + rock.radius * 0.8) {
            loseLife();
            return;
          }
        }
        // Ship vs UFO
        if (s.ufo && dist(ship.pos, s.ufo.pos) < SHIP_RADIUS + 20) {
          loseLife();
          return;
        }
        // UFO bullets vs ship
        for (const b of s.ufoBullets) {
          if (dist(ship.pos, b.pos) < SHIP_RADIUS + BULLET_RADIUS) {
            loseLife();
            return;
          }
        }
      }
    }

    function loseLife() {
      const ship = s.ship!;
      const w = canvas!.width;
      const h = canvas!.height;
      s.lives--;
      callbacksRef.current.onLivesChange(s.lives);
      if (s.lives <= 0) {
        s.over = true;
        callbacksRef.current.onGameOver();
        return;
      }
      ship.pos = { x: w / 2, y: h / 2 };
      ship.vel = { x: 0, y: 0 };
      ship.invincible = 180;
      s.ufoBullets = [];
    }

    function draw() {
      const w = canvas!.width;
      const h = canvas!.height;
      const pal = SKINS[skinRef.current] ?? SKINS.clasico;
      ctx.imageSmoothingEnabled = !pal.pixelated;
      ctx.shadowBlur = 0;
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      if (s.over) return;

      ctx.shadowBlur = pal.glow;

      const ship = s.ship!;

      // Draw ship (skip every other 4 frames when invincible)
      if (ship.invincible === 0 || Math.floor(ship.invincible / 6) % 2 === 0) {
        ctx.save();
        ctx.translate(ship.pos.x, ship.pos.y);
        ctx.rotate(ship.angle);
        ctx.strokeStyle = pal.ship;
        ctx.shadowColor = pal.ship;
        ctx.lineWidth = pal.pixelated ? 2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(SHIP_RADIUS, 0);
        ctx.lineTo(-SHIP_RADIUS * 0.7, -SHIP_RADIUS * 0.6);
        ctx.lineTo(-SHIP_RADIUS * 0.4, 0);
        ctx.lineTo(-SHIP_RADIUS * 0.7, SHIP_RADIUS * 0.6);
        ctx.closePath();
        ctx.stroke();
        if (ship.thrusting) {
          ctx.strokeStyle = pal.thrust;
          ctx.shadowColor = pal.thrust;
          ctx.beginPath();
          ctx.moveTo(-SHIP_RADIUS * 0.4, -4);
          ctx.lineTo(-SHIP_RADIUS * 0.9 - Math.random() * 6, 0);
          ctx.lineTo(-SHIP_RADIUS * 0.4, 4);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw rocks
      s.rocks.forEach(rock => {
        ctx.save();
        ctx.translate(rock.pos.x, rock.pos.y);
        ctx.rotate(rock.angle);
        ctx.strokeStyle = pal.rock;
        ctx.shadowColor = pal.rock;
        ctx.lineWidth = pal.pixelated ? 2 : 1.5;
        ctx.beginPath();
        rock.verts.forEach((v, i) => {
          if (i === 0) ctx.moveTo(v.x, v.y);
          else ctx.lineTo(v.x, v.y);
        });
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      });

      // Draw UFO
      if (s.ufo) {
        const u = s.ufo;
        ctx.save();
        ctx.translate(u.pos.x, u.pos.y);
        ctx.strokeStyle = pal.ufo;
        ctx.shadowColor = pal.ufo;
        ctx.lineWidth = pal.pixelated ? 2 : 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 2, 20, 10, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, -4, 10, 7, 0, 0, Math.PI);
        ctx.stroke();
        ctx.restore();
      }

      // Draw player bullets
      s.bullets.forEach(b => {
        ctx.fillStyle = pal.bullet;
        ctx.shadowColor = pal.bullet;
        ctx.fillRect(b.pos.x - 2, b.pos.y - 2, 4, 4);
      });

      // Draw UFO bullets
      s.ufoBullets.forEach(b => {
        ctx.fillStyle = pal.ufoBullet;
        ctx.shadowColor = pal.ufoBullet;
        ctx.fillRect(b.pos.x - 2, b.pos.y - 2, 4, 4);
      });
      ctx.shadowBlur = 0;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      s.keys[e.key] = true;
      if ([' ', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => { s.keys[e.key] = false; };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let started = false;
    const ro = new ResizeObserver(() => {
      resize();
      if (!started && canvas.width > 0 && canvas.height > 0) {
        started = true;
        init();
        rafRef.current = requestAnimationFrame(loop);
      }
    });
    ro.observe(canvas);

    // Try immediately in case layout is already done
    if (canvas.offsetWidth > 0 && canvas.offsetHeight > 0) {
      started = true;
      init();
      rafRef.current = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      ro.disconnect();
    };
  }, []);

  const setKey = (key: string, down: boolean) => {
    stateRef.current.keys[key] = down;
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
      {/* Touch controls */}
      <div
        className="rocas-touch-controls"
        style={{
          position: 'absolute', bottom: 12, left: 0, right: 0,
          display: 'flex', justifyContent: 'space-between', padding: '0 16px',
          pointerEvents: 'none',
        }}
      >
        <div style={{ display: 'flex', gap: 10, pointerEvents: 'auto' }}>
          <button
            className="touch-btn"
            onPointerDown={() => setKey('ArrowLeft', true)}
            onPointerUp={() => setKey('ArrowLeft', false)}
            onPointerLeave={() => setKey('ArrowLeft', false)}
          >◄</button>
          <button
            className="touch-btn"
            onPointerDown={() => setKey('ArrowRight', true)}
            onPointerUp={() => setKey('ArrowRight', false)}
            onPointerLeave={() => setKey('ArrowRight', false)}
          >►</button>
        </div>
        <div style={{ display: 'flex', gap: 10, pointerEvents: 'auto' }}>
          <button
            className="touch-btn"
            onPointerDown={() => setKey('ArrowUp', true)}
            onPointerUp={() => setKey('ArrowUp', false)}
            onPointerLeave={() => setKey('ArrowUp', false)}
          >▲</button>
          <button
            className="touch-btn"
            onPointerDown={() => setKey(' ', true)}
            onPointerUp={() => setKey(' ', false)}
            onPointerLeave={() => setKey(' ', false)}
          >●</button>
        </div>
      </div>
    </div>
  );
}
