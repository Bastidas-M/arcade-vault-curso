"use client";

import { useCallback, useEffect, useRef, type PointerEvent } from "react";
import { TOUCH_LAYOUTS, type TouchButton, type TouchKey } from "@/lib/touchLayouts";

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

function emit(type: "keydown" | "keyup", key: TouchKey) {
  window.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
}

export default function TouchControls({ gameId, paused }: TouchControlsProps) {
  const layout = TOUCH_LAYOUTS[gameId];
  // pointerId -> botón presionado (soporta multitouch)
  const active = useRef(new Map<number, ActivePress>());

  const release = useCallback((pointerId: number) => {
    const press = active.current.get(pointerId);
    if (!press) return;
    active.current.delete(pointerId);
    if (press.timer) clearInterval(press.timer);
    emit("keyup", press.key);
  }, []);

  const releaseAll = useCallback(() => {
    for (const id of Array.from(active.current.keys())) release(id);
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

  const press = (e: PointerEvent<HTMLButtonElement>, b: TouchButton) => {
    e.preventDefault();
    if (paused || active.current.has(e.pointerId)) return;
    e.currentTarget.setPointerCapture(e.pointerId);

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

  const renderButton = (b: TouchButton) => (
    <button
      key={`${b.key}-${b.label}`}
      type="button"
      className="touch-btn"
      data-key={b.key === " " ? "Space" : b.key}
      aria-label={b.name}
      tabIndex={-1}
      onPointerDown={(e) => press(e, b)}
      onPointerUp={(e) => release(e.pointerId)}
      onPointerCancel={(e) => release(e.pointerId)}
      onLostPointerCapture={(e) => release(e.pointerId)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {b.label}
    </button>
  );

  return (
    <div className={`touch-controls touch-${layout.kind}`} data-game={gameId}>
      {layout.kind === "split" ? (
        <>
          <div className="touch-group">
            {layout.buttons.filter((b) => b.side === "left").map(renderButton)}
          </div>
          <div className="touch-group">
            {layout.buttons.filter((b) => b.side === "right").map(renderButton)}
          </div>
        </>
      ) : (
        layout.buttons.map(renderButton)
      )}
    </div>
  );
}
