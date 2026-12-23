# SPEC 15 — Medidas de seguridad básicas

> **Estado:** Aprobado
> **Depende de:** SPEC 05 (`05-supabase-leaderboard.md`), SPEC 06 (`06-supabase-catalogo-juegos.md`), SPEC 14 (`14-autenticacion-usuarios.md`).
> **Fecha:** 2026-12-23
> **Objetivo:** Cumplir el checklist de `references/templates/security/checklist.md`, proteger las rutas privadas con el proxy y exigir contraseñas complejas.

---

## Por qué existe este spec

La app no envía headers de seguridad y el Security Advisor de Supabase marca tres warnings (2026-12-23):

| Warning                                              | Sobre                      | Qué se hace           |
| ---------------------------------------------------- | -------------------------- | --------------------- |
| `anon_security_definer_function_executable`          | `public.handle_new_user()` | Se corrige            |
| `authenticated_security_definer_function_executable` | `public.handle_new_user()` | Se corrige            |
| `auth_leaked_password_protection`                    | Auth                       | Se acepta (plan Free) |

Según los specs 05, 06 y 14, RLS y la contraseña mínima de 8 caracteres ya están configurados. Este spec lo verifica, porque el SQL se ejecutó a mano y no hay carpeta de migraciones.

---

## Alcance

**Incluido:**

- Headers de seguridad en todas las rutas.
- Nueva ruta privada `/account`, protegida en `proxy.ts`.
- Exigir en el registro al menos una minúscula, una mayúscula, un número y un símbolo, en la app y en Supabase.
- Verificar RLS y políticas en `games` y `scores`.
- Verificar la contraseña mínima de 8 caracteres en Supabase.
- Bajar el límite de sign-ups y sign-ins por IP en Supabase.
- Quitar el permiso de ejecución sobre `handle_new_user()`.
- Documentar la protección de contraseñas filtradas como warning aceptado.

**Fuera de alcance (para otros specs):**

- Content-Security-Policy.
- Proteger otras rutas: los invitados siguen jugando y viendo el catálogo y el Salón de la Fama.
- Obligar a las cuentas existentes a cambiar una contraseña que no cumpla la regla.
- CAPTCHA (Turnstile o similar).
- Activar la protección de contraseñas filtradas (requiere plan Pro) o comprobarlas desde la app.
- Rate limit y validación de `app/api/contact/route.ts`.
- Validación del score en servidor.
- SMTP propio.

---

## Modelo de datos

No hay tablas ni columnas nuevas. `RouteName` suma `"cuenta"` (`/account`).

Regla de contraseña, en `lib/password.ts` (nuevo). Los símbolos son los mismos que acepta Supabase:

```ts
export const PASSWORD_RULES = [
  { label: "8 caracteres", test: (p: string) => p.length >= 8 },
  { label: "una minúscula", test: (p: string) => /[a-z]/.test(p) },
  { label: "una mayúscula", test: (p: string) => /[A-Z]/.test(p) },
  { label: "un número", test: (p: string) => /[0-9]/.test(p) },
  { label: "un símbolo", test: (p: string) => /[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/.test(p) },
];
```

Headers, en `next.config.ts`:

```ts
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];
```

SQL (manual, en el SQL Editor):

```sql
revoke execute on function public.handle_new_user() from public, anon, authenticated;
```

El trigger `on_auth_user_created` sigue funcionando: Postgres no exige `EXECUTE` al usuario que dispara un trigger.

---

## Referencia: Proxy de Next.js

Documentación: <https://nextjs.org/docs/app/getting-started/proxy> (copia local en `node_modules/next/dist/docs/01-app/01-getting-started/`).

Ejemplo de la documentación:

```ts
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// This function can be marked `async` if using `await` inside
export function proxy(request: NextRequest) {
  return NextResponse.redirect(new URL('/home', request.url))
}

// Alternatively, you can use a default export:
// export default function proxy(request: NextRequest) { ... }

export const config = {
  matcher: '/about/:path*',
}
```

Cómo se aplica aquí (el ejemplo no se copia tal cual):

- `proxy.ts` ya existe en la raíz y se modifica; solo puede haber uno por proyecto.
- La redirección es condicional (ruta y sesión), no para toda petición.
- Se mantiene el `matcher` actual: limitarlo a `/account` y `/auth` dejaría de refrescar la sesión en el resto de la app.
- Según la documentación, el proxy sirve para comprobaciones optimistas y no es una solución completa de autorización.

---

## Plan de implementación

1. **Headers:** leer `node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/headers.md`; añadir `securityHeaders` y `async headers()` con `source: "/(.*)"` en `next.config.ts`, sin tocar el resto de la configuración. Comprobar con `curl -I http://localhost:3000/home`.
2. **`handle_new_user` (manual):** ejecutar el `revoke`. Registrar una cuenta de prueba y comprobar que se crea su fila en `profiles`.
3. **RLS (manual):** ejecutar estas consultas.

   ```sql
   select relname, relrowsecurity from pg_class
   where oid in ('public.games'::regclass, 'public.scores'::regclass);

   select tablename, policyname, cmd, roles, qual, with_check from pg_policies
   where schemaname = 'public' and tablename in ('games', 'scores');
   ```

   Resultado esperado: RLS activo en ambas; `games` solo con `SELECT`; `scores` con `SELECT` y el `INSERT` `auth_insert`. Cualquier otra política se borra. Si RLS está desactivado, comprobar que la política de `SELECT` existe antes de activarlo.

4. **Contraseña mínima (manual):** en Authentication, confirmar que la longitud mínima es 8 o más.
5. **Rate limit (manual):** en Authentication > Rate Limits, bajar "sign-ups and sign-ins" de 30 (valor por defecto) a **10 peticiones cada 5 minutos por IP**.
6. **Advisors:** volver a ejecutar el Security Advisor.
7. **Contraseña en la app** (usar `/frontend-design`): crear `lib/password.ts`; en `components/Auth.tsx`, validar solo en el registro, mostrar qué requisitos faltan y actualizar el mensaje de `weak_password`. El login no valida la regla.
8. **Contraseña en Supabase (manual):** en Authentication, en "Password requirements", elegir minúsculas, mayúsculas, números y símbolos.
9. **Página de cuenta** (usar `/frontend-design`): crear `app/account/page.tsx` y `components/Account.tsx` con el panel que hoy está en `Auth.tsx`. Si la sesión se cierra estando ahí, navega a `/auth`. Añadir `"cuenta"` a `lib/types.ts` y `lib/routes.ts`; "Mi cuenta" en `components/Nav.tsx` y el éxito de `app/auth/confirm/route.ts` apuntan a `/account`.
10. **Protección basaa en el ejempo `proxy.ts`:** leer antes la documentación de `proxy` en `node_modules/next/dist/docs/`. Con el resultado de `getClaims()`: sin sesión, `/account` redirige a `/auth`; con sesión, `/auth` redirige a `/account`. La redirección conserva las cookies y headers de la sesión refrescada.
11. **Documentación:** en `CLAUDE.md`, añadir el spec 15, los headers, el límite configurado, el warning aceptado, la ruta `/account`, la protección del proxy y la regla de contraseña. Marcar los puntos en `references/templates/security/checklist.md`.

---

## Criterios de aceptación

- [ ] `curl -I` sobre `/home`, `/games` y `/auth` devuelve los cinco headers.
- [ ] Las páginas y un juego cargan sin errores nuevos en la consola del navegador.
- [ ] `relrowsecurity` es `true` en `games` y `scores`.
- [ ] `pg_policies` no muestra políticas de `INSERT`, `UPDATE`, `DELETE` ni `ALL` aparte de `auth_insert` en `scores`.
- [ ] Un `INSERT` anónimo en `scores` es rechazado.
- [ ] Un `INSERT` con sesión y un `player_name` ajeno es rechazado (quedó sin probar en el spec 14).
- [ ] Registrarse llamando a la API de Supabase con una contraseña de 7 caracteres devuelve `weak_password`.
- [ ] El límite de sign-ups y sign-ins en el dashboard es 10 cada 5 minutos.
- [ ] `has_function_privilege('anon', 'public.handle_new_user()', 'execute')` devuelve `false`, y lo mismo con `authenticated`.
- [ ] Registrar una cuenta nueva sigue creando su fila en `profiles`.
- [ ] El Security Advisor solo muestra `auth_leaked_password_protection`.
- [ ] Sin sesión, abrir `/account` redirige a `/auth`.
- [ ] Con sesión, `/account` muestra usuario y email, y abrir `/auth` redirige a `/account`.
- [ ] Iniciar y cerrar sesión navegando dentro de la app (sin recargar) lleva a la ruta correcta.
- [ ] Cerrar sesión desde la barra estando en `/account` lleva a `/auth`.
- [ ] Un invitado sigue pudiendo abrir `/games/[id]/play` y `/hall-of-fame`.
- [ ] El registro rechaza una contraseña a la que le falte minúscula, mayúscula, número o símbolo, e indica cuál falta.
- [ ] Llamando a la API de Supabase, esas mismas contraseñas devuelven `weak_password`.
- [ ] Una cuenta anterior al cambio puede seguir iniciando sesión.
- [ ] `npm run build` pasa y `npm run lint` no muestra errores nuevos.

---

## Decisiones tomadas y descartadas

| Elegido                                             | Descartado                            | Motivo                                                                    |
| --------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------- |
| Aceptar el warning de contraseñas                   | Comprobar HaveIBeenPwned desde la app | Plan Free; la comprobación en cliente se salta llamando a Supabase        |
| Rate limits de Supabase                             | Limitar en Next.js / añadir CAPTCHA   | El registro va directo del navegador a Supabase; sin servicios nuevos     |
| 10 peticiones cada 5 minutos                        | 30 (por defecto)                      | Frena registros automáticos con margen para el uso normal                 |
| `revoke execute`                                    | `SECURITY INVOKER` / mover de esquema | El trigger necesita `security definer`; revocar es el cambio más pequeño  |
| 3 headers del checklist + HSTS y Permissions-Policy | Solo 3 / añadir CSP                   | CSP puede romper scripts y estilos de Next y requiere sus propias pruebas |
| Nueva ruta `/account`                               | Exigir sesión para jugar              | Los invitados siguen jugando                                              |
| Regla de contraseña en la app y en Supabase         | Solo en la app                        | La validación del navegador se puede saltar                               |

---

## Riesgos identificados

| Riesgo                                                                    | Mitigación                                                         |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Varios jugadores tras una misma IP alcanzan el límite                     | `/auth` ya muestra "Demasiados intentos"; subir el valor si ocurre |
| `includeSubDomains` obliga a HTTPS en todos los subdominios del dominio   | Revisar los subdominios antes de desplegar en un dominio propio    |
| `X-Frame-Options: DENY` impide incrustar la app en un `iframe`            | Aceptado; hoy no se incrusta en ningún sitio                       |
| Contraseñas filtradas aceptadas en el registro                            | Riesgo aceptado mientras el proyecto siga en Free                  |
| Bots que rotan de IP evitan el límite                                     | CAPTCHA en otro spec si aparece abuso                              |
| El router reutiliza una redirección anterior tras iniciar o cerrar sesión | Probarlo navegando sin recargar; si falla, `router.refresh()`      |
| El proxy no basta como autorización de datos                              | Los datos siguen protegidos por RLS                                |
