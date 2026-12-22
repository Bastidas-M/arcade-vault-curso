"use client";

import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@/lib/types";

interface UserContextValue {
  user: User | null;
  /** true mientras no se sabe todavía si hay sesión. */
  loading: boolean;
  signOut: () => Promise<void>;
}

interface SessionUser {
  id: string;
  email: string;
  /** Usuario escrito al registrarse; solo se usa si no se puede leer `profiles`. */
  fallbackName: string;
}

const UserContext = createContext<UserContextValue | null>(null);

export function UserProvider({ children }: { children: ReactNode }) {
  // undefined: aún sin respuesta; null: sin sesión.
  const [session, setSession] = useState<SessionUser | null | undefined>(undefined);
  const [profile, setProfile] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    const supabase = createClient();
    // Emite INITIAL_SESSION al suscribirse. No llamar a Supabase dentro del callback: se bloquea.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      const u = next?.user;
      setSession(
        u
          ? {
              id: u.id,
              email: u.email ?? "",
              fallbackName: String(u.user_metadata.username ?? "").toUpperCase(),
            }
          : null
      );
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.id;
  const fallbackName = session?.fallbackName;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    createClient()
      .from("profiles")
      .select("username")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setProfile({ id: userId, name: data?.username ?? fallbackName ?? "" });
      });
    return () => {
      cancelled = true;
    };
  }, [userId, fallbackName]);

  const user: User | null =
    session && profile?.id === session.id
      ? { id: session.id, name: profile.name, email: session.email }
      : null;
  const loading = session === undefined || (session !== null && user === null);

  const signOut = async () => {
    await createClient().auth.signOut();
  };

  return <UserContext.Provider value={{ user, loading, signOut }}>{children}</UserContext.Provider>;
}

export function useUser(): UserContextValue {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error("useUser must be used inside UserProvider");
  return ctx;
}
