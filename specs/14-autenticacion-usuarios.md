# SPEC 14 — Registro, login y autenticación

> **Estado:** Implementado
> **Depende de:** SPEC 04 (`04-integracion-supabase-base.md`), SPEC 05 (`05-supabase-leaderboard.md`).
> **Fecha:** 2026-12-22
> **Objetivo:** Que los jugadores creen una cuenta e inicien sesión con Supabase Auth, y que solo ellos puedan guardar puntuaciones.

---

## Por qué existe este spec

`/auth` es solo visual: `components/Auth.tsx` guarda un nombre en `localStorage` (`av_user`) sin validar nada, y la tabla `scores` acepta `INSERT` de cualquiera.

---

## Alcance

**Incluido:**

- Registro (usuario, email, contraseña) con confirmación por email, login (email, contraseña) y cierre de sesión.
- Las pestañas actuales de `/auth`, con estados de carga, error, "revisa tu correo" y "reenviar correo".
- `/auth` con sesión muestra un panel de cuenta (usuario, email, "Cerrar sesión").
- Los invitados juegan, pero no guardan puntuación.
- Tabla `profiles`, columna `scores.user_id` y nuevas políticas RLS.

**Fuera de alcance (para otros specs):**

- OAuth (se quitan los botones GOOGLE y GITHUB).
- Recuperar o cambiar contraseña; editar o borrar la cuenta.
- SMTP propio (pendiente antes de abrir al público).
- Rutas protegidas, validación del score en servidor, historial personal.
- Conservar la puntuación de un invitado que va a registrarse.

---

## Modelo de datos

```sql
create table public.profiles (
  id         uuid primary key references auth.users on delete cascade,
  username   text not null unique check (username ~ '^[A-Z0-9_]{3,10}$'),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles_select" on public.profiles for select using (true);
grant select on public.profiles to anon, authenticated;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username)
  values (new.id, upper(new.raw_user_meta_data ->> 'username'));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
```

SQL de `scores` (se ejecuta en el paso 8):

```sql
alter table public.scores add column user_id uuid references auth.users on delete set null;
drop policy if exists "public_insert" on public.scores;
create policy "auth_insert" on public.scores for insert to authenticated
  with check (
    user_id = auth.uid()
    and player_name = (select username from public.profiles where id = auth.uid())
  );
```

Las filas antiguas de `scores` quedan con `user_id` nulo y siguen visibles.

En `lib/types.ts`, `User` pasa a `{ id: string; name: string; email: string }`.

---

## Plan de implementación

1. **Supabase (manual, dashboard):** activar el proveedor Email con "Confirm email"; contraseña mínima de 8 caracteres; Site URL `http://localhost:3000` y Redirect URL `http://localhost:3000/auth/confirm` (más las de producción). Ejecutar el SQL de `profiles` y el trigger (todavía no el de `scores`).
2. **`proxy.ts`** (nuevo, en la raíz; en Next 16 sustituye a `middleware`): refresca la sesión en cookies con `createServerClient` y `getClaims()`, con un matcher que excluye los estáticos. Leer antes la documentación de `proxy` en `node_modules/next/dist/docs/`.
3. **`app/auth/confirm/route.ts`** (nuevo): con `code` usa `exchangeCodeForSession` (con `token_hash`, `verifyOtp`) a través de `lib/supabase/server.ts`. Si funciona, redirige a `/auth` (panel de cuenta); si falla, a `/auth?estado=confirmar`, que pide iniciar sesión.
4. **`context/UserContext.tsx`:** sesión real con `lib/supabase/client.ts` (`onAuthStateChange`), `username` leído de `profiles`; expone `user`, `loading` y `signOut`. Desaparecen `login()` y `av_user`.
5. **`components/Auth.tsx` y `app/auth/page.tsx`** (usar `/frontend-design`):
   - Registro: valida usuario y contraseña, comprueba que el usuario esté libre en `profiles`, llama a `signUp` con `options.data.username` y `emailRedirectTo`, y muestra "revisa tu correo".
   - Login: `signInWithPassword` y redirige a `/games`. Con `email_not_confirmed` ofrece reenviar el correo (`auth.resend`).
   - Errores en español; panel de cuenta si hay sesión; "JUGAR COMO INVITADO" solo navega.
   - Si se usa `useSearchParams`, envolver en `<Suspense>` (Cache Components).
6. **`components/Nav.tsx`:** el botón con el nombre lleva a `/auth` en vez de cerrar sesión; mientras `loading` no parpadea "Iniciar Sesión".
7. **`components/GamePlayer.tsx`:** el nombre se deriva de `user` (no es estado inicial). Con sesión: nombre fijo, sin campo de texto, `INSERT` con el cliente autenticado y `user_id`, y mensaje si falla. Invitado: "INICIA SESIÓN PARA GUARDAR" con botón a `/auth`.
8. **SQL de `scores`** (manual), a la vez que se despliega el paso 7.
9. **Actualizar `CLAUDE.md`** (autenticación, `proxy.ts`, spec 14).

`lib/supabase.ts` se mantiene para las lecturas públicas (catálogo y Salón de la Fama).

---

## Criterios de aceptación

- [x] Registrarse crea el usuario en `auth.users` y su fila en `profiles`, y muestra "revisa tu correo".
- [x] Sin confirmar el correo no se puede entrar y se ofrece reenviarlo.
- [x] El enlace del correo confirma la cuenta y permite iniciar sesión.
- [x] Un usuario repetido o inválido muestra un error claro y no crea la cuenta.
- [x] Las credenciales erróneas muestran un error sin recargar la página.
- [x] La sesión persiste al recargar; "Cerrar sesión" la elimina en la barra y en `/auth`.
- [x] Con sesión, la puntuación se guarda con el `username` y el `user_id`.
- [x] Un invitado juega pero no puede guardar.
- [ ] Un `INSERT` anónimo en `scores`, o con un `player_name` ajeno, es rechazado.
- [x] No quedan botones sociales ni usos de `av_user`.
- [ ] `npm run lint` y `npm run build` pasan.

Notas al cerrar:

- El `INSERT` anónimo se comprobó (rechazado, error 42501). El caso de un `player_name` ajeno con sesión no se probó; lo cubre la política `auth_insert`.
- `npm run build` pasa. `npm run lint` falla por errores anteriores en archivos que este spec no toca (`references/`, `.claude/hooks/`, `About.tsx`, `GameDetail.tsx`).

---

## Decisiones tomadas y descartadas

| Elegido                         | Descartado                           | Motivo                                                |
| ------------------------------- | ------------------------------------ | ----------------------------------------------------- |
| Email + contraseña              | Google / GitHub                      | No requiere configurar proveedores externos           |
| Login con email                 | Login con usuario                    | Supabase no lo trae; exigiría `service_role`          |
| Invitados no guardan            | Guardado anónimo / login obligatorio | El ranking queda ligado a cuentas sin frenar el juego |
| Confirmación por email          | Acceso inmediato                     | Decisión del dueño                                    |
| SMTP de Supabase                | Resend                               | Basta para desarrollo                                 |
| Panel de cuenta en `/auth`      | Redirigir a `/games`                 | Da un sitio para cerrar sesión                        |
| Plantilla de correo por defecto | Plantilla con `token_hash`           | No requiere tocar plantillas                          |

---

## Riesgos identificados

| Riesgo                                                                | Mitigación                                              |
| --------------------------------------------------------------------- | ------------------------------------------------------- |
| El SMTP por defecto solo envía a correos del equipo y con límite bajo | Probar con esos correos; SMTP propio antes de publicar  |
| Enlace abierto en otro navegador: no crea sesión (PKCE)               | Mensaje que pide iniciar sesión                         |
| Registrar un email ya existente no devuelve error                     | Mostrar el mismo "revisa tu correo" (no revela cuentas) |
| Las cuentas sin confirmar reservan el nombre de usuario               | Aceptado; limpieza manual                               |
| El score se sigue calculando en el cliente                            | Fuera de alcance                                        |
| Puede haber otras policies de `INSERT` en `scores`                    | Revisarlas en el dashboard antes del paso 8             |
