// Layouts de controles táctiles por juego (SPEC 10).
// Los botones emiten KeyboardEvent sintéticos sobre `window`, así que cada juego
// reutiliza su manejo de teclado actual.

export type TouchKey = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight" | " ";

export interface TouchButton {
  key: TouchKey;
  /** Glifo mostrado: '◄' '►' '▲' '▼' '⟳' '⤓' '●' */
  label: string;
  /** Texto accesible (aria-label). */
  name: string;
  /**
   * true: keydown al presionar y keyup al soltar (Rocas, Bloque Buster).
   * false/omitido (y sin repeatMs): toque único, keydown seguido de keyup inmediato.
   */
  hold?: boolean;
  /** Si existe, reemite keydown cada N ms mientras esté presionado (Caída). */
  repeatMs?: number;
  /** Solo en layouts 'split': lado de la pantalla donde se coloca el botón. */
  side?: "left" | "right";
}

export interface TouchLayout {
  /** dpad: cruz de 4 direcciones · row: fila única · split: grupos izquierda/derecha. */
  kind: "dpad" | "row" | "split";
  buttons: TouchButton[];
}

export type TouchLayouts = Record<string, TouchLayout>;

const LEFT: TouchButton = { key: "ArrowLeft", label: "◄", name: "Izquierda" };
const RIGHT: TouchButton = { key: "ArrowRight", label: "►", name: "Derecha" };
const UP: TouchButton = { key: "ArrowUp", label: "▲", name: "Arriba" };
const DOWN: TouchButton = { key: "ArrowDown", label: "▼", name: "Abajo" };

export const TOUCH_LAYOUTS: TouchLayouts = {
  serpiente: { kind: "dpad", buttons: [UP, LEFT, RIGHT, DOWN] },
  "cruce-neon": { kind: "dpad", buttons: [UP, LEFT, RIGHT, DOWN] },
  "bloque-buster": {
    kind: "row",
    buttons: [
      { ...LEFT, hold: true },
      { ...RIGHT, hold: true },
    ],
  },
  caida: {
    kind: "split",
    buttons: [
      { ...LEFT, repeatMs: 130, side: "left" },
      { ...DOWN, name: "Bajar", repeatMs: 70, side: "left" },
      { ...RIGHT, repeatMs: 130, side: "left" },
      { key: "ArrowUp", label: "⟳", name: "Rotar", side: "right" },
      { key: " ", label: "⤓", name: "Caída rápida", side: "right" },
    ],
  },
  rocas: {
    kind: "split",
    buttons: [
      { ...LEFT, name: "Girar izquierda", hold: true, side: "left" },
      { ...RIGHT, name: "Girar derecha", hold: true, side: "left" },
      { ...UP, name: "Propulsión", hold: true, side: "right" },
      { key: " ", label: "●", name: "Disparar", hold: true, side: "right" },
    ],
  },
};
