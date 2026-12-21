"use client";

import { useEffect, useRef } from "react";
import { useResponsiveCanvas } from "@/hooks/useResponsiveCanvas";
import type { SkinId } from "@/lib/skins";

export interface FroggerGameProps {
  skin?: SkinId;
  paused: boolean;
  onScoreChange: (score: number) => void;
  onLivesChange: (lives: number) => void;
  onLevelChange: (level: number) => void;
  onGameOver: (finalScore: number) => void;
}

const COLS = 16;
const ROWS = 14;
const CELL = 40; // px
const CANVAS_W = COLS * CELL; // 640 — se escala con CSS al contenedor
const CANVAS_H = ROWS * CELL; // 560

// Zonas (índice de fila, 0 = arriba)
const ROW_GOALS = 0;
const ROW_RIVER_TOP = 1;
const ROW_RIVER_BOT = 6;
const ROW_SAFE_MID = 7;
const ROW_ROAD_TOP = 8;
const ROW_ROAD_BOT = 12;
const ROW_START = 13;

// 5 bocas destino de 2 columnas cada una (columna inicial de cada boca).
const GOAL_STARTS = [1, 4, 7, 10, 13];

const JUMP_MS = 120;
const START_COL = COLS / 2;
const BASE_ROUND_MS = 15000;
const MIN_ROUND_MS = 8000;

// Ciclo de inmersión de las tortugas
const TURTLE_VISIBLE_MS = 3000;
const TURTLE_SUBMERGED_MS = 1500;
const TURTLE_CYCLE_MS = TURTLE_VISIBLE_MS + TURTLE_SUBMERGED_MS;

type Direction = "up" | "down" | "left" | "right";

interface Entity {
  col: number;
  width: number;
  type: "car" | "truck" | "log" | "turtle";
  submerged?: boolean;
}

interface Lane {
  row: number;
  speed: number;
  dir: 1 | -1;
  entities: Entity[];
}

interface Frog {
  col: number;
  row: number;
  animating: boolean;
  animT: number;
  targetCol: number;
  targetRow: number;
}

const SPEED_SCALE_PER_LEVEL = 1.15; // +15 % por nivel (compuesto)

interface LaneDef {
  row: number;
  speed: number; // px/frame a nivel 1 (a 60 fps)
  dir: 1 | -1;
  type: Entity["type"];
  width: number; // celdas; uniforme por carril para que los huecos no se desfasen
  count: number;
}

// Carretera: filas 8–12 (5 carriles). Ríos: filas 1–6 (6 carriles).
const LANE_DEFS: LaneDef[] = [
  { row: 12, speed: 1.5, dir: 1, type: "car", width: 1, count: 4 },
  { row: 11, speed: 2.5, dir: -1, type: "truck", width: 2, count: 3 },
  { row: 10, speed: 2, dir: 1, type: "car", width: 1, count: 5 },
  { row: 9, speed: 3, dir: -1, type: "truck", width: 3, count: 3 },
  { row: 8, speed: 4, dir: 1, type: "car", width: 1, count: 3 },
  { row: 6, speed: 1.5, dir: 1, type: "log", width: 3, count: 3 },
  { row: 5, speed: 2, dir: -1, type: "turtle", width: 2, count: 4 },
  { row: 4, speed: 1, dir: 1, type: "log", width: 4, count: 3 },
  { row: 3, speed: 2.5, dir: -1, type: "log", width: 2, count: 4 },
  { row: 2, speed: 1.5, dir: 1, type: "turtle", width: 3, count: 3 },
  { row: 1, speed: 3, dir: -1, type: "log", width: 3, count: 3 },
];

function buildLanes(level: number): Lane[] {
  const scale = Math.pow(SPEED_SCALE_PER_LEVEL, Math.max(0, level - 1));
  return LANE_DEFS.map((def) => {
    // Longitud del bucle = COLS + width (la entidad sale y reentra por el lado opuesto).
    const spacing = (COLS + def.width) / def.count;
    const offset = (def.row * 1.7) % spacing; // desfasa carriles entre sí
    const entities: Entity[] = Array.from({ length: def.count }, (_, i) => ({
      col: i * spacing + offset - def.width,
      width: def.width,
      type: def.type,
      ...(def.type === "turtle" ? { submerged: false } : {}),
    }));
    return { row: def.row, speed: def.speed * scale, dir: def.dir, entities };
  });
}

/** Tiempo de ronda en ms: 15 s al inicio, −1 s por nivel, mínimo 8 s. */
function roundTime(level: number): number {
  return Math.max(MIN_ROUND_MS, BASE_ROUND_MS - (level - 1) * 1000);
}

function newFrog(): Frog {
  return {
    col: START_COL,
    row: ROW_START,
    animating: false,
    animT: 0,
    targetCol: START_COL,
    targetRow: ROW_START,
  };
}

function isRiverRow(row: number): boolean {
  return row >= ROW_RIVER_TOP && row <= ROW_RIVER_BOT;
}

/** Entidad de río que sostiene a la rana (por su centro), o null. */
function getSupport(frog: Frog, lanes: Lane[]): Entity | null {
  if (!isRiverRow(frog.row)) return null;
  const lane = lanes.find((l) => l.row === frog.row);
  if (!lane) return null;
  const center = frog.col + 0.5;
  for (const e of lane.entities) {
    if (center >= e.col && center < e.col + e.width) {
      return e.type === "turtle" && e.submerged ? null : e;
    }
  }
  return null;
}

/** true si algún vehículo de la carretera solapa a la rana en su fila. */
function checkRoadCollision(frog: Frog, lanes: Lane[]): boolean {
  if (frog.row < ROW_ROAD_TOP || frog.row > ROW_ROAD_BOT) return false;
  const lane = lanes.find((l) => l.row === frog.row);
  if (!lane) return false;
  const margin = 0.15; // tolerancia para no morir por rozar el borde de un vehículo
  return lane.entities.some(
    (e) => frog.col + 1 - margin > e.col && frog.col + margin < e.col + e.width
  );
}

/**
 * Resuelve la llegada a la fila de metas. true = boca libre alcanzada (queda marcada);
 * false = muerte (columna sin boca o boca ya ocupada).
 */
function checkGoal(frog: Frog, goals: boolean[]): boolean {
  if (frog.row !== ROW_GOALS) return false;
  const i = GOAL_STARTS.findIndex((c) => frog.col >= c && frog.col < c + 2);
  if (i === -1 || goals[i]) return false;
  goals[i] = true;
  return true;
}

interface GameState {
  lanes: Lane[];
  frog: Frog;
  facing: Direction;
  goals: boolean[];
  score: number;
  lives: number;
  level: number;
  timeLeft: number;
  clock: number;
  bestRow: number; // fila más alta alcanzada por la rana actual (para +10 por avance)
}

function newState(): GameState {
  return {
    lanes: buildLanes(1),
    frog: newFrog(),
    facing: "up",
    goals: GOAL_STARTS.map(() => false),
    score: 0,
    lives: 3,
    level: 1,
    timeLeft: roundTime(1),
    clock: 0,
    bestRow: ROW_START,
  };
}

interface Palette {
  bg: string;
  river: string;
  safe: string;
  wall: string;
  roadLine: string;
  goalFill: string;
  goalStroke: string;
  frog: string;
  frogEye: string;
  frogPupil: string;
  carA: string; // fila 12
  carB: string; // fila 10
  carC: string; // fila 8
  carWindow: string;
  wheel: string;
  truckBox: string;
  truckCab: string;
  truckGlass: string;
  log: string;
  logGrain: string;
  turtle: string;
  turtleStroke: string;
  turtleSub: string;
  timeHi: string;
  timeMid: string;
  timeLow: string;
  text: string;
  textStroke: string;
  lifeStroke: string;
  glow: number; // shadowBlur (0 = sin brillo)
  pixel: boolean; // imageSmoothingEnabled = !pixel
  scanlines: boolean;
}

const SKINS: Record<SkinId, Palette> = {
  clasico: {
    bg: "#0a0a0a",
    river: "#0b2a5a",
    safe: "#0f3d1a",
    wall: "#124a1d",
    roadLine: "#3a3a3a",
    goalFill: "#3fae4f",
    goalStroke: "#ffd700",
    frog: "#39ff14",
    frogEye: "#fff",
    frogPupil: "#000",
    carA: "#e63946",
    carB: "#ffd60a",
    carC: "#3a86ff",
    carWindow: "rgba(255,255,255,0.35)",
    wheel: "#111",
    truckBox: "#9aa0a6",
    truckCab: "#e9ecef",
    truckGlass: "rgba(60,90,140,0.8)",
    log: "#7a4a1e",
    logGrain: "#4e2d10",
    turtle: "#2e9e4f",
    turtleStroke: "#1b6b32",
    turtleSub: "rgba(80,200,120,0.4)",
    timeHi: "#39ff14",
    timeMid: "#ffd60a",
    timeLow: "#ff3b30",
    text: "#fff",
    textStroke: "#000",
    lifeStroke: "#000",
    glow: 0,
    pixel: false,
    scanlines: false,
  },
  neon: {
    bg: "#0a0a18",
    river: "#07123a",
    safe: "#0a2a22",
    wall: "#0c3a2c",
    roadLine: "#1d2a4a",
    goalFill: "#0a2a22",
    goalStroke: "#00ff88",
    frog: "#00ff88",
    frogEye: "#ffffff",
    frogPupil: "#0a0a18",
    carA: "#ff2bd6",
    carB: "#f5ff00",
    carC: "#00f5ff",
    carWindow: "rgba(255,255,255,0.45)",
    wheel: "#05050c",
    truckBox: "#7a5cff",
    truckCab: "#00f5ff",
    truckGlass: "rgba(10,10,24,0.85)",
    log: "#a35a00",
    logGrain: "#f5ff00",
    turtle: "#00ff88",
    turtleStroke: "#00f5ff",
    turtleSub: "rgba(0,245,255,0.35)",
    timeHi: "#00ff88",
    timeMid: "#f5ff00",
    timeLow: "#ff2bd6",
    text: "#00f5ff",
    textStroke: "#0a0a18",
    lifeStroke: "#0a0a18",
    glow: 12,
    pixel: false,
    scanlines: false,
  },
  retro: {
    // Paleta de 4 verdes tipo Game Boy
    bg: "#0f380f",
    river: "#306230",
    safe: "#0f380f",
    wall: "#306230",
    roadLine: "#306230",
    goalFill: "#0f380f",
    goalStroke: "#9bbc0f",
    frog: "#9bbc0f",
    frogEye: "#9bbc0f",
    frogPupil: "#0f380f",
    carA: "#9bbc0f",
    carB: "#8bac0f",
    carC: "#9bbc0f",
    carWindow: "#0f380f",
    wheel: "#0f380f",
    truckBox: "#8bac0f",
    truckCab: "#9bbc0f",
    truckGlass: "#0f380f",
    log: "#8bac0f",
    logGrain: "#0f380f",
    turtle: "#9bbc0f",
    turtleStroke: "#0f380f",
    turtleSub: "#0f380f",
    timeHi: "#9bbc0f",
    timeMid: "#8bac0f",
    timeLow: "#8bac0f",
    text: "#9bbc0f",
    textStroke: "#0f380f",
    lifeStroke: "#0f380f",
    glow: 0,
    pixel: true,
    scanlines: true,
  },
};

// Cache de sprites con brillo: el desenfoque de shadowBlur es lo más caro del dibujo,
// así que cada forma con brillo se pinta una vez y después se copia con drawImage.
const GLOW_MARGIN = 32;
const glowCache = new Map<string, HTMLCanvasElement>();

function glowSprite(
  ctx: CanvasRenderingContext2D,
  kind: "rect" | "circle" | "stroke",
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
  glow: number
) {
  const key = `${kind}|${color}|${w}|${h}|${glow}`;
  let sprite = glowCache.get(key);
  if (!sprite) {
    sprite = document.createElement("canvas");
    sprite.width = Math.ceil(w) + GLOW_MARGIN * 2;
    sprite.height = Math.ceil(h) + GLOW_MARGIN * 2;
    const g = sprite.getContext("2d");
    if (g) {
      g.fillStyle = color;
      g.shadowColor = color;
      g.shadowBlur = glow;
      if (kind === "rect") {
        g.fillRect(GLOW_MARGIN, GLOW_MARGIN, w, h);
      } else if (kind === "stroke") {
        g.strokeStyle = color;
        g.lineWidth = 2;
        g.strokeRect(GLOW_MARGIN, GLOW_MARGIN, w, h);
      } else {
        g.beginPath();
        g.arc(GLOW_MARGIN + w / 2, GLOW_MARGIN + h / 2, w / 2, 0, Math.PI * 2);
        g.fill();
      }
    }
    glowCache.set(key, sprite);
  }
  ctx.drawImage(sprite, x - GLOW_MARGIN, y - GLOW_MARGIN);
}

function glowRect(
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
  glow: number
) {
  if (glow === 0) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  } else {
    glowSprite(ctx, "rect", color, x, y, w, h, glow);
  }
}

function drawEntity(ctx: CanvasRenderingContext2D, lane: Lane, e: Entity, pal: Palette) {
  const x = e.col * CELL;
  const y = lane.row * CELL;
  const w = e.width * CELL;
  const pad = 5;

  if (e.type === "car") {
    const carColor =
      lane.row === 12
        ? pal.carA
        : lane.row === 10
          ? pal.carB
          : lane.row === 8
            ? pal.carC
            : pal.carA;
    glowRect(ctx, carColor, x + 2, y + pad, w - 4, CELL - pad * 2, pal.glow);
    ctx.fillStyle = pal.carWindow;
    ctx.fillRect(x + (lane.dir === 1 ? w - 14 : 6), y + pad + 3, 8, CELL - pad * 2 - 6);
    ctx.fillStyle = pal.wheel;
    for (const wx of [x + 8, x + w - 8]) {
      ctx.beginPath();
      ctx.arc(wx, y + pad, 4, 0, Math.PI * 2);
      ctx.arc(wx, y + CELL - pad, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (e.type === "truck") {
    const cabW = CELL * 0.8;
    const cabX = lane.dir === 1 ? x + w - cabW - 2 : x + 2;
    const boxX = lane.dir === 1 ? x + 2 : x + cabW + 2;
    glowRect(ctx, pal.truckBox, boxX, y + pad, w - cabW - 4, CELL - pad * 2, pal.glow);
    glowRect(ctx, pal.truckCab, cabX, y + pad + 2, cabW, CELL - pad * 2 - 4, pal.glow);
    ctx.fillStyle = pal.truckGlass;
    ctx.fillRect(lane.dir === 1 ? cabX + cabW - 9 : cabX + 2, y + pad + 5, 7, CELL - pad * 2 - 10);
    ctx.fillStyle = pal.wheel;
    for (let i = 0; i < Math.floor(e.width); i++) {
      const wx = x + 10 + i * CELL * 0.9;
      ctx.beginPath();
      ctx.arc(wx, y + pad, 4, 0, Math.PI * 2);
      ctx.arc(wx, y + CELL - pad, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (e.type === "log") {
    glowRect(ctx, pal.log, x, y + 6, w, CELL - 12, pal.glow);
    ctx.strokeStyle = pal.logGrain;
    ctx.lineWidth = 2;
    for (let lx = x + 10; lx < x + w - 6; lx += 14) {
      ctx.beginPath();
      ctx.moveTo(lx, y + 9);
      ctx.lineTo(lx, y + CELL - 9);
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < Math.floor(e.width); i++) {
      const cx = x + i * CELL + CELL / 2;
      const cy = y + CELL / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 15, 0, Math.PI * 2);
      if (e.submerged) {
        ctx.strokeStyle = pal.turtleSub;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        if (pal.glow === 0) {
          ctx.fillStyle = pal.turtle;
          ctx.fill();
        } else {
          glowSprite(ctx, "circle", pal.turtle, cx - 15, cy - 15, 30, 30, pal.glow);
        }
        ctx.strokeStyle = pal.turtleStroke;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, 8, 0, Math.PI * 2);
        ctx.moveTo(cx - 15, cy);
        ctx.lineTo(cx + 15, cy);
        ctx.moveTo(cx, cy - 15);
        ctx.lineTo(cx, cy + 15);
        ctx.stroke();
      }
    }
  }
  ctx.shadowBlur = 0;
}

const frogCache = new Map<string, HTMLCanvasElement>();
const FROG_BOX = 96; // lado del sprite: rana (≈ 56 px con patas y escala) + margen de brillo

function drawFrogShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  scale: number,
  legsOut: boolean,
  pal: Palette
) {
  if (pal.glow === 0) {
    paintFrog(ctx, cx, cy, angle, scale, legsOut, pal);
    return;
  }
  // Con brillo se pinta una vez por pose y se copia con drawImage.
  const sc = Math.round(scale * 100) / 100;
  const key = `${pal.frog}|${angle}|${sc}|${legsOut}|${pal.glow}`;
  let sprite = frogCache.get(key);
  if (!sprite) {
    sprite = document.createElement("canvas");
    sprite.width = FROG_BOX;
    sprite.height = FROG_BOX;
    const g = sprite.getContext("2d");
    if (g) paintFrog(g, FROG_BOX / 2, FROG_BOX / 2, angle, sc, legsOut, pal);
    frogCache.set(key, sprite);
  }
  ctx.drawImage(sprite, cx - FROG_BOX / 2, cy - FROG_BOX / 2);
}

function paintFrog(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  scale: number,
  legsOut: boolean,
  pal: Palette
) {
  const color = pal.frog;
  ctx.save();
  ctx.shadowBlur = pal.glow;
  ctx.shadowColor = color;
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  // patas
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  const reach = legsOut ? 18 : 13;
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 10, -6);
    ctx.lineTo(sx * reach, legsOut ? -14 : -9);
    ctx.moveTo(sx * 10, 6);
    ctx.lineTo(sx * reach, legsOut ? 14 : 10);
    ctx.stroke();
  }
  // cuerpo 28×24
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // ojos
  for (const sx of [-1, 1]) {
    ctx.fillStyle = pal.frogEye;
    ctx.beginPath();
    ctx.arc(sx * 7, -9, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.frogPupil;
    ctx.beginPath();
    ctx.arc(sx * 7, -10, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

const ANGLES: Record<Direction, number> = {
  up: 0,
  right: Math.PI / 2,
  down: Math.PI,
  left: -Math.PI / 2,
};

function draw(ctx: CanvasRenderingContext2D, s: GameState, pal: Palette) {
  ctx.imageSmoothingEnabled = !pal.pixel;
  ctx.shadowBlur = 0;

  // Fondo por zonas
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.fillStyle = pal.river; // río
  ctx.fillRect(0, ROW_RIVER_TOP * CELL, CANVAS_W, (ROW_RIVER_BOT - ROW_RIVER_TOP + 1) * CELL);

  ctx.fillStyle = pal.safe; // zonas seguras
  ctx.fillRect(0, ROW_SAFE_MID * CELL, CANVAS_W, CELL);
  ctx.fillRect(0, ROW_START * CELL, CANVAS_W, CELL);

  ctx.fillStyle = pal.wall; // muro superior
  ctx.fillRect(0, ROW_GOALS * CELL, CANVAS_W, CELL);

  // Líneas discontinuas de la carretera
  ctx.strokeStyle = pal.roadLine;
  ctx.lineWidth = 2;
  ctx.setLineDash([16, 14]);
  for (let r = ROW_ROAD_TOP + 1; r <= ROW_ROAD_BOT; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * CELL);
    ctx.lineTo(CANVAS_W, r * CELL);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Bocas destino
  GOAL_STARTS.forEach((c, i) => {
    ctx.fillStyle = pal.goalFill;
    ctx.fillRect(c * CELL, 22, CELL * 2, CELL - 22);
    if (pal.glow === 0) {
      ctx.strokeStyle = pal.goalStroke;
      ctx.lineWidth = 2;
      ctx.strokeRect(c * CELL + 1, 23, CELL * 2 - 2, CELL - 24);
    } else {
      glowSprite(ctx, "stroke", pal.goalStroke, c * CELL + 1, 23, CELL * 2 - 2, CELL - 24, pal.glow);
    }
    if (s.goals[i]) {
      drawFrogShape(ctx, c * CELL + CELL, CELL - 8, 0, 0.6, false, pal);
    }
  });

  // Entidades
  for (const lane of s.lanes) {
    for (const e of lane.entities) {
      // Fuera del canvas (más margen para el brillo) no se ve: no se dibuja.
      const ex = e.col * CELL;
      if (ex + e.width * CELL < -40 || ex > CANVAS_W + 40) continue;
      drawEntity(ctx, lane, e, pal);
    }
  }

  // Rana
  const f = s.frog;
  const p = f.animating ? Math.min(f.animT / JUMP_MS, 1) : 0;
  const fc = f.col + (f.targetCol - f.col) * p;
  const fr = f.row + (f.targetRow - f.row) * p;
  drawFrogShape(
    ctx,
    fc * CELL + CELL / 2,
    fr * CELL + CELL / 2,
    ANGLES[s.facing],
    1 + 0.15 * Math.sin(Math.PI * p),
    f.animating,
    pal
  );

  // HUD interno
  const ratio = Math.max(0, s.timeLeft) / roundTime(s.level);
  ctx.fillStyle = ratio > 0.5 ? pal.timeHi : ratio > 0.25 ? pal.timeMid : pal.timeLow;
  ctx.fillRect(0, 0, CANVAS_W * ratio, 6);

  ctx.font = "bold 16px monospace";
  ctx.lineWidth = 3;
  ctx.strokeStyle = pal.textStroke;
  ctx.fillStyle = pal.text;
  ctx.textBaseline = "alphabetic";
  const score = `SCORE ${String(s.score).padStart(5, "0")}`;
  ctx.textAlign = "left";
  ctx.strokeText(score, 8, 20);
  ctx.fillText(score, 8, 20);
  ctx.textAlign = "center";
  ctx.strokeText(`NIVEL ${s.level}`, CANVAS_W / 2, 20);
  ctx.fillText(`NIVEL ${s.level}`, CANVAS_W / 2, 20);
  for (let i = 0; i < s.lives; i++) {
    ctx.fillStyle = pal.frog;
    ctx.strokeStyle = pal.lifeStroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(CANVAS_W - 16 - i * 22, 13, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Scanlines sutiles (retro)
  if (pal.scanlines) {
    ctx.fillStyle = "rgba(15,56,15,0.18)";
    for (let y = 0; y < CANVAS_H; y += 4) ctx.fillRect(0, y, CANVAS_W, 1);
  }
}

export default function FroggerGame({
  skin = "clasico",
  paused,
  onScoreChange,
  onLivesChange,
  onLevelChange,
  onGameOver,
}: FroggerGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  const skinRef = useRef<SkinId>(skin);
  const cbRef = useRef({ onScoreChange, onLivesChange, onLevelChange, onGameOver });
  const scaleRef = useRef(1);
  const redrawRef = useRef<() => void>(() => {});
  const { ref: wrapRef, scale, cssW, cssH } = useResponsiveCanvas(CANVAS_W, CANVAS_H);

  // Redimensiona el backing store al cambiar la escala y redibuja
  // (asignar canvas.width/height borra el canvas).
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
    skinRef.current = skin;
    cbRef.current = { onScoreChange, onLivesChange, onLevelChange, onGameOver };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;

    const s = newState();
    let pendingDir: Direction | null = null;
    let raf = 0;
    let over = false;
    let last = 0;
    const reported = { score: s.score, lives: s.lives, level: s.level };

    const KEYS: Record<string, Direction> = {
      ArrowUp: "up",
      ArrowDown: "down",
      ArrowLeft: "left",
      ArrowRight: "right",
    };

    function handleKey(e: KeyboardEvent) {
      const dir = KEYS[e.key];
      if (!dir) return;
      e.preventDefault();
      pendingDir = dir;
    }
    // En window: los KeyboardEvent sintéticos de TouchControls se despachan sobre window.
    window.addEventListener("keydown", handleKey);

    // Muerte: −1 vida; sin vidas, fin de partida y el loop se detiene.
    const killFrog = () => {
      if (over) return;
      s.lives -= 1;
      if (s.lives <= 0) {
        s.lives = 0;
        over = true;
        emitChanges(); // onLivesChange(0) (y score pendiente) antes de onGameOver
        cbRef.current.onGameOver(s.score);
        return;
      }
      resetFrog();
    };

    // Devuelve la rana a la salida y reinicia el temporizador.
    const resetFrog = () => {
      s.frog = newFrog();
      s.facing = "up";
      s.timeLeft = roundTime(s.level);
      s.bestRow = ROW_START;
      pendingDir = null;
    };

    // Ronda completada: nivel +1, carriles nuevos, bocas vacías.
    const completeRound = () => {
      s.score += 200;
      s.level += 1;
      s.goals = GOAL_STARTS.map(() => false);
      s.lanes = buildLanes(s.level);
      resetFrog();
    };

    // Boca ocupada: +50 y bonus de tiempo (segundos restantes × 10).
    const goalReached = () => {
      s.score += 50 + Math.ceil(s.timeLeft / 1000) * 10;
      if (s.goals.every(Boolean)) completeRound();
      else resetFrog();
    };

    // Al aterrizar: +10 por cada fila nueva hacia arriba; en la fila de metas,
    // boca libre = meta; si no, muerte.
    const resolveLanding = () => {
      if (s.frog.row < s.bestRow) {
        s.score += 10 * (s.bestRow - s.frog.row);
        s.bestRow = s.frog.row;
      }
      if (s.frog.row !== ROW_GOALS) return;
      if (checkGoal(s.frog, s.goals)) goalReached();
      else killFrog();
    };

    // Peligros de la celda actual (la rana no está saltando).
    const checkHazards = () => {
      const f = s.frog;
      if (f.animating) return;
      if (checkRoadCollision(f, s.lanes)) {
        killFrog();
        return;
      }
      if (isRiverRow(f.row)) {
        const center = f.col + 0.5;
        const offEdge = center < 0 || center > COLS;
        if (offEdge || !getSupport(f, s.lanes)) killFrog();
      }
    };

    function emitChanges() {
      if (s.score !== reported.score) {
        reported.score = s.score;
        cbRef.current.onScoreChange(s.score);
      }
      if (s.lives !== reported.lives) {
        reported.lives = s.lives;
        cbRef.current.onLivesChange(s.lives);
      }
      if (s.level !== reported.level) {
        reported.level = s.level;
        cbRef.current.onLevelChange(s.level);
      }
    }

    function update(dt: number) {
      s.clock += dt;

      // Soporte de la rana antes de mover las entidades
      const f = s.frog;
      const supported = !f.animating ? getSupport(f, s.lanes) : null;

      // Mover entidades (en celdas; speed está en px/frame a 60 fps)
      for (const lane of s.lanes) {
        const dx = ((lane.speed / CELL) * lane.dir * dt) / 16;
        const loop = (e: Entity) => COLS + e.width;
        lane.entities.forEach((e, i) => {
          e.col += dx;
          if (lane.dir === 1 && e.col >= COLS) e.col -= loop(e);
          else if (lane.dir === -1 && e.col + e.width <= 0) e.col += loop(e);
          if (e.type === "turtle") {
            const phase = (s.clock + lane.row * 700 + i * 1100) % TURTLE_CYCLE_MS;
            e.submerged = phase >= TURTLE_VISIBLE_MS;
          }
        });
        if (supported && lane.row === f.row) f.col += dx;
      }

      // Rana: iniciar salto o avanzar animación
      if (!f.animating) {
        if (pendingDir) {
          const dir = pendingDir;
          pendingDir = null;
          let tc = f.col;
          let tr = f.row;
          if (dir === "up") tr = Math.max(ROW_GOALS, f.row - 1);
          else if (dir === "down") tr = Math.min(ROW_START, f.row + 1);
          else if (dir === "left") tc = Math.max(0, f.col - 1);
          else tc = Math.min(COLS - 1, f.col + 1);
          // Al salir del río la rana se alinea a la cuadrícula
          if (!isRiverRow(tr)) tc = Math.round(tc);
          s.facing = dir;
          f.animating = true;
          f.animT = 0;
          f.targetCol = tc;
          f.targetRow = tr;
        }
      } else {
        f.animT += dt;
        if (f.animT >= JUMP_MS) {
          f.col = f.targetCol;
          f.row = f.targetRow;
          f.animating = false;
          f.animT = 0;
          resolveLanding();
        }
      }

      checkHazards();

      // Temporizador de ronda
      s.timeLeft -= dt;
      if (s.timeLeft <= 0) {
        s.timeLeft = 0;
        killFrog();
      }

      emitChanges();
    }

    const render = () => {
      const k = scaleRef.current;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      draw(ctx, s, SKINS[skinRef.current] ?? SKINS.clasico);
    };
    redrawRef.current = render;

    function frame(now: number) {
      const dt = last ? Math.min(now - last, 50) : 0;
      last = now;
      if (!pausedRef.current) update(dt);
      render();
      if (!over) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      redrawRef.current = () => {};
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", handleKey);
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
        style={{ display: "block", width: cssW, height: cssH }}
      />
    </div>
  );
}
