"use client";

import { useEffect, useRef } from "react";
import type { SkinId } from "@/lib/skins";
import { useResponsiveCanvas } from "@/hooks/useResponsiveCanvas";

interface Palette {
  bg: string;
  grid: string;
  body: string;
  head: string;
  food: string;
  glow: number;
  roundFood: boolean;
  scanlines: boolean;
}

const SKINS: Record<SkinId, Palette> = {
  clasico: {
    bg: "#000",
    grid: "#0a1a0a",
    body: "#1a9900",
    head: "#39ff14",
    food: "#ff6a00",
    glow: 0,
    roundFood: true,
    scanlines: false,
  },
  neon: {
    bg: "#0a0a18",
    grid: "#14143a",
    body: "#00f5ff",
    head: "#00ff88",
    food: "#ff2bd6",
    glow: 12,
    roundFood: true,
    scanlines: false,
  },
  retro: {
    bg: "#0f380f",
    grid: "#0f380f",
    body: "#306230",
    head: "#9bbc0f",
    food: "#8bac0f",
    glow: 0,
    roundFood: false,
    scanlines: true,
  },
};

interface GameProps {
  skin?: SkinId;
  paused: boolean;
  onScoreChange: (n: number) => void;
  onLivesChange: (n: number) => void;
  onLevelChange: (n: number) => void;
  onGameOver: () => void;
}

type Direction = "UP" | "DOWN" | "LEFT" | "RIGHT";

interface Cell {
  x: number;
  y: number;
}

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
  const occupied = new Set(snake.map((c) => `${c.x},${c.y}`));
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
    direction: "RIGHT",
    nextDirection: "RIGHT",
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
  if (d === "UP") return "DOWN";
  if (d === "DOWN") return "UP";
  if (d === "LEFT") return "RIGHT";
  return "LEFT";
}

export default function SerpienteGame({
  skin = "clasico",
  paused,
  onScoreChange,
  onLivesChange,
  onLevelChange,
  onGameOver,
}: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState>(initState());
  const pausedRef = useRef(paused);
  const skinRef = useRef<SkinId>(skin);
  const rafRef = useRef<number>(0);
  const callbacksRef = useRef({ onScoreChange, onLivesChange, onLevelChange, onGameOver });
  const scaleRef = useRef(1);
  const redrawRef = useRef<() => void>(() => {});
  const { ref: wrapRef, scale, cssW, cssH } = useResponsiveCanvas(COLS * CELL, ROWS * CELL);

  useEffect(() => {
    callbacksRef.current = { onScoreChange, onLivesChange, onLevelChange, onGameOver };
  });

  // Redimensiona el backing store al cambiar la escala y redibuja
  // (asignar canvas.width/height borra el canvas, y el loop puede estar detenido).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    scaleRef.current = scale;
    canvas.width = cssW;
    canvas.height = cssH;
    redrawRef.current();
  }, [scale, cssW, cssH]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    skinRef.current = skin;
  }, [skin]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;

    function draw(s: GameState) {
      const p = SKINS[skinRef.current] ?? SKINS.clasico;
      const k = scaleRef.current;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.imageSmoothingEnabled = p.roundFood;
      ctx.shadowBlur = 0;
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);

      // faint grid
      ctx.strokeStyle = p.grid;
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
      ctx.fillStyle = p.body;
      ctx.shadowColor = p.body;
      ctx.shadowBlur = p.glow;
      for (let i = 1; i < s.snake.length; i++) {
        ctx.fillRect(s.snake[i].x * CELL + 1, s.snake[i].y * CELL + 1, CELL - 2, CELL - 2);
      }

      // head
      ctx.fillStyle = p.head;
      ctx.shadowColor = p.head;
      const head = s.snake[0];
      ctx.fillRect(head.x * CELL + 1, head.y * CELL + 1, CELL - 2, CELL - 2);

      // food (circle, or block in retro)
      ctx.fillStyle = p.food;
      ctx.shadowColor = p.food;
      if (p.roundFood) {
        ctx.beginPath();
        ctx.arc(
          s.food.x * CELL + CELL / 2,
          s.food.y * CELL + CELL / 2,
          CELL / 2 - 2,
          0,
          Math.PI * 2
        );
        ctx.fill();
      } else {
        ctx.fillRect(s.food.x * CELL + 4, s.food.y * CELL + 4, CELL - 8, CELL - 8);
      }
      ctx.shadowBlur = 0;

      if (p.scanlines) {
        ctx.fillStyle = "rgba(0,0,0,0.15)";
        for (let y = 0; y < ROWS * CELL; y += 4) {
          ctx.fillRect(0, y, COLS * CELL, 1);
        }
      }
    }

    function tick(s: GameState) {
      s.direction = s.nextDirection;
      const head = s.snake[0];
      let nx = head.x,
        ny = head.y;
      if (s.direction === "UP") ny--;
      else if (s.direction === "DOWN") ny++;
      else if (s.direction === "LEFT") nx--;
      else nx++;

      // wall collision
      if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
        s.gameOver = true;
        callbacksRef.current.onLivesChange(0);
        callbacksRef.current.onGameOver();
        return;
      }

      // self collision
      if (s.snake.some((c) => c.x === nx && c.y === ny)) {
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
      if (e.key === "ArrowUp") next = "UP";
      else if (e.key === "ArrowDown") next = "DOWN";
      else if (e.key === "ArrowLeft") next = "LEFT";
      else if (e.key === "ArrowRight") next = "RIGHT";
      if (!next) return;
      e.preventDefault();
      if (next !== opposite(s.direction)) s.nextDirection = next;
    }

    // init callbacks with starting state
    callbacksRef.current.onLivesChange(1);
    callbacksRef.current.onScoreChange(0);
    callbacksRef.current.onLevelChange(1);

    redrawRef.current = () => draw(stateRef.current);

    window.addEventListener("keydown", handleKey);
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      redrawRef.current = () => {};
      window.removeEventListener("keydown", handleKey);
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <canvas
        ref={canvasRef}
        width={cssW}
        height={cssH}
        style={{
          display: "block",
          width: cssW,
          height: cssH,
          background: (SKINS[skin] ?? SKINS.clasico).bg,
        }}
      />
    </div>
  );
}
