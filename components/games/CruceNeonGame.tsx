"use client";

import { useEffect, useRef } from "react";
import { useResponsiveCanvas } from "@/hooks/useResponsiveCanvas";

interface GameProps {
  paused: boolean;
  onScoreChange: (n: number) => void;
  onLivesChange: (n: number) => void;
  onLevelChange: (n: number) => void;
  onGameOver: () => void;
}

type Phase = "playing" | "dying" | "levelClear" | "over";
type LaneKind = "road" | "river";

interface LaneObj {
  x: number;
  w: number;
  sinkPhase: number;
}

interface Lane {
  row: number;
  kind: LaneKind;
  dir: 1 | -1;
  baseSpeed: number;
  len: number;
  count: number;
  sinks: boolean;
  color: string;
  objs: LaneObj[];
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface GameState {
  frog: { x: number; row: number; hopT: number };
  lanes: Lane[];
  bases: boolean[];
  chip: { base: number; t: number } | null;
  chipCooldown: number;
  timeLeft: number;
  timeMax: number;
  minRow: number;
  score: number;
  lives: number;
  level: number;
  extraLifeGiven: boolean;
  phase: Phase;
  phaseT: number;
  clock: number;
  particles: Particle[];
  lastTime: number;
}

const CELL = 32;
const COLS = 15;
const ROWS = 13;
const W = COLS * CELL; // 480
const H = ROWS * CELL + CELL; // 448
const START_COL = 7;
const START_ROW = 12;
const BASE_COLS = [1, 4, 7, 10, 13];
const BASE_TOLERANCE = 18;
const HOP_MS = 100;
const DEATH_MS = 700;
const LEVEL_BANNER_MS = 1500;
const LIVES_START = 3;
const EXTRA_LIFE_AT = 10000;
const MAX_DT = 0.05;

const SINK_PERIOD = 5;
const SINK_VISIBLE = 3.2;
const SINK_WARN = 0.6;

interface LaneDef {
  row: number;
  kind: LaneKind;
  dir: 1 | -1;
  len: number;
  count: number;
  speed: number;
  color: string;
}

const LANE_DEFS: LaneDef[] = [
  { row: 11, kind: "road", dir: -1, len: 1, count: 3, speed: 60, color: "#00f5ff" },
  { row: 10, kind: "road", dir: 1, len: 1, count: 3, speed: 50, color: "#f5ff00" },
  { row: 9, kind: "road", dir: -1, len: 1, count: 2, speed: 110, color: "#ffffff" },
  { row: 8, kind: "road", dir: 1, len: 1, count: 3, speed: 70, color: "#00ff88" },
  { row: 7, kind: "road", dir: -1, len: 2, count: 2, speed: 45, color: "#00f5ff" },
  { row: 5, kind: "river", dir: 1, len: 3, count: 3, speed: 40, color: "#00f5ff" },
  { row: 4, kind: "river", dir: -1, len: 3, count: 3, speed: 55, color: "#00ff88" },
  { row: 3, kind: "river", dir: 1, len: 5, count: 2, speed: 75, color: "#00f5ff" },
  { row: 2, kind: "river", dir: -1, len: 2, count: 4, speed: 60, color: "#00ff88" },
  { row: 1, kind: "river", dir: 1, len: 4, count: 3, speed: 50, color: "#00f5ff" },
];

const mult = (level: number) => Math.min(2.2, 1 + 0.15 * (level - 1));
const timeMaxFor = (level: number) => Math.max(20, 32 - 2 * level);
const laneL = (l: Lane) => W + l.len * CELL;

function buildLanes(level: number): Lane[] {
  return LANE_DEFS.map((d) => {
    let count = d.count;
    if (level >= 4 && (d.row === 11 || d.row === 9)) count += 1;
    const sinks = (d.row === 4 && level >= 2) || (d.row === 2 && level >= 3);
    const lane: Lane = {
      row: d.row,
      kind: d.kind,
      dir: d.dir,
      baseSpeed: d.speed,
      len: d.len,
      count,
      sinks,
      color: d.color,
      objs: [],
    };
    const L = laneL(lane);
    const gap = L / count;
    for (let i = 0; i < count; i++) {
      lane.objs.push({ x: i * gap - d.len * CELL, w: d.len * CELL, sinkPhase: i * 1.7 });
    }
    return lane;
  });
}

function initState(): GameState {
  return {
    frog: { x: START_COL * CELL, row: START_ROW, hopT: 0 },
    lanes: buildLanes(1),
    bases: [false, false, false, false, false],
    chip: null,
    chipCooldown: 7,
    timeLeft: timeMaxFor(1),
    timeMax: timeMaxFor(1),
    minRow: START_ROW,
    score: 0,
    lives: LIVES_START,
    level: 1,
    extraLifeGiven: false,
    phase: "playing",
    phaseT: 0,
    clock: 0,
    particles: [],
    lastTime: 0,
  };
}

// ¿La cápsula está sólida? (visible, o en aviso parpadeando)
function isSolid(l: Lane, o: LaneObj, clock: number): boolean {
  if (!l.sinks) return true;
  const t = (clock + o.sinkPhase) % SINK_PERIOD;
  return t < SINK_VISIBLE + SINK_WARN;
}

function sinkAlpha(l: Lane, o: LaneObj, clock: number): number {
  if (!l.sinks) return 1;
  const t = (clock + o.sinkPhase) % SINK_PERIOD;
  if (t < SINK_VISIBLE) return 1;
  if (t < SINK_VISIBLE + SINK_WARN) return Math.floor(clock * 12) % 2 === 0 ? 0.9 : 0.35;
  return 0.15;
}

export default function CruceNeonGame({
  paused,
  onScoreChange,
  onLivesChange,
  onLevelChange,
  onGameOver,
}: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState>(initState());
  const pausedRef = useRef(paused);
  const rafRef = useRef<number>(0);
  const callbacksRef = useRef({ onScoreChange, onLivesChange, onLevelChange, onGameOver });
  const scaleRef = useRef(1);
  const redrawRef = useRef<() => void>(() => {});
  const { ref: wrapRef, scale, cssW, cssH } = useResponsiveCanvas(W, H);

  useEffect(() => {
    callbacksRef.current = { onScoreChange, onLivesChange, onLevelChange, onGameOver };
  });

  // Redimensiona el backing store al cambiar la escala y redibuja
  // (asignar canvas.width/height borra el canvas y el loop puede estar pausado).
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
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const s = stateRef.current;
    s.lastTime = 0;

    callbacksRef.current.onLivesChange(s.lives);
    callbacksRef.current.onScoreChange(s.score);
    callbacksRef.current.onLevelChange(s.level);

    const addScore = (n: number) => {
      s.score += n;
      callbacksRef.current.onScoreChange(s.score);
      if (!s.extraLifeGiven && s.score >= EXTRA_LIFE_AT) {
        s.extraLifeGiven = true;
        s.lives++;
        callbacksRef.current.onLivesChange(s.lives);
      }
    };

    const respawn = () => {
      s.frog = { x: START_COL * CELL, row: START_ROW, hopT: 0 };
      s.minRow = START_ROW;
      s.timeLeft = s.timeMax;
    };

    const die = () => {
      if (s.phase !== "playing") return;
      s.phase = "dying";
      s.phaseT = DEATH_MS;
      s.lives--;
      callbacksRef.current.onLivesChange(s.lives);
      const cx = s.frog.x + CELL / 2;
      const cy = s.frog.row * CELL + CELL / 2;
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * 2 * i) / 16;
        const v = 40 + Math.random() * 80;
        s.particles.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 });
      }
    };

    const laneAt = (row: number) => s.lanes.find((l) => l.row === row);

    const reachBase = () => {
      const cx = s.frog.x + CELL / 2;
      let idx = -1;
      for (let i = 0; i < BASE_COLS.length; i++) {
        if (Math.abs(cx - (BASE_COLS[i] * CELL + CELL / 2)) <= BASE_TOLERANCE) {
          idx = i;
          break;
        }
      }
      if (idx < 0 || s.bases[idx]) {
        die();
        return;
      }
      s.bases[idx] = true;
      s.frog.x = BASE_COLS[idx] * CELL;
      let pts = 50 + 10 * Math.floor(s.timeLeft);
      if (s.chip && s.chip.base === idx) {
        pts += 200;
        s.chip = null;
      }
      addScore(pts);
      if (s.bases.every(Boolean)) {
        addScore(1000);
        s.phase = "levelClear";
        s.phaseT = LEVEL_BANNER_MS;
        s.level++;
        callbacksRef.current.onLevelChange(s.level);
        s.timeMax = timeMaxFor(s.level);
        s.lanes = buildLanes(s.level);
        s.chip = null;
        s.chipCooldown = 7;
      } else {
        respawn();
      }
    };

    const hop = (dx: number, dy: number) => {
      if (s.phase !== "playing" || s.frog.hopT > 0) return;
      const f = s.frog;
      if (dy !== 0) {
        const nr = f.row + dy;
        if (nr < 0 || nr > ROWS - 1) return;
        f.row = nr;
        if (nr === 6 || nr === 12 || (nr >= 7 && nr <= 11)) f.x = Math.round(f.x / CELL) * CELL;
        f.hopT = HOP_MS;
        if (nr < s.minRow && nr >= 1 && nr <= 11) {
          s.minRow = nr;
          addScore(10);
        } else if (nr < s.minRow) {
          s.minRow = nr;
        }
        if (nr === 0) reachBase();
      } else {
        const nx = f.x + dx * CELL;
        if (nx + CELL / 2 < 0 || nx + CELL / 2 > W) return;
        f.x = nx;
        f.hopT = HOP_MS;
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key.startsWith("Arrow")) e.preventDefault();
      if (e.repeat || pausedRef.current) return;
      switch (e.key) {
        case "ArrowUp":
        case "w":
        case "W":
          hop(0, -1);
          break;
        case "ArrowDown":
        case "s":
        case "S":
          hop(0, 1);
          break;
        case "ArrowLeft":
        case "a":
        case "A":
          hop(-1, 0);
          break;
        case "ArrowRight":
        case "d":
        case "D":
          hop(1, 0);
          break;
      }
    };
    window.addEventListener("keydown", onKey);

    const update = (dt: number) => {
      s.clock += dt;
      const m = mult(s.level);

      for (const l of s.lanes) {
        const L = laneL(l);
        const v = l.baseSpeed * m * l.dir * dt;
        for (const o of l.objs) {
          o.x += v;
          if (l.dir === 1 && o.x > W) o.x -= L;
          else if (l.dir === -1 && o.x + o.w < 0) o.x += L;
        }
      }

      s.particles = s.particles
        .map((p) => ({ ...p, x: p.x + p.vx * dt, y: p.y + p.vy * dt, life: p.life - dt / 0.7 }))
        .filter((p) => p.life > 0);

      if (s.frog.hopT > 0) s.frog.hopT = Math.max(0, s.frog.hopT - dt * 1000);

      if (s.phase === "dying") {
        s.phaseT -= dt * 1000;
        if (s.phaseT <= 0) {
          if (s.lives > 0) {
            s.phase = "playing";
            respawn();
          } else {
            s.phase = "over";
            callbacksRef.current.onGameOver();
          }
        }
        return;
      }
      if (s.phase === "levelClear") {
        s.phaseT -= dt * 1000;
        if (s.phaseT <= 0) {
          s.bases = [false, false, false, false, false];
          s.phase = "playing";
          respawn();
          s.timeLeft = s.timeMax;
        }
        return;
      }
      if (s.phase !== "playing") return;

      // temporizador
      s.timeLeft -= dt;
      if (s.timeLeft <= 0) {
        s.timeLeft = 0;
        die();
        return;
      }

      // chip
      if (s.chip) {
        s.chip.t -= dt;
        if (s.chip.t <= 0) s.chip = null;
      } else {
        s.chipCooldown -= dt;
        if (s.chipCooldown <= 0) {
          const free = s.bases.map((b, i) => (b ? -1 : i)).filter((i) => i >= 0);
          if (free.length) s.chip = { base: free[Math.floor(Math.random() * free.length)], t: 4 };
          s.chipCooldown = 7;
        }
      }

      // colisiones
      const f = s.frog;
      const lane = laneAt(f.row);
      if (f.row >= 7 && f.row <= 11 && lane) {
        const a = f.x + 6,
          b = f.x + CELL - 6;
        for (const o of lane.objs) {
          if (a < o.x + o.w - 2 && b > o.x + 2) {
            die();
            return;
          }
        }
      } else if (f.row >= 1 && f.row <= 5 && lane) {
        const cx = f.x + CELL / 2;
        const sup = lane.objs.find(
          (o) => isSolid(lane, o, s.clock) && cx >= o.x && cx <= o.x + o.w
        );
        if (!sup) {
          die();
          return;
        }
        f.x += lane.baseSpeed * m * lane.dir * dt;
        const ncx = f.x + CELL / 2;
        if (ncx < 0 || ncx > W) {
          die();
          return;
        }
      }
    };

    // ---------- render ----------
    const draw = () => {
      const k = scaleRef.current;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.fillStyle = "#0a0a18";
      ctx.fillRect(0, 0, W, H);

      // río
      ctx.fillStyle = "#16002a";
      ctx.fillRect(0, CELL, W, 5 * CELL);
      ctx.strokeStyle = "rgba(255,0,200,0.12)";
      ctx.lineWidth = 1;
      for (let r = 1; r <= 5; r++) {
        const y = r * CELL + 16 + Math.sin(s.clock * 2 + r) * 3;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      // autopista
      ctx.fillStyle = "#050510";
      ctx.fillRect(0, 7 * CELL, W, 5 * CELL);
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.setLineDash([12, 12]);
      for (let r = 8; r <= 11; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * CELL);
        ctx.lineTo(W, r * CELL);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      // aceras
      ctx.fillStyle = "#1f0a3a";
      ctx.fillRect(0, 6 * CELL, W, CELL);
      ctx.fillRect(0, 12 * CELL, W, CELL);
      ctx.strokeStyle = "#ff2bd6";
      ctx.strokeRect(0.5, 6 * CELL + 0.5, W - 1, CELL - 1);
      ctx.strokeRect(0.5, 12 * CELL + 0.5, W - 1, CELL - 1);

      // muro y bahías
      ctx.fillStyle = "#12002a";
      ctx.fillRect(0, 0, W, CELL);
      ctx.strokeStyle = "#ff2bd6";
      ctx.strokeRect(0.5, 0.5, W - 1, CELL - 1);
      BASE_COLS.forEach((c, i) => {
        const x = c * CELL;
        ctx.fillStyle = "#000";
        ctx.fillRect(x, 2, CELL, CELL - 2);
        ctx.save();
        ctx.shadowColor = "#00f5ff";
        ctx.shadowBlur = 10;
        ctx.strokeStyle = "#00f5ff";
        ctx.strokeRect(x + 1.5, 3.5, CELL - 3, CELL - 5);
        ctx.restore();
        if (s.bases[i]) {
          ctx.save();
          ctx.shadowColor = "#00ff88";
          ctx.shadowBlur = 10;
          ctx.fillStyle = "#00ff88";
          ctx.fillRect(x + 8, 10, CELL - 16, CELL - 16);
          ctx.restore();
        } else if (s.chip && s.chip.base === i) {
          ctx.save();
          ctx.shadowColor = "#f5ff00";
          ctx.shadowBlur = 12;
          ctx.fillStyle = "#f5ff00";
          ctx.fillRect(x + 10, 10, CELL - 20, CELL - 18);
          ctx.restore();
        }
      });

      // carriles
      for (const l of s.lanes) {
        const y = l.row * CELL;
        for (const o of l.objs) {
          // dibujamos también la copia envolvente para que entren/salgan suavemente
          if (l.kind === "road") {
            ctx.fillStyle = l.color;
            ctx.globalAlpha = 0.25;
            ctx.fillRect(o.x - 1, y + 3, o.w + 2, CELL - 6);
            ctx.globalAlpha = 1;
            ctx.fillRect(o.x + 2, y + 6, o.w - 4, CELL - 12);
            ctx.fillStyle = "#000";
            const nx = l.dir === 1 ? o.x + o.w - 8 : o.x + 4;
            ctx.fillRect(nx, y + 10, 4, CELL - 20);
          } else {
            const a = sinkAlpha(l, o, s.clock);
            ctx.globalAlpha = a;
            ctx.fillStyle = l.color;
            ctx.globalAlpha = a * 0.25;
            ctx.fillRect(o.x - 2, y + 2, o.w + 4, CELL - 4);
            ctx.globalAlpha = a;
            ctx.fillRect(o.x + 1, y + 6, o.w - 2, CELL - 12);
            ctx.fillStyle = "rgba(0,0,0,0.35)";
            for (let k = CELL; k < o.w; k += CELL) ctx.fillRect(o.x + k - 1, y + 6, 2, CELL - 12);
            ctx.globalAlpha = 1;
          }
        }
      }

      // rana
      const f = s.frog;
      if (s.phase === "playing") {
        const lift = f.hopT > 0 ? Math.sin((f.hopT / HOP_MS) * Math.PI) * 4 : 0;
        ctx.save();
        ctx.shadowColor = "#ff2bd6";
        ctx.shadowBlur = 14;
        ctx.fillStyle = "#ff2bd6";
        ctx.fillRect(f.x + 6, f.row * CELL + 6 - lift, CELL - 12, CELL - 12);
        ctx.fillStyle = "#fff";
        ctx.fillRect(f.x + 9, f.row * CELL + 9 - lift, 4, 4);
        ctx.fillRect(f.x + CELL - 13, f.row * CELL + 9 - lift, 4, 4);
        ctx.restore();
      }

      // partículas
      for (const p of s.particles) {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = "#ff2bd6";
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      }
      ctx.globalAlpha = 1;

      // barra de tiempo
      const by = ROWS * CELL;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, by, W, CELL);
      const ratio = Math.max(0, s.timeLeft / s.timeMax);
      ctx.fillStyle = ratio > 0.5 ? "#00ff88" : ratio > 0.25 ? "#f5ff00" : "#ff3355";
      ctx.fillRect(8, by + 10, (W - 16) * ratio, 12);
      ctx.strokeStyle = "#00f5ff";
      ctx.strokeRect(8.5, by + 10.5, W - 17, 11);

      // banner de nivel
      if (s.phase === "levelClear") {
        ctx.fillStyle = "rgba(0,0,0,0.7)";
        ctx.fillRect(0, 5 * CELL, W, 3 * CELL);
        ctx.save();
        ctx.shadowColor = "#f5ff00";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#f5ff00";
        ctx.font = '24px "Press Start 2P", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`NIVEL ${s.level}`, W / 2, 6.5 * CELL);
        ctx.restore();
      }
    };

    const loop = (time: number) => {
      rafRef.current = requestAnimationFrame(loop);
      if (pausedRef.current || s.phase === "over") {
        s.lastTime = time;
        if (s.phase === "over") {
          draw();
          cancelAnimationFrame(rafRef.current);
        }
        return;
      }
      const dt = s.lastTime ? Math.min(MAX_DT, (time - s.lastTime) / 1000) : 0;
      s.lastTime = time;
      update(dt);
      draw();
    };
    rafRef.current = requestAnimationFrame(loop);
    redrawRef.current = draw;

    return () => {
      redrawRef.current = () => {};
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("keydown", onKey);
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
        style={{ display: "block", width: cssW, height: cssH, background: "#0a0a18" }}
      />
    </div>
  );
}
