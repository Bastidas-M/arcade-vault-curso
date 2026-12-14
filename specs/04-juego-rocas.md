# SPEC 04 — Juego ROCAS (Asteroides)

> **Estado:** aprobado
> **Depende de:** SPEC 01 (mvp-visual)
> **Fecha:** 2026-12-13
> **Objetivo:** Implementar la lógica real del juego ROCAS con Canvas 2D dentro del `GamePlayer` existente, reemplazando el mock genérico solo cuando `id === 'rocas'`.

---

## Alcance

**Incluido:**

- Nuevo componente `components/games/RocasGame.tsx`: lógica Canvas 2D completa del juego de asteroides
- Nave triangular con rotación (←→), empuje (↑) y disparo (Espacio)
- Asteroides en 3 tamaños: grande → 2 medianos → 2 pequeños → desaparecen
- OVNIs: enemigo adicional que aparece cada N segundos a partir del nivel 2, dispara hacia la nave
- Controles táctiles en pantalla (4 botones: girar izq, girar der, empuje, disparo) para mobile
- Comunicación de estado al `GamePlayer` padre vía callbacks: `onScoreChange`, `onLivesChange`, `onLevelChange`, `onGameOver`
- Modificación de `GamePlayer.tsx`: cuando `id === 'rocas'`, renderizar `<RocasGame>` en lugar del bloque `.game-arena`
- El HUD (puntaje, vidas, nivel, pausa, modal de game over) permanece en `GamePlayer` sin cambios
- El guardado de puntaje en `localStorage` bajo la clave `av_scores` permanece en `GamePlayer` sin cambios

**Fuera de alcance (para specs futuros):**

- Implementar juegos reales para los demás `id` (bloque-buster, caida, serpentina, etc.)
- Efectos de sonido
- High scores locales propios del juego (distintos al `av_scores` de la plataforma)
- Pantalla de pausa con menú (la pausa ya la gestiona `GamePlayer`)
- Escudos / power-ups
- Tabla de récords en tiempo real con otros jugadores

---

## Modelo de datos

Estructuras internas de `RocasGame` (estado local React, no persiste):

```typescript
interface Vec2 { x: number; y: number; }

interface Ship {
  pos: Vec2;
  vel: Vec2;
  angle: number;      // radianes; 0 = apunta arriba
  thrusting: boolean;
  invincible: number; // frames restantes de parpadeo tras perder vida
}

interface Bullet {
  pos: Vec2;
  vel: Vec2;
  life: number;       // frames hasta expirar
}

interface Rock {
  pos: Vec2;
  vel: Vec2;
  radius: number;     // 48 | 24 | 12 px
  angle: number;
  spin: number;       // radianes/frame
}

interface Ufo {
  pos: Vec2;
  vel: Vec2;
  cooldown: number;   // frames hasta próximo disparo
}
```

Puntuación por impacto:
- Roca grande: 100 pts
- Roca mediana: 200 pts
- Roca pequeña: 300 pts
- OVNI: 500 pts

Nivel sube cuando el array de rocas queda vacío y no hay OVNIs. Cada nivel nuevo spawna `3 + nivel` rocas grandes.

---

## Plan de implementación

1. **Crear `components/games/RocasGame.tsx` — esqueleto**
   - Componente `"use client"` con un `<canvas>` que llena el contenedor padre.
   - Props: `paused: boolean`, `onScoreChange(n: number): void`, `onLivesChange(n: number): void`, `onLevelChange(n: number): void`, `onGameOver(): void`.
   - `useRef` para el canvas; `useEffect` que inicia y limpia el game loop con `requestAnimationFrame`.

2. **Implementar física de la nave**
   - Rotación con teclas ←→ (5°/frame), empuje con ↑ (aceleración 0.1 px/frame²), fricción 0.99.
   - Wrap-around de bordes (si sale por un lado aparece por el opuesto).
   - Disparo con Espacio: crea `Bullet` con `life = 60` frames. Máximo 5 balas activas.

3. **Implementar rocas**
   - Spawn inicial: 4 rocas grandes en posiciones aleatorias, alejadas al menos 120 px de la nave.
   - Al ser golpeada: si `radius > 12`, reemplazar por 2 rocas del siguiente tamaño con velocidades divergentes; si `radius === 12`, eliminar.
   - Wrap-around igual que la nave.

4. **Implementar colisiones y puntuación**
   - Bala–roca: distancia < `bullet.radius + rock.radius` (usar 4 px para bala).
   - Nave–roca: distancia < `ship.radius + rock.radius` (usar 12 px para nave). Si colisiona y `invincible === 0`: restar vida, resetear posición de nave, `invincible = 180`.
   - Comunicar cambios vía `onScoreChange`, `onLivesChange`.
   - Cuando `lives` llega a 0: `onGameOver()`.
   - Cuando rocas y OVNIs quedan en 0: `onLevelChange(nivel + 1)`, spawn nuevo wave.

5. **Implementar OVNIs**
   - A partir del nivel 2, un OVNI aparece cada 20 segundos (1200 frames) por un borde aleatorio.
   - Se mueve en línea recta con ligero zigzag, dispara hacia la nave cada 2 s (120 frames).
   - Colisión bala–OVNI y nave–OVNI igual que con rocas.

6. **Implementar controles táctiles**
   - 4 botones `<button>` superpuestos sobre el canvas en posición `absolute` (layout flex, parte inferior).
   - `onPointerDown` / `onPointerUp` actualizan el mismo mapa de teclas que el teclado.
   - Se muestran solo si `window.matchMedia('(pointer: coarse)').matches` al montar.

7. **Integrar en `GamePlayer.tsx`**
   - Importar `RocasGame` con `dynamic(() => import('@/components/games/RocasGame'), { ssr: false })`.
   - En la zona donde hoy está el `<div className="game-arena">`: añadir condición `id === 'rocas'`.
   - Pasar `paused`, `onScoreChange={setScore}`, `onLivesChange={setLives}`, `onLevelChange={setLevel}`, `onGameOver={() => setOver(true)}`.

8. **Renderizado pixel-art**
   - Dibujar con `ctx.strokeStyle` en blanco/amarillo sobre fondo negro.
   - Nave: 3 líneas formando triángulo; cuando `thrusting`, añadir llama trasera.
   - Rocas: polígono irregular generado con semilla fija por objeto (aspecto cóncavo).
   - OVNI: elipse + cabina redondeada encima.
   - Balas: punto de 3×3 px.

---

## Criterios de aceptación

- [ ] Al navegar a Detalle del juego ROCAS y pulsar JUGAR, se renderiza un `<canvas>` en la zona CRT (no el mock de divs)
- [ ] La nave rota con ← y → y acelera con ↑
- [ ] Disparar con Espacio genera un proyectil visible
- [ ] Una bala que toca una roca grande la divide en 2 medianas; una mediana en 2 pequeñas; una pequeña desaparece
- [ ] El puntaje en el HUD sube al destruir rocas (100 / 200 / 300 según tamaño)
- [ ] Chocar con una roca resta una vida en el HUD; tras el impacto la nave parpadea 3 s (invencibilidad)
- [ ] Al llegar a 0 vidas aparece el modal "FIN DEL JUEGO" de `GamePlayer`
- [ ] Al limpiar todas las rocas el contador de nivel sube y aparece una nueva oleada con más rocas
- [ ] A partir del nivel 2 aparece un OVNI que se mueve y dispara
- [ ] Los controles táctiles se muestran en dispositivo con `pointer: coarse` y funcionan igual que el teclado
- [ ] Pulsar PAUSA en el HUD detiene el game loop (la nave y rocas no se mueven)
- [ ] Los demás juegos (bloque-buster, caida, etc.) siguen mostrando el mock genérico sin cambios
- [ ] `npm run lint` pasa sin errores nuevos
- [ ] `npm run build` completa sin errores de TypeScript

---

## Decisiones tomadas y descartadas

| Decisión | Elegida | Descartada | Motivo |
|---|---|---|---|
| Alcance del juego | Solo ROCAS | Refactorizar GamePlayer para todos los juegos | El spec debe tener alcance acotado; otros juegos van en sus propios specs |
| Lógica del juego | Canvas 2D + `requestAnimationFrame` | CSS/div animation (como el mock actual) | El mock no es interactivo; Canvas es el estándar para juegos 2D |
| Comunicación GamePlayer ↔ RocasGame | Callbacks (`onScoreChange`, etc.) | Estado en contexto global | Los datos de partida son efímeros; no justifican un store compartido |
| Carga del componente | `dynamic` con `{ ssr: false }` | Import estático | Canvas usa `window`/`document`; SSR lo rompe |
| Controles táctiles | Botones HTML superpuestos | Canvas pointer events | Los botones HTML son más accesibles y fáciles de estilizar |
| OVNIs | Incluidos desde nivel 2 | Excluidos del MVP | La descripción del juego en `lib/data.ts` los menciona explícitamente |
| Persistencia del puntaje | `localStorage` vía `GamePlayer` existente | Lógica nueva en RocasGame | La plataforma ya tiene ese mecanismo; no duplicar |

---

## Riesgos identificados

| Riesgo | Mitigación |
|---|---|
| `requestAnimationFrame` no para al desmontar el componente | Guardar el id en `useRef` y cancelar en el cleanup del `useEffect` |
| Redimensionar la ventana desencuadra el canvas | Escuchar `resize` y actualizar `canvas.width/height`; reiniciar posiciones si el ratio cambia mucho |
| Colisiones con rocas muy pequeñas pasan desapercibidas | Radio mínimo de colisión 12 px garantiza que siempre hay hitbox visible |
