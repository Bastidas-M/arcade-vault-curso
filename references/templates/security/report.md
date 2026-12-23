# Informe de seguridad — Arcade Vault

## 1. Fecha y alcance

- **Fecha:** 2026-12-23. **Rama:** `spec-15-seguridad-basica`.
- **Alcance:** aplicación Next.js y base de datos de Supabase, contra los specs 14 y 15.
- **Método:** lectura del código, peticiones HTTP al servidor de desarrollo en `localhost:3000` y peticiones a Supabase con la clave pública, sin sesión y sin dejar datos.
- **Límites:** sin acceso al dashboard ni a una cuenta de prueba. Lo que depende de eso figura como "no verificado".

**Resultado:** ningún hallazgo crítico ni alto. No se encontró ningún incumplimiento de los specs 14 y 15 en lo que se pudo comprobar. No se cambió código.

## 2. Hallazgos

### Crítica y alta

Ninguno.

### Media

**M1. `/api/contact` acepta envíos sin límite** (`app/api/contact/route.ts:12-26`). Riesgo ya aceptado en el spec 15.

- No hay rate limit, CAPTCHA, longitud máxima ni validación del formato del email.
- Impacto: con Resend configurado, cualquiera puede llenar el buzón de contacto y agotar la cuota de envío.
- Arreglo: spec propio con validación, longitudes máximas y límite por IP.

**M2. Un usuario con sesión puede insertar puntuaciones arbitrarias llamando a la API** (política `auth_insert`, `specs/14-autenticacion-usuarios.md`; `components/GamePlayer.tsx:105`). Deducido del SQL de los specs, no probado con sesión.

- La política comprueba `user_id` y `player_name`, pero no `game_id`, `score`, `id` ni `created_at`. Tampoco hay clave foránea hacia `games` ni límite de filas.
- Impacto: ranking falsificable, juegos inexistentes, fechas inventadas y relleno de la tabla. Que la puntuación se calcule en el cliente ya está aceptado; el resto se puede acotar.
- Arreglo: SQL opcional de la sección 5.2. Validar la puntuación en servidor requiere un spec.

### Baja

**B1. `/api/contact` responde 500 ante entradas mal formadas y expone errores internos** (`app/api/contact/route.ts:13-15` y `:28-29`).

- Un cuerpo que no es JSON y un `name` numérico devuelven 500 en vez de 400 (comprobado). Si Resend falla, su `error.message` llega al cliente (visto en el código).
- Arreglo: capturar el error de `req.json()`, comprobar los tipos y devolver un mensaje genérico. Conviene hacerlo junto con M1.

**B2. `anon` conserva el permiso `INSERT` sobre `scores`.**

- El `INSERT` anónimo se rechaza por RLS, no por falta de permiso; en `games` y `profiles` sí falta el permiso. Hoy no es explotable, pero la protección depende solo de la política.
- Arreglo: SQL opcional de la sección 5.2.

**B3. Dependencias de desarrollo vulnerables:** `npm audit` informa de 9 (1 crítica, 8 moderadas).

- La crítica es `cross-spawn` 7.0.6 (inyección de comandos en Windows), usada por `eslint`. Las moderadas parten de `minimatch` y `semver`, a través de `typescript-eslint` y otros paquetes de lint.
- `npm audit --omit=dev` da 0: no afectan a producción, de ahí la severidad baja en este proyecto.
- Arreglo: `npm audit fix`. Según la simulación, sube `cross-spawn` a 7.1.2, `semver` a 6.3.2 y 7.8.6, `minimatch` a 11.0.22 y `typescript-eslint` a 8.77.0.

**B4. Dirección de correo personal escrita en el código** (`app/api/contact/route.ts:23`).

- Queda visible para quien acceda al repositorio y en su historial.
- Arreglo: moverla a una variable de entorno sin `NEXT_PUBLIC_`.

**B5. Cabecera `X-Powered-By: Next.js` visible.** Informativo. Se quita con `poweredByHeader: false` en `next.config.ts`; el spec 15 no lo pide.

## 3. Checklist

### Aplicación

| Punto                                               | Estado              | Evidencia                                                                                                        |
| --------------------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Cinco headers en `/home`, `/games` y `/auth`        | Cumple              | `curl -I`: valores del spec 15; `next.config.ts:3-9` y `:21-23`                                                  |
| `/account` sin sesión redirige a `/auth`            | Cumple              | 307, también con query, petición RSC, cookie falsa y `x-middleware-subrequest`                                   |
| `matcher` cubre toda la app salvo estáticos         | Cumple              | `proxy.ts:55-57`                                                                                                 |
| La redirección conserva cookies y headers           | Cumple (por código) | `proxy.ts:48-52`; sin probar con una sesión caducada real                                                        |
| `/auth` con sesión redirige a `/account`            | No verificado       | Requiere una cuenta; código en `proxy.ts:43`                                                                     |
| Los invitados acceden a jugar y al Salón de la Fama | Cumple              | 200 en `/games/rocas/play` y `/hall-of-fame`                                                                     |
| El registro aplica `lib/password.ts` y el login no  | Cumple              | `components/Auth.tsx:69` y `:104-119`                                                                            |
| `.env*` ignorado y sin rastrear                     | Cumple              | `.gitignore:34`; solo está rastreada la plantilla `specs/.env.template`                                          |
| Sin claves privadas en el código ni en el historial | Cumple              | Búsqueda por patrones: solo valores de ejemplo y una mención de `service_role` en el spec 14                     |
| `NEXT_PUBLIC_*` sin secretos                        | Cumple              | Solo la URL y una clave de tipo "publishable"                                                                    |
| Validación y límite en las rutas API                | Falla (aceptado)    | M1 y B1                                                                                                          |
| Sin redirecciones abiertas                          | Cumple              | `/auth/confirm` ignora `next` y `redirect_to`; `Host` y `X-Forwarded-Host` falsos no cambian el destino en local |
| Sin XSS evidente                                    | Cumple              | Sin `dangerouslySetInnerHTML`, `eval` ni `innerHTML`                                                             |
| Dependencias de producción                          | Cumple              | `npm audit --omit=dev`: 0                                                                                        |
| Dependencias de desarrollo                          | Falla               | B3                                                                                                               |

### Base de datos

| Punto                                              | Estado        | Evidencia                                                                               |
| -------------------------------------------------- | ------------- | --------------------------------------------------------------------------------------- |
| `INSERT` anónimo en `scores` rechazado             | Cumple        | 42501, por RLS                                                                          |
| `INSERT` anónimo en `games` y `profiles` rechazado | Cumple        | 42501, sin permiso                                                                      |
| `profiles` sin emails ni datos privados            | Cumple        | Columnas `id`, `username`, `created_at`                                                 |
| `handle_new_user` no ejecutable por la API         | Cumple        | 404 PGRST202                                                                            |
| `EXECUTE` revocado en `handle_new_user`            | No verificado | El 404 no lo demuestra: la API no expone funciones de trigger. Consulta 4               |
| Otras tablas legibles                              | No verificado | 11 nombres habituales probados, ninguno existe; la lista completa sale de la consulta 1 |
| Buckets de Storage visibles para anónimos          | Cumple        | Lista vacía                                                                             |
| RLS activo en todas las tablas                     | No verificado | En `scores` lo confirma el rechazo; el resto, consulta 1                                |
| Sin políticas de más, ni `UPDATE` o `DELETE`       | No verificado | Consulta 2                                                                              |
| `INSERT` con `player_name` ajeno rechazado         | No verificado | Requiere una cuenta                                                                     |

### Supabase Auth

| Punto                                      | Estado        | Evidencia                                          |
| ------------------------------------------ | ------------- | -------------------------------------------------- |
| "Confirm email" activo                     | Cumple        | `mailer_autoconfirm: false` en `/auth/v1/settings` |
| Solo proveedor email, sin acceso anónimo   | Cumple        | `/auth/v1/settings`                                |
| Longitud mínima y requisitos de contraseña | No verificado | Probarlo podía crear una cuenta                    |
| Límite de 10 cada 5 minutos por IP         | No verificado | Dashboard                                          |
| Redirect URLs solo del proyecto            | No verificado | Dashboard                                          |
| Security Advisor sin warnings nuevos       | No verificado | Dashboard                                          |

## 4. Archivos modificados y verificación

- **Código modificado:** ninguno. Solo se escribió este informe.
- **`npm run build`:** pasa.
- **`npm run lint`:** falla con 26 errores y 17 warnings, todos anteriores a esta auditoría. Los errores están en `references/`, `.claude/hooks/format-and-lint.js` y `components/GameDetail.tsx`.

## 5. Pendiente para el dueño

### 5.1 Comprobación en el SQL Editor (solo lectura)

Ejecuta las consultas de una en una: el editor muestra solo el resultado de la última.

```sql
-- 1. Esperado: solo games, scores y profiles, todas con relrowsecurity = true
select relname, relrowsecurity from pg_class
where relnamespace = 'public'::regnamespace and relkind = 'r';

-- 2. Esperado: un SELECT por tabla y el INSERT auth_insert en scores. Nada más
select tablename, policyname, cmd, roles, qual, with_check from pg_policies
where schemaname = 'public';

-- 3. Esperado: SELECT en las tres e INSERT en scores.
--    Hoy anon también tiene INSERT en scores (B2)
select table_name, grantee, privilege_type from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated');

-- 4. Esperado: handle_new_user con anon = false y authenticated = false
select proname,
  has_function_privilege('anon', oid, 'execute') as anon,
  has_function_privilege('authenticated', oid, 'execute') as authenticated
from pg_proc
where pronamespace = 'public'::regnamespace and prosecdef;
```

Si la consulta 4 devuelve `true` en `handle_new_user`:

```sql
revoke execute on function public.handle_new_user() from public, anon, authenticated;
```

### 5.2 Endurecimiento opcional (modifica la base de datos)

Corrige B2 y parte de M2. No se ha probado: después de ejecutarlo, guarda una puntuación con sesión.

```sql
begin;

-- Los invitados no necesitan escribir. Los usuarios solo envían estas cuatro columnas
revoke insert, update, delete, truncate on public.scores from anon, authenticated;
grant insert (game_id, user_id, player_name, score) on public.scores to authenticated;

-- Solo juegos del catálogo. Hoy no hay puntuaciones huérfanas
alter table public.scores
  add constraint scores_game_id_fkey foreign key (game_id) references public.games (id);

commit;
```

Con la clave foránea no se podrá borrar un juego que tenga puntuaciones.

### 5.3 Dashboard

1. Authentication: longitud mínima de contraseña de 8 o más.
2. Authentication: "Password requirements" con minúsculas, mayúsculas, números y símbolos.
3. Authentication > Rate Limits: sign-ups y sign-ins a 10 cada 5 minutos por IP.
4. Authentication > URL Configuration: Redirect URLs solo del proyecto.
5. Security Advisor: volver a ejecutarlo; solo debe quedar `auth_leaked_password_protection`.

### 5.4 Otras tareas

- Ejecutar `npm audit fix` y después `npm run lint` y `npm run build` (B3).
- `RESEND_API_KEY` no está en `.env.local`, así que el formulario de contacto no debería poder enviar correos en local. Comprobar que esté configurada en producción.
- Crear un spec para `/api/contact` (M1, B1 y B4).
- Con una cuenta de prueba, comprobar que se rechaza un `INSERT` con un `player_name` ajeno.

## 6. Riesgos aceptados

- `auth_leaked_password_protection`: requiere el plan Pro.
- Sin Content-Security-Policy.
- La puntuación se calcula en el cliente (relacionado con M2).
- `/api/contact` sin validación completa ni rate limit (M1 y B1).
- SMTP por defecto de Supabase: solo envía a correos del equipo.
