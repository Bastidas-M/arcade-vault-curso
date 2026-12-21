# SPEC 13 — Optimización de código de los juegos (React y canvas)

> **Estado:** Implementado
> **Depende de:** SPEC 12 (`references/performance/results.md`, medición y hallazgos), SPEC 10 (`hooks/useResponsiveCanvas.ts`), SPEC 11 (`TouchControls`).
> **Fecha:** 2026-12-21
> **Objetivo:** Reducir el trabajo por frame y los re-renders innecesarios de React en la página de juego, optimizando solo el código (estado de React y dibujo en canvas), sin cambiar reglas ni apariencia. La prueba de rendimiento la hace el dueño del proyecto a mano.

---

## Por qué existe este spec

El SPEC 12 intentó medir con un script y la medición resultó inestable en la máquina de desarrollo (el mismo build dio p95 de 16.8 ms y de 133 ms en momentos distintos). Decisión del dueño: **no seguir persiguiendo la medición automática**; este spec se limita a mejorar el código con cambios que reducen trabajo de forma demostrable leyendo el diff, y la prueba en el dispositivo la hace el dueño.

Hallazgos de la revisión del código (2026-12-21):

- Los 6 componentes de `components/games/` **no usan `useState`**: el juego vive en `refs` y en el loop de `requestAnimationFrame`. El estado de React está concentrado en `components/GamePlayer.tsx` (11 `useState`) y en `useResponsiveCanvas` (1, la escala).
- `GamePlayer` guarda `score`, `lives` y `level` como estado propio. Cada vez que el juego llama a `onScoreChange`/`onLivesChange`/`onLevelChange` se re-renderiza **toda la página de juego**: cabecera, selector de skin, controles táctiles y el propio componente del juego, que recibe props nuevas.
- Cada juego recibe `onGameOver={() => setOver(true)}`, una función nueva en cada render. `CaidaGame` y `BloqueBusterGame` tienen un `useEffect` con `[onScoreChange, onLivesChange, onLevelChange, onGameOver]` que se vuelve a ejecutar en cada render por esa razón (solo reasigna un ref, pero es trabajo evitable).
- El efecto con `setInterval` y el efecto de nivel de `GamePlayer` solo sirven a juegos sin implementar (los 6 juegos actuales los saltan), pero se evalúan en cada cambio de `score`.
- En `FroggerGame.tsx` se dibuja el frame completo también en pausa, se fija `imageSmoothingEnabled` en cada frame y la skin `retro` dibuja ~140 `fillRect` de scanlines por frame. Hay `shadowBlur` en `CaidaGame` (7 usos), `CruceNeonGame` (5), `RocasGame` (3) y `SerpienteGame` (3), sin caché de sprites (Frogger ya la tiene desde el SPEC 12).

---

## Alcance

**Incluido:**

1. **Aislar el estado del HUD en `GamePlayer`.**
   - Crear un componente `GameHud` (nuevo, en `components/`) que muestra puntuación, vidas y nivel y se suscribe a ellos sin re-renderizar el resto de la página.
   - `score`, `lives` y `level` dejan de ser `useState` de `GamePlayer`; viven en un pequeño almacén (`useSyncExternalStore` sobre un objeto mutable por partida, o refs + suscripción) que el juego actualiza y solo `GameHud` lee. El valor final del `score` se lee al terminar la partida para guardarlo.
   - `GamePlayer` solo mantiene `useState` de lo que cambia la interfaz de forma poco frecuente: `game`, `paused`, `over`, `skin`, `name`, `saved`, `restartKey`.
2. **Callbacks estables.** `onGameOver` y los callbacks del HUD se pasan con identidad estable (`useCallback` o función del almacén), y los componentes de juego se envuelven en `React.memo`, de modo que un cambio de puntuación no vuelva a renderizar el componente del juego.
3. **Limpiar efectos sin uso en los juegos actuales.** El `setInterval` de puntuación falsa y el efecto de nivel solo se ejecutan para ids sin juego implementado; se mueven a un componente aparte que solo se monta para ese caso (la rama `game-arena`), de modo que los juegos reales no los evalúan.
4. **Emitir solo cuando cambia.** En cada juego, `onScoreChange`, `onLivesChange` y `onLevelChange` se llaman únicamente cuando el valor cambió respecto al último emitido (comparación con el valor anterior), no en cada frame.
5. **Reducir trabajo por frame en el canvas, por juego:**
   - No dibujar mientras el juego está en pausa o terminado, salvo el primer frame tras pausar (para que quede visible).
   - Sacar del `render` lo que no cambia entre frames: `imageSmoothingEnabled` (solo al cambiar de skin o de tamaño) y valores derivados de la skin.
   - Skin `retro` de Frogger: pintar las scanlines una vez en un canvas fuera de pantalla y copiarlas con `drawImage`.
   - Extraer el caché de sprites con brillo de `FroggerGame.tsx` a un módulo compartido (`lib/canvasGlow.ts`) y usarlo en `CaidaGame`, `CruceNeonGame`, `RocasGame` y `SerpienteGame` para sus usos de `shadowBlur` sobre formas que se repiten (celdas, bloques, naves, serpiente). No se cachean formas con tamaño o color que cambie cada frame.
   - Evitar asignaciones por frame en los bucles de dibujo (arrays o objetos temporales creados en `draw`).
6. **Pruebas manuales documentadas.** Una lista de verificación en este spec (abajo) que el dueño recorre a mano; no se añade código de medición ni scripts.

**Fuera de alcance (para otros specs):**

- Cambios de reglas, velocidad, balance, colores o diseño de las skins.
- Medición automática y estabilización del script de `scripts/perf/` (SPEC 12 lo deja como está).
- Insertar `cruce-neon` en Supabase (cambio en datos externos).
- Overlay de FPS, telemetría o cualquier código de medición en producción.
- Rendimiento de las páginas del sitio y tamaño del bundle.
- Subir la resolución interna del canvas a `devicePixelRatio`.
- Cambiar el modelo de eventos de los juegos (`onScoreChange`, etc.) más allá de lo indicado: los juegos conservan su interfaz de props.

---

## Modelo de datos

No hay tablas ni tipos de dominio nuevos. Se añaden solo estas piezas de código:

```ts
// lib/gameStats.ts — almacén por partida, leído solo por GameHud
export interface GameStats {
  score: number;
  lives: number;
  level: number;
}

export interface GameStatsStore {
  get(): GameStats; // snapshot estable entre cambios
  set(patch: Partial<GameStats>): void; // notifica solo si algún valor cambió
  reset(): void; // score 0, lives 3, level 1
  subscribe(listener: () => void): () => void; // para useSyncExternalStore
}
```

```ts
// lib/canvasGlow.ts — caché de sprites con brillo
export function drawGlowRect(ctx, color, x, y, w, h, glow): void;
export function drawGlowCircle(ctx, color, cx, cy, r, glow): void;
export function drawGlowStrokeRect(ctx, color, x, y, w, h, glow): void;
// glow === 0 → dibuja directo, sin sprite.
```

Convenciones: el almacén se crea una vez por `GamePlayer` (`useRef`) y se reinicia en `restart`. La clave de caché de sprites incluye color, tamaño y `glow`. Los callbacks de los juegos siguen siendo los mismos nombres de props (`onScoreChange`, `onLivesChange`, `onLevelChange`, `onGameOver`).

---

## Plan de implementación

1. Crear `lib/gameStats.ts` y `components/GameHud.tsx` (lee el almacén con `useSyncExternalStore`). Mover a `GameHud` el HUD de puntuación/vidas/nivel de `GamePlayer`. Prueba: `npm run lint` y `npm run build` sin errores nuevos; el HUD se ve igual.
2. En `GamePlayer`, quitar `score`, `lives` y `level` de `useState`, pasar `store.set` como callbacks (`onScoreChange: (n) => store.set({ score: n })`, etc.), `onGameOver` estable con `useCallback`, y leer `store.get().score` en `handleSave` y en la pantalla de fin. Mover el `setInterval` y el efecto de nivel al componente de la rama `game-arena`. Prueba: jugar una partida de cada juego: el HUD, el fin de partida y el guardado de puntuación funcionan como antes.
3. Envolver los 6 componentes de juego en `React.memo` y comprobar que sus props son estables. Prueba: con React DevTools (Profiler), un cambio de puntuación solo re-renderiza `GameHud`.
4. Aplicar "emitir solo cuando cambia" en cada juego, uno por commit. Prueba: el juego se comporta igual y la cuenta de llamadas a `onScoreChange` por partida baja (comprobación manual con un `console.log` temporal que no se commitea).
5. Frogger: no dibujar en pausa tras el primer frame, sacar `imageSmoothingEnabled` del frame y cachear las scanlines de `retro`. Prueba: skins `clasico`, `neon` y `retro` se ven igual (captura antes/después).
6. Crear `lib/canvasGlow.ts` extrayendo el caché de `FroggerGame.tsx`; migrar Frogger a él (sin cambio visual) y después `CaidaGame`, `CruceNeonGame`, `RocasGame` y `SerpienteGame`, un juego por commit. Prueba: captura antes/después de la skin `neon` de cada juego, idéntica.
7. Ejecutar `npm run lint` y `npm run build`, y la lista de verificación manual.

---

## Criterios de aceptación

- [ ] `GamePlayer.tsx` ya no declara `useState` para `score`, `lives` ni `level`.
- [ ] Existe `GameHud` y es el único componente que se re-renderiza al cambiar la puntuación (comprobado con el Profiler de React DevTools).
- [ ] Los 6 componentes de juego están envueltos en `React.memo` y reciben callbacks con identidad estable (sin funciones inline en `GamePlayer`).
- [ ] Los `useEffect` con dependencias de callbacks en `CaidaGame` y `BloqueBusterGame` ya no se re-ejecutan en cada cambio de puntuación.
- [ ] El `setInterval` y el efecto de nivel de puntuación falsa solo se montan para ids sin juego implementado.
- [ ] Cada juego emite `onScoreChange`, `onLivesChange` y `onLevelChange` solo cuando el valor cambia.
- [ ] Frogger no repinta el canvas en pausa (salvo el primer frame) y no fija `imageSmoothingEnabled` en cada frame.
- [ ] La skin `retro` de Frogger no dibuja ~140 `fillRect` de scanlines por frame.
- [ ] `lib/canvasGlow.ts` existe y lo usan los juegos con `shadowBlur` sobre formas repetidas; no quedan llamadas a `shadowBlur` en el bucle de dibujo de esas formas.
- [ ] Capturas antes/después de cada skin modificada muestran la misma apariencia.
- [ ] La velocidad, las colisiones, la puntuación y las vidas de los juegos no cambiaron (el diff no toca esas funciones, salvo la forma de emitirlas).
- [ ] No queda código de medición ni `console.log` en `components/`, `app/` o `lib/`.
- [ ] `npm run lint` no añade errores nuevos y `npm run build` termina sin errores.
- [ ] El dueño ejecuta la lista de verificación manual y la da por buena.

---

## Lista de verificación manual (la ejecuta el dueño)

Para cada juego (`rocas`, `caida`, `serpiente`, `frogger`, `bloque-buster`, `cruce-neon`) en móvil y en escritorio:

- La partida arranca, se juega y el HUD muestra puntuación, vidas y nivel que cambian bien.
- Pausar y reanudar funciona; en pausa el canvas queda visible, sin parpadear.
- Fin de partida: aparece el modal con la puntuación final correcta y se guarda en el Hall of Fame.
- Reiniciar pone puntuación 0, vidas 3, nivel 1 y el juego vuelve a empezar.
- Cambiar de skin (en los juegos que las tienen) cambia el aspecto sin reiniciar la partida.
- Sensación de fluidez, sobre todo en las skins `neon`, comparada con la versión anterior.

---

## Decisiones

- **Sí: optimizar solo el código, sin script de medición.** La medición automática del SPEC 12 resultó inestable en esta máquina; el dueño prefiere cambios de código verificables por lectura y probar él mismo en dispositivo.
- **Sí: mover puntuación, vidas y nivel fuera del `useState` de `GamePlayer`.** Es el re-render más frecuente de la página (cada punto) y arrastra a todo el árbol.
- **Sí: `useSyncExternalStore` con un almacén pequeño.** Aísla el re-render en `GameHud` sin añadir una librería de estado. Se descartó `Context`, porque re-renderiza a todos los consumidores, y `useReducer` en `GamePlayer`, porque sigue re-renderizando la página.
- **Sí: mantener la interfaz de props de los juegos.** Evita tocar la lógica de cada juego y limita el riesgo de cambiar reglas.
- **Sí: caché de sprites compartido para el brillo.** Frogger ya lo usa (SPEC 12); extraerlo evita duplicar código y aplica la misma técnica a los demás juegos.
- **No: cambiar reglas, velocidad o apariencia.** Una optimización que lo altere queda fuera.
- **No: añadir medición, overlay o telemetría.** Ver el motivo arriba.
- **No: insertar `cruce-neon` en Supabase aquí.** Es un cambio de datos externos que se decide aparte.

---

## Riesgos

| Riesgo                                                                                            | Mitigación                                                                                                                          |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Perder la puntuación final al sacarla del estado de React.                                        | El almacén conserva el último valor; `handleSave` y el modal de fin la leen con `store.get()`. Se prueba el guardado en cada juego. |
| `React.memo` no evita el re-render si alguna prop cambia de identidad (p. ej. `skin`, callbacks). | Callbacks con `useCallback` o del almacén; se comprueba con el Profiler.                                                            |
| El sprite cacheado difiere un píxel del dibujo directo con `shadowBlur`.                          | Capturas antes/después por skin; si no son idénticas se ajusta el margen del sprite o se descarta esa forma.                        |
| Dejar de dibujar en pausa deja el canvas vacío o con un frame viejo.                              | Se dibuja un último frame al pausar y al redimensionar.                                                                             |
| La mejora real en móvil no se puede cuantificar aquí.                                             | El dueño prueba en dispositivo; los criterios verificables por diff aseguran que se redujo trabajo aunque no se mida en ms.         |

---

## Qué **no** está en este spec

- Cambios de jugabilidad, colores o diseño de las skins.
- Medición automática y estabilización del script de rendimiento.
- Inserción de `cruce-neon` en Supabase.
- Overlay de FPS o telemetría.
- Rendimiento de las páginas del sitio y tamaño del bundle.
- Resolución interna del canvas a `devicePixelRatio`.

Cada una de esas cosas, si se hace, va en su propio spec.
