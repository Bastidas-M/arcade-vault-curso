# SPEC 09 — Juego: SERPIENTE

> **Estado:** implemetado
> **Depende de:** SPEC 06
> **Fecha:** 2026-12-13
> **Objetivo:** Implementar SERPIENTE, un Snake clásico en Canvas 2D con estética neón donde la serpiente acelera al crecer, usando 1 vida y colisión con paredes.

---

## Alcance

**Incluido:**

- Componente `components/games/SerpienteGame.tsx` con Canvas 2D y la interfaz `GameProps`.
- Tablero 24×24 celdas (480×480 px), movimiento por cuadrícula.
- Controles de dirección: `↑ ↓ ← →` (sin inversión de 180°).
- Comida que aparece aleatoriamente en una celda libre; al comerla la serpiente crece 1 segmento.
- 10 pts por comida; velocidad aumenta 5 ms/tick por cada comida comida (mín. 60 ms).
- Nivel: sube cada 5 comidas; se notifica con `onLevelChange`.
- 1 vida: colisión con pared o con propio cuerpo → `onLivesChange(0)` + `onGameOver()`.
- Respeto al prop `paused`: el tick no avanza mientras `paused === true`.
- Registro en `components/GamePlayer.tsx` con `dynamic()` import y condicional `id === 'serpiente'`.
- Fila nueva en la tabla `games` de Supabase (slug `serpiente` no existe en el seed del Spec 06).
- Clase `.cover-serpiente` en `app/globals.css`.

**Fuera de alcance (para specs futuros):**

- Comida especial / frutas con bonificación distinta.
- Obstáculos o muros internos.
- Wrap-around (atravesar bordes).
- Efectos de sonido.
- Modo multijugador.
- Touch/swipe para móvil.

---

## Modelo de datos

### Fila en tabla `games`

```sql
INSERT INTO games (id, title, short, long, cat, cover, color, best, plays)
VALUES (
  'serpiente',
  'SERPIENTE',
  'Come, crece y no te muerdas la cola.',
  'Una serpiente neón recorre un tablero oscuro buscando comida. Cada bocado la hace crecer y acelerar. Evita las paredes y tu propio cuerpo o la partida termina al instante.',
  'ARCADE',
  'cover-serpiente',
  '#39ff14',
  0,
  '0 partidas'
);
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
  snake: Array<{ x: number; y: number }>;  // segmentos en celdas, cabeza en [0]
  direction: Direction;
  nextDirection: Direction;    // input bufferizado; se aplica al inicio del siguiente tick
  food: { x: number; y: number };
  score: number;
  level: number;               // empieza en 1; sube cada 5 comidas
  foodEaten: number;           // contador global de comidas (para calcular nivel y velocidad)
  tickMs: number;              // intervalo actual entre ticks; inicial 150 ms
  gameOver: boolean;
  lastTickTime: number;        // timestamp del último tick (para el acumulador de tiempo)
}

type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
```

**Dimensiones del canvas:** 480 × 480 px.  
**Tamaño de celda:** 20 px (24 × 24 celdas).  
**Velocidad inicial:** 150 ms/tick.  
**Incremento de velocidad:** −5 ms por comida (mínimo 60 ms).  
**Longitud inicial de la serpiente:** 3 segmentos, posicionados en el centro del tablero.  
**Puntuación:** 10 pts por comida.  
**Nivel:** `Math.floor(foodEaten / 5) + 1`.

---

## Plan de implementación

1. Crear `components/games/SerpienteGame.tsx` con esqueleto vacío (canvas en blanco) que llama a `onGameOver()` al montar, para verificar que el import funciona.
2. Implementar el loop de juego completo:
   - Inicializar la serpiente con 3 segmentos en el centro y una comida en posición aleatoria libre.
   - Loop con `requestAnimationFrame` y acumulador de tiempo: avanzar el estado del juego cada `tickMs` ms.
   - En cada tick: aplicar `nextDirection` → mover cabeza → comprobar colisión con pared y con el cuerpo → si colisión: `onLivesChange(0)` + `onGameOver()` → si come comida: crecer, `score += 10`, `foodEaten++`, recalcular `level` y `tickMs`, llamar `onScoreChange` y `onLevelChange` si subió nivel; si no come: eliminar la cola.
   - Generación de comida: posición aleatoria en celda no ocupada por la serpiente.
   - Keydown: actualizar `nextDirection` respetando que no se puede invertir 180° (p. ej. no pasar de RIGHT a LEFT directamente).
   - Renderizado Canvas: fondo negro, cuadrícula tenue, cabeza con color neón `#39ff14`, cuerpo en `#1a9900`, comida en `#ff6a00` (o círculo de fruta), sin HUD propio.
   - Respeto al prop `paused`: skip del tick mientras `paused === true`.
3. Añadir la clase `.cover-serpiente` en `app/globals.css` junto a las existentes (bloque `.cover-bg`, ~línea 417).
4. Registrar en `components/GamePlayer.tsx`: añadir `dynamic()` import con `{ ssr: false }` y nodo JSX condicional `id === 'serpiente'` con los cuatro callbacks.
5. Ejecutar el SQL de inserción en Supabase y verificar que el juego aparece en `/games`.
6. Probar partida completa: score sube al comer, nivel sube cada 5 comidas, velocidad aumenta, game-over al chocar con pared o cuerpo, score se puede guardar en `/hall-of-fame`.
7. `npm run lint` y `npm run build` sin errores.

---

## Criterios de aceptación

- [ ] El juego carga sin errores en la consola.
- [ ] La serpiente se mueve continuamente en la dirección activa; los controles `↑ ↓ ← →` cambian la dirección sin permitir inversión de 180°.
- [ ] Al comer la comida, la serpiente crece 1 segmento y aparece una nueva comida en celda libre.
- [ ] El score sube 10 pts por comida y el HUD lo refleja en tiempo real.
- [ ] El nivel sube automáticamente cada 5 comidas y el HUD lo refleja.
- [ ] La serpiente acelera visiblemente con cada comida (hasta el límite de 60 ms/tick).
- [ ] Colisión con la pared → game-over inmediato.
- [ ] Colisión con el propio cuerpo → game-over inmediato.
- [ ] El loop se pausa/reanuda con el botón PAUSA de GamePlayer (prop `paused`).
- [ ] El score guardado aparece en `/hall-of-fame` bajo la pestaña SERPIENTE.
- [ ] El juego aparece en el catálogo en `/games` con la portada `.cover-serpiente`.
- [ ] `npm run lint` pasa sin errores nuevos.
- [ ] `npm run build` completa sin errores de TypeScript.

---

## Decisiones tomadas y descartadas

| Decisión | Elegida | Descartada | Motivo |
|---|---|---|---|
| Vidas | 1 vida (clásico) | 3 vidas, tiempo límite | Snake es un juego de habilidad donde morir una vez es el fin natural; más vidas diluyen la tensión |
| Progresión | Velocidad crece con longitud | Niveles fijos, sin progresión | La aceleración constante aumenta la dificultad de forma natural sin necesidad de mapas o eventos externos |
| Visual | Neón minimalista Canvas 2D | Sprites de frutas | Consistente con el resto de juegos; los assets de referencia no son accesibles como imágenes reales |
| Bordes | Colisión con paredes | Wrap-around | Más tenso y coherente con Google Snake; el wrap-around reduce el riesgo y baja la dificultad |
| Movimiento | Cuadrícula discreta (tick) | Suave continuo | Snake grid-based es el estándar; más fácil de calcular colisiones y controles |
| Input | nextDirection bufferizado | Dirección inmediata | Evita que dos teclas rápidas consecutivas causen auto-colisión involuntaria |
| Score | 10 pts/comida | 100 pts, multiplicador por velocidad | Simple de entender; consistente con el sistema del resto de juegos |

---

## Riesgos identificados

| Riesgo | Mitigación |
|---|---|
| Teclas de flecha hacen scroll en el navegador | `e.preventDefault()` en `keydown` solo para `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight` |
| Comida generada encima de la serpiente | Generar todas las celdas libres y escoger una aleatoria; si la serpiente ocupa todo el tablero → victoria |
| La serpiente puede "atravesar" su cuerpo en un frame si el tick es muy rápido | El input bufferizado (`nextDirection`) garantiza que solo se aplica un cambio de dirección por tick |
