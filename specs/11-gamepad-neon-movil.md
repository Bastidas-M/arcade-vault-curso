# SPEC 11 — Gamepad neón en móvil (estilo MK-II)

> **Estado:** Aprobado
> **Depende de:** SPEC 10 (juegos en móvil: `TouchControls`, `lib/touchLayouts.ts`, estilos `.touch-*`).
> **Fecha:** 2026-12-20
> **Objetivo:** Que los controles táctiles de los 5 juegos luzcan como el gamepad de referencia `references/gamepad-assets/` (carcasa neón, D-pad con hub central, botones circulares B/A), manteniendo el sistema de eventos de teclado sintéticos del SPEC 10.

---

## Alcance

**Incluido:**

- Rediseño visual de `components/TouchControls.tsx` según `references/gamepad-assets/gamepad.html` y `gamepad-neon.png`:
  - Carcasa `.gp` (gradiente oscuro, borde cian tenue, borde interior, textura de puntos, sombra neón).
  - D-pad en cruz con 4 botones (flechas SVG) y hub central con gema cian pulsante (`.dp-hub`).
  - Botones circulares **B** (cian) y **A** (magenta) con anillo punteado al presionar (`.ab`, `.ab-ring`).
  - Estado presionado visual (`.on`/`:active`): botón hundido + brillo.
- **Carcasa única para los 5 juegos**: siempre se muestra el D-pad completo y los botones A/B. Los botones sin función en el juego actual quedan **deshabilitados** (atenuados, sin emitir eventos).
- Nuevo mapeo en `lib/touchLayouts.ts`: cada juego declara qué controles usa del gamepad (`up/down/left/right/a/b`), su `key`, `hold`/`repeatMs` y un `name` accesible. Se elimina la distinción visual `dpad | row | split`.
- Mapeo por juego:

| Juego           | D-pad                  | B                           | A                      |
| --------------- | ---------------------- | --------------------------- | ---------------------- |
| `serpiente`     | ▲ ▼ ◄ ► (direcciones)  | —                           | —                      |
| `cruce-neon`    | ▲ ▼ ◄ ► (saltos)       | —                           | —                      |
| `bloque-buster` | ◄ ► (hold)             | —                           | —                      |
| `caida`         | ◄ ► ▼ (con `repeatMs`) | rotar (`ArrowUp`)           | caída rápida (`" "`)   |
| `rocas`         | ◄ ► girar (hold)       | propulsar (`ArrowUp`, hold) | disparar (`" "`, hold) |

- Controles solo en dispositivos táctiles (`@media (pointer: coarse)`), igual que el SPEC 10.
- Versión compacta `@media (max-width: 620px)` tomada de la referencia (D-pad 144 px, botones D-pad 46 px, A/B 64 px) sin bajar de la zona táctil mínima definida en "Decisiones".
- Validación visual contra `gamepad-neon.png` con capturas Playwright.

**Fuera de alcance:**

- Mostrar el gamepad en escritorio con ratón (se mantiene oculto con `pointer: fine`).
- Soporte de teclado WASD/Z/X/J/K del HTML de referencia (los juegos conservan sus teclas actuales).
- Layout landscape, háptica, sonido, gestos, gamepad físico.
- Cambios de reglas, velocidad o balance de los juegos; cambios en su lógica de input.
- Adaptar otras páginas del sitio.

---

## Modelo de datos

Reemplaza los tipos de `lib/touchLayouts.ts` del SPEC 10 (`TouchLayout.kind`, `side`, `label` pasan a ser innecesarios):

```ts
type TouchKey = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight" | " ";
type PadControl = "up" | "down" | "left" | "right" | "a" | "b";

interface PadBinding {
  key: TouchKey;
  name: string; // aria-label en español
  hold?: boolean; // keydown al presionar, keyup al soltar
  repeatMs?: number; // reemite keydown cada N ms mientras esté presionado
}

// Controles ausentes del mapa => botón deshabilitado
type TouchLayout = Partial<Record<PadControl, PadBinding>>;
type TouchLayouts = Record<string, TouchLayout>; // clave: id del juego
```

No hay cambios en Supabase ni datos persistentes.

---

## Plan de implementación

1. Reescribir tipos y `TOUCH_LAYOUTS` en `lib/touchLayouts.ts` con el mapeo por juego de la tabla de Alcance. `npm run lint` pasa (el componente se adapta en el paso 2).
2. Reescribir el markup de `components/TouchControls.tsx`: carcasa `.gp`, D-pad con SVG y hub, botones B/A con `.ab-ring`. Conservar la lógica de eventos del SPEC 10 (`pointerdown/up/cancel`, `setPointerCapture`, multitouch, `releaseAll` al pausar/blur/desmontar, `emit` de `KeyboardEvent`). Botones sin binding: `disabled` + `aria-disabled`, sin emitir.
3. Reemplazar en `app/globals.css` los bloques `.touch-controls/.touch-group/.touch-row/.touch-dpad/.touch-btn` por los estilos de la carcasa (`.gp`, `.dp`, `.dp-hub`, `.ab`, estados presionado y deshabilitado), usando los tokens existentes (`--cyan`, `--magenta`, `--pixel`) en vez de duplicar variables. Mantener `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none` y visibilidad solo con `@media (pointer: coarse)`.
4. Añadir la media query compacta (≤ 620 px) y comprobar que el gamepad cabe sin scroll horizontal a 360 px junto al canvas (el cálculo de alto disponible de `useResponsiveCanvas` debe seguir descontando la altura real del gamepad; ajustar si cambia).
5. Estado presionado visual: usar `:active` y/o una clase `.on` controlada por el estado de pointer para soportar multitouch (varios botones brillando a la vez).
6. Probar con Playwright (360×740 y 390×844, `hasTouch`, `pointer: coarse`) los 5 juegos: capturas en `.playwright-screenshots/` comparadas con `references/gamepad-assets/gamepad-neon.png`; verificar acciones, pausa sin teclas pegadas y regresión de escritorio (gamepad oculto, teclado funciona). Puede delegarse al agente `mobile-porter`.
7. `npm run lint` y `npm run build` sin errores.

---

## Criterios de aceptación

- [ ] En emulación táctil el gamepad tiene carcasa neón, D-pad en cruz con hub central y botones circulares B (cian) y A (magenta), visualmente equivalente a `gamepad-neon.png`.
- [ ] Los 5 juegos muestran la misma carcasa con D-pad completo y A/B.
- [ ] Los botones sin función en el juego actual aparecen atenuados y no emiten eventos al tocarlos.
- [ ] SERPIENTE y CRUCE NEÓN: los 4 botones del D-pad funcionan como en el SPEC 10.
- [ ] BLOQUE BUSTER: mantener ◄ o ► mueve la paleta de forma continua; al soltar se detiene.
- [ ] CAÍDA: ◄ ► ▼ se repiten mientras se mantienen; B rota; A hace caer la pieza de golpe.
- [ ] ROCAS: se puede girar (D-pad), propulsar (B) y disparar (A) a la vez (multitouch).
- [ ] Un botón presionado se ve hundido y con brillo; varios botones pueden verse presionados a la vez.
- [ ] Al pausar, terminar o desmontar no queda ningún `keydown` sin su `keyup`.
- [ ] A 360×740 el gamepad y el canvas caben sin scroll horizontal y los botones miden ≥ 44×44 px.
- [ ] Tocar el gamepad no produce zoom, scroll ni selección de texto.
- [ ] En escritorio (1280×800, `pointer: fine`) el gamepad no se muestra y el teclado funciona en los 5 juegos.
- [ ] `npm run lint` pasa sin errores nuevos.
- [ ] `npm run build` completa sin errores de TypeScript.

---

## Decisiones tomadas y descartadas

| Decisión                                | Elegida                                                                                     | Descartada                                                                                    | Motivo                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Layout                                  | Carcasa única con D-pad completo + A/B siempre                                              | Mostrar solo los controles usados; mantener layouts `dpad/row/split` con solo el estilo nuevo | Aspecto idéntico a la referencia y consistente en todo el catálogo       |
| Botones sin función                     | Deshabilitados/atenuados                                                                    | Ocultarlos                                                                                    | Mantiene la forma del gamepad; el usuario ve qué controles no aplican    |
| A/B                                     | CAÍDA: B=rotar, A=caída rápida; ROCAS: B=propulsar, A=disparar                              | Glifos del juego (⟳ ⤓ ▲ ●) en los botones                                                     | Fidelidad a la referencia (letras B/A)                                   |
| Emisión de input                        | Se conserva `KeyboardEvent` sintético sobre `window` (SPEC 10)                              | Callbacks nuevos por juego                                                                    | No se toca la lógica de input de los juegos                              |
| Implementación                          | Estilar el componente existente, copiar estilos de la referencia usando tokens del proyecto | Incrustar `gamepad.html` tal cual                                                             | Evita variables CSS duplicadas y mantiene eventos/multitouch ya probados |
| Visibilidad                             | `@media (pointer: coarse)`                                                                  | Mostrarlo también en escritorio                                                               | Decidido: solo táctil, como el SPEC 10                                   |
| Teclado de la referencia (WASD/Z/X/J/K) | No se incluye                                                                               | Replicarlo                                                                                    | Los juegos ya tienen su manejo de teclas; fuera de alcance               |

---

## Riesgos identificados

| Riesgo                                                                                                       | Mitigación                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| El gamepad de la referencia (~156 px de alto del D-pad + carcasa) quita altura al canvas en móviles pequeños | `useResponsiveCanvas` descuenta la altura real del gamepad; usar la versión compacta ≤ 620 px; scroll vertical como último recurso |
| Zona táctil de 46 px del D-pad compacto de la referencia es menor que los 56–60 px del SPEC 10               | Mantener ≥ 44 px (mínimo HIG) y separar los botones; si dificulta jugar, subir a 52 px y reducir márgenes de la carcasa            |
| Presionado multitouch: `:active` solo refleja un puntero                                                     | Clase `.on` controlada por estado de pointer, además de `:active`                                                                  |
| Efectos (sombras, gradientes, `filter: drop-shadow`) costosos en móviles de gama baja                        | Evitar animaciones salvo el pulso del hub; sin `backdrop-filter`                                                                   |
| Cambiar el markup rompe `data-key` usados por pruebas/estilos previos                                        | Mantener `data-key` con los nombres del SPEC 10 (`ArrowUp`, `Space`…) o actualizar todas las referencias en el mismo paso          |
