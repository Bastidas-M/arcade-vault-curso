# Integración Base de Supabase — Arcade Vault

**Estado:** Aprobado
**Depende de:** SPEC 03 (envio-correo-contacto)
**Fecha:** 2026-12-13
**Objetivo:** Instalar Supabase y configurar los helpers de cliente (server y browser) como infraestructura base para specs futuras, sin modificar ninguna pantalla ni crear tablas aún.

---

## Alcance

**Incluido:**

- Instalar `@supabase/supabase-js` y `@supabase/ssr` como dependencias de producción
- Documentar las variables de entorno necesarias en `.env.local` (creado si no existe)
- Crear helper de cliente para Server Components y API routes: `lib/supabase/server.ts`
- Crear helper de cliente para Client Components (browser): `lib/supabase/client.ts`
- Verificar que `.gitignore` excluye `.env.local`

**No incluido:**

- Creación de tablas ni esquema en Supabase Postgres
- Integración con el sistema de autenticación existente (`app/auth`, `UserContext`)
- Cambios en ninguna pantalla ni componente existente
- Row Level Security (RLS) ni policies
- Tests

---

## Modelo de datos

No se introducen nuevas interfaces ni tablas. Solo se crean dos módulos utilitarios:

```typescript
// lib/supabase/server.ts — cliente para Server Components y API routes
// lib/supabase/client.ts — cliente para Client Components (browser)
```

Variables de entorno requeridas:

```
NEXT_PUBLIC_SUPABASE_URL=https://vvzobpohcshejrfzmzjm.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_yOloaayZPCV1o7pPP6bqrg_HpT-jC8k
```

---

## Plan de implementación

1. **Crear el proyecto en Supabase**
   - Ir a https://supabase.com, crear un nuevo proyecto.
   - Copiar la `Project URL` y la `anon public key` desde Settings → API.

2. **Instalar dependencias**

   ```bash
   npm install @supabase/supabase-js @supabase/ssr
   ```

3. **Configurar `.env.local`**
   - Crear el archivo si no existe (el scaffold de Next.js ya lo excluye en `.gitignore`).
   - Añadir:
     ```
     NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
     NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-public-key>
     ```
   - Verificar que `.gitignore` incluye `.env.local`.

4. **Crear `lib/supabase/server.ts`**
   - Usar `createServerClient` de `@supabase/ssr` con cookies de Next.js.
   - Exportar una función `createClient()` lista para usar en Server Components y API routes.

   ```typescript
   import { createServerClient } from "@supabase/ssr";
   import { cookies } from "next/headers";

   export function createClient() {
     const cookieStore = cookies();
     return createServerClient(
       process.env.NEXT_PUBLIC_SUPABASE_URL!,
       process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
       {
         cookies: {
           getAll() {
             return cookieStore.getAll();
           },
           setAll(cookiesToSet) {
             try {
               cookiesToSet.forEach(({ name, value, options }) =>
                 cookieStore.set(name, value, options)
               );
             } catch {}
           },
         },
       }
     );
   }
   ```

5. **Crear `lib/supabase/client.ts`**
   - Usar `createBrowserClient` de `@supabase/ssr`.
   - Exportar una función `createClient()` lista para usar en Client Components.

   ```typescript
   import { createBrowserClient } from "@supabase/ssr";

   export function createClient() {
     return createBrowserClient(
       process.env.NEXT_PUBLIC_SUPABASE_URL!,
       process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
     );
   }
   ```

6. **Verificar la instalación**
   - `npm run build` debe completar sin errores de TypeScript.
   - `npm run lint` no debe reportar errores nuevos.

---

## Criterios de aceptación

- [ ] `@supabase/supabase-js` y `@supabase/ssr` aparecen en `dependencies` de `package.json`
- [ ] `.env.local` existe con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `.gitignore` lo excluye del repositorio
- [ ] `lib/supabase/server.ts` existe y exporta `createClient()` usando `createServerClient`
- [ ] `lib/supabase/client.ts` existe y exporta `createClient()` usando `createBrowserClient`
- [ ] `npm run build` completa sin errores de TypeScript
- [ ] `npm run lint` pasa sin errores nuevos
- [ ] Ninguna pantalla ni componente existente fue modificado

---

## Decisiones tomadas y descartadas

| Decisión                  | Elegida                                             | Descartada                                  | Motivo                                                                                                                 |
| ------------------------- | --------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Alcance                   | Solo infraestructura base (helpers + env)           | Auth + tablas en este spec                  | El usuario solo necesita la base para habilitar specs futuros; añadir más aumenta el riesgo sin beneficio inmediato    |
| Librería de cliente       | `@supabase/ssr`                                     | `@supabase/auth-helpers-nextjs` (deprecado) | `@supabase/ssr` es el paquete oficial y actual para Next.js App Router                                                 |
| Dos helpers separados     | `lib/supabase/server.ts` + `lib/supabase/client.ts` | Un solo archivo                             | Next.js App Router requiere instancias distintas: `createServerClient` para server, `createBrowserClient` para browser |
| Reemplazar auth existente | Deferido a spec posterior                           | En este spec                                | El auth visual ya funciona; reemplazarlo ahora añadiría alcance innecesario                                            |
| Variables de entorno      | `NEXT_PUBLIC_*` para ambas                          | Service key en `.env.local`                 | La service key solo se necesita para operaciones admin; no aplica en este alcance                                      |
