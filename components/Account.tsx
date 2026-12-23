"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/context/UserContext";
import type { Route } from "@/lib/types";

interface AccountProps {
  navigate: (r: Route) => void;
}

export default function Account({ navigate }: AccountProps) {
  const { user, loading, signOut } = useUser();
  const router = useRouter();
  const signedOut = !loading && !user;

  // La sesión puede cerrarse estando aquí (barra, otra pestaña): el proxy solo actúa al navegar.
  useEffect(() => {
    if (signedOut) router.replace("/auth");
  }, [signedOut, router]);

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark" />
          <h1 className="neon-cyan">MI CUENTA</h1>
        </div>

        {user ? (
          <div className="auth-account">
            <p>Has iniciado sesión como</p>
            <div className="player-name neon-yellow">{user.name}</div>
            <p className="player-email">{user.email}</p>
            <button
              className="btn lg"
              type="button"
              onClick={() => navigate({ name: "biblioteca" })}
            >
              IR A LA BIBLIOTECA
            </button>
            <button className="btn ghost" type="button" onClick={() => void signOut()}>
              CERRAR SESIÓN
            </button>
          </div>
        ) : (
          <p className="auth-msg" role="status">
            Comprobando tu sesión…
          </p>
        )}
      </div>
    </div>
  );
}
