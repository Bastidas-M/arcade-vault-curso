'use client';

import { memo, useEffect, useRef } from 'react';
import { createStatEmitter } from '@/lib/statEmitter';
import { useResponsiveCanvas } from '@/hooks/useResponsiveCanvas';

// ─── Types ────────────────────────────────────────────────────────────────────

interface GameProps {
  paused: boolean;
  onScoreChange: (n: number) => void;
  onLivesChange: (n: number) => void;
  onLevelChange: (n: number) => void;
  onGameOver: () => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const W = 480;
const H = 640;
const PADDLE_W = 80;
const PADDLE_H = 12;
const PADDLE_SPEED = 5;
const PADDLE_Y = H - 30 - PADDLE_H;   // top edge of paddle
const BALL_R = 7;
const BALL_SPEED_INIT = 4;
const BALL_SPEED_MAX = 8;
const BRICK_COLS = 10;
const BRICK_ROWS = 6;
const BRICK_W = 44;
const BRICK_H = 26;
const BRICK_GAP = 4;
// Center the brick grid horizontally
const BRICK_OX = Math.round((W - (BRICK_COLS * BRICK_W + (BRICK_COLS - 1) * BRICK_GAP)) / 2);
const BRICK_OY = 10;   // 10 px top margin

const ROW_COLORS = ['#00f0ff', '#b400ff', '#ff0090', '#ff6a00', '#39ff14', '#fff700'];

// ─── Level layouts (6 rows × 10 cols) ────────────────────────────────────────

const T = true, F = false;

const LEVELS: boolean[][][] = [
  // 1 — Full grid (60 bricks)
  [[T,T,T,T,T,T,T,T,T,T],[T,T,T,T,T,T,T,T,T,T],[T,T,T,T,T,T,T,T,T,T],
   [T,T,T,T,T,T,T,T,T,T],[T,T,T,T,T,T,T,T,T,T],[T,T,T,T,T,T,T,T,T,T]],
  // 2 — Diamond hole (48 bricks)
  [[T,T,T,T,T,T,T,T,T,T],[T,T,T,T,F,F,T,T,T,T],[T,T,T,F,F,F,F,T,T,T],
   [T,T,T,F,F,F,F,T,T,T],[T,T,T,T,F,F,T,T,T,T],[T,T,T,T,T,T,T,T,T,T]],
  // 3 — Alternating rows (30 bricks)
  [[T,T,T,T,T,T,T,T,T,T],[F,F,F,F,F,F,F,F,F,F],[T,T,T,T,T,T,T,T,T,T],
   [F,F,F,F,F,F,F,F,F,F],[T,T,T,T,T,T,T,T,T,T],[F,F,F,F,F,F,F,F,F,F]],
  // 4 — Checkerboard (30 bricks)
  [[T,F,T,F,T,F,T,F,T,F],[F,T,F,T,F,T,F,T,F,T],[T,F,T,F,T,F,T,F,T,F],
   [F,T,F,T,F,T,F,T,F,T],[T,F,T,F,T,F,T,F,T,F],[F,T,F,T,F,T,F,T,F,T]],
  // 5 — Frame + cross bars (48 bricks)
  [[T,T,T,T,T,T,T,T,T,T],[T,F,F,F,T,T,F,F,F,T],[T,T,T,T,T,T,T,T,T,T],
   [T,T,T,T,T,T,T,T,T,T],[T,F,F,F,T,T,F,F,F,T],[T,T,T,T,T,T,T,T,T,T]],
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function levelSpeed(level: number): number {
  return Math.min(BALL_SPEED_INIT + (level - 1) * 0.5, BALL_SPEED_MAX);
}

function makeBricks(level: number): { alive: boolean; color: string }[][] {
  const layout = LEVELS[Math.min(level - 1, LEVELS.length - 1)];
  return layout.map((row, r) => row.map(alive => ({ alive, color: ROW_COLORS[r] })));
}

function brickRect(r: number, c: number) {
  return {
    x: BRICK_OX + c * (BRICK_W + BRICK_GAP),
    y: BRICK_OY + r * (BRICK_H + BRICK_GAP),
  };
}

// ─── Component ────────────────────────────────────────────────────────────────

function BloqueBusterGame({
  paused, onScoreChange, onLivesChange, onLevelChange, onGameOver,
}: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scaleRef = useRef(1);
  const redrawRef = useRef<() => void>(() => {});
  const { ref: wrapRef, scale, cssW, cssH } = useResponsiveCanvas(W, H);

  // Refs so the game loop always reads the latest prop values without re-running
  const pausedRef = useRef(paused);
  const cbRef = useRef({ onScoreChange, onLivesChange, onLevelChange, onGameOver });

  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => {
    cbRef.current = { onScoreChange, onLivesChange, onLevelChange, onGameOver };
  }, [onScoreChange, onLivesChange, onLevelChange, onGameOver]);

  // Resize the backing store when the scale changes and redraw immediately
  // (assigning canvas.width/height clears it, and the loop stops after game over).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    scaleRef.current = scale;
    canvas.width = cssW;
    canvas.height = cssH;
    redrawRef.current();
  }, [scale, cssW, cssH]);

  useEffect(() => {
    const emit = createStatEmitter(() => cbRef.current);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;

    // ── Mutable game state (plain variables in closure, like CaidaGame) ──────
    let paddleX = W / 2;
    let ballX = W / 2;
    let ballY = PADDLE_Y - 80;
    let ballVx = 0;
    let ballVy = 0;
    let bricks = makeBricks(1);
    let score = 0;
    let lives = 3;
    let level = 1;
    let over = false;
    const keys = { left: false, right: false };
    let rafId = 0;

    function spawnBall() {
      const sp = levelSpeed(level);
      const side = Math.random() > 0.5 ? 1 : -1;
      ballVx = side * sp * (0.3 + Math.random() * 0.4);
      ballVy = -Math.sqrt(sp * sp - ballVx * ballVx);
    }

    function resetBall() {
      paddleX = W / 2;
      ballX = W / 2;
      ballY = PADDLE_Y - 80;
      spawnBall();
    }

    // ── Update ────────────────────────────────────────────────────────────────
    function update() {
      // Move paddle
      if (keys.left)  paddleX = Math.max(PADDLE_W / 2, paddleX - PADDLE_SPEED);
      if (keys.right) paddleX = Math.min(W - PADDLE_W / 2, paddleX + PADDLE_SPEED);

      // Move ball
      ballX += ballVx;
      ballY += ballVy;

      // Wall bounces (left / right)
      if (ballX - BALL_R < 0) { ballX = BALL_R; ballVx = Math.abs(ballVx); }
      if (ballX + BALL_R > W) { ballX = W - BALL_R; ballVx = -Math.abs(ballVx); }
      // Ceiling bounce
      if (ballY - BALL_R < 0) { ballY = BALL_R; ballVy = Math.abs(ballVy); }

      // Paddle bounce
      const pLeft  = paddleX - PADDLE_W / 2;
      const pRight = paddleX + PADDLE_W / 2;
      if (
        ballVy > 0 &&
        ballY + BALL_R >= PADDLE_Y &&
        ballY + BALL_R <= PADDLE_Y + PADDLE_H + Math.abs(ballVy) &&
        ballX >= pLeft && ballX <= pRight
      ) {
        const hitPos = (ballX - paddleX) / (PADDLE_W / 2); // −1 … 1
        const sp = Math.hypot(ballVx, ballVy);
        ballVx = hitPos * sp * 0.85;
        // Always keep at least 30 % of speed as upward component
        const minVy = sp * 0.3;
        ballVy = -Math.max(minVy, Math.sqrt(Math.max(0, sp * sp - ballVx * ballVx)));
        ballY = PADDLE_Y - BALL_R;
      }

      // Ball falls off bottom
      if (ballY - BALL_R > H) {
        lives--;
        emit.lives(lives);
        if (lives <= 0) {
          over = true;
          cbRef.current.onGameOver();
          return;
        }
        resetBall();
        return;
      }

      // Brick collision (AABB, one brick per frame)
      let collided = false;
      for (let r = 0; r < BRICK_ROWS && !collided; r++) {
        for (let c = 0; c < BRICK_COLS && !collided; c++) {
          if (!bricks[r][c].alive) continue;
          const { x: bx, y: by } = brickRect(r, c);
          const oL = (ballX + BALL_R) - bx;
          const oR = (bx + BRICK_W) - (ballX - BALL_R);
          const oT = (ballY + BALL_R) - by;
          const oB = (by + BRICK_H) - (ballY - BALL_R);
          if (oL > 0 && oR > 0 && oT > 0 && oB > 0) {
            bricks[r][c].alive = false;
            collided = true;
            score += 10;
            emit.score(score);
            // Bounce off the shallowest-overlap side and push ball clear
            const minO = Math.min(oL, oR, oT, oB);
            if (minO === oL)      { ballVx = -Math.abs(ballVx); ballX = bx - BALL_R; }
            else if (minO === oR) { ballVx =  Math.abs(ballVx); ballX = bx + BRICK_W + BALL_R; }
            else if (minO === oT) { ballVy = -Math.abs(ballVy); ballY = by - BALL_R; }
            else                  { ballVy =  Math.abs(ballVy); ballY = by + BRICK_H + BALL_R; }
          }
        }
      }

      // Check level clear
      if (collided) {
        const remaining = bricks.flat().filter(b => b.alive).length;
        if (remaining === 0) {
          score += 500;
          emit.score(score);
          level++;
          if (level > LEVELS.length) {
            over = true;
            cbRef.current.onGameOver();
          } else {
            emit.level(level);
            bricks = makeBricks(level);
            resetBall();
          }
        }
      }
    }

    // ── Draw ──────────────────────────────────────────────────────────────────
    function draw() {
      const k = scaleRef.current;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.fillStyle = '#080812';
      ctx.fillRect(0, 0, W, H);

      // Bricks
      for (let r = 0; r < BRICK_ROWS; r++) {
        for (let c = 0; c < BRICK_COLS; c++) {
          if (!bricks[r][c].alive) continue;
          const { x: bx, y: by } = brickRect(r, c);
          const color = bricks[r][c].color;
          // Fill
          ctx.fillStyle = color;
          ctx.fillRect(bx, by, BRICK_W, BRICK_H);
          // Top highlight
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          ctx.fillRect(bx + 2, by + 2, BRICK_W - 4, 3);
          // Glow border
          ctx.globalAlpha = 0.35;
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.strokeRect(bx - 1, by - 1, BRICK_W + 2, BRICK_H + 2);
          ctx.globalAlpha = 1;
        }
      }

      // Paddle
      const px = paddleX - PADDLE_W / 2;
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(px, PADDLE_Y, PADDLE_W, PADDLE_H);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(px + 2, PADDLE_Y + 2, PADDLE_W - 4, 3);

      // Ball
      ctx.beginPath();
      ctx.arc(ballX, ballY, BALL_R, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      // Ball glow
      ctx.beginPath();
      ctx.arc(ballX, ballY, BALL_R + 3, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Pause overlay
      if (pausedRef.current && !over) {
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#ffe000';
        ctx.font = 'bold 16px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('PAUSA', W / 2, H / 2);
      }
    }

    // ── Main loop ─────────────────────────────────────────────────────────────
    function loop() {
      if (!pausedRef.current && !over) update();
      draw();
      if (!over) rafId = requestAnimationFrame(loop);
    }

    // ── Key handlers ──────────────────────────────────────────────────────────
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft')  { keys.left  = true; e.preventDefault(); }
      if (e.key === 'ArrowRight') { keys.right = true; e.preventDefault(); }
    }
    function handleKeyUp(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft')  keys.left  = false;
      if (e.key === 'ArrowRight') keys.right = false;
    }

    // Initial HUD sync + first ball spawn
    emit.score(0);
    emit.lives(3);
    emit.level(1);
    spawnBall();

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    rafId = requestAnimationFrame(loop);
    redrawRef.current = draw;

    return () => {
      redrawRef.current = () => {};
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <canvas
        ref={canvasRef}
        width={cssW}
        height={cssH}
        style={{ display: 'block', width: cssW, height: cssH }}
      />
    </div>
  );
}

export default memo(BloqueBusterGame);
