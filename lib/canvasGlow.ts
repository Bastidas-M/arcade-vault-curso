/**
 * Caché de sprites con brillo (shadowBlur) para canvas 2D.
 *
 * El desenfoque de shadowBlur es lo más caro del dibujo. Cada forma con brillo se pinta
 * una vez en un canvas fuera de pantalla, a la resolución real del dispositivo, y después
 * se copia con drawImage. Con glow === 0 se dibuja directo, sin sprite.
 *
 * Solo para formas cuyo tamaño y color se repiten entre frames (celdas, bloques, balas,
 * bocas destino). No usar con formas que cambian cada frame.
 */

type Ctx = CanvasRenderingContext2D;

const cache = new Map<string, HTMLCanvasElement>();
let cacheScale = 0;

/** Margen (px lógicos) alrededor de la forma para que quepa el desenfoque. */
const marginFor = (glow: number) => Math.ceil(glow * 3) + 2;

/**
 * Copia en (x, y) un sprite de `w × h` px lógicos, pintándolo con `paint` la primera vez.
 * `paint` recibe un contexto ya escalado y con origen en la esquina del sprite.
 * El sprite se guarda a la escala actual del contexto; si la escala cambia, se vacía el caché.
 */
export function drawCachedSprite(
  ctx: Ctx,
  key: string,
  x: number,
  y: number,
  w: number,
  h: number,
  paint: (g: Ctx) => void
): void {
  const k = ctx.getTransform().a;
  if (k !== cacheScale) {
    cache.clear();
    cacheScale = k;
  }
  let sprite = cache.get(key);
  if (!sprite) {
    sprite = document.createElement("canvas");
    sprite.width = Math.ceil(w * k);
    sprite.height = Math.ceil(h * k);
    const g = sprite.getContext("2d");
    if (g) {
      g.setTransform(k, 0, 0, k, 0, 0);
      paint(g);
    }
    cache.set(key, sprite);
  }
  // Si el contexto tiene un brillo activo, el sprite no debe proyectar otra sombra.
  const prevBlur = ctx.shadowBlur;
  if (prevBlur) ctx.shadowBlur = 0;
  ctx.drawImage(sprite, x, y, sprite.width / k, sprite.height / k);
  if (prevBlur) ctx.shadowBlur = prevBlur;
}

/** Rectángulo relleno con brillo. */
export function drawGlowRect(
  ctx: Ctx,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
  glow: number
): void {
  if (glow === 0) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
    return;
  }
  const m = marginFor(glow);
  drawCachedSprite(ctx, `r|${color}|${w}|${h}|${glow}`, x - m, y - m, w + 2 * m, h + 2 * m, (g) => {
    g.fillStyle = color;
    g.shadowColor = color;
    g.shadowBlur = glow;
    g.fillRect(m, m, w, h);
  });
}

/** Círculo relleno con brillo, centrado en (cx, cy). */
export function drawGlowCircle(
  ctx: Ctx,
  color: string,
  cx: number,
  cy: number,
  r: number,
  glow: number
): void {
  if (glow === 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const m = marginFor(glow);
  const side = 2 * r + 2 * m;
  drawCachedSprite(ctx, `c|${color}|${r}|${glow}`, cx - r - m, cy - r - m, side, side, (g) => {
    g.fillStyle = color;
    g.shadowColor = color;
    g.shadowBlur = glow;
    g.beginPath();
    g.arc(m + r, m + r, r, 0, Math.PI * 2);
    g.fill();
  });
}

/** Contorno de rectángulo con brillo. */
export function drawGlowStrokeRect(
  ctx: Ctx,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
  glow: number,
  lineWidth: number = ctx.lineWidth
): void {
  if (glow === 0) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.strokeRect(x, y, w, h);
    return;
  }
  const m = marginFor(glow) + Math.ceil(lineWidth);
  drawCachedSprite(
    ctx,
    `s|${color}|${w}|${h}|${glow}|${lineWidth}`,
    x - m,
    y - m,
    w + 2 * m,
    h + 2 * m,
    (g) => {
      g.strokeStyle = color;
      g.lineWidth = lineWidth;
      g.shadowColor = color;
      g.shadowBlur = glow;
      g.strokeRect(m, m, w, h);
    }
  );
}
