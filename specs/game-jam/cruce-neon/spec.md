# SPEC — Juego: CRUCE NEÓN

> **Estado:** Borrador
> **Depende de:** SPEC 06
> **Fecha:** 2026-12-19
> **Objetivo:** Implementar CRUCE NEÓN, un Frogger neón en Canvas 2D donde la rana cruza 5 carriles de autopista de luz y 5 de río de plasma para ocupar 5 bases, con 3 vidas, tiempo por rana y niveles que aceleran.

---

## Alcance

**Incluido:**

- Componente `components/games/CruceNeonGame.tsx` (`'use client'`) con Canvas 2D y la interfaz `GameProps`.
- Canvas de 480 × 448 px: 15 columnas × 13 filas de 32 px de juego, más una franja de 32 px abajo para la barra de tiempo.
- Distribución de filas (0 = arriba):
  - Fila 0: muro con 5 bahías (bases) en las columnas 1, 4, 7, 10 y 13.
  - Filas 1–5: río de plasma (plataformas).
  - Fila 6: mediana segura.
  - Filas 7–11: autopista de luz (vehículos).
  - Fila 12: salida segura.
  - Franja y = 416–448: barra de tiempo.
- Movimiento por saltos de 1 celda con `ArrowUp/Down/Left/Right` y `W/A/S/D`. Se ignora `e.repeat` y hay 100 ms de enfriamiento.
- `preventDefault()` en `ArrowUp`, `ArrowDown`, `ArrowLeft` y `ArrowRight`.
- Carriles con envoltura circular, dirección alterna y velocidades según la tabla de carriles.
- Arrastre de la rana por las plataformas del río y muerte si sale del canvas.
- Cápsulas sumergibles en la fila 4 (desde nivel 2) y en la fila 2 (desde nivel 3).
- Temporizador por rana: `max(20, 32 − 2·nivel)` segundos.
- Puntuación por avance, por base, bonus de tiempo, chip de datos y nivel completado.
- 3 vidas, vida extra única a los 10 000 pts, animación de muerte de 700 ms y game-over.
- Niveles: suben al ocupar las 5 bases. Multiplicador `min(2.2, 1 + 0.15·(nivel−1))`. Banner "NIVEL N" de 1,5 s.
- Respeto al prop `paused`: no avanza la simulación ni el tiempo.
- Registro en `components/GamePlayer.tsx` con `dynamic()` y condicional `id === 'cruce-neon'`, incluida la exclusión del simulador de puntuación falsa.
- Fila nueva en la tabla `games` de Supabase.
- Clase `.cover-cruce-neon` en `app/globals.css`.

**Fuera de alcance (para specs futuros):**

- Cocodrilos, serpientes en la mediana, "rana dama" y otros enemigos del Frogger original.
- Efectos de sonido y música.
- Controles táctiles o swipe para móvil.
- Pantalla de inicio o "¡LISTO!" previa a la partida.
- HUD propio dentro del canvas (score, vidas y nivel los muestra `GamePlayer`).
- Retirar u ocultar la fila `ranaria` del catálogo (lo decide el usuario aparte).
- Modo a dos jugadores.

---

## Modelo de datos

### Fila en tabla `games`

```sql
INSERT INTO games (id, title, short, long, cat, cover, color, best, plays)
VALUES (
  'cruce-neon',
  'CRUCE NEÓN',
  'Cruza autopistas de luz y ríos de plasma.',
  'Una rana de luz debe atravesar cinco carriles de tráfico a toda velocidad y un río de plasma donde solo las barras a la deriva la mantienen a salvo. Ocupa las cinco bases antes de que se agote el tiempo: cada nivel todo corre más rápido.',
  'ARCADE',
  'cover-cruce-neon',
  'magenta',
  0,
  '0 partidas'
);
```

`short` tiene 41 caracteres (menos de 60). `color` usa el token `'magenta'` de `lib/types.ts`, igual que el seed del SPEC 06 y lo que espera `components/Library.tsx`.

### Interfaz del componente (GameProps)

Verificada en `components/GamePlayer.tsx`:

```ts
interface GameProps {
  paused: boolean;
  onScoreChange: (n: number) => void;
  onLivesChange: (n: number) => void;
  onLevelChange: (n: number) => void;
  onGameOver: () => void;
}
```

### Estado interno del juego (en `useRef`)

```ts
type Phase = 'playing' | 'dying' | 'levelClear' | 'over';
type LaneKind = 'road' | 'river';

interface LaneObj {
  x: number;          // borde izquierdo en px (puede ser negativo o > 480 mientras envuelve)
  w: number;          // ancho en px = len * CELL
  sinkPhase: number;  // desfase en s del ciclo de inmersión (solo cápsulas)
}

interface Lane {
  row: number;        // 1–5 río, 7–11 autopista
  kind: LaneKind;
  dir: 1 | -1;        // 1 = derecha, -1 = izquierda
  baseSpeed: number;  // px/s en nivel 1
  len: number;        // celdas por objeto
  count: number;      // objetos en el carril
  sinks: boolean;     // true si las cápsulas se sumergen en el nivel actual
  color: string;
  objs: LaneObj[];
}

interface Particle { x: number; y: number; vx: number; vy: number; life: number; }

interface GameState {
  frog: { x: number; row: number; hopT: number }; // x en px (borde izq.), row 0–12, hopT = ms restantes de animación/enfriamiento
  lanes: Lane[];
  bases: boolean[];             // 5 posiciones; true = ocupada
  chip: { base: number; t: number } | null; // bahía con chip y segundos restantes visibles
  chipCooldown: number;         // s hasta el próximo chip
  timeLeft: number;             // s restantes de la rana actual
  timeMax: number;              // s por rana en el nivel actual
  minRow: number;               // fila más alta (menor índice) alcanzada en este intento
  score: number;
  lives: number;
  level: number;
  extraLifeGiven: boolean;
  phase: Phase;
  phaseT: number;               // ms restantes de 'dying' o 'levelClear'
  clock: number;                // s de juego acumulados (para inmersión y ondas)
  particles: Particle[];
  lastTime: number;             // timestamp del último frame
}
```

**Constantes:**

| Constante | Valor |
|---|---|
| `CELL` | 32 px |
| `COLS` × `ROWS` | 15 × 13 |
| Canvas | 480 × 448 px |
| `START_COL`, `START_ROW` | 7, 12 (x inicial = 224 px) |
| `BASE_COLS` | `[1, 4, 7, 10, 13]` |
| `BASE_TOLERANCE` | ±18 px entre el centro de la rana y el centro de la bahía |
| `HOP_MS` | 100 |
| `DEATH_MS` | 700 |
| `LEVEL_BANNER_MS` | 1500 |
| `LIVES_START` | 3 |
| `EXTRA_LIFE_AT` | 10 000 pts (una vez) |
| `MAX_DT` | 0,05 s (evita saltos tras un frame lento) |
| Hitbox de la rana | inset 6 px por lado (20 × 20 px) |
| Hitbox de un vehículo | inset 2 px horizontal |

**Tabla de carriles (nivel 1):**

| Fila | Tipo | Objeto | Dir | `len` | `count` | `baseSpeed` (px/s) | Color |
|---|---|---|---|---|---|---|---|
| 11 | road | Moto de luz | ← | 1 | 3 (4 desde N4) | 60 | `#00f5ff` |
| 10 | road | Coche pulso | → | 1 | 3 | 50 | `#f5ff00` |
| 9 | road | Bólido | ← | 1 | 2 (3 desde N4) | 110 | `#ffffff` halo cian |
| 8 | road | Deslizador | → | 1 | 3 | 70 | `#00ff88` |
| 7 | road | Camión de luz | ← | 2 | 2 | 45 | `#00f5ff` |
| 5 | river | Barra de plasma corta | → | 3 | 3 | 40 | `#00f5ff` |
| 4 | river | Cápsulas (trío) | ← | 3 | 3 | 55 | `#00ff88` (se sumerge desde N2) |
| 3 | river | Barra de plasma larga | → | 5 | 2 | 75 | `#00f5ff` |
| 2 | river | Cápsulas (dúo) | ← | 2 | 4 | 60 | `#00ff88` (se sumerge desde N3) |
| 1 | river | Barra de plasma media | → | 4 | 3 | 50 | `#00f5ff` |

**Reglas de carril:**

- Velocidad efectiva: `baseSpeed · mult(nivel)`, con `mult = min(2.2, 1 + 0.15·(nivel − 1))`.
- Longitud circular del carril: `L = 480 + len·CELL`. Los objetos se reparten con espaciado `L / count`. Cuando un objeto sale entero por un borde, reaparece por el opuesto conservando el espaciado. El espaciado no cambia con el nivel; solo cambia la velocidad.
- En el nivel 4 se reconstruyen las filas 9 y 11 con el `count` aumentado.
- **Ciclo de inmersión** (cápsulas con `sinks = true`): periodo de 5 s, con 3,2 s visible y sólida, 0,6 s parpadeando pero todavía sólida, y 1,2 s sumergida (no sostiene, se ve al 15 % de opacidad). Cada grupo usa `sinkPhase = i · 1.7 s` para que no se hundan todos a la vez.

**Reglas de la rana:**

- Salto vertical: `row ± 1`, limitado a 0–12. En las filas 6 y 12 y en la autopista (7–11) la X se ajusta a la columna más cercana: `x = round(x / CELL) · CELL`.
- Salto lateral: `x ± 32`. Se ignora si el centro resultante (`x + 16`) queda fuera de [0, 480].
- En el río, si está sobre una plataforma: `x += speed · dir · dt`. Si el centro sale de [0, 480], muere.

**Colisiones (se evalúan cada frame en fase `playing`):**

| Zona | Condición de muerte |
|---|---|
| Autopista (7–11) | Solapamiento del rectángulo `[x+6, x+26]` de la rana con `[obj.x+2, obj.x+obj.w−2]` de algún vehículo de su fila |
| Río (1–5) | El centro `x+16` no cae dentro de `[obj.x, obj.x+obj.w]` de ninguna plataforma sólida de su fila |
| Río (1–5) | Centro arrastrado fuera de [0, 480] |
| Bases (fila 0) | El centro no está a ±18 px del centro de una bahía, o la bahía ya está ocupada |
| Cualquiera | `timeLeft ≤ 0` |

**Puntuación:**

| Evento | Puntos |
|---|---|
| Saltar a una fila `row < minRow` (filas 1–11) | +10, y `minRow = row` |
| Llegar a una bahía libre | +50 + 10 · `floor(timeLeft)` |
| La bahía tenía el chip activo | +200 adicionales |
| Quinta base ocupada | +1000 |

- **Chip de datos:** `chipCooldown` empieza en 7 s. Al llegar a 0 aparece en una bahía libre aleatoria durante 4 s y el cooldown vuelve a 7 s. No aparece si quedan 0 bahías libres.
- **Vida extra:** cuando `score ≥ 10000` y `!extraLifeGiven` → `lives++`, `extraLifeGiven = true`, `onLivesChange(lives)`.

**Secuencias de fase:**

- **Llegada a base:** se marca la bahía, se suma la puntuación y la rana reaparece en la salida (`minRow = 12`, `timeLeft = timeMax`). Si las 5 bases están ocupadas → fase `levelClear`.
- **`dying`:** `lives--` y `onLivesChange(lives)` al instante. Se generan 16 partículas magenta. Los carriles siguen moviéndose y se ignora la entrada durante 700 ms. Al terminar: si `lives > 0` reaparece en la salida con el tiempo al máximo; si `lives === 0` → fase `over`, `onGameOver()` y se detiene el loop.
- **`levelClear`:** +1000, `level++`, `onLevelChange(level)`. Se vacían las bases, se recalculan `timeMax`, `mult` y `sinks`, y se reconstruyen los carriles si toca. La rana se oculta y el banner "NIVEL N" se muestra 1,5 s; después la rana reaparece en la salida.

---

## Plan de implementación

1. **Catálogo:** añadir `.cover-cruce-neon` en `app/globals.css` junto a `.cover-rana` (~línea 511). Fondo en degradado `#1a0030 → #0a0a18`, franjas horizontales cian translúcidas (carriles) y un punto magenta con `drop-shadow` (rana). Ejecutar el INSERT en Supabase. Verificar: el juego aparece en `/games` con su portada, y `/games/cruce-neon/play` muestra todavía la arena simulada.
2. **Esqueleto y registro:** crear `components/games/CruceNeonGame.tsx` con un canvas de 480 × 448 que dibuja el fondo estático (aceras, autopista, río, muro con 5 bahías y franja de tiempo vacía) y llama al montar a `onLivesChange(3)`, `onScoreChange(0)` y `onLevelChange(1)`. En `GamePlayer.tsx`: `dynamic()` con `{ ssr: false }`, `const isCruceNeon = id === 'cruce-neon'`, nodo JSX con `key={restartKey}` y los 5 props, y **añadir `isCruceNeon` a las condiciones y dependencias de los dos `useEffect` del simulador** (líneas 43–52). Verificar: el canvas se ve y la puntuación no sube sola.
3. **Carriles en movimiento:** construir `lanes` desde la tabla, loop con `requestAnimationFrame`, `dt` limitado a `MAX_DT`, envoltura circular y render de vehículos y plataformas. Pausa: con `paused` no se avanza `dt` y se reinicia `lastTime`. Verificar: los 10 carriles se mueven en sus direcciones y se congelan con PAUSA.
4. **Rana y controles:** estado `frog`, listener `keydown` en `window` (flechas y WASD, `preventDefault` en flechas, ignorar `e.repeat`, enfriamiento `HOP_MS`), límites de pantalla, ajuste a columna en tierra y animación de salto. Limpiar el listener y `cancelAnimationFrame` al desmontar. Verificar: la rana recorre todo el tablero sin colisiones y la página no hace scroll.
5. **Autopista, vidas y game-over:** colisión con vehículos, fase `dying` con partículas, reaparición y game-over con `onGameOver()` al llegar a 0 vidas. Verificar: tres atropellos terminan la partida y aparece el modal FIN DEL JUEGO.
6. **Río de plasma:** soporte por plataforma, arrastre, muerte por plasma y por salir del canvas, y ciclo de inmersión de las cápsulas (inactivo en nivel 1). Verificar: se puede cruzar el río montado en las barras y caer al plasma quita una vida.
7. **Bases, tiempo y puntuación:** entrada en bahías con tolerancia, muerte por muro o bahía ocupada, temporizador con barra de colores, puntos por avance, base y bonus de tiempo, y `onScoreChange` en cada cambio. Verificar: el HUD suma +10 por fila nueva y +50 + bonus por base, y el tiempo agotado quita una vida.
8. **Niveles:** fase `levelClear`, +1000, `onLevelChange`, multiplicador, `timeMax`, activación de inmersión (N2 fila 4, N3 fila 2), vehículos extra en N4 y banner. Verificar: al ocupar 5 bases el nivel pasa a 02 en el HUD y todo acelera.
9. **Chip de datos y vida extra:** aparición y caducidad del chip, +200 al entrar en su bahía y vida extra a los 10 000 pts. Verificar a mano con una partida larga.
10. **Prueba de partida completa:** jugar hasta el game-over, guardar la puntuación desde el modal y comprobar que aparece en `/hall-of-fame` bajo CRUCE NEÓN. Probar JUGAR DE NUEVO (reinicio por `restartKey`).
11. `npm run lint` y `npm run build` sin errores.

---

## Criterios de aceptación

- [ ] El juego carga en `/games/cruce-neon/play` sin errores en la consola.
- [ ] El HUD arranca en Puntuación 0, Vidas ♥ ♥ ♥ y Nivel 01, y la puntuación no sube sola (simulador desactivado).
- [ ] Cada pulsación de flecha o WASD mueve la rana exactamente 1 celda; mantener la tecla pulsada no encadena saltos.
- [ ] Pulsar flechas durante la partida no hace scroll de la página.
- [ ] La rana no puede salir del canvas saltando.
- [ ] Los 10 carriles se mueven en la dirección indicada en la tabla y los objetos reaparecen por el borde opuesto.
- [ ] Tocar un vehículo quita 1 vida y la rana reaparece en la columna 7 de la fila 12 tras la animación.
- [ ] Sobre una plataforma del río la rana se desplaza con ella.
- [ ] Caer al plasma, o ser arrastrada fuera del canvas, quita 1 vida.
- [ ] Desde el nivel 2 las cápsulas de la fila 4 parpadean y se hunden; sobre una cápsula hundida la rana muere.
- [ ] Saltar a una fila nueva suma exactamente 10 pts; volver a una fila ya alcanzada no suma.
- [ ] Llegar a una bahía libre suma 50 + 10 × segundos enteros restantes y deja la base marcada.
- [ ] Saltar al muro o a una bahía ocupada quita 1 vida.
- [ ] Si la barra de tiempo llega a 0, se pierde 1 vida.
- [ ] Entrar en una bahía con el chip activo suma 200 pts adicionales.
- [ ] Ocupar las 5 bases suma 1000 pts, sube el nivel en el HUD, vacía las bases y aumenta la velocidad de los carriles.
- [ ] El tiempo por rana es 30 s en el nivel 1 y 28 s en el nivel 2.
- [ ] Al alcanzar 10 000 pts se gana 1 vida, una sola vez por partida.
- [ ] Con 0 vidas aparece el modal FIN DEL JUEGO y la puntuación se puede guardar.
- [ ] Con PAUSA activa los carriles, el tiempo y la rana se congelan; al reanudar no hay salto de posición.
- [ ] JUGAR DE NUEVO reinicia la partida desde cero.
- [ ] El juego aparece en `/games` con la portada `.cover-cruce-neon`.
- [ ] La puntuación guardada aparece en `/hall-of-fame` bajo la pestaña CRUCE NEÓN.
- [ ] `npm run lint` pasa sin errores nuevos.
- [ ] `npm run build` completa sin errores de TypeScript.

---

## Decisiones tomadas y descartadas

| Decisión | Elegida | Descartada | Motivo |
|---|---|---|---|
| Id del juego | `cruce-neon` (nuevo) | Reutilizar `ranaria` del seed | El usuario pidió `cruce-neon` explícitamente. `ranaria` queda como placeholder; retirarlo o no es decisión del usuario (**decisión propia, revisar**) |
| Callback de score | `onScoreChange` | `onScore` (lo pedía el prompt) | `GamePlayer.tsx` solo pasa `onScoreChange`, `onLivesChange`, `onLevelChange` y `onGameOver` |
| Campo `color` | Token `'magenta'` | Hex `#ff006e` (como hizo el SPEC 09) | `lib/types.ts` define tokens, el seed del SPEC 06 los usa y `Library.tsx` compara con `'magenta'` |
| Tamaño del canvas | 480 × 448 (15 × 13 celdas de 32 px + franja de tiempo) | 480 × 480 | 13 filas es la estructura clásica (1 base + 5 río + 1 mediana + 5 autopista + 1 salida); la franja inferior aloja la barra de tiempo (**decisión propia**) |
| Vidas | 3 | 1 (como Serpiente), 5 | El cruce castiga mucho los errores; 3 es el valor por defecto de `GamePlayer` |
| Movimiento | Saltos discretos por celda, X continua en el río | Movimiento libre continuo | Fiel al original y simple de colisionar |
| Alineación | Ajustar X a la columna al pisar tierra | Mantener X libre siempre | Evita colisiones ambiguas con vehículos alineados a la rejilla (**decisión propia**) |
| Puntos por avance | Solo filas nuevas por intento | Cada salto hacia arriba | Evita farmear yendo y volviendo |
| Progresión | Solo sube la velocidad, el espaciado es fijo | Generar huecos aleatorios | Garantiza que todos los niveles sean cruzables |
| Tope de dificultad | ×2,2 desde el nivel 9, 20 s de tiempo | Crecimiento ilimitado | Por encima de ×2,2 los huecos del río son injugables (**decisión propia**) |
| Inmersión de cápsulas | Desde N2 (fila 4) y N3 (fila 2), con 0,6 s de aviso | Desde el nivel 1, o sin aviso | Introduce la amenaza de forma gradual y justa |
| Chip de datos | Incluido (+200, 4 s cada 7 s) | Omitirlo | Es barato y da recorrido al Hall of Fame (**decisión propia**) |
| Vida extra | Una vez a los 10 000 pts | Cada 10 000, o nunca | Recompensa sin inflar las partidas |
| Game-over | Tras la animación de muerte (700 ms) | Inmediato | El jugador ve qué lo mató |
| Enemigos extra (cocodrilos, serpiente) | Fuera de alcance | Incluirlos | Mantiene el esfuerzo bajo; candidatos a un spec futuro |

---

## Riesgos identificados

| Riesgo | Mitigación |
|---|---|
| Las flechas hacen scroll de la página | `e.preventDefault()` en `keydown` para `ArrowUp`, `ArrowDown`, `ArrowLeft` y `ArrowRight` |
| El simulador de `GamePlayer` suma puntos falsos si no se excluye el id | Añadir `isCruceNeon` a las condiciones y arrays de dependencias de los dos `useEffect` (líneas 43–52) |
| Dos Frogger en el catálogo (`ranaria` y `cruce-neon`) | Se avisa al usuario. Este spec no toca la fila `ranaria` |
| Salto de `dt` al volver de pestaña inactiva o de pausa | `dt` limitado a 0,05 s y `lastTime` reiniciado mientras `paused` |
| Callbacks obsoletos en el closure del loop | Patrón `callbacksRef` actualizado en cada render, como en `SerpienteGame.tsx` |
| `shadowBlur` masivo baja los FPS | `shadowBlur` solo en la rana, las bases y el chip; los vehículos con halo por doble trazo |
| Doble muerte en el mismo frame (vehículo + tiempo) | Las colisiones solo se evalúan en fase `playing`; la primera muerte cambia a `dying` |
| Salto al muro justo en el borde de una bahía | Tolerancia de ±18 px y ajuste de la X al centro de la bahía al ocuparla |
