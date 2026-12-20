# SPEC 10 — Juegos jugables en móvil (portrait)

> **Estado:** Implemetado
> **Depende de:** SPEC 04 (ROCAS), SPEC 06 (catálogo), SPEC 07 (CAÍDA), SPEC 08 (BLOQUE BUSTER), SPEC 09 (SERPIENTE). CRUCE NEÓN no tiene spec numerado (viene de `specs/game-jam/`).
> **Fecha:** 2026-12-20
> **Objetivo:** Hacer que los 5 juegos implementados se puedan jugar en un móvil en vertical, con el canvas ajustado al ancho de la pantalla, controles táctiles en pantalla y una página de juego (HUD, botones, modal) usable a ~360 px de ancho.

---

## Alcance

**Incluido:**

- Hook compartido `hooks/useResponsiveCanvas.ts`: mide el contenedor y devuelve el tamaño de pantalla (CSS px) al que debe dibujarse el canvas, manteniendo la proporción del juego.
- Cada juego redimensiona su canvas con ese hook: el _backing store_ se escala (`canvas.width/height = lógico × escala`) y el contexto se dibuja con `ctx.setTransform(escala, 0, 0, escala, 0, 0)`. La lógica del juego sigue trabajando en sus coordenadas lógicas actuales (480×480, 480×640, etc.); no se reescriben colisiones ni físicas.
- Componente compartido `components/TouchControls.tsx`: controles virtuales (D-pad y/o botones) que emiten `KeyboardEvent` sintéticos (`keydown`/`keyup`) sobre `window`, de modo que los juegos reutilizan su manejo de teclado actual sin cambios de lógica de input.
- Configuración de controles por juego (mapa `id → layout de botones`):
  - `serpiente`: D-pad de 4 direcciones.
  - `cruce-neon`: D-pad de 4 direcciones.
  - `bloque-buster`: botones ◄ ►, mantenibles (emiten `keydown` al presionar y `keyup` al soltar).
  - `caida`: ◄ ► (con auto-repetición mientras se mantiene), ▼ (soft drop, auto-repetición), ⟳ (`ArrowUp`, rotar) y ⤓ (`" "`, hard drop).
  - `rocas`: ◄ ► (rotar), ▲ (propulsión), ● (disparo), mantenibles. Se elimina el overlay táctil propio de `RocasGame.tsx` y se reemplaza por el componente compartido.
- Los controles solo se muestran en dispositivos táctiles (`@media (pointer: coarse)`); en escritorio no aparecen.
- Montaje de `TouchControls` en `components/GamePlayer.tsx`, debajo del `.crt`, usando el `id` del juego.
- Evitar gestos del navegador sobre canvas y controles: `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none`.
- Página de juego responsive en portrait: HUD (`.player-hud`, `.hud-actions`), botones PAUSA/FIN/SALIR, selector de tema, `.crt` y modal de fin de juego usables a 360 px de ancho, sin scroll horizontal.
- Estilos en `app/globals.css` (clases `.touch-controls`, `.touch-btn`, `.touch-dpad`, y ajustes `@media (max-width: 720px)` para `.av-player`, `.player-hud`, `.hud-actions`, `.crt`, `.modal`).

**Fuera de alcance (para specs futuros):**

- Layout horizontal (landscape) con controles a los lados; en landscape se muestra el mismo layout portrait.
- Bloquear u obligar orientación (`screen.orientation.lock`).
- Gestos (swipe, arrastre para la paleta, tap para disparar).
- Vibración háptica y sonido.
- Soporte de gamepad físico.
- Cambios de reglas, velocidad o balance de cualquier juego.
- PWA / instalación / modo pantalla completa.
- Adaptar el resto de páginas del sitio (Home, Library, Hall of Fame, etc.); solo la página de juego.

---

## Modelo de datos

No introduce datos persistentes ni cambios en Supabase. Sí introduce estos tipos nuevos (en `lib/types.ts` o junto al componente):

```ts
type TouchKey = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight" | " ";

interface TouchButton {
  key: TouchKey;
  label: string; // glifo mostrado: '◄' '►' '▲' '▼' '⟳' '⤓' '●'
  hold: boolean; // true: keydown al presionar y keyup al soltar (Rocas, Bloque Buster)
  repeatMs?: number; // si existe, reemite keydown cada N ms mientras esté presionado (Caída)
}

interface TouchLayout {
  kind: "dpad" | "row" | "split"; // disposición visual
  buttons: TouchButton[];
}

type TouchLayouts = Record<string, TouchLayout>; // clave: id del juego
```

Hook:

```ts
// Devuelve el factor de escala y el tamaño CSS del canvas
function useResponsiveCanvas(
  logicalW: number,
  logicalH: number,
  maxScale?: number // por defecto 1.5 (en escritorio no se agranda sin límite)
): { ref: RefObject<HTMLDivElement>; scale: number; cssW: number; cssH: number };
```

Reglas de tamaño: `scale = min(anchoContenedor / logicalW, altoDisponible / logicalH, maxScale)`. `altoDisponible` = alto del viewport menos el HUD y los controles táctiles (para que quepa todo sin scroll en un móvil típico). Los valores lógicos actuales: SERPIENTE 480×480, BLOQUE BUSTER 480×640, CAÍDA `COLS*CELL + 100` × `ROWS*CELL`, CRUCE NEÓN 480×448, ROCAS usa hoy el tamaño de su contenedor (se adapta a un lógico fijo 480×640 o se mantiene el comportamiento actual de llenar el contenedor; se decide al implementar, ver riesgos).

---

## Plan de implementación

1. Crear `hooks/useResponsiveCanvas.ts` (medición con `ResizeObserver` + `window.visualViewport`, devolviendo `scale/cssW/cssH`). Sin usarlo todavía; `npm run lint` pasa.
2. Migrar **SERPIENTE** (el más simple, 480×480) al hook: canvas con backing store escalado, `setTransform`, estilo CSS `width/height` desde el hook. Verificar en el navegador con viewport 360×740 y en escritorio que se ve igual que antes.
3. Migrar **CRUCE NEÓN** y **BLOQUE BUSTER** al hook con el mismo patrón.
4. Migrar **CAÍDA** (incluye el panel lateral de 100 px dentro del canvas) y **ROCAS** (ver riesgos) al hook.
5. Crear `components/TouchControls.tsx` + mapa `TouchLayouts` con los 5 juegos. Eventos con `onPointerDown/Up/Cancel/Leave`, `setPointerCapture`, soporte multitouch (varios botones a la vez en Rocas) y limpieza de `keyup` al desmontar o al pausar.
6. Eliminar el overlay táctil propio de `RocasGame.tsx` (y las clases `.rocas-touch-controls`/`.touch-btn` antiguas si quedan duplicadas) y montar `TouchControls` desde `GamePlayer.tsx` para todos los juegos con layout definido; ocultar con `@media (pointer: coarse)`.
7. Ajustar `app/globals.css`: estilos de los controles (botones ≥ 56×56 px, separación mínima 8 px), `touch-action: none`, y `@media (max-width: 720px)` para `.av-player`, `.player-hud` (stats en cuadrícula 2×2), `.hud-actions` (botones en una fila o wrap), `.crt`/`.crt-bottom` y `.modal` (ancho 100%, input y botones apilados).
8. Probar los 5 juegos de punta a punta con emulación móvil (Playwright, viewport 360×740 y 390×844, `hasTouch: true`): iniciar, jugar con los botones táctiles, pausar, game-over, guardar score. Capturas en `.playwright-screenshots/`.
9. Probar regresión en escritorio (1280×800): teclado funciona, sin controles táctiles visibles, mismo aspecto de antes.
10. `npm run lint` y `npm run build` sin errores.

---

## Criterios de aceptación

- [ ] Con viewport 360×740 los 5 juegos se ven completos (canvas sin recortes) y la página de juego no tiene scroll horizontal.
- [ ] En un dispositivo táctil (o emulación `pointer: coarse`) aparecen los controles virtuales de cada juego; en escritorio con ratón no aparecen.
- [ ] SERPIENTE: los 4 botones cambian la dirección y siguen sin permitir inversión de 180°.
- [ ] CRUCE NEÓN: cada botón produce un salto en su dirección.
- [ ] BLOQUE BUSTER: mantener ◄ o ► mueve la paleta de forma continua; al soltar se detiene.
- [ ] CAÍDA: ◄ ► ▼ se repiten mientras se mantienen; ⟳ rota la pieza; ⤓ hace caer la pieza de golpe.
- [ ] ROCAS: se puede girar, propulsar y disparar a la vez (multitouch), y el overlay táctil antiguo ya no existe.
- [ ] Tocar los controles o el canvas no hace zoom, scroll ni selección de texto en la página.
- [ ] Al pulsar PAUSA o al terminar la partida no queda ninguna tecla "pegada" (ningún `keydown` sin su `keyup`).
- [ ] El HUD, los botones PAUSA/FIN/SALIR, el selector de tema y el modal de fin de juego son tocables y se leen a 360 px de ancho.
- [ ] Se puede guardar el score desde el modal en móvil y aparece en `/hall-of-fame`.
- [ ] En escritorio (1280×800) el teclado sigue funcionando en los 5 juegos y el aspecto es equivalente al anterior.
- [ ] El canvas mantiene su proporción lógica en todos los tamaños probados (sin deformación).
- [ ] `npm run lint` pasa sin errores nuevos.
- [ ] `npm run build` completa sin errores de TypeScript.

---

## Decisiones tomadas y descartadas

| Decisión                 | Elegida                                                        | Descartada                                             | Motivo                                                                                                         |
| ------------------------ | -------------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Controles                | Botones virtuales en pantalla                                  | Gestos (swipe/arrastre); híbrido por juego             | Un solo sistema predecible que cubre Rocas y Caída, que necesitan varias acciones                              |
| Emisión de input         | `KeyboardEvent` sintéticos sobre `window`                      | Callbacks/props nuevos en cada juego                   | Los 5 juegos ya escuchan `window`; no se toca su lógica de input ni su contrato `GameProps`                    |
| Redimensionado           | Cada juego escala su canvas (hook compartido + `setTransform`) | Escalar solo con CSS; recalcular coordenadas por juego | Respeta la decisión de redimensionar el canvas por juego y da imagen nítida, sin reescribir físicas/colisiones |
| Alcance de juegos        | Los 5                                                          | 4 simples; solo piloto                                 | Sistema único aplicado a todo el catálogo                                                                      |
| Orientación              | Solo portrait; landscape muestra el mismo layout               | Layout landscape dedicado; bloqueo de orientación      | Reduce el diseño a la mitad; landscape queda para un spec futuro                                               |
| Visibilidad de controles | `@media (pointer: coarse)`                                     | Detección por ancho de pantalla / botón de activar     | Un portátil con pantalla pequeña no debe mostrar controles; un tablet táctil sí                                |
| Rocas                    | Reemplazar su overlay propio por el componente compartido      | Mantener ambos                                         | Evita dos implementaciones del mismo control                                                                   |
| Alcance de layout        | Solo la página de juego                                        | Todo el sitio                                          | El objetivo es jugar; el resto de páginas ya tiene media queries                                               |

---

## Riesgos identificados

| Riesgo                                                                                                                          | Mitigación                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ROCAS ya llena su contenedor (`width/height: 100%`) con lógica basada en el tamaño real del canvas, no en un tamaño lógico fijo | Evaluar al implementar: si el juego usa `canvas.width/height` en vez de constantes, fijar un tamaño lógico (480×640) antes de aplicar el hook; si no es viable, mantener su comportamiento y solo adaptar contenedor y controles. Anotarlo en el spec al implementar |
| `ctx.setTransform` y el re-dimensionado reinician el canvas y pueden causar parpadeo o perder el contenido                      | Redimensionar solo cuando cambia `scale` (no en cada frame) y redibujar en el siguiente `requestAnimationFrame`                                                                                                                                                      |
| Cambiar el tamaño del canvas reinicia el efecto del juego si `scale` está en las dependencias del `useEffect` principal         | Guardar `scale` en un `ref` y leerlo desde el loop; no incluirlo en las dependencias del efecto que inicializa la partida                                                                                                                                            |
| Teclas "pegadas" si el dedo sale del botón o la partida se pausa                                                                | `onPointerCancel/Leave/Up` + `setPointerCapture`; emitir `keyup` de todas las teclas activas al desmontar y cuando `paused` pase a `true`                                                                                                                            |
| Altura insuficiente en móviles pequeños (canvas + HUD + controles)                                                              | `useResponsiveCanvas` calcula el alto disponible restando HUD y controles; permitir scroll vertical de la página como último recurso                                                                                                                                 |
| Barra de direcciones del navegador móvil cambia el alto del viewport                                                            | Usar `window.visualViewport` y unidades `dvh` en lugar de `vh`                                                                                                                                                                                                       |
| Eventos sintéticos no activan listeners que comprueban `e.isTrusted` o `e.code` en vez de `e.key`                               | Verificado en la revisión: los 5 juegos usan `e.key` (Rocas guarda `keys[e.key]`); mantener `key` como único campo en los eventos emitidos                                                                                                                           |
| El spec toca varias áreas (5 juegos + controles + layout)                                                                       | Plan por pasos: cada paso deja el sistema funcional, empezando por el juego más simple. Si el paso 4 se complica, dividir ROCAS en un spec aparte                                                                                                                    |
