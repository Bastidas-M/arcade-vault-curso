"use client";

import { useCallback, useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { TOUCH_LAYOUTS, type PadBinding, type PadControl, type TouchKey } from "@/lib/touchLayouts";

interface TouchControlsProps {
  /** id del juego (clave de TOUCH_LAYOUTS). Sin layout, no renderiza nada. */
  gameId: string;
  /** Al pasar a true se sueltan todas las teclas activas. */
  paused: boolean;
}

interface ActivePress {
  key: TouchKey;
  timer: ReturnType<typeof setInterval> | null;
}

// Flechas SVG del D-pad (gamepad MK-II).
const ARROWS: Record<"up" | "down" | "left" | "right", string> = {
  up: "M12 4 L20 16 L4 16 Z",
  right: "M8 4 L20 12 L8 20 Z",
  down: "M4 8 L20 8 L12 20 Z",
  left: "M16 4 L16 20 L4 12 Z",
};

const DPAD_ORDER = ["up", "right", "down", "left"] as const;

const FALLBACK_NAMES: Record<PadControl, string> = {
  up: "Arriba",
  down: "Abajo",
  left: "Izquierda",
  right: "Derecha",
  a: "Botón A",
  b: "Botón B",
};

function emit(type: "keydown" | "keyup", key: TouchKey) {
  window.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
}

export default function TouchControls({ gameId, paused }: TouchControlsProps) {
  const layout = TOUCH_LAYOUTS[gameId];
  // pointerId -> botón presionado (soporta multitouch)
  const active = useRef(new Map<number, ActivePress>());

  // pointerId -> botón iluminado (.on). Se maneja por DOM para que varios dedos
  // puedan iluminar varios botones a la vez sin re-render (también toques únicos).
  const lit = useRef(new Map<number, HTMLElement>());

  const release = useCallback((pointerId: number) => {
    lit.current.get(pointerId)?.classList.remove("on");
    lit.current.delete(pointerId);

    const press = active.current.get(pointerId);
    if (!press) return;
    active.current.delete(pointerId);
    if (press.timer) clearInterval(press.timer);
    emit("keyup", press.key);
  }, []);

  const releaseAll = useCallback(() => {
    const ids = new Set([...active.current.keys(), ...lit.current.keys()]);
    for (const id of ids) release(id);
  }, [release]);

  // Sin teclas "pegadas": al pausar, al perder el foco y al desmontar.
  useEffect(() => {
    if (paused) releaseAll();
  }, [paused, releaseAll]);

  useEffect(() => {
    window.addEventListener("blur", releaseAll);
    return () => {
      window.removeEventListener("blur", releaseAll);
      releaseAll();
    };
  }, [releaseAll]);

  if (!layout) return null;

  const press = (e: PointerEvent<HTMLButtonElement>, b: PadBinding) => {
    e.preventDefault();
    if (paused || active.current.has(e.pointerId)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.classList.add("on");
    lit.current.set(e.pointerId, e.currentTarget);

    emit("keydown", b.key);
    if (b.repeatMs) {
      const timer = setInterval(() => emit("keydown", b.key), b.repeatMs);
      active.current.set(e.pointerId, { key: b.key, timer });
    } else if (b.hold) {
      active.current.set(e.pointerId, { key: b.key, timer: null });
    } else {
      emit("keyup", b.key); // toque único
    }
  };

  // Botón de la carcasa; sin binding => deshabilitado y sin emitir eventos.
  const renderButton = (control: PadControl, className: string, children: ReactNode) => {
    const b = layout[control];
    return (
      <button
        key={control}
        type="button"
        className={className}
        data-control={control}
        data-key={b ? (b.key === " " ? "Space" : b.key) : undefined}
        aria-label={b?.name ?? FALLBACK_NAMES[control]}
        disabled={!b}
        tabIndex={-1}
        onPointerDown={(e) => b && press(e, b)}
        onPointerUp={(e) => release(e.pointerId)}
        onPointerCancel={(e) => release(e.pointerId)}
        onLostPointerCapture={(e) => release(e.pointerId)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {children}
      </button>
    );
  };

  const letter = (l: string) => (
    <>
      <span className="ab-ring" aria-hidden="true" />
      <span className="ab-letter" aria-hidden="true">
        {l}
      </span>
    </>
  );

  return (
    <div className="touch-controls gp" role="group" aria-label="Gamepad" data-game={gameId}>
      <div className="gp-body">
        <div className="gp-col gp-col-left">
          <div className="gp-dpad">
            {DPAD_ORDER.map((dir) =>
              renderButton(
                dir,
                `dp dp-${dir}`,
                <svg className="dp-arrow" viewBox="0 0 24 24" aria-hidden="true">
                  <path d={ARROWS[dir]} fill="currentColor" />
                </svg>
              )
            )}
            <div className="dp-hub" aria-hidden="true">
              <span className="dp-hub-gem" />
            </div>
          </div>
        </div>
        <div className="gp-col gp-col-right">
          <div className="gp-actions">
            {renderButton("b", "ab b", letter("B"))}
            {renderButton("a", "ab a", letter("A"))}
          </div>
        </div>
      </div>
    </div>
  );
}
