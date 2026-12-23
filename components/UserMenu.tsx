"use client";

import { useEffect, useRef, useState } from "react";
import type { User } from "@/lib/types";

interface UserMenuProps {
  user: User;
  onAccount: () => void;
  onSignOut: () => void;
}

/** "PX_KAI" → "PK"; "MARINO" → "MA". */
const initials = (name: string) => {
  const parts = name.split("_").filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
};

export default function UserMenu({ user, onAccount, onSignOut }: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const choose = (action: () => void) => {
    setOpen(false);
    action();
  };

  return (
    <div className="user-menu" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="user-avatar"
        aria-label={`Cuenta de ${user.name}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {initials(user.name)}
      </button>
      {open && (
        <div className="user-dropdown">
          <div className="user-dropdown-head">
            <div className="user-dropdown-name">{user.name}</div>
            <div className="user-dropdown-email">{user.email}</div>
          </div>
          <button type="button" onClick={() => choose(onAccount)}>
            Mi cuenta
          </button>
          <button type="button" className="danger" onClick={() => choose(onSignOut)}>
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  );
}
