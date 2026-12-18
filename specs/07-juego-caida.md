# SPEC 07 — Juego: CAÍDA

> **Estado:** implementado
> **Depende de:** SPEC 06
> **Fecha:** 2026-12-13
> **Objetivo:** Implementar la mecánica real de Tetris (piezas, rotación, líneas, niveles) en el componente `CaidaGame.tsx` y registrarlo en `GamePlayer.tsx`, usando el slug `caida` ya existente en la tabla `games`.

---

## Alcance

**Incluido:**

- Componente `components/games/CaidaGame.tsx` con Canvas 2D y la interfaz `GameProps`.
- Tablero 10×20 celdas, 7 tetrominós estándar (I, O, T, S, Z, J, L) con rotación SRS simplificada.
- Ghost piece (proyección traslúcida en la posición de caída).
- Preview de la siguiente pieza en panel lateral.
- Controles: ←→ mover, ↑ rotar, ↓ soft-drop, Space hard-drop.
- Scoring clásico NES: 1L=40×(nv+1), 2L=100×(nv+1), 3L=300×(nv+1), 4L=1200×(nv+1).
- Niveles: sube cada 10 líneas; velocidad de caída aumenta con el nivel.
- 3 vidas: al desbordarse el tablero se pierde 1 vida y se limpia el tablero; con 0 vidas → game-over.
- Registro en `GamePlayer.tsx` con `dynamic()` import y condicional `id === 'caida'`.
- Respeto al prop `paused`: el loop se detiene mientras `paused === true`.

**Fuera de alcance (para specs futuros):**

- Hold / guardar pieza.
- T-Spin y scoring avanzado (Tetris Guideline).
- Modo multijugador o versus.
- Efectos de sonido.
- Animación de línea al limpiarla (flash).
- Guardado de estadísticas adicionales (líneas, tetrises).

---

## Modelo de datos

### Fila en tabla `games`

La fila ya existe (seed del Spec 06). No se necesita ningún INSERT adicional:

```sql
-- Ya insertado en Spec 06:
-- ('caida', 'CAÍDA', 'Encaja las piezas antes de que el techo te aplaste.',
--  'Piezas geométricas descienden desde la oscuridad...', 'PUZZLE', 'cover-tetro', 'magenta', ...)
```

### Interfaz del componente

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
interface GameState {
  board: number[][];          // 20 filas × 10 columnas; 0 = vacío, 1-7 = color del tetrominó
  current: Piece;             // pieza activa
  next: PieceType;            // tipo de la siguiente pieza
  score: number;
  lines: number;              // líneas acumuladas (para calcular nivel)
  level: number;
  lives: number;              // empieza en 3
  gameOver: boolean;
}

interface Piece {
  type: PieceType;            // 'I'|'O'|'T'|'S'|'Z'|'J'|'L'
  x: number;                  // columna de origen (0-9)
  y: number;                  // fila de origen (0-19)
  rotation: number;           // 0-3
}

type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
```

**Velocidad de caída por nivel:**

| Nivel | Intervalo (ms) |
|-------|---------------|
| 0     | 800           |
| 1     | 720           |
| 2     | 630           |
| …     | −65 ms/nivel  |
| 9+    | 100 (mínimo)  |

---

## Plan de implementación

1. Crear `components/games/CaidaGame.tsx` con esqueleto vacío (canvas en blanco) que llama a `onGameOver()` al montar, para verificar que el import funciona.
2. Implementar el loop de juego completo:
   - Definir matrices de tetrominós y colores.
   - Lógica de colisión, rotación SRS simplificada (wall kicks básicos), bloqueo de pieza.
   - Limpieza de líneas y cálculo de score/nivel/vidas.
   - Renderizado Canvas: tablero, ghost piece, pieza activa, panel de preview.
   - Manejo de teclas (keydown) y respeto al prop `paused`.
3. Registrar en `components/GamePlayer.tsx`: añadir `dynamic()` import y nodo JSX condicional `id === 'caida'` con los cuatro callbacks.
4. Verificar que el juego carga en `/games` → click en CAÍDA → pantalla de juego funcional.
5. Probar partida completa: score sube al limpiar líneas, nivel sube cada 10 líneas, vidas bajan al desbordarse, game-over al llegar a 0 vidas, score se puede guardar.
6. `npm run lint` y `npm run build` sin errores.

---

## Criterios de aceptación

- [ ] El juego carga en la pantalla de juego sin errores en consola.
- [ ] Las 7 piezas aparecen y rotan correctamente.
- [ ] La ghost piece muestra la posición de caída.
- [ ] El panel lateral muestra la siguiente pieza.
- [ ] Space ejecuta hard-drop instantáneo a la posición ghost.
- [ ] Al completar 1/2/3/4 líneas el score sube con el multiplicador NES correcto.
- [ ] El nivel sube automáticamente cada 10 líneas y el HUD lo refleja.
- [ ] Al desbordarse el tablero, se pierde 1 vida, el HUD la refleja y el tablero se limpia.
- [ ] Con 0 vidas se activa el game-over y se puede guardar el score.
- [ ] El loop se pausa/reanuda con el botón PAUSA de GamePlayer (prop `paused`).
- [ ] El score guardado aparece en `/hall-of-fame` bajo la pestaña CAÍDA.
- [ ] `npm run lint` pasa sin errores nuevos.
- [ ] `npm run build` completa sin errores de TypeScript.

---

## Decisiones tomadas y descartadas

| Decisión | Elegida | Descartada | Motivo |
|---|---|---|---|
| Renderizado | Canvas 2D | CSS Grid, SVG | Consistente con RocasGame; mayor control sobre animaciones y colisiones |
| Controles | Flechas + Space hard-drop | WASD, solo flechas | Estándar de Tetris; Space acelera el gameplay sin perder precisión |
| Scoring | NES clásico (multiplicador de nivel) | Scoring moderno Guideline, 100pts fijo | Equilibrio entre fidelidad al original y simplicidad de implementación |
| Vidas | 3 vidas (desbordamiento = -1 vida) | Sin vidas (1 partida), 1 vida | Encaja con el HUD de GamePlayer (que ya muestra corazones); es más arcade |
| Siguiente pieza | Preview sí | Sin preview | Mejora la jugabilidad sin coste de implementación significativo |
| Hold piece | Fuera de alcance | Incluida | Añade complejidad de estado; mejor en un spec dedicado |
| SQL INSERT | No necesario | Nuevo INSERT | El slug 'caida' ya existe en la tabla games desde el seed del Spec 06 |
| Clase CSS cover | No necesaria | Nueva clase | `.cover-tetro` ya está definida en `app/globals.css` |

---

## Riesgos identificados

| Riesgo | Mitigación |
|---|---|
| Teclas de flecha hacen scroll en el navegador mientras se juega | Llamar `e.preventDefault()` en el `keydown` handler solo para las teclas relevantes |
| El loop de `setInterval` para la gravedad y `requestAnimationFrame` para el render pueden desincronizarse | Usar un único `requestAnimationFrame` con acumulador de tiempo (`delta`) para manejar tanto el render como la gravedad |
| Wall kicks incorrectos provocan que ciertas rotaciones no funcionen cerca de los bordes | Implementar los 5 wall kicks básicos del SRS para todos los tetrominós excepto I; testear rotación en esquinas |
