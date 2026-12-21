# SPEC 12 — Rendimiento de los juegos en móvil (medir y optimizar)

> **Estado:** Impleemetado
> **Depende de:** SPEC 10 (`hooks/useResponsiveCanvas.ts`, canvas escalado), SPEC 11 (`TouchControls`), `specs/game-jam/frogger/01-frogger-core.md` (Frogger, sin número propio).
> **Fecha:** 2026-12-20
> **Objetivo:** Medir con un script repetible el tiempo de frame de los 6 juegos en un móvil emulado con CPU lenta y optimizar solo los juegos y skins cuyo p95 supere los 20 ms, sin cambiar reglas ni apariencia.

---

## Por qué existe este spec

Frogger baja de FPS o se traba. Sospechamos de `shadowBlur` en la skin `neon` (12 usos en `FroggerGame.tsx`; 7 en `CaidaGame.tsx`, 5 en `CruceNeonGame.tsx`) y de dibujar un canvas con _backing store_ escalado cada frame. Optimizar a ojo no se puede verificar: este spec primero fija una línea base con números y después corrige solo lo que supere el umbral.

---

## Alcance

**Incluido:**

- Script de medición `scripts/perf/measure.mjs` que, para un juego y una skin:
  - Abre `/games/<id>/play` en un servidor de producción local (`npm run build` + `npm run start`).
  - Emula un móvil en portrait: 390 × 844, `deviceScaleFactor: 2`, `isMobile`, `hasTouch`.
  - Aplica throttling de CPU 4x con CDP (`Emulation.setCPUThrottlingRate`).
  - Elige la skin con el selector `.skin-select` cuando el juego la tiene.
  - Espera 2 s de calentamiento y muestrea los deltas de `requestAnimationFrame` durante 10 s, sin enviar entradas.
  - Devuelve un JSON con `frames`, `fpsMedio`, `p50`, `p95`, `p99` (ms) y `framesLargos` (> 33 ms).
- Script `scripts/perf/run-matrix.mjs` que recorre la matriz completa y escribe los resultados:
  - `rocas`, `caida`, `serpiente` y `frogger`: 3 skins cada uno (`clasico`, `neon`, `retro`) = 12 combinaciones.
  - `bloque-buster` y `cruce-neon`: sin skins = 2 combinaciones.
  - 3 repeticiones por combinación; se usa la mediana del p95.
- Script npm `perf` en `package.json` y `playwright` como `devDependency`.
- Informe `references/performance/results.md` con la tabla de línea base, la causa de cada combinación que falla y la tabla "después".
- Optimización de **solo** las combinaciones con p95 > 20 ms. Los archivos a tocar se deciden con la medición (candidatos: `components/games/*.tsx`, `hooks/useResponsiveCanvas.ts`).

**Fuera de alcance (para otros specs):**

- Cambios de reglas, velocidad, balance, colores o diseño de las skins.
- Rendimiento de las páginas del sitio (`/home`, `/games`, `/hall-of-fame`) y tamaño del bundle.
- Consumo de batería y medición en dispositivos físicos.
- Overlay de FPS dentro de la app (`?perf=1`) o cualquier código de medición en producción.
- Entradas simuladas durante la medición (se mide en reposo; ver Riesgos).
- Escritorio como objetivo de rendimiento (se comprueba solo que no empeora).
- Subir la resolución interna del canvas a `devicePixelRatio`.

---

## Modelo de datos

No introduce estructuras en la app. El script produce este JSON por combinación:

```js
// salida de measure.mjs
{
  game: "frogger",
  skin: "neon",          // "-" si el juego no tiene skins
  frames: 598,
  fpsMedio: 59.8,
  p50: 16.7,             // ms entre frames
  p95: 24.1,
  p99: 33.4,
  framesLargos: 7        // frames > 33 ms
}
```

Convenciones: tiempos en milisegundos; la combinación pasa si `mediana(p95) ≤ 20`.

---

## Plan de implementación

1. Añadir `playwright` como `devDependency` (`npm i -D playwright`) y el script `"perf": "node scripts/perf/run-matrix.mjs"` en `package.json`. Prueba: `npx playwright --version` responde y `npm run lint` no empeora.
2. Crear `scripts/perf/measure.mjs` para una sola combinación (`--game`, `--skin`, `--url`). Prueba: con el servidor de producción arriba, `node scripts/perf/measure.mjs --game frogger --skin clasico` imprime el JSON del modelo de datos.
3. Crear `scripts/perf/run-matrix.mjs`: recorre las 14 combinaciones, 3 repeticiones, calcula la mediana del p95 y escribe la tabla en `references/performance/results.md` (sección "Línea base"). Prueba: el archivo existe con 14 filas.
4. Diagnóstico: para cada fila con p95 > 20 ms, anotar en `results.md` la causa probable (sección "Sospechosos") tras inspeccionar el código de dibujo de ese juego y esa skin. Sin cambiar código.
5. Optimizar **una combinación fallida por vez**, empezando por Frogger. Después de cada una: ejecutar `measure.mjs` para ese juego y skin, y comparar una captura antes/después para confirmar que la apariencia no cambió. Un commit por juego.
6. Volver a ejecutar `npm run perf` y añadir a `results.md` la sección "Después" con las 14 filas y su resultado. Ejecutar `npm run lint` y `npm run build`.

---

## Criterios de aceptación

- [ ] `npm run perf` termina sin errores y escribe `references/performance/results.md`.
- [ ] La tabla de línea base tiene 14 filas: 4 juegos × 3 skins más 2 juegos sin skins.
- [ ] Cada fila indica la mediana del p95 en ms, calculada sobre 3 repeticiones.
- [ ] La sección "Sospechosos" explica la causa de cada fila con p95 > 20 ms, o dice explícitamente que no hay ninguna.
- [ ] La sección "Después" tiene las mismas 14 filas.
- [ ] Todas las filas de "Después" tienen p95 ≤ 20 ms, o están marcadas como "No alcanzado" con la razón.
- [ ] Ninguna fila empeora su p95 respecto a la línea base en más de 1 ms.
- [ ] Frogger con skin `neon` tiene p95 ≤ 20 ms.
- [ ] Una captura de cada combinación modificada, antes y después, muestra la misma apariencia.
- [ ] La velocidad, las colisiones y la puntuación de los juegos modificados no cambiaron (el diff no toca esas funciones, salvo que la causa lo exija y se documente).
- [ ] No queda código de medición dentro de `components/` ni de `app/`.
- [ ] `npm run lint` no añade errores nuevos y `npm run build` termina sin errores.

---

## Decisiones

- **Sí: script Playwright externo.** Es repetible y no deja diagnóstico en producción. Se descartó el overlay `?perf=1` por ese código extra y las medidas manuales con DevTools por no ser verificables.
- **Sí: `playwright` como `devDependency`.** El repo no lo tenía; las revisiones móviles anteriores usaron el servidor MCP. El script necesita el paquete para ejecutarse desde la terminal y en CI.
- **Sí: medir contra `npm run start`, no `npm run dev`.** El modo dev compila bajo demanda y añade React en modo desarrollo, y eso falsea el tiempo de frame.
- **Sí: umbral p95 ≤ 20 ms con CPU 4x.** Es un único número por combinación, fácil de verificar con sí o no. El FPS medio oculta los tirones aislados, y "−20 % de coste" no da una meta absoluta.
- **Sí: las 3 skins en los 4 juegos que las tienen.** `shadowBlur` de `neon` es el sospechoso principal y sería un hueco no medirla.
- **Sí: medir los 6 juegos y corregir solo lo medido.** Evita tocar juegos sin problema. Se descartó limitarse a Frogger porque los demás comparten técnicas (`shadowBlur`, canvas escalado).
- **Sí: resultados en `references/performance/results.md`.** Quedan versionados en git y el spec los cita como evidencia. Se descartó guardarlos dentro del spec por mezclar definición y resultados.
- **Sí: mediana de 3 repeticiones.** Reduce el ruido de una sola ejecución.
- **No: cambiar la resolución interna del canvas a `devicePixelRatio`.** Subiría el coste de píxeles, lo contrario de lo que se busca.
- **No: cambios de reglas o apariencia.** Una optimización que altera cómo se ve o se juega el juego queda fuera de este spec.

---

## Riesgos

| Riesgo                                                                                      | Mitigación                                                                                                                     |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| El throttling 4x no equivale a un móvil real de gama media.                                 | Se usa solo como referencia comparable entre juegos y entre antes y después. No se promete FPS en un dispositivo concreto.     |
| Medir en reposo no ejercita escenas pesadas (muchos asteroides, tablero lleno, partículas). | Se documenta como límite en `results.md`. Un spec posterior puede añadir entradas simuladas.                                   |
| Un juego termina la partida antes de 12 s en reposo y su loop se detiene (p. ej. Frogger).  | Medir durante el tramo con el loop activo. Si el juego termina antes, la fila se marca y se repite el muestreo tras reiniciar. |
| `requestAnimationFrame` limitado a 60 Hz oculta el coste real cuando sobra tiempo de frame. | El umbral usa el p95 con CPU 4x, donde el coste de dibujo sí sube el delta entre frames.                                       |
| La optimización cambia el aspecto de una skin (p. ej. reducir `shadowBlur`).                | El criterio exige capturas antes y después iguales; si no se puede, la fila se marca "No alcanzado".                           |

---

## Qué **no** está en este spec

- Cambios de jugabilidad, colores o diseño de las skins.
- Rendimiento de las páginas del sitio y tamaño del bundle.
- Medición en dispositivos físicos o de batería.
- Overlay de FPS en la app.
- Entradas simuladas durante la medición.
- Resolución interna a `devicePixelRatio`.

Cada una de esas cosas, si se hace, va en su propio spec.
