// Mapeo del gamepad neón (SPEC 11) a las teclas de cada juego.
// Los botones emiten KeyboardEvent sintéticos sobre `window`, así que cada juego
// reutiliza su manejo de teclado actual.

export type TouchKey = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight" | " ";

/** Controles físicos de la carcasa: D-pad (4) + botones B y A. */
export type PadControl = "up" | "down" | "left" | "right" | "a" | "b";

export interface PadBinding {
  key: TouchKey;
  /** Texto accesible (aria-label). */
  name: string;
  /**
   * true: keydown al presionar y keyup al soltar (Rocas, Bloque Buster).
   * false/omitido (y sin repeatMs): toque único, keydown seguido de keyup inmediato.
   */
  hold?: boolean;
  /** Si existe, reemite keydown cada N ms mientras esté presionado (Caída). */
  repeatMs?: number;
}

/** Control ausente del mapa => botón deshabilitado en la carcasa. */
export type TouchLayout = Partial<Record<PadControl, PadBinding>>;

export type TouchLayouts = Record<string, TouchLayout>; // clave: id del juego

const UP: PadBinding = { key: "ArrowUp", name: "Arriba" };
const DOWN: PadBinding = { key: "ArrowDown", name: "Abajo" };
const LEFT: PadBinding = { key: "ArrowLeft", name: "Izquierda" };
const RIGHT: PadBinding = { key: "ArrowRight", name: "Derecha" };

export const TOUCH_LAYOUTS: TouchLayouts = {
  serpiente: { up: UP, down: DOWN, left: LEFT, right: RIGHT },
  "cruce-neon": { up: UP, down: DOWN, left: LEFT, right: RIGHT },
  frogger: { up: UP, down: DOWN, left: LEFT, right: RIGHT },
  "bloque-buster": {
    left: { ...LEFT, hold: true },
    right: { ...RIGHT, hold: true },
  },
  caida: {
    left: { ...LEFT, repeatMs: 130 },
    right: { ...RIGHT, repeatMs: 130 },
    down: { ...DOWN, name: "Bajar", repeatMs: 70 },
    b: { key: "ArrowUp", name: "Rotar" },
    a: { key: " ", name: "Caída rápida" },
  },
  rocas: {
    left: { ...LEFT, name: "Girar izquierda", hold: true },
    right: { ...RIGHT, name: "Girar derecha", hold: true },
    b: { key: "ArrowUp", name: "Propulsión", hold: true },
    a: { key: " ", name: "Disparar", hold: true },
  },
};
