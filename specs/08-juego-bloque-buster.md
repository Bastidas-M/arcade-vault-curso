# SPEC 08 — Juego: BLOQUE BUSTER

> **Estado:** implementado
> **Depende de:** SPEC 06
> **Fecha:** 2026-12-13
> **Objetivo:** Implementar BLOQUE BUSTER, un Breakout clásico con paleta, pelota y niveles fijos de bloques de neón, usando el slug `bloque-buster` ya existente en la tabla `games`.

---

## Alcance

**Incluido:**

- Componente `components/games/BloqueBusterGame.tsx` con Canvas 2D y la interfaz `GameProps`.
- Campo de juego con paleta horizontal (teclado `← →`) y pelota con física de rebote.
- Bloques de un solo golpe (10 pts c/u) + bonus de 500 pts al completar un nivel.
- 5 niveles fijos con layouts de bloques prediseñados (grilla de colores).
- Progresión: al vaciar el tablero la bola acelera y carga el siguiente nivel.
- 3 vidas: la bola cae por debajo de la paleta → −1 vida; con 0 vidas → game-over.
- Registro en `components/GamePlayer.tsx` con `dynamic()` import y condicional `id === 'bloque-buster'`.
- Respeto al prop `paused`: el loop se detiene mientras `paused === true`.

**Fuera de alcance (para specs futuros):**

- Powerups / items cayendo de bloques.
- Bloques resistentes (multi-golpe) o irrompibles.
- Efectos de sonido.
- Animaciones de explosión al romper bloques.
- Modo multijugador.
- Editor de niveles o generación procedural.

---

## Modelo de datos

### Fila en tabla `games`

La fila ya existe (seed del Spec 06). No se necesita ningún INSERT adicional:

```sql
-- Ya insertado en Spec 06:
-- ('bloque-buster', 'BLOQUE BUSTER', 'Rebota la pelota y destruye muros de neón.',
--  'Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos...',
--  'ARCADE', 'cover-bricks', 'cyan', 28450, '12.4K')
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
  paddle: { x: number; width: number };   // posición centro X y ancho (px)
  ball: { x: number; y: number; vx: number; vy: number; radius: number };
  bricks: Brick[][];                        // filas × columnas; null = destruido
  score: number;
  lives: number;                            // empieza en 3
  level: number;                            // 1–5
  gameOver: boolean;
  keys: { left: boolean; right: boolean };  // estado de teclas activas
}

interface Brick {
  alive: boolean;
  color: string;   // color de neón según fila del nivel
}
```

**Dimensiones del canvas:** 480 × 640 px.

**Paleta:** 80 px de ancho × 12 px de alto, posicionada a 30 px del borde inferior. Velocidad: 5 px/frame.

**Pelota:** radio 7 px. Velocidad inicial: 4 px/frame a 45°. Incremento al pasar de nivel: +0.5 px/frame (máximo 8 px/frame).

**Grilla de bloques:** 10 columnas × 6 filas. Área de bloques: 480 × 180 px, con 10 px de margen superior y 4 px de gap entre bloques.

**Niveles fijos (layout como matriz 6×10 de booleanos `true`/`false`):**

| Nivel | Descripción del patrón |
|-------|------------------------|
| 1     | Grilla completa 6×10 (60 bloques) |
| 2     | Grilla con rombo vacío en el centro (48 bloques) |
| 3     | Franjas alternas: filas 1, 3, 5 llenas; 2, 4, 6 vacías (30 bloques) |
| 4     | Tablero de ajedrez (30 bloques) |
| 5     | Marco exterior + cruz central (40 bloques) |

**Colores de fila (neón):** `#00f0ff`, `#b400ff`, `#ff0090`, `#ff6a00`, `#39ff14`, `#fff700` (fila 0 → 5).

---

## Plan de implementación

1. Crear `components/games/BloqueBusterGame.tsx` con esqueleto vacío (canvas en blanco) que llama a `onGameOver()` al montar, para verificar que el import funciona.
2. Implementar el loop de juego completo:
   - Definir las 5 matrices de nivel y los colores de fila.
   - Lógica de movimiento de paleta con `keydown`/`keyup` en `keys.left` / `keys.right`.
   - Física de la pelota: rebote en paredes laterales y techo (invertir `vx` o `vy`), rebote en paleta (invertir `vy`; ajustar `vx` según el punto de impacto en la paleta), colisión AABB con bloques vivos.
   - Al romper un bloque: `alive = false`, `score += 10`, llamar `onScoreChange`.
   - Al vaciar todos los bloques: `score += 500`, `level++`, llamar `onLevelChange`; cargar siguiente layout y aumentar velocidad; si `level > 5` → game-over (victoria).
   - Al caer la bola: `lives--`, llamar `onLivesChange`; si `lives === 0` → `onGameOver()`; si no, reposicionar bola y paleta al centro.
   - Renderizado Canvas: fondo negro, bloques con color de fila, paleta cyan, pelota blanca, sin HUD propio (GamePlayer ya muestra score/vidas/nivel).
   - Respeto al prop `paused`: el `requestAnimationFrame` no avanza el estado mientras `paused === true`.
3. Registrar en `components/GamePlayer.tsx`: añadir `dynamic()` import con `{ ssr: false }` y nodo JSX condicional `id === 'bloque-buster'` con los cuatro callbacks.
4. Verificar que el juego carga en `/games` → click en BLOQUE BUSTER → pantalla de juego funcional.
5. Probar partida completa: score sube al romper bloques, bonus al completar nivel, lives bajan al caer la bola, game-over al llegar a 0 vidas, score se puede guardar en `/hall-of-fame`.
6. `npm run lint` y `npm run build` sin errores.

---

## Criterios de aceptación

- [ ] El juego carga sin errores en la consola.
- [ ] La paleta se mueve con `←` y `→` sin salirse del canvas.
- [ ] La pelota rebota correctamente en paredes, techo y paleta.
- [ ] La pelota destruye bloques al colisionar con ellos (el bloque desaparece).
- [ ] El score sube 10 pts por bloque roto; el HUD lo refleja en tiempo real.
- [ ] Al vaciar el tablero se suman 500 pts de bonus, se carga el siguiente nivel y la bola acelera.
- [ ] Al caer la bola se pierde 1 vida y el HUD lo refleja.
- [ ] Con 0 vidas se activa el game-over y se puede guardar el score.
- [ ] El loop se pausa/reanuda con el botón PAUSA de GamePlayer (prop `paused`).
- [ ] El score guardado aparece en `/hall-of-fame` bajo la pestaña BLOQUE BUSTER.
- [ ] `npm run lint` pasa sin errores nuevos.
- [ ] `npm run build` completa sin errores de TypeScript.

---

## Decisiones tomadas y descartadas

| Decisión | Elegida | Descartada | Motivo |
|---|---|---|---|
| Controles | Teclado `← →` | Ratón / touch | Consistente con CAÍDA y ROCAS |
| Powerups | Ninguno (Breakout puro) | Powerups estilo Arkanoid | Reduce complejidad; los powerups son un spec futuro |
| Tipos de bloque | Un tipo (1 golpe) | Multi-golpe + irrompibles | MVP limpio; complejidad visual sin valor de jugabilidad inmediato |
| Niveles | 5 layouts fijos | Generación aleatoria | Experiencia diseñada; más trabajo inicial pero mejor sensación de progresión |
| Scoring | 10 pts/bloque + 500 pts bonus nivel | Por posición (Breakout Atari), combos | Simple de entender; el bonus incentiva completar niveles |
| Vidas | 3 vidas | 5 vidas, 1 intento | Estándar arcade; consistente con CAÍDA |
| Fin de partida en nivel 5 | Game-over (victoria) | Loop infinito | El jugador tiene un objetivo claro; el score final tiene sentido |
| SQL INSERT | No necesario | Nuevo INSERT | El slug `bloque-buster` ya existe desde el seed del Spec 06 |
| Clase CSS cover | No necesaria | Nueva clase | `.cover-bricks` ya está definida en `app/globals.css` |

---

## Riesgos identificados

| Riesgo | Mitigación |
|---|---|
| Teclas de flecha hacen scroll en el navegador | Llamar `e.preventDefault()` en `keydown` solo para `ArrowLeft` y `ArrowRight` |
| El ángulo de rebote en la paleta queda fijo y el juego se vuelve predecible | Calcular `vx` proporcional al desplazamiento del punto de impacto respecto al centro de la paleta |
| La bola se queda "atrapada" rebotando en horizontal dentro de los bloques | Corregir la posición de la bola fuera del bloque tras detectar colisión antes de invertir la velocidad |
