# Rendimiento de los juegos (SPEC 12)

Resultados de `npm run perf`. Límite conocido: se mide en reposo, sin entradas del jugador.

## Línea base

Medido el 2026-12-21 contra http://localhost:3100 (build de producción). Móvil emulado 390×844, DPR 2, CPU 4x, calentamiento 2 s, muestreo 10 s en reposo (sin entradas). Umbral: mediana del p95 ≤ 20 ms.

| Juego | Skin | p95 mediana (ms) | p95 (3 corridas) | p50 | p99 | FPS medio | Frames > 33 ms | Resultado |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | --- |
| `rocas` | clasico | 16.8 | 16.7 / 16.8 / 33.4 | 16.7 | 16.8 | 59.9 | 1 | OK |
| `rocas` | neon | 50 | 50 / 50 / 50 | 16.7 | 66.7 | 37.6 | 177 | Falla |
| `rocas` | retro | 33.5 | 33.5 / 66.7 / 33.4 | 16.7 | 50 | 41.5 | 167 | Falla |
| `caida` | clasico | 50 | 49.9 / 50 / 66.7 | 16.7 | 50.1 | 40.9 | 159 | Falla |
| `caida` | neon | 50.1 | 66.6 / 50.1 / 50 | 33.3 | 66.7 | 34.9 | 180 | Falla |
| `caida` | retro | 50.1 | 66.6 / 50 / 50.1 | 16.7 | 116.7 | 36.1 | 157 | Falla |
| `serpiente` | clasico | 33.4 | 49.9 / 33.4 / 33.4 | 16.7 | 49.9 | 51.3 | 83 | Falla (la partida terminó durante la medición) |
| `serpiente` | neon | 33.3 | 33.4 / 33.3 / 33.3 | 16.7 | 33.4 | 53.1 | 67 | Falla (la partida terminó durante la medición) |
| `serpiente` | retro | 33.4 | 33.3 / 33.4 / 33.4 | 16.7 | 50 | 52.3 | 70 | Falla (la partida terminó durante la medición) |
| `frogger` | clasico | 116.6 | 66.7 / 116.6 / 150.1 | 33.3 | 150 | 23.1 | 128 | Falla |
| `frogger` | neon | 200 | 216.6 / 200 / 200 | 83.3 | 266.7 | 11 | 79 | Falla |
| `frogger` | retro | 83.3 | 133.4 / 83.3 / 83.3 | 33.3 | 83.4 | 27 | 151 | Falla |
| `bloque-buster` | - | 33.4 | 50 / 33.4 / 33.4 | 16.7 | 50 | 44 | 145 | Falla |
| `cruce-neon` | - | — | — | — | — | — | — | No medible: page.waitForSelector: Timeout 20000ms exceeded. |

## Sospechosos

Diagnóstico del Paso 4 (2026-12-21). No se cambió código. Las causas son **hipótesis** salvo donde se indique lo contrario.

### Fiabilidad de la medición

La línea base no discrimina bien. Frogger `clasico` midió p95 16.8 ms (una pasada suelta, Paso 2) y después 33–150 ms (matriz y repeticiones sueltas), con el equipo al ~9 % de CPU. Además, `bloque-buster` falla (33.4 ms) sin usar `shadowBlur` y siendo el juego más simple (345 líneas), lo que apunta a un coste común o a ruido de medición y no al dibujo de cada juego.

Experimento (Frogger `clasico`, p95 en ms, 2 corridas de 6 s por variante, CSS inyectado en la página sin tocar el repo):

| Variante | p95 |
| --- | --- |
| Base | 83.3 / 33.4 |
| `.av-bg::before` sin animación | 50.0 / 50.1 |
| `.av-bg` y `.av-noise` ocultos | 66.7 / 66.6 |
| `.crt-screen::after` sin `mix-blend-mode` | 83.3 / 83.3 |
| Todo lo anterior a la vez | 50.0 / 66.7 |

Conclusión: **no concluyente**. La variación entre corridas de la misma variante (33→83) es mayor que el efecto de cualquier variante.

### Causas probables por fila con p95 > 20 ms

| Fila | Causa probable | Evidencia |
| --- | --- | --- |
| `frogger` neon | `shadowBlur = 12` aplicado por elemento (coches, camiones, troncos, tortugas, rana y bocas, ~40 llamadas por frame con activación y reset). Es la operación de canvas más cara y escala con el área del elemento. | Código (`FroggerGame.tsx`). En una pasada suelta del Paso 2: 33.3 ms frente a 16.8 de `clasico`. |
| `frogger` retro | Bucle de scanlines de ~140 `fillRect` por frame y `imageSmoothingEnabled = false` en cada `render`. | Código (`FroggerGame.tsx:580`). |
| `frogger` clasico | Sin `shadowBlur`: coste del dibujo completo cada frame (~40 entidades con arcos y trazos, `strokeText` + `fillText` del HUD) y de dibujar también en pausa. No se identifica un único culpable. | Código. Medición inestable. |
| `rocas` neon / retro | `neon`: brillo (`pal.glow`). `retro`: no usa brillo, así que su fallo puede ser ruido (p95 33.5 / 66.7 / 33.4). | `rocas` `clasico` pasa con 16.8. |
| `caida` (3 skins) | Falla igual (50 ms) en las tres skins, incluida `clasico`: la causa no está en el brillo ni en los scanlines. 7 puntos con `shadowBlur`; tablero con muchas celdas dibujadas por frame. | Código. Medición inestable. |
| `serpiente` (3 skins) | La partida terminó durante la medición (`finPartida`), así que el loop se detuvo y la fila mide sobre todo la página. Aun así marca p95 ≈ 33 ms: coste fuera del canvas. | Medición. |
| `bloque-buster` | Sin `shadowBlur` y con el código más corto. Falla con 33.4 ms, lo que apunta a coste común de la página. | Código y medición. |

### Costes comunes de la página (candidatos, no confirmados)

- `.av-bg::before` (`globals.css`): rejilla en perspectiva con `mask-image` y animación `gridscroll` de `background-position`, que obliga a repintar cada frame. Está bajo todas las páginas, también la de juego.
- `.av-nav` con `backdrop-filter: blur(8px)`: se recalcula cuando el contenido de debajo cambia (aquí, el fondo animado).
- `.crt-screen::after` con `mix-blend-mode: multiply` encima del canvas, que obliga a mezclar la capa del canvas en cada frame.
- `.av-noise` y los `filter: drop-shadow` de los iconos.

### Qué falta para decidir (propuesta para el Paso 5)

1. **Medir un control**: la misma página de juego con el canvas detenido, para conocer el suelo de coste de la página sin el juego. Esto no está en el spec.
2. **Estabilizar la medición**: más repeticiones o ventanas más largas, y repetir la línea base.
3. Con eso, atacar primero lo común (afecta a los 6 juegos) y después `shadowBlur` en Frogger `neon`.

## Control

Control: página de juego con los loops del juego detenidos (`requestAnimationFrame` anulado para la página); mide el coste base de la página. Medido el 2026-12-21 contra http://localhost:3100 (build de producción). Móvil emulado 390×844, DPR 2, CPU 4x, calentamiento 2 s, muestreo 10 s en reposo (sin entradas). Umbral: mediana del p95 ≤ 20 ms.

| Juego | Skin | p95 mediana (ms) | p95 (3 corridas) | p50 | p99 | FPS medio | Frames > 33 ms | Resultado |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | --- |
| `rocas` | (control) | 50 | 33.4 / 50 / 50 | 16.7 | 66.7 | 42.3 | 144 | Falla |
| `caida` | (control) | 49.9 | 33.4 / 49.9 / 50 | 16.7 | 66.6 | 41.7 | 157 | Falla |
| `serpiente` | (control) | 33.4 | 33.4 / 33.4 / 33.4 | 16.7 | 66.6 | 45.3 | 122 | Falla (la partida terminó durante la medición) |
| `frogger` | (control) | 49.9 | 49.9 / 50 / 49.9 | 16.7 | 66.7 | 44.3 | 125 | Falla |
| `bloque-buster` | (control) | 50 | 50 / 33.4 / 50 | 16.7 | 66.7 | 41.2 | 152 | Falla |
| `cruce-neon` | - | — | — | — | — | — | — | No medible: page.waitForSelector: Timeout 20000ms exceeded. |

## Control y corrección (Paso 5)

**Control** (tabla "Control" arriba): con los loops de los juegos detenidos, 5 de 5 juegos medibles siguen en p95 de 33–50 ms. El coste está en la página y no en el dibujo de cada juego. `cruce-neon` no se pudo medir (falta su fila en Supabase).

**Aislamiento** (Frogger, modo control, CSS inyectado, 3 corridas de 6 s, p95 en ms):

| Variante | p95 |
| --- | --- |
| Base | 50.0 / 50.0 / 50.0 |
| Solo rejilla estática + sin ruido (C) | 33.3 / 33.3 / 33.3 |
| Solo sin ruido + sin pulso del D-pad (D) | 50.0 / 33.4 / 33.4 |
| Rejilla estática + sin ruido + sin blend del CRT + sin pulso del D-pad (A) | **16.8 / 16.8 / 16.8** |
| A + sin `backdrop-filter` de la barra (B) | 16.8 / 16.8 / 16.8 |

Hacen falta las cuatro; el `backdrop-filter` de la barra no aporta y no se toca.

**Corrección aplicada** (`app/globals.css`, al final, acotada con `body:has(.av-player)` para afectar solo a la página de juego): se detiene la animación `gridscroll` de `.av-bg::before`, se oculta `.av-noise`, `.crt-screen::after` pasa a `mix-blend-mode: normal` y se detiene el pulso `gp-pulse` de `.dp-hub-gem`. El resto del sitio no cambia.

**Cambios visibles**: la rejilla del fondo queda quieta en la página de juego y el rombo del D-pad no pulsa. Capturas: `.playwright-screenshots/perf-frogger-antes.png` y `perf-frogger-despues.png`.

**Aviso de medición**: las primeras páginas tras arrancar `next start` salen lentas (calentamiento; Frogger `clasico` dio 83 ms justo tras arrancar y 16.7 ms al repetir). Conviene descartar la primera corrida o calentar el servidor antes de medir.

## Después

Medido el 2026-12-21 contra http://localhost:3100 (build de producción). Móvil emulado 390×844, DPR 2, CPU 4x, calentamiento 2 s, muestreo 10 s en reposo (sin entradas). Umbral: mediana del p95 ≤ 20 ms.

| Juego | Skin | p95 mediana (ms) | p95 (3 corridas) | p50 | p99 | FPS medio | Frames > 33 ms | Resultado |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | --- |
| `rocas` | clasico | 33.4 | 33.4 / 33.4 / 50 | 16.7 | 50 | 50.2 | 81 | Falla |
| `rocas` | neon | 50.1 | 100 / 50.1 / 50 | 16.7 | 66.7 | 41.2 | 124 | Falla |
| `rocas` | retro | 33.4 | 83.3 / 33.4 / 33.4 | 16.7 | 66.7 | 48.5 | 91 | Falla |
| `caida` | clasico | 50 | 50 / 50 / 50 | 16.7 | 50.1 | 44.7 | 115 | Falla |
| `caida` | neon | 100 | 100 / 150 / 66.7 | 16.7 | 133.4 | 27.5 | 128 | Falla |
| `caida` | retro | 50.1 | 66.6 / 50 / 50.1 | 16.7 | 66.7 | 37.7 | 152 | Falla |
| `serpiente` | clasico | 33.4 | 16.8 / 33.4 / 33.4 | 16.7 | 33.5 | 51.5 | 82 | Falla (la partida terminó durante la medición) |
| `serpiente` | neon | 16.8 | 16.8 / 16.8 / 49.9 | 16.7 | 33.4 | 57.3 | 28 | OK (la partida terminó durante la medición) |
| `serpiente` | retro | 16.8 | 33.3 / 16.8 / 16.8 | 16.7 | 33.3 | 59.5 | 7 | OK (la partida terminó durante la medición) |
| `frogger` | clasico | 83.4 | 83.3 / 83.4 / 133.4 | 33.3 | 116.5 | 27.3 | 142 | Falla |
| `frogger` | neon | 116.7 | 283.3 / 116.7 / 116.6 | 33.3 | 183.3 | 24.1 | 129 | Falla |
| `frogger` | retro | 133.3 | 133.3 / 233.3 / 99.9 | 16.8 | 283.2 | 22.9 | 113 | Falla |
| `bloque-buster` | - | 66.6 | 50 / 66.7 / 66.6 | 16.7 | 116.6 | 42.2 | 86 | Falla |
| `cruce-neon` | - | — | — | — | — | — | — | No medible: page.waitForSelector: Timeout 20000ms exceeded. |

## Después: historial y conclusiones (Paso 6)

La tabla "Después" de arriba es la **última** corrida de la matriz (corrida 3). Se repitió la matriz tres veces y la máquina de medición no fue estable entre corridas, así que los números absolutos no son comparables entre sí. p95 en ms por combinación:

| Juego / skin | Base | Corrida 1 (solo CSS) | Corrida 2 (CSS + sprites) | Corrida 3 (CSS + sprites) |
| --- | ---: | ---: | ---: | ---: |
| `rocas` clasico / neon / retro | 16.8 / 50 / 33.5 | 33.3 / 33.4 / 33.3 | 16.8 / 49.9 / 50 | 33.4 / 50.1 / 33.4 |
| `caida` clasico / neon / retro | 50 / 50.1 / 50.1 | 16.8 / 16.8 / 16.8 | 49.9 / 50 / 50.1 | 50 / 100 / 50.1 |
| `serpiente` clasico / neon / retro | 33.4 / 33.3 / 33.4 | 16.7 / 16.7 / 16.7 | 16.8 / 33.3 / 16.8 | 33.4 / 16.8 / 16.8 |
| `frogger` clasico / neon / retro | 116.6 / 200 / 83.3 | 16.8 / 33.3 / 16.8 | 83.3 / 116.6 / 83.3 | 83.4 / 116.7 / 133.3 |
| `bloque-buster` | 33.4 | 16.8 | 49.9 | 66.6 |
| `cruce-neon` | no medible | no medible | no medible | no medible |

Mediciones sueltas de `frogger` neon (`measure.mjs`, 3 corridas de 10 s), con el **mismo build**:

| Momento | p95 |
| --- | --- |
| Justo después de compilar | 16.8 / 16.8 / 16.8 |
| ~20 min después, servidor reiniciado | 133.4 / 133.4 / 116.7 |

**Conclusión sobre la medición.** El mismo código da 16.8 ms y 133 ms según el momento. En la corrida 2 y 3 también empeoran juegos que no se tocaron (`bloque-buster`, `caida`, `frogger` clasico). El p95 con CPU 4x en este equipo está dominado por la carga del resto de la máquina (VS Code, un `next dev` y Chrome abiertos) y no discrimina el efecto de las optimizaciones. La línea base se midió en un momento tranquilo y las corridas 2–3 no.

**Cambios de código hechos (solo `components/games/FroggerGame.tsx`, sin tocar reglas, velocidades ni colisiones):**

- Las entidades fuera del canvas (más 40 px de margen) no se dibujan.
- Con brillo (`neon`), los cuerpos de coches, camiones, troncos y tortugas, las bocas destino y la rana se pintan una vez en un sprite fuera de pantalla y se copian con `drawImage`, en lugar de repetir `shadowBlur` cada frame. Sin brillo (`clasico`, `retro`) el dibujo es el mismo de antes.
- Capturas antes/después: `.playwright-screenshots/perf-frogger-neon-antes.png` y `perf-frogger-neon-despues.png` (misma apariencia; los vehículos están en otra posición por la animación).

**Criterios del spec**

| Criterio | Estado |
| --- | --- |
| Frogger neon p95 ≤ 20 ms | **No verificado de forma estable**: 16.8 ms justo tras compilar, 100–133 ms en corridas posteriores. |
| Todas las filas ≤ 20 ms | **No alcanzado** (ver tabla). `rocas`, `caida` y `bloque-buster` no se optimizaron: las mediciones no separan su coste del ruido, y `rocas` clasico (sin brillo) varía entre 16.8 y 33.4. |
| `cruce-neon` | **No medible**: su fila no existe en la tabla `games` de Supabase, la página no muestra el canvas. Hace falta insertarla (cambio en la base de datos externa, no hecho). |
| `serpiente` | La partida termina durante los 10 s en reposo; la fila mide sobre todo la página. |
| Ninguna fila empeora > 1 ms | No cumplido en las corridas 2–3, por ruido de medición (juegos sin cambios también empeoran). |

**Siguiente paso recomendado (otro spec):** estabilizar la medición (equipo en reposo, descartar la primera corrida, ≥ 5 repeticiones o medir un control en cada corrida y restarlo) antes de seguir optimizando `rocas`, `caida` y `bloque-buster`.
