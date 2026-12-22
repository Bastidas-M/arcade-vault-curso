"use client";

import { useLayoutEffect, useState } from "react";
import { useUser } from "@/context/UserContext";
import { createClient } from "@/lib/supabase/client";
import type { Route } from "@/lib/types";

interface AuthProps {
  navigate: (r: Route) => void;
  /** Llegó desde un enlace de confirmación que no pudo crear la sesión. */
  confirmNotice?: boolean;
}

const USERNAME_PATTERN = /^[A-Z0-9_]{3,10}$/;
const MIN_PASSWORD = 8;

const ERRORS: Record<string, string> = {
  invalid_credentials: "Email o contraseña incorrectos.",
  email_not_confirmed: "Todavía no has confirmado tu email.",
  email_address_invalid: "Ese email no es válido.",
  email_address_not_authorized: "No podemos enviar correos a esa dirección.",
  weak_password: "Esa contraseña es demasiado débil. Usa una más larga.",
  over_email_send_rate_limit: "Se han enviado demasiados correos. Espera un rato y reintenta.",
  over_request_rate_limit: "Demasiados intentos. Espera un momento y reintenta.",
  // El trigger de `profiles` falla si el usuario se ocupó entre la comprobación y el registro.
  unexpected_failure: "No se pudo crear la cuenta. Prueba con otro usuario.",
};

const errorText = (code: string | undefined) =>
  ERRORS[code ?? ""] ?? "Algo ha fallado. Revisa tu conexión y reintenta.";

const confirmUrl = () => `${window.location.origin}/auth/confirm`;

export default function Auth({ navigate, confirmNotice = false }: AuthProps) {
  const { user, loading, signOut } = useUser();
  const [tab, setTab] = useState<"in" | "up">("in");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [sentTo, setSentTo] = useState("");

  const clearMessages = () => {
    setError("");
    setInfo("");
    setUnconfirmed(false);
  };

  // Cache Components conserva el estado de la ruta al salir: se limpia para no
  // volver a un formulario a medio enviar ni con la contraseña escrita.
  useLayoutEffect(
    () => () => {
      setPass("");
      setBusy(false);
      setError("");
      setInfo("");
      setUnconfirmed(false);
      setSentTo("");
    },
    []
  );

  const register = async () => {
    if (!USERNAME_PATTERN.test(username)) {
      setError("El usuario debe tener de 3 a 10 letras, números o guiones bajos.");
      return;
    }
    if (pass.length < MIN_PASSWORD) {
      setError(`La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`);
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const { data: taken, error: lookupError } = await supabase
      .from("profiles")
      .select("id")
      .eq("username", username)
      .maybeSingle();

    if (lookupError || taken) {
      setError(taken ? `El usuario ${username} ya está en uso.` : errorText(undefined));
      setBusy(false);
      return;
    }

    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password: pass,
      options: { data: { username }, emailRedirectTo: confirmUrl() },
    });

    setBusy(false);
    if (signUpError) {
      setError(errorText(signUpError.code));
      return;
    }
    setPass("");
    setSentTo(email);
  };

  const signIn = async () => {
    setBusy(true);
    const { error: signInError } = await createClient().auth.signInWithPassword({
      email,
      password: pass,
    });

    if (signInError) {
      setError(errorText(signInError.code));
      setUnconfirmed(signInError.code === "email_not_confirmed");
      setBusy(false);
      return;
    }
    // `busy` sigue activo hasta salir, para que no asome el panel de cuenta.
    navigate({ name: "biblioteca" });
  };

  const resend = async (to: string) => {
    clearMessages();
    setBusy(true);
    const { error: resendError } = await createClient().auth.resend({
      type: "signup",
      email: to,
      options: { emailRedirectTo: confirmUrl() },
    });
    setBusy(false);
    if (resendError) setError(errorText(resendError.code));
    else setInfo("Correo reenviado.");
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    void (tab === "up" ? register() : signIn());
  };

  const changeTab = (next: "in" | "up") => {
    setTab(next);
    setSentTo("");
    clearMessages();
  };

  const messages = (
    <div aria-live="polite">
      {error && <p className="auth-msg error">{error}</p>}
      {info && <p className="auth-msg">{info}</p>}
    </div>
  );

  const header = (
    <div className="auth-header">
      <div className="mark" />
      <h2 className="neon-cyan">ARCADE VAULT</h2>
      <div
        className="mono"
        style={{ fontSize: 11, color: "var(--ink-faint)", letterSpacing: "0.16em", marginTop: 6 }}
      >
        ACCESO AL SISTEMA · v2.6
      </div>
    </div>
  );

  let body: React.ReactNode;

  if ((loading || user) && !busy) {
    body = user ? (
      <div className="auth-account">
        <p>Has iniciado sesión como</p>
        <div className="player-name neon-yellow">{user.name}</div>
        <p className="player-email">{user.email}</p>
        <button className="btn lg" type="button" onClick={() => navigate({ name: "biblioteca" })}>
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
    );
  } else if (sentTo) {
    body = (
      <div className="auth-account">
        <div className="player-name neon-green">REVISA TU CORREO</div>
        <p>
          Enviamos un enlace de confirmación a <strong>{sentTo}</strong>. Ábrelo en este mismo
          navegador para entrar.
        </p>
        {messages}
        <button className="btn lg" type="button" disabled={busy} onClick={() => resend(sentTo)}>
          {busy ? "ENVIANDO…" : "REENVIAR CORREO"}
        </button>
        <button className="btn ghost" type="button" onClick={() => changeTab("in")}>
          INICIAR SESIÓN
        </button>
      </div>
    );
  } else {
    body = (
      <>
        <div className="auth-tabs">
          <button
            type="button"
            className={tab === "in" ? "on" : ""}
            onClick={() => changeTab("in")}
          >
            INICIAR SESIÓN
          </button>
          <button
            type="button"
            className={tab === "up" ? "on" : ""}
            onClick={() => changeTab("up")}
          >
            CREAR CUENTA
          </button>
        </div>

        {confirmNotice && (
          <p className="auth-msg">
            Inicia sesión para continuar. Si el enlace había caducado, te ofreceremos enviar otro.
          </p>
        )}

        <form onSubmit={submit}>
          {tab === "up" && (
            <div className="field slide-in">
              <label htmlFor="auth-username">Usuario</label>
              <input
                id="auth-username"
                value={username}
                onChange={(e) => setUsername(e.target.value.toUpperCase())}
                maxLength={10}
                autoComplete="username"
                placeholder="PX_KAI"
                required
              />
              <span className="auth-hint">Así saldrás en el Salón de la Fama.</span>
            </div>
          )}
          <div className="field">
            <label htmlFor="auth-email">Correo electrónico</label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="jugador@vault.gg"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="auth-password">Contraseña</label>
            <input
              id="auth-password"
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              autoComplete={tab === "up" ? "new-password" : "current-password"}
              placeholder="••••••••"
              required
            />
            {tab === "up" && <span className="auth-hint">Mínimo {MIN_PASSWORD} caracteres.</span>}
          </div>

          {messages}
          {unconfirmed && (
            <button
              className="btn ghost"
              type="button"
              style={{ width: "100%", marginBottom: 10 }}
              disabled={busy}
              onClick={() => resend(email)}
            >
              REENVIAR CORREO
            </button>
          )}

          <button
            className="btn lg"
            type="submit"
            style={{ width: "100%", marginTop: 8 }}
            disabled={busy}
          >
            {tab === "in"
              ? busy
                ? "ENTRANDO…"
                : "ENTRAR AL VAULT"
              : busy
                ? "CREANDO…"
                : "CREAR CUENTA"}
          </button>
        </form>

        <button
          className="btn ghost"
          type="button"
          style={{ width: "100%", marginTop: 10 }}
          onClick={() => navigate({ name: "biblioteca" })}
        >
          JUGAR COMO INVITADO
        </button>

        <div
          style={{
            marginTop: 18,
            textAlign: "center",
            fontSize: 11,
            color: "var(--ink-faint)",
            letterSpacing: "0.1em",
          }}
        >
          AL ENTRAR ACEPTAS LOS TÉRMINOS DEL SALÓN ARCADE
        </div>
      </>
    );
  }

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        {header}
        {body}
      </div>
    </div>
  );
}
