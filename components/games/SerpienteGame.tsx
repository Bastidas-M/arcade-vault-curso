'use client';

import { useEffect, useRef } from 'react';

interface GameProps {
  paused: boolean;
  onScoreChange: (n: number) => void;
  onLivesChange: (n: number) => void;
  onLevelChange: (n: number) => void;
  onGameOver: () => void;
}

type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

interface Cell { x: number; y: number; }

interface GameState {
  snake: Cell[];
  direction: Direction;
  nextDirection: Direction;
  food: Cell;
  score: number;
  level: number;
  foodEaten: number;
  tickMs: number;
  gameOver: boolean;
  lastTickTime: number;
}

const COLS = 24;
const ROWS = 24;
const CELL = 20;
const INITIAL_TICK = 150;
const MIN_TICK = 60;
const TICK_DECREMENT = 5;
const FOODS_PER_LEVEL = 5;
const POINTS_PER_FOOD = 10;

function randomFood(snake: Cell[]): Cell {
  const occupied = new Set(snake.map(c => `${c.x},${c.y}`));
  const free: Cell[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  return free[Math.floor(Math.random() * free.length)];
}

function initState(): GameState {
  const snake: Cell[] = [
    { x: 12, y: 12 },
    { x: 11, y: 12 },
    { x: 10, y: 12 },
  ];
  return {
    snake,
    direction: 'RIGHT',
    nextDirection: 'RIGHT',
    food: randomFood(snake),
    score: 0,
    level: 1,
    foodEaten: 0,
    tickMs: INITIAL_TICK,
    gameOver: false,
    lastTickTime: 0,
  };
}

function opposite(d: Direction): Direction {
  if (d === 'UP') return 'DOWN';
  if (d === 'DOWN') return 'UP';
  if (d === 'LEFT') return 'RIGHT';
  return 'LEFT';
}

export default function SerpienteGame({ paused, onScoreChange, onLivesChange, onLevelChange, onGameOver }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState>(initState());
  const pausedRef = useRef(paused);
  const rafRef = useRef<number>(0);
  const callbacksRef = useRef({ onScoreChange, onLivesChange, onLevelChange, onGameOver });

  useEffect(() => {
    callbacksRef.current = { onScoreChange, onLivesChange, onLevelChange, onGameOver };
  });

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;

    function draw(s: GameState) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);

      // faint grid
      ctx.strokeStyle = '#0a1a0a';
      ctx.lineWidth = 0.5;
      for (let x = 0; x <= COLS; x++) {
        ctx.beginPath();
        ctx.moveTo(x * CELL, 0);
        ctx.lineTo(x * CELL, ROWS * CELL);
        ctx.stroke();
      }
      for (let y = 0; y <= ROWS; y++) {
        ctx.beginPath();
        ctx.moveTo(0, y * CELL);
        ctx.lineTo(COLS * CELL, y * CELL);
        ctx.stroke();
      }

      // body
      ctx.fillStyle = '#1a9900';
      for (let i = 1; i < s.snake.length; i++) {
        ctx.fillRect(s.snake[i].x * CELL + 1, s.snake[i].y * CELL + 1, CELL - 2, CELL - 2);
      }

      // head
      ctx.fillStyle = '#39ff14';
      const head = s.snake[0];
      ctx.fillRect(head.x * CELL + 1, head.y * CELL + 1, CELL - 2, CELL - 2);

      // food (orange circle)
      ctx.fillStyle = '#ff6a00';
      ctx.beginPath();
      ctx.arc(
        s.food.x * CELL + CELL / 2,
        s.food.y * CELL + CELL / 2,
        CELL / 2 - 2,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    function tick(s: GameState) {
      s.direction = s.nextDirection;
      const head = s.snake[0];
      let nx = head.x, ny = head.y;
      if (s.direction === 'UP') ny--;
      else if (s.direction === 'DOWN') ny++;
      else if (s.direction === 'LEFT') nx--;
      else nx++;

      // wall collision
      if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
        s.gameOver = true;
        callbacksRef.current.onLivesChange(0);
        callbacksRef.current.onGameOver();
        return;
      }

      // self collision
      if (s.snake.some(c => c.x === nx && c.y === ny)) {
        s.gameOver = true;
        callbacksRef.current.onLivesChange(0);
        callbacksRef.current.onGameOver();
        return;
      }

      const newHead: Cell = { x: nx, y: ny };
      const ateFood = nx === s.food.x && ny === s.food.y;

      if (ateFood) {
        s.snake = [newHead, ...s.snake];
        s.score += POINTS_PER_FOOD;
        s.foodEaten++;
        s.tickMs = Math.max(MIN_TICK, s.tickMs - TICK_DECREMENT);
        const newLevel = Math.floor(s.foodEaten / FOODS_PER_LEVEL) + 1;
        if (newLevel !== s.level) {
          s.level = newLevel;
          callbacksRef.current.onLevelChange(s.level);
        }
        s.food = randomFood(s.snake);
        callbacksRef.current.onScoreChange(s.score);
      } else {
        s.snake = [newHead, ...s.snake.slice(0, -1)];
      }
    }

    function loop(timestamp: number) {
      const s = stateRef.current;
      if (s.gameOver) return;

      if (!pausedRef.current) {
        if (timestamp - s.lastTickTime >= s.tickMs) {
          tick(s);
          s.lastTickTime = timestamp;
        }
      } else {
        // reset lastTickTime so the snake doesn't jump when unpausing
        s.lastTickTime = timestamp;
      }

      draw(s);
      rafRef.current = requestAnimationFrame(loop);
    }

    function handleKey(e: KeyboardEvent) {
      const s = stateRef.current;
      if (s.gameOver) return;
      let next: Direction | null = null;
      if (e.key === 'ArrowUp') next = 'UP';
      else if (e.key === 'ArrowDown') next = 'DOWN';
      else if (e.key === 'ArrowLeft') next = 'LEFT';
      else if (e.key === 'ArrowRight') next = 'RIGHT';
      if (!next) return;
      e.preventDefault();
      if (next !== opposite(s.direction)) s.nextDirection = next;
    }

    // init callbacks with starting state
    callbacksRef.current.onLivesChange(1);
    callbacksRef.current.onScoreChange(0);
    callbacksRef.current.onLevelChange(1);

    window.addEventListener('keydown', handleKey);
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener('keydown', handleKey);
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={COLS * CELL}
      height={ROWS * CELL}
      style={{ display: 'block', background: '#000' }}
    />
  );
}
