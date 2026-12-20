"use client";

import { useEffect, useRef } from "react";
import type { SkinId } from "@/lib/skins";
import { useResponsiveCanvas } from "@/hooks/useResponsiveCanvas";

// ─── Types ───────────────────────────────────────────────────────────────────

type PieceType = "I" | "O" | "T" | "S" | "Z" | "J" | "L";

interface Piece {
  type: PieceType;
  x: number;
  y: number;
  rotation: number;
}

interface CaidaGameProps {
  paused: boolean;
  onScoreChange: (n: number) => void;
  onLivesChange: (n: number) => void;
  onLevelChange: (n: number) => void;
  onGameOver: () => void;
  skin?: SkinId;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const COLS = 10;
const ROWS = 20;
const CELL = 24;
const PANEL_W = 100;
const CANVAS_W = COLS * CELL + PANEL_W;
const CANVAS_H = ROWS * CELL;

const PIECE_TYPES: PieceType[] = ["I", "O", "T", "S", "Z", "J", "L"];

// 4×4 rotation matrices for each tetromino (4 rotations)
const SHAPES: Record<PieceType, number[][][]> = {
  I: [
    [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
    ],
    [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
    ],
  ],
  O: [
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
  ],
  T: [
    [
      [0, 1, 0, 0],
      [1, 1, 1, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 0, 0],
      [0, 1, 1, 0],
      [0, 1, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 0, 0, 0],
      [1, 1, 1, 0],
      [0, 1, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 0, 0],
      [1, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 0, 0, 0],
    ],
  ],
  S: [
    [
      [0, 1, 1, 0],
      [1, 1, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 0, 0],
      [0, 1, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 0, 0, 0],
      [0, 1, 1, 0],
      [1, 1, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [1, 0, 0, 0],
      [1, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 0, 0, 0],
    ],
  ],
  Z: [
    [
      [1, 1, 0, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 0, 1, 0],
      [0, 1, 1, 0],
      [0, 1, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 0, 0, 0],
      [1, 1, 0, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 0, 0],
      [1, 1, 0, 0],
      [1, 0, 0, 0],
      [0, 0, 0, 0],
    ],
  ],
  J: [
    [
      [1, 0, 0, 0],
      [1, 1, 1, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 1, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 0, 0, 0],
      [1, 1, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [1, 1, 0, 0],
      [0, 0, 0, 0],
    ],
  ],
  L: [
    [
      [0, 0, 1, 0],
      [1, 1, 1, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 0, 0, 0],
      [1, 1, 1, 0],
      [1, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [1, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 0, 0, 0],
    ],
  ],
};

interface Palette {
  bg: string;
  grid: string;
  border: string;
  panelBg: string;
  panelBorder: string;
  label: string;
  hintKey: string;
  hintDesc: string;
  pause: string;
  pauseOverlay: string;
  highlight: string; // brillo superior del bloque ('' = sin brillo)
  pieces: Record<PieceType, string>;
  glow: number; // shadowBlur (0 = sin brillo)
  scanlines: boolean;
  pixel: boolean; // imageSmoothingEnabled = !pixel
}

const SKINS: Record<SkinId, Palette> = {
  clasico: {
    bg: "#080812",
    grid: "rgba(255,255,255,0.04)",
    border: "rgba(120,120,255,0.25)",
    panelBg: "#0b0b1e",
    panelBorder: "rgba(255,255,255,0.07)",
    label: "rgba(255,255,255,0.35)",
    hintKey: "rgba(255,255,255,0.4)",
    hintDesc: "rgba(255,255,255,0.18)",
    pause: "#ffe000",
    pauseOverlay: "rgba(0,0,0,0.65)",
    highlight: "rgba(255,255,255,0.18)",
    pieces: {
      I: "#00e5ff",
      O: "#ffe000",
      T: "#c000e0",
      S: "#00e040",
      Z: "#ff3030",
      J: "#3060ff",
      L: "#ff9000",
    },
    glow: 0,
    scanlines: false,
    pixel: false,
  },
  neon: {
    bg: "#0a0a18",
    grid: "rgba(0,245,255,0.07)",
    border: "rgba(0,245,255,0.6)",
    panelBg: "#0a0a18",
    panelBorder: "rgba(255,43,214,0.5)",
    label: "#00f5ff",
    hintKey: "#00f5ff",
    hintDesc: "rgba(255,43,214,0.8)",
    pause: "#f5ff00",
    pauseOverlay: "rgba(10,10,24,0.75)",
    highlight: "rgba(255,255,255,0.25)",
    pieces: {
      I: "#00f5ff",
      O: "#f5ff00",
      T: "#ff2bd6",
      S: "#00ff88",
      Z: "#ff3b5c",
      J: "#5b6bff",
      L: "#ff9a1f",
    },
    glow: 10,
    scanlines: false,
    pixel: false,
  },
  retro: {
    bg: "#0b1a0b",
    grid: "rgba(120,220,90,0.08)",
    border: "#6fd24a",
    panelBg: "#0b1a0b",
    panelBorder: "#3e8a2a",
    label: "#9be564",
    hintKey: "#9be564",
    hintDesc: "#3e8a2a",
    pause: "#d7ff9a",
    pauseOverlay: "rgba(11,26,11,0.75)",
    highlight: "",
    pieces: {
      I: "#d7ff9a",
      O: "#9be564",
      T: "#6fd24a",
      S: "#9be564",
      Z: "#6fd24a",
      J: "#3e8a2a",
      L: "#d7ff9a",
    },
    glow: 0,
    scanlines: true,
    pixel: true,
  },
};

// NES scoring multipliers for 1–4 cleared lines
const LINE_SCORE = [0, 40, 100, 300, 1200];

// Drop interval in ms per level (minimum 100 ms)
function dropInterval(level: number): number {
  return Math.max(100, 800 - level * 65);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function rand(): PieceType {
  return PIECE_TYPES[Math.floor(Math.random() * PIECE_TYPES.length)];
}

function emptyBoard(): number[][] {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function spawnPiece(type: PieceType): Piece {
  return { type, x: 3, y: 0, rotation: 0 };
}

function getCells(piece: Piece): Array<[number, number]> {
  const cells: Array<[number, number]> = [];
  const m = SHAPES[piece.type][piece.rotation];
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++) if (m[r][c]) cells.push([piece.y + r, piece.x + c]);
  return cells;
}

function isValid(piece: Piece, board: number[][]): boolean {
  for (const [r, c] of getCells(piece)) {
    if (c < 0 || c >= COLS || r >= ROWS) return false;
    if (r >= 0 && board[r][c] !== 0) return false;
  }
  return true;
}

// SRS wall-kick tables — offsets [row, col] to try on each rotation index
const KICKS_NORMAL: [number, number][][] = [
  [
    [0, 0],
    [-1, 0],
    [-1, 1],
    [0, -2],
    [-1, -2],
  ],
  [
    [0, 0],
    [1, 0],
    [1, -1],
    [0, 2],
    [1, 2],
  ],
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, -2],
    [1, -2],
  ],
  [
    [0, 0],
    [-1, 0],
    [-1, -1],
    [0, 2],
    [-1, 2],
  ],
];
const KICKS_I: [number, number][][] = [
  [
    [0, 0],
    [-2, 0],
    [1, 0],
    [-2, -1],
    [1, 2],
  ],
  [
    [0, 0],
    [-1, 0],
    [2, 0],
    [-1, 2],
    [2, -1],
  ],
  [
    [0, 0],
    [2, 0],
    [-1, 0],
    [2, 1],
    [-1, -2],
  ],
  [
    [0, 0],
    [1, 0],
    [-2, 0],
    [1, -2],
    [-2, 1],
  ],
];

function tryRotate(piece: Piece, board: number[][]): Piece | null {
  const nextRot = (piece.rotation + 1) % 4;
  const kicks = piece.type === "I" ? KICKS_I : KICKS_NORMAL;
  for (const [dr, dc] of kicks[piece.rotation]) {
    const p: Piece = { ...piece, rotation: nextRot, y: piece.y + dr, x: piece.x + dc };
    if (isValid(p, board)) return p;
  }
  return null;
}

function ghostY(piece: Piece, board: number[][]): number {
  let y = piece.y;
  while (isValid({ ...piece, y: y + 1 }, board)) y++;
  return y;
}

function drawBlock(
  ctx: CanvasRenderingContext2D,
  col: number,
  row: number,
  color: string,
  pal: Palette,
  alpha = 1
) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = pal.glow;
  ctx.fillRect(col * CELL + 1, row * CELL + 1, CELL - 2, CELL - 2);
  ctx.shadowBlur = 0;
  // subtle top-edge highlight
  if (pal.highlight) {
    ctx.fillStyle = pal.highlight;
    ctx.fillRect(col * CELL + 2, row * CELL + 2, CELL - 4, 3);
  }
  ctx.globalAlpha = 1;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function CaidaGame({
  paused,
  onScoreChange,
  onLivesChange,
  onLevelChange,
  onGameOver,
  skin = "clasico",
}: CaidaGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scaleRef = useRef(1);
  const redrawRef = useRef<() => void>(() => {});
  const { ref: wrapRef, scale, cssW, cssH } = useResponsiveCanvas(CANVAS_W, CANVAS_H);
  const skinRef = useRef<SkinId>(skin);
  useEffect(() => {
    skinRef.current = skin;
  }, [skin]);

  // Refs so the game loop always reads the latest prop values without re-running
  const pausedRef = useRef(paused);
  const cbRef = useRef({ onScoreChange, onLivesChange, onLevelChange, onGameOver });

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    cbRef.current = { onScoreChange, onLivesChange, onLevelChange, onGameOver };
  }, [onScoreChange, onLivesChange, onLevelChange, onGameOver]);

  // Redimensiona el backing store al cambiar la escala y redibuja
  // (asignar canvas.width/height borra el canvas y el loop se detiene tras el game-over).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    scaleRef.current = scale;
    canvas.width = cssW;
    canvas.height = cssH;
    redrawRef.current();
  }, [scale, cssW, cssH]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;

    // ── Mutable game state (plain variables in closure) ──
    let board = emptyBoard();
    let current = spawnPiece(rand());
    let next = rand();
    let score = 0;
    let lines = 0;
    let level = 0;
    let lives = 3;
    let over = false;
    let acc = 0;
    let lastTs = 0;
    let rafId = 0;

    function loseLife() {
      lives--;
      cbRef.current.onLivesChange(lives);
      if (lives <= 0) {
        over = true;
        cbRef.current.onGameOver();
      } else {
        board = emptyBoard();
        current = spawnPiece(rand());
        next = rand();
      }
    }

    function lockPiece() {
      // Check for overflow (piece locked above row 0)
      for (const [r] of getCells(current)) {
        if (r < 0) {
          loseLife();
          return;
        }
      }

      const colorIdx = PIECE_TYPES.indexOf(current.type) + 1;
      for (const [r, c] of getCells(current)) board[r][c] = colorIdx;

      // Clear completed lines
      let cleared = 0;
      const nextBoard: number[][] = [];
      for (let r = 0; r < ROWS; r++) {
        if (board[r].every((v) => v !== 0)) cleared++;
        else nextBoard.push(board[r]);
      }
      while (nextBoard.length < ROWS) nextBoard.unshift(Array(COLS).fill(0));
      board = nextBoard;

      if (cleared > 0) {
        score += LINE_SCORE[cleared] * (level + 1);
        lines += cleared;
        level = Math.floor(lines / 10);
        cbRef.current.onScoreChange(score);
        cbRef.current.onLevelChange(level);
      }

      // Spawn next piece
      current = spawnPiece(next);
      next = rand();
      if (!isValid(current, board)) loseLife();
    }

    // ── Input ──
    function handleKey(e: KeyboardEvent) {
      if (over || pausedRef.current) return;
      if (["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", " "].includes(e.key))
        e.preventDefault();

      if (e.key === "ArrowLeft") {
        const p = { ...current, x: current.x - 1 };
        if (isValid(p, board)) current = p;
      } else if (e.key === "ArrowRight") {
        const p = { ...current, x: current.x + 1 };
        if (isValid(p, board)) current = p;
      } else if (e.key === "ArrowDown") {
        const p = { ...current, y: current.y + 1 };
        if (isValid(p, board)) {
          current = p;
          acc = 0;
        } else lockPiece();
      } else if (e.key === "ArrowUp") {
        const r = tryRotate(current, board);
        if (r) current = r;
      } else if (e.key === " ") {
        const gy = ghostY(current, board);
        score += (gy - current.y) * 2;
        cbRef.current.onScoreChange(score);
        current = { ...current, y: gy };
        lockPiece();
        acc = 0;
      }
    }

    // ── Render ──
    function draw() {
      // Background
      const k = scaleRef.current;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      const pal = SKINS[skinRef.current];
      ctx.imageSmoothingEnabled = !pal.pixel;
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Subtle grid
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1;
      for (let c = 0; c <= COLS; c++) {
        ctx.beginPath();
        ctx.moveTo(c * CELL, 0);
        ctx.lineTo(c * CELL, ROWS * CELL);
        ctx.stroke();
      }
      for (let r = 0; r <= ROWS; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * CELL);
        ctx.lineTo(COLS * CELL, r * CELL);
        ctx.stroke();
      }

      // Locked cells
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
          if (board[r][c]) drawBlock(ctx, c, r, pal.pieces[PIECE_TYPES[board[r][c] - 1]], pal);

      if (!over) {
        // Ghost piece
        const gy = ghostY(current, board);
        for (const [r, c] of getCells({ ...current, y: gy })) {
          if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
            ctx.globalAlpha = 0.2;
            ctx.fillStyle = pal.pieces[current.type];
            ctx.fillRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2);
            ctx.globalAlpha = 1;
            ctx.strokeStyle = pal.pieces[current.type];
            ctx.lineWidth = 1;
            ctx.strokeRect(c * CELL + 1.5, r * CELL + 1.5, CELL - 3, CELL - 3);
          }
        }

        // Active piece
        for (const [r, c] of getCells(current))
          if (r >= 0) drawBlock(ctx, c, r, pal.pieces[current.type], pal);
      }

      // Board border
      ctx.strokeStyle = pal.border;
      ctx.lineWidth = 2;
      ctx.shadowColor = pal.border;
      ctx.shadowBlur = pal.glow;
      ctx.strokeRect(1, 1, COLS * CELL - 2, ROWS * CELL - 2);
      ctx.shadowBlur = 0;

      // ── Side panel ──
      const px = COLS * CELL;
      ctx.fillStyle = pal.panelBg;
      ctx.fillRect(px, 0, PANEL_W, CANVAS_H);
      ctx.strokeStyle = pal.panelBorder;
      ctx.lineWidth = 1;
      ctx.strokeRect(px, 0, PANEL_W, CANVAS_H);

      // NEXT label
      ctx.fillStyle = pal.label;
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText("NEXT", px + PANEL_W / 2, 20);

      // Next piece preview (4×4 grid, cell size 16)
      const ps = 16;
      const offX = px + (PANEL_W - 4 * ps) / 2;
      const offY = 28;
      const nm = SHAPES[next][0];
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 4; c++)
          if (nm[r][c]) {
            ctx.fillStyle = pal.pieces[next];
            ctx.shadowColor = pal.pieces[next];
            ctx.shadowBlur = pal.glow;
            ctx.fillRect(offX + c * ps + 1, offY + r * ps + 1, ps - 2, ps - 2);
            ctx.shadowBlur = 0;
            if (pal.highlight) {
              ctx.fillStyle = pal.highlight;
              ctx.fillRect(offX + c * ps + 2, offY + r * ps + 2, ps - 4, 3);
            }
          }

      // Controls hint
      const hints: [string, string][] = [
        ["← →", "MOVER"],
        ["↑", "ROTAR"],
        ["↓", "BAJAR"],
        ["SPC", "DROP"],
      ];
      ctx.font = "8px monospace";
      hints.forEach(([key, desc], i) => {
        const y = CANVAS_H - 58 + i * 14;
        ctx.fillStyle = pal.hintKey;
        ctx.textAlign = "right";
        ctx.fillText(key, px + 44, y);
        ctx.fillStyle = pal.hintDesc;
        ctx.textAlign = "left";
        ctx.fillText(desc, px + 48, y);
      });

      // Pause overlay
      if (pausedRef.current && !over) {
        ctx.fillStyle = pal.pauseOverlay;
        ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);
        ctx.fillStyle = pal.pause;
        ctx.font = "bold 16px monospace";
        ctx.textAlign = "center";
        ctx.fillText("PAUSA", (COLS * CELL) / 2, (ROWS * CELL) / 2);
      }

      // Scanlines (retro)
      if (pal.scanlines) {
        ctx.fillStyle = "rgba(0,0,0,0.18)";
        for (let y = 0; y < CANVAS_H; y += 3) ctx.fillRect(0, y, CANVAS_W, 1);
      }
    }

    // ── Main loop ──
    function loop(ts: number) {
      if (over) {
        draw();
        return;
      }

      const dt = lastTs > 0 ? ts - lastTs : 0;
      lastTs = ts;

      if (!pausedRef.current) {
        acc += dt;
        const interval = dropInterval(level);
        if (acc >= interval) {
          acc -= interval;
          const dropped = { ...current, y: current.y + 1 };
          if (isValid(dropped, board)) current = dropped;
          else lockPiece();
        }
      }

      draw();
      rafId = requestAnimationFrame(loop);
    }

    // Initial HUD sync
    cbRef.current.onScoreChange(0);
    cbRef.current.onLivesChange(3);
    cbRef.current.onLevelChange(0);

    window.addEventListener("keydown", handleKey);
    rafId = requestAnimationFrame(loop);
    redrawRef.current = draw;

    return () => {
      redrawRef.current = () => {};
      cancelAnimationFrame(rafId);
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
