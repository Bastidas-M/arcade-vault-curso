# SPEC — Juego: SEMÁFORO

> **Estado:** Borrador
> **Depende de:** SPEC 06
> **Fecha:** 2026-12-19
> **Objetivo:** Implementar SEMÁFORO, un puzzle en tiempo real en Canvas 2D donde el jugador corta y abre carriles de tráfico y de plasma para que viajeros automáticos lleguen a 5 bases sin reventar ningún carril.

---

## Alcance

**Incluido:**

- Componente `components/games/SemaforoGame.tsx` (`'use client'`) con Canvas 2D y la interfaz `GameProps`.
- Canvas de 480 × 432 px: 15 columnas de 32 px y 9 filas de 48 px.
- Distribución de filas (0 = arriba):
  - Fila 0: 5 bases en las columnas 1, 4, 7, 10 y 13.
  - Filas 1–2: plasma (carriles 6 y 5).
  - Fila 3: mediana.
  - Filas 4–7: autopista (carriles 4 a 1).
  - Fila 8: salida.
- Viajeros automáticos que suben a velocidad constante por la columna de su base.
- Carriles con estado abierto/cortado y medidor de presión.
- Controles: teclas `1`–`6`, `ArrowUp`/`ArrowDown` + `Space`, y clic de ratón. `preventDefault()` en flechas y `Space`.
- Puntuación con racha, 3 vidas, niveles y game-over.
- Respeto al prop `paused`.
- Registro en `components/GamePlayer.tsx` (`id === 'semaforo'`), incluida la exclusión del simulador de puntuación falsa.
- Fila en la tabla `games` y clase `.cover-semaforo` en `app/globals.css`.

**Fuera de alcance (para specs futuros):**

- Viajeros con rutas diagonales o que cambian de columna.
- Vehículos de emergencia que no se pueden cortar.
- Sonido y controles táctiles.

---

## Modelo de datos

### Fila en tabla `games`

```sql
INSERT INTO games (id, title, short, long, cat, cover, color, best, plays)
VALUES (
  'semaforo',
  'SEMÁFORO',
  'Abre y corta carriles para salvar viajeros.',
  'Los viajeros de luz cruzan solos hacia sus bases: tú controlas el cruce. Corta la autopista para detener el tráfico, tiende puentes sobre el río de plasma y vigila la presión de cada carril antes de que reviente.',
  'PUZZLE',
  'cover-semaforo',
  'yellow',
  0,
  '0 partidas'
);
```

### Interfaz del componente (GameProps)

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
type LaneKind = 'road' | 'plasma';

interface Vehicle { x: number; w: number; }

interface Lane {
  id: 1 | 2 | 3 | 4 | 5 | 6;  // 1–4 autopista (de abajo arriba), 5–6 plasma
  row: number;                // fila en pantalla
  kind: LaneKind;
  cut: boolean;               // true = cortado (vehículos intangibles o puente tendido)
  pressure: number;           // 0–1
  forcedOpenT: number;        // s restantes de reapertura forzada tras reventar
  dir: 1 | -1;
  baseSpeed: number;          // px/s en nivel 1 (solo road)
  vehicles: Vehicle[];        // vacío en plasma
}

interface Traveler {
  base: number;               // 0–4
  y: number;                  // px (centro), sube desde la fila 8
  alive: boolean;
}

interface GameState {
  lanes: Lane[];
  travelers: Traveler[];
  baseFill: number[];         // 5 valores de 0 a 2
  selected: number;           // carril seleccionado con las flechas (1–6)
  spawnT: number;             // s hasta el próximo viajero
  streak: number;             // llegadas consecutivas sin perder vida
  pressureSamples: number[];  // presión media muestreada para el bonus de nivel
  score: number;
  lives: number;
  level: number;
  shakeT: number;
  gameOver: boolean;
  lastTime: number;
}
```

**Parámetros (nivel 1):**

| Parámetro | Valor | Progresión por nivel |
|---|---|---|
| Intervalo entre viajeros | 4,0 s | −0,4 s (mín. 1,5 s) |
| Velocidad del viajero | 40 px/s | +4 px/s (máx. 70) |
| Velocidad de los vehículos | carril 1: 60 ←, 2: 80 →, 3: 50 ←, 4: 100 → (px/s) | × `min(2.2, 1 + 0.15·(nivel−1))` |
| Vehículos por carril | 3 (ancho 48 px) | — |
| Llenado de presión (cortado) | autopista 25 %/s, plasma 20 %/s | × (1 + 0.1·(nivel−1)) |
| Vaciado de presión (abierto) | 15 %/s | — |
| Reapertura forzada tras reventar | 2 s | — |

**Reglas:**

- Al alternar un carril se cambia `cut`. Si `forcedOpenT > 0`, el carril no se puede cortar.
- Atropello: el viajero (rombo de 12 px) se solapa con un vehículo de un carril de autopista abierto → muere, `lives--`, `streak = 0`.
- Plasma: el centro del viajero entra en la fila de un carril de plasma no cortado → muere.
- Reventón: `pressure ≥ 1` → `lives--`, `streak = 0`, `pressure = 0`, `cut = false`, `forcedOpenT = 2`, `shakeT = 0.2`.
- Llegada: el viajero alcanza la fila 0 → `baseFill[base]++` y `score += round(100 · min(2, 1 + 0.1·streak))`; después `streak++`.
- Los viajeros solo aparecen en bases con `baseFill < 2` y si no hay otro viajero de esa columna a menos de 96 px de la salida.
- Nivel completo cuando las 5 bases valen 2: +1000, +300 si la presión media del nivel es < 30 %, `level++`, `onLevelChange`, se reinician `baseFill` y presiones.
- Clic: `fila = floor(offsetY / 48)` → se alterna el carril de esa fila, si lo hay.

---

## Plan de implementación

1. Añadir `.cover-semaforo` en `app/globals.css` (franjas de carril sobre fondo oscuro con tres círculos de semáforo amarillo/verde/magenta) y ejecutar el INSERT. Verificar en `/games`.
2. Crear `components/games/SemaforoGame.tsx` con un canvas de 480 × 432 que dibuja el tablero estático e inicializa los callbacks (3, 0, 1). Registrarlo en `GamePlayer.tsx` con `dynamic()`, `isSemaforo`, el nodo JSX con `key={restartKey}` y la exclusión en los dos `useEffect` del simulador.
3. Loop `requestAnimationFrame` con `dt` limitado a 0,05 s y pausa; vehículos en movimiento con envoltura.
4. Controles: teclas 1–6, flechas + `Space` con `preventDefault`, clic y render del estado cortado (hologramas y puente).
5. Presión: llenado, vaciado, medidores, reventón y reapertura forzada.
6. Viajeros: aparición, avance, muertes por atropello y por plasma, vidas y game-over.
7. Bases, racha y puntuación.
8. Niveles y bonus de presión baja.
9. Partida completa con guardado en `/hall-of-fame`.
10. `npm run lint` y `npm run build`.

---

## Criterios de aceptación

- [ ] El juego carga en `/games/semaforo/play` sin errores y la puntuación no sube sola.
- [ ] Las teclas `1`–`6` alternan el carril correspondiente y su semáforo cambia de color.
- [ ] `ArrowUp`/`ArrowDown` mueven la selección y `Space` alterna el carril seleccionado, sin scroll de la página.
- [ ] Un clic sobre una fila de carril lo alterna.
- [ ] En un carril de autopista cortado los vehículos se ven translúcidos y no atropellan.
- [ ] Un carril de plasma cortado muestra un puente y el viajero lo cruza.
- [ ] La presión sube mientras el carril está cortado y baja mientras está abierto.
- [ ] Al llegar al 100 % el carril revienta, se pierde 1 vida y no se puede cortar durante 2 s.
- [ ] Un viajero atropellado o caído al plasma quita 1 vida y reinicia la racha.
- [ ] Cada llegada suma 100 × multiplicador de racha (tope ×2,0).
- [ ] Con las 5 bases a 2/2 se suman 1000 pts y sube el nivel en el HUD.
- [ ] Con 0 vidas aparece el modal FIN DEL JUEGO y el score se guarda en `/hall-of-fame`.
- [ ] PAUSA congela vehículos, viajeros y presión.
- [ ] El juego aparece en `/games` con la portada `.cover-semaforo`.
- [ ] `npm run lint` y `npm run build` pasan sin errores.

---

## Decisiones tomadas y descartadas

| Decisión | Elegida | Descartada | Motivo |
|---|---|---|---|
| Rol del jugador | Controlador del cruce | Avatar que cruza | Ángulo distinto al de las otras dos propuestas (**decisión propia**) |
| Categoría | PUZZLE | ARCADE | La habilidad es planificar y repartir la atención |
| Vehículos en un carril cortado | Intangibles (hologramas) | Frenado físico con cola | Mucho más simple y coherente con "vehículos de luz" (**decisión propia**) |
| Número de carriles | 6 (4 autopista + 2 plasma) | 10 como en Frogger | 10 interruptores son inmanejables |
| Condición de nivel | 2 viajeros por base | 1 por base | 1 por base da niveles de unos 20 s, demasiado cortos |
| Color | yellow | magenta | El amarillo es el estado "cortado"; choca con la sugerencia pendiente `eco` (PUZZLE/yellow) (**revisar**) |

---

## Riesgos identificados

| Riesgo | Mitigación |
|---|---|
| Flechas y `Space` hacen scroll | `preventDefault()` en `ArrowUp`, `ArrowDown` y `Space` |
| Simulador de puntuación falsa activo | Añadir `isSemaforo` a las condiciones y dependencias de los dos `useEffect` de `GamePlayer.tsx` |
| Coordenadas de clic erróneas si el canvas se escala por CSS | Convertir con `getBoundingClientRect()` y la razón `canvas.height / rect.height` |
| Dificultad que escala demasiado rápido | Topes en intervalo (1,5 s), velocidad del viajero (70 px/s) y multiplicador (×2,2) |
| Callbacks obsoletos en el loop | Patrón `callbacksRef`, como en `SerpienteGame.tsx` |
