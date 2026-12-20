"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

/** Alto del marco CRT bajo la pantalla (barra inferior + padding), en px. */
const CRT_CHROME = 60;
/** Separación entre el CRT y los controles táctiles (px). */
const TOUCH_CONTROLS_GAP = 16;
/**
 * En táctil, la escala nunca baja de esta fracción de la escala por ancho:
 * si no cabe todo sin scroll, la página hace scroll en vez de encoger el juego.
 */
const COARSE_MIN_WIDTH_FRACTION = 0.7;
/** Margen inferior mínimo en escritorio (px). */
const DESKTOP_BOTTOM_MARGIN = 24;

export interface ResponsiveCanvas {
  /** Ref del contenedor cuyo ancho se mide. Debe envolver al <canvas>. */
  ref: RefObject<HTMLDivElement | null>;
  /** Factor de escala lógico → CSS px. */
  scale: number;
  /** Ancho CSS del canvas (logicalW × scale, redondeado). */
  cssW: number;
  /** Alto CSS del canvas (logicalH × scale, redondeado). */
  cssH: number;
}

/**
 * Calcula el tamaño al que debe dibujarse un canvas de `logicalW × logicalH`
 * para caber en su contenedor y en el viewport visible, sin deformarse.
 *
 * scale = min(anchoContenedor / logicalW, altoDisponible / logicalH, maxScale)
 *
 * El juego debe asignar `canvas.width = cssW`, `canvas.height = cssH` y dibujar
 * con `ctx.setTransform(scale, 0, 0, scale, 0, 0)`; la lógica sigue en
 * coordenadas lógicas.
 */
export function useResponsiveCanvas(
  logicalW: number,
  logicalH: number,
  maxScale = 1.5
): ResponsiveCanvas {
  const ref = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;

    const availW = el.clientWidth;
    const vv = window.visualViewport;
    const viewportH = vv ? vv.height : window.innerHeight;
    // Posición en el documento (no depende del scroll actual).
    const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY);
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    let reserve = DESKTOP_BOTTOM_MARGIN;
    if (coarse) {
      // Reserva el alto real de los controles táctiles montados junto al juego.
      const controls = el
        .closest(".av-player")
        ?.querySelector<HTMLElement>(".touch-controls");
      const controlsH = controls ? controls.offsetHeight : 0;
      reserve = CRT_CHROME + (controlsH > 0 ? controlsH + TOUCH_CONTROLS_GAP : 0);
    }
    const availH = viewportH - top - reserve;

    if (availW <= 0) return;

    const widthScale = Math.min(availW / logicalW, maxScale);
    let next = widthScale;
    // Si aún no hay alto utilizable (layout sin resolver), solo limita por ancho.
    if (availH > 0) next = Math.min(next, availH / logicalH);
    // En táctil, prefiere scroll a un juego diminuto.
    if (coarse) next = Math.max(next, widthScale * COARSE_MIN_WIDTH_FRACTION);
    // Evita escalas absurdas en viewports diminutos.
    next = Math.max(next, 0.25);

    setScale((prev) => (Math.abs(prev - next) < 0.001 ? prev : next));
  }, [logicalW, logicalH, maxScale]);

  useEffect(() => {
    measure();

    const el = ref.current;
    const ro = new ResizeObserver(measure);
    if (el) ro.observe(el);
    // El alto del HUD y de los controles también afecta al espacio disponible.
    const player = el?.closest(".av-player");
    if (player) ro.observe(player);

    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, [measure]);

  return {
    ref,
    scale,
    cssW: Math.round(logicalW * scale),
    cssH: Math.round(logicalH * scale),
  };
}
